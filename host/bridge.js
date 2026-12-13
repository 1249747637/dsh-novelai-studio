import http from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const MAX_BODY_BYTES = 8 * 1024 * 1024;

function sendJson(res, status, data) {
  if (res.writableEnded) return;
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const err = new Error('Request body exceeds 8 MB limit');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return {};
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    const err = new Error('Invalid JSON request body');
    err.statusCode = 400;
    throw err;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('JSON request body must be an object');
    err.statusCode = 400;
    throw err;
  }
  return parsed;
}

function hasExplicitCharacterCoords(characters) {
  return Array.isArray(characters) && characters.some((c) => {
    if (!c || c.enabled === false) return false;
    const x = c?.center?.x;
    const y = c?.center?.y;
    return (x !== null && x !== undefined && Number.isFinite(Number(x)))
      || (y !== null && y !== undefined && Number.isFinite(Number(y)));
  });
}

function buildParamInput(body) {
  const paramInput = {};
  const explicitUseCoords = body.useCoords ?? body.use_coords;
  if (typeof explicitUseCoords === 'boolean') {
    paramInput.useCoords = explicitUseCoords;
  } else if (hasExplicitCharacterCoords(body.characters)) {
    paramInput.useCoords = true;
  }

  const mappings = [
    ['model', body.model],
    ['width', body.width],
    ['height', body.height],
    ['steps', body.steps],
    ['scale', body.scale],
    ['cfgRescale', body.cfgRescale ?? body.cfg_rescale],
    ['sampler', body.sampler],
    ['noiseSchedule', body.noiseSchedule ?? body.noise_schedule],
    ['ucPreset', body.ucPreset ?? body.uc_preset],
    ['qualityToggle', body.qualityToggle ?? body.quality_toggle],
    ['varietyPlus', body.varietyPlus ?? body.variety_plus],
    ['seed', body.seed],
  ];
  for (const [key, value] of mappings) {
    if (value !== undefined && value !== null) {
      paramInput[key] = value;
    }
  }
  return paramInput;
}

function buildDraftPayload(body, paramInput, defaultCwd) {
  return {
    title: body.title || '',
    prompt: body.prompt || '',
    negativePrompt: body.negativePrompt ?? body.negative_prompt ?? '',
    characters: body.characters || [],
    presetId: body.presetId ?? body.preset_id,
    applyStylePreset: body.applyStylePreset ?? body.apply_style_preset,
    endpointId: body.endpointId ?? body.endpoint_id,
    params: paramInput,
    cwd: body.cwd || defaultCwd,
    source: 'antigravity',
  };
}

/**
 * Start an authenticated localhost-only HTTP bridge for external MCP clients (e.g. Antigravity).
 */
