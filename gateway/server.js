import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getConfig, loadEnv } from './config.js';
import { EventStore } from './store.js';
import { GitHubPoller } from './github.js';
import { normalizeEvent } from '../shared/events.js';
import { MODEL_REGISTRY, findModel, publicModel } from '../shared/models.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB_DIR = path.join(ROOT, 'web');
const SHARED_DIR = path.join(ROOT, 'shared');
const MAX_BODY = 64 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(data),
  });
  res.end(data);
}

function cors(res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('access-control-allow-headers', 'Content-Type, Authorization, X-GitPet-Token');
  res.setHeader('access-control-max-age', '600');
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function authorized(req, token) {
  if (!token) return true; // explicit dev mode
  const header = req.headers.authorization ?? '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
  const alt = req.headers['x-gitpet-token'] ?? '';
  return safeEqual(bearer, token) || safeEqual(alt, token);
}

export function normalizeRepo(value) {
  const raw = String(value ?? '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  const repo = `${parts[0]}/${parts[1]}`;
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) ? repo : null;
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) {
      const err = new Error('Request body too large.');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function serveStatic(req, res, pathname) {
  let base;
  let rel;
  if (pathname === '/' || pathname === '/index.html') {
    base = WEB_DIR;
    rel = 'index.html';
  } else if (pathname === '/styles.css') {
    base = WEB_DIR;
    rel = 'styles.css';
  } else if (pathname === '/manifest.webmanifest' || pathname === '/icon.svg') {
    base = WEB_DIR;
    rel = pathname.slice(1);
  } else if (pathname.startsWith('/src/')) {
    base = WEB_DIR;
    rel = pathname.slice(1);
  } else if (pathname.startsWith('/shared/')) {
    base = SHARED_DIR;
    rel = pathname.slice('/shared/'.length);
  } else if (pathname === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  } else {
    json(res, 404, { error: 'Not found' });
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(rel);
  } catch {
    json(res, 400, { error: 'Bad path' });
    return;
  }
  const resolved = path.resolve(base, decoded);
  if (!resolved.startsWith(base + path.sep)) {
    json(res, 403, { error: 'Forbidden' });
    return;
  }
  try {
    const data = await fs.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'content-type': MIME[ext] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
      'content-length': data.length,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'EISDIR') json(res, 404, { error: 'Not found' });
    else json(res, 500, { error: 'Could not read file' });
  }
}

export function createGatewayServer({ config, store, poller, log = console }) {
  const server = http.createServer(async (req, res) => {
    const started = Date.now();
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = url.pathname;

    try {
      if (pathname.startsWith('/api/')) {
        cors(res);
        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }
      }

      if (pathname === '/api/health' && req.method === 'GET') {
        json(res, 200, {
          ok: true,
          name: 'gitpet-gateway',
          version: '0.1.0',
          instanceId: store.instanceId,
          seq: store.seq,
          tokenRequired: Boolean(config.token),
          github: {
            configured: poller.configured,
            repos: config.github.repos.length,
            user: poller.user || null,
            pollSeconds: config.github.pollSeconds,
          },
        });
        return;
      }

      if (pathname === '/api/events' && req.method === 'GET') {
        const after = Math.max(0, Number.parseInt(url.searchParams.get('after') ?? '0', 10) || 0);
        json(res, 200, {
          events: store.listAfter(after),
          seq: store.seq,
          instanceId: store.instanceId,
        });
        return;
      }

      if (pathname === '/api/events' && req.method === 'POST') {
        if (!authorized(req, config.token)) {
          json(res, 401, { error: 'Unauthorized. Set Authorization: Bearer <GITPET_TOKEN>.' });
          return;
        }
        let parsed;
        try {
          parsed = JSON.parse(await readBody(req));
        } catch {
          json(res, 400, { error: 'Body must be valid JSON.' });
          return;
        }
        let event;
        try {
          event = normalizeEvent({ source: 'agent', ...parsed });
        } catch (err) {
          json(res, 400, { error: err.message });
          return;
        }
        const added = store.append(event);
        if (!added) {
          json(res, 200, { duplicate: true, event: { ...event, seq: null } });
          return;
        }
        json(res, 201, { duplicate: false, event: added });
        return;
      }

      if (pathname === '/api/github' && req.method === 'GET') {
        json(res, 200, {
          user: poller.user || null,
          repos: poller.repos,
          configured: poller.configured,
          pollSeconds: config.github.pollSeconds,
        });
        return;
      }

      // Public username configuration from the game UI. This is not a secret
      // and the gateway is loopback-only; event injection remains token-gated.
      if (pathname === '/api/github/user' && req.method === 'POST') {
        let parsed;
        try {
          parsed = JSON.parse(await readBody(req));
        } catch {
          json(res, 400, { error: 'Body must be valid JSON.' });
          return;
        }
        const username = String(parsed?.username ?? '').trim();
        if (username && !/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(username)) {
          json(res, 400, { error: 'That does not look like a GitHub username.' });
          return;
        }
        store.setMeta('githubUser', username);
        poller.setUser(username);
        json(res, 200, {
          user: poller.user || null,
          configured: poller.configured,
          message: username
            ? `Watching @${username}. Activity arrives on the next gateway poll.`
            : 'GitHub username cleared.',
        });
        return;
      }

      // Repository selection from the Portal. Same trust model as above:
      // loopback-only, public configuration, no secret enters the WebView.
      if (pathname === '/api/github/repos' && req.method === 'POST') {
        let parsed;
        try {
          parsed = JSON.parse(await readBody(req));
        } catch {
          json(res, 400, { error: 'Body must be valid JSON.' });
          return;
        }
        const repo = normalizeRepo(parsed?.repo);
        if (!repo) {
          json(res, 400, { error: 'Use a repository like owner/name or a github.com URL.' });
          return;
        }
        poller.addRepo(repo);
        store.setMeta('githubRepos', poller.repos);
        json(res, 200, {
          repos: poller.repos,
          message: `Connected ${repo}. Activity arrives on the next gateway poll.`,
        });
        return;
      }

      if (pathname === '/api/github/repos' && req.method === 'DELETE') {
        const repo = normalizeRepo(url.searchParams.get('repo'));
        if (!repo) {
          json(res, 400, { error: 'Missing or invalid repo.' });
          return;
        }
        poller.removeRepo(repo);
        store.setMeta('githubRepos', poller.repos);
        json(res, 200, { repos: poller.repos, message: `Disconnected ${repo}.` });
        return;
      }

      if (pathname === '/api/github/poll' && req.method === 'POST') {
        if (!authorized(req, config.token)) {
          json(res, 401, { error: 'Unauthorized.' });
          return;
        }
        if (!poller.configured) {
          json(res, 400, {
            error: 'GitHub polling is not configured. Add a username in the game or set GITHUB_USER / GITHUB_REPOS in .env.',
          });
          return;
        }
        const result = await poller.pollOnce();
        json(res, 200, {
          configured: true,
          newEvents: result.newEvents.length,
          errors: result.errors,
          seq: store.seq,
        });
        return;
      }

      if (pathname === '/api/models' && req.method === 'GET') {
        json(res, 200, {
          device: 'Meta Portal · Android 10 · arm64',
          models: MODEL_REGISTRY.map(publicModel),
        });
        return;
      }

      if (pathname === '/api/models/download' && req.method === 'POST') {
        let parsed;
        try {
          parsed = JSON.parse(await readBody(req));
        } catch {
          json(res, 400, { error: 'Body must be valid JSON.' });
          return;
        }
        const model = findModel(parsed?.id);
        if (!model) {
          json(res, 404, { error: 'Unknown model.' });
          return;
        }
        if (!model.downloadUrl) {
          json(res, 409, {
            error: `No verified on-device build of ${model.name} is published yet. The fallback stays active.`,
            model: publicModel(model),
          });
          return;
        }
        json(res, 200, { downloadUrl: model.downloadUrl, model: publicModel(model) });
        return;
      }

      if (pathname.startsWith('/api/')) {
        json(res, 404, { error: 'Unknown API route.' });
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        json(res, 405, { error: 'Method not allowed.' });
        return;
      }

      await serveStatic(req, res, pathname);
    } catch (err) {
      log.error?.(`[server] ${req.method} ${pathname}: ${err.stack ?? err.message}`);
      if (!res.headersSent) json(res, err.statusCode ?? 500, { error: err.message ?? 'Server error' });
      else res.end();
    } finally {
      if (pathname.startsWith('/api/')) {
        log.log?.(`[api] ${req.method} ${pathname} ${Date.now() - started}ms`);
      }
    }
  });

  return server;
}

