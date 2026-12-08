import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { randomUUID } from 'node:crypto';
import { decodeGeneratedImages } from './zip.js';

export const MODEL_CATALOG = [
  { id: 'nai-diffusion-5-full', label: 'NAI Diffusion V5 Full', family: 'v5' },
  { id: 'nai-diffusion-5-full-medium', label: 'NAI Diffusion V5 Full (Medium)', family: 'v5-medium' },
  { id: 'nai-diffusion-5-curated', label: 'NAI Diffusion V5 Curated', family: 'v5' },
  { id: 'nai-diffusion-4-5-full', label: 'NAI Diffusion V4.5 Full', family: 'v45' },
  { id: 'nai-diffusion-4-5-curated', label: 'NAI Diffusion V4.5 Curated', family: 'v45' },
];

export const LEGACY_MODEL_IDS = new Set([
  'nai-diffusion-4-full',
  'nai-diffusion-4-curated',
  'nai-diffusion-3',
  'nai-diffusion-furry-3',
]);

export function isV5MediumModel(modelId) {
  const id = String(modelId || '').toLowerCase();
  return id === 'nai-diffusion-5-full-medium' || id === 'nai-diffusion-5-medium' || id.includes('5-full-medium');
}

export function modelFamily(modelId) {
  const id = String(modelId || '').toLowerCase();
  if (isV5MediumModel(id)) return 'v5-medium';
  if (id.includes('diffusion-5') || id.includes('v5')) return 'v5';
  return 'v45';
}

function joinTagParts(parts) {
  return parts
    .map((p) => (typeof p === 'string' ? p.trim().replace(/^,+|,+$/g, '').trim() : ''))
    .filter(Boolean)
    .join(', ');
}

/**
 * Merge user prompt with selected style preset fixed positive/negative tags.
 */
export function composeFinalPrompts({ prompt, negativePrompt, preset, applyStylePreset = true }) {
  if (!preset || !applyStylePreset) {
    return {
      finalPrompt: (prompt || '').trim(),
      finalNegative: (negativePrompt || '').trim(),
    };
  }
  return {
    finalPrompt: joinTagParts([preset.positivePrefix, prompt, preset.positiveSuffix]),
    finalNegative: joinTagParts([negativePrompt, preset.negativeSuffix]),
  };
}

/**
 * Build a NovelAI-compatible /ai/generate-image request payload for V5 / V5 Medium / V4.5.
 */
function cleanBase64(value) {
  return value.replace(/^\s*data:image\/[a-zA-Z0-9+.-]+;base64,/i, '').replace(/\s+/g, '');
}

function clampedNumber(value, fallback, min, max) {
  const number = Number(value ?? fallback);
  return Number(Math.min(max, Math.max(min, Number.isFinite(number) ? number : fallback)).toFixed(2));
}

function referenceMode(ref, isV5) {
  const mode = ref.mode;
  if (isV5) {
    if (mode === 'character') return ref.preferSameOutfit ? 'character_mainoutfit' : 'character';
    if (mode === 'character&style') return ref.preferSameOutfit === false ? 'character&style_anyoutfit' : 'character&style';
    if (mode === 'style' || mode === 'costume') return mode;
    return 'character&style';
  }
  if (mode === 'character_mainoutfit' || mode === 'character') return 'character';
  if (mode === 'style') return 'style';
  return 'character&style';
}

