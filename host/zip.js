import { inflateRawSync } from 'node:zlib';

const SIG_EOCD = 0x06054b50;
const SIG_CD = 0x02014b50;
const SIG_LOCAL = 0x04034b50;

/**
 * Extract files from a standard PKZIP buffer using only Node built-in zlib.
 * Supports Stored (method 0) and Deflate (method 8) entries.
 * @param {Buffer} buffer
 * @returns {Array<{ name: string, data: Buffer }>}
 */
export function extractZipEntries(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
    throw new Error('Invalid ZIP payload: buffer too short');
  }

  // Locate End of Central Directory (EOCD) scanning backwards up to 64 KiB + 22 bytes.
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === SIG_EOCD) {
      const commentLen = buffer.readUInt16LE(i + 20);
      if (i + 22 + commentLen === buffer.length) {
        eocdOffset = i;
        break;
      }
    }
  }

  // Fallback: walk local file headers directly if EOCD wasn't found.
  if (eocdOffset === -1) {
    return extractFromLocalHeaders(buffer);
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries = [];
  let offset = cdOffset;

  for (let i = 0; i < totalEntries && offset + 46 <= buffer.length; i += 1) {
    if (buffer.readUInt32LE(offset) !== SIG_CD) break;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const commentLen = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString('utf8');
    offset += 46 + nameLen + extraLen + commentLen;

    if (localHeaderOffset + 30 > buffer.length) continue;
    if (buffer.readUInt32LE(localHeaderOffset) !== SIG_LOCAL) continue;
    const localNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) continue;

    const raw = buffer.subarray(dataStart, dataEnd);
    let data;
    if (method === 0) {
      data = Buffer.from(raw);
    } else if (method === 8) {
      data = inflateRawSync(raw);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
    }
    entries.push({ name, data });
  }

  return entries;
}

function extractFromLocalHeaders(buffer) {
  const entries = [];
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === SIG_LOCAL) {
    const flags = buffer.readUInt16LE(offset + 6);
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLen).toString('utf8');
    const dataStart = offset + 30 + nameLen + extraLen;
    if ((flags & 0x08) !== 0 || compressedSize === 0) {
      break;
    }
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) break;
    const raw = buffer.subarray(dataStart, dataEnd);
    const data = method === 0 ? Buffer.from(raw) : method === 8 ? inflateRawSync(raw) : null;
    if (data) entries.push({ name, data });
    offset = dataEnd;
  }
  return entries;
}

/**
 * Detect image media type and file extension by magic bytes.
 * @param {Buffer} buf
 * @returns {{ mediaType: string, ext: string } | null}
 */
export function detectImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mediaType: 'image/png', ext: 'png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mediaType: 'image/jpeg', ext: 'jpg' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mediaType: 'image/webp', ext: 'webp' };
  }
  return null;
}

/**
 * Decode an upstream image generation response body into one or more image buffers.
 * Automatically handles:
 *  1) NovelAI official ZIP archive (PK..)
 *  2) Direct PNG / JPEG / WebP binary responses from third-party proxies
 *  3) JSON payloads containing base64 (`image`, `images`, `data[].b64_json`, `data[].image`)
 * @param {Buffer} body
 * @param {string} contentType
 * @returns {Array<{ data: Buffer, mediaType: string, ext: string, name: string }>}
 */
export function decodeGeneratedImages(body, contentType = '') {
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw new Error('Upstream returned an empty response body');
  }

  // 1. Direct image binary
  const direct = detectImageType(body);
  if (direct) {
    return [{ data: body, ...direct, name: `image_0.${direct.ext}` }];
  }

  // 2. ZIP archive (PK magic)
  if (body.length >= 4 && body[0] === 0x50 && body[1] === 0x4b && (body[2] === 0x03 || body[2] === 0x05)) {
    const entries = extractZipEntries(body);
    const images = [];
    for (const entry of entries) {
      const detected = detectImageType(entry.data);
      if (detected) {
        images.push({ data: entry.data, ...detected, name: entry.name });
      }
    }
    if (images.length === 0) {
      throw new Error('Upstream ZIP archive contained no readable PNG/JPEG/WebP image');
    }
    return images;
  }

  // 3. JSON payload (some third-party proxies wrap images in JSON)
  const ct = String(contentType).toLowerCase();
  const trimmedHead = body.subarray(0, 64).toString('utf8').trimStart();
  if (ct.includes('json') || trimmedHead.startsWith('{') || trimmedHead.startsWith('[')) {
    let parsed;
    try {
      parsed = JSON.parse(body.toString('utf8'));
    } catch {
      throw new Error('Upstream returned unreadable JSON response');
    }
    const candidates = [];
    if (typeof parsed?.image === 'string') candidates.push(parsed.image);
    if (typeof parsed?.b64_json === 'string') candidates.push(parsed.b64_json);
    if (Array.isArray(parsed?.images)) {
      for (const item of parsed.images) {
        if (typeof item === 'string') candidates.push(item);
        else if (typeof item?.b64_json === 'string') candidates.push(item.b64_json);
        else if (typeof item?.image === 'string') candidates.push(item.image);
      }
    }
    if (Array.isArray(parsed?.data)) {
      for (const item of parsed.data) {
        if (typeof item === 'string') candidates.push(item);
        else if (typeof item?.b64_json === 'string') candidates.push(item.b64_json);
        else if (typeof item?.image === 'string') candidates.push(item.image);
      }
    }
    const images = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const cleaned = candidates[i].replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
      const buf = Buffer.from(cleaned, 'base64');
      const detected = detectImageType(buf);
      if (detected) {
        images.push({ data: buf, ...detected, name: `image_${i}.${detected.ext}` });
      }
    }
    if (images.length > 0) return images;
    const apiMessage = parsed?.message || parsed?.error?.message || parsed?.error || parsed?.detail;
    if (apiMessage) {
      throw new Error(typeof apiMessage === 'string' ? apiMessage : JSON.stringify(apiMessage));
    }
  }

  const preview = body.subarray(0, 240).toString('utf8').replace(/\s+/g, ' ').trim();
  throw new Error(`Unrecognized upstream response (${contentType || 'unknown type'}): ${preview || `${body.length} bytes`}`);
}
