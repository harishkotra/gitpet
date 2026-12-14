import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEvent,
  defaultState,
  equipItem,
  hydrateState,
  tickNeeds,
  xpProgress,
} from '../web/src/state.js';
import { makeEvent } from '../shared/events.js';

const now = new Date(2026, 11, 8, 12, 0, 0).getTime();
const noCooldown = { commit: { cooldownMs: 0 }, push: { cooldownMs: 0 } };

test('events add XP, hatch the egg and record history', () => {
  let state = defaultState(now);
  for (let i = 0; i < 7; i += 1) {
    state = applyEvent(state, makeEvent({ id: `c${i}`, type: 'commit' }), now + i, noCooldown).state;
  }
  assert.equal(state.xp, 42);
  assert.equal(xpProgress(state).stage, 'baby');
  assert.equal(state.history.length, 7);
  assert.equal(state.stats.eventsApplied, 7);
});

test('the same event twice never awards twice', () => {
  let state = defaultState(now);
  const event = makeEvent({ id: 'same', type: 'push' });
  const first = applyEvent(state, event, now);
  state = first.state;
  const second = applyEvent(state, event, now + 5000);
  assert.equal(second.outcome.duplicate, true);
  assert.equal(second.state.xp, first.state.xp);
  assert.equal(second.state.history.length, 1);
});

test('deployment unlocks and equips an accessory', () => {
  const { state, outcome } = applyEvent(defaultState(now), makeEvent({ id: 'dep', type: 'deploy_success' }), now);
  assert.equal(outcome.itemAwarded, 'goggles');
  assert.ok(state.inventory.some((item) => item.id === 'goggles'));
  assert.equal(state.equipped, 'goggles');
});

test('evolution grants the scarf at the threshold', () => {
  const state = { ...defaultState(now), xp: 219 };
  const { state: next, outcome } = applyEvent(
    state,
    makeEvent({ id: 'evo', type: 'commit' }),
    now,
    { commit: { cooldownMs: 0 } },
  );
  assert.equal(outcome.stageChanged, true);
  assert.equal(outcome.stage, 'evolved');
  assert.ok(next.inventory.some((item) => item.id === 'scarf'));
});

test('hydrateState survives a JSON round trip and filters junk', () => {
  let state = applyEvent(defaultState(now), makeEvent({ id: 'x', type: 'release' }), now).state;
  state = { ...state, inventory: [...state.inventory, { id: 'not-real' }], mood: 'nonsense' };
  const hydrated = hydrateState(JSON.parse(JSON.stringify(state)), now + 1000);
  assert.equal(hydrated.xp, state.xp);
  assert.equal(hydrated.mood, 'neutral');
  assert.ok(!hydrated.inventory.some((item) => item.id === 'not-real'));
  assert.equal(hydrated.version, 1);
});

test('time away lowers energy gently but never hurts the pet', () => {
  const away = now - 5 * 86_400_000;
  const state = { ...defaultState(away), lastSeenAt: away };
  const { state: next, awayMs } = tickNeeds(state, now);
  assert.equal(awayMs, 5 * 86_400_000);
  assert.ok(next.energy >= 10);
  assert.equal(next.mood, 'sleepy');
  assert.ok(!('health' in next));
  assert.ok(!('dead' in next));
});

test('only owned accessories can be equipped', () => {
  const state = { ...defaultState(now), inventory: [{ id: 'goggles', obtainedAt: now, source: 'test' }] };
  assert.equal(equipItem(state, 'goggles').equipped, 'goggles');
  assert.equal(equipItem(state, 'crown'), state);
  assert.equal(equipItem(equipItem(state, 'goggles'), null).equipped, null);
});
