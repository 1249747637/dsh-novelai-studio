const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
const start = source.indexOf('    function retainWorkbench(');
const end = source.indexOf('    // --- Studio Workbench Page', start);
const { retainWorkbench: retain, rebindWorkbench: rebind } = vm.runInNewContext(source.slice(start, end) + '\n({ retainWorkbench, rebindWorkbench })');

test('opening A, B, then A preserves the original A entry when only navigation revision changes', () => {
  const entries = new Map();
  const a = { id: 'draft-a', prompt: 'sunrise', _syncRev: 1 };
  const b = { id: 'draft-b', prompt: 'moonlight', _syncRev: 2 };
  assert.equal(retain(entries, a), 'draft-a');
  const original = entries.get('draft-a');
  retain(entries, b);
  retain(entries, { ...a, _syncRev: 3, updatedAt: 999 });
  assert.equal(entries.size, 2);
  assert.equal(entries.get('draft-a'), original);
  assert.equal(entries.get('draft-b').draft, b);
});

test('explicit editing inputs are retained without replacing another card entry', () => {
  const entries = new Map();
  retain(entries, { id: 'draft-a', prompt: 'sunrise' });
  retain(entries, { id: 'draft-b', prompt: 'moonlight' });
  const b = entries.get('draft-b');
  retain(entries, { id: 'draft-a', prompt: 'sunset', presetId: 'new-preset' });
  assert.equal(entries.get('draft-a').draft.prompt, 'sunset');
  assert.equal(entries.get('draft-b'), b);
});

test('new draft keeps its mount key after saving, and a saved-ID navigation reuses that workbench', () => {
  const entries = new Map();
  retain(entries, { id: 'blank-123', prompt: 'scene' });
  retain(entries, { id: 'draft-saved', prompt: 'scene', _workbenchKey: 'blank-123' });
  assert.equal(entries.size, 1);
  assert.equal(retain(entries, { id: 'draft-saved', prompt: 'scene', _syncRev: 4 }), 'blank-123');
  assert.equal(entries.size, 1);
});

test('a hidden temporary card is rebound on save and stale navigation cannot revert its server ID', () => {
  const entries = new Map();
  const a = { id: 'blank-a', prompt: 'scene', _syncRev: 1 };
  retain(entries, a);
  retain(entries, { id: 'draft-b', prompt: 'other scene' });
  rebind(entries, 'blank-a', { id: 'draft-saved-a', prompt: 'scene', updatedAt: 123 });
  assert.equal(entries.get('blank-a').draft.id, 'draft-saved-a');
  retain(entries, { ...a, _syncRev: 3 });
  assert.equal(entries.get('blank-a').draft.id, 'draft-saved-a');
  assert.equal(retain(entries, { id: 'draft-saved-a', prompt: 'scene' }), 'blank-a');
  assert.equal(entries.size, 2);
});

const tick = () => new Promise(setImmediate);
test('all cards share the upstream concurrency cap and queued acquisition is cancellable', async () => {
  const { createGenerationGate } = await import('../host/generation-gate.js');
  const gate = createGenerationGate(() => 2);
  const releaseA = await gate.acquire();
  const releaseB = await gate.acquire();
  let cStarted = false;
  const c = gate.acquire().then((release) => { cStarted = true; return release; });
  const controller = new AbortController();
  const d = gate.acquire(controller.signal).then(() => null, (err) => err);
  await tick(); assert.equal(cStarted, false);
  controller.abort(); assert.equal((await d).name, 'AbortError');
  releaseA(); const releaseC = await c; assert.equal(cStarted, true);
  releaseA(); // release must be idempotent
  releaseB(); releaseC();
});

test('raising the saved concurrency limit admits pending cards immediately', async () => {
  const { createGenerationGate } = await import('../host/generation-gate.js');
  let limit = 1;
  const gate = createGenerationGate(() => limit);
  const releaseA = await gate.acquire();
  let admitted = false;
  const b = gate.acquire().then((release) => { admitted = true; return release; });
  await tick(); assert.equal(admitted, false);
  limit = 5; gate.drain();
  const releaseB = await b; assert.equal(admitted, true);
  releaseA(); releaseB();
});

test('lowering the limit lets existing requests finish before admitting more', async () => {
  const { createGenerationGate } = await import('../host/generation-gate.js');
  let limit = 2;
  const gate = createGenerationGate(() => limit);
  const releaseA = await gate.acquire(); const releaseB = await gate.acquire();
  limit = 1;
  let admitted = false;
  const c = gate.acquire().then((release) => { admitted = true; return release; });
  releaseA(); await tick(); assert.equal(admitted, false);
  releaseB(); const releaseC = await c; assert.equal(admitted, true); releaseC();
});
