import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const STATE_VERSION = 1;
export const MAX_HISTORY = 2000;
export const MAX_DRAFTS = 1000;

function pruneHistory(history) {
  if (history.length <= MAX_HISTORY) return history;
  const starred = history.filter((item) => item.starred === true).slice(0, MAX_HISTORY * 2);
  const unstarred = history.filter((item) => item.starred !== true).slice(0, Math.max(0, MAX_HISTORY - starred.length));
  const kept = new Set([...starred, ...unstarred]);
  // Retain newest-first gallery order while protecting favorites from eviction.
  return history.filter((item) => kept.has(item));
}

function pruneDrafts(drafts) {
  const ids = Object.keys(drafts);
  if (ids.length <= MAX_DRAFTS) return;
  ids.sort((a, b) => {
    const hasImagesA = drafts[a]?.imageIds?.length > 0;
    const hasImagesB = drafts[b]?.imageIds?.length > 0;
    return Number(hasImagesA) - Number(hasImagesB) || (drafts[a]?.updatedAt || 0) - (drafts[b]?.updatedAt || 0);
  }).slice(0, ids.length - MAX_DRAFTS).forEach((id) => { delete drafts[id]; });
}

export const LEGACY_MODEL_IDS = new Set([
  'nai-diffusion-4-full',
  'nai-diffusion-4-curated',
  'nai-diffusion-3',
  'nai-diffusion-furry-3',
]);

export const DEFAULT_PARAMS = Object.freeze({
  model: 'nai-diffusion-5-full',
  width: 832,
  height: 1216,
  steps: 28,
  scale: 5,
  cfgRescale: 0,
  sampler: 'k_euler_ancestral',
  noiseSchedule: 'karras',
  seed: 0,
  ucPreset: 0,
  qualityToggle: true,
  varietyPlus: false,
  useCoords: false,
});

export const BUILTIN_PRESETS = [
  {
    id: 'none',
    name: '无画风（纯手写）',
    description: '不额外追加任何固定画风提示词，完全按当前编辑内容生成。',
    positivePrefix: '',
    positiveSuffix: '',
    negativeSuffix: '',
    paramOverrides: {},
    builtin: true,
  },
  {
    id: 'anime-luminous',
    name: '清透日系二次元',
    description: '高透明度光影、干净线条与柔和赛璐璐层次，适合日常与浪漫场景。',
    positivePrefix: 'masterpiece, best quality, very aesthetic, absurdres',
    positiveSuffix: 'soft lighting, delicate lineart, luminous colors, anime coloring, clean shading, detailed eyes, depth of field',
    negativeSuffix: 'lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, normal quality, jpeg artifacts, signature, watermark, username, blurry',
    paramOverrides: { scale: 5, cfgRescale: 0, sampler: 'k_euler_ancestral', noiseSchedule: 'karras' },
    builtin: true,
  },
  {
    id: 'painterly-impasto',
    name: '精致厚涂插画',
    description: '富有笔触质感与电影级体积光影的精装轻小说封面/CG 厚涂画风。',
    positivePrefix: 'masterpiece, best quality, amazing quality, very aesthetic, painterly',
    positiveSuffix: 'semi-impasto, rich brushwork, volumetric lighting, cinematic composition, intricate details, atmospheric perspective, vibrant color harmony',
    negativeSuffix: 'lowres, worst quality, bad quality, flat color, simple background, rough sketch, bad anatomy, bad hands, text, watermark, signature, blurry',
    paramOverrides: { scale: 5.5, cfgRescale: 0.15, sampler: 'k_euler_ancestral', noiseSchedule: 'karras' },
    builtin: true,
  },
  {
    id: 'cel-anime-keyvisual',
    name: '动画剧场版主视觉',
    description: '剧场版动画质感、明快赛璐璐阴影、镜头眩光与通透空气感。',
    positivePrefix: 'masterpiece, best quality, official art, anime key visual',
    positiveSuffix: 'cel shading, crisp lineart, cinematic lighting, lens flare, anime film aesthetic, expressive lighting, detailed background',
    negativeSuffix: 'lowres, worst quality, 3d, photorealistic, sketchy, monochrome, bad anatomy, bad hands, extra limbs, watermark, text',
    paramOverrides: { scale: 5, cfgRescale: 0, sampler: 'k_euler_ancestral', noiseSchedule: 'karras' },
    builtin: true,
  },
  {
    id: 'watercolor-dream',
    name: '水彩梦幻绘本',
    description: '轻盈水彩晕染、暖调柔光与细腻纸纹氛围。',
    positivePrefix: 'masterpiece, best quality, very aesthetic, watercolor (medium)',
    positiveSuffix: 'soft pastel palette, delicate ink lines, dreamy atmosphere, light leaks, traditional media texture, gentle highlights',
    negativeSuffix: 'lowres, worst quality, harsh shadows, neon colors, 3d render, bad anatomy, bad hands, watermark, text, signature',
    paramOverrides: { scale: 5, cfgRescale: 0.1, sampler: 'k_dpmpp_2s_ancestral', noiseSchedule: 'karras' },
    builtin: true,
  },
];

