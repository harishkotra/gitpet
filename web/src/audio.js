// Tiny WebAudio bleeps. Created lazily on the first user gesture.
export class Sound {
  constructor({ muted = false } = {}) {
    this.muted = muted;
    this.ctx = null;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Ctx) return null;
    try {
      this.ctx = new Ctx();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  tone(freq, duration = 0.08, { type = 'square', volume = 0.025, delay = 0, slide = 0 } = {}) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.linearRampToValueAtTime(Math.max(40, freq + slide), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  chirp() {
    this.tone(520, 0.06, { slide: 180 });
    this.tone(760, 0.05, { delay: 0.06, slide: 120 });
  }

  eat() {
    this.tone(240, 0.05);
    this.tone(200, 0.05, { delay: 0.06 });
  }

  happy() {
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.09, { delay: i * 0.08, type: 'triangle', volume: 0.03 }));
  }

  sad() {
    [330, 262, 196].forEach((f, i) => this.tone(f, 0.12, { delay: i * 0.1, type: 'sawtooth', volume: 0.02 }));
  }

  pop() {
    this.tone(880, 0.04, { type: 'triangle' });
  }

  forEvent(type) {
    if (['pr_merged', 'deploy_success', 'release'].includes(type)) this.happy();
    else if (['build_failed', 'tests_failed'].includes(type)) this.sad();
    else if (type === 'commit') this.eat();
    else this.pop();
  }
}
