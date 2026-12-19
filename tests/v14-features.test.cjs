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

function makeWebpChunk(type, data) {
  const header = Buffer.alloc(8);
  header.write(type, 0, 4, 'ascii');
  header.writeUInt32LE(data.length, 4);
  return Buffer.concat([header, data, Buffer.alloc(data.length & 1)]);
}

function buildWebp(chunks) {
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks]);
  const header = Buffer.alloc(8);
  header.write('RIFF');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function buildExif(payload, { be = true, prefix = false, xpComment = '' } = {}) {
  const fields = [
    [0x010e, 2, Buffer.from('ASCII-escaped description\\u732b\0')],
    [0x0131, 2, Buffer.from('NovelAI Diffusion V5 0ADF9AB7\0')],
    [0x010d, 2, Buffer.from('Art\0')], // Inline ASCII value.
    [0x013b, 2, Buffer.from('Test artist\0')],
    ...(xpComment ? [[0x9c9c, 1, Buffer.from(`${xpComment}\0`, 'utf16le')]] : []),
    [0x8769, 4, Buffer.alloc(4)],
  ];
  const subOffset = 8 + 2 + fields.length * 12 + 4;
  let nextData = subOffset + 2 + 12 + 4;
  const tiff = Buffer.alloc(nextData + fields.reduce((n, [, , data]) => n + data.length, 0) + payload.length);
  const u16 = (n, offset) => be ? tiff.writeUInt16BE(n, offset) : tiff.writeUInt16LE(n, offset);
  const u32 = (n, offset) => be ? tiff.writeUInt32BE(n, offset) : tiff.writeUInt32LE(n, offset);
  tiff.write(be ? 'MM' : 'II');
  u16(42, 2); u32(8, 4); u16(fields.length, 8);
  function writeEntry(offset, tag, type, data) {
    u16(tag, offset); u16(type, offset + 2);
    u32(type === 4 ? 1 : data.length, offset + 4);
    if (tag === 0x8769) u32(subOffset, offset + 8);
    else if (data.length <= 4) data.copy(tiff, offset + 8);
    else { u32(nextData, offset + 8); data.copy(tiff, nextData); nextData += data.length; }
  }
  fields.forEach(([tag, type, data], i) => writeEntry(10 + i * 12, tag, type, data));
  u16(1, subOffset);
  writeEntry(subOffset + 2, 0x9286, 7, payload);
  return prefix ? Buffer.concat([Buffer.from('Exif\0\0'), tiff]) : tiff;
}

function webpDimensions() {
  const data = Buffer.alloc(10);
  data[0] = 8; // EXIF flag.
  data.writeUIntLE(831, 4, 3); data.writeUIntLE(1215, 7, 3);
  return makeWebpChunk('VP8X', data);
}

const webpSampleComment = {
  model_name: 'NovelAI Diffusion V5', tag_hint_qt: 1, tag_hint_uc_preset: 2,
  seed: 123456789, steps: 23, scale: 5.5, cfg_rescale: 0.15,
  sampler: 'k_euler_ancestral', noise_schedule: 'karras',
  v4_prompt: { use_coords: true, caption: { base_caption: '2girls, 猫, café', char_captions: [
    { char_caption: 'blonde hair', centers: [{ x: 0.25, y: 0.5 }] },
    { char_caption: 'black hair', centers: [{ x: 0.75, y: 0.5 }] },
  ] } },
  v4_negative_prompt: { caption: { base_caption: 'lowres', char_captions: [
    { char_caption: 'glasses' }, { char_caption: 'hat' },
  ] } },
};

function assertWebpSample(parsed) {
  assert.equal(parsed.found, true);
  assert.equal(parsed.source, 'exif');
  assert.deepEqual(parsed.rawComment, webpSampleComment);
  assert.equal(parsed.draft.prompt, '2girls, 猫, café');
  assert.equal(parsed.draft.negativePrompt, 'lowres');
  assert.equal(parsed.draft.characters.length, 2);
  assert.equal(parsed.draft.characters[0].prompt, 'blonde hair');
  assert.equal(parsed.draft.characters[0].uc, 'glasses');
  assert.equal(parsed.draft.characters[1].uc, 'hat');
  assert.deepEqual(parsed.draft.characters[1].center, { x: 0.75, y: 0.5 });
  assert.deepEqual(parsed.draft.params, {
    width: 832, height: 1216, steps: 23, scale: 5.5, cfgRescale: 0.15,
    sampler: 'k_euler_ancestral', noiseSchedule: 'karras', seed: 123456789,
    useCoords: true, varietyPlus: false, qualityToggle: true, ucPreset: 0, model: 'nai-diffusion-5-full',
  });
}

test('WebP imports big-endian NovelAI V5 EXIF with multi-character prompts and clean UTF-8 descriptions', async () => {
  const { parseNovelAiPngMetadata, parseWebpMetadata, parseWebpChunks } = await import('../host/png-meta.js');
  for (const comment of [JSON.stringify(webpSampleComment), webpSampleComment]) {
    const info = { Description: '猫, café', Software: 'NovelAI', Source: 'NovelAI Diffusion V5 0ADF9AB7', Title: 'WebP art', Comment: comment };
    const exif = buildExif(Buffer.from(`ASCII\0\0\0${JSON.stringify(info)}\0`));
    const webp = buildWebp([webpDimensions(), makeWebpChunk('JUNK', Buffer.from('odd')), makeWebpChunk('EXIF', exif)]);
    const unpacked = parseWebpChunks(webp);
    assert.equal(unpacked.source, 'webp-exif');
    assert.equal(unpacked.chunks.Description, '猫, café');
    assert.equal(unpacked.chunks.Software, 'NovelAI');
    assert.equal(unpacked.chunks.Title, 'WebP art');
    assert.equal(unpacked.chunks.Artist, 'Test artist');
    assertWebpSample(parseNovelAiPngMetadata(webp));
    assertWebpSample(parseWebpMetadata(webp));
  }
});

