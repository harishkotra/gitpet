// Shared vocabulary for the game and the gateway. No DOM, no Node APIs.

export const SAVE_VERSION = 1;

export const MOODS = ['happy', 'excited', 'neutral', 'worried', 'sleepy'];

export const MOOD_META = {
  happy: { emoji: '😊', label: 'happy', color: '#8be9a8' },
  excited: { emoji: '🤩', label: 'excited', color: '#ffd166' },
  neutral: { emoji: '😐', label: 'neutral', color: '#9fb3c8' },
  worried: { emoji: '😟', label: 'worried', color: '#ff8fa3' },
  sleepy: { emoji: '😴', label: 'sleepy', color: '#b8a1ff' },
};

export const STAGES = [
  { id: 'egg', label: 'egg', minXp: 0 },
  { id: 'baby', label: 'baby', minXp: 40 },
  { id: 'evolved', label: 'evolved', minXp: 220 },
];

export function stageForXp(xp) {
  let stage = STAGES[0];
  for (const candidate of STAGES) if (xp >= candidate.minXp) stage = candidate;
  return stage.id;
}

export function nextStage(xp) {
  return STAGES.find((s) => s.minXp > xp) ?? null;
}

// Reaction ids are understood by the renderer / animation queue.
export const EVENT_META = {
  commit: {
    label: 'Commit',
    icon: '⌨',
    reaction: 'eat',
    mood: 'happy',
    xp: 6,
    cooldownMs: 20_000,
    dailyCap: 40,
    blurb: 'Gets a snack',
    emoji: '🍙',
  },
  push: {
    label: 'Push',
    icon: '↑',
    reaction: 'excited',
    mood: 'excited',
    xp: 12,
    cooldownMs: 60_000,
    dailyCap: 20,
    blurb: 'Gains XP',
    emoji: '✨',
  },
  pr_merged: {
    label: 'PR merged',
    icon: '⑂',
    reaction: 'dance',
    mood: 'excited',
    xp: 40,
    cooldownMs: 120_000,
    dailyCap: 8,
    blurb: 'Celebrates',
    emoji: '🎉',
  },
  deploy_success: {
    label: 'Deploy',
    icon: '▲',
    reaction: 'celebrate',
    mood: 'excited',
    xp: 35,
    cooldownMs: 300_000,
    dailyCap: 4,
    blurb: 'Unlocks an accessory',
    emoji: '🚀',
    item: 'goggles',
  },
  build_failed: {
    label: 'Build failed',
    icon: '✖',
    reaction: 'panic',
    mood: 'worried',
    xp: 0,
    cooldownMs: 0,
    dailyCap: 999,
    blurb: 'Panics a little',
    emoji: '💥',
  },
  bug_fixed: {
    label: 'Bug fixed',
    icon: '🐛',
    reaction: 'recover',
    mood: 'happy',
    xp: 20,
    cooldownMs: 60_000,
    dailyCap: 10,
    blurb: 'Feels better',
    emoji: '🩹',
  },
  new_repo: {
    label: 'New repo',
    icon: '✦',
    reaction: 'gift',
    mood: 'excited',
    xp: 15,
    cooldownMs: 120_000,
    dailyCap: 6,
    blurb: 'Gets a mystery egg',
    emoji: '🥚',
    item: 'mystery_egg',
  },
  star: {
    label: 'Star',
    icon: '★',
    reaction: 'gift',
    mood: 'happy',
    xp: 10,
    cooldownMs: 30_000,
    dailyCap: 20,
    blurb: 'Receives a gift',
    emoji: '🎁',
    item: 'star_pin',
  },
  release: {
    label: 'Release',
    icon: '◆',
    reaction: 'evolve',
    mood: 'excited',
    xp: 80,
    cooldownMs: 300_000,
    dailyCap: 3,
    blurb: 'Evolution milestone',
    emoji: '🏆',
    item: 'crown',
  },
  tests_passed: {
    label: 'Tests passed',
    icon: '✓',
    reaction: 'celebrate',
    mood: 'happy',
    xp: 8,
    cooldownMs: 45_000,
    dailyCap: 20,
    blurb: 'Cheered',
    emoji: '✅',
  },
  tests_failed: {
    label: 'Tests failed',
    icon: '✗',
    reaction: 'panic',
    mood: 'worried',
    xp: 0,
    cooldownMs: 0,
    dailyCap: 999,
    blurb: 'Looks worried',
    emoji: '⚠️',
  },
  task_completed: {
    label: 'Task done',
    icon: '◼',
    reaction: 'celebrate',
    mood: 'happy',
    xp: 15,
    cooldownMs: 60_000,
    dailyCap: 12,
    blurb: 'Celebrates',
    emoji: '🎯',
  },
};

export const EVENT_TYPES = Object.keys(EVENT_META);

export const REACTION_MOODS = {
  eat: 'happy',
  excited: 'excited',
  dance: 'excited',
  celebrate: 'excited',
  panic: 'worried',
  recover: 'happy',
  gift: 'excited',
  evolve: 'excited',
  pet: 'happy',
  play: 'happy',
  sleep: 'sleepy',
};

// Inventory catalogue. kind: accessory (wearable) or decor (room).
export const ITEMS = {
  goggles: {
    name: 'Dev Goggles',
    kind: 'accessory',
    glyph: '⌐■',
    desc: 'Unlocked by a successful deployment.',
  },
  crown: {
    name: 'Release Crown',
    kind: 'accessory',
    glyph: '♛',
    desc: 'Unlocked by publishing a release.',
  },
  star_pin: {
    name: 'Star Pin',
    kind: 'accessory',
    glyph: '★',
    desc: 'A little thank-you from a GitHub star.',
  },
  scarf: {
    name: 'Evolved Scarf',
    kind: 'accessory',
    glyph: '≈',
    desc: 'Grows in when your pet evolves.',
  },
  mystery_egg: {
    name: 'Mystery Egg',
    kind: 'decor',
    glyph: '◒',
    desc: 'A curious egg from a brand new repository.',
  },
  trophy: {
    name: 'Ship Trophy',
    kind: 'decor',
    glyph: '🏆',
    desc: 'A shelf trophy for shipping.',
  },
  neon_sign: {
    name: 'Neon Sign',
    kind: 'decor',
    glyph: '⚡',
    desc: 'Warms up the room after a deploy.',
  },
  fern: {
    name: 'Tiny Fern',
    kind: 'decor',
    glyph: '❦',
    desc: 'A friend for the corner of the room.',
  },
};

export const MAX_HISTORY = 240;
export const MAX_PROCESSED_IDS = 2000;
export const MAX_QUEUE = 8;
