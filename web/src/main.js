// GitPet entry point: wires state, rendering, input, gateway and UI.
import { EVENT_META, EVENT_TYPES, ITEMS, stageForXp } from '../../shared/constants.js';
import { makeEvent } from '../../shared/events.js';
import { localDateKey } from '../../shared/rewards.js';
import { createStorage } from './storage.js';
import {
  SAVE_KEY,
  applyEvent,
  defaultState,
  equipItem,
  hydrateState,
  rest,
  tickNeeds,
} from './state.js';
import { ensureTodayDiary } from './diary.js';
import { createAdapters } from './adapters/index.js';
import { shapeToReaction } from './adapters/shapes.js';
import { PetBrain } from './petBrain.js';
import { Effects } from './render/effects.js';
import { drawScene } from './render/scene.js';
import { ROOM_OBJECTS } from './render/room.js';
import { createGatewayClient, normalizeGatewayUrl } from './gateway.js';
import { Sound } from './audio.js';
import { createHud, toast } from './ui/hud.js';
import { createSheet } from './ui/sheet.js';
import { renderPanel } from './ui/panels.js';
import { drawCard, downloadCard, shareCard } from './ui/card.js';

const DEMO_MESSAGES = {
  commit: 'fix: CORS headers on the profile endpoint',
  push: 'Pushed 3 commits to main',
  pr_merged: 'Merged PR #42: offline mode',
  deploy_success: 'Deployed staging successfully',
  build_failed: 'CI failed: snapshot test',
  bug_fixed: 'Fixed the flaky retry test',
  new_repo: 'Created focus-buddy',
  star: 'Someone starred the repository',
  release: 'Release v0.2.0 published',
  tests_passed: 'All tests passed',
  tests_failed: '2 tests failed',
  task_completed: 'Finished the refactor task',
};

const storage = createStorage();
const now = Date.now();
const hadSave = storage.get(SAVE_KEY) !== null;
let state;
try {
  const raw = storage.get(SAVE_KEY);
  state = hydrateState(raw ? JSON.parse(raw) : null, now);
} catch {
  state = defaultState(now);
}

const away = tickNeeds(state, now);
state = away.state;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const modal = document.getElementById('modal');
const cardCanvas = document.getElementById('card-canvas');
const boot = document.getElementById('boot');

const sound = new Sound({ muted: Boolean(state.settings.muted) });
const adapters = createAdapters(window);
const brain = new PetBrain({ x: 158, y: 168 });
const effects = new Effects();
const hud = createHud({ root: document });
let highlight = null;
let gatewayStatus = { online: false, error: null };
let saveTimer = null;
let modelCatalog = null;
let modelNotice = '';

brain.setStage(stageForXp(state.xp));

function panelCtx() {
  return { state, actions, adapters, gatewayStatus, now: Date.now(), models: modelCatalog, modelNotice };
}

function saveNow() {
  try {
    storage.set(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage fallback already handles failures */
  }
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 220);
}

function updateHud() {
  hud.update(state, { online: gatewayStatus.online, now: Date.now() });
}

function refreshSheet() {
  sheet.refresh();
}

function openTab(tab) {
  sheet.show(tab);
  if (tab === 'events') syncGithubConfig();
  if (tab === 'intel' && !modelCatalog) syncModels();
}

async function syncGithubConfig(force = false) {
  if (!gateway.url) return;
  try {
    const info = await gateway.githubConfig();
    const user = info.user ?? '';
    const repos = Array.isArray(info.repos) ? info.repos : [];
    const changed =
      user !== (state.settings.githubUser ?? '') ||
      JSON.stringify(repos) !== JSON.stringify(state.settings.githubRepos ?? []);
    if (changed) {
      state = { ...state, settings: { ...state.settings, githubUser: user, githubRepos: repos } };
      saveSoon();
      if (force || document.activeElement?.tagName !== 'INPUT') refreshSheet();
    }
  } catch {
    /* gateway offline: the saved local value is still shown */
  }
}