test('EXIF supports either TIFF byte order, optional Exif prefix, charset prefixes and XPComment fallback', async () => {
  const { parseExifTiff } = await import('../host/png-meta.js');
  const json = JSON.stringify({ prompt: '猫, café', steps: 23 });
  for (const be of [false, true]) {
    const unicode = Buffer.from(`${json}\0`, 'utf16le');
    for (const payload of [
      Buffer.from(`${json}\0`), Buffer.from(`ASCII\0\0\0${json}\0`),
      Buffer.concat([Buffer.alloc(8), Buffer.from(`${json}\0`)]),
      Buffer.concat([Buffer.from('UNICODE\0'), be ? Buffer.from(unicode).swap16() : unicode]),
      Buffer.concat([Buffer.from('UNICODE\0'), Buffer.from([0xff, 0xfe]), unicode]),
      Buffer.concat([Buffer.from('UNICODE\0'), Buffer.from([0xfe, 0xff]), Buffer.from(unicode).swap16()]),
    ]) {
      for (const prefix of [false, true]) {
        const exif = buildExif(payload, { be, prefix, xpComment: 'fallback' });
        const original = Buffer.from(exif);
        const parsed = parseExifTiff(exif);
        assert.equal(parsed.userComment, json);
        assert.equal(parsed.chunks.Source, 'NovelAI Diffusion V5 0ADF9AB7');
        assert.equal(parsed.chunks.Title, 'Art');
        assert.deepEqual(exif, original, 'Unicode decoding must not mutate source bytes');
      }
    }
    assert.equal(parseExifTiff(buildExif(Buffer.alloc(0), { be, xpComment: json })).userComment, json);
  }
});

test('WebP handles VP8/VP8L dimensions, XMP fallback, EXIF precedence and malformed containers safely', async () => {
  const { parseNovelAiPngMetadata, parseWebpChunks, parseExifTiff } = await import('../host/png-meta.js');
  const vp8 = Buffer.alloc(10);
  vp8.set([0x9d, 0x01, 0x2a], 3); vp8.writeUInt16LE(640, 6); vp8.writeUInt16LE(480, 8);
  const vp8l = Buffer.alloc(5);
  vp8l[0] = 0x2f; vp8l.writeUInt32LE(639 | (479 << 14), 1);
  const xmp = makeWebpChunk('XMP ', Buffer.from('<rdf:Description><rdf:li>{&quot;Comment&quot;:{&quot;prompt&quot;:&quot;XMP prompt&quot;}}</rdf:li></rdf:Description>'));
  for (const chunk of [makeWebpChunk('VP8 ', vp8), makeWebpChunk('VP8L', vp8l)]) {
    const parsed = parseNovelAiPngMetadata(buildWebp([chunk, xmp]));
    assert.equal(parsed.draft.params.width, 640); assert.equal(parsed.draft.params.height, 480);
    assert.equal(parsed.draft.prompt, 'XMP prompt');
  }
  const exif = makeWebpChunk('EXIF', buildExif(Buffer.from(JSON.stringify(webpSampleComment))));
  for (const chunks of [[xmp, exif], [exif, xmp]]) assertWebpSample(parseNovelAiPngMetadata(buildWebp(chunks)));
  assert.equal(parseNovelAiPngMetadata(buildWebp([makeWebpChunk('XMP ', Buffer.from('<Comment>{"prompt":"raw JSON"}</Comment>'))])).draft.prompt, 'raw JSON');
  for (const bad of [null, Buffer.alloc(0), Buffer.from('Exif\0\0'), Buffer.from('MM\0*\xff\xff\xff\xff')]) {
    assert.deepEqual(parseExifTiff(bad), {});
  }
  const valid = buildExif(Buffer.from('{"prompt":"test"}'));
  for (let length = 0; length < valid.length; length++) assert.doesNotThrow(() => parseExifTiff(valid.subarray(0, length)));
  const countOverflow = Buffer.from(valid); countOverflow.writeUInt16BE(513, 8);
  assert.deepEqual(parseExifTiff(countOverflow), {});
  const invalidValueOffset = Buffer.from(valid); invalidValueOffset.writeUInt32BE(0xffffffff, 18);
  assert.doesNotThrow(() => parseExifTiff(invalidValueOffset));
  const truncated = makeWebpChunk('EXIF', Buffer.from('short')); truncated.writeUInt32LE(0xffffffff, 4);
  assert.deepEqual(parseWebpChunks(buildWebp([truncated])).ihdr, { width: 832, height: 1216 });
  assert.throws(() => parseNovelAiPngMetadata(buildWebp([truncated])), /NovelAI/);
  assert.throws(() => parseNovelAiPngMetadata(Buffer.from('GIF89a')), /PNG 或 WebP/);
  assert.throws(() => parseNovelAiPngMetadata(null), /PNG 或 WebP/);
});

