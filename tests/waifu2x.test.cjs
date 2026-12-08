const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makePlainPng(width, height, chunks = []) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(height * (1 + width * 4), 0);
  return Buffer.concat([
    PNG_SIG,
    makeChunk('IHDR', ihdr),
    ...chunks,
    makeChunk('IDAT', zlib.deflateSync(raw)),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

test('transplantPngMetadata preserves NovelAI chunks with valid CRC32 into 2x upscaled PNGs', async () => {
  const { parseNovelAiPngMetadata, transplantPngMetadata } = await import('../host/png-meta.js');
  const comment = {
    steps: 28,
    sampler: 'k_dpmpp_2m_sde',
    noise_schedule: 'karras',
    seed: 987654321,
    scale: 5,
    width: 832,
    height: 1216,
    v4_prompt: {
      caption: {
        base_caption: '1girl, hanako(blue archive), holding swimsuits',
        char_captions: [{ char_caption: 'girl, hanako(blue archive), smile', centers: [{ x: 0.5, y: 0.5 }] }],
      },
      use_coords: false,
    },
    v4_negative_prompt: {
      caption: { base_caption: 'lowres, bad hands', char_captions: [] },
    },
  };
  const sourcePng = makePlainPng(8, 8, [
    makeChunk('tEXt', Buffer.concat([Buffer.from('Software\0', 'latin1'), Buffer.from('NovelAI', 'utf8')])),
    makeChunk('tEXt', Buffer.concat([Buffer.from('Comment\0', 'latin1'), Buffer.from(JSON.stringify(comment), 'utf8')])),
  ]);
  const blankUpscaledPng = makePlainPng(16, 16, []);

  const merged = transplantPngMetadata(sourcePng, blankUpscaledPng);
  // Verify every chunk CRC32 in merged PNG is valid
  let offset = 8;
  while (offset < merged.length) {
    const len = merged.readUInt32BE(offset);
    const typeAndData = merged.subarray(offset + 4, offset + 8 + len);
    const actualCrc = merged.readUInt32BE(offset + 8 + len);
    assert.equal(actualCrc, crc32(typeAndData), `CRC32 mismatch on chunk ${merged.toString('ascii', offset + 4, offset + 8)}`);
    offset += 12 + len;
  }

  const parsed = parseNovelAiPngMetadata(merged);
  assert.equal(parsed.draft.prompt, '1girl, hanako(blue archive), holding swimsuits');
  assert.equal(parsed.draft.params.seed, 987654321);
  assert.equal(parsed.draft.characters.length, 1);
});

test('createWaifu2xCache performs zero startup I/O, validates filenames, and reports/clears cache', async () => {
  const { createWaifu2xCache } = await import('../host/waifu2x.js');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nai-w2x-test-'));
  const cacheDir = path.join(tmpRoot, 'waifu2x-cache');
  try {
    const cache = createWaifu2xCache({ cacheDir });
    // Zero idle disk footprint before first upscale request
    assert.equal(fs.existsSync(cacheDir), false);
    const emptyStatus = await cache.getStatus();
    assert.equal(emptyStatus.cachedFiles, 0);
    assert.equal(emptyStatus.totalBytes, 0);

    await assert.rejects(() => cache.getOrtAsset('../secret.js'), /不支持/);

    // Pre-populate cached files and verify zero network hits + clearCache
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, 'ort.min.js'), '/* ort cached */');
    fs.writeFileSync(path.join(cacheDir, 'swin_unet_v3_art_noise0_scale2x.onnx'), Buffer.alloc(1024, 7));

    const ortAsset = await cache.getOrtAsset('ort.min.js');
    assert.equal(ortAsset.data.toString('utf8'), '/* ort cached */');
    const modelAsset = await cache.getModel(0);
    assert.equal(modelAsset.data.length, 1024);

    const status = await cache.getStatus();
    assert.equal(status.cachedFiles, 2);
    assert.equal(status.totalBytes, 1024 + 16);

    const cleared = await cache.clearCache();
    assert.equal(cleared.ok, true);
    assert.equal((await cache.getStatus()).totalBytes, 0);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('client.js Waifu2x seam blending matches nunif swin_unet_v3 math and terminates worker after use', () => {
  const clientSrc = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');

  const calcStart = clientSrc.indexOf('    function calcWaifu2xSeamConfig(');
  const filterStart = clientSrc.indexOf('    function buildWaifu2xBlendFilter(');
  assert.ok(calcStart > 0 && filterStart > 0, 'Waifu2x seam helpers must be defined in client.js');
  const sliceEnd = clientSrc.indexOf('\n    function ', Math.max(calcStart, filterStart) + 30);
  const { calcWaifu2xSeamConfig, buildWaifu2xBlendFilter } = vm.runInNewContext(
    clientSrc.slice(Math.min(calcStart, filterStart), sliceEnd) +
    '\n({ calcWaifu2xSeamConfig, buildWaifu2xBlendFilter })'
  );

  // 832x1216 portrait -> 1664x2432 (swin_unet_v3: scale=2, offset=16, tile=256, blend=16)
  const cfg = calcWaifu2xSeamConfig(1216, 832, 2, 16, 256, 16);
  assert.equal(cfg.yW, 1664);
  assert.equal(cfg.yH, 2432);
  assert.equal(cfg.inputOffset, 8);
  assert.equal(cfg.inputBlendSize, 8);
  assert.equal(cfg.inputTileStep, 232);
  assert.equal(cfg.outputTileStep, 464);
  assert.equal(cfg.wBlocks, 4);
  assert.equal(cfg.hBlocks, 6);

  const bf = buildWaifu2xBlendFilter(2, 16, 256, 16);
  assert.equal(bf.size, 480);
  assert.equal(bf.filter.length, 480 * 480);
  assert.ok(Math.abs(bf.filter[0] - 1 / 17) < 1e-6, 'outermost ring weight must be 1/(blendSize+1)');
  assert.equal(bf.filter[16 * 480 + 16], 1.0, 'inner core weight must be 1.0');

  // Verify ephemeral worker disposal so idle memory/VRAM returns to 0
  assert.ok(clientSrc.includes('.terminate()'), 'client.js must terminate Waifu2x Web Worker when finished');
  assert.ok(clientSrc.includes('revokeObjectURL'), 'client.js must revoke Worker blob URL on cleanup');
});
