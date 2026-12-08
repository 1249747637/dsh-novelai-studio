const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
const start = source.indexOf('    async function runGenerationQueue(');
const end = source.indexOf('    async function clipboardPng(', start);
const run = vm.runInNewContext(source.slice(start, end) + '\nrunGenerationQueue', { DOMException });
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
const tick = () => new Promise(setImmediate);

test('starts two tasks immediately, bounds concurrency, and dispatches a replacement as one finishes', async () => {
  const gates = Array.from({ length: 5 }, deferred);
  const started = [], done = [];
  let active = 0, peak = 0;
  const queue = run([0, 1, 2, 3, 4], 2, new AbortController().signal, async (task) => {
    started.push(task); active++; peak = Math.max(peak, active);
    await gates[task].promise; active--; done.push(task);
  });
  assert.deepEqual(started, [0, 1]);
  gates[1].resolve(); await tick(); assert.deepEqual(started, [0, 1, 2]);
  gates[0].resolve(); await tick(); assert.deepEqual(started, [0, 1, 2, 3]);
  gates[2].resolve(); gates[3].resolve(); await tick();
  gates[4].resolve(); await queue;
  assert.equal(peak, 2); assert.equal(done.length, 5);
});

test('first error stops queued work but waits for successful in-flight results', async () => {
  const gate = deferred(); const failure = new Error('upstream error');
  const started = [], completed = [];
  let settled = false;
  const result = run([0, 1, 2, 3], 2, new AbortController().signal, async (task) => {
    started.push(task);
    if (task === 0) throw failure;
    await gate.promise; completed.push(task);
  }).then(() => null, (err) => err).finally(() => { settled = true; });
  await tick(); assert.deepEqual(started, [0, 1]); assert.equal(settled, false);
  gate.resolve(); assert.equal(await result, failure);
  assert.deepEqual(completed, [1]); assert.deepEqual(started, [0, 1]);
});

test('cancellation stops dispatch and waits for every active task before returning', async () => {
  const controller = new AbortController(); const gate = deferred(); const started = [];
  const result = run([0, 1, 2, 3], 2, controller.signal, async (task) => {
    started.push(task); await gate.promise;
  }).then(() => null, (err) => err);
  controller.abort(); gate.resolve();
  assert.equal((await result).name, 'AbortError'); assert.deepEqual(started, [0, 1]);
});

test('concurrency 1 is sequential and single-image batches still run once', async () => {
  for (const tasks of [[0, 1, 2], [0]]) {
    let active = 0, peak = 0; const done = [];
    await run(tasks, 1, new AbortController().signal, async (task) => {
      active++; peak = Math.max(peak, active); await tick(); active--; done.push(task);
    });
    assert.equal(peak, 1); assert.deepEqual(done, tasks);
  }
});

test('worker count is bounded by task count, and an already cancelled batch does not run', async () => {
  const done = [];
  await run([0, 1], 10, new AbortController().signal, async (task) => { done.push(task); });
  assert.deepEqual(done, [0, 1]);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(run([0], 2, controller.signal, async () => { assert.fail('should not start'); }), { name: 'AbortError' });
});