export async function startLocalBridgeServer({ service, dataDir, defaultCwd = process.cwd() }) {
  const token = randomBytes(32).toString('hex');
  const expectedAuth = Buffer.from(`Bearer ${token}`, 'utf8');
  const bridgeFile = join(dataDir, 'bridge.json');

  const isAuthorized = (req) => {
    const header = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const provided = Buffer.from(header, 'utf8');
    if (provided.length !== expectedAuth.length) return false;
    return timingSafeEqual(provided, expectedAuth);
  };

  const server = http.createServer(async (req, res) => {
    if (!isAuthorized(req)) {
      sendJson(res, 401, { ok: false, error: 'Unauthorized bridge token' });
      return;
    }

    const method = (req.method || 'GET').toUpperCase();
    const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;

    try {
      if (method === 'GET' && pathname === '/bridge/ping') {
        sendJson(res, 200, { ok: true, pid: process.pid, version: '1.6.0' });
        return;
      }

      if (method === 'GET' && pathname === '/bridge/state') {
        sendJson(res, 200, await service.getPublicState());
        return;
      }

      if (method === 'POST' && pathname === '/bridge/compose') {
        const body = await readJsonBody(req);
        const paramInput = buildParamInput(body);
        const saved = await service.saveDraft(buildDraftPayload(body, paramInput, defaultCwd));

        if (body.auto_generate === true) {
          try {
            const gen = await service.generateImage({ draftId: saved.draft.id });
            sendJson(res, 200, {
              ok: true,
              draftId: saved.draft.id,
              draft: gen.draft || saved.draft,
              generated: true,
              image: gen.image,
            });
          } catch (err) {
            sendJson(res, 200, {
              ok: true,
              draftId: saved.draft.id,
              draft: saved.draft,
              generated: false,
              generateError: err instanceof Error ? err.message : String(err),
            });
          }
          return;
        }

        sendJson(res, 200, {
          ok: true,
          draftId: saved.draft.id,
          draft: saved.draft,
          generated: false,
        });
        return;
      }

      if (method === 'POST' && pathname === '/bridge/generate') {
        const body = await readJsonBody(req);
        const paramInput = buildParamInput(body);
        let targetDraftId = body.draftId || body.draft_id || '';
        if (!targetDraftId) {
          const saved = await service.saveDraft(buildDraftPayload(body, paramInput, defaultCwd));
          targetDraftId = saved.draft.id;
        }
        const gen = await service.generateImage({
          draftId: targetDraftId,
          title: body.title,
          prompt: body.prompt,
          negativePrompt: body.negativePrompt ?? body.negative_prompt,
          characters: body.characters,
          presetId: body.presetId ?? body.preset_id,
          applyStylePreset: body.applyStylePreset ?? body.apply_style_preset,
          endpointId: body.endpointId ?? body.endpoint_id,
          params: Object.keys(paramInput).length > 0 ? paramInput : undefined,
          cwd: body.cwd || defaultCwd,
        });
        sendJson(res, 200, {
          ok: true,
          draftId: targetDraftId,
          draft: gen.draft,
          image: gen.image,
        });
        return;
      }

      if (method === 'POST' && pathname === '/bridge/presets') {
        const body = await readJsonBody(req);
        const action = body.action;
        if (action === 'list') {
          if (typeof service.listPresetsAndEndpoints === 'function') {
            sendJson(res, 200, { ok: true, ...(await service.listPresetsAndEndpoints()) });
            return;
          }
          const st = await service.getPublicState();
          sendJson(res, 200, {
            ok: true,
            activePresetId: st.activePresetId,
            activeEndpointId: st.activeEndpointId,
            applyStylePreset: st.applyStylePreset,
            presets: (st.presets || []).map((p) => ({
              id: p.id,
              name: p.name,
              description: p.description,
              positivePrefix: p.positivePrefix,
              positiveSuffix: p.positiveSuffix,
              negativeSuffix: p.negativeSuffix,
            })),
            endpoints: (st.endpoints || []).map((e) => ({
              id: e.id,
              name: e.name,
              generateUrl: e.generateUrl,
              tokenConfigured: e.tokenStatus?.configured ?? false,
            })),
          });
          return;
        }
        if (action === 'upsert_preset') {
          sendJson(res, 200, await service.upsertPreset({
            id: body.id,
            name: body.name,
            description: body.description,
            positivePrefix: body.positive_prefix ?? body.positivePrefix,
            positiveSuffix: body.positive_suffix ?? body.positiveSuffix,
            negativeSuffix: body.negative_suffix ?? body.negativeSuffix,
          }));
          return;
        }
        if (action === 'delete_preset') {
          sendJson(res, 200, await service.deletePreset(body.id));
          return;
        }
        if (action === 'set_default_preset') {
          const st = await service.updateSettings({ activePresetId: body.id });
          sendJson(res, 200, { ok: true, activePresetId: st.activePresetId });
          return;
        }
        if (action === 'select_endpoint') {
          sendJson(res, 200, await service.selectEndpoint(body.id));
          return;
        }
        sendJson(res, 400, { ok: false, error: `Unsupported action: ${String(action || '')}` });
        return;
      }

      sendJson(res, 404, { ok: false, error: `Unknown bridge route: ${method} ${pathname}` });
    } catch (err) {
      const status = Number.isInteger(err?.statusCode) ? err.statusCode : 400;
      const message = err instanceof Error ? err.message : String(err || 'Bridge error');
      sendJson(res, status, { ok: false, error: message });
    }
  });

  await new Promise((resolveListen, rejectListen) => {
    const onError = (err) => {
      server.off('listening', onListening);
      rejectListen(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolveListen();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(0, '127.0.0.1');
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  try {
    await mkdir(dataDir, { recursive: true });
    const tmpFile = `${bridgeFile}.${process.pid}.${Date.now()}.tmp`;
    const payload = JSON.stringify({ port, token, pid: process.pid, updatedAt: Date.now() }, null, 2);
    await writeFile(tmpFile, payload, 'utf8');
    await rename(tmpFile, bridgeFile);
  } catch (err) {
    server.closeAllConnections?.();
    await new Promise((resolveClose) => server.close(() => resolveClose()));
    throw err;
  }

  return {
    port,
    token,
    bridgeFile,
    close: async () => {
      server.closeAllConnections?.();
      await new Promise((resolveClose) => server.close(() => resolveClose()));
    },
  };
}
