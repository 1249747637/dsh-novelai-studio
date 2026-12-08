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