test('NovelAI metadata normalization honors explicit parameters before V5 tag hints and model fallbacks', async () => {
  const { normalizeNovelAiMetadata } = await import('../host/png-meta.js');
  const normalize = (comment, chunks = {}) => normalizeNovelAiMetadata(comment, chunks, { width: 832, height: 1216 }).params;
  for (const [hint, preset] of [[0, 4], [2, 0], [3, 1], [4, 3], [5, 2], [99, undefined]]) {
    assert.equal(normalize({ tag_hint_uc_preset: hint }).ucPreset, preset);
  }
  assert.equal(normalize({ ucPreset: 3, tag_hint_uc_preset: 2 }).ucPreset, 3);
  assert.equal(normalize({ tag_hint_qt: 0 }).qualityToggle, false);
  assert.equal(normalize({ qualityToggle: false, tag_hint_qt: 1 }).qualityToggle, false);
  assert.equal(normalize({ qualityToggle: true, tag_hint_qt: 0 }).qualityToggle, true);
  assert.equal(normalize({}).qualityToggle, true);
  assert.equal(normalize({ model_name: 'NovelAI Diffusion V5' }).model, 'nai-diffusion-5-full');
  assert.equal(normalize({ model: 'nai-diffusion-4-5-curated', model_name: 'NovelAI Diffusion V5' }).model, 'nai-diffusion-4-5-curated');
  assert.equal(normalize({}, { Software: 'NovelAI Diffusion V5' }).model, 'nai-diffusion-5-full');
  assert.equal(normalize({}, { Source: 'NovelAI Diffusion V4.5', Software: 'NovelAI Diffusion V5' }).model, 'nai-diffusion-4-5-full');
});

