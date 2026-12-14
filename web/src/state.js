// Pet state: XP, evolution, inventory, moods, persistence shape.
import {
  EVENT_META,
  ITEMS,
  MAX_HISTORY,
  MOODS,
  STAGES,
  stageForXp,
  nextStage,
} from '../../shared/constants.js';
import { createRewardState, evaluateEvent, localDateKey } from '../../shared/rewards.js';

export const SAVE_KEY = 'gitpet.save.v1';

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const startOfDay = (ts) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function dayNumber(state, now = Date.now()) {
  const days = Math.floor((startOfDay(now) - startOfDay(state.createdAt)) / 86_400_000);
  return Math.max(1, days + 1);
}

export function defaultState(now = Date.now()) {
  return {
    version: 1,
    createdAt: now,
    lastSeenAt: now,
    xp: 0,
    mood: 'neutral',
    energy: 80,
    fullness: 60,
    inventory: [],
    equipped: null,
    history: [],
    diary: [],
    reward: createRewardState(now),
    settings: {
      muted: false,
      gatewayUrl: 'http://127.0.0.1:8787',
      autoGateway: true,
      lamp: 'auto',
      githubUser: '',
      githubRepos: [],
    },
    gateway: { lastSeq: 0, instanceId: null },
    stats: { eventsApplied: 0, totalXp: 0 },
  };
}

function normalizeInventory(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of list) {
    const id = typeof entry === 'string' ? entry : entry?.id;
    if (!id || seen.has(id) || !ITEMS[id]) continue;
    seen.add(id);
    out.push({
      id,
      obtainedAt: entry?.obtainedAt ?? Date.now(),
      source: entry?.source ?? 'unknown',
    });
  }
  return out;
}

export function hydrateState(raw, now = Date.now()) {
  const base = defaultState(now);
  if (!raw || typeof raw !== 'object') return base;
  const state = {
    ...base,
    ...raw,
    version: 1,
    settings: { ...base.settings, ...(raw.settings ?? {}) },
    gateway: { ...base.gateway, ...(raw.gateway ?? {}) },
    stats: { ...base.stats, ...(raw.stats ?? {}) },
    reward: raw.reward && typeof raw.reward === 'object' ? raw.reward : base.reward,
    inventory: normalizeInventory(raw.inventory),
    history: Array.isArray(raw.history) ? raw.history.slice(0, MAX_HISTORY) : [],
    diary: Array.isArray(raw.diary) ? raw.diary.filter((d) => d?.date && d?.text) : [],
    xp: Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    energy: Number.isFinite(raw.energy) ? clamp(raw.energy, 0, 100) : base.energy,
    fullness: Number.isFinite(raw.fullness) ? clamp(raw.fullness, 0, 100) : base.fullness,
    mood: MOODS.includes(raw.mood) ? raw.mood : base.mood,
    equipped: raw.equipped && ITEMS[raw.equipped] ? raw.equipped : null,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    lastSeenAt: Number.isFinite(raw.lastSeenAt) ? raw.lastSeenAt : now,
  };
  if (!state.reward.processedIds) state.reward = { ...createRewardState(now), ...state.reward };
  if (!state.reward.daily) state.reward.daily = { date: localDateKey(now), counts: {} };
  if (!state.reward.lastRewardAt) state.reward.lastRewardAt = {};
  if (!state.reward.processedIds) state.reward.processedIds = {};
  return state;
}

export function hasItem(state, id) {
  return state.inventory.some((item) => item.id === id);
}

export function grantItem(state, id, source = 'event', now = Date.now()) {
  if (!ITEMS[id] || hasItem(state, id)) return { inventory: state.inventory, equipped: state.equipped, added: false };
  const inventory = [
    ...state.inventory,
    { id, obtainedAt: now, source },
  ];
  // Auto-equip the first wearable so rewards are visible immediately.
  let equipped = state.equipped;
  if (!equipped && ITEMS[id].kind === 'accessory') equipped = id;
  return { inventory, equipped, added: true };
}

export function equipItem(state, id) {
  if (id === null) return { ...state, equipped: null };
  if (!ITEMS[id] || ITEMS[id].kind !== 'accessory' || !hasItem(state, id)) return state;
  return { ...state, equipped: id };
}

/**
 * Apply one event. Duplicate ids are no-ops (aside from bookkeeping).
 * Cooldown / daily-cap suppression still plays a reaction but grants no XP.
 */