async function syncModels() {
  if (!gateway.url) return;
  try {
    const info = await gateway.models();
    modelCatalog = info.models;
    modelNotice = info.device;
    refreshSheet();
  } catch (err) {
    modelNotice = err.message;
    refreshSheet();
  }
}

function reactionBubble(type) {
  switch (type) {
    case 'commit':
      return 'YUM!';
    case 'pr_merged':
      return 'NICE!';
    case 'deploy_success':
      return 'SHIP IT!';
    case 'build_failed':
    case 'tests_failed':
      return 'OH NO';
    case 'bug_fixed':
      return 'FIXED!';
    case 'star':
      return 'FOR ME?';
    case 'release':
      return 'BIG DAY!';
    case 'new_repo':
      return 'AN EGG?';
    default:
      return undefined;
  }
}

function ingest(events) {
  let processed = 0;
  for (const event of events ?? []) {
    let outcome;
    try {
      const applied = applyEvent(state, event, Date.now());
      state = applied.state;
      outcome = applied.outcome;
    } catch (err) {
      console.warn('Skipping bad event', event?.id, err.message);
      continue;
    }
    if (outcome.duplicate) continue;
    processed += 1;

    brain.setStage(stageForXp(state.xp));
    brain.push(outcome.meta.reaction, { bubble: reactionBubble(event.type) });
    if (outcome.stageChanged) brain.push('evolve', { force: true });
    if (outcome.itemAwarded && brain.queue.length < 4) brain.push('gift', { force: true });

    sound.forEvent(event.type);
    const emoji = event.type === 'commit' ? adapters.emo.react(event.message ?? '').emoji : outcome.meta.emoji;
    const xpText = outcome.granted
      ? outcome.xp > 0
        ? ` +${outcome.xp} XP`
        : ''
      : outcome.suppressed === 'cooldown'
        ? ' · cooling down'
        : outcome.suppressed === 'daily-cap'
          ? ' · daily cap'
          : '';
    toast(`${outcome.meta.label}${xpText}`, {
      emoji,
      tone: outcome.mood === 'worried' ? 'warn' : outcome.itemAwarded ? 'gold' : 'info',
    });
    if (outcome.itemAwarded) {
      const item = ITEMS[outcome.itemAwarded];
      toast(`${item.name} unlocked`, { emoji: item.glyph, tone: 'gold', ttl: 3400 });
    }
  }

  if (processed) {
    state = ensureTodayDiary(state, Date.now());
    saveSoon();
    updateHud();
    refreshSheet();
  }
}

function petThePet() {
  brain.wake();
  brain.push('pet', { force: true });
  effects.burst('heart', brain.x, brain.y - 16, 5);
  state = {
    ...state,
    mood: state.mood === 'sleepy' ? 'neutral' : 'happy',
    energy: Math.min(100, state.energy + 2),
    lastSeenAt: Date.now(),
  };
  sound.chirp();
  saveSoon();
  updateHud();
}

function interact(id) {
  highlight = { id, until: Date.now() + 500 };
  switch (id) {
    case 'computer':
      openTab('events');
      break;
    case 'sofa':
      brain.push('sleep', { force: true });
      state = rest(state);
      sound.pop();
      saveSoon();
      updateHud();
      break;
    case 'shelf':
      openTab('pet');
      break;
    case 'rug':
      brain.push('play', { force: true });
      sound.pop();
      break;
    case 'bowl':
      brain.push('eat', { force: true });
      state = { ...state, fullness: Math.min(100, state.fullness + 8), lastSeenAt: Date.now() };
      sound.eat();
      saveSoon();
      updateHud();
      break;
    case 'window':
      toast(new Date().getHours() >= 19 || new Date().getHours() < 6 ? 'The night sky is out.' : 'Sunlight on the rug.', {
        emoji: new Date().getHours() >= 19 || new Date().getHours() < 6 ? '🌙' : '☀️',
        ttl: 1500,
      });
      brain.push('excited', { force: true });
      break;
    case 'plant':
      brain.push('excited', { force: true, bubble: 'LEAF!' });
      break;
    default:
      break;
  }
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 320,
    y: ((event.clientY - rect.top) / rect.height) * 200,
  };
}

