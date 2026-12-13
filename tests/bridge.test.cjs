const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('startLocalBridgeServer enforces Bearer auth on 127.0.0.1 and bridges compose/generate/presets', async () => {
  const { startLocalBridgeServer } = await import('../host/bridge.js');
  const { StudioStore } = await import('../host/store.js');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nai-bridge-test-'));
  let bridge = null;
  try {
    const store = new StudioStore(tmpDir);
    await store.ensureLoaded();

    const mockService = {
      async getPublicState() {
        const st = await store.ensureLoaded();
        return {
          ok: true,
          activePresetId: st.activePresetId,
          activeEndpointId: st.activeEndpointId,
          presets: st.presets,
          endpoints: st.endpoints.map((e) => ({ ...e, tokenStatus: { configured: true } })),
        };
      },
      async saveDraft(input) {
        const draft = await store.saveDraft(input);
        return { ok: true, draft, images: [] };
      },
      async generateImage(input) {
        const draft = store.state.drafts[input.draftId];
        const image = {
          id: 'img-bridge-1',
          draftId: input.draftId,
          filePath: path.join(tmpDir, 'out.png'),
          mediaType: 'image/png',
          seed: 424242,
          endpointName: 'Mock Relay',
          presetName: '清透日系二次元',
        };
        fs.writeFileSync(image.filePath, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
        await store.recordImage(image, input.draftId);
        return { ok: true, draft, image, images: [image] };
      },
      async upsertPreset(raw) {
        return { ok: true, preset: raw };
      },
      async deletePreset(id) {
        return { ok: true, deleted: id };
      },
      async updateSettings(patch) {
        if (patch.activePresetId) store.state.activePresetId = patch.activePresetId;
        await store.persist();
        return store.state;
      },
      async selectEndpoint(id) {
        store.state.activeEndpointId = id;
        return { ok: true, activeEndpointId: id };
      },
    };

    bridge = await startLocalBridgeServer({ service: mockService, dataDir: tmpDir, defaultCwd: tmpDir });
    const bridgeInfo = JSON.parse(fs.readFileSync(path.join(tmpDir, 'bridge.json'), 'utf8'));
    assert.equal(bridgeInfo.port, bridge.port);
    assert.equal(bridgeInfo.token.length, 64);

    // 1. Rejects missing or invalid token
    const unauth = await fetch(`http://127.0.0.1:${bridge.port}/bridge/ping`);
    assert.equal(unauth.status, 401);
    const badAuth = await fetch(`http://127.0.0.1:${bridge.port}/bridge/ping`, {
      headers: { Authorization: 'Bearer wrong-token' },
    });
    assert.equal(badAuth.status, 401);

    const headers = { Authorization: `Bearer ${bridge.token}`, 'Content-Type': 'application/json' };

    // 2. Ping & State
    const ping = await (await fetch(`http://127.0.0.1:${bridge.port}/bridge/ping`, { headers })).json();
    assert.equal(ping.ok, true);

    // 3. Compose creates antigravity-sourced draft and auto-enables useCoords when center is passed
    const composed = await (await fetch(`http://127.0.0.1:${bridge.port}/bridge/compose`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: 'AGY Scene 1',
        prompt: '2girls, cafe',
        characters: [{ prompt: 'girl, blonde', center: { x: 0.25, y: 0.5 } }],
      }),
    })).json();
    assert.equal(composed.ok, true);
    assert.equal(composed.generated, false);
    assert.equal(composed.draft.source, 'antigravity');
    assert.equal(composed.draft.params.useCoords, true);

    // 4. Generate produces image linked to draft
    const generated = await (await fetch(`http://127.0.0.1:${bridge.port}/bridge/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ draft_id: composed.draftId }),
    })).json();
    assert.equal(generated.ok, true);
    assert.equal(generated.image.seed, 424242);

    // 5. Presets list
    const presets = await (await fetch(`http://127.0.0.1:${bridge.port}/bridge/presets`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'list' }),
    })).json();
    assert.equal(presets.ok, true);
    assert.ok(Array.isArray(presets.presets));
  } finally {
    if (bridge) await bridge.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
