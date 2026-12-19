import { mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import {
  StudioStore,
  DEFAULT_PARAMS,
  normalizeCharacters,
  normalizeEndpoint,
  normalizeMaxConcurrency,
  normalizeWaifu2xNoise,
  normalizeImg2ImgMeta,
  normalizePreciseRefsMeta,
  normalizeParams,
  normalizePreset,
  resolveDataDir,
} from './host/store.js';
import {
  MODEL_CATALOG,
  composeFinalPrompts,
  generateImageWithEndpoint,
  testEndpointConnection,
} from './host/novelai.js';
import { parseNovelAiPngMetadata, transplantPngMetadata } from './host/png-meta.js';
import { createWaifu2xCache, ORT_ASSETS } from './host/waifu2x.js';
import { detectImageType } from './host/zip.js';
import { createGenerationGate } from './host/generation-gate.js';
import { startLocalBridgeServer } from './host/bridge.js';

export const name = 'novelai-studio';

const API_BASE = '/api/novelai-studio';
const REF_ID_PATTERN = /^ref-[a-zA-Z0-9_-]+\.(png|jpg|webp)$/;
const MAX_REF_BYTES = 20 * 1024 * 1024;
const MAX_PNG_BYTES = 30 * 1024 * 1024;

function decodeImageDataUrl(value, maxBytes) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('请提供图片数据');
  // Bound encoded input before allocating a decoded buffer.
  if (value.length > Math.ceil(maxBytes / 3) * 4 + 4096) throw new Error(`图片不能超过 ${maxBytes / 1024 / 1024} MB`);
  const cleaned = value.trim().replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/i, '').replace(/\s+/g, '');
  if (!cleaned || !/^[a-zA-Z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 === 1) throw new Error('图片 Base64 数据无效');
  const buffer = Buffer.from(cleaned, 'base64');
  if (buffer.length > maxBytes) throw new Error(`图片不能超过 ${maxBytes / 1024 / 1024} MB`);
  return buffer;
}

async function readBoundedImage(filePath, maxBytes) {
  const info = await stat(filePath);
  if (!info.isFile()) throw new Error('图片文件不存在');
  if (info.size > maxBytes) throw new Error(`图片不能超过 ${maxBytes / 1024 / 1024} MB`);
  const data = await readFile(filePath);
  if (data.length > maxBytes) throw new Error(`图片不能超过 ${maxBytes / 1024 / 1024} MB`);
  return data;
}

function validateReferenceImage(data) {
  const detected = detectImageType(data);
  if (!detected || (detected.ext === 'png' && !data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))) {
    throw new Error('仅支持 PNG / JPEG / WebP 格式的参考图片');
  }
  return detected;
}

function openNativeFolder(targetFile, targetDir) {
  const command = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32'
    ? (targetFile ? ['/select,', targetFile] : [targetDir])
    : process.platform === 'darwin' ? (targetFile ? ['-R', targetFile] : [targetDir]) : [targetDir];
  return new Promise((resolveOpen, reject) => {
    execFile(command, args, (error) => {
      // Explorer reports exit code 1 after a successful reveal/open.
      if (error && !(process.platform === 'win32' && typeof error.code === 'number')) reject(error);
      else resolveOpen();
    });
  });
}

function collectOutputDirs(state, dataDir) {
  const dirs = new Map();
  // History is newest-first; stable sorting preserves recency when counts tie.
  for (const item of state.history || []) {
    if (!item.filePath) continue;
    const dir = dirname(resolve(item.filePath));
    const entry = dirs.get(dir) || { dir, label: dir.split(/[\\/]+/).slice(-2).join('/'), count: 0 };
    entry.count++;
    dirs.set(dir, entry);
  }
  const ranked = [...dirs.values()].sort((a, b) => b.count - a.count);
  if (state.outputDir) {
    const dir = resolve(state.outputDir);
    return [dirs.get(dir) || { dir, label: dir.split(/[\\/]+/).slice(-2).join('/'), count: 0 }, ...ranked.filter((entry) => entry.dir !== dir)];
  }
  if (ranked.length) return ranked;
  const dir = resolve(join(dataDir, 'outputs'));
  return [{ dir, label: dir.split(/[\\/]+/).slice(-2).join('/'), count: 0 }];
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function errorResponse(error, status = 400) {
  const message = error instanceof Error ? error.message : String(error || 'Unknown error');
  return jsonResponse({ ok: false, error: message }, status);
}

async function readJsonBody(request) {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw new Error('Invalid JSON request body');
  }
}