export function buildNovelAiPayload({ prompt, negativePrompt, characters = [], params, img2img = null, preciseRefs = [] }) {
  const seed = params.seed && params.seed > 0
    ? Math.floor(params.seed)
    : Math.floor(Math.random() * 4294967294) + 1;

  const activeRefs = (Array.isArray(preciseRefs) ? preciseRefs : [])
    .filter((ref) => ref && ref.enabled !== false && typeof ref.imageBase64 === 'string' && ref.imageBase64.trim());
  let normalizedModel = params.model === 'nai-diffusion-5-medium'
    ? 'nai-diffusion-5-full-medium'
    : params.model;
  // Medium has no director-reference support; upgrade before applying model constraints.
  if (isV5MediumModel(normalizedModel) && activeRefs.length > 0) normalizedModel = 'nai-diffusion-5-full';
  const family = modelFamily(normalizedModel);
  const isMedium = family === 'v5-medium';
  const isV5 = family === 'v5' || isMedium;

  const activeChars = (Array.isArray(characters) ? characters : [])
    .filter((c) => c && c.enabled !== false && (String(c.prompt || '').trim() || (!isMedium && String(c.uc || '').trim())));

  const characterPrompts = activeChars.map((c) => ({
    prompt: String(c.prompt || '').trim(),
    uc: isMedium ? '' : String(c.uc || '').trim(),
    center: {
      x: Number.isFinite(Number(c.center?.x)) ? Number(c.center.x) : 0.5,
      y: Number.isFinite(Number(c.center?.y)) ? Number(c.center.y) : 0.5,
    },
    enabled: true,
  }));

  // Official V5 Medium constraints: 14 steps, Euler Ancestral, CFG rescale 0, fixed Heavy UC (no custom negative prompts).
  // V5 (Full/Curated/Medium) does not support Variety+; only V4.5 uses skip_cfg_above_sigma = 58.
  const effectiveSteps = isMedium ? 14 : params.steps;
  const effectiveSampler = isMedium ? 'k_euler_ancestral' : params.sampler;
  const effectiveCfgRescale = isMedium ? 0 : params.cfgRescale;
  const effectiveUcPreset = isMedium ? 0 : params.ucPreset;
  const effectiveNegative = isMedium ? '' : negativePrompt;
  const skipCfgAboveSigma = (!isV5 && params.varietyPlus) ? 58 : null;

  const parameters = {
    params_version: isV5 ? 4 : 3,
    width: params.width,
    height: params.height,
    scale: params.scale,
    sampler: effectiveSampler,
    steps: effectiveSteps,
    n_samples: 1,
    ucPreset: effectiveUcPreset,
    qualityToggle: params.qualityToggle,
    autoSmea: false,
    dynamic_thresholding: false,
    controlnet_strength: 1,
    legacy: false,
    add_original_image: true,
    cfg_rescale: effectiveCfgRescale,
    noise_schedule: params.noiseSchedule,
    legacy_v3_extend: false,
    skip_cfg_above_sigma: skipCfgAboveSigma,
    use_coords: Boolean(params.useCoords),
    legacy_uc: false,
    normalize_reference_strength_multiple: true,
    seed,
    characterPrompts,
    v4_prompt: {
      caption: {
        base_caption: prompt,
        char_captions: characterPrompts.map((c) => ({
          char_caption: c.prompt,
          centers: [c.center],
        })),
      },
      use_coords: Boolean(params.useCoords),
      use_order: true,
    },
    v4_negative_prompt: {
      caption: {
        base_caption: effectiveNegative,
        char_captions: characterPrompts.map((c) => ({
          char_caption: c.uc,
          centers: [c.center],
        })),
      },
      legacy_uc: false,
    },
    negative_prompt: effectiveNegative,
    deliberate_euler_ancestral_bug: false,
    prefer_brownian: true,
  };

  const hasImg2Img = Boolean(img2img && img2img.enabled !== false
    && typeof img2img.imageBase64 === 'string' && img2img.imageBase64.trim());
  if (hasImg2Img) {
    parameters.image = cleanBase64(img2img.imageBase64);
    parameters.strength = clampedNumber(img2img.strength, 0.65, 0.01, 0.99);
    parameters.noise = clampedNumber(img2img.noise, 0, 0, 0.99);
    parameters.extra_noise_seed = seed;
    parameters.color_correct = false;
  }
  if (activeRefs.length > 0) {
    parameters.director_reference_images = activeRefs.map((ref) => cleanBase64(ref.imageBase64));
    parameters.director_reference_descriptions = activeRefs.map((ref) => ({
      caption: { base_caption: referenceMode(ref, isV5), char_captions: [] },
      legacy_uc: false,
    }));
    parameters.director_reference_information_extracted = activeRefs.map(() => 1);
    parameters.director_reference_strength_values = activeRefs.map((ref) =>
      clampedNumber(ref.strength, 1, isV5 ? -5 : 0, isV5 ? 5 : 1));
    parameters.director_reference_secondary_strength_values = activeRefs.map((ref) => {
      if (isV5) return 0;
      const fidelity = Number(ref.fidelity ?? 1);
      return Number((1 - Math.min(1, Math.max(0, Number.isFinite(fidelity) ? fidelity : 1))).toFixed(2));
    });
  }

  return {
    payload: {
      input: prompt,
      model: normalizedModel,
      action: hasImg2Img ? 'img2img' : 'generate',
      parameters,
    },
    seed,
  };
}

