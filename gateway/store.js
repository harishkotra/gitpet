import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MAX_EVENTS = 500;
const MAX_PROCESSED = 5000;

/**
 * Append-only event log with id dedupe and a monotonic sequence number.
 * Persisted as a single JSON file (small enough for the local gateway).
 */
export class EventStore {
  constructor({ file }) {
    this.file = file;
    this.data = {
      seq: 0,
      instanceId: null,
      events: [],
      processed: {},
      meta: {},
    };
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.file)) {
        const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
        this.data = {
          seq: Number.isFinite(parsed.seq) ? parsed.seq : 0,
          instanceId: parsed.instanceId ?? null,
          events: Array.isArray(parsed.events) ? parsed.events : [],
          processed: parsed.processed && typeof parsed.processed === 'object' ? parsed.processed : {},
          meta: parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {},
        };
      }
    } catch (err) {
      console.warn(`[store] could not read ${this.file}: ${err.message}. Starting fresh.`);
    }
    if (!this.data.instanceId) {
      this.data.instanceId = crypto.randomUUID();
      this.save();
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }

  get instanceId() {
    return this.data.instanceId;
  }

  get seq() {
    return this.data.seq;
  }

  has(id) {
    return Object.prototype.hasOwnProperty.call(this.data.processed, id);
  }

  /** Append many events at once; duplicates are skipped. Returns the new events. */
  appendMany(events) {
    const added = [];
    for (const event of events) {
      if (this.has(event.id)) continue;
      this.data.seq += 1;
      const stored = { ...event, seq: this.data.seq };
      this.data.events.push(stored);
      this.data.processed[event.id] = Date.now();
      added.push(stored);
    }
    if (added.length) {
      // Bound both the log and the dedupe index.
      if (this.data.events.length > MAX_EVENTS) {
        this.data.events = this.data.events.slice(-MAX_EVENTS);
      }
      const ids = Object.keys(this.data.processed);
      if (ids.length > MAX_PROCESSED) {
        for (const id of ids.slice(0, ids.length - MAX_PROCESSED)) delete this.data.processed[id];
      }
      this.save();
    }
    return added;
  }

  append(event) {
    return this.appendMany([event])[0] ?? null;
  }

  listAfter(seq = 0) {
    return this.data.events.filter((e) => e.seq > seq);
  }

  getMeta(key) {
    return this.data.meta[key];
  }

  setMeta(key, value) {
    this.data.meta[key] = value;
    this.save();
  }
}