export const OFFICIAL_ENDPOINT = {
  id: 'official',
  name: 'NovelAI 官方',
  description: '官方直连生图端点（image.novelai.net）',
  generateUrl: 'https://image.novelai.net/ai/generate-image',
  accountUrl: 'https://api.novelai.net/user/subscription',
  authHeader: 'Authorization',
  authPrefix: 'Bearer ',
  credentialRef: 'NOVELAI_API_TOKEN',
  proxyUrl: '',
  extraHeaders: {},
  builtin: true,
};

export function resolveDataDir() {
  const base = process.env.DSH_HOME && process.env.DSH_HOME.trim()
    ? process.env.DSH_HOME.trim()
    : join(homedir(), '.dsh');
  return join(base, 'novelai-studio');
}

export function makeEndpointCredentialRef(endpointId) {
  if (endpointId === 'official') return 'NOVELAI_API_TOKEN';
  const safe = String(endpointId || 'custom')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'CUSTOM';
  return `NOVELAI_ENDPOINT_${safe}_TOKEN`;
}

function createInitialState() {
  return {
    version: STATE_VERSION,
    activeEndpointId: OFFICIAL_ENDPOINT.id,
    activePresetId: 'anime-luminous',
    applyStylePreset: true,
    outputDir: '',
    maxConcurrency: 5,
    waifu2xNoise: 0,
    defaults: { ...DEFAULT_PARAMS },
    endpoints: [{ ...OFFICIAL_ENDPOINT }],
    presets: BUILTIN_PRESETS.map((p) => ({ ...p, paramOverrides: { ...p.paramOverrides } })),
    drafts: {},
    history: [],
  };
}

function sanitizeNumber(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeWaifu2xNoise(value) {
  return [-1, 0, 1, 2, 3].includes(Number(value)) ? Number(value) : 0;
}

export function normalizeMaxConcurrency(value) {
  return Math.round(sanitizeNumber(value ?? 5, 5, 1, 10));
}

export function sanitizeModelId(value, fallback = DEFAULT_PARAMS.model) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (raw === 'nai-diffusion-5-medium') return 'nai-diffusion-5-full-medium';
  if (!raw || LEGACY_MODEL_IDS.has(raw)) {
    return LEGACY_MODEL_IDS.has(fallback) ? DEFAULT_PARAMS.model : (fallback || DEFAULT_PARAMS.model);
  }
  return raw;
}

