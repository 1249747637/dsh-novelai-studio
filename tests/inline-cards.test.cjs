const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the real pure parser and Conversation fold. No React/DOM simulation.
const source = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');
const start = source.indexOf('    function buildFallbackDraftFromArgs(');
const end = source.indexOf('    // Compact 1-line tool row', start);
assert.ok(start >= 0 && end > start);
const { parseInlineDraftId, collectInlineDraftIds, selectTailItems, definition } = vm.runInNewContext(
  source.slice(start, end) + '\n({ parseInlineDraftId, collectInlineDraftIds, selectTailItems, definition: novelAiTurnDefinition })',
  {}, { timeout: 1000 }
);
const plain = (value) => JSON.parse(JSON.stringify(value));
const fence = (id, delimiter = '```') => `${delimiter}novelai\n${JSON.stringify({ draftId: id })}\n${delimiter}`;
const text = (value) => ({ type: 'text', text: value });
const event = (type, data, surfaceOp) => ({ type, data: { turn: 1, ...data }, ...(surfaceOp ? { surfaceOp } : {}) });
function fold(events) {
  let state;
  for (const ev of events) {
    const match = definition.match(ev);
    if (!match) continue;
    const entry = { ...match, event: ev };
    state = match.role === 'start' ? definition.start({}, entry) : definition.update({ state }, entry);
  }
  return state;
}
function draftEvents() {
  return [
    event('turn/start'), event('step/start', { step: 1 }),
    event('tool/call', { callId: 'call-a', name: 'novelai_compose', arguments: '{"prompt":"sunrise","title":"A"}' }),
    event('tool/result', { message: { source: { callId: 'call-a' }, content: [text('Created (draftId: draft-a)')] } }, 'append'),
    event('tool/call', { callId: 'call-b', name: 'novelai_compose', arguments: '{"prompt":"moonlight","title":"B"}' }),
    event('tool/result', { message: { source: { callId: 'call-b' }, content: [text('Created (draftId: draft-b)')] } }, 'append'),
    event('step/start', { step: 2 }),
  ];
}
const reply = (content) => event('assistant/message', { step: 2, message: { content } }, 'append');

test('valid references accept real draft IDs and reject malformed or unsafe values', () => {
  assert.equal(parseInlineDraftId('{"draftId":"draft_abc-123"}'), 'draft_abc-123');
  for (const value of ['not JSON', 'null', '[]', '{}', '{"draftId":1}', '{"draftId":""}', '{"draftId":"../secret"}', '{"draftId":"a b"}']) {
    assert.equal(parseInlineDraftId(value), '', value);
  }
});

test('two cards can be referenced between separate paragraphs, including CRLF', () => {
  const body = `First explanation.\n\n${fence('draft-a')}\n\nSecond explanation.\n\n${fence('draft-b')}\n\nLast paragraph.`;
  assert.deepEqual(plain(collectInlineDraftIds(body)), ['draft-a', 'draft-b']);
  assert.deepEqual(plain(collectInlineDraftIds(body.replace(/\n/g, '\r\n'))), ['draft-a', 'draft-b']);
});

test('reference scanning follows fence boundaries and does not consume literal examples', () => {
  assert.deepEqual(plain(collectInlineDraftIds(`\`\`\`\`markdown\n${fence('draft-example')}\n\`\`\`\``)), []);
  assert.deepEqual(plain(collectInlineDraftIds('    ' + fence('draft-indented').replace(/\n/g, '\n    '))), []);
  assert.deepEqual(plain(collectInlineDraftIds(fence('draft-a', '~~~'))), ['draft-a']);
  assert.deepEqual(plain(collectInlineDraftIds(fence('draft-a').replace('novelai', 'NOVELAI'))), ['draft-a']);
  assert.deepEqual(plain(collectInlineDraftIds(fence('draft-a').replace('novelai', 'novelai example'))), []);
  assert.deepEqual(plain(collectInlineDraftIds('```json\n{"draftId":"draft-a"}\n```')), []);
  assert.deepEqual(plain(collectInlineDraftIds('```novelai\n{bad JSON}\n```')), []);
});