/**
 * Low-level HTTP/HTTPS request supporting optional HTTP proxy (CONNECT tunnel for HTTPS)
 * and AbortSignal, with zero third-party dependencies.
 */
async function httpRequest({ url, method = 'GET', headers = {}, body = null, proxyUrl = '', timeoutMs = 120000, signal }) {
  const effectiveProxy = (proxyUrl || '').trim();
  if (!effectiveProxy) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`)), timeoutMs);
    const onAbort = () => controller.abort(signal.reason || new Error('Cancelled'));
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        throw signal.reason || new Error('Cancelled');
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body ?? undefined,
        signal: controller.signal,
      });
      const arrayBuf = await res.arrayBuffer();
      return {
        status: res.status,
        statusText: res.statusText,
        contentType: res.headers.get('content-type') || '',
        body: Buffer.from(arrayBuf),
      };
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }

  // Proxied request over HTTP proxy
  const target = new URL(url);
  const proxy = new URL(effectiveProxy);
  const bodyBuf = body === null || body === undefined
    ? null
    : (Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8'));
  const proxyAuth = proxy.username || proxy.password
    ? `Basic ${Buffer.from(`${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`).toString('base64')}`
    : null;

  return new Promise((resolve, reject) => {
    let settled = false;
    let activeReq = null;
    let activeSocket = null;
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
      if (err) reject(err);
      else resolve(value);
    };
    const abortAll = (reason) => {
      try { activeReq?.destroy(); } catch {}
      try { activeSocket?.destroy(); } catch {}
      finish(reason instanceof Error ? reason : new Error(String(reason || 'Cancelled')));
    };
    const timer = setTimeout(() => abortAll(new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`)), timeoutMs);
    const onAbort = () => abortAll(signal?.reason || new Error('Cancelled'));
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    const reqHeaders = { ...headers };
    if (bodyBuf && !reqHeaders['Content-Length'] && !reqHeaders['content-length']) {
      reqHeaders['Content-Length'] = String(bodyBuf.length);
    }

    const handleResponse = (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        finish(null, {
          status: res.statusCode || 0,
          statusText: res.statusMessage || '',
          contentType: String(res.headers['content-type'] || ''),
          body: Buffer.concat(chunks),
        });
      });
      res.on('error', (err) => finish(err));
    };

    if (target.protocol === 'http:') {
      if (proxyAuth) reqHeaders['Proxy-Authorization'] = proxyAuth;
      reqHeaders.Host = target.host;
      activeReq = http.request({
        hostname: proxy.hostname,
        port: Number(proxy.port) || 80,
        method,
        path: target.href,
        headers: reqHeaders,
      }, handleResponse);
      activeReq.on('error', (err) => finish(err));
      if (bodyBuf) activeReq.write(bodyBuf);
      activeReq.end();
      return;
    }

    // HTTPS target via HTTP CONNECT tunnel
    const targetPort = Number(target.port) || 443;
    const connectHeaders = { Host: `${target.hostname}:${targetPort}` };
    if (proxyAuth) connectHeaders['Proxy-Authorization'] = proxyAuth;
    const connectReq = http.request({
      hostname: proxy.hostname,
      port: Number(proxy.port) || (proxy.protocol === 'https:' ? 443 : 80),
      method: 'CONNECT',
      path: `${target.hostname}:${targetPort}`,
      headers: connectHeaders,
    });
    activeReq = connectReq;
    connectReq.on('connect', (res, socket) => {
      activeSocket = socket;
      if (res.statusCode !== 200) {
        socket.destroy();
        finish(new Error(`Proxy CONNECT failed with HTTP ${res.statusCode}`));
        return;
      }
      const tlsSocket = tls.connect({ socket, servername: target.hostname });
      activeSocket = tlsSocket;
      const innerReq = https.request({
        hostname: target.hostname,
        port: targetPort,
        method,
        path: `${target.pathname}${target.search}`,
        headers: reqHeaders,
        createConnection: () => tlsSocket,
      }, handleResponse);
      activeReq = innerReq;
      innerReq.on('error', (err) => finish(err));
      if (bodyBuf) innerReq.write(bodyBuf);
      innerReq.end();
    });
    connectReq.on('error', (err) => finish(err));
    connectReq.end();
  });
}