export function normalizeParams(raw = {}, fallback = DEFAULT_PARAMS) {
  const base = { ...DEFAULT_PARAMS, ...(fallback || {}) };
  const input = raw && typeof raw === 'object' ? raw : {};
  const width = Math.round(sanitizeNumber(input.width, base.width, 64, 2048) / 64) * 64;
  const height = Math.round(sanitizeNumber(input.height, base.height, 64, 2048) / 64) * 64;
  return {
    model: sanitizeModelId(input.model, base.model),
    width: Math.max(64, width),
    height: Math.max(64, height),
    steps: Math.round(sanitizeNumber(input.steps, base.steps, 1, 50)),
    scale: Number(sanitizeNumber(input.scale, base.scale, 0, 20).toFixed(2)),
    cfgRescale: Number(sanitizeNumber(input.cfgRescale, base.cfgRescale, 0, 1).toFixed(2)),
    sampler: typeof input.sampler === 'string' && input.sampler.trim() ? input.sampler.trim() : base.sampler,
    noiseSchedule: typeof input.noiseSchedule === 'string' && input.noiseSchedule.trim() ? input.noiseSchedule.trim() : base.noiseSchedule,
    seed: Math.max(0, Math.floor(sanitizeNumber(input.seed, base.seed, 0, 4294967295))),
    ucPreset: Math.round(sanitizeNumber(input.ucPreset, base.ucPreset, 0, 4)),
    qualityToggle: typeof input.qualityToggle === 'boolean' ? input.qualityToggle : base.qualityToggle,
    varietyPlus: typeof input.varietyPlus === 'boolean' ? input.varietyPlus : base.varietyPlus,
    useCoords: typeof input.useCoords === 'boolean' ? input.useCoords : base.useCoords,
  };
}

export function normalizeCharacters(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const prompt = typeof item.prompt === 'string' ? item.prompt : '';
    const uc = typeof item.uc === 'string' ? item.uc : (typeof item.negative === 'string' ? item.negative : '');
    const cx = sanitizeNumber(item.center?.x, 0.5, 0, 1);
    const cy = sanitizeNumber(item.center?.y, 0.5, 0, 1);
    out.push({
      id: typeof item.id === 'string' && item.id ? item.id : `char-${out.length + 1}`,
      label: typeof item.label === 'string' ? item.label : '',
      prompt,
      uc,
      center: { x: Number(cx.toFixed(2)), y: Number(cy.toFixed(2)) },
      enabled: item.enabled !== false,
    });
  }
  return out;
}

export function normalizeImg2ImgMeta(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const meta = {
    enabled: raw.enabled !== false,
    refId: typeof raw.refId === 'string' ? raw.refId : '',
    strength: Number(sanitizeNumber(raw.strength ?? 0.65, 0.65, 0.01, 0.99).toFixed(2)),
    noise: Number(sanitizeNumber(raw.noise ?? 0, 0, 0, 0.99).toFixed(2)),
  };
  for (const key of ['width', 'height']) {
    if (Number.isFinite(Number(raw[key])) && Number(raw[key]) > 0) meta[key] = Math.round(Number(raw[key]));
  }
  if (typeof raw.name === 'string') meta.name = raw.name.slice(0, 240);
  return meta;
}

export function normalizePreciseRefsMeta(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((ref) => ref && typeof ref === 'object' && !Array.isArray(ref)).slice(0, 8).map((ref, i) => {
    const meta = {
      id: typeof ref.id === 'string' && ref.id ? ref.id : `precise-${i + 1}`,
      enabled: ref.enabled !== false,
      refId: typeof ref.refId === 'string' ? ref.refId : '',
      mode: ['character', 'character&style', 'style', 'costume'].includes(ref.mode) ? ref.mode : 'character&style',
      strength: Number(sanitizeNumber(ref.strength ?? 1, 1, -5, 5).toFixed(2)),
      fidelity: Number(sanitizeNumber(ref.fidelity ?? 1, 1, 0, 1).toFixed(2)),
      preferSameOutfit: typeof ref.preferSameOutfit === 'boolean' ? ref.preferSameOutfit : ref.mode !== 'character',
    };
    if (typeof ref.name === 'string') meta.name = ref.name.slice(0, 240);
    return meta;
  });
}