function createStudioService(ctx) {
  const store = new StudioStore();
  const generationGate = createGenerationGate(() => store.state?.maxConcurrency ?? 5);
  const dataDir = resolveDataDir();
  const waifu2x = typeof createWaifu2xCache === 'function'
    ? createWaifu2xCache({ cacheDir: join(dataDir, 'waifu2x-cache') })
    : null;
  const coversDir = join(dataDir, 'preset-covers');
  const refsDir = join(dataDir, 'ref-assets');
  let refWriteChain = Promise.resolve();

  async function readInputImage(input, maxBytes) {
    if (typeof input?.dataUrl === 'string' && input.dataUrl.trim()) return decodeImageDataUrl(input.dataUrl, maxBytes);
    const state = await store.ensureLoaded();
    const record = state.history.find((item) => item.id === input?.imageId);
    if (!record?.filePath) throw new Error('请提供图片数据或有效的历史图片 ID');
    return readBoundedImage(record.filePath, maxBytes);
  }

  async function saveReference(input) {
    const data = await readInputImage(input, MAX_REF_BYTES);
    const detected = validateReferenceImage(data);
    const refId = `ref-${Date.now()}-${randomUUID().slice(0, 6)}.${detected.ext}`;
    const task = refWriteChain.then(async () => {
      await mkdir(refsDir, { recursive: true });
      await writeFile(join(refsDir, refId), data, { flag: 'wx' });
      const files = (await readdir(refsDir, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && REF_ID_PATTERN.test(entry.name));
      if (files.length > 150) {
        const dated = await Promise.all(files.map(async (entry) => ({
          name: entry.name, time: (await stat(join(refsDir, entry.name))).mtimeMs,
        })));
        dated.sort((a, b) => a.time - b.time || a.name.localeCompare(b.name));
        // Protect the just-written asset even if filesystem timestamps tie.
        const oldest = dated.filter((entry) => entry.name !== refId).slice(0, files.length - 150);
        await Promise.all(oldest.map((entry) => unlink(join(refsDir, entry.name))));
      }
    });
    refWriteChain = task.catch(() => {});
    await task;
    return { ok: true, refId, url: `.${API_BASE}/ref-image?id=${encodeURIComponent(refId)}`, mediaType: detected.mediaType, bytes: data.length };
  }

  async function readReference(refId) {
    if (typeof refId !== 'string' || !REF_ID_PATTERN.test(refId)) throw new Error('参考图片 ID 无效');
    const data = await readBoundedImage(join(refsDir, refId), MAX_REF_BYTES);
    return { data, ...validateReferenceImage(data) };
  }

  async function resolveReference(raw, precise = false) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const meta = precise ? normalizePreciseRefsMeta([raw])[0] : normalizeImg2ImgMeta(raw);
    if (!meta.enabled) return meta;
    let imageBase64 = typeof raw.imageBase64 === 'string' ? raw.imageBase64.trim() : '';
    if (imageBase64) {
      const data = decodeImageDataUrl(imageBase64, MAX_REF_BYTES);
      validateReferenceImage(data);
      // Preserve a provided canvas-normalized image; disk data is fallback only.
      imageBase64 = data.toString('base64');
    } else if (meta.refId) {
      imageBase64 = (await readReference(meta.refId)).data.toString('base64');
    } else if (raw.imageId) {
      const saved = await saveReference({ imageId: raw.imageId });
      meta.refId = saved.refId;
      imageBase64 = (await readReference(saved.refId)).data.toString('base64');
    } else {
      throw new Error('已启用的参考图片缺少图片数据或参考 ID，请重新选择图片');
    }
    // A raw image-only request also needs a lightweight ID for subsequent draft generations.
    if (!meta.refId) meta.refId = (await saveReference({ dataUrl: imageBase64 })).refId;
    return { ...meta, imageBase64 };
  }

  async function parsePng(input) {
    return { ok: true, ...parseNovelAiPngMetadata(await readInputImage(input, MAX_PNG_BYTES)) };
  }

  async function toggleHistoryStar(id, starred) {
    const item = await store.toggleHistoryStar(id, starred);
    return { ok: true, item, history: store.state.history };
  }

  async function clearUnstarred({ deleteFile = false, sessionId = '' } = {}) {
    const session = typeof sessionId === 'string' ? sessionId : '';
    const removed = await store.removeHistoryWhere((item) => !item.starred && (!session || item.sessionId === session));
    if (deleteFile === true) await Promise.all(removed.filter((item) => item.filePath).map((item) => unlink(item.filePath).catch(() => {})));
    return { ok: true, removedCount: removed.length, history: store.state.history };
  }

  async function openFolder({ imageId, dir, cwd = '' } = {}) {
    const state = await store.ensureLoaded();
    if (imageId) {
      const record = state.history.find((item) => item.id === imageId);
      if (!record?.filePath || !(await stat(record.filePath).catch(() => null))?.isFile()) throw new Error('图片文件不存在');
      const targetFile = resolve(record.filePath);
      await openNativeFolder(targetFile, dirname(targetFile));
      return { ok: true, path: targetFile };
    }
    const outputDirs = collectOutputDirs(state, dataDir);
    let targetDir;
    if (dir) {
      targetDir = resolve(dir);
      const allowed = [...outputDirs.map((entry) => resolve(entry.dir)), resolve(join(dataDir, 'outputs'))];
      if (!allowed.includes(targetDir)) throw new Error('不允许打开此目录');
    } else {
      targetDir = resolve(state.outputDir || outputDirs.find((entry) => entry.count > 0)?.dir || join(dataDir, 'outputs'));
    }
    await mkdir(targetDir, { recursive: true });
    const opener = ctx.get('openInApp');
    const open = opener && (opener.open || opener.openPath);
    if (typeof open === 'function') await open.call(opener, targetDir);
    else await openNativeFolder('', targetDir);
    return { ok: true, path: targetDir };
  }

  function decoratePresets(presets) {
    return presets.map((p) => ({
      ...p,
      coverUrl: p.coverFile
        ? `.${API_BASE}/preset-cover?id=${encodeURIComponent(p.id)}&v=${p.coverUpdatedAt || 1}`
        : '',
    }));
  }

  async function describeToken(credentialRef) {
    const credentials = ctx.get('credentials');
    if (!credentials || typeof credentials.describe !== 'function') {
      return { configured: false, writable: false, source: null, masked: null };
    }
    try {
      const info = await credentials.describe(credentialRef);
      return {
        configured: Boolean(info?.configured),
        writable: Boolean(info?.writable),
        source: info?.source ?? null,
        masked: info?.masked ?? null,
      };
    } catch {
      return { configured: false, writable: false, source: null, masked: null };
    }
  }

  async function resolveToken(credentialRef) {
    const credentials = ctx.get('credentials');
    if (!credentials || typeof credentials.resolve !== 'function') return '';
    try {
      const resolved = await credentials.resolve(credentialRef);
      const raw = typeof resolved === 'string' ? resolved : resolved?.value;
      return typeof raw === 'string' ? raw.trim() : '';
    } catch {
      return '';
    }
  }

  async function decorateEndpoints(endpoints) {
    return Promise.all(endpoints.map(async (ep) => ({
      ...ep,
      tokenStatus: await describeToken(ep.credentialRef),
    })));
  }

  async function getPublicState() {
    const state = await store.ensureLoaded();
    const endpoints = await decorateEndpoints(state.endpoints);
    const recentDrafts = Object.values(state.drafts || {})
      .filter((d) => d && d.id && (d.title || d.prompt || (d.characters && d.characters.length) || (d.imageIds && d.imageIds.length)))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 20)
      .map((d) => ({
        id: d.id,
        title: d.title || '',
        promptPreview: String(d.prompt || '').slice(0, 48),
        presetId: d.presetId || 'none',
        imageCount: Array.isArray(d.imageIds) ? d.imageIds.length : 0,
        source: d.source || '',
        updatedAt: d.updatedAt || 0,
      }));
    return {
      ok: true,
      activeEndpointId: state.activeEndpointId,
      activePresetId: state.activePresetId,
      applyStylePreset: state.applyStylePreset !== false,
      outputDir: state.outputDir,
      outputDirs: collectOutputDirs(state, dataDir),
      maxConcurrency: state.maxConcurrency,
      waifu2xNoise: state.waifu2xNoise ?? 0,
      defaultOutputDir: join(dataDir, 'outputs'),
      defaults: state.defaults,
      endpoints,
      presets: decoratePresets(state.presets),
      history: state.history,
      recentDrafts,
      models: MODEL_CATALOG,
    };
  }

  async function getDraft(id) {
    const state = await store.ensureLoaded();
    const draft = state.drafts[id];
    if (!draft) return { ok: false, error: `Draft "${id}" not found` };
    const historyMap = new Map(state.history.map((item) => [item.id, item]));
    const images = (draft.imageIds || [])
      .map((imgId) => historyMap.get(imgId))
      .filter(Boolean);
    return { ok: true, draft, images };
  }

  async function saveDraft(input) {
    const draft = await store.saveDraft(input || {});
    const state = await store.ensureLoaded();
    const historyMap = new Map(state.history.map((item) => [item.id, item]));
    const images = (draft.imageIds || []).map((imgId) => historyMap.get(imgId)).filter(Boolean);
    return { ok: true, draft, images };
  }

  async function upsertPreset(raw) {
    const state = await store.ensureLoaded();
    const existing = typeof raw?.id === 'string' ? state.presets.find((p) => p.id === raw.id) : null;
    const preset = normalizePreset(raw, existing);
    const idx = state.presets.findIndex((p) => p.id === preset.id);
    if (idx >= 0) state.presets[idx] = preset;
    else state.presets.push(preset);
    if (raw?.setActive) state.activePresetId = preset.id;
    await store.persist();
    const decorated = decoratePresets(state.presets);
    return {
      ok: true,
      preset: decorated.find((p) => p.id === preset.id),
      presets: decorated,
      activePresetId: state.activePresetId,
    };
  }

  async function setPresetCover({ presetId, imageId, dataUrl, clear = false }) {
    const state = await store.ensureLoaded();
    const preset = state.presets.find((p) => p.id === presetId);
    if (!preset) throw new Error(`未找到画风预设: ${presetId}`);

    if (clear) {
      if (preset.coverFile) {
        await unlink(join(coversDir, preset.coverFile)).catch(() => {});
      }
      preset.coverFile = '';
      preset.coverMediaType = '';
      preset.coverUpdatedAt = Date.now();
      preset.coverCleared = true;
      await store.persist();
      const decorated = decoratePresets(state.presets);
      return { ok: true, preset: decorated.find((p) => p.id === preset.id), presets: decorated };
    }

    let buf = null;
    let detected = null;
    if (typeof imageId === 'string' && imageId.trim()) {
      const record = state.history.find((item) => item.id === imageId.trim());
      if (!record || !record.filePath) throw new Error(`未找到图片记录: ${imageId}`);
      buf = await readFile(record.filePath);
      detected = detectImageType(buf);
    } else if (typeof dataUrl === 'string' && dataUrl.trim()) {
      const cleaned = dataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
      buf = Buffer.from(cleaned, 'base64');
      if (buf.length > 15 * 1024 * 1024) throw new Error('封面图片不能超过 15 MB');
      detected = detectImageType(buf);
    } else {
      throw new Error('请提供封面图片数据或历史图片 ID');
    }

    if (!detected) throw new Error('仅支持 PNG / JPEG / WebP 格式的封面图片');

    await mkdir(coversDir, { recursive: true });
    const safeId = preset.id.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `${safeId}.${detected.ext}`;
    if (preset.coverFile && preset.coverFile !== fileName) {
      await unlink(join(coversDir, preset.coverFile)).catch(() => {});
    }
    await writeFile(join(coversDir, fileName), buf);
    preset.coverFile = fileName;
    preset.coverMediaType = detected.mediaType;
    preset.coverUpdatedAt = Date.now();
    preset.coverCleared = false;
    await store.persist();
    const decorated = decoratePresets(state.presets);
    return { ok: true, preset: decorated.find((p) => p.id === preset.id), presets: decorated };
  }

  async function readPresetCover(presetId) {
    const state = await store.ensureLoaded();
    const preset = state.presets.find((p) => p.id === presetId);
    if (!preset || !preset.coverFile) return null;
    const data = await readFile(join(coversDir, preset.coverFile));
    return {
      data,
      mediaType: preset.coverMediaType || 'image/png',
      fileName: preset.coverFile,
    };
  }

  async function deletePreset(id) {
    const state = await store.ensureLoaded();
    if (!id || id === 'none') throw new Error('不能删除内置“无画风”选项');
    const idx = state.presets.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`未找到画风预设: ${id}`);
    const [removed] = state.presets.splice(idx, 1);
    if (removed?.coverFile) {
      await unlink(join(coversDir, removed.coverFile)).catch(() => {});
    }
    if (state.activePresetId === id) {
      state.activePresetId = state.presets[0]?.id || 'none';
    }
    await store.persist();
    return { ok: true, presets: decoratePresets(state.presets), activePresetId: state.activePresetId };
  }

  async function importPresets(list) {
    const state = await store.ensureLoaded();
    if (!Array.isArray(list)) throw new Error('导入数据必须为数组');
    let imported = 0;
    for (const item of list.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const existing = typeof item.id === 'string' ? state.presets.find((p) => p.id === item.id) : null;
      const preset = normalizePreset(item, existing);
      const idx = state.presets.findIndex((p) => p.id === preset.id);
      if (idx >= 0) state.presets[idx] = preset;
      else state.presets.push(preset);
      imported += 1;
    }
    await store.persist();
    return { ok: true, imported, presets: decoratePresets(state.presets) };
  }

  async function reorderPresets(ids) {
    const state = await store.ensureLoaded();
    if (!Array.isArray(ids) || ids.length === 0) throw new Error('排序列表不能为空');
    const byId = new Map(state.presets.map((p) => [p.id, p]));
    const next = [];
    const seen = new Set();
    for (const rawId of ids) {
      if (typeof rawId !== 'string' || seen.has(rawId)) continue;
      const item = byId.get(rawId);
      if (item) {
        seen.add(rawId);
        next.push(item);
      }
    }
    for (const item of state.presets) {
      if (!seen.has(item.id)) next.push(item);
    }
    state.presets = next;
    await store.persist();
    return { ok: true, presets: decoratePresets(state.presets) };
  }

  async function upsertEndpoint(raw) {
    const state = await store.ensureLoaded();
    const existing = typeof raw?.id === 'string' ? state.endpoints.find((e) => e.id === raw.id) : null;
    const endpoint = normalizeEndpoint(raw, existing);
    if (!endpoint.generateUrl || !/^https?:\/\//i.test(endpoint.generateUrl)) {
      throw new Error('生图 API URL 必须以 http:// 或 https:// 开头');
    }
    const idx = state.endpoints.findIndex((e) => e.id === endpoint.id);
    if (idx >= 0) state.endpoints[idx] = endpoint;
    else state.endpoints.push(endpoint);
    if (typeof raw?.token === 'string' && raw.token.trim()) {
      await setEndpointToken(endpoint.id, raw.token.trim());
    }
    if (raw?.setActive) state.activeEndpointId = endpoint.id;
    await store.persist();
    const endpoints = await decorateEndpoints(state.endpoints);
    return {
      ok: true,
      endpoint: endpoints.find((e) => e.id === endpoint.id),
      endpoints,
      activeEndpointId: state.activeEndpointId,
    };
  }

  async function deleteEndpoint(id) {
    const state = await store.ensureLoaded();
    if (!id || id === 'official') throw new Error('不能删除内置官方端点');
    const idx = state.endpoints.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error(`未找到上游端点: ${id}`);
    const [removed] = state.endpoints.splice(idx, 1);
    if (state.activeEndpointId === id) {
      state.activeEndpointId = 'official';
    }
    // Best-effort clear stored token for deleted custom endpoint
    const credentials = ctx.get('credentials');
    if (credentials && typeof credentials.unset === 'function' && removed?.credentialRef) {
      await credentials.unset(removed.credentialRef).catch(() => {});
    }
    await store.persist();
    const endpoints = await decorateEndpoints(state.endpoints);
    return { ok: true, endpoints, activeEndpointId: state.activeEndpointId };
  }

  async function selectEndpoint(id) {
    const state = await store.ensureLoaded();
    const found = state.endpoints.find((e) => e.id === id);
    if (!found) throw new Error(`未找到上游端点: ${id}`);
    state.activeEndpointId = found.id;
    await store.persist();
    return { ok: true, activeEndpointId: state.activeEndpointId };
  }

  async function setEndpointToken(endpointId, token) {
    const state = await store.ensureLoaded();
    const endpoint = state.endpoints.find((e) => e.id === (endpointId || state.activeEndpointId));
    if (!endpoint) throw new Error(`未找到上游端点: ${endpointId}`);
    const credentials = ctx.get('credentials');
    if (!credentials || typeof credentials.set !== 'function') {
      throw new Error('当前 Profile 未启用本地凭证服务，无法安全保存 Token');
    }
    const trimmed = typeof token === 'string' ? token.trim() : '';
    if (trimmed) {
      await credentials.set(endpoint.credentialRef, trimmed);
    } else if (typeof credentials.unset === 'function') {
      await credentials.unset(endpoint.credentialRef);
    }
    const tokenStatus = await describeToken(endpoint.credentialRef);
    const endpoints = await decorateEndpoints(state.endpoints);
    return { ok: true, endpointId: endpoint.id, tokenStatus, endpoints };
  }

  async function testEndpoint(endpointId, signal) {
    const state = await store.ensureLoaded();
    const endpoint = state.endpoints.find((e) => e.id === (endpointId || state.activeEndpointId));
    if (!endpoint) throw new Error(`未找到上游端点: ${endpointId}`);
    const token = await resolveToken(endpoint.credentialRef);
    return testEndpointConnection({ endpoint, token, signal });
  }

  async function updateSettings(input) {
    const state = await store.ensureLoaded();
    if (typeof input?.activePresetId === 'string' && state.presets.some((p) => p.id === input.activePresetId)) {
      state.activePresetId = input.activePresetId;
    }
    if (typeof input?.applyStylePreset === 'boolean') {
      state.applyStylePreset = input.applyStylePreset;
    }
    if (typeof input?.activeEndpointId === 'string' && state.endpoints.some((e) => e.id === input.activeEndpointId)) {
      state.activeEndpointId = input.activeEndpointId;
    }
    if (typeof input?.outputDir === 'string') {
      state.outputDir = input.outputDir.trim();
    }
    if (input?.maxConcurrency !== undefined) {
      state.maxConcurrency = normalizeMaxConcurrency(input.maxConcurrency);
    }
    if (input?.waifu2xNoise !== undefined) {
      state.waifu2xNoise = normalizeWaifu2xNoise(input.waifu2xNoise);
    }
    if (input?.defaults && typeof input.defaults === 'object') {
      state.defaults = { ...normalizeParams(input.defaults, state.defaults), seed: 0 };
    }
    await store.persist();
    generationGate.drain();
    return getPublicState();
  }

  async function deleteHistoryItem(id, deleteFile = false) {
    const state = await store.ensureLoaded();
    const idx = state.history.findIndex((item) => item.id === id);
    if (idx === -1) throw new Error(`未找到图片记录: ${id}`);
    const [removed] = state.history.splice(idx, 1);
    for (const draft of Object.values(state.drafts)) {
      if (Array.isArray(draft.imageIds)) {
        draft.imageIds = draft.imageIds.filter((imgId) => imgId !== id);
      }
    }
    if (deleteFile && removed?.filePath) {
      await unlink(removed.filePath).catch(() => {});
    }
    await store.persist();
    return { ok: true, history: state.history };
  }

  async function generateImage(input, signal) {
    await store.ensureLoaded();
    const release = await generationGate.acquire(signal);
    try { return await generateImageNow(input, signal); }
    finally { release(); }
  }

  async function generateImageNow(input, signal) {
    const state = await store.ensureLoaded();
    const draftId = typeof input?.draftId === 'string' && input.draftId.trim() ? input.draftId.trim() : '';
    const existingDraft = draftId ? state.drafts[draftId] : null;

    const endpointId = input?.endpointId || existingDraft?.endpointId || state.activeEndpointId;
    const endpoint = state.endpoints.find((e) => e.id === endpointId) || state.endpoints[0];
    if (!endpoint) throw new Error('没有可用的上游 API 端点');

    const token = await resolveToken(endpoint.credentialRef);
    if (endpoint.id === 'official' && !token) {
      throw new Error('尚未配置 NovelAI 官方 API Token，请先在「设置」页签保存 Token，或切换到免鉴权的第三方端点。');
    }

    const presetId = input?.presetId ?? existingDraft?.presetId ?? state.activePresetId;
    const preset = state.presets.find((p) => p.id === presetId) || null;
    const applyStylePreset = typeof input?.applyStylePreset === 'boolean'
      ? input.applyStylePreset
      : (existingDraft?.applyStylePreset ?? (state.applyStylePreset !== false));

    const prompt = typeof input?.prompt === 'string' ? input.prompt : (existingDraft?.prompt || '');
    const negativePrompt = typeof input?.negativePrompt === 'string' ? input.negativePrompt : (existingDraft?.negativePrompt || '');
    const characters = input?.characters !== undefined
      ? normalizeCharacters(input.characters)
      : (existingDraft?.characters || []);
    const params = normalizeParams(input?.params, existingDraft?.params || state.defaults);
    const img2imgInput = input?.img2img !== undefined ? input.img2img : existingDraft?.img2img;
    const img2img = await resolveReference(img2imgInput);
    const refsInput = input?.preciseRefs !== undefined ? input.preciseRefs : existingDraft?.preciseRefs;
    const rawRefs = (Array.isArray(refsInput) ? refsInput : []).filter((ref) => ref && typeof ref === 'object' && !Array.isArray(ref)).slice(0, 8);
    const refsMeta = normalizePreciseRefsMeta(rawRefs);
    const preciseRefs = await Promise.all(rawRefs.map((ref, i) => resolveReference({ ...ref, ...refsMeta[i] }, true)));
    const activePreciseRefCount = preciseRefs.filter((ref) => ref?.enabled !== false && typeof ref?.imageBase64 === 'string' && ref.imageBase64.trim()).length;

    const { finalPrompt, finalNegative } = composeFinalPrompts({
      prompt,
      negativePrompt,
      preset,
      applyStylePreset,
    });

    if (!finalPrompt && characters.every((c) => !String(c.prompt || '').trim())) {
      throw new Error('正面提示词不能为空');
    }

    // Remember the last-used generation configuration globally so future cards & switches preserve it
    state.activeEndpointId = endpoint.id;
    state.activePresetId = preset?.id || 'none';
    state.applyStylePreset = applyStylePreset;
    state.defaults = { ...params, seed: 0 };

    // Persist latest edits back into the draft before calling upstream
    let savedDraft = existingDraft;
    if (draftId) {
      savedDraft = await store.saveDraft({
        id: draftId,
        title: input?.title ?? existingDraft?.title,
        prompt,
        negativePrompt,
        characters,
        img2img: normalizeImg2ImgMeta(img2img),
        preciseRefs: normalizePreciseRefsMeta(preciseRefs),
        presetId: preset?.id || 'none',
        applyStylePreset,
        endpointId: endpoint.id,
        params,
        cwd: input?.cwd ?? existingDraft?.cwd,
        sessionId: input?.sessionId ?? existingDraft?.sessionId,
      });
    } else {
      await store.persist();
    }

    const result = await generateImageWithEndpoint({
      endpoint,
      token,
      prompt: finalPrompt,
      negativePrompt: finalNegative,
      characters,
      params,
      img2img,
      preciseRefs,
      signal,
    });

    const targetDir = state.outputDir
      ? state.outputDir
      : (savedDraft?.cwd ? join(savedDraft.cwd, 'novelai-outputs') : join(dataDir, 'outputs'));
    await mkdir(targetDir, { recursive: true });

    const createdRecords = [];
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    for (let i = 0; i < result.images.length; i += 1) {
      const img = result.images[i];
      const id = `img-${Date.now()}-${randomUUID().slice(0, 6)}`;
      const suffix = result.images.length > 1 ? `_${i}` : '';
      const fileName = `nai_${stamp}_${result.seed}_${id}${suffix}.${img.ext}`;
      const filePath = join(targetDir, fileName);
      await writeFile(filePath, img.data);

      const record = {
        id,
        draftId: savedDraft?.id || null,
        sessionId: input?.sessionId || savedDraft?.sessionId || '',
        starred: false,
        hasImg2Img: Boolean(img2img?.enabled),
        preciseRefCount: activePreciseRefCount,
        title: input?.title || savedDraft?.title || '',
        filePath,
        fileName,
        mediaType: img.mediaType,
        bytes: img.data.length,
        url: `.${API_BASE}/image?id=${encodeURIComponent(id)}`,
        seed: result.seed,
        durationMs: result.durationMs,
        createdAt: Date.now(),
        endpointId: endpoint.id,
        endpointName: endpoint.name,
        presetId: preset?.id || 'none',
        presetName: preset?.name || '',
        applyStylePreset,
        prompt,
        negativePrompt,
        finalPrompt,
        finalNegative,
        characters,
        params: { ...params, model: result.payload?.model || params.model, seed: result.seed },
      };
      await store.recordImage(record, savedDraft?.id);
      createdRecords.push(record);
    }

    // Auto-pin the very first image generated with a coverless style preset so later generations never overwrite it
    if (
      preset &&
      preset.id !== 'none' &&
      !preset.coverFile &&
      !preset.coverCleared &&
      createdRecords.length > 0
    ) {
      await setPresetCover({ presetId: preset.id, imageId: createdRecords[0].id }).catch(() => {});
    }

    const latestDraftInfo = savedDraft ? await getDraft(savedDraft.id) : null;
    return {
      ok: true,
      image: createdRecords[0],
      images: createdRecords,
      draft: latestDraftInfo?.draft ?? null,
      draftImages: latestDraftInfo?.images ?? createdRecords,
    };
  }

  async function saveUpscaledImage({ sourceImageId, dataUrl, noiseLevel = 0, width, height, durationMs = 0 }) {
    const state = await store.ensureLoaded();
    const rawPngBuf = decodeImageDataUrl(dataUrl, 64 * 1024 * 1024);
    if (detectImageType(rawPngBuf)?.ext !== 'png') throw new Error('超分辨率图片必须为 PNG 格式');
    const sourceRecord = state.history.find((item) => item.id === sourceImageId);
    if (!sourceRecord) throw new Error('未找到原图记录');
    const sourceBuf = sourceRecord.filePath ? await readFile(sourceRecord.filePath).catch(() => null) : null;
    const finalBuf = sourceBuf ? transplantPngMetadata(sourceBuf, rawPngBuf) : rawPngBuf;
    const targetDir = sourceRecord.filePath
      ? dirname(resolve(sourceRecord.filePath))
      : (state.outputDir || join(dataDir, 'outputs'));
    await mkdir(targetDir, { recursive: true });
    const id = `img-${Date.now()}-${randomUUID().slice(0, 6)}`;
    const baseName = (sourceRecord.fileName || sourceRecord.id).split(/[\\/]/).pop().replace(/\.(png|jpe?g|webp)$/i, '');
    const fileName = `${baseName}_2x_${id.slice(-6)}.png`;
    const filePath = join(targetDir, fileName);
    await writeFile(filePath, finalBuf, { flag: 'wx' });
    const record = {
      id,
      draftId: sourceRecord.draftId,
      sessionId: sourceRecord.sessionId,
      endpointId: sourceRecord.endpointId,
      endpointName: sourceRecord.endpointName,
      presetId: sourceRecord.presetId,
      presetName: sourceRecord.presetName,
      applyStylePreset: sourceRecord.applyStylePreset,
      prompt: sourceRecord.prompt,
      negativePrompt: sourceRecord.negativePrompt,
      finalPrompt: sourceRecord.finalPrompt,
      finalNegative: sourceRecord.finalNegative,
      characters: sourceRecord.characters,
      seed: sourceRecord.seed,
      title: sourceRecord.title ? (sourceRecord.title.endsWith('(2x)') ? sourceRecord.title : `${sourceRecord.title} (2x)`) : '',
      params: {
        ...(sourceRecord.params || state.defaults),
        width: Number(width) || (sourceRecord.params?.width || 832) * 2,
        height: Number(height) || (sourceRecord.params?.height || 1216) * 2,
      },
      filePath,
      fileName,
      mediaType: 'image/png',
      bytes: finalBuf.length,
      url: `.${API_BASE}/image?id=${encodeURIComponent(id)}`,
      createdAt: Date.now(),
      upscaledFrom: sourceRecord.id,
      upscaleFactor: 2,
      upscaleNoise: normalizeWaifu2xNoise(noiseLevel),
      durationMs: Math.max(0, Math.round(Number(durationMs) || 0)),
      starred: false,
    };
    await store.recordImage(record, sourceRecord.draftId);
    const latestDraftInfo = sourceRecord.draftId ? await getDraft(sourceRecord.draftId) : null;
    return { ok: true, image: record, draft: latestDraftInfo?.draft ?? null, draftImages: latestDraftInfo?.images ?? [record] };
  }

  async function readImageById(id) {
    const state = await store.ensureLoaded();
    const record = state.history.find((item) => item.id === id);
    if (!record || !record.filePath) return null;
    const data = await readFile(record.filePath);
    return { data, mediaType: record.mediaType || 'image/png', fileName: record.fileName || `${id}.png` };
  }

  return {
    waifu2x,
    saveUpscaledImage,
    getPublicState,
    getDraft,
    saveDraft,
    upsertPreset,
    setPresetCover,
    readPresetCover,
    deletePreset,
    importPresets,
    reorderPresets,
    upsertEndpoint,
    deleteEndpoint,
    selectEndpoint,
    setEndpointToken,
    testEndpoint,
    updateSettings,
    deleteHistoryItem,
    generateImage,
    readImageById,
    saveReference,
    readReference,
    parsePng,
    toggleHistoryStar,
    clearUnstarred,
    openFolder,
  };
}

