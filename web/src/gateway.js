// Polls the local gateway for events. Fails soft: the pet stays playable.
export function normalizeGatewayUrl(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return '';
  const withProto = /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
  return withProto.replace(/\/+$/, '');
}

export function createGatewayClient({
  fetchImpl = globalThis.fetch,
  onEvents = () => {},
  onStatus = () => {},
  onCursor = () => {},
  getCursor = () => ({ lastSeq: 0, instanceId: null }),
  pollMs = 4000,
} = {}) {
  let url = '';
  let timer = null;
  let busy = false;
  let online = false;
  let lastError = null;

  const setOnline = (next, error = null) => {
    if (next === online && error === lastError) return;
    online = next;
    lastError = error;
    onStatus({ online, error, url });
  };

  function configure(nextUrl) {
    url = normalizeGatewayUrl(nextUrl);
    setOnline(false);
    return url;
  }

  async function fetchJson(pathname, init = {}) {
    if (!url) throw new Error('No gateway URL configured');
    const signal = globalThis.AbortSignal?.timeout ? AbortSignal.timeout(3500) : undefined;
    const res = await fetchImpl(`${url}${pathname}`, { ...init, signal });
    if (!res.ok) throw new Error(`Gateway ${res.status}`);
    return res.json();
  }

  async function health() {
    try {
      const data = await fetchJson('/api/health');
      setOnline(true);
      return data;
    } catch (err) {
      setOnline(false, err.message);
      return null;
    }
  }

  async function githubConfig() {
    return fetchJson('/api/github');
  }

  async function setGithubUser(username) {
    return fetchJson('/api/github/user', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username }),
    });
  }

  async function addGithubRepo(repo) {
    return fetchJson('/api/github/repos', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ repo }),
    });
  }

  async function removeGithubRepo(repo) {
    return fetchJson(`/api/github/repos?repo=${encodeURIComponent(repo)}`, { method: 'DELETE' });
  }

  async function models() {
    return fetchJson('/api/models');
  }

  async function downloadModel(id) {
    return fetchJson('/api/models/download', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  }

  async function poll() {
    if (!url || busy) return { events: 0 };
    busy = true;
    try {
      let cursor = { ...getCursor() };
      const data = await fetchJson(`/api/events?after=${Math.max(0, cursor.lastSeq || 0)}`);
      if (data.instanceId && data.instanceId !== cursor.instanceId) {
        // First contact, or the gateway's data was reset: restart from zero but
        // keep processed event ids so rewards are never replayed.
        onCursor({ lastSeq: 0, instanceId: data.instanceId });
        return { events: 0 };
      }
      if (Number.isFinite(data.seq) && data.seq < (cursor.lastSeq || 0)) {
        cursor = { ...cursor, lastSeq: 0 };
        onCursor(cursor);
      }
      const events = Array.isArray(data.events) ? data.events : [];
      if (events.length) {
        await onEvents(events);
        const maxSeq = Math.max(...events.map((e) => e.seq ?? 0), cursor.lastSeq ?? 0);
        onCursor({ ...cursor, lastSeq: maxSeq });
      }
      setOnline(true);
      return { events: events.length };
    } catch (err) {
      setOnline(false, err.message);
      return { events: 0, error: err.message };
    } finally {
      busy = false;
    }
  }

  function start(nextUrl) {
    stop();
    if (nextUrl !== undefined) configure(nextUrl);
    if (!url) return;
    poll();
    timer = setInterval(poll, pollMs);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  return {
    configure,
    start,
    stop,
    poll,
    health,
    githubConfig,
    setGithubUser,
    addGithubRepo,
    removeGithubRepo,
    models,
    downloadModel,
    get url() {
      return url;
    },
    get online() {
      return online;
    },
  };
}
