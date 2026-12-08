import { inflateSync, gunzipSync } from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_TEXT_BYTES = 8 * 1024 * 1024;
const MAX_PIXEL_BYTES = 256 * 1024 * 1024;
const NO_METADATA = '未在该 PNG 图片中检测到 NovelAI 提示词元数据（可能已被压缩或转换为非原图）';

export function crc32(typeAndDataBuf) {
  let crc = 0xffffffff;
  for (const byte of typeAndDataBuf) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildPngChunk(type, dataBuf) {
  const chunk = Buffer.alloc(dataBuf.length + 12);
  chunk.writeUInt32BE(dataBuf.length, 0);
  chunk.write(type, 4, 4, 'ascii');
  dataBuf.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, chunk.length - 4)), chunk.length - 4);
  return chunk;
}

function readRawPngChunks(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('文件不是有效的 PNG 图片');
  }
  const chunks = [];
  for (let offset = 8; offset < buffer.length;) {
    if (offset + 12 > buffer.length) throw new Error('PNG 数据不完整');
    const length = buffer.readUInt32BE(offset);
    if (length > buffer.length - offset - 12) throw new Error('PNG 数据块长度无效');
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if ((!chunks.length && type !== 'IHDR') || (type === 'IHDR' && (chunks.length || length !== 13))) {
      throw new Error('PNG IHDR 数据块无效');
    }
    const end = offset + length + 12;
    chunks.push({ type, data: buffer.subarray(offset + 8, end - 4), start: offset, end });
    offset = end;
    if (type === 'IEND') {
      if (length !== 0) throw new Error('PNG IEND 数据块无效');
      return chunks;
    }
  }
  throw new Error('PNG 数据不完整');
}

export function transplantPngMetadata(sourcePngBuf, targetPngBuf) {
  const textTypes = new Set(['tEXt', 'zTXt', 'iTXt']);
  let metadata;
  try {
    metadata = readRawPngChunks(sourcePngBuf).filter((chunk) => textTypes.has(chunk.type));
  } catch {
    return targetPngBuf;
  }
  if (!metadata.length) {
    try {
      const parsed = parseNovelAiPngMetadata(sourcePngBuf);
      if (parsed.found && Object.keys(parsed.rawComment || {}).length) {
        const entries = [['Software', 'NovelAI'], ['Comment', JSON.stringify(parsed.rawComment)]];
        if (parsed.draft?.prompt) entries.push(['Description', parsed.draft.prompt]);
        metadata = entries.map(([key, value]) => ({ type: 'tEXt', data: Buffer.from(`${key}\0${value}`, 'utf8') }));
      }
    } catch {}
  }
  if (!metadata.length) return targetPngBuf;

  const targetChunks = readRawPngChunks(targetPngBuf);
  const ihdrEnd = 8 + 4 + 4 + targetPngBuf.readUInt32BE(8) + 4;
  const keyword = (data) => {
    const end = data.indexOf(0);
    return end < 1 ? null : data.toString('latin1', 0, end);
  };
  const keywords = new Set(metadata.map((chunk) => keyword(chunk.data)).filter((key) => key !== null));
  const parts = [targetPngBuf.subarray(0, ihdrEnd), ...metadata.map((chunk) => buildPngChunk(chunk.type, chunk.data))];
  for (const chunk of targetChunks.slice(1)) {
    if (textTypes.has(chunk.type) && keywords.has(keyword(chunk.data))) continue;
    parts.push(targetPngBuf.subarray(chunk.start, chunk.end));
  }
  parts.push(targetPngBuf.subarray(targetChunks.at(-1).end));
  return Buffer.concat(parts);
}

function decodeText(data) {
  const utf8 = data.toString('utf8');
  return Buffer.from(utf8, 'utf8').equals(data) ? utf8 : data.toString('latin1');
}

export function parsePngTextChunk(type, data) {
  const separator = data.indexOf(0);
  if (separator < 1 || separator > 79) return null;
  const keyword = data.subarray(0, separator).toString('latin1');
  let text = data.subarray(separator + 1);
  if (type === 'zTXt') {
    if (text.length < 2 || text[0] !== 0) return null;
    text = inflateSync(text.subarray(1), { maxOutputLength: MAX_TEXT_BYTES });
  } else if (type === 'iTXt') {
    if (text.length < 4 || text[0] > 1 || text[1] !== 0) return null;
    const compressed = text[0] === 1;
    const languageEnd = text.indexOf(0, 2);
    const translatedEnd = languageEnd < 0 ? -1 : text.indexOf(0, languageEnd + 1);
    if (translatedEnd < 0) return null;
    text = text.subarray(translatedEnd + 1);
    if (compressed) text = inflateSync(text, { maxOutputLength: MAX_TEXT_BYTES });
  }
  if (text.length > MAX_TEXT_BYTES) throw new Error('PNG 文本元数据过大');
  return [keyword, type === 'iTXt' ? text.toString('utf8') : decodeText(text)];
}

