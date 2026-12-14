#!/usr/bin/env node
// Local CLI for the GitPet event gateway.
//   node gateway/cli.js send commit --message "fix: CORS" --repo me/app
//   node gateway/cli.js demo
//   node gateway/cli.js poll
import { getConfig, loadEnv } from './config.js';
import { makeEvent } from '../shared/events.js';
import { EVENT_TYPES, EVENT_META } from '../shared/constants.js';

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) flags[key] = true;
      else {
        flags[key] = next;
        i += 1;
      }
    } else positional.push(arg);
  }
  return { positional, flags };
}

function usage() {
  console.log(`GitPet event CLI

  node gateway/cli.js send <type> [--message "..."] [--repo owner/name] [--id id]
  node gateway/cli.js demo [--fast]
  node gateway/cli.js github-user <username>
  node gateway/cli.js poll
  node gateway/cli.js health

Event types:
  ${EVENT_TYPES.join(', ')}

The gateway must be running: npm start`);
}

function baseUrl(flags) {
  if (flags.url) return String(flags.url).replace(/\/$/, '');
  if (process.env.GITPET_URL) return process.env.GITPET_URL.replace(/\/$/, '');
  const config = getConfig();
  return `http://${config.host}:${config.port}`;
}

async function post(flags, pathname, body) {
  const config = getConfig();
  const headers = { 'content-type': 'application/json' };
  if (config.token) headers.authorization = `Bearer ${config.token}`;
  const res = await fetch(`${baseUrl(flags)}${pathname}`, {
    method: 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${res.status} ${data.error ?? text}`);
  }
  return data;
}

async function deliver(flags, event) {
  const result = await post(flags, '/api/events', event);
  const meta = EVENT_META[event.type];
  const tag = result.duplicate ? 'duplicate (no reward)' : `delivered ${meta?.emoji ?? ''} ${event.type}`;
  console.log(`  ${tag}${event.message ? ` - ${event.message}` : ''}`);
  return result;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  loadEnv();
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const [command, type] = positional;

  if (!command || command === 'help' || flags.help) return usage();

  if (command === 'send') {
    if (!type) throw new Error('Missing event type. Try: send commit');
    if (!EVENT_TYPES.includes(type)) throw new Error(`Unknown type "${type}". One of: ${EVENT_TYPES.join(', ')}`);
    const event = makeEvent({
      id: flags.id,
      type,
      source: flags.source ?? 'local',
      repository: flags.repo,
      message: typeof flags.message === 'string' ? flags.message : undefined,
    });
    await deliver(flags, event);
    return;
  }

  if (command === 'demo') {
    const delay = flags.fast ? 250 : 1400;
    const events = [
      { type: 'commit', message: 'fix: CORS headers on the profile endpoint' },
      { type: 'commit', message: 'test: add retry coverage' },
      { type: 'push', message: 'Pushed 2 commits to main' },
      { type: 'build_failed', message: 'CI failed: flaky snapshot test' },
      { type: 'bug_fixed', message: 'Fixed the flaky retry test' },
      { type: 'pr_merged', message: 'Merged PR #42: offline mode' },
      { type: 'deploy_success', message: 'Deployed staging successfully' },
      { type: 'star', message: 'Someone starred the repository' },
    ];
    console.log(`Sending a labeled demo sequence to ${baseUrl(flags)} ...`);
    for (const item of events) {
      await deliver(flags, makeEvent({ ...item, source: 'demo', repository: 'demo/focus-buddy' }));
      await sleep(delay);
    }
    console.log('Demo sequence sent. Watch the Portal (or the browser tab).');
    return;
  }

  if (command === 'github-user') {
    const username = positional[1] ?? '';
    const result = await post(flags, '/api/github/user', { username });
    console.log(result.message ?? `GitHub user: ${result.user ?? 'none'}`);
    return;
  }

  if (command === 'poll') {
    const result = await post(flags, '/api/github/poll');
    console.log(`Polled GitHub: ${result.newEvents} new event(s), seq=${result.seq}`);
    if (result.errors?.length) console.warn(result.errors);
    return;
  }

  if (command === 'health') {
    const res = await fetch(`${baseUrl(flags)}/api/health`);
    console.log(JSON.stringify(await res.json(), null, 2));
    return;
  }

  throw new Error(`Unknown command "${command}".`);
}

main().catch((err) => {
  console.error(`gitpet: ${err.message}`);
  process.exitCode = 1;
});