export function normalizeEndpoint(raw, existing = null) {
  const id = typeof raw?.id === 'string' && raw.id.trim()
    ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48)
    : (existing?.id || `ep-${randomUUID().slice(0, 8)}`);
  const isOfficial = id === 'official';
  let generateUrl = typeof raw?.generateUrl === 'string' ? raw.generateUrl.trim() : (existing?.generateUrl || '');
  if (!generateUrl && isOfficial) generateUrl = OFFICIAL_ENDPOINT.generateUrl;
  // Auto-append /ai/generate-image if user pasted bare origin like https://proxy.example.com
  if (generateUrl && /^https?:\/\/[^/]+\/?$/i.test(generateUrl)) {
    generateUrl = `${generateUrl.replace(/\/+$/, '')}/ai/generate-image`;
  }
  const accountUrl = typeof raw?.accountUrl === 'string'
    ? raw.accountUrl.trim()
    : (existing?.accountUrl ?? (isOfficial ? OFFICIAL_ENDPOINT.accountUrl : ''));
  const authHeader = typeof raw?.authHeader === 'string' && raw.authHeader.trim()
    ? raw.authHeader.trim()
    : (existing?.authHeader || 'Authorization');
  const authPrefix = typeof raw?.authPrefix === 'string'
    ? raw.authPrefix
    : (existing?.authPrefix ?? 'Bearer ');
  const proxyUrl = typeof raw?.proxyUrl === 'string'
    ? raw.proxyUrl.trim()
    : (existing?.proxyUrl || '');

  const extraHeaders = {};
  const rawHeaders = raw?.extraHeaders ?? existing?.extraHeaders;
  if (rawHeaders && typeof rawHeaders === 'object' && !Array.isArray(rawHeaders)) {
    for (const [k, v] of Object.entries(rawHeaders)) {
      const key = String(k).trim();
      if (!key) continue;
      if (typeof v === 'string') extraHeaders[key] = v;
    }
  }

  return {
    id,
    name: typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 80)
      : (existing?.name || (isOfficial ? OFFICIAL_ENDPOINT.name : id)),
    description: typeof raw?.description === 'string'
      ? raw.description.trim().slice(0, 240)
      : (existing?.description || ''),
    generateUrl,
    accountUrl,
    authHeader,
    authPrefix,
    credentialRef: existing?.credentialRef || makeEndpointCredentialRef(id),
    proxyUrl,
    extraHeaders,
    builtin: isOfficial,
  };
}

export function normalizePreset(raw, existing = null) {
  const id = typeof raw?.id === 'string' && raw.id.trim()
    ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48)
    : (existing?.id || `style-${randomUUID().slice(0, 8)}`);
  const overrides = {};
  const rawOv = raw?.paramOverrides;
  if (rawOv && typeof rawOv === 'object') {
    for (const key of ['model', 'width', 'height', 'steps', 'scale', 'cfgRescale', 'sampler', 'noiseSchedule', 'ucPreset', 'qualityToggle', 'varietyPlus']) {
      if (rawOv[key] !== undefined && rawOv[key] !== null && rawOv[key] !== '') {
        overrides[key] = key === 'model' ? sanitizeModelId(rawOv[key]) : rawOv[key];
      }
    }
  }
  return {
    id,
    name: typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 80)
      : (existing?.name || id),
    description: typeof raw?.description === 'string'
      ? raw.description.trim().slice(0, 300)
      : (existing?.description || ''),
    positivePrefix: typeof raw?.positivePrefix === 'string' ? raw.positivePrefix.trim() : (existing?.positivePrefix || ''),
    positiveSuffix: typeof raw?.positiveSuffix === 'string' ? raw.positiveSuffix.trim() : (existing?.positiveSuffix || ''),
    negativeSuffix: typeof raw?.negativeSuffix === 'string' ? raw.negativeSuffix.trim() : (existing?.negativeSuffix || ''),
    paramOverrides: Object.keys(overrides).length > 0 ? overrides : (raw?.paramOverrides ? {} : (existing?.paramOverrides || {})),
    coverFile: typeof raw?.coverFile === 'string' ? raw.coverFile : (existing?.coverFile || ''),
    coverMediaType: typeof raw?.coverMediaType === 'string' ? raw.coverMediaType : (existing?.coverMediaType || ''),
    coverUpdatedAt: Number.isFinite(Number(raw?.coverUpdatedAt)) ? Number(raw.coverUpdatedAt) : (existing?.coverUpdatedAt || 0),
    coverCleared: typeof raw?.coverCleared === 'boolean' ? raw.coverCleared : Boolean(existing?.coverCleared),
    builtin: Boolean(existing?.builtin || id === 'none'),
  };
}

