// Shareable achievement card. Contains counts and pet stats only:
// never repository names, commit messages or event payloads.
import { MOOD_META } from '../../../shared/constants.js';
import { cardSummary } from '../diary.js';
import { drawText } from '../render/font.js';
import { drawPet } from '../render/sprites.js';

const W = 480;
const H = 300;

function star(ctx, x, y, color = '#f4f1de') {
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y, 1, 3);
  ctx.fillRect(x, y + 1, 3, 1);
}

function pill(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);
}

export function drawCard(canvas, state, now = Date.now()) {
  const ctx = canvas.getContext('2d');
  const summary = cardSummary(state, now);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#101528');
  bg.addColorStop(0.6, '#171c2e');
  bg.addColorStop(1, '#221a2e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Backdrop stars.
  const stars = [[22, 24], [52, 60], [40, 120], [18, 200], [70, 250], [150, 30], [440, 260], [460, 210], [300, 280], [430, 40], [250, 20], [410, 120]];
  stars.forEach(([x, y], i) => star(ctx, x, y, i % 3 === 0 ? '#ffd166' : '#9fb3c8'));

  // Frame.
  ctx.fillStyle = '#7fe3b3';
  ctx.fillRect(6, 6, W - 12, 2);
  ctx.fillRect(6, H - 8, W - 12, 2);
  ctx.fillRect(6, 6, 2, H - 12);
  ctx.fillRect(W - 8, 6, 2, H - 12);
  ctx.fillStyle = 'rgba(244, 241, 222, 0.25)';
  ctx.fillRect(12, 12, W - 24, 1);
  ctx.fillRect(12, H - 13, W - 24, 1);

  // Pedestal for the pet.
  ctx.fillStyle = '#2b2130';
  ctx.fillRect(28, 232, 150, 8);
  ctx.fillStyle = '#3a2b40';
  ctx.fillRect(32, 224, 142, 8);
  ctx.fillStyle = '#264653';
  ctx.fillRect(38, 216, 130, 8);
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(38, 216, 130, 2);
  ctx.fillStyle = 'rgba(233, 196, 106, 0.5)';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(56 + i * 26, 228, 12, 2);

  drawPet(ctx, {
    x: 103,
    y: 220,
    u: 3,
    stage: summary.stage,
    action: 'excited',
    t: 0.55,
    facing: 1,
    accessory: summary.equipped,
    xp: state.xp,
    mood: state.mood,
  });

  // Headline.
  drawText(ctx, 'GITPET', 202, 26, { color: '#f4f1de', scale: 3, shadow: '#0b0f1c' });
  drawText(ctx, 'A TINY DEV COMPANION', 203, 52, { color: '#7fe3b3', scale: 1 });
  ctx.fillStyle = 'rgba(244, 241, 222, 0.2)';
  ctx.fillRect(202, 64, 256, 1);

  const dateLabel = summary.date;
  drawText(ctx, `DAY ${summary.day}  ·  ${dateLabel}`, 202, 74, { color: '#9fb3c8', scale: 1 });
  drawText(ctx, `STAGE ${summary.stage.toUpperCase()}`, 202, 88, { color: '#ffd166', scale: 1 });

  const mood = MOOD_META[summary.mood] ?? MOOD_META.neutral;
  drawText(ctx, `MOOD ${mood.label.toUpperCase()}`, 330, 88, { color: mood.color, scale: 1 });

  // XP bar.
  const xpW = 256;
  const pct = summary.stage === 'evolved' ? 1 : Math.min(1, state.xp / 220);
  ctx.fillStyle = '#0b0f1c';
  ctx.fillRect(202, 102, xpW, 8);
  ctx.fillStyle = '#7fe3b3';
  ctx.fillRect(203, 103, Math.round((xpW - 2) * pct), 6);
  drawText(ctx, `${state.xp} XP`, 202, 114, { color: '#f4f1de', scale: 1 });

  // Event counts.
  const rows = [
    ['COMMITS', summary.counts.commit ?? 0],
    ['PUSHES', summary.counts.push ?? 0],
    ['PRS MERGED', summary.counts.pr_merged ?? 0],
    ['DEPLOYS', summary.counts.deploy_success ?? 0],
    ['BUGS FIXED', summary.counts.bug_fixed ?? 0],
    ['STARS', summary.counts.star ?? 0],
    ['RELEASES', summary.counts.release ?? 0],
    ['BUILDS FAILED', summary.counts.build_failed ?? 0],
  ];
  rows.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 202 + col * 132;
    const y = 136 + row * 15;
    drawText(ctx, label, x, y, { color: '#8fa3b8', scale: 1 });
    drawText(ctx, String(value).padStart(2, '0'), x + 96, y, { color: '#f4f1de', scale: 1 });
  });

  // Footer.
  ctx.fillStyle = 'rgba(244, 241, 222, 0.2)';
  ctx.fillRect(202, 202, 256, 1);
  drawText(ctx, `TODAY: ${summary.counts.commit ?? 0} COMMITS, ${summary.counts.pr_merged ?? 0} PRS, ${summary.counts.deploy_success ?? 0} DEPLOYS`, 202, 212, {
    color: '#9fb3c8',
    scale: 1,
  });
  drawText(ctx, `${summary.itemCount} ITEMS · COUNTS ONLY · NO REPO NAMES`, 202, 228, { color: '#7fe3b3', scale: 1 });
  drawText(ctx, 'KEPT ALIVE BY CODE', 202, 250, { color: '#f4f1de', scale: 2 });
  drawText(ctx, 'GITPET · MADE FOR A REPURPOSED PORTAL', 202, 272, { color: '#5f7186', scale: 1 });

  return summary;
}

export function cardBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function downloadCard(canvas, filename = 'gitpet-card.png') {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function shareCard(canvas, filename = 'gitpet-card.png') {
  const blob = await cardBlob(canvas);
  if (!blob) return { shared: false, reason: 'no-blob' };
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: 'GitPet achievement card' });
      return { shared: true };
    } catch (err) {
      if (err?.name === 'AbortError') return { shared: false, reason: 'cancelled' };
    }
  }
  downloadCard(canvas, filename);
  return { shared: false, reason: 'downloaded' };
}