export function apply(ctx) {
  const service = createStudioService(ctx);

  ctx.effect(() => {
    let active = true;
    let handle = null;
    void startLocalBridgeServer({ service, dataDir: resolveDataDir(), defaultCwd: process.cwd() })
      .then((h) => {
        if (!active) void h.close();
        else handle = h;
      })
      .catch((err) => console.warn('[novelai-studio] local bridge failed:', err));
    return () => {
      active = false;
      if (handle) void handle.close();
    };
  }, 'novelai-studio: local bridge');

  // 1. Register carrier-neutral authenticated Fetch routes (works in both Web and Desktop Electron)
  ctx.inject(['connection'], (scope) => {
    const reg = (subpath, methods, handler) => {
      const fullPath = `${API_BASE}${subpath}`;
      scope.effect(() => scope.connection.fetch.register({
        path: fullPath,
        methods,
        requestBody: 'buffered',
        fetch: async (request) => {
          try {
            return await handler(request);
          } catch (error) {
            return errorResponse(error, 400);
          }
        },
      }), `novelai-studio route ${fullPath}`);
    };

    reg('/state', ['GET'], async () => jsonResponse(await service.getPublicState()));

    const waifu2x = service.waifu2x;
    for (const file of Object.keys(ORT_ASSETS)) {
      reg('/waifu2x/' + file, ['GET'], async (request) => {
        const asset = await waifu2x.getOrtAsset(file, request.signal);
        return new Response(asset.data, {
          status: 200,
          headers: { 'content-type': asset.contentType, 'cache-control': 'private, max-age=31536000, immutable' },
        });
      });
    }
    reg('/waifu2x/model', ['GET'], async (request) => {
      const noise = new URL(request.url, 'http://localhost').searchParams.get('noise') ?? '0';
      const model = await waifu2x.getModel(noise, request.signal);
      return new Response(model.data, {
        status: 200,
        headers: { 'content-type': model.contentType, 'cache-control': 'private, max-age=31536000, immutable' },
      });
    });
    reg('/waifu2x/status', ['GET'], async () => jsonResponse({ ok: true, ...(await waifu2x.getStatus()) }));
    reg('/waifu2x/clear-cache', ['POST'], async () => jsonResponse(await waifu2x.clearCache()));
    reg('/waifu2x/save', ['POST'], async (request) => jsonResponse(await service.saveUpscaledImage(await readJsonBody(request))));

    reg('/refs/save', ['POST'], async (request) => jsonResponse(await service.saveReference(await readJsonBody(request))));

    reg('/ref-image', ['GET'], async (request) => {
      const id = new URL(request.url, 'http://localhost').searchParams.get('id') || '';
      if (!REF_ID_PATTERN.test(id)) return errorResponse('参考图片 ID 无效', 400);
      try {
        const img = await service.readReference(id);
        return new Response(img.data, {
          headers: { 'content-type': img.mediaType, 'cache-control': 'private, max-age=31536000, immutable' },
        });
      } catch { return new Response('Reference image unavailable', { status: 404 }); }
    });

    reg('/parse-png', ['POST'], async (request) => jsonResponse(await service.parsePng(await readJsonBody(request))));

    reg('/gallery/star', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.toggleHistoryStar(body.id, body.starred));
    });

    reg('/gallery/clear-unstarred', ['POST'], async (request) => jsonResponse(await service.clearUnstarred(await readJsonBody(request))));
    reg('/open-folder', ['POST'], async (request) => jsonResponse(await service.openFolder(await readJsonBody(request))));

    reg('/draft', ['GET'], async (request) => {
      const url = new URL(request.url, 'http://localhost');
      const id = url.searchParams.get('id') || '';
      if (!id) return errorResponse('Missing draft id', 400);
      const res = await service.getDraft(id);
      return jsonResponse(res, res.ok ? 200 : 404);
    });

    reg('/draft/save', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.saveDraft(body));
    });

    reg('/generate', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      const res = await service.generateImage(body, request.signal);
      return jsonResponse(res);
    });

    reg('/image', ['GET'], async (request) => {
      const url = new URL(request.url, 'http://localhost');
      const id = url.searchParams.get('id') || '';
      if (!id) return new Response('Missing id', { status: 400 });
      try {
        const img = await service.readImageById(id);
        if (!img) return new Response('Image not found', { status: 404 });
        const download = url.searchParams.get('download') === '1';
        const headers = {
          'content-type': img.mediaType,
          'cache-control': 'private, max-age=31536000, immutable',
        };
        if (download) {
          headers['content-disposition'] = `attachment; filename="${img.fileName.replace(/"/g, '')}"`;
        }
        return new Response(img.data, { status: 200, headers });
      } catch {
        return new Response('Image file unavailable', { status: 404 });
      }
    });

    reg('/presets/upsert', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.upsertPreset(body));
    });

    reg('/presets/cover', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.setPresetCover(body));
    });

    reg('/preset-cover', ['GET'], async (request) => {
      const url = new URL(request.url, 'http://localhost');
      const id = url.searchParams.get('id') || '';
      if (!id) return new Response('Missing id', { status: 400 });
      try {
        const img = await service.readPresetCover(id);
        if (!img) return new Response('Cover not found', { status: 404 });
        return new Response(img.data, {
          status: 200,
          headers: {
            'content-type': img.mediaType,
            'cache-control': 'private, max-age=31536000, immutable',
          },
        });
      } catch {
        return new Response('Cover unavailable', { status: 404 });
      }
    });

    reg('/presets/delete', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.deletePreset(body.id));
    });

    reg('/presets/import', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.importPresets(body.presets));
    });

    reg('/presets/reorder', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.reorderPresets(body.ids));
    });

    reg('/endpoints/upsert', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.upsertEndpoint(body));
    });

    reg('/endpoints/delete', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.deleteEndpoint(body.id));
    });

    reg('/endpoints/select', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.selectEndpoint(body.id));
    });

    reg('/endpoints/token', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.setEndpointToken(body.endpointId, body.token));
    });

    reg('/endpoints/test', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.testEndpoint(body.endpointId, request.signal));
    });

    reg('/settings/update', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.updateSettings(body));
    });

    reg('/gallery/delete', ['POST'], async (request) => {
      const body = await readJsonBody(request);
      return jsonResponse(await service.deleteHistoryItem(body.id, Boolean(body.deleteFile)));
    });
  });

  // 2. Register Agent tools (sharing the exact same service methods as the UI)
  ctx.inject(['tools'], (scope) => {
    const resolveCwd = async (exec) => {
      const wd = scope.get('workingDirectory');
      if (wd && exec?.agent) {
        try {
          return await wd.ensure(exec.agent, exec.signal);
        } catch {}
      }
      return '';
    };

    scope.tools.register({
      name: 'novelai_compose',
      description: 'Create an interactive NovelAI image generation draft card directly inside the current reply so the user can edit scene/character/negative prompts, switch style presets or upstream API endpoints, tune parameters, and generate immediately in-place or in the right-sidebar studio.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['prompt'],
        properties: {
          title: { type: 'string', description: 'Short descriptive title for the image (e.g. "Garden proposal").' },
          prompt: { type: 'string', description: 'Main positive scene/composition prompt tags.' },
          negative_prompt: { type: 'string', description: 'Negative prompt (undesired content) tags.' },
          characters: {
            type: 'array',
            description: 'Optional NAI V5/V4.5 multi-character prompts.',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['prompt'],
              properties: {
                label: { type: 'string', description: 'Optional display label such as "Girl" or "Boy".' },
                prompt: { type: 'string', description: 'Character positive tags.' },
                uc: { type: 'string', description: 'Character negative tags.' },
                center: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    x: { type: 'number', description: 'Horizontal position 0..1.' },
                    y: { type: 'number', description: 'Vertical position 0..1.' },
                  },
                },
              },
            },
          },
          preset_id: { type: 'string', description: 'Optional style preset id. Omit to use the user default style preset.' },
          endpoint_id: { type: 'string', description: 'Optional upstream API endpoint id. Omit to use the user active endpoint.' },
          model: { type: 'string', description: 'NovelAI V5 / V4.5 model id (default: user setting, e.g. nai-diffusion-5-full or nai-diffusion-4-5-full).' },
          width: { type: 'integer', description: 'Image width in pixels (multiple of 64, e.g. 832, 1024, 1216).' },
          height: { type: 'integer', description: 'Image height in pixels (multiple of 64, e.g. 1216, 1024, 832).' },
          steps: { type: 'integer', description: 'Sampling steps (1-50, default 28).' },
          scale: { type: 'number', description: 'Prompt guidance / CFG scale (default 5).' },
          sampler: { type: 'string', description: 'Sampler id (e.g. k_euler_ancestral, k_dpmpp_2s_ancestral).' },
          noise_schedule: { type: 'string', description: 'Noise schedule (karras, exponential, polyexponential, native).' },
          seed: { type: 'integer', description: 'Fixed seed (>0) or 0 for random.' },
          auto_generate: { type: 'boolean', description: 'When true, immediately generate an image in addition to creating the editable card. Default false.' },
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            draftId: { type: 'string' },
            title: { type: 'string' },
            presetId: { type: 'string' },
            endpointId: { type: 'string' },
            generated: { type: 'boolean' },
            imagePath: { type: 'string' },
            seed: { type: 'integer' },
            generateError: { type: 'string' },
          },
        },
        render: (_args, value) => {
          const lines = [
            `Created NovelAI interactive card (draftId: ${value.draftId})${value.title ? ` — ${value.title}` : ''}.`,
            `Style preset: ${value.presetId}, Upstream endpoint: ${value.endpointId}.`,
            'Place this card between paragraphs in your final reply by including the following exact fenced block once. End the preceding paragraph, then insert TWO newline characters (one empty line) before the opening fence. Put the opening fence, JSON body, and closing fence on separate lines, and leave one empty line after the closing fence before any following text. Never append a card, image Markdown, or opening fence to the end of a prose line:',
            '',
            '```novelai',
            JSON.stringify({ draftId: value.draftId }),
            '```',
            '',
            'Because the ```novelai card already renders the generated image preview inline, output ONLY the ```novelai block above — do NOT also embed a Markdown image (![...](...)), file link, or call present for this image unless the user explicitly asks for the raw file path.',
          ];
          if (value.generated && value.imagePath) {
            lines.push(`Generated image saved to ${value.imagePath} (seed: ${value.seed}).`);
          } else if (value.generateError) {
            lines.push(`Auto-generation failed: ${value.generateError}`);
          } else {
            lines.push('The user can now edit prompts, switch style presets or endpoints, and click Generate directly in this card or in the right-sidebar NovelAI Studio.');
          }
          return [{ type: 'text', text: lines.join('\n') }];
        },
      },
      async execute(args, exec) {
        const cwd = await resolveCwd(exec);
        const sessionId = exec?.agent?.session?.id || '';
        const paramInput = {};
        const hasExplicitCoords = Array.isArray(args.characters) && args.characters.some((c) => Number.isFinite(Number(c?.center?.x)) || Number.isFinite(Number(c?.center?.y)));
        if (hasExplicitCoords) paramInput.useCoords = true;
        if (args.model !== undefined) paramInput.model = args.model;
        if (args.width !== undefined) paramInput.width = args.width;
        if (args.height !== undefined) paramInput.height = args.height;
        if (args.steps !== undefined) paramInput.steps = args.steps;
        if (args.scale !== undefined) paramInput.scale = args.scale;
        if (args.sampler !== undefined) paramInput.sampler = args.sampler;
        if (args.noise_schedule !== undefined) paramInput.noiseSchedule = args.noise_schedule;
        if (args.seed !== undefined) paramInput.seed = args.seed;

        const saved = await service.saveDraft({
          title: args.title || '',
          prompt: args.prompt || '',
          negativePrompt: args.negative_prompt || '',
          characters: args.characters || [],
          presetId: args.preset_id,
          endpointId: args.endpoint_id,
          params: paramInput,
          cwd,
          sessionId,
        });

        const out = {
          draftId: saved.draft.id,
          title: saved.draft.title,
          presetId: saved.draft.presetId,
          endpointId: saved.draft.endpointId,
          generated: false,
        };

        if (args.auto_generate) {
          try {
            const gen = await service.generateImage({ draftId: saved.draft.id }, exec?.signal);
            out.generated = true;
            out.imagePath = gen.image?.filePath || '';
            out.seed = gen.image?.seed || 0;
            out.imageId = gen.image?.id || '';
          } catch (err) {
            out.generateError = err instanceof Error ? err.message : String(err);
          }
        }
        return out;
      },
    });

    scope.tools.register({
      name: 'novelai_generate',
      description: 'Generate a NovelAI image using an existing draft_id or explicit prompt/parameters and save the resulting PNG locally.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          draft_id: { type: 'string', description: 'Optional existing draft id to generate from.' },
          title: { type: 'string', description: 'Optional title.' },
          prompt: { type: 'string', description: 'Positive scene prompt (required if draft_id is omitted).' },
          negative_prompt: { type: 'string', description: 'Negative prompt.' },
          characters: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['prompt'],
              properties: {
                label: { type: 'string' },
                prompt: { type: 'string' },
                uc: { type: 'string' },
                center: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    x: { type: 'number', description: 'Horizontal position 0..1.' },
                    y: { type: 'number', description: 'Vertical position 0..1.' },
                  },
                },
              },
            },
          },
          preset_id: { type: 'string', description: 'Style preset id to apply.' },
          endpoint_id: { type: 'string', description: 'Upstream API endpoint id.' },
          model: { type: 'string' },
          width: { type: 'integer' },
          height: { type: 'integer' },
          steps: { type: 'integer' },
          scale: { type: 'number' },
          seed: { type: 'integer' },
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
          properties: {
            draftId: { type: 'string' },
            imageId: { type: 'string' },
            filePath: { type: 'string' },
            seed: { type: 'integer' },
            durationMs: { type: 'integer' },
            endpointName: { type: 'string' },
            presetName: { type: 'string' },
          },
        },
        render: (_args, value) => [{
          type: 'text',
          text: `Generated image (draftId: ${value.draftId}) via ${value.endpointName} (style: ${value.presetName || 'none'}, seed: ${value.seed}, ${value.durationMs}ms)\nSaved to: ${value.filePath}\nPlace this card once between paragraphs in your final reply. End the preceding paragraph and insert TWO newline characters (one empty line) before the opening fence. Keep both fences and the JSON body on separate lines; leave one empty line after the closing fence. Never append a card, image Markdown, or opening fence to a prose line:\n\n\`\`\`novelai\n${JSON.stringify({ draftId: value.draftId })}\n\`\`\`\n\nBecause this \`\`\`novelai card already displays the generated image preview inline, include ONLY this \`\`\`novelai block in your reply — do NOT also embed a Markdown image (![...](...)), file link, or call present for the saved PNG unless the user explicitly requests the file path.`,
        }],
      },
      async execute(args, exec) {
        const cwd = await resolveCwd(exec);
        const sessionId = exec?.agent?.session?.id || '';
        let draftId = args.draft_id || '';
        const paramInput = {};
        const hasExplicitCoords = Array.isArray(args.characters) && args.characters.some((c) => Number.isFinite(Number(c?.center?.x)) || Number.isFinite(Number(c?.center?.y)));
        if (hasExplicitCoords) paramInput.useCoords = true;
        if (args.model !== undefined) paramInput.model = args.model;
        if (args.width !== undefined) paramInput.width = args.width;
        if (args.height !== undefined) paramInput.height = args.height;
        if (args.steps !== undefined) paramInput.steps = args.steps;
        if (args.scale !== undefined) paramInput.scale = args.scale;
        if (args.seed !== undefined) paramInput.seed = args.seed;

        if (!draftId) {
          const saved = await service.saveDraft({
            title: args.title || '',
            prompt: args.prompt || '',
            negativePrompt: args.negative_prompt || '',
            characters: args.characters || [],
            presetId: args.preset_id,
            endpointId: args.endpoint_id,
            params: paramInput,
            cwd,
            sessionId,
          });
          draftId = saved.draft.id;
        }
        const res = await service.generateImage({
          draftId,
          title: args.title,
          prompt: args.prompt,
          negativePrompt: args.negative_prompt,
          characters: args.characters,
          presetId: args.preset_id,
          endpointId: args.endpoint_id,
          params: Object.keys(paramInput).length > 0 ? paramInput : undefined,
          cwd,
          sessionId,
        }, exec?.signal);

        return {
          draftId,
          imageId: res.image.id,
          filePath: res.image.filePath,
          seed: res.image.seed,
          durationMs: res.image.durationMs,
          endpointName: res.image.endpointName,
          presetName: res.image.presetName,
        };
      },
    });

    scope.tools.register({
      name: 'novelai_presets',
      description: 'List or manage NovelAI Studio style presets (fixed positive/negative prompt templates) and switchable upstream API endpoints.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['action'],
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'upsert_preset', 'delete_preset', 'set_default_preset', 'select_endpoint'],
            description: 'Operation to perform.',
          },
          id: { type: 'string', description: 'Preset or endpoint id.' },
          name: { type: 'string', description: 'Display name for upsert_preset.' },
          description: { type: 'string', description: 'Short description for upsert_preset.' },
          positive_prefix: { type: 'string', description: 'Fixed positive prompt tags prepended before scene prompt.' },
          positive_suffix: { type: 'string', description: 'Fixed positive prompt tags appended after scene prompt.' },
          negative_suffix: { type: 'string', description: 'Fixed negative prompt tags appended to negative prompt.' },
        },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
      },
      async execute(args) {
        if (args.action === 'list') {
          const st = await service.getPublicState();
          return {
            activePresetId: st.activePresetId,
            activeEndpointId: st.activeEndpointId,
            presets: st.presets.map((p) => ({
              id: p.id,
              name: p.name,
              description: p.description,
              positivePrefix: p.positivePrefix,
              positiveSuffix: p.positiveSuffix,
              negativeSuffix: p.negativeSuffix,
            })),
            endpoints: st.endpoints.map((e) => ({
              id: e.id,
              name: e.name,
              generateUrl: e.generateUrl,
              tokenConfigured: e.tokenStatus?.configured ?? false,
            })),
          };
        }
        if (args.action === 'upsert_preset') {
          return service.upsertPreset({
            id: args.id,
            name: args.name,
            description: args.description,
            positivePrefix: args.positive_prefix,
            positiveSuffix: args.positive_suffix,
            negativeSuffix: args.negative_suffix,
          });
        }
        if (args.action === 'delete_preset') {
          return service.deletePreset(args.id);
        }
        if (args.action === 'set_default_preset') {
          const st = await service.updateSettings({ activePresetId: args.id });
          return { ok: true, activePresetId: st.activePresetId };
        }
        if (args.action === 'select_endpoint') {
          return service.selectEndpoint(args.id);
        }
        throw new Error(`Unsupported action: ${args.action}`);
      },
    });
  });

  // 3. Brief guidance so future conversations automatically render interactive cards when users ask to draw
  ctx.inject(['systemPrompt'], (scope) => {
    scope.systemPrompt.section({
      name: 'novelai-studio:workflow',
      order: 650,
      text: 'When the user asks to generate, draw, or prepare a NovelAI image, call `novelai_compose` to place an interactive prompt-editing and image-generation card directly in your reply (with scene prompt, optional multi-character prompts, negative prompt, and suggested resolution). Keep `auto_generate` false unless the user explicitly asks to trigger immediate generation without reviewing the prompt first. After creating or generating each draft, place its card at the relevant position between paragraphs in the final reply using a standalone fenced code block with language novelai and body {"draftId":"<actual returned draftId>"}. Mandatory layout: finish the preceding paragraph, then insert TWO newline characters (one empty line) before every card or image. The opening novelai fence, JSON body, and closing fence must each occupy their own line. Insert TWO newline characters after the closing fence before continuing prose. Never append a card reference, opening fence, or Markdown image to the end of a prose line. Because the novelai card automatically renders the full generated image preview and controls inline, output ONLY the novelai fenced block for each draft or generated image — do NOT also embed a Markdown image (![...](...)), link the PNG path, or call present for the same image unless the user explicitly asks for raw file paths. Copy the real draftId from the tool result; never invent one. For multiple cards, interleave explanations and one reference block per card, and reference each draft only once. Keep these blocks outside lists, blockquotes, and other code fences. Cards without a reference remain at the end of the reply.',
    });
  });
}

export { DEFAULT_PARAMS };