export function applyEvent(state, event, now = Date.now(), rewardOverrides = {}) {
  const result = evaluateEvent(event, state.reward, now, rewardOverrides);
  if (result.duplicate) {
    return { state, outcome: { ...result, stageChanged: false, itemAwarded: null, stage: stageForXp(state.xp) } };
  }

  const meta = EVENT_META[event.type];
  const beforeStage = stageForXp(state.xp);
  const xp = state.xp + result.xp;
  let inventory = state.inventory;
  let equipped = state.equipped;
  let itemAwarded = null;

  if (result.granted && result.item) {
    const granted = grantItem(state, result.item, event.type, now);
    inventory = granted.inventory;
    equipped = granted.equipped;
    if (granted.added) itemAwarded = result.item;
  }

  // Evolution itself is a reward milestone; the scarf appears once.
  if (beforeStage !== 'evolved' && stageForXp(xp) === 'evolved') {
    const granted = grantItem({ ...state, inventory, equipped }, 'scarf', 'evolution', now);
    inventory = granted.inventory;
    equipped = granted.equipped;
    if (granted.added) itemAwarded = itemAwarded ?? 'scarf';
  }

  const historyEntry = {
    id: event.id,
    type: event.type,
    at: now,
    eventAt: event.timestamp ?? null,
    xp: result.xp,
    reaction: meta.reaction,
    item: itemAwarded,
    suppressed: result.suppressed,
    repository: event.repository ?? null,
    message: event.message ? String(event.message).slice(0, 80) : null,
  };

  const fullnessGain = event.type === 'commit' ? 7 : event.type === 'push' ? 2 : 0;

  const nextState = {
    ...state,
    xp,
    mood: result.mood,
    energy: clamp(state.energy - 0.6, 10, 100),
    fullness: clamp(state.fullness + fullnessGain, 0, 100),
    inventory,
    equipped,
    history: [historyEntry, ...state.history].slice(0, MAX_HISTORY),
    reward: result.reward,
    lastSeenAt: now,
    stats: {
      ...state.stats,
      eventsApplied: state.stats.eventsApplied + 1,
      totalXp: state.stats.totalXp + result.xp,
    },
  };

  return {
    state: nextState,
    outcome: {
      ...result,
      itemAwarded,
      stageChanged: beforeStage !== stageForXp(xp),
      stage: stageForXp(xp),
    },
  };
}

/** Gentle needs drift. The pet never dies and never punishes time away. */
export function tickNeeds(state, now = Date.now()) {
  const awayMs = Math.max(0, now - state.lastSeenAt);
  const minutes = Math.min(awayMs / 60_000, 60 * 24 * 30);
  if (minutes < 0.5) return { state, awayMs };
  const energy = clamp(state.energy - minutes * 0.12, 10, 100);
  const fullness = clamp(state.fullness - minutes * 0.1, 0, 100);
  let mood = state.mood;
  if (energy < 25) mood = 'sleepy';
  else if (mood === 'sleepy' && energy >= 40) mood = 'neutral';
  return {
    state: { ...state, energy, fullness, mood, lastSeenAt: now },
    awayMs,
  };
}

export function rest(state, now = Date.now()) {
  return {
    ...state,
    energy: clamp(state.energy + 22, 0, 100),
    mood: state.mood === 'sleepy' ? 'neutral' : state.mood,
    lastSeenAt: now,
  };
}

export function xpProgress(state) {
  const stage = stageForXp(state.xp);
  const stageMeta = STAGES.find((s) => s.id === stage);
  const next = nextStage(state.xp);
  const base = stageMeta?.minXp ?? 0;
  const span = next ? next.minXp - base : 1;
  const into = Math.max(0, state.xp - base);
  return {
    stage,
    stageMeta,
    next,
    into,
    span,
    pct: next ? clamp(into / span, 0, 1) : 1,
  };
}

export function stageLabel(state) {
  const stage = stageForXp(state.xp);
  return STAGES.find((s) => s.id === stage)?.label ?? stage;
}

export function recordDiary(state, entry) {
  const rest = state.diary.filter((d) => d.date !== entry.date);
  return { ...state, diary: [entry, ...rest].sort((a, b) => (a.date < b.date ? 1 : -1)) };
}

export function serialize(state) {
  return JSON.stringify(state);
}