export async function startGateway({ config = getConfig(), log = console } = {}) {
  const store = new EventStore({ file: path.join(config.dataDir, 'events.json') });
  const savedRepos = store.getMeta('githubRepos');
  const poller = new GitHubPoller({
    token: config.github.token,
    repos: Array.isArray(savedRepos) ? savedRepos : config.github.repos,
    user: store.getMeta('githubUser') ?? config.github.user,
    store,
    log,
  });
  const server = createGatewayServer({ config, store, poller, log });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.host, resolve);
  });

  log.log?.(`GitPet gateway listening on http://${config.host}:${config.port}`);
  log.log?.(`  data: ${path.join(config.dataDir, 'events.json')}`);
  const githubTargets = [
    poller.user ? `@${poller.user}` : null,
    config.github.repos.length ? `${config.github.repos.length} repo(s)` : null,
  ].filter(Boolean);
  log.log?.(
    `  github: ${githubTargets.length ? `${githubTargets.join(' + ')}, every ${config.github.pollSeconds}s` : 'not configured (demo/local events still work)'}`,
  );
  if (!config.token) {
    log.warn?.('  auth: GITPET_TOKEN is empty - POST /api/events is open on loopback. Set it before sharing the port.');
  }

  let timer = null;
  if (poller.configured) {
    const tick = () =>
      poller.pollOnce().catch((err) => log.warn?.(`[github] poll failed: ${err.message}`));
    timer = setInterval(tick, config.github.pollSeconds * 1000);
    timer.unref?.();
    setTimeout(tick, 1500).unref?.();
  }

  const close = async () => {
    if (timer) clearInterval(timer);
    await new Promise((resolve) => server.close(resolve));
  };

  return { server, store, poller, close, config };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  loadEnv();
  const app = await startGateway();
  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