function openCard() {
  drawCard(cardCanvas, state, Date.now());
  modal.hidden = false;
}

function closeCard() {
  modal.hidden = true;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard.', { tone: 'info', ttl: 1600 });
  } catch {
    toast('Clipboard unavailable. Select the text instead.', { tone: 'warn' });
  }
}

function voiceCommand(cmd) {
  if (!cmd) return;
  if (cmd === 'sleep') {
    brain.push('sleep', { force: true });
    state = rest(state);
  } else if (cmd === 'eat') {
    brain.push('eat', { force: true });
    sound.eat();
  } else if (cmd === 'dance') {
    brain.push('dance', { force: true });
    sound.happy();
  } else if (cmd === 'play') {
    brain.push('play', { force: true });
  } else if (cmd === 'pet') {
    petThePet();
  } else if (cmd === 'wake') {
    brain.wake();
    brain.push('excited', { force: true });
  }
  sheet.close();
  saveSoon();
  updateHud();
}

const actions = {
  simulate(type) {
    ingest([
      makeEvent({
        type,
        source: 'demo',
        repository: 'demo/local',
        message: DEMO_MESSAGES[type] ?? EVENT_META[type]?.label,
        metadata: { demo: true },
      }),
    ]);
    // Let the player watch the reaction instead of hiding it behind the sheet.
    sheet.close();
  },
  openTab,
  equip(id) {
    state = equipItem(state, id);
    saveSoon();
    updateHud();
    refreshSheet();
  },
  rest() {
    brain.push('sleep', { force: true });
    state = rest(state);
    saveSoon();
    updateHud();
    refreshSheet();
  },
  reset() {
    const settings = state.settings;
    const gateway = state.gateway;
    state = defaultState(Date.now());
    state.settings = settings;
    state.gateway = gateway;
    state = ensureTodayDiary(state, Date.now());
    brain.setStage('egg');
    brain.x = 158;
    brain.y = 168;
    brain.queue = [];
    brain.action = null;
    saveNow();
    updateHud();
    sheet.close();
    toast('A fresh egg. Everything starts over.', { emoji: '🥚', tone: 'gold' });
  },
  connectGateway(url) {
    const normalized = normalizeGatewayUrl(url);
    state = { ...state, settings: { ...state.settings, gatewayUrl: normalized, autoGateway: true } };
    saveSoon();
    gateway.configure(normalized);
    gateway.start();
    syncGithubConfig();
    refreshSheet();
    toast(normalized ? 'Connecting to the local gateway…' : 'Gateway URL cleared.', { tone: 'info', ttl: 1600 });
  },
  async setGithubUser(username) {
    const value = String(username ?? '').trim();
    state = { ...state, settings: { ...state.settings, githubUser: value } };
    saveSoon();
    try {
      const result = await gateway.setGithubUser(value);
      if (result.user !== undefined) {
        state = { ...state, settings: { ...state.settings, githubUser: result.user ?? '' } };
        saveSoon();
      }
      toast(result.message ?? (value ? `Watching @${value}` : 'GitHub username cleared.'), {
        emoji: '🐙',
        tone: 'info',
      });
    } catch (err) {
      toast(`Gateway: ${err.message}`, { tone: 'warn' });
    }
    updateHud();
    refreshSheet();
  },
  async addGithubRepo(repo) {
    const value = String(repo ?? '').trim();
    if (!value) return;
    try {
      const result = await gateway.addGithubRepo(value);
      toast(result.message ?? `Connected ${value}.`, { emoji: '🐙', tone: 'info' });
      await syncGithubConfig(true);
    } catch (err) {
      toast(`GitHub: ${err.message}`, { tone: 'warn' });
    }
    refreshSheet();
  },
  async removeGithubRepo(repo) {
    try {
      const result = await gateway.removeGithubRepo(repo);
      toast(result.message ?? `Disconnected ${repo}.`, { emoji: '🐙', tone: 'info' });
      await syncGithubConfig(true);
    } catch (err) {
      toast(`GitHub: ${err.message}`, { tone: 'warn' });
    }
    refreshSheet();
  },
  async checkModels() {
    await syncModels();
    toast(modelCatalog ? 'Model catalog refreshed.' : 'Could not reach the model catalog.', {
      emoji: '🧩',
      tone: modelCatalog ? 'info' : 'warn',
    });
  },
  async downloadModel(id) {
    try {
      const result = await gateway.downloadModel(id);
      modelNotice = `Download ready: ${result.downloadUrl}`;
      toast('Model download is available.', { emoji: '⬇', tone: 'gold' });
    } catch (err) {
      modelNotice = err.message;
      toast(err.message, { emoji: '🧩', tone: 'warn', ttl: 3600 });
    }
    refreshSheet();
  },
  pollGateway() {
    gateway.poll();
  },
  copyText,
  shape(shape) {
    const reaction = shapeToReaction(shape);
    sheet.close();
    brain.push(reaction.action, { force: true, bubble: reaction.bubble });
    if (shape === 'heart') state = { ...state, mood: 'happy' };
    if (shape === 'star') state = { ...state, mood: 'excited' };
    effects.burst(shape === 'heart' ? 'heart' : 'sparkle', brain.x, brain.y - 18, 5);
    sound.pop();
    saveSoon();
    updateHud();
  },
  voice(cmd) {
    voiceCommand(cmd);
  },
  startVoice(cb) {
    adapters.voz.listenOnce({
      onResult: (text) => {
        cb?.(text);
        const cmd = adapters.voz.parse(text);
        if (cmd) voiceCommand(cmd);
        else toast(`Heard “${text}” - try dance, sleep, eat or play.`, { tone: 'warn' });
      },
      onError: (err) => {
        cb?.(`error: ${err.message}`);
        toast(`Mic: ${err.message}`, { tone: 'warn' });
      },
    });
  },
  setMuted(muted) {
    state = { ...state, settings: { ...state.settings, muted: Boolean(muted) } };
    sound.setMuted(Boolean(muted));
    saveSoon();
    updateHud();
    refreshSheet();
  },
  setLamp(mode) {
    state = { ...state, settings: { ...state.settings, lamp: mode } };
    saveSoon();
    updateHud();
  },
  openCard,
};

