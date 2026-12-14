// HUD updates and toast notifications.
import { MOOD_META, stageForXp } from '../../../shared/constants.js';
import { dayNumber, xpProgress } from '../state.js';

export function createHud({ root = document } = {}) {
  const moodChip = root.getElementById('mood-chip');
  const stageChip = root.getElementById('stage-chip');
  const dayChip = root.getElementById('day-chip');
  const xpBar = root.getElementById('xp-bar');
  const xpFill = root.getElementById('xp-fill');
  const xpLabel = root.getElementById('xp-label');
  const netChip = root.getElementById('net-chip');
  const muteBtn = root.getElementById('btn-mute');

  function update(state, { online = false, now = Date.now() } = {}) {
    const mood = MOOD_META[state.mood] ?? MOOD_META.neutral;
    moodChip.textContent = `${mood.emoji} ${mood.label}`;
    moodChip.dataset.mood = state.mood;
    const stage = stageForXp(state.xp);
    stageChip.textContent = stage;
    dayChip.textContent = `day ${dayNumber(state, now)}`;
    const progress = xpProgress(state);
    xpFill.style.width = `${Math.round(progress.pct * 100)}%`;
    xpLabel.textContent = progress.next
      ? `${state.xp} / ${progress.next.minXp} XP`
      : `${state.xp} XP · MAX`;
    xpBar.setAttribute('aria-valuenow', String(Math.round(progress.pct * 100)));
    xpBar.setAttribute('aria-valuetext', xpLabel.textContent);
    muteBtn.textContent = state.settings.muted ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-pressed', String(Boolean(state.settings.muted)));
    setOnline(online);
  }

  function setOnline(online) {
    netChip.textContent = online ? 'gateway' : 'offline';
    netChip.classList.toggle('online', Boolean(online));
    netChip.classList.toggle('offline', !online);
  }

  return { update, setOnline };
}

let toastSeq = 0;
export function toast(message, { emoji = '', tone = 'info', ttl = 2800 } = {}) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;
  const node = document.createElement('div');
  node.className = `toast ${tone}`;
  node.dataset.seq = String((toastSeq += 1));
  node.textContent = emoji ? `${emoji} ${message}` : message;
  stack.append(node);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  setTimeout(() => {
    node.classList.add('leaving');
    setTimeout(() => node.remove(), 260);
  }, ttl);
}