export class StudioStore {
  constructor(dataDir = resolveDataDir()) {
    this.dataDir = dataDir;
    this.stateFile = join(dataDir, 'state.json');
    this.state = createInitialState();
    this.loaded = false;
    this.writeChain = Promise.resolve();
  }

  async ensureLoaded() {
    if (this.loaded) return this.state;
    try {
      const raw = await readFile(this.stateFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const next = createInitialState();
        next.outputDir = typeof parsed.outputDir === 'string' ? parsed.outputDir : '';
        next.maxConcurrency = normalizeMaxConcurrency(parsed.maxConcurrency);
        next.waifu2xNoise = normalizeWaifu2xNoise(parsed.waifu2xNoise);
        next.defaults = normalizeParams(parsed.defaults, DEFAULT_PARAMS);

        if (Array.isArray(parsed.endpoints) && parsed.endpoints.length > 0) {
          const seen = new Set();
          const list = [];
          for (const ep of parsed.endpoints) {
            const norm = normalizeEndpoint(ep);
            if (!seen.has(norm.id)) {
              seen.add(norm.id);
              list.push(norm);
            }
          }
          if (!seen.has('official')) list.unshift({ ...OFFICIAL_ENDPOINT });
          next.endpoints = list;
        }
        next.activeEndpointId = next.endpoints.some((e) => e.id === parsed.activeEndpointId)
          ? parsed.activeEndpointId
          : next.endpoints[0].id;

        if (Array.isArray(parsed.presets) && parsed.presets.length > 0) {
          const seen = new Set();
          const list = [];
          for (const p of parsed.presets) {
            const norm = normalizePreset(p);
            if (!seen.has(norm.id)) {
              seen.add(norm.id);
              list.push(norm);
            }
          }
          if (!seen.has('none')) list.unshift({ ...BUILTIN_PRESETS[0] });
          next.presets = list;
        }
        next.activePresetId = next.presets.some((p) => p.id === parsed.activePresetId)
          ? parsed.activePresetId
          : next.presets[0].id;
        next.applyStylePreset = typeof parsed.applyStylePreset === 'boolean'
          ? parsed.applyStylePreset
          : next.activePresetId !== 'none';

        if (parsed.drafts && typeof parsed.drafts === 'object' && !Array.isArray(parsed.drafts)) {
          const migratedDrafts = {};
          for (const [k, d] of Object.entries(parsed.drafts)) {
            if (d && typeof d === 'object') {
              migratedDrafts[k] = {
                ...d,
                params: normalizeParams(d.params, next.defaults),
                img2img: normalizeImg2ImgMeta(d.img2img),
                preciseRefs: normalizePreciseRefsMeta(d.preciseRefs),
              };
            }
          }
          next.drafts = migratedDrafts;
          pruneDrafts(next.drafts);
        }
        if (Array.isArray(parsed.history)) {
          next.history = pruneHistory(parsed.history.filter((item) => item && typeof item === 'object').map((item) => ({
            ...item, starred: Boolean(item.starred), sessionId: item.sessionId || '',
            upscaledFrom: item.upscaledFrom || null,
            upscaleFactor: item.upscaleFactor || 1,
            upscaleNoise: item.upscaleNoise ?? null,
          })));
          const keptIds = new Set(next.history.map((item) => item.id));
          for (const draft of Object.values(next.drafts)) {
            if (Array.isArray(draft.imageIds)) draft.imageIds = draft.imageIds.filter((id) => keptIds.has(id));
          }
        }
        this.state = next;
      }
    } catch {
      // Fresh state on first run or unreadable file
    }
    this.loaded = true;
    return this.state;
  }

