import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventStore } from '../gateway/store.js';
import { GitHubPoller } from '../gateway/github.js';
import { createGatewayServer } from '../gateway/server.js';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gitpet-gw-'));

test('EventStore persists, orders and dedupes', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'events.json');
  const store = new EventStore({ file });
  const added = store.appendMany([
    { id: 'a', type: 'commit' },
    { id: 'b', type: 'push' },
    { id: 'a', type: 'commit' },
  ]);
  assert.equal(added.length, 2);
  assert.equal(store.seq, 2);

  const reloaded = new EventStore({ file });
  assert.equal(reloaded.seq, 2);
  assert.equal(reloaded.listAfter(1).length, 1);
  assert.equal(reloaded.append({ id: 'a', type: 'commit' }), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('gateway API enforces auth, dedupes and serves the game', async () => {
  const dir = tmpDir();
  const store = new EventStore({ file: path.join(dir, 'events.json') });
  const config = {
    host: '127.0.0.1',
    port: 0,
    token: 'test-token',
    dataDir: dir,
    github: { token: '', repos: [], pollSeconds: 60 },
  };
  const poller = new GitHubPoller({ repos: [], store, log: { log() {}, warn() {} } });
  const server = createGatewayServer({
    config,
    store,
    poller,
    log: { log() {}, warn() {}, error() {} },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const body = { id: 'evt-1', type: 'commit', source: 'agent', message: 'fix: thing' };

  try {
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.ok(health.instanceId);
    assert.equal(health.tokenRequired, true);

    const unauth = await fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(unauth.status, 401);

    const created = await fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer test-token' },
      body: JSON.stringify(body),
    });
    assert.equal(created.status, 201);
    const createdBody = await created.json();
    assert.equal(createdBody.event.seq, 1);

    const duplicate = await fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer test-token' },
      body: JSON.stringify(body),
    });
    assert.equal(duplicate.status, 200);
    assert.equal((await duplicate.json()).duplicate, true);

    const feed = await (await fetch(`${base}/api/events?after=0`)).json();
    assert.equal(feed.events.length, 1);
    assert.equal(feed.seq, 1);
    assert.equal(feed.events[0].id, 'evt-1');

    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /GitPet/i);

    const badUser = await fetch(`${base}/api/github/user`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'not a username!' }),
    });
    assert.equal(badUser.status, 400);

    const goodUser = await fetch(`${base}/api/github/user`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'octocat' }),
    });
    assert.equal(goodUser.status, 200);
    assert.equal((await goodUser.json()).user, 'octocat');

    const githubInfo = await (await fetch(`${base}/api/github`)).json();
    assert.equal(githubInfo.user, 'octocat');
    assert.equal(githubInfo.configured, true);

    const addRepo = await fetch(`${base}/api/github/repos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ repo: 'https://github.com/octocat/Hello-World.git' }),
    });
    assert.equal(addRepo.status, 200);
    assert.deepEqual((await addRepo.json()).repos, ['octocat/Hello-World']);
    const afterAdd = await (await fetch(`${base}/api/github`)).json();
    assert.deepEqual(afterAdd.repos, ['octocat/Hello-World']);

    const removeRepo = await fetch(`${base}/api/github/repos?repo=octocat%2FHello-World`, { method: 'DELETE' });
    assert.equal(removeRepo.status, 200);
    assert.deepEqual((await removeRepo.json()).repos, []);

    const modelCatalog = await (await fetch(`${base}/api/models`)).json();
    assert.ok(modelCatalog.models.length >= 3);
    assert.ok(modelCatalog.models.every((m) => m.available === false));
    const modelDownload = await fetch(`${base}/api/models/download`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'emo' }),
    });
    assert.equal(modelDownload.status, 409);

    const traversal = await fetch(`${base}/src/%2e%2e/%2e%2e/.env`);
    assert.ok([403, 404].includes(traversal.status), `traversal blocked (got ${traversal.status})`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
