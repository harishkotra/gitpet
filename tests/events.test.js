import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEvent, normalizeEvent, validateEvent } from '../shared/events.js';

test('valid event passes', () => {
  const event = makeEvent({ type: 'push', source: 'agent', repository: 'me/app' });
  assert.equal(validateEvent(event).ok, true);
  assert.equal(event.source, 'agent');
  assert.equal(event.repository, 'me/app');
  assert.ok(event.id);
});

test('invalid events are rejected with reasons', () => {
  const bad = validateEvent({ id: '', type: 'explode', timestamp: 'not-a-date', message: 'x'.repeat(600) });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => /id/.test(e)));
  assert.ok(bad.errors.some((e) => /type/.test(e)));
  assert.ok(bad.errors.some((e) => /timestamp/.test(e)));
  assert.ok(bad.errors.some((e) => /message/.test(e)));
});

test('metadata must be a plain object', () => {
  assert.equal(validateEvent(makeEvent({ type: 'commit', metadata: [] })).ok, false);
  assert.equal(validateEvent(makeEvent({ type: 'commit', metadata: { sha: 'abc' } })).ok, true);
});

test('normalizeEvent applies defaults', () => {
  const event = normalizeEvent({ id: 'x1', type: 'star' }, { now: 1234 });
  assert.equal(event.source, 'local');
  assert.equal(event.timestamp, new Date(1234).toISOString());
  assert.deepEqual(event.metadata, {});
});

test('ids are unique by default', () => {
  const ids = new Set(Array.from({ length: 20 }, () => makeEvent({ type: 'commit' }).id));
  assert.equal(ids.size, 20);
});
