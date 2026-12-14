// Floating pixel particles: hearts, zzz, notes, crumbs, sweat, confetti.
import { drawText } from './font.js';

const CONFETTI = ['#ff9fb2', '#ffd166', '#7fe3b3', '#8be9ff', '#b8a1ff'];

export class Effects {
  constructor() {
    this.particles = [];
    this.timers = {};
    this.lastAction = null;
    this.lastActionCount = -1;
  }

  spawn(kind, x, y, opts = {}) {
    const life = opts.life ?? 1.2;
    this.particles.push({
      kind,
      x,
      y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? -14,
      gravity: opts.gravity ?? 0,
      life,
      max: life,
      size: opts.size ?? 1,
      color: opts.color ?? null,
      seed: Math.random() * 10,
    });
  }

  burst(kind, x, y, count = 5) {
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
      const speed = 12 + Math.random() * 18;
      this.spawn(kind, x + (Math.random() - 0.5) * 8, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.8 + Math.random() * 0.7,
        color: kind === 'confetti' ? CONFETTI[Math.floor(Math.random() * CONFETTI.length)] : null,
      });
    }
  }

  emitForPose(pose, dt) {
    if (pose.action !== this.lastAction || pose.actionCount !== this.lastActionCount) {
      this.lastAction = pose.action;
      this.lastActionCount = pose.actionCount;
      this.timers = {};
      if (pose.action === 'pet') this.burst('heart', pose.x, pose.y - 18, 6);
      if (pose.action === 'gift') this.burst('sparkle', pose.x, pose.y - 20, 8);
      if (pose.action === 'evolve') this.burst('confetti', pose.x, pose.y - 22, 14);
      if (pose.action === 'celebrate') this.burst('confetti', pose.x, pose.y - 20, 8);
    }
    const tick = (key, interval) => {
      this.timers[key] = (this.timers[key] ?? 0) + dt;
      if (this.timers[key] >= interval) {
        this.timers[key] = 0;
        return true;
      }
      return false;
    };

    switch (pose.action) {
      case 'sleep':
        if (tick('zzz', 0.95)) this.spawn('zzz', pose.x + 7, pose.y - 24, { vx: 6, vy: -10, life: 2.2 });
        break;
      case 'dance':
        if (tick('note', 0.32)) this.spawn('note', pose.x + (Math.random() - 0.5) * 20, pose.y - 18, { vx: (Math.random() - 0.5) * 8, vy: -16, life: 1.3 });
        break;
      case 'celebrate':
      case 'evolve':
        if (tick('confetti', 0.14)) {
          this.spawn('confetti', pose.x + (Math.random() - 0.5) * 22, pose.y - 24, {
            vx: (Math.random() - 0.5) * 22,
            vy: -10 - Math.random() * 14,
            gravity: 34,
            life: 1.1 + Math.random() * 0.6,
            color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
          });
        }
        break;
      case 'eat':
        if (tick('crumb', 0.34)) this.spawn('crumb', pose.x + 1, pose.y - 13, { vx: (Math.random() - 0.5) * 10, vy: 8, gravity: 30, life: 0.5 });
        break;
      case 'panic':
        if (tick('sweat', 0.45)) this.spawn('sweat', pose.x + 8, pose.y - 20, { vx: 4, vy: 12, gravity: 16, life: 0.8 });
        break;
      case 'excited':
        if (tick('spark', 0.4)) this.spawn('sparkle', pose.x + (Math.random() - 0.5) * 16, pose.y - 22, { vy: -8, life: 0.8 });
        break;
      case 'walk':
        if (tick('dust', 0.28)) this.spawn('dust', pose.x - pose.facing * 4, pose.y - 1, { vx: -pose.facing * 4, vy: -2, life: 0.4 });
        break;
      default:
        break;
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.kind === 'heart' || p.kind === 'zzz') p.x += Math.sin((p.max - p.life) * 4 + p.seed) * 6 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.particles.length > 90) this.particles = this.particles.slice(-90);
  }

  draw(ctx) {
    for (const p of this.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.save();
      ctx.globalAlpha = alpha;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      switch (p.kind) {
        case 'heart':
          ctx.fillStyle = '#ff9fb2';
          ctx.fillRect(x, y, 1, 2);
          ctx.fillRect(x + 2, y, 1, 2);
          ctx.fillRect(x, y + 1, 3, 1);
          ctx.fillRect(x + 1, y + 2, 1, 1);
          break;
        case 'zzz':
          drawText(ctx, 'Z', x, y, { color: '#b8a1ff', scale: 1 });
          break;
        case 'note':
          drawText(ctx, '♪', x, y, { color: '#ffd166', scale: 1 });
          break;
        case 'sparkle':
          ctx.fillStyle = '#8be9ff';
          ctx.fillRect(x + 1, y, 1, 3);
          ctx.fillRect(x, y + 1, 3, 1);
          break;
        case 'crumb':
          ctx.fillStyle = '#d99b2b';
          ctx.fillRect(x, y, 1, 1);
          break;
        case 'sweat':
          ctx.fillStyle = '#8be9ff';
          ctx.fillRect(x, y, 1, 2);
          break;
        case 'dust':
          ctx.fillStyle = 'rgba(244, 241, 222, 0.3)';
          ctx.fillRect(x, y, 1, 1);
          break;
        case 'confetti':
          ctx.fillStyle = p.color ?? '#ffd166';
          ctx.fillRect(x, y, 1, 2);
          break;
        default:
          break;
      }
      ctx.restore();
    }
  }
}