test('EOF closes a valid reference and repeated references have one deduplication ID', () => {
  assert.deepEqual(plain(collectInlineDraftIds('```novelai\n{"draftId":"draft-a"}')), ['draft-a']);
  assert.deepEqual(plain(collectInlineDraftIds(`${fence('draft-a')}\n\n${fence('draft-a')}`)), ['draft-a']);
});

test('replay hides only referenced, loaded cards and keeps unreferenced or unavailable cards', () => {
  const events = [...draftEvents(), reply([text(fence('draft-a'))])];
  const state = fold(events);
  assert.deepEqual(plain(state.inlineDraftIds), ['draft-a']);
  const location = definition.buildLocationData({ state }, 'turn');
  assert.deepEqual(plain(selectTailItems(location.value, {})).map((item) => item.draftId), ['draft-a', 'draft-b']);
  assert.deepEqual(plain(selectTailItems(location.value, { 'draft-a': {} })).map((item) => item.draftId), ['draft-b']);
  assert.deepEqual(plain(fold(events).inlineDraftIds), ['draft-a']);
});

test('old replies without references keep all cards, including their fallback prompts', () => {
  const state = fold([...draftEvents(), reply([text('Here are both drafts.')])]);
  assert.deepEqual(plain(selectTailItems(state, { 'draft-a': {}, 'draft-b': {} })).map((item) => item.draftId), ['draft-a', 'draft-b']);
  assert.equal(state.items[0].fallbackDraft.prompt, 'sunrise');
});

test('all references in the final reply are published without repeating cards at the tail', () => {
  const state = fold([...draftEvents(), reply([text(`${fence('draft-a')}\n\n${fence('draft-b')}`)])]);
  assert.deepEqual(plain(selectTailItems(state, { 'draft-a': {}, 'draft-b': {} })), []);
});

test('a reference-only change invalidates cached location data', () => {
  const before = fold(draftEvents());
  const previous = definition.buildLocationData({ state: before }, 'turn');
  const ev = reply([text(fence('draft-a'))]);
  const state = definition.update({ state: before }, { event: ev });
  const next = definition.buildLocationData({ state }, 'turn', previous);
  assert.notEqual(next, previous);
  assert.equal(next.value.items, previous.value.items);
  assert.deepEqual(plain(next.value.inlineDraftIds), ['draft-a']);
  assert.equal(definition.buildLocationData({ state }, 'turn', next), next);
});

test('intermediate references do not remove fallback cards when only the final answer is visible', () => {
  const events = [...draftEvents(), reply([text(fence('draft-a'))]), event('step/start', { step: 3 })];
  assert.deepEqual(plain(fold(events).inlineDraftIds), []);
  events.push(reply([text('Final reply without that reference.')]));
  assert.deepEqual(plain(fold(events).inlineDraftIds), []);
  const toolReply = reply([text(fence('draft-a')), { type: 'tool-call', id: 'next', name: 'read', arguments: '{}' }]);
  assert.deepEqual(plain(fold([...draftEvents(), toolReply]).inlineDraftIds), []);
});

test('reasoning and hidden events never suppress cards; text blocks are independent Markdown documents', () => {
  const state = fold([...draftEvents(), reply([{ type: 'reasoning', text: fence('draft-a') }, text('No card here.')])]);
  assert.deepEqual(plain(state.inlineDraftIds), []);
  const ignored = event('assistant/message', { message: { content: [text(fence('draft-a'))] } }, 'replace');
  assert.equal(definition.match(ignored), null);
  const split = reply([text('```novelai\n'), text('{"draftId":"draft-a"}\n```')]);
  assert.deepEqual(plain(fold([...draftEvents(), split]).inlineDraftIds), []);
});

test('generating again from the same draft updates one card instead of duplicating it', () => {
  const events = draftEvents();
  events.push(event('tool/call', { callId: 'gen', name: 'novelai_generate', arguments: '{"draft_id":"draft-a"}' }));
  events.push(event('tool/result', { message: { source: { callId: 'gen' }, content: [text('Generated (draftId: draft-a)')] } }, 'append'));
  const state = fold(events);
  assert.equal(state.items.length, 2);
  assert.equal(state.items[0].toolName, 'novelai_generate');
  assert.equal(state.items[0].fallbackDraft.prompt, 'sunrise');
});
