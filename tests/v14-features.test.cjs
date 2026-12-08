const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(0, 0); // Parser does not require CRC validation for metadata reading
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makeIhdr(width, height, colorType = 6) {
  const buf = Buffer.alloc(13);
  buf.writeUInt32BE(width, 0);
  buf.writeUInt32BE(height, 4);
  buf[8] = 8; // bitDepth
  buf[9] = colorType; // 6 = RGBA
  buf[10] = 0;
  buf[11] = 0;
  buf[12] = 0;
  return makeChunk('IHDR', buf);
}

function buildTextPng(width, height, chunks = []) {
  const rawScanlines = Buffer.alloc(height * (1 + width * 4), 0);
  const idat = makeChunk('IDAT', zlib.deflateSync(rawScanlines));
  return Buffer.concat([PNG_SIG, makeIhdr(width, height, 6), ...chunks, idat, makeChunk('IEND', Buffer.alloc(0))]);
}

function buildStealthPng(jsonObj) {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(jsonObj), 'utf8'));
  const header = Buffer.from('stealth_pngcomp', 'ascii');
  const bitLenBuf = Buffer.alloc(4);
  bitLenBuf.writeUInt32BE(gz.length * 8, 0);
  const payload = Buffer.concat([header, bitLenBuf, gz]);

  const totalBits = payload.length * 8;
  const height = 32;
  const width = Math.ceil((totalBits + 64) / height);
  // RGBA scanlines with filter byte 0 per row
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(height * stride, 0xff);
  for (let y = 0; y < height; y++) raw[y * stride] = 0; // Filter 0 (None)

  let bitIdx = 0;
  for (let x = 0; x < width && bitIdx < totalBits; x++) {
    for (let y = 0; y < height && bitIdx < totalBits; y++) {
      const byteVal = payload[bitIdx >> 3];
      const bit = (byteVal >> (7 - (bitIdx & 7))) & 1;
      const alphaOffset = y * stride + 1 + x * 4 + 3;
      raw[alphaOffset] = (raw[alphaOffset] & 0xfe) | bit;
      bitIdx++;
    }
  }
  const idat = makeChunk('IDAT', zlib.deflateSync(raw));
  return Buffer.concat([PNG_SIG, makeIhdr(width, height, 6), idat, makeChunk('IEND', Buffer.alloc(0))]);
}

test('PNG metadata parser reads tEXt, zTXt, and NovelAI stealth_pngcomp alpha LSB', async () => {
  const { parseNovelAiPngMetadata } = await import('../host/png-meta.js');

  const sampleComment = {
    steps: 28,
    sampler: 'k_dpmpp_2m_sde',
    noise_schedule: 'karras',
    seed: 123456789,
    scale: 5.5,
    cfg_rescale: 0.15,
    width: 832,
    height: 1216,
    v4_prompt: {
      caption: {
        base_caption: '2girls, indoor, cafe, sunlight',
        char_captions: [
          { char_caption: 'girl, blonde hair, smile', centers: [{ x: 0.25, y: 0.5 }] },
          { char_caption: 'girl, black hair, reading', centers: [{ x: 0.75, y: 0.5 }] },
        ],
      },
      use_coords: true,
    },
    v4_negative_prompt: {
      caption: {
        base_caption: 'lowres, bad hands',
        char_captions: [
          { char_caption: 'glasses', centers: [{ x: 0.25, y: 0.5 }] },
          { char_caption: 'hat', centers: [{ x: 0.75, y: 0.5 }] },
        ],
      },
    },
  };

  // 1. Standard tEXt chunk
  const textChunk = makeChunk('tEXt', Buffer.concat([
    Buffer.from('Comment\0', 'latin1'),
    Buffer.from(JSON.stringify(sampleComment), 'utf8'),
  ]));
  const parsedText = parseNovelAiPngMetadata(buildTextPng(832, 1216, [textChunk]));
  assert.equal(parsedText.draft.prompt, '2girls, indoor, cafe, sunlight');
  assert.equal(parsedText.draft.negativePrompt, 'lowres, bad hands');
  assert.equal(parsedText.draft.characters.length, 2);
  assert.equal(parsedText.draft.characters[0].uc, 'glasses');
  assert.deepEqual(parsedText.draft.characters[1].center, { x: 0.75, y: 0.5 });
  assert.equal(parsedText.draft.params.useCoords, true);
  assert.equal(parsedText.draft.params.seed, 123456789);
  assert.equal(parsedText.draft.params.sampler, 'k_dpmpp_2m_sde');

  // 2. Compressed zTXt chunk
  const ztxtChunk = makeChunk('zTXt', Buffer.concat([
    Buffer.from('Comment\0\0', 'latin1'),
    zlib.deflateSync(Buffer.from(JSON.stringify(sampleComment), 'utf8')),
  ]));
  const parsedZtxt = parseNovelAiPngMetadata(buildTextPng(832, 1216, [ztxtChunk]));
  assert.equal(parsedZtxt.draft.params.seed, 123456789);

  // 3. Stealth PNG (no text chunks at all!)
  const stealthBuf = buildStealthPng({ Comment: JSON.stringify(sampleComment), Software: 'NovelAI' });
  const parsedStealth = parseNovelAiPngMetadata(stealthBuf);
  assert.equal(parsedStealth.source, 'stealth');
  assert.equal(parsedStealth.draft.prompt, '2girls, indoor, cafe, sunlight');
  assert.equal(parsedStealth.draft.characters.length, 2);
  assert.equal(parsedStealth.draft.params.seed, 123456789);

  // 4. Plain PNG without metadata rejects cleanly
  assert.throws(() => parseNovelAiPngMetadata(buildTextPng(16, 16, [])), /NovelAI/);
});