export function parsePngChunks(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('文件不是有效的 PNG 图片');
  }
  const chunks = Object.create(null);
  const idat = [];
  let ihdr = null;
  let ended = false;
  for (let offset = 8; offset < buffer.length;) {
    if (offset + 12 > buffer.length) throw new Error('PNG 数据不完整');
    const length = buffer.readUInt32BE(offset);
    if (length > buffer.length - offset - 12) throw new Error('PNG 数据块长度无效');
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += length + 12;
    if (!ihdr && type !== 'IHDR') throw new Error('PNG 缺少 IHDR 数据块');
    if (type === 'IHDR') {
      if (ihdr || length !== 13) throw new Error('PNG IHDR 数据块无效');
      ihdr = {
        width: data.readUInt32BE(0), height: data.readUInt32BE(4),
        bitDepth: data[8], colorType: data[9], compression: data[10], filter: data[11], interlace: data[12],
      };
      if (!ihdr.width || !ihdr.height) throw new Error('PNG 图片尺寸无效');
    } else if (['tEXt', 'zTXt', 'iTXt'].includes(type)) {
      // A damaged ancillary text entry must not hide other valid entries.
      try {
        const entry = parsePngTextChunk(type, data);
        if (entry) chunks[entry[0]] = entry[1];
      } catch {}
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      if (length !== 0) throw new Error('PNG IEND 数据块无效');
      ended = true;
      break;
    }
  }
  if (!ihdr || !ended) throw new Error('PNG 数据不完整');
  return { chunks, ihdr, idat };
}

export function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : (pb <= pc ? b : c);
}

export function decodePngScanlines(ihdr, idat, { lazy = false } = {}) {
  if (ihdr.bitDepth !== 8 || ![2, 6].includes(ihdr.colorType) || ihdr.interlace !== 0 || ihdr.compression !== 0 || ihdr.filter !== 0) return null;
  const channels = ihdr.colorType === 6 ? 4 : 3;
  const stride = ihdr.width * channels;
  const expected = (stride + 1) * ihdr.height;
  if (!Number.isSafeInteger(expected) || expected > MAX_PIXEL_BYTES || !idat.length) return null;
  const scanlines = inflateSync(Buffer.concat(idat), { maxOutputLength: expected });
  if (scanlines.length !== expected) throw new Error('PNG 像素数据长度无效');
  const pixels = Buffer.allocUnsafe(stride * ihdr.height);
  let decodedRows = 0;
  function ensureRows(count) {
    for (; decodedRows < count; decodedRows += 1) {
      const y = decodedRows;
      const row = y * stride;
      const input = y * (stride + 1);
      const filter = scanlines[input];
      if (filter > 4) throw new Error('PNG 使用了未知的扫描线过滤器');
      if (filter === 0) {
        scanlines.copy(pixels, row, input + 1, input + 1 + stride);
        continue;
      }
      for (let i = 0; i < stride; i += 1) {
        const left = i >= channels ? pixels[row + i - channels] : 0;
        const up = y > 0 ? pixels[row + i - stride] : 0;
        const upperLeft = y > 0 && i >= channels ? pixels[row + i - stride - channels] : 0;
        const predictor = filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : paethPredictor(left, up, upperLeft);
        pixels[row + i] = (scanlines[input + 1 + i] + predictor) & 255;
      }
    }
  }
  if (!lazy) ensureRows(ihdr.height);
  return { pixels, channels, ensureRows };
}

export function readStealthMetadata(ihdr, idat) {
  const decoded = decodePngScanlines(ihdr, idat, { lazy: true });
  if (!decoded) return null;
  const { pixels, channels, ensureRows } = decoded;
  const pixelCount = ihdr.width * ihdr.height;
  function readChannel(useAlpha) {
    const bitsPerPixel = useAlpha ? 1 : 3;
    const capacity = pixelCount * bitsPerPixel;
    let bitOffset = 0;
    function readBytes(length) {
      if (length * 8 > capacity - bitOffset) return null;
      const bytes = Buffer.allocUnsafe(length);
      for (let i = 0; i < length; i += 1) {
        let byte = 0;
        for (let b = 0; b < 8; b += 1) {
          const pixel = Math.floor(bitOffset / bitsPerPixel);
          const x = Math.floor(pixel / ihdr.height), y = pixel % ihdr.height;
          const channel = useAlpha ? 3 : bitOffset % 3;
          ensureRows(y + 1);
          byte = (byte << 1) | (pixels[(y * ihdr.width + x) * channels + channel] & 1);
          bitOffset += 1;
        }
        bytes[i] = byte;
      }
      return bytes;
    }
    // Only inspect the 15-byte magic, never build a bit string for the whole image.
    const header = readBytes(15)?.toString('latin1');
    const prefix = useAlpha ? 'stealth_png' : 'stealth_rgb';
    if (header !== `${prefix}comp` && header !== `${prefix}info`) return null;
    const lengthBytes = readBytes(4);
    if (!lengthBytes) return null;
    const bitLen = lengthBytes.readUInt32BE(0);
    if (bitLen % 8 !== 0 || bitLen / 8 > MAX_TEXT_BYTES) return null;
    const payload = readBytes(bitLen / 8);
    if (!payload) return null;
    return (header.endsWith('comp') ? gunzipSync(payload, { maxOutputLength: MAX_TEXT_BYTES }) : payload).toString('utf8');
  }
  return (channels === 4 ? readChannel(true) : null) ?? readChannel(false);
}