const sheet = createSheet({
  sheetEl: document.getElementById('sheet'),
  bodyEl: document.getElementById('sheet-body'),
  tabsEl: document.getElementById('tabs'),
  closeEl: document.getElementById('sheet-close'),
  render: (tab) => renderPanel(tab, panelCtx()),
});

const gateway = createGatewayClient({
  onEvents: (events) => ingest(events),
  onStatus: ({ online, error }) => {
    gatewayStatus = { online, error };
    hud.setOnline(online);
    const pill = document.querySelector('[data-gateway-status]');
    if (pill) {
      pill.textContent = online ? 'connected' : 'offline';
      pill.className = `pill ${online ? 'ok' : 'warn'}`;
    }
  },
  onCursor: (cursor) => {
    state = { ...state, gateway: { ...state.gateway, ...cursor } };
    saveSoon();
  },
  getCursor: () => state.gateway,
  pollMs: 5000,
});
gateway.configure(state.settings.gatewayUrl);

// --- Input -----------------------------------------------------------------
canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const p = toLogical(event);
  const pose = brain.getPose();
  const half = stageForXp(state.xp) === 'egg' ? 17 : 21;
  if (p.x > pose.x - half && p.x < pose.x + half && p.y > pose.y - 42 && p.y < pose.y + 4) {
    petThePet();
    return;
  }
  for (const [id, obj] of Object.entries(ROOM_OBJECTS)) {
    if (p.x >= obj.x && p.x <= obj.x + obj.w && p.y >= obj.y && p.y <= obj.y + obj.h) {
      interact(id);
      return;
    }
  }
  if (p.y > 140) brain.goTo(p.x);
});