const localWebpPath = process.env.NAI_TEST_WEBP_PATH || path.join(os.homedir(), 'Desktop', '152066287_p1.webp');
test('WebP imports the local original NovelAI V5 image when available', { skip: !fs.existsSync(localWebpPath) && 'Local WebP fixture is not present' }, async () => {
  const { parseNovelAiPngMetadata } = await import('../host/png-meta.js');
  const parsed = parseNovelAiPngMetadata(fs.readFileSync(localWebpPath));
  assert.equal(parsed.found, true);
  assert.equal(parsed.source, 'exif');
  assert.equal(parsed.draft.params.model, 'nai-diffusion-5-full');
  assert.ok(parsed.draft.prompt.length > 0);
  assert.ok(Number.isFinite(parsed.draft.params.seed));
  assert.ok(parsed.draft.params.steps > 0);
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

test('buildNovelAiPayload handles Img2Img, V5/V4.5 Precise Reference, and V5 Medium auto-upgrade', async () => {
  const { buildNovelAiPayload } = await import('../host/novelai.js');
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
});

test('index.js tools expose center on novelai_generate and auto-enable useCoords only when center is passed', () => {
  const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  const genIdx = indexSrc.indexOf("name: 'novelai_generate'");
  assert.ok(genIdx > 0);
  const genSection = indexSrc.slice(genIdx);
  assert.ok(genSection.includes('center:'), 'novelai_generate must define characters[].center');
  assert.ok(indexSrc.includes('useCoords'), 'tools must auto-enable useCoords when explicit center coordinates are provided');
});

test('tool renderers and workflow require card-only replies without duplicate Markdown images', () => {
  const vm = require('node:vm');
  const source = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  for (const name of ['novelai_compose', 'novelai_generate']) {
    const start = source.indexOf(`name: '${name}'`);
    assert.ok(start > 0, `${name} must exist`);
    const match = source.slice(start).match(/render: ([\s\S]*?)\n      },\n      async execute/);
    assert.ok(match, `${name} must have an output renderer`);
    const render = vm.runInNewContext(`(${match[1].trim().replace(/,$/, '')})`);
    for (const generated of [false, true]) {
      const text = render({}, {
        draftId: 'draft-test', generated, imagePath: '/tmp/image.png', filePath: '/tmp/image.png',
        endpointName: 'test', presetId: 'style', endpointId: 'endpoint', seed: 42, durationMs: 100,
      }).map((block) => block.text).join('\n');
      assert.ok(text.includes('```novelai\n{"draftId":"draft-test"}\n```'));
      assert.match(text, /ONLY (?:the|this) ```novelai block/);
      assert.ok(text.includes('do NOT also embed a Markdown image (![...](...)), file link, or call present'));
      assert.match(text, /unless the user explicitly (?:asks for the raw|requests the) file path/);
    }
  }
  const workflow = source.slice(source.indexOf("name: 'novelai-studio:workflow'"));
  assert.match(workflow, /output ONLY the novelai fenced block for each draft or generated image/);
  assert.ok(workflow.includes('do NOT also embed a Markdown image (![...](...)), link the PNG path, or call present'));
  assert.ok(workflow.includes('unless the user explicitly asks for raw file paths'));
});

test('medium preview card uses a horizontal layout with a narrow-screen stacked fallback', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  assert.match(source, /\.nais-medium-card\s*\{[^}]*display: flex;[^}]*flex-direction: row;[^}]*width: fit-content;[^}]*max-width: min\(100%, 780px\)/);
  assert.match(source, /\.nais-medium-stage img\s*\{[^}]*width: auto;[^}]*max-height: 256px;[^}]*object-fit: contain/);
  assert.match(source, /\.nais-medium-footer \.nais-tail-title\s*\{[^}]*white-space: normal;[^}]*-webkit-line-clamp: 2/);
  assert.match(source, /@media \(max-width: 560px\)\s*\{\s*\.nais-medium-card\s*\{[^}]*flex-direction: column;[^}]*width: 100%/);
});

test('medium preview keeps thumbnails and errors in the info column and hides single-image counters', () => {
  const vm = require('node:vm');
  const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const start = source.indexOf('    function createTurnTail(');
  const end = source.indexOf('    // A Markdown fence', start);
  assert.ok(start > 0 && end > start);
  const draft = { title: 'Preview title', presetId: 'style', params: { width: 832, height: 1216 } };
  const snap = { drafts: { draft: draft }, draftImages: { draft: [] }, inlineTasks: {}, presets: [{ id: 'style', name: 'Style' }], loaded: true };
  const create = vm.runInNewContext(`${source.slice(start, end)}\ncreateTurnTail`, {
    h: (type, props, ...children) => ({ type, props, children: children.flat().filter((child) => child != null) }),
    useStudioBus: () => snap, useState: (initial) => [initial, () => {}], useEffect: () => {},
    NOVELAI_TURN_DATA_KEY: 'novelai', SparklesIcon: 'SparklesIcon', SidebarOpenIcon: 'SidebarOpenIcon',
    StudioIcon: 'StudioIcon', StarButton: 'StarButton', Lightbox: 'Lightbox',
  });
  const Card = create({}, () => {}, () => {});
  const byClass = (node, name) => node.children.find((child) => child.props?.className?.split(' ').includes(name));
  for (const count of [0, 1, 2]) {
    snap.draftImages.draft = Array.from({ length: count }, (_, i) => ({ id: `img-${i}`, url: `/image-${i}.png`, seed: i, params: draft.params }));
    snap.inlineTasks.draft = { status: 'running', startedAt: Date.now(), error: 'Test error' };
    const tree = Card({ inlineItems: [{ draftId: 'draft' }], t: (key) => key });
    const card = byClass(tree, 'nais-medium-card');
    assert.equal(card.children.length, 2, 'card must have only stage and info columns');
    const [stage, footer] = card.children;
    assert.equal(stage.props.className, 'nais-medium-stage');
    assert.equal(footer.props.className, 'nais-medium-footer');
    assert.equal(Boolean(byClass(stage, 'nais-medium-counter')), count > 1);
    assert.equal(byClass(stage, 'nais-thumbs'), undefined);
    const [info, actions] = footer.children;
    assert.equal(info.props.className, 'nais-section');
    assert.equal(info.props.style.gap, '5px');
    assert.equal(info.children[0].props.className, 'nais-tail-title');
    assert.equal(info.children[1].props.className, 'nais-muted');
    const thumbs = byClass(info, 'nais-thumbs');
    assert.equal(Boolean(thumbs), count > 1);
    if (thumbs) assert.equal(thumbs.children.length, count);
    assert.equal(info.children.at(-1).props.className, 'nais-error');
    assert.equal(actions.props.className, 'nais-tail-actions');
    assert.equal(actions.children.length, 4, 'running cards retain generate, cancel, sidebar and fullscreen actions');
  }
});

test('client.js prompt syntax tokenizer handles positive/negative weights and unclosed colons', () => {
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

test('Manual connection test validates configuration and skips missing account URLs and billing APIs', async () => {
  const { testEndpointConnection } = await import('../host/novelai.js');
  const fallback = {
    ok: true, supported: false,
    message: '已确认 Token 和生图 URL 已配置（第三方端点不统一提供余额查询，可直接尝试生图）。',
  };
  await withRelay(() => ({ status: 500, body: { error: 'must not request billing' } }), async ({ endpoint, origin, requests }) => {
    for (const missing of [undefined, {}, { accountUrl: endpoint.accountUrl }]) {
      const result = await testEndpointConnection({ endpoint: missing, token: 'key' });
      assert.equal(result.ok, false);
      assert.equal(result.message, '未配置生图 API URL');
    }
    const missingToken = await testEndpointConnection({ endpoint, token: '' });
    assert.equal(missingToken.ok, false);
    assert.equal(missingToken.message, '尚未保存该端点的 API Token');
    for (const accountUrl of ['', undefined, endpoint.accountUrl, `${origin}/custom/BILLING/`]) {
      assert.deepEqual(await testEndpointConnection({ endpoint: { ...endpoint, accountUrl }, token: 'key' }), fallback);
    }
    assert.equal(requests.length, 0, 'configuration-only checks must not contact any API');
  });
});

test('Manual connection test reads subscription details only from the configured account URL', async () => {
  const { testEndpointConnection } = await import('../host/novelai.js');
  await withRelay(() => ({ body: { tier: 3, trainingStepsLeft: { fixedTrainingStepsLeft: 100, purchasedTrainingSteps: 23 } } }), async ({ endpoint, origin, requests }) => {
    const result = await testEndpointConnection({ endpoint: { ...endpoint, id: 'official', accountUrl: `${origin}/user/subscription` }, token: 'test-key' });
    assert.deepEqual(result, { ok: true, supported: true, message: '连接成功 · Opus · 剩余 Anlas: 123' });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'GET');
    assert.equal(requests[0].url, '/user/subscription');
    assert.equal(requests[0].headers.authorization, 'Bearer test-key');
    assert.equal(requests[0].body, null);
  });
});

test('Manual connection test accepts other successful account responses without subscription data', async () => {
  const { testEndpointConnection } = await import('../host/novelai.js');
  for (const response of [
    { body: {} },
    { body: null },
    { contentType: 'text/html', body: 'not subscription JSON' },
    { status: 201, body: { trainingStepsLeft: { fixedTrainingStepsLeft: 50 } } },
    { status: 204 },
  ]) {
    await withRelay(() => response, async ({ endpoint, origin, requests }) => {
      const result = await testEndpointConnection({ endpoint: { ...endpoint, accountUrl: `${origin}/account` }, token: 'key' });
      assert.deepEqual(result, { ok: true, supported: true, message: '连接成功（HTTP 200）' });
      assert.equal(requests.length, 1);
    });
  }
});

test('Manual connection test preserves account authentication and upstream errors', async () => {
  const { testEndpointConnection } = await import('../host/novelai.js');
  for (const status of [400, 401, 403, 500]) {
    await withRelay(() => ({ status, body: { error: 'account request rejected' } }), async ({ endpoint, origin, requests }) => {
      for (const id of ['official', 'relay']) {
        const result = await testEndpointConnection({ endpoint: { ...endpoint, id, accountUrl: `${origin}/account` }, token: 'key' });
        assert.equal(result.ok, false);
        assert.equal(result.supported, true);
        assert.match(result.message, /account request rejected/);
      }
      assert.equal(requests.length, 2, 'account errors must not trigger billing or quote requests');
      assert.ok(requests.every((req) => req.method === 'GET' && req.url === '/account'));
    });
  }
});

test('Manual connection test treats nonofficial account 404/405 as unsupported without further requests', async () => {
  const { testEndpointConnection } = await import('../host/novelai.js');
  for (const status of [404, 405]) {
    await withRelay(() => ({ status, body: { error: 'no subscription API' } }), async ({ endpoint, origin, requests }) => {
      const accountUrl = `${origin}/user/subscription`;
      const result = await testEndpointConnection({ endpoint: { ...endpoint, accountUrl }, token: 'key' });
      assert.deepEqual(result, {
        ok: true, supported: false,
        message: '已确认 Token 和生图 URL 已配置（第三方端点不统一提供余额查询，可直接尝试生图）。',
      });
      assert.equal(requests.length, 1);
      const official = await testEndpointConnection({ endpoint: { ...endpoint, id: 'official', accountUrl }, token: 'key' });
      assert.equal(official.ok, false, 'official subscription errors must remain visible');
      assert.equal(requests.length, 2);
      assert.ok(requests.every((req) => req.method === 'GET' && req.url === '/user/subscription'));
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

test('Studio prompt typography shares larger semibold metrics and import accepts original PNG/WebP images', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const studio = mountStudioClient();
  try {
    const shared = studio.css.match(/\.nais-hl-wrap \.nais-hl-backdrop,\s*\.nais-hl-wrap \.nais-hl-textarea\s*\{([^}]+)\}/)?.[1];
    assert.ok(shared, 'backdrop and textarea must share one typography rule');
    assert.match(shared, /font-size:\s*14\.5px;/);
    assert.match(shared, /font-weight:\s*600;/);
    assert.match(shared, /line-height:\s*1\.55;/);
    assert.match(studio.css, /\.nais-hl-prefix\s*\{[^}]*font-weight:\s*inherit;/);
    assert.match(studio.css, /\.nais-hl-textarea::placeholder\s*\{[^}]*font-weight:\s*400;/);
    assert.match(studio.css, /\.nais-char-negative\s*\{[^}]*font-size:\s*14px;[^}]*font-weight:\s*600;/);
    assert.match(studio.css, /\.nais-char-negative::placeholder\s*\{[^}]*font-weight:\s*400;/);
    assert.match(clientSrc, /accept:\s*'image\/png,image\/webp,\.png,\.webp'/);
    assert.ok(clientSrc.includes("!['image/png', 'image/webp'].includes(file.type) && !/\\.(png|webp)$/i.test(file.name)"));
    assert.equal(studio.dicts.zh['png.onlyPng'], '请选择 PNG 或 WebP 原图');
    assert.equal(studio.dicts.zh['png.imported'], '已从原图导入提示词与参数');
    assert.equal(studio.dicts.en['png.onlyPng'], 'Please select an original PNG or WebP image');
    assert.equal(studio.dicts.en['png.imported'], 'Imported prompts and parameters from original image');
  } finally { studio.dispose(); }
});

test('HighlightedTextarea disables spellcheck, keeps 1:1 glyph metrics for caret alignment, and previews use large transparent nav zones', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  assert.ok(clientSrc.includes('spellCheck: false'), 'prompt inputs must disable browser spellcheck wavy lines');
  assert.ok(/\.nais-hl-prefix\s*\{[^}]*font-weight:\s*inherit/.test(clientSrc), 'highlighted prefixes must not change font-weight');
  assert.ok(clientSrc.includes('font-kerning: none'), 'highlighted editor must disable kerning across span splits');
  assert.ok(clientSrc.includes("value.endsWith('\\n') ? '\\n ' : null"), 'backdrop must preserve trailing newline line height');
  assert.ok(/\.nais-lightbox-nav\s*\{[\s\S]*?top:\s*0;[\s\S]*?bottom:\s*0;[\s\S]*?background:\s*transparent;/m.test(clientSrc), 'lightbox prev/next must be full-height transparent hit zones');
  assert.ok(clientSrc.includes('nais-stage-nav-prev') && clientSrc.includes('nais-stage-nav-next'), 'inline and canvas preview stages must support transparent left/right page zones');
});

function mountStudioClient(storage = new Map()) {
  const vm = require('node:vm');
  const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children: children.flat().filter((child) => child != null) }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, // Render the current store snapshot without starting network refreshes.
    useMemo: (factory) => factory(),
    useRef: (current) => ({ current }),
  };
  let client, Sidebar, dicts, style;
  const dataset = {};
  const cleanups = [];
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: { load: ({ factory }) => { client = factory(() => react); } },
      localStorage: {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
      },
    },
    document: {
      documentElement: { dataset },
      createElement: () => ({ dataset: {}, remove: () => { style = null; } }),
      head: { appendChild: (node) => { style = node; } },
    },
  }, { filename: 'client.js' });
  client.apply({
    effect: (mount) => cleanups.push(mount()),
    inject: () => {},
    locale: { register: (_, value) => { dicts = value; }, bind: () => (key) => key },
    slots: {
      inject: (slot, register) => { if (slot === 'main') register(); },
      register: (_, component) => { Sidebar = component; },
    },
  });
  return {
    dicts, dataset, css: style.textContent,
    renderSidebar: () => Sidebar({ t: (key) => key }),
    dispose: () => { for (const cleanup of cleanups.reverse()) cleanup?.(); },
  };
}

function sidebarActions(root) {
  const header = root.children.find((node) => node.props?.className === 'nais-sidebar-top');
  return header.children.find((node) => node.props?.className === 'nais-row').children;
}

test('Privacy Blur labels, local persistence, and document lifecycle', () => {
  const configKey = 'dsh.novelai-studio.v1.lastConfig';
  const fallbackKey = 'dsh.novelai-studio.v1.privacyBlur';
  const storage = new Map([[fallbackKey, 'true']]);
  const studio = mountStudioClient(storage);
  assert.equal(studio.dicts.zh['card.newBlank'], '清空');
  assert.equal(studio.dicts.zh['card.privacyBlur'], '隐私遮罩');
  assert.equal(studio.dicts.en['card.newBlank'], 'Clear');
  assert.equal(studio.dicts.en['card.privacyBlur'], 'Privacy blur');

  assert.equal(studio.dataset.naisPrivacy, 'true', 'use the fallback when config has no privacy setting');
  const root = studio.renderSidebar();
  assert.equal(root.props['data-privacy'], 'true');
  const [toggle] = sidebarActions(root);
  assert.equal(toggle.props.checked, true);
  toggle.props.onChange(false);
  assert.equal(JSON.parse(storage.get(configKey)).privacyBlur, false);
  assert.equal(studio.dataset.naisPrivacy, 'false');
  assert.equal(studio.renderSidebar().props['data-privacy'], 'false');

  const { bus } = root.children.at(-1).props; // The Lightbox shares the sidebar's bus.
  bus.update({ privacyBlur: true });
  assert.equal(studio.dataset.naisPrivacy, 'true', 'bus updates also sync the document');
  studio.dispose();
  assert.equal(studio.dataset.naisPrivacy, undefined);
  bus.update({ privacyBlur: true });
  assert.equal(studio.dataset.naisPrivacy, undefined, 'dispose unsubscribes the document sync');

  const restored = mountStudioClient(storage);
  assert.equal(restored.dataset.naisPrivacy, 'false', 'a saved false overrides the fallback');
  sidebarActions(restored.renderSidebar())[0].props.onChange(true);
  assert.equal(JSON.parse(storage.get(configKey)).privacyBlur, true);
  restored.dispose();
  storage.delete(fallbackKey);
  const reopened = mountStudioClient(storage);
  assert.equal(reopened.dataset.naisPrivacy, 'true', 'a saved true restores without the fallback');
  reopened.dispose();
});

test('Privacy Blur covers each image surface and reveals only its hovered preview', () => {
  const studio = mountStudioClient();
  const css = studio.css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rulesOf = (text) => new Map([...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selectors, declarations]) => selectors.split(',').map((selector) => [selector.trim(), declarations])));
  const rules = rulesOf(css);
  const reducedMotion = rulesOf(css.split('@media (prefers-reduced-motion: reduce) {')[1] || '');
  const surfaces = [
    ['.nais-preview-stage .nais-preview-img', '.nais-preview-stage:hover .nais-preview-img', 24, '.nais-preview-img'],
    ['.nais-medium-stage img', '.nais-medium-stage:hover img', 22],
    ['.nais-gallery-preview img', '.nais-gallery-preview:hover img', 20, '.nais-gallery-img-wrap img'],
    ['.nais-preset-cover-btn img', '.nais-preset-cover-btn:hover img', 20],
    ['.nais-style-option-thumb img', '.nais-style-option:hover .nais-style-option-thumb img', 18],
    ['.nais-lightbox-stage .nais-lightbox-img', '.nais-lightbox-stage:hover .nais-lightbox-img', 28, '.nais-lightbox-img'],
    ['.nais-thumb img', '.nais-thumb:hover img', 10],
    ['.nais-tail-thumb img', '.nais-tail-thumb:hover img', 10],
    ['.nais-ref-thumb', '.nais-ref-thumb:hover', 10],
    ['.nais-ref-picker img', '.nais-ref-picker .nais-img-btn:hover img', 10],
    ['.nais-style-trigger-thumb img', '.nais-style-trigger:hover .nais-style-trigger-thumb img', 10],
  ];
  for (const [image, hover, radius, motionSelector = image] of surfaces) {
    for (const scope of ['html[data-nais-privacy="true"]', '[data-privacy="true"]']) {
      assert.ok(rules.get(`${scope} ${image}`)?.includes(`filter: blur(${radius}px);`), `${scope} ${image} must blur`);
      assert.ok(rules.get(`${scope} ${hover}`)?.includes('filter: none;'), `${scope} ${hover} must reveal`);
    }
    assert.match(reducedMotion.get(motionSelector) || '', /transition:\s*none;/, `${image} must respect reduced motion`);
  }
  studio.dispose();
});

test('Sidebar actions show Privacy Blur on all tabs and Clear on Studio even for an unsaved draft', () => {
  const storage = new Map([['dsh.novelai-studio.v1.sidebarDraft', JSON.stringify({ id: '', prompt: 'Unsaved prompt' })]]);
  const studio = mountStudioClient(storage);
  assert.equal(studio.dataset.naisPrivacy, 'false', 'privacy starts off with no saved preference');
  const { bus } = studio.renderSidebar().children.at(-1).props;
  assert.equal(bus.getSnapshot().sidebarDraft.id, '');
  const [, clear] = sidebarActions(studio.renderSidebar());
  assert.equal(clear?.type, 'button');
  assert.ok(clear.children.includes('card.newBlank'));
  clear.props.onClick();
  assert.equal(bus.getSnapshot().sidebarTab, 'studio');
  assert.match(bus.getSnapshot().sidebarDraft.id, /^blank-\d+$/);
  assert.equal(bus.getSnapshot().sidebarDraft.prompt, '');

  for (const tab of ['studio', 'presets', 'gallery', 'settings']) {
    bus.update({ sidebarTab: tab });
    const actions = sidebarActions(studio.renderSidebar());
    assert.equal(actions[0].props.label, 'card.privacyBlur', `${tab} must show the privacy toggle first`);
    assert.equal(actions.length, tab === 'studio' ? 2 : 1, 'only Studio shows Clear');
  }
  studio.dispose();
});

test('PresetsPanel renders a compact cover-first multi-column grid with single-line truncated prompt snippets', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  assert.ok(/\.nais-presets-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(/m.test(clientSrc));
  assert.ok(/\.nais-preset-hero\s*\{[\s\S]*?aspect-ratio:\s*3\s*\/\s*4/m.test(clientSrc));
  assert.ok(/\.nais-preset-snippets\s*>\s*div\s*\{[\s\S]*?text-overflow:\s*ellipsis;[\s\S]*?white-space:\s*nowrap/m.test(clientSrc));
  const panelStart = clientSrc.indexOf('function PresetsPanel(');
  const panelEnd = clientSrc.indexOf('function GalleryPanel(', panelStart);
  const panelSrc = clientSrc.slice(panelStart, panelEnd);
  const heroIdx = panelSrc.indexOf("'nais-preset-hero'");
  const bodyIdx = panelSrc.indexOf("'nais-preset-body'");
  assert.ok(heroIdx > 0 && bodyIdx > heroIdx, 'cover hero must render above compact info body');
  assert.ok(panelSrc.includes("'nais-preset-snippets'"), 'preset cards must render truncated prompt snippets');
});

test('Studio prompt editors use 14.5px semibold (600) typography identically across backdrop and textarea and accept WebP imports', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  assert.ok(/\.nais-hl-wrap \.nais-hl-backdrop,\s*\.nais-hl-wrap \.nais-hl-textarea\s*\{[\s\S]*?font-size:\s*14\.5px;[\s\S]*?font-weight:\s*600;/m.test(clientSrc));
  assert.ok(/\.nais-hl-prefix\s*\{[^}]*font-weight:\s*inherit;/m.test(clientSrc));
  assert.ok(clientSrc.includes("accept: 'image/png,image/webp,.png,.webp'"));
});

test('StylePresetPicker renders thumbnail trigger, popover grid, cover fallback, and hover zoom lightbox', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const helperStart = clientSrc.indexOf('function buildPresetFallbackCovers(');
  const helperEnd = clientSrc.indexOf('function StylePresetPicker(', helperStart);
  assert.ok(helperStart > 0 && helperEnd > helperStart, 'cover helpers must exist before StylePresetPicker');
  const helpers = new Function(
    `${clientSrc.slice(helperStart, helperEnd)}\nreturn { buildPresetFallbackCovers, resolvePresetCoverUrl, buildPresetCoverLightbox };`
  )();

  const presets = [
    { id: 'none', name: 'None' },
    { id: 'anime', name: 'Anime', coverUrl: '/covers/anime.png' },
    { id: 'oil', name: 'Oil' },
    { id: 'cleared', name: 'Cleared', coverCleared: true },
  ];
  const history = [
    { id: 'img-new', presetId: 'oil', url: '/img/oil-new.png' },
    { id: 'img-old', presetId: 'oil', url: '/img/oil-old.png' },
    { id: 'img-cleared', presetId: 'cleared', url: '/img/cleared.png' },
  ];
  const fallbacks = helpers.buildPresetFallbackCovers(history);
  assert.equal(helpers.resolvePresetCoverUrl(presets[0], fallbacks), '');
  assert.equal(helpers.resolvePresetCoverUrl(presets[1], fallbacks), '/covers/anime.png');
  assert.equal(helpers.resolvePresetCoverUrl(presets[2], fallbacks), '/img/oil-old.png', 'falls back to earliest history image');
  assert.equal(helpers.resolvePresetCoverUrl(presets[3], fallbacks), '', 'respects coverCleared flag');

  const lb = helpers.buildPresetCoverLightbox(presets, fallbacks, 'oil');
  assert.equal(lb.items.length, 2);
  assert.equal(lb.index, 1);
  assert.equal(lb.items[1].url, '/img/oil-old.png');

  assert.ok(/\.nais-style-popover\s*\{[\s\S]*?position:\s*absolute;/m.test(clientSrc));
  assert.ok(/\.nais-style-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(/m.test(clientSrc));
  assert.ok(/\.nais-style-option-zoom\s*\{[\s\S]*?opacity:\s*0;/m.test(clientSrc));
  assert.ok(/\.nais-style-option:hover \.nais-style-option-zoom,[\s\S]*?opacity:\s*1;/m.test(clientSrc));

  const wbStart = clientSrc.indexOf('function PromptWorkbench(');
  const wbEnd = clientSrc.indexOf('function buildFallbackDraftFromArgs(', wbStart);
  const wbSrc = clientSrc.slice(wbStart, wbEnd);
  assert.ok(wbSrc.includes('h(StylePresetPicker,'), 'PromptWorkbench must render StylePresetPicker');
});

test('PresetsPanel drag-and-drop reorder helper and backend /presets/reorder endpoint preserve all presets', async () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const helperStart = clientSrc.indexOf('function reorderPresetList(');
  const helperEnd = clientSrc.indexOf('function StylePresetPicker(', helperStart);
  assert.ok(helperStart > 0 && helperEnd > helperStart, 'reorderPresetList must exist before StylePresetPicker');
  const { reorderPresetList } = new Function(`${clientSrc.slice(helperStart, helperEnd)}\nreturn { reorderPresetList };`)();

  const list = [{ id: 'none' }, { id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(reorderPresetList(list, 'c', 'a').map((p) => p.id), ['none', 'c', 'a', 'b']);
  assert.deepEqual(reorderPresetList(list, 'a', 'c').map((p) => p.id), ['none', 'b', 'c', 'a']);
  assert.equal(reorderPresetList(list, 'a', 'a'), list);
  assert.equal(reorderPresetList(list, 'missing', 'a'), list);

  const panelStart = clientSrc.indexOf('function PresetsPanel(');
  const panelEnd = clientSrc.indexOf('function GalleryPanel(', panelStart);
  const panelSrc = clientSrc.slice(panelStart, panelEnd);
  assert.ok(panelSrc.includes("apiPost('/presets/reorder'"), 'PresetsPanel must persist order via /presets/reorder');
  assert.ok(panelSrc.includes('draggable: canDrag'), 'preset cards must be draggable when not editing');
  assert.ok(panelSrc.includes('onDragStart:') && panelSrc.includes('onDrop:'), 'preset cards must wire drag events');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nais-reorder-'));
  const prevDshHome = process.env.DSH_HOME;
  process.env.DSH_HOME = tmpDir;
  try {
    const routes = new Map();
    const { apply } = await import(`../index.js?reorder=${Date.now()}`);
    apply({
      effect: () => {},
      get: (name) => (name === 'credentials' ? { resolve: async () => '' } : null),
      inject: (deps, fn) => {
        if (Array.isArray(deps) && deps.includes('connection')) {
          fn({
            effect: (cb) => cb(),
            connection: {
              fetch: {
                register: (def) => routes.set(def.path, def.fetch),
              },
            },
          });
        }
      },
    });
    const reorderHandler = routes.get('/api/novelai-studio/presets/reorder');
    assert.equal(typeof reorderHandler, 'function', '/presets/reorder route must be registered');

    const stateHandler = routes.get('/api/novelai-studio/state');
    const initial = await (await stateHandler(new Request('http://localhost/api/novelai-studio/state'))).json();
    const ids = initial.presets.map((p) => p.id);
    assert.ok(ids.length >= 3);

    // Move last preset to front, include a duplicate and an unknown id to verify safety
    const targetOrder = [ids.at(-1), ids[0], ids.at(-1), 'nonexistent-id'];
    const reorderRes = await (await reorderHandler(new Request('http://localhost/api/novelai-studio/presets/reorder', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ids: targetOrder }),
    }))).json();
    assert.equal(reorderRes.ok, true);
    const expectedIds = [ids.at(-1), ...ids.slice(0, -1)];
    assert.deepEqual(reorderRes.presets.map((p) => p.id), expectedIds);

    // Verify order persists across reload
    const after = await (await stateHandler(new Request('http://localhost/api/novelai-studio/state'))).json();
    assert.deepEqual(after.presets.map((p) => p.id), expectedIds);
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = prevDshHome;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PromptWorkbench allows queuing additional generations while waiting and freezes per-batch snapshots', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
  const helperStart = clientSrc.indexOf('function cloneGenerationSnapshot(');
  const helperEnd = clientSrc.indexOf('function PromptWorkbench(', helperStart);
  assert.ok(helperStart > 0 && helperEnd > helperStart, 'cloneGenerationSnapshot must exist before PromptWorkbench');
  const { cloneGenerationSnapshot } = new Function(`${clientSrc.slice(helperStart, helperEnd)}\nreturn { cloneGenerationSnapshot };`)();

  const chars = [{ id: 'c1', prompt: 'girl', center: { x: 0.25, y: 0.5 } }];
  const params = { width: 832, height: 1216, steps: 28, scale: 5 };
  const img2img = { refId: 'ref-1.png', strength: 0.65 };
  const preciseRefs = [{ id: 'r1', refId: 'ref-2.png', strength: 1 }];
  const payload = { presetId: 'style-a', applyStylePreset: true, prompt: 'sunrise', characters: chars, params };

  const snap = cloneGenerationSnapshot(payload, img2img, preciseRefs, { seed: 42 });
  // Mutate live form values immediately after queuing (e.g. switching style preset and editing prompt/coords)
  payload.presetId = 'style-b';
  payload.prompt = 'moonlight';
  chars[0].prompt = 'boy';
  chars[0].center.x = 0.75;
  params.steps = 14;
  img2img.strength = 0.9;
  preciseRefs[0].strength = 0.2;

  assert.equal(snap.draftPayload.presetId, 'style-a');
  assert.equal(snap.draftPayload.prompt, 'sunrise');
  assert.equal(snap.draftPayload.characters[0].prompt, 'girl');
  assert.equal(snap.draftPayload.characters[0].center.x, 0.25);
  assert.equal(snap.params.steps, 28);
  assert.equal(snap.params.seed, 42);
  assert.equal(snap.img2img.strength, 0.65);
  assert.equal(snap.preciseRefs[0].strength, 1);

  const wbStart = clientSrc.indexOf('function PromptWorkbench(');
  const wbEnd = clientSrc.indexOf('function buildFallbackDraftFromArgs(', wbStart);
  const wbSrc = clientSrc.slice(wbStart, wbEnd);
  assert.ok(!wbSrc.includes('disabled: generating || saving'), 'Generate button must remain clickable while generating');
  assert.ok(wbSrc.includes('activeBatchesRef'), 'PromptWorkbench must track concurrent batches');
  assert.ok(wbSrc.includes('pendingDraftSaveRef'), 'PromptWorkbench must deduplicate initial draft creation across concurrent clicks');
  assert.ok(wbSrc.includes('cloneGenerationSnapshot('), 'handleGenerate must snapshot live inputs per batch');
});
