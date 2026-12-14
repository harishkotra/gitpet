import { normalizeEvent } from '../shared/events.js';

const MAX_COMMITS_PER_PUSH = 5;

function short(text, max = 160) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/**
 * Map one GitHub repository event into zero or more GitPet events.
 * Pure and exported for tests. Explicit evidence only: a successful push is
 * not a deployment, a closed issue is only a bug fix when labelled as one.
 */
export function mapGitHubEvent(repo, gh, { maxCommits = MAX_COMMITS_PER_PUSH } = {}) {
  if (!gh || !gh.type) return [];
  const timestamp = gh.created_at ?? new Date().toISOString();
  const baseId = `gh:${repo}:${gh.id}`;
  const common = { source: 'github', timestamp, repository: repo };
  const payload = gh.payload ?? {};

  switch (gh.type) {
    case 'PushEvent': {
      const commits = Array.isArray(payload.commits) ? payload.commits : [];
      const branch = String(payload.ref ?? '').replace('refs/heads/', '') || 'branch';
      const out = [
        {
          ...common,
          id: `${baseId}:push`,
          type: 'push',
          message: `Pushed to ${branch} (${commits.length} commit${commits.length === 1 ? '' : 's'})`,
          metadata: { ref: payload.ref, head: payload.head, size: payload.size },
        },
      ];
      commits.slice(0, maxCommits).forEach((commit) => {
        if (!commit?.sha) return;
        out.push({
          ...common,
          id: `${baseId}:commit:${commit.sha}`,
          type: 'commit',
          message: short(commit.message, 120),
          metadata: { sha: commit.sha, author: commit.author?.name ?? null },
        });
      });
      return out;
    }
    case 'PullRequestEvent': {
      const pr = payload.pull_request ?? {};
      if (gh.payload?.action === 'closed' && pr.merged) {
        return [
          {
            ...common,
            id: `${baseId}:pr:${pr.number}`,
            type: 'pr_merged',
            message: short(`Merged PR #${pr.number}: ${pr.title ?? ''}`),
            metadata: { number: pr.number, base: pr.base?.ref ?? null },
          },
        ];
      }
      return [];
    }
    case 'ReleaseEvent': {
      if (payload.action !== 'published') return [];
      return [
        {
          ...common,
          id: `${baseId}:release:${payload.release?.id ?? 'x'}`,
          type: 'release',
          message: short(`Release ${payload.release?.tag_name ?? ''} published`),
          metadata: { tag: payload.release?.tag_name ?? null },
        },
      ];
    }
    case 'WatchEvent': {
      if (payload.action !== 'started') return [];
      return [
        {
          ...common,
          id: `${baseId}:star`,
          type: 'star',
          message: 'Someone starred the repository',
          metadata: {},
        },
      ];
    }
    case 'CreateEvent': {
      if (payload.ref_type !== 'repository') return [];
      return [
        {
          ...common,
          id: `${baseId}:repo`,
          type: 'new_repo',
          message: 'New repository created',
          metadata: {},
        },
      ];
    }
    case 'IssuesEvent': {
      if (payload.action !== 'closed') return [];
      const issue = payload.issue ?? {};
      const labels = (issue.labels ?? []).map((l) => (typeof l === 'string' ? l : l?.name ?? ''));
      const looksLikeBug = labels.some((l) => /bug|fix/i.test(l));
      if (!looksLikeBug) return [];
      return [
        {
          ...common,
          id: `${baseId}:issue:${issue.number}`,
          type: 'bug_fixed',
          message: short(`Issue #${issue.number} closed with a bug label`),
          metadata: { number: issue.number, labels },
        },
      ];
    }
    case 'WorkflowRunEvent': {
      const run = payload.workflow_run ?? {};
      if (payload.action !== 'completed') return [];
      if (['failure', 'timed_out'].includes(run.conclusion)) {
        return [
          {
            ...common,
            id: `${baseId}:workflow:${run.id}:failed`,
            type: 'build_failed',
            message: short(`Workflow failed: ${run.name ?? 'workflow'}`),
            metadata: { workflow: run.name ?? null, conclusion: run.conclusion },
          },
        ];
      }
      if (run.conclusion === 'success' && /test|ci|check/i.test(run.name ?? '')) {
        return [
          {
            ...common,
            id: `${baseId}:workflow:${run.id}:passed`,
            type: 'tests_passed',
            message: short(`Workflow passed: ${run.name}`),
            metadata: { workflow: run.name ?? null },
          },
        ];
      }
      return [];
    }
    case 'DeploymentStatusEvent': {
      const status = payload.deployment_status ?? {};
      const deployment = payload.deployment ?? {};
      if (status.state === 'success') {
        return [
          {
            ...common,
            id: `${baseId}:deploy:${deployment.id ?? 'x'}:${status.id ?? 'ok'}`,
            type: 'deploy_success',
            message: short(`Deployed ${deployment.environment ?? 'environment'} successfully`),
            metadata: { environment: deployment.environment ?? null },
          },
        ];
      }
      if (['failure', 'error'].includes(status.state)) {
        return [
          {
            ...common,
            id: `${baseId}:deploy:${deployment.id ?? 'x'}:${status.id ?? 'fail'}`,
            type: 'build_failed',
            message: short(`Deployment failed in ${deployment.environment ?? 'environment'}`),
            metadata: { environment: deployment.environment ?? null, state: status.state },
          },
        ];
      }
      return [];
    }
    default:
      return [];
  }
}

