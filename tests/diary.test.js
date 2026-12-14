import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDiaryText, cardSummary, ensureTodayDiary, factsForDate } from '../web/src/diary.js';
import { defaultState } from '../web/src/state.js';
import { localDateKey } from '../shared/rewards.js';

const now = new Date(2026, 11, 8, 10, 0, 0).getTime();
const date = localDateKey(now);

const history = [
  { id: '1', type: 'commit', at: now - 1000, xp: 6, item: null },
  { id: '2', type: 'commit', at: now - 2000, xp: 6, item: null },
  { id: '3', type: 'pr_merged', at: now - 3000, xp: 40, item: null },
  { id: '4', type: 'deploy_success', at: now - 4000, xp: 35, item: 'goggles', repository: 'secret/private' },
  { id: '5', type: 'commit', at: now - 86_400_000 * 3, xp: 6, item: null },
];

test('factsForDate counts only that local day', () => {
  const facts = factsForDate(history, date);
  assert.equal(facts.counts.commit, 2);
  assert.equal(facts.counts.pr_merged, 1);
  assert.equal(facts.xp, 87);
  assert.deepEqual(facts.items, ['goggles']);
  assert.equal(facts.totalEvents, 4);
});

test('diary text is playful but facts-only', () => {
  const facts = factsForDate(history, date);
  const text = buildDiaryText({ facts, day: 12, stage: 'baby', mood: 'happy', items: facts.items });
  assert.match(text, /^Day 12/);
  assert.match(text, /2 commits/);
  assert.match(text, /pull request/);
  assert.match(text, /deployment/);
  assert.match(text, /Dev Goggles/);
  assert.doesNotMatch(text, /secret\/private/);
  assert.doesNotMatch(text, /commit message/i);
});

test('a quiet day is cozy, never guilt-inducing', () => {
  const text = buildDiaryText({
    facts: { date, counts: {}, items: [], xp: 0, totalEvents: 0 },
    day: 3,
    stage: 'egg',
    mood: 'sleepy',
    items: [],
  });
  assert.doesNotMatch(text, /lazy|fail|disappoint|missed|streak/i);
  assert.match(text, /quiet|slow|No code/i);
});

test('ensureTodayDiary keeps exactly one live entry per day', () => {
  let state = { ...defaultState(now), history: history.slice(0, 2) };
  state = ensureTodayDiary(state, now);
  assert.equal(state.diary.length, 1);
  const firstText = state.diary[0].text;

  state = { ...state, history: history.slice(0, 4) };
  state = ensureTodayDiary(state, now);
  assert.equal(state.diary.length, 1);
  assert.notEqual(state.diary[0].text, firstText);
  assert.match(state.diary[0].text, /2 commits/);

  // Past entries survive.
  state = { ...state, diary: [...state.diary, { date: '2026-01-01', day: 1, text: 'old' }] };
  state = ensureTodayDiary(state, now);
  assert.equal(state.diary.length, 2);
});

test('card summary carries counts but no identifying payload', () => {
  const state = { ...defaultState(now), history, xp: 120 };
  const summary = cardSummary(state, now);
  assert.equal(summary.counts.commit, 2);
  assert.ok(!('repository' in summary));
  assert.ok(!('message' in summary));
  assert.equal(summary.day, 1);
});