test('StudioStore supports large history, protects starred images, and cleans unstarred items', async () => {
  const { StudioStore, MAX_HISTORY, MAX_DRAFTS } = await import('../host/store.js');
  assert.ok(MAX_HISTORY >= 2000);
  assert.ok(MAX_DRAFTS >= 1000);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nai-store-test-'));
  try {
    const store = new StudioStore(tmpDir);
    await store.ensureLoaded();

    const draft = await store.saveDraft({
      title: 'Ref test',
      prompt: '1girl',
      img2img: { enabled: true, refId: 'ref-1', strength: 0.6, noise: 0.05, imageBase64: 'SHOULD_NOT_PERSIST' },
      preciseRefs: [{ id: 'r1', enabled: true, refId: 'ref-2', mode: 'character', strength: 1.5, preferSameOutfit: true, imageBase64: 'STRIP_ME' }],
    });
    assert.equal(draft.img2img.refId, 'ref-1');
    assert.equal('imageBase64' in draft.img2img, false);
    assert.equal(draft.preciseRefs[0].refId, 'ref-2');
    assert.equal('imageBase64' in draft.preciseRefs[0], false);

    await store.recordImage({ id: 'img-a', filePath: '/tmp/a.png', prompt: 'a', sessionId: 's1' }, draft.id);
    await store.recordImage({ id: 'img-b', filePath: '/tmp/b.png', prompt: 'b', sessionId: 's1' }, draft.id);
    await store.toggleHistoryStar('img-a', true);
    assert.equal(store.state.history.find((x) => x.id === 'img-a').starred, true);

    const removed = await store.removeHistoryWhere((item) => !item.starred);
    assert.equal(removed.length, 1);
    assert.equal(removed[0].id, 'img-b');
    assert.equal(store.state.history.length, 1);
    assert.deepEqual(store.state.drafts[draft.id].imageIds, ['img-a']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildNovelAiPayload handles Img2Img, V5/V4.5 Precise Reference, V5 Medium auto-upgrade, and Anlas estimates', async () => {
  const { buildNovelAiPayload, estimateGenerationCost } = await import('../host/novelai.js');
  const { DEFAULT_PARAMS } = await import('../host/store.js');

  // 1. Img2Img payload
  const img2imgBuilt = buildNovelAiPayload({
    prompt: '1girl, watercolor',
    negativePrompt: 'blurry',
    params: { ...DEFAULT_PARAMS, seed: 77 },
    img2img: { enabled: true, imageBase64: 'data:image/png;base64,AAAA', strength: 0.7, noise: 0.1 },
  });
  assert.equal(img2imgBuilt.payload.action, 'img2img');
  assert.equal(img2imgBuilt.payload.parameters.image, 'AAAA');
  assert.equal(img2imgBuilt.payload.parameters.strength, 0.7);
  assert.equal(img2imgBuilt.payload.parameters.noise, 0.1);
  assert.equal(img2imgBuilt.payload.parameters.extra_noise_seed, 77);
  assert.equal(img2imgBuilt.payload.parameters.color_correct, false);

  // 2. V5 Medium + Precise Reference auto-upgrades to V5 Full & maps outfit modes
  const v5RefBuilt = buildNovelAiPayload({
    prompt: '1girl, beach',
    negativePrompt: 'bad hands',
    params: { ...DEFAULT_PARAMS, model: 'nai-diffusion-5-full-medium' },
    preciseRefs: [
      { enabled: true, imageBase64: 'BBBB', mode: 'character', preferSameOutfit: true, strength: 2.5 },
      { enabled: true, imageBase64: 'CCCC', mode: 'costume', strength: 1.2 },
    ],
  });
  assert.equal(v5RefBuilt.payload.model, 'nai-diffusion-5-full');
  assert.deepEqual(v5RefBuilt.payload.parameters.director_reference_images, ['BBBB', 'CCCC']);
  assert.equal(v5RefBuilt.payload.parameters.director_reference_descriptions[0].caption.base_caption, 'character_mainoutfit');
  assert.equal(v5RefBuilt.payload.parameters.director_reference_descriptions[1].caption.base_caption, 'costume');
  assert.deepEqual(v5RefBuilt.payload.parameters.director_reference_strength_values, [2.5, 1.2]);
  assert.deepEqual(v5RefBuilt.payload.parameters.director_reference_secondary_strength_values, [0, 0]);

  // 3. V4.5 Precise Reference maps fidelity -> 1 - secondary_strength
  const v45RefBuilt = buildNovelAiPayload({
    prompt: '1girl',
    negativePrompt: '',
    params: { ...DEFAULT_PARAMS, model: 'nai-diffusion-4-5-full' },
    preciseRefs: [{ enabled: true, imageBase64: 'DDDD', mode: 'character&style', strength: 0.85, fidelity: 0.7 }],
  });
  assert.deepEqual(v45RefBuilt.payload.parameters.director_reference_strength_values, [0.85]);
  assert.deepEqual(v45RefBuilt.payload.parameters.director_reference_secondary_strength_values, [0.3]);

  // 4. Cost estimation: Opus standard free vs Precise Ref (+5/ref) vs Oversize
  const freeEst = estimateGenerationCost({ model: 'nai-diffusion-5-full', width: 832, height: 1216, steps: 28, batchCount: 4, tier: 3 });
  assert.equal(freeEst.totalAnlas, 0);
  assert.equal(freeEst.isOpusFree, true);

  const refEst = estimateGenerationCost({ model: 'nai-diffusion-5-full', width: 832, height: 1216, steps: 28, batchCount: 3, tier: 3, preciseRefCount: 2 });
  assert.equal(refEst.baseAnlas, 0);
  assert.equal(refEst.refAnlas, 10);
  assert.equal(refEst.totalAnlas, 30);

  const largeEst = estimateGenerationCost({ model: 'nai-diffusion-5-full', width: 1024, height: 1536, steps: 28, batchCount: 1, tier: 3 });
  assert.ok(largeEst.totalAnlas > 0);
  assert.ok(largeEst.reasons.includes('oversize'));
});

test('index.js tools expose center on novelai_generate and auto-enable useCoords only when center is passed', () => {
  const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  const genIdx = indexSrc.indexOf("name: 'novelai_generate'");
  assert.ok(genIdx > 0);
  const genSection = indexSrc.slice(genIdx);
  assert.ok(genSection.includes('center:'), 'novelai_generate must define characters[].center');
  assert.ok(indexSrc.includes('useCoords'), 'tools must auto-enable useCoords when explicit center coordinates are provided');
});

test('client.js prompt syntax tokenizer and cost helper handle positive/negative weights, unclosed colons, and unknown balance tier', () => {
  const vm = require('node:vm');
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const tokStart = clientSrc.indexOf('    function tokenizeNaiPrompt(');
  const tokEnd = clientSrc.indexOf('    function HighlightedTextarea(', tokStart);
  assert.ok(tokStart > 0 && tokEnd > tokStart);
  const tokenize = vm.runInNewContext(clientSrc.slice(tokStart, tokEnd) + '\ntokenizeNaiPrompt');

  const plain = (v) => JSON.parse(JSON.stringify(v));
  const tokens = plain(tokenize('1girl, 1.3::smile::, -2::hat::, {soft light}, [blurry], 1.5::unclosed'));
  assert.equal(tokens.find((t) => t.kind === 'weight').prefix, '1.3::');
  assert.equal(tokens.find((t) => t.kind === 'negative').prefix, '-2::');
  assert.equal(tokens.find((t) => t.kind === 'curly').text, '{soft light}');
  assert.equal(tokens.find((t) => t.kind === 'square').text, '[blurry]');
  assert.equal(tokens.find((t) => t.kind === 'warning').text, '1.5::unclosed');

  const estStart = clientSrc.indexOf('    function estimateGenerationCost(');
  const estEnd = clientSrc.indexOf('    function StarButton(', estStart);
  assert.ok(estStart > 0 && estEnd > estStart);
  const estClient = vm.runInNewContext(
    'const isV5MediumModel = (m) => String(m||"").includes("5-full-medium");\n' +
    clientSrc.slice(estStart, estEnd) + '\nestimateGenerationCost'
  );
  // Unknown/loading balance defaults to standard tier (0 extra Anlas for 832x1216 @ 28 steps)
  assert.equal(estClient({ model: 'nai-diffusion-5-full', width: 832, height: 1216, steps: 28 }, undefined, [], 3).totalAnlas, 0);
  // Precise ref adds +5 per ref per image
  assert.equal(estClient({ model: 'nai-diffusion-5-full', width: 832, height: 1216, steps: 28 }, { tier: 3 }, [{ enabled: true }], 2).totalAnlas, 10);
});

async function withRelay(handler, run) {
  const http = require('node:http');
  const requests = [];
  const server = http.createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const text = Buffer.concat(chunks).toString('utf8');
      const request = { method: req.method, url: req.url, headers: req.headers, body: text ? JSON.parse(text) : null };
      requests.push(request);
      const result = handler(request);
      res.writeHead(result.status ?? 200, { 'content-type': result.contentType || 'application/json' });
      res.end(JSON.stringify(result.body));
    } catch (error) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const endpoint = { id: 'wind', generateUrl: `${origin}/ai/generate-image`, accountUrl: `${origin}/api/billing`, authHeader: 'Authorization', authPrefix: 'Bearer ' };
  try { await run({ endpoint, origin, requests }); }
  finally { await new Promise((resolve) => server.close(resolve)); }
}

test('WindIslands billing quotes batches without uploads; balance and connection never GET billing', async () => {
  const { fetchEndpointQuote, fetchEndpointBalance, testEndpointConnection } = await import('../host/novelai.js');
  await withRelay((req) => req.method === 'POST' && req.url === '/api/billing'
    ? { body: { cost: 5, unitCost: 5, totalCost: req.body.params.batchCount * 5, count: req.body.params.batchCount, currency: 'credits', validUntil: 'later' } }
    : { status: 405, body: { error: 'GET billing forbidden' } }, async ({ endpoint, requests }) => {
    const quote = await fetchEndpointQuote({ endpoint, token: 'test-key', batchCount: 3, scale: 6, sampler: 'k_dpmpp_2m', noiseSchedule: 'native', cfgRescale: .2, qualityToggle: false, charCount: 2, preciseRefCount: 2, img2img: { enabled: true, imageBase64: 'MUST_NOT_UPLOAD' } });
    assert.equal(quote.ok, true);
    assert.equal(quote.source, 'billing');
    assert.equal(quote.unitCost, 5);
    assert.equal(quote.totalCost, 15);
    assert.equal(quote.count, 3);
    assert.equal(quote.validUntil, 'later');
    assert.equal(requests[0].headers.authorization, 'Bearer test-key');
    assert.deepEqual(requests[0].body, { params: {
      model: 'nai-diffusion-5-full', prompt: 'quote', negative: '', size: '832x1216', steps: 28,
      scale: 6, seed: 0, sampler: 'k_dpmpp_2m', noiseSchedule: 'native', cfgRescale: .2,
      qualityToggle: false, transparent: false, characters: 2, image: true, vibes: [], precise: [{}, {}], mode: 'img2img', batchCount: 3,
    } });
    const balance = await fetchEndpointBalance({ endpoint, token: 'test-key' });
    assert.equal(balance.ok, true);
    assert.equal(balance.isQuoteOnly, true);
    assert.equal(balance.unitCost, 5);
    assert.equal(balance.totalCost, 5);
    assert.equal(balance.currency, 'credits');
    assert.equal('anlas' in balance, false);
    const connection = await testEndpointConnection({ endpoint, token: 'test-key' });
    assert.equal(connection.ok, true);
    assert.equal(connection.isQuoteOnly, true);
    assert.equal(connection.unitCost, 5);
    assert.match(connection.message, /Key 验证通过/);
    assert.equal(requests.length, 3);
    assert.ok(requests.every((req) => req.method === 'POST' && req.url === '/api/billing'));
  });
});

test('Billing cost fallback, explicit custom billing URL, and Medium normalization', async () => {
  const { fetchEndpointQuote } = await import('../host/novelai.js');
  await withRelay(() => ({ body: { cost: 2 } }), async ({ endpoint, origin, requests }) => {
    const custom = { ...endpoint, accountUrl: `${origin}/custom/billing/` };
    const medium = await fetchEndpointQuote({ endpoint: custom, token: 'key', model: 'nai-diffusion-5-medium', steps: 50, sampler: 'other', cfgRescale: .9, batchCount: 10 });
    assert.equal(medium.totalCost, 20);
    assert.equal(requests[0].url, '/custom/billing/');
    assert.equal(requests[0].body.params.model, 'nai-diffusion-5-full-medium');
    assert.equal(requests[0].body.params.steps, 14);
    assert.equal(requests[0].body.params.sampler, 'k_euler_ancestral');
    assert.equal(requests[0].body.params.cfgRescale, 0);
    await fetchEndpointQuote({ endpoint, token: 'key', model: 'nai-diffusion-5-full-medium', steps: 32, preciseRefCount: 1 });
    assert.equal(requests[1].body.params.model, 'nai-diffusion-5-full');
    assert.equal(requests[1].body.params.steps, 32);
    const missing = await fetchEndpointQuote({ endpoint, token: '' });
    assert.equal(missing.supported, false);
    assert.equal(missing.message, '未配置 Token');
    assert.equal(requests.length, 2);
  });
});

test('Quote-image fallback always requests one sample and multiplies unit cost locally, including URL prefixes', async () => {
  const { fetchEndpointQuote } = await import('../host/novelai.js');
  for (const status of [404, 405]) {
    await withRelay((req) => req.url === '/api/billing'
      ? { status, body: { error: 'not supported' } }
      : { body: { cost: 9, unitCost: 1.11, currency: 'credits' } }, async ({ endpoint, origin, requests }) => {
      const result = await fetchEndpointQuote({ endpoint: { ...endpoint, accountUrl: '', generateUrl: `${origin}/api/ai/generate-image` }, token: 'key', batchCount: 3 });
      assert.equal(result.source, 'quote-image');
      assert.equal(result.unitCost, 1.11);
      assert.equal(result.totalCost, 3.33);
      assert.equal(requests[1].url, '/api/ai/quote-image');
      assert.deepEqual(requests[1].body, { model: 'nai-diffusion-5-full', action: 'generate', input: 'quote', parameters: { width: 832, height: 1216, steps: 28, n_samples: 1, seed: 0 } });
      await fetchEndpointQuote({ endpoint, token: 'key', batchCount: 10, preciseRefCount: 2, img2img: { enabled: true, strength: .5 } });
      assert.equal(requests[3].body.parameters.n_samples, 1);
      assert.equal(requests[3].body.parameters.director_reference_images.length, 2);
      assert.equal(requests[3].body.action, 'img2img');
    });
  }
});

test('Relay quotes preserve actionable billing and quote-image rejections and authentication errors', async () => {
  const { fetchEndpointQuote, fetchEndpointBalance, testEndpointConnection } = await import('../host/novelai.js');
  for (const status of [400, 401, 403]) {
    await withRelay(() => ({ status, body: { error: 'model params: V5 不支持此参考组合' } }), async ({ endpoint, requests }) => {
      for (const fn of [fetchEndpointQuote, fetchEndpointBalance, testEndpointConnection]) {
        const result = await fn({ endpoint, token: 'key' });
        assert.equal(result.ok, false);
        assert.equal(result.status, status);
        assert.equal(result.supported, true);
        assert.equal(status === 400 ? result.rejected : result.authError, true);
        assert.match(result.message, /V5 不支持此参考组合/);
      }
      assert.equal(requests.length, 3, 'errors must not be hidden by falling back');
      if (status === 400) {
        const derived = await fetchEndpointQuote({ endpoint: { ...endpoint, accountUrl: '' }, token: 'key' });
        assert.equal(derived.rejected, true);
        assert.equal(requests.length, 4);
      }
    });
  }
  await withRelay((req) => req.url === '/api/billing' ? { status: 404, body: {} } : { status: 400, body: { message: 'unsupported parameters' } }, async ({ endpoint, requests }) => {
    const result = await fetchEndpointQuote({ endpoint, token: 'key', batchCount: 3 });
    assert.equal(result.rejected, true);
    assert.equal(result.status, 400);
    assert.match(result.message, /unsupported parameters/);
    assert.equal(requests[1].body.parameters.n_samples, 1);
  });
});

test('Nonofficial subscription 404/405 and blank account URLs recover through billing quotes', async () => {
  const { fetchEndpointBalance, testEndpointConnection } = await import('../host/novelai.js');
  for (const status of [404, 405]) {
    await withRelay((req) => req.method === 'GET' ? { status, body: { error: 'no subscription API' } } : { body: { unitCost: 5 } }, async ({ endpoint, origin, requests }) => {
      for (const fn of [fetchEndpointBalance, testEndpointConnection]) {
        const result = await fn({ endpoint: { ...endpoint, accountUrl: `${origin}/user/subscription` }, token: 'key' });
        assert.equal(result.ok, true);
        assert.equal(result.isQuoteOnly, true);
      }
      assert.deepEqual(requests.map((req) => req.method), ['GET', 'POST', 'GET', 'POST']);
      const blank = await fetchEndpointBalance({ endpoint: { ...endpoint, accountUrl: '' }, token: 'key' });
      assert.equal(blank.isQuoteOnly, true);
      const official = await fetchEndpointBalance({ endpoint: { ...endpoint, id: 'official', accountUrl: `${origin}/user/subscription` }, token: 'key' });
      assert.equal(official.ok, false, 'official subscription errors must not silently become relay quotes');
    });
  }
});

function loadStudioService(state, dataDir, opened, extra = {}) {
  const vm = require('node:vm');
  const source = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  const helper = source.slice(source.indexOf('function collectOutputDirs('), source.indexOf('function jsonResponse('));
  const service = source.slice(source.indexOf('function createStudioService('), source.indexOf('export function apply('));
  const create = vm.runInNewContext(`${helper}\n${service}\ncreateStudioService`, {
    StudioStore: class { constructor() { this.state = state; } async ensureLoaded() { return state; } },
    createGenerationGate: () => ({}), resolveDataDir: () => dataDir, MODEL_CATALOG: [],
    dirname: path.dirname, join: path.join, resolve: path.resolve,
    mkdir: fs.promises.mkdir, stat: fs.promises.stat,
    openNativeFolder: async (file, dir) => opened.push({ file, dir }),
    ...extra,
  });
  return create({ get: (name) => name === 'credentials' ? { resolve: async () => 'test-key' } : null });
}

test('Public outputDirs and openFolder prioritize largest history folder, allow known paths, and reveal exact files', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nai-folders-'));
  try {
    const small = path.join(tmp, 'novelai-studio', 'outputs');
    const large = path.join(tmp, 'workspace', 'novelai-outputs');
    fs.mkdirSync(large, { recursive: true });
    const image = path.join(large, 'one.png');
    fs.writeFileSync(image, 'image');
    const state = { outputDir: '', endpoints: [], presets: [], history: [
      { id: 'recent', filePath: path.join(small, 'recent.png') },
      { id: 'one', filePath: image },
      { id: 'two', filePath: path.join(large, 'two.png') },
      { id: 'no-file' },
    ] };
    const opened = [];
    const service = loadStudioService(state, tmp, opened);
    let publicState = await service.getPublicState();
    assert.deepEqual(Array.from(publicState.outputDirs, (entry) => entry.dir), [large, small]);
    assert.equal(publicState.outputDirs[0].count, 2);
    assert.equal(publicState.outputDirs[0].label, 'workspace/novelai-outputs');
    assert.equal((await service.openFolder()).path, large);
    assert.equal(opened[0].dir, large);
    assert.equal((await service.openFolder({ dir: small })).path, small);
    assert.ok(fs.statSync(small).isDirectory());
    assert.equal((await service.openFolder({ imageId: 'one' })).path, image);
    assert.deepEqual(opened[2], { file: image, dir: large });
    await assert.rejects(service.openFolder({ dir: path.join(tmp, 'unrelated') }), /不允许/);
    await assert.rejects(service.openFolder({ imageId: 'missing' }), /不存在/);
    assert.equal(opened.length, 3);
    state.outputDir = path.join(tmp, 'configured');
    publicState = await service.getPublicState();
    assert.equal(publicState.outputDirs[0].dir, state.outputDir);
    assert.equal(publicState.outputDirs[0].count, 0);
    assert.equal((await service.openFolder()).path, state.outputDir);
    state.outputDir = '';
    state.history = state.history.slice(0, 2);
    publicState = await service.getPublicState();
    assert.equal(publicState.outputDirs[0].dir, small, 'equal counts retain newest-first history order');
    state.history = [];
    publicState = await service.getPublicState();
    assert.equal(publicState.outputDirs[0].dir, path.join(tmp, 'outputs'));
    assert.equal((await service.openFolder()).path, path.join(tmp, 'outputs'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('Service remote quote forwards all pricing fields but no prompt or image bytes', async () => {
  const state = { activeEndpointId: 'relay', endpoints: [{ id: 'relay', generateUrl: 'http://example.test/custom', credentialRef: 'key' }], defaults: { model: 'nai-diffusion-5-full' } };
  const calls = [];
  const service = loadStudioService(state, os.tmpdir(), [], {
    estimateGenerationCost: () => ({}), fetchEndpointQuote: async (args) => { calls.push(args); return { ok: true, totalCost: 15 }; },
  });
  const fields = { model: 'nai-diffusion-4-5-full', width: 1216, height: 832, steps: 30, scale: 6, sampler: 'k_dpmpp_2m', noiseSchedule: 'native', cfgRescale: .3, qualityToggle: false, charCount: 2, batchCount: 3, preciseRefCount: 1 };
  const result = await service.quoteGeneration({ ...fields, remoteQuote: true, prompt: 'PRIVATE', img2img: { enabled: true, strength: .6, imageBase64: 'PRIVATE_IMAGE' } });
  assert.equal(result.remoteQuote.totalCost, 15);
  for (const [key, value] of Object.entries(fields)) assert.equal(calls[0][key], value, key);
  assert.equal(calls[0].token, 'test-key');
  assert.equal(calls[0].img2img.strength, .6);
  assert.equal(JSON.stringify(calls).includes('PRIVATE'), false);
  state.endpoints[0].id = state.activeEndpointId = 'official';
  await service.quoteGeneration({ remoteQuote: true });
  assert.equal(calls.length, 1);
});

test('V5 precise references use transparent closest-bucket cover crop; V4.5 retains black contain padding', async () => {
  const vm = require('node:vm');
  const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const section = source.slice(source.indexOf('    async function normalizePreciseRefBase64('), source.indexOf('    function referenceSource('));
  let image, canvas, draw, filled;
  const normalize = vm.runInNewContext(`${section}\nnormalizePreciseRefBase64`, {
    loadImageElement: async () => image,
    document: { createElement: () => {
      canvas = { getContext: () => ({ fillRect: () => { filled = true; }, drawImage: (...args) => { draw = args; } }), toDataURL: () => 'data:image/png;base64,RESULT' };
      return canvas;
    } },
  });
  for (const [w, h] of [[832, 1216], [1216, 832], [1024, 1024], [768, 1344], [1344, 768], [704, 1408], [1408, 704]]) {
    image = { naturalWidth: w, naturalHeight: h }; filled = false;
    assert.equal(await normalize('src', true), 'RESULT');
    assert.equal(canvas.width, w); assert.equal(canvas.height, h);
    assert.equal(filled, false, 'V5 alpha canvas must not be black-filled');
  }
  image = { naturalWidth: 1000, naturalHeight: 1100 }; filled = false;
  await normalize('src', true);
  assert.equal(canvas.width, 1024); assert.equal(canvas.height, 1024);
  assert.equal(draw[1], 0); assert.ok(draw[2] < 0, 'cover must center-crop excess height');
  for (const [nw, nh, w, h] of [[1000, 1000, 1472, 1472], [500, 1000, 1024, 1536], [1000, 500, 1536, 1024]]) {
    image = { naturalWidth: nw, naturalHeight: nh }; filled = false;
    await normalize('src', false);
    assert.equal(canvas.width, w); assert.equal(canvas.height, h); assert.equal(filled, true);
    assert.ok(draw[1] >= 0 && draw[2] >= 0, 'contain fit must not crop');
  }
});
