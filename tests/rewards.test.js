import test from 'node:test';
import assert from 'node:assert/strict';
import { createRewardState, evaluateEvent, localDateKey } from '../shared/rewards.js';

const ev = (id, type = 'commit') => ({ id, type, source: 'demo' });

test('first event grants XP, repeated id is a duplicate', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  let reward = createRewardState(now);
  const first = evaluateEvent(ev('a'), reward, now);
  assert.equal(first.duplicate, false);
  assert.equal(first.granted, true);
  assert.equal(first.xp, 6);
  reward = first.reward;

  const second = evaluateEvent(ev('a'), reward, now + 1000);
  assert.equal(second.duplicate, true);
  assert.equal(second.granted, false);
  assert.equal(second.xp, 0);
});

test('per-type cooldown suppresses spam but still reacts', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  let reward = createRewardState(now);
  const first = evaluateEvent(ev('a'), reward, now);
  reward = first.reward;
  const spam = evaluateEvent(ev('b'), reward, now + 1000);
  assert.equal(spam.duplicate, false);
  assert.equal(spam.granted, false);
  assert.equal(spam.suppressed, 'cooldown');
  assert.equal(spam.meta.reaction, 'eat');

  const later = evaluateEvent(ev('c'), reward, now + 21_000);
  assert.equal(later.granted, true);
});

test('daily cap stops rewards and resets on the next local day', () => {
  const now = new Date(2026, 11, 8, 10, 0, 0).getTime();
  const tomorrow = new Date(2026, 11, 9, 10, 0, 0).getTime();
  let reward = createRewardState(now);
  const config = { commit: { cooldownMs: 0, dailyCap: 1 } };
  reward = evaluateEvent(ev('a'), reward, now, config).reward;
  const capped = evaluateEvent(ev('b'), reward, now + 1000, config);
  assert.equal(capped.granted, false);
  assert.equal(capped.suppressed, 'daily-cap');

  const nextDay = evaluateEvent(ev('c'), capped.reward, tomorrow, config);
  assert.equal(nextDay.granted, true);
  assert.equal(nextDay.reward.daily.date, localDateKey(tomorrow));
});

test('evaluation does not mutate the previous reward state', () => {
  const now = Date.now();
  const reward = createRewardState(now);
  const result = evaluateEvent(ev('x'), reward, now);
  assert.deepEqual(reward.processedIds, {});
  assert.deepEqual(result.reward.processedIds, { x: now });
});

test('unknown event types throw', () => {
  assert.throws(() => evaluateEvent({ id: 'x', type: 'nope' }, createRewardState(), Date.now()), /Unknown event type/);
});

test('missing id throws', () => {
  assert.throws(() => evaluateEvent({ type: 'commit' }, createRewardState(), Date.now()), /missing an id/);
});
