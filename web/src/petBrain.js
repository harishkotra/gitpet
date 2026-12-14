// Animation queue + ambient behaviour. Returns a pose the renderer draws.
import { MAX_QUEUE } from '../../shared/constants.js';

export const SPOTS = {
  bowl: { x: 106, y: 168 },
  rug: { x: 165, y: 168 },
  sofa: { x: 58, y: 147 },
  center: { x: 158, y: 168 },
  window: { x: 198, y: 164 },
};

const ACTIONS = {
  eat: { duration: 2.4, spot: 'bowl', bubble: 'YUM!' },
  excited: { duration: 1.6, bubble: '!' },
  dance: { duration: 3.2, spot: 'rug', bubble: '♪ ♪' },
  celebrate: { duration: 2.8, spot: 'rug', bubble: 'SHIP IT!' },
  panic: { duration: 2.6, bubble: '!!' },
  recover: { duration: 2.0, bubble: 'PHEW' },
  gift: { duration: 2.2, bubble: 'FOR ME?' },
  evolve: { duration: 3.6, spot: 'center', bubble: 'LEVEL UP!' },
  pet: { duration: 1.3, bubble: '♥' },
  play: { duration: 2.4, spot: 'rug', bubble: 'WHEE' },
  sleep: { duration: 9, spot: 'sofa', bubble: 'Z Z Z', ambient: true },
  walk: { duration: 2.8, ambient: true },
  sit: { duration: 5, ambient: true },
  idle: { duration: 3, ambient: true },
};

const WALK_SPEED = 34;

export class PetBrain {
  constructor({ x = SPOTS.center.x, y = SPOTS.center.y, rng = Math.random } = {}) {
    this.x = x;
    this.y = y;
    this.facing = 1;
    this.stage = 'baby';
    this.queue = [];
    this.action = null;
    this.ambientTimer = 0;
    this.nextAmbient = 4 + rng() * 4;
    this.bubble = null;
    this.rng = rng;
    this.startedAt = 0;
    this.actionCount = 0;
  }

  setStage(stage) {
    this.stage = stage;
  }

  goTo(x) {
    if (this.action?.ambient) this.action = null;
    this.queue.push({
      type: 'walk',
      def: ACTIONS.walk,
      bubble: null,
      targetX: Math.max(104, Math.min(212, x)),
    });
  }

  get busyWithReaction() {
    return Boolean(this.action && !this.action.ambient);
  }

  push(type, { bubble, force = false } = {}) {
    const def = ACTIONS[type] ?? ACTIONS.excited;
    if (!force && (this.queue.some((a) => a.type === type) || this.action?.type === type)) {
      return false;
    }
    if (this.queue.length >= MAX_QUEUE) this.queue.shift();
    this.queue.push({ type, def, bubble: bubble ?? def.bubble });
    // Reactions interrupt ambient lounging immediately.
    if (this.action?.ambient) this.action = null;
    return true;
  }

  wake() {
    if (this.action?.type === 'sleep') this.action = null;
  }

  startAction(entry) {
    const spot = entry.def.spot ? SPOTS[entry.def.spot] : null;
    const target = entry.targetX != null ? { x: entry.targetX, y: this.y } : spot;
    this.action = {
      type: entry.type,
      duration: entry.def.duration,
      ambient: Boolean(entry.def.ambient),
      target,
      phase: target ? 'travel' : 'act',
      t: 0,
      travelT: 0,
      bubble: entry.bubble,
      announced: false,
    };
    this.actionCount += 1;
    if (entry.bubble) this.showBubble(entry.bubble);
  }

  showBubble(text, ttl = 1800) {
    this.bubble = { text, ttl: ttl / 1000, max: ttl / 1000 };
  }

  chooseAmbient(energy) {
    if (energy < 20 || this.stage === 'egg') {
      this.push(this.stage === 'egg' ? 'sit' : 'sleep', { force: true });
      return;
    }
    const roll = this.rng();
    if (roll < 0.4) {
      const target = 118 + Math.floor(this.rng() * 85);
      this.queue.push({
        type: 'walk',
        def: ACTIONS.walk,
        bubble: null,
        targetX: target,
      });
    } else if (roll < 0.6) {
      this.push('sit', { force: true });
    } else if (roll < 0.72) {
      this.push('sleep', { force: true });
    } else if (roll < 0.86) {
      this.push('play', { force: true });
    } else {
      this.push('excited', { force: true });
    }
  }

  update(dt, { energy = 80 } = {}) {
    const step = Math.min(Math.max(dt, 0), 0.2);
    if (this.bubble) {
      this.bubble.ttl -= step;
      if (this.bubble.ttl <= 0) this.bubble = null;
    }

    if (!this.action) {
      if (this.queue.length) this.startAction(this.queue.shift());
      else {
        this.ambientTimer += step;
        if (this.ambientTimer >= this.nextAmbient) {
          this.ambientTimer = 0;
          this.nextAmbient = 5 + this.rng() * 6;
          this.chooseAmbient(energy);
        }
      }
    }

    const action = this.action;
    if (!action) return;

    // A queued reaction always wins over ambient behaviour.
    if (action.ambient && this.queue.length) {
      this.action = null;
      return;
    }

    if (action.phase === 'travel' && action.target) {
      action.travelT += step;
      const dx = action.target.x - this.x;
      const dy = action.target.y - this.y;
      if (Math.abs(dx) > 0.6) {
        const move = Math.min(Math.abs(dx), WALK_SPEED * step);
        this.x += Math.sign(dx) * move;
        this.facing = dx > 0 ? 1 : -1;
      }
      if (Math.abs(dy) > 0.6) this.y += Math.sign(dy) * Math.min(Math.abs(dy), 22 * step);
      if (Math.abs(dx) <= 0.6 && Math.abs(dy) <= 0.6) action.phase = 'act';
      if (action.travelT > 7) action.phase = 'act';
      // Ambient walks end when they arrive.
      if (action.type === 'walk' && action.phase === 'act') this.action = null;
      return;
    }

    if (action.phase === 'act' || !action.target) {
      action.phase = 'act';
      action.t += step;
      if (action.t >= action.duration) {
        if (action.type === 'sleep') this.y = SPOTS.center.y;
        this.action = null;
        if (!this.queue.length) this.ambientTimer = 0;
      }
    }
  }

  getPose() {
    const a = this.action;
    return {
      x: this.x,
      y: this.y,
      facing: this.facing,
      action: a?.type ?? 'idle',
      phase: a?.phase ?? 'act',
      t: a?.t ?? 0,
      progress: a ? Math.min(1, a.t / a.duration) : 0,
      ambient: Boolean(a?.ambient),
      bubble: this.bubble,
      actionCount: this.actionCount,
    };
  }
}