document.querySelectorAll('[data-dock]').forEach((button) => {
  button.addEventListener('click', () => openTab(button.dataset.dock));
});
document.getElementById('btn-mute').addEventListener('click', () => actions.setMuted(!state.settings.muted));
document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      try {
        await screen.orientation?.lock?.('landscape');
      } catch {
        /* orientation lock is optional */
      }
    } else {
      await document.exitFullscreen?.();
    }
  } catch (err) {
    toast(`Fullscreen unavailable: ${err.message}`, { tone: 'warn' });
  }
}

document.getElementById('card-close').addEventListener('click', closeCard);
document.getElementById('card-download').addEventListener('click', () => {
  downloadCard(cardCanvas, `gitpet-${localDateKey()}.png`);
  toast('Card saved as PNG.', { emoji: '🖼', ttl: 1800 });
});
document.getElementById('card-share').addEventListener('click', async () => {
  const result = await shareCard(cardCanvas, `gitpet-${localDateKey()}.png`);
  if (result.shared) toast('Card shared.', { emoji: '📤', ttl: 1800 });
  else if (result.reason === 'downloaded') toast('Sharing unavailable - PNG downloaded instead.', { tone: 'warn' });
});

document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLElement && event.target.matches('input, textarea, select')) return;
  if (event.key === 'Escape') {
    if (!modal.hidden) closeCard();
    else sheet.close();
    return;
  }
  const key = event.key.toLowerCase();
  if (key === 'e') openTab('events');
  else if (key === 'd') openTab('diary');
  else if (key === 'p') openTab('pet');
  else if (key === 'm') actions.setMuted(!state.settings.muted);
  else if (key === ' ') {
    event.preventDefault();
    petThePet();
  } else if (/^[1-9]$/.test(key)) {
    const type = EVENT_TYPES[Number(key) - 1];
    if (type) actions.simulate(type);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveNow();
});

// --- Loop ------------------------------------------------------------------
let lastTs = performance.now();
let accumulator = 0;

function frame(ts) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    lastTs = ts;
    return;
  }
  const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  accumulator += dt;
  if (accumulator < 1 / 30) return;
  const step = Math.min(accumulator, 0.1);
  accumulator = 0;

  brain.update(step, { energy: state.energy });
  const pose = brain.getPose();
  effects.emitForPose(pose, step);
  effects.update(step);

  drawScene(ctx, { state, brain, effects, now: Date.now(), highlight });
}

// --- Start -----------------------------------------------------------------
state = ensureTodayDiary(state, now);
brain.setStage(stageForXp(state.xp));
updateHud();

if (away.awayMs > 6 * 60 * 60 * 1000) {
  brain.showBubble('MISSED YOU', 3200);
  toast('Welcome back. The room stayed warm and nothing was lost.', { emoji: '🫧', ttl: 3800 });
} else if (!hadSave) {
  brain.showBubble('HELLO!', 2600);
}

if (state.settings.autoGateway !== false && state.settings.gatewayUrl) {
  gateway.start();
}

setInterval(() => {
  const tick = tickNeeds(state, Date.now());
  state = tick.state;
  const today = localDateKey();
  if (state.diary[0]?.date !== today) state = ensureTodayDiary(state, Date.now());
  updateHud();
  saveSoon();
}, 60_000);

requestAnimationFrame(frame);
boot?.remove();

// Small debug handle for local testing / demos (not used by the game logic).
globalThis.__gitpet = {
  brain,
  effects,
  actions,
  get state() {
    return state;
  },
  pose: () => brain.getPose(),
};
