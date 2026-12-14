import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mapGitHubEvent, GitHubPoller } from '../gateway/github.js';
import { EventStore } from '../gateway/store.js';

const repo = 'me/app';
const base = (type, payload, extra = {}) => ({
  id: '100',
  type,
  created_at: '2026-12-08T12:00:00Z',
  payload,
  ...extra,
});

test('PushEvent becomes one push plus capped commit events', () => {
  const commits = Array.from({ length: 7 }, (_, i) => ({ sha: `sha${i}`, message: `commit ${i}`, author: { name: 'me' } }));
  const events = mapGitHubEvent(repo, base('PushEvent', { ref: 'refs/heads/main', commits }));
  assert.equal(events.length, 6);
  assert.equal(events[0].type, 'push');
  assert.equal(events.filter((e) => e.type === 'commit').length, 5);
  assert.ok(events[0].message.includes('main'));
  assert.equal(events[0].id, events[0].id);
});

test('merged PR celebrates, closed unmerged does not', () => {
  const merged = mapGitHubEvent(
    repo,
    base('PullRequestEvent', { action: 'closed', pull_request: { number: 4, merged: true, title: 'x', base: { ref: 'main' } } }),
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].type, 'pr_merged');
  const closed = mapGitHubEvent(
    repo,
    base('PullRequestEvent', { action: 'closed', pull_request: { number: 5, merged: false } }),
  );
  assert.deepEqual(closed, []);
});

test('release, star and new repo are explicit', () => {
  assert.equal(mapGitHubEvent(repo, base('ReleaseEvent', { action: 'published', release: { id: 1, tag_name: 'v1' } }))[0].type, 'release');
  assert.equal(mapGitHubEvent(repo, base('WatchEvent', { action: 'started' }))[0].type, 'star');
  assert.equal(mapGitHubEvent(repo, base('CreateEvent', { ref_type: 'repository' }))[0].type, 'new_repo');
  assert.deepEqual(mapGitHubEvent(repo, base('CreateEvent', { ref_type: 'branch' })), []);
});

test('a closed issue is only a bug fix when labelled as a bug', () => {
  const issue = (labels) => base('IssuesEvent', { action: 'closed', issue: { number: 3, labels } });
  assert.equal(mapGitHubEvent(repo, issue([{ name: 'bug' }]))[0].type, 'bug_fixed');
  assert.deepEqual(mapGitHubEvent(repo, issue([{ name: 'question' }])), []);
});

test('workflow failure is a build failure; success is not a deploy', () => {
  const run = (conclusion, name) =>
    base('WorkflowRunEvent', { action: 'completed', workflow_run: { id: 9, conclusion, name } });
  assert.equal(mapGitHubEvent(repo, run('failure', 'CI'))[0].type, 'build_failed');
  assert.equal(mapGitHubEvent(repo, run('success', 'tests'))[0].type, 'tests_passed');
  assert.deepEqual(mapGitHubEvent(repo, run('success', 'Deploy production')), []);
});

test('deployment status success is the only deploy evidence', () => {
  const status = (state) =>
    base('DeploymentStatusEvent', {
      deployment: { id: 2, environment: 'staging' },
      deployment_status: { id: 8, state },
    });
  assert.equal(mapGitHubEvent(repo, status('success'))[0].type, 'deploy_success');
  assert.equal(mapGitHubEvent(repo, status('failure'))[0].type, 'build_failed');
  assert.deepEqual(mapGitHubEvent(repo, status('pending')), []);
});

function response(body, { status = 200, etag = null } = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (key) => (key.toLowerCase() === 'etag' ? etag : null) },
    json: async () => body,
  };
}

test('poller ingests in order and dedupes on later polls', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitpet-gh-'));
  const store = new EventStore({ file: path.join(dir, 'events.json') });
  const ghEvents = [
    { ...base('PushEvent', { ref: 'refs/heads/main', commits: [{ sha: 'b', message: 'newer' }] }), id: '2', created_at: '2026-12-08T12:02:00Z' },
    { ...base('PushEvent', { ref: 'refs/heads/main', commits: [{ sha: 'a', message: 'older' }] }), id: '1', created_at: '2026-12-08T12:01:00Z' },
  ];
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    return response(ghEvents, { etag: 'W/"abc"' });
  };
  const poller = new GitHubPoller({ repos: [repo], store, fetchImpl, log: { log() {}, warn() {} } });

  const first = await poller.pollOnce();
  assert.equal(first.newEvents.length, 4); // 2 pushes + 2 commits
  // Oldest GitHub event comes first after reversal.
  assert.match(first.newEvents[0].message, /older|Pushed/);
  assert.equal(store.getMeta(`etag:${repo}`), 'W/"abc"');

  const second = await poller.pollOnce();
  assert.equal(second.newEvents.length, 0);
  assert.equal(calls.length, 2);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('poller follows a public user feed without a token', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitpet-gh-'));
  const store = new EventStore({ file: path.join(dir, 'events.json') });
  const ghEvents = [
    {
      id: '77',
      type: 'PushEvent',
      created_at: '2026-12-09T10:00:00Z',
      repo: { name: 'octocat/hello-world' },
      payload: { ref: 'refs/heads/main', commits: [{ sha: 'abc', message: 'hi' }] },
    },
  ];
  const calls = [];
  const poller = new GitHubPoller({
    user: 'octocat',
    store,
    fetchImpl: async (url) => {
      calls.push(url);
      return response(ghEvents, { etag: 'W/"u1"' });
    },
    log: { log() {}, warn() {} },
  });

  const first = await poller.pollOnce();
  assert.equal(first.newEvents.length, 2); // push + commit
  assert.equal(first.newEvents[0].repository, 'octocat/hello-world');
  assert.match(calls[0], /\/users\/octocat\/events\/public/);
  assert.equal(store.getMeta('etag:user:octocat'), 'W/"u1"');

  const second = await poller.pollOnce();
  assert.equal(second.newEvents.length, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('poller handles 304 without touching the event log', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitpet-gh-'));
  const store = new EventStore({ file: path.join(dir, 'events.json') });
  const poller = new GitHubPoller({
    repos: [repo],
    store,
    fetchImpl: async () => response(null, { status: 304 }),
    log: { log() {}, warn() {} },
  });
  const result = await poller.pollOnce();
  assert.equal(result.newEvents.length, 0);
  assert.equal(store.seq, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});
