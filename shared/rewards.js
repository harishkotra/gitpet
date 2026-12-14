// Reward, cooldown and dedupe rules. Pure functions, shared by game + gateway.
import { EVENT_META, MAX_PROCESSED_IDS } from './constants.js';

export function localDateKey(ts = Date.now()) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '1970-01-01';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createRewardState(now = Date.now()) {
  return {
    processedIds: {},
    lastRewardAt: {},
    daily: { date: localDateKey(now), counts: {} },
  };
}

export function rewardConfig(overrides = {}) {
  const config = {};
  for (const [type, meta] of Object.entries(EVENT_META)) {
    config[type] = {
      xp: meta.xp,
      cooldownMs: meta.cooldownMs,
      dailyCap: meta.dailyCap,
      ...(overrides[type] ?? {}),
    };
  }
  return config;
}

function pruneIds(ids, max) {
  const keys = Object.keys(ids);
  if (keys.length <= max) return ids;
  const next = { ...ids };
  // Object key order is insertion order for string keys: drop the oldest.
  for (const key of keys.slice(0, keys.length - max)) delete next[key];
  return next;
}

/**
 * Evaluate one event against the reward state.
 * Always reports a reaction for a first-seen event; XP/items are only
 * granted when cooldown and daily cap allow it.
 *
 * @returns {{
 *   reward: object, duplicate: boolean, granted: boolean,
 *   xp: number, item: string|null, suppressed: null|'cooldown'|'daily-cap',
 *   meta: object, mood: string
 * }}
 */
export function evaluateEvent(event, rewardState, now = Date.now(), configOverrides = {}) {
  const type = event?.type;
  const meta = EVENT_META[type];
  if (!meta) throw new Error(`Unknown event type: ${type}`);
  if (!event.id) throw new Error('Event is missing an id');

  const config = rewardConfig(configOverrides)[type];
  const base = rewardState ?? createRewardState(now);
  const dateKey = localDateKey(now);

  // Roll the daily counter over at local midnight.
  const daily =
    base.daily?.date === dateKey
      ? { date: dateKey, counts: { ...base.daily.counts } }
      : { date: dateKey, counts: {} };

  const processedIds = { ...(base.processedIds ?? {}) };
  const duplicate = Object.prototype.hasOwnProperty.call(processedIds, event.id);
  if (!duplicate) processedIds[event.id] = now;

  const lastRewardAt = { ...(base.lastRewardAt ?? {}) };
  let granted = false;
  let suppressed = null;
  let xp = 0;
  let item = null;

  if (!duplicate) {
    const last = lastRewardAt[type] ?? 0;
    const count = daily.counts[type] ?? 0;
    if (config.cooldownMs > 0 && now - last < config.cooldownMs) {
      suppressed = 'cooldown';
    } else if (count >= config.dailyCap) {
      suppressed = 'daily-cap';
    } else {
      granted = true;
      xp = config.xp;
      item = meta.item ?? null;
      lastRewardAt[type] = now;
      daily.counts[type] = count + 1;
    }
  }

  return {
    reward: {
      processedIds: pruneIds(processedIds, MAX_PROCESSED_IDS),
      lastRewardAt,
      daily,
    },
    duplicate,
    granted,
    xp,
    item,
    suppressed,
    meta,
    mood: meta.mood,
  };
}

export function hasProcessed(rewardState, id) {
  return Boolean(rewardState?.processedIds?.[id] !== undefined);
}
