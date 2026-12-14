// Event schema shared by the WebView game and the local gateway.
import { EVENT_TYPES } from './constants.js';

export const EVENT_SOURCES = ['github', 'agent', 'local', 'demo', 'webhook', 'portal'];

function randomId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function makeEvent({
  id,
  type,
  source = 'local',
  timestamp = new Date().toISOString(),
  repository,
  message,
  metadata = {},
} = {}) {
  return {
    id: id ?? randomId(),
    type,
    source,
    timestamp,
    ...(repository ? { repository } : {}),
    ...(message ? { message } : {}),
    metadata: metadata ?? {},
  };
}

export function validateEvent(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['Event must be a JSON object.'] };
  }
  if (typeof input.id !== 'string' || input.id.length < 1 || input.id.length > 200) {
    errors.push('id must be a string of 1-200 characters.');
  }
  if (!EVENT_TYPES.includes(input.type)) {
    errors.push(`type must be one of: ${EVENT_TYPES.join(', ')}.`);
  }
  if (input.source !== undefined && !EVENT_SOURCES.includes(input.source)) {
    errors.push(`source must be one of: ${EVENT_SOURCES.join(', ')}.`);
  }
  if (input.timestamp !== undefined && Number.isNaN(Date.parse(input.timestamp))) {
    errors.push('timestamp must be an ISO date string.');
  }
  if (input.repository !== undefined && typeof input.repository !== 'string') {
    errors.push('repository must be a string.');
  }
  if (input.repository && input.repository.length > 140) {
    errors.push('repository is too long.');
  }
  if (input.message !== undefined && typeof input.message !== 'string') {
    errors.push('message must be a string.');
  }
  if (input.message && input.message.length > 500) {
    errors.push('message is too long (max 500).');
  }
  if (input.metadata !== undefined) {
    if (typeof input.metadata !== 'object' || input.metadata === null || Array.isArray(input.metadata)) {
      errors.push('metadata must be an object.');
    } else if (JSON.stringify(input.metadata).length > 4000) {
      errors.push('metadata is too large (max 4 KB).');
    }
  }
  return { ok: errors.length === 0, errors };
}

export function normalizeEvent(input, { now = Date.now() } = {}) {
  const check = validateEvent(input);
  if (!check.ok) {
    const err = new Error(`Invalid event: ${check.errors.join(' ')}`);
    err.statusCode = 400;
    throw err;
  }
  return {
    id: input.id,
    type: input.type,
    source: input.source ?? 'local',
    timestamp: input.timestamp ?? new Date(now).toISOString(),
    ...(input.repository ? { repository: input.repository } : {}),
    ...(input.message ? { message: String(input.message).slice(0, 500) } : {}),
    metadata: input.metadata ?? {},
  };
}
