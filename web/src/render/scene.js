// Composes the room, pet, speech bubble and particles into one frame.
import { stageForXp } from '../../../shared/constants.js';
import { drawRoom, isNight } from './room.js';
import { drawPet } from './sprites.js';
import { drawText, measureText } from './font.js';

function drawBubble(ctx, bubble, x, y) {
  if (!bubble) return;
  const text = String(bubble.text).toUpperCase();
  const w = measureText(text) + 8;
  const h = 13;
  let bx = Math.round(x - w / 2);
  bx = Math.max(3, Math.min(317 - w, bx));
  const by = Math.max(3, Math.round(y - 34));
  const alpha = bubble.ttl < 0.3 ? Math.max(0, bubble.ttl / 0.3) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#f4f1de';
  ctx.fillRect(bx + 1, by, w - 2, h);
  ctx.fillRect(bx, by + 1, w, h - 2);
  ctx.fillStyle = '#14211f';
  ctx.fillRect(bx + 3, by + 10, 3, 2);
  ctx.fillRect(bx + 4, by + 12, 2, 2);
  drawText(ctx, text, bx + 4, by + 3, { color: '#14211f' });
  ctx.restore();
}

export function drawScene(ctx, { state, brain, effects, now = Date.now(), highlight = null }) {
  ctx.clearRect(0, 0, 320, 200);
  ctx.imageSmoothingEnabled = false;
  const lampMode = state.settings?.lamp ?? 'auto';
  const lampOn = lampMode === 'on' || (lampMode === 'auto' && isNight(now));
  drawRoom(ctx, { now, state, highlight, lampOn });

  const pose = brain.getPose();
  drawPet(ctx, {
    x: pose.x,
    y: pose.y,
    u: 2,
    stage: stageForXp(state.xp),
    action: pose.action,
    t: pose.t,
    facing: pose.facing,
    accessory: state.equipped,
    xp: state.xp,
    mood: state.mood,
  });

  effects.draw(ctx);
  drawBubble(ctx, pose.bubble, pose.x, pose.y - 18);
  return pose;
}
