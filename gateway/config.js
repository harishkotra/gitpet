import fs from 'node:fs';
import path from 'node:path';

/** Tiny .env reader so the project stays dependency-free. */
export function parseEnv(text) {
  const out = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

export function loadEnv(file = path.resolve(process.cwd(), '.env')) {
  try {
    if (!fs.existsSync(file)) return {};
    const values = parseEnv(fs.readFileSync(file, 'utf8'));
    for (const [key, value] of Object.entries(values)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
    return values;
  } catch {
    return {};
  }
}

function int(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function getConfig(env = process.env) {
  const repos = String(env.GITHUB_REPOS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    host: env.GITPET_HOST || '127.0.0.1',
    port: int(env.GITPET_PORT, 8787),
    token: env.GITPET_TOKEN || '',
    dataDir: path.resolve(process.cwd(), env.GITPET_DATA_DIR || 'gateway/data'),
    github: {
      token: env.GITHUB_TOKEN || '',
      repos,
      user: (env.GITHUB_USER || '').trim(),
      pollSeconds: Math.max(15, int(env.GITHUB_POLL_SECONDS, 60)),
    },
  };
}