function parseComment(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

export function inferNovelAiModel(value) {
  if (typeof value !== 'string') return undefined;
  if (/nai-diffusion-5(?:-full)?-medium|\bv5\b.*\bmedium\b/i.test(value)) return 'nai-diffusion-5-full-medium';
  if (/nai-diffusion-5-curated|\bv5\b.*\bcurated\b/i.test(value)) return 'nai-diffusion-5-curated';
  if (/nai-diffusion-5|\bv5\b/i.test(value)) return 'nai-diffusion-5-full';
  if (/nai-diffusion-4-5-curated|v4\.5.*curated/i.test(value)) return 'nai-diffusion-4-5-curated';
  if (/nai-diffusion-4-5|\bv4\.5\b/i.test(value)) return 'nai-diffusion-4-5-full';
  return undefined;
}

export function normalizeNovelAiMetadata(comment, chunks, ihdr) {
  const positive = comment.v4_prompt?.caption;
  const negative = comment.v4_negative_prompt?.caption;
  const characters = (Array.isArray(positive?.char_captions) ? positive.char_captions : []).map((char, i) => {
    const fallback = comment.characterPrompts?.[i];
    const uc = negative?.char_captions?.[i]?.char_caption ?? (typeof fallback === 'string' ? fallback : fallback?.uc ?? fallback?.negative_prompt);
    return {
      id: `char-${i + 1}`, label: `角色 ${i + 1}`, prompt: char?.char_caption || '', uc: uc || '',
      center: char?.centers?.[0] || { x: 0.5, y: 0.5 }, enabled: true,
    };
  });
  return {
    title: chunks.Title || comment.title || '',
    prompt: positive?.base_caption ?? comment.prompt ?? chunks.Description ?? '',
    negativePrompt: negative?.base_caption ?? comment.uc ?? comment.negative_prompt ?? '',
    characters,
    params: {
      width: comment.width || ihdr.width, height: comment.height || ihdr.height,
      steps: comment.steps, scale: comment.scale, cfgRescale: comment.cfg_rescale ?? 0,
      sampler: comment.sampler, noiseSchedule: comment.noise_schedule, seed: comment.seed,
      useCoords: Boolean(comment.v4_prompt?.use_coords ?? comment.use_coords),
      varietyPlus: Boolean(comment.skip_cfg_above_sigma),
      qualityToggle: typeof comment.qualityToggle === 'boolean' ? comment.qualityToggle : true,
      ucPreset: typeof comment.ucPreset === 'number' ? comment.ucPreset : undefined,
      model: inferNovelAiModel(comment.model) ?? inferNovelAiModel(chunks.Source),
    },
  };
}

export function parseNovelAiPngMetadata(buffer) {
  const { chunks, ihdr, idat } = parsePngChunks(buffer);
  let source = 'chunk';
  let raw = chunks.Comment;
  if (!raw) {
    let stealth = null;
    try { stealth = readStealthMetadata(ihdr, idat); } catch {}
    if (stealth) {
      const info = parseComment(stealth);
      // NovelAI stealth embeds the entire PNG text dictionary, with Comment itself JSON-encoded.
      if (info.Comment !== undefined) {
        for (const key of ['Description', 'Title', 'Software', 'Source']) {
          if (typeof info[key] === 'string' && !chunks[key]) chunks[key] = info[key];
        }
        raw = info.Comment;
      } else {
        raw = stealth;
      }
      source = 'stealth';
    }
  }
  const rawComment = parseComment(raw);
  const draft = normalizeNovelAiMetadata(rawComment, chunks, ihdr);
  if (!draft.prompt && !(typeof raw === 'string' && raw.trim()) && !Object.keys(rawComment).length) throw new Error(NO_METADATA);
  return { found: true, source, rawComment, draft };
}