/**
 * Polls GitHub repository or public-user events with ETags and feeds new
 * events into the store. A username needs no token; a token raises rate limits
 * and unlocks private repositories.
 */
export class GitHubPoller {
  constructor({
    token = '',
    repos = [],
    user = '',
    store,
    fetchImpl = globalThis.fetch,
    apiBase = 'https://api.github.com',
    log = console,
    now = () => Date.now(),
  }) {
    this.token = token;
    this.repos = repos;
    this.user = user;
    this.store = store;
    this.fetchImpl = fetchImpl;
    this.apiBase = apiBase;
    this.log = log;
    this.now = now;
    this.busy = false;
  }

  setUser(user) {
    this.user = String(user ?? '').trim();
  }

  setRepos(repos) {
    this.repos = [...new Set((repos ?? []).map((r) => String(r).trim()).filter(Boolean))];
  }

  addRepo(repo) {
    const value = String(repo ?? '').trim();
    if (value && !this.repos.includes(value)) this.repos.push(value);
  }

  removeRepo(repo) {
    this.repos = this.repos.filter((r) => r !== repo);
  }

  get configured() {
    return this.repos.length > 0 || Boolean(this.user);
  }

  async pollOnce() {
    if (this.busy || !this.configured) return { newEvents: [], errors: [] };
    this.busy = true;
    const newEvents = [];
    const errors = [];
    try {
      for (const repo of this.repos) {
        try {
          const events = await this.pollRepo(repo);
          newEvents.push(...events);
        } catch (err) {
          errors.push({ repo, error: err.message });
          this.log.warn?.(`[github] ${repo}: ${err.message}`);
        }
      }
      if (this.user) {
        try {
          const events = await this.pollUser(this.user);
          newEvents.push(...events);
        } catch (err) {
          errors.push({ user: this.user, error: err.message });
          this.log.warn?.(`[github] @${this.user}: ${err.message}`);
        }
      }
    } finally {
      this.busy = false;
    }
    if (newEvents.length) {
      this.log.log?.(`[github] ingested ${newEvents.length} new event(s)`);
    }
    return { newEvents, errors };
  }

  async fetchEvents(etagKey, url) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'gitpet-local-gateway',
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const etag = this.store.getMeta(etagKey);
    if (etag) headers['If-None-Match'] = etag;

    const res = await this.fetchImpl(url, {
      headers,
      signal: AbortSignal.timeout?.(15_000),
    });

    if (res.status === 304) return null;
    if (res.status === 401) throw new Error('GitHub token rejected (401).');
    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers?.get?.('x-ratelimit-remaining');
      const reset = res.headers?.get?.('x-ratelimit-reset');
      throw new Error(
        `GitHub rate limit or permission error (${res.status}, remaining=${remaining ?? '?'}, reset=${reset ?? '?'}).`,
      );
    }
    if (!res.ok) throw new Error(`GitHub responded ${res.status}.`);

    const etagHeader = res.headers?.get?.('etag');
    if (etagHeader) this.store.setMeta(etagKey, etagHeader);

    const payload = await res.json();
    if (!Array.isArray(payload)) throw new Error('Unexpected GitHub response.');
    return payload;
  }

  ingestPayload(payload, mapFn) {
    // GitHub returns newest first; feed the pet in chronological order.
    const mapped = payload
      .slice()
      .reverse()
      .flatMap(mapFn);
    const normalized = mapped.map((event) =>
      normalizeEvent(event, { now: Date.parse(event.timestamp) || this.now() }),
    );
    return this.store.appendMany(normalized);
  }

  async pollRepo(repo) {
    const payload = await this.fetchEvents(
      `etag:${repo}`,
      `${this.apiBase}/repos/${repo}/events?per_page=30`,
    );
    if (!payload) return [];
    return this.ingestPayload(payload, (gh) => mapGitHubEvent(repo, gh));
  }

  async pollUser(user) {
    const payload = await this.fetchEvents(
      `etag:user:${user}`,
      `${this.apiBase}/users/${encodeURIComponent(user)}/events/public?per_page=30`,
    );
    if (!payload) return [];
    return this.ingestPayload(payload, (gh) => mapGitHubEvent(gh.repo?.name ?? user, gh));
  }
}