function buildAuthHeaders(endpoint, token) {
  const headers = {
    Accept: 'application/x-zip-compressed, application/octet-stream, image/png, application/json, */*',
    ...(endpoint.extraHeaders || {}),
  };
  if (token) {
    const headerName = endpoint.authHeader || 'Authorization';
    const prefix = endpoint.authPrefix ?? 'Bearer ';
    const cleaned = String(token).trim();
    const alreadyPrefixed = prefix.trim()
      && cleaned.toLowerCase().startsWith(prefix.trim().toLowerCase() + ' ');
    headers[headerName] = alreadyPrefixed ? cleaned : `${prefix}${cleaned}`;
  }
  return headers;
}

function formatUpstreamError(status, body, contentType) {
  const text = body.subarray(0, 600).toString('utf8').trim();
  if (contentType.toLowerCase().includes('json') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      const msg = parsed?.message || parsed?.error?.message || parsed?.error || parsed?.detail;
      if (msg) return `HTTP ${status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`;
    } catch {}
  }
  if (status === 401) return `HTTP 401: API Token 无效或未授权，请检查当前上游端点的 Token 配置。`;
  if (status === 402) return `HTTP 402: 账户余额不足或需要有效订阅。`;
  if (status === 429) return `HTTP 429: 请求过于频繁（并发或频次受限），请稍候几秒再试。`;
  return `HTTP ${status}${text ? `: ${text.slice(0, 240)}` : ''}`;
}

export async function generateImageWithEndpoint({ endpoint, token, prompt, negativePrompt, characters, params, img2img = null, preciseRefs = [], signal }) {
  if (!endpoint?.generateUrl) {
    throw new Error('当前上游端点未配置生图 API URL');
  }
  const { payload, seed } = buildNovelAiPayload({ prompt, negativePrompt, characters, params, img2img, preciseRefs });
  const requestId = randomUUID();
  const headers = {
    'X-Request-ID': requestId,
    ...buildAuthHeaders(endpoint, token),
    'Content-Type': 'application/json',
  };

  const startedAt = Date.now();
  const res = await httpRequest({
    url: endpoint.generateUrl,
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
    proxyUrl: endpoint.proxyUrl || '',
    timeoutMs: 150000,
    signal,
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error(formatUpstreamError(res.status, res.body, res.contentType));
  }

  const images = decodeGeneratedImages(res.body, res.contentType);
  return {
    images,
    seed,
    requestId,
    durationMs: Date.now() - startedAt,
    payload,
  };
}

export async function testEndpointConnection({ endpoint, token, signal }) {
  if (!endpoint?.generateUrl) {
    return { ok: false, message: '未配置生图 API URL' };
  }
  if (!token) {
    return { ok: false, message: '尚未保存该端点的 API Token' };
  }
  const unsupported = {
    ok: true, supported: false,
    message: '已确认 Token 和生图 URL 已配置（第三方端点不统一提供余额查询，可直接尝试生图）。',
  };
  if (!endpoint.accountUrl || /\/billing\/?$/i.test(endpoint.accountUrl)) return unsupported;

  try {
    const res = await httpRequest({
      url: endpoint.accountUrl,
      method: 'GET',
      headers: buildAuthHeaders(endpoint, token),
      proxyUrl: endpoint.proxyUrl || '',
      timeoutMs: 25000,
      signal,
    });
    if ((res.status === 404 || res.status === 405) && endpoint.id !== 'official') return unsupported;
    if (res.status < 200 || res.status >= 300) {
      return { ok: false, supported: true, message: formatUpstreamError(res.status, res.body, res.contentType) };
    }
    if (res.status === 200) {
      let parsed;
      try { parsed = JSON.parse(res.body.toString('utf8')); } catch {}
      if (parsed?.trainingStepsLeft) {
        const anlas = (Number(parsed.trainingStepsLeft.fixedTrainingStepsLeft) || 0)
          + (Number(parsed.trainingStepsLeft.purchasedTrainingSteps) || 0);
        const tierNames = { 0: 'Free', 1: 'Tablet', 2: 'Scroll', 3: 'Opus' };
        const tierLabel = tierNames[parsed.tier] ?? (parsed.tier !== undefined ? `Tier ${parsed.tier}` : 'Connected');
        return { ok: true, supported: true, message: `连接成功 · ${tierLabel} · 剩余 Anlas: ${anlas}` };
      }
    }
    return { ok: true, supported: true, message: '连接成功（HTTP 200）' };
  } catch (error) {
    if (signal?.aborted) throw signal.reason || error;
    return { ok: false, supported: true, message: error instanceof Error ? error.message : String(error) };
  }
}