  async persist() {
    const snapshot = JSON.stringify(this.state, null, 2);
    const task = this.writeChain.then(async () => {
      await mkdir(dirname(this.stateFile), { recursive: true });
      const tmp = `${this.stateFile}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(tmp, snapshot, 'utf8');
      await rename(tmp, this.stateFile);
    });
    // Keep future writes unblocked if one fails, while still rejecting the failed caller.
    this.writeChain = task.catch(() => {});
    return task;
  }

  async saveDraft(input) {
    await this.ensureLoaded();
    const id = typeof input.id === 'string' && input.id.trim()
      ? input.id.trim()
      : `draft-${randomUUID().slice(0, 10)}`;
    const existing = this.state.drafts[id];
    const now = Date.now();
    const presetId = typeof input.presetId === 'string' && this.state.presets.some((p) => p.id === input.presetId)
      ? input.presetId
      : (existing?.presetId ?? this.state.activePresetId);
    const endpointId = typeof input.endpointId === 'string' && this.state.endpoints.some((e) => e.id === input.endpointId)
      ? input.endpointId
      : (existing?.endpointId ?? this.state.activeEndpointId);

    const draft = {
      id,
      title: typeof input.title === 'string' ? input.title.trim().slice(0, 140) : (existing?.title || ''),
      prompt: typeof input.prompt === 'string' ? input.prompt : (existing?.prompt || ''),
      negativePrompt: typeof input.negativePrompt === 'string' ? input.negativePrompt : (existing?.negativePrompt || ''),
      characters: input.characters !== undefined ? normalizeCharacters(input.characters) : (existing?.characters || []),
      img2img: normalizeImg2ImgMeta(input.img2img !== undefined ? input.img2img : existing?.img2img),
      preciseRefs: normalizePreciseRefsMeta(input.preciseRefs !== undefined ? input.preciseRefs : existing?.preciseRefs),
      presetId,
      applyStylePreset: typeof input.applyStylePreset === 'boolean'
        ? input.applyStylePreset
        : (existing?.applyStylePreset ?? (this.state.applyStylePreset !== false)),
      endpointId,
      params: normalizeParams(input.params, existing?.params || this.state.defaults),
      cwd: typeof input.cwd === 'string' && input.cwd ? input.cwd : (existing?.cwd || ''),
      sessionId: typeof input.sessionId === 'string' ? input.sessionId : (existing?.sessionId || ''),
      source: typeof input.source === 'string' ? input.source.trim().slice(0, 32) : (existing?.source || ''),
      imageIds: Array.isArray(existing?.imageIds) ? [...existing.imageIds] : [],
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    this.state.drafts[id] = draft;
    pruneDrafts(this.state.drafts);
    await this.persist();
    return draft;
  }

  async toggleHistoryStar(id, starred) {
    await this.ensureLoaded();
    const item = this.state.history.find((record) => record.id === id);
    if (!item) throw new Error(`未找到图片记录: ${id}`);
    item.starred = typeof starred === 'boolean' ? starred : !item.starred;
    await this.persist();
    return item;
  }

  async removeHistoryWhere(predicate) {
    await this.ensureLoaded();
    const removed = [];
    this.state.history = this.state.history.filter((item) => {
      if (!predicate(item)) return true;
      removed.push(item);
      return false;
    });
    const removedIds = new Set(removed.map((item) => item.id));
    for (const draft of Object.values(this.state.drafts)) {
      if (Array.isArray(draft.imageIds)) draft.imageIds = draft.imageIds.filter((id) => !removedIds.has(id));
    }
    await this.persist();
    return removed;
  }

  async recordImage(record, draftId) {
    await this.ensureLoaded();
    record = { ...record, starred: Boolean(record.starred), sessionId: record.sessionId || '' };
    this.state.history.unshift(record);
    this.state.history = pruneHistory(this.state.history);
    const keptIds = new Set(this.state.history.map((item) => item.id));
    for (const draft of Object.values(this.state.drafts)) {
      if (Array.isArray(draft.imageIds)) draft.imageIds = draft.imageIds.filter((id) => keptIds.has(id));
    }
    if (draftId && this.state.drafts[draftId]) {
      const list = this.state.drafts[draftId].imageIds || [];
      list.unshift(record.id);
      this.state.drafts[draftId].imageIds = list.slice(0, 24);
      this.state.drafts[draftId].updatedAt = Date.now();
    }
    await this.persist();
    return record;
  }
}
