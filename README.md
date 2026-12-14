# GitPet

**Your code keeps it alive.**

A cozy, fullscreen virtual pet for a repurposed Meta Portal. It lives in a pixel-art room, reacts to real development activity from GitHub and local coding agents, evolves, collects accessories, and writes a little diary. It never dies, never punishes you for taking a break, and works without any credentials using clearly labeled demo events.

> Launch hook: *I turned an abandoned Facebook Portal into a Tamagotchi that eats my code.*



https://github.com/user-attachments/assets/5cf918eb-fca7-4f8b-a6fd-86227da1645a

<img width="1280" height="800" alt="gitpet-demo-poster" src="https://github.com/user-attachments/assets/9f21fd48-be54-4b7d-b6f5-0ed886a5e9cc" />


---

## What you get

- **A living room** — original procedural pixel art, Canvas 2D, 320×200 logical resolution scaled crisply to 1280×800. Sofa, desk, terminal, window, rug, shelf, plant, food bowl, day/night lighting and a warm lamp.
- **One creature, three stages** — egg → baby → evolved, with idle, walk, eat, sleep, dance, celebrate, panic and recover animations driven by a single animation queue that always returns to idle.
- **Five moods** — happy, excited, neutral, worried, sleepy.
- **Touch-first interaction** — pet the creature, tap the computer for activity, the sofa to nap, the shelf for the collection, the rug to play, the bowl to eat, the window or plant for small reactions.
- **Setup-first interface** — a bottom dock for Setup, Diary, Pet and Play; GitHub username and repository configuration in-app; a Models screen that only enables verified downloads.
- **Persistent state** — XP, stage, mood, energy, fullness, inventory, equipped accessory, event history, diary and gateway cursor survive reloads and restarts via `localStorage`.
- **Anti-spam rewards** — event-id deduplication, per-type cooldowns and daily caps. A repeated commit or a replayed webhook cannot inflate XP.
- **Real event ingestion** — a dependency-free local gateway on your Mac polls GitHub (by username or repository), accepts authenticated local agent events, persists an ordered event log, and serves it to the Portal over `adb reverse`.
- **Honest offline behaviour** — the pet stays fully interactive when the gateway is unreachable, and reconnects without losing or duplicating events.
- **Daily diary + shareable card** — one entry per local calendar day, built only from event counts. Repo names and commit messages are never included in the diary or card.
- **Model adapters with real fallbacks** — Emo (emoji mapping), Shapes (on-device gesture recognizer), Voz (Web Speech when the WebView supports it, command buttons otherwise).

---

## Tech stack

| Layer | What we used | Why |
|---|---|---|
| Game | Vanilla ES modules + Canvas 2D | No build step, runs directly in the Portal WebView |
| Art | Procedural pixel sprites and room drawing | Original assets, crisp at 4× integer scaling |
| State | `localStorage` JSON save | Survives reloads and restarts on a kiosk device |
| Gateway | Node.js 20+ `http`, `fs`, `fetch` | Zero npm dependencies, easy to audit |
| Events | Shared JSON schema + ordered log | Deduplication, cooldowns and daily caps are testable |
| GitHub | REST events API with ETags | Public activity needs only a username |
| Device | Android 10 WebView / Chrome, `adb reverse` | No Google Play Services required |
| Models | Adapter interface + deterministic fallbacks | The game never blocks on model setup |
| Tests | `node:test` | Built in, no test framework dependency |

---

## Quick start (no GitHub credentials)

Requirements: Node.js 20+ (tested on Node 26), any modern browser. No npm dependencies.

```bash
npm start
# open http://127.0.0.1:8787/ on this Mac
```

Tap the **computer** in the room (or the ⚡ button) to open the Activity panel, then tap demo events. Each event is clearly labeled as simulated. The pet reacts immediately.

Useful keyboard shortcuts while testing on desktop:

| Key | Action |
|---|---|
| `1`–`9` | Fire the first nine event types |
| `E` | Activity panel |
| `D` | Diary |
| `P` | Pet details / collection |
| `M` | Mute |
| `Space` | Pet the creature |
| `Esc` | Close panel/card |

You can also send a scripted demo sequence through the gateway:

```bash
npm run demo
```

---

## Project layout

```text
gitpet/
├── web/                      # the game (plain ES modules, no build step)
│   ├── index.html
│   ├── styles.css
│   └── src/
│       ├── main.js           # wiring: state, input, gateway, UI, loop
│       ├── state.js          # XP, evolution, inventory, needs, persistence
│       ├── diary.js          # facts-only diary + card summary
│       ├── petBrain.js       # animation queue + ambient behaviour
│       ├── gateway.js        # event polling with cursor/dedupe
│       ├── audio.js          # tiny WebAudio bleeps
│       ├── adapters/         # Emo / Shapes / Voz (+ fallbacks)
│       ├── render/           # canvas stage, room, sprites, font, effects
│       └── ui/               # HUD, sheet, panels, achievement card
├── gateway/                  # local Mac event service (zero dependencies)
│   ├── server.js             # static game + JSON API
│   ├── github.js             # GitHub event mapping + ETag polling
│   ├── store.js              # ordered, deduped, persisted event log
│   ├── config.js             # .env loading
│   └── cli.js                # send / demo / poll / health
├── shared/                   # vocabulary shared by game and gateway
│   ├── constants.js          # event types, rewards, stages, items
│   ├── events.js             # event schema + validation
│   ├── models.js             # Desert Ant Labs model registry
│   └── rewards.js            # dedupe, cooldown, daily cap
├── android/                  # thin fullscreen WebView kiosk wrapper
├── tests/                    # node:test suites
└── .env.example
```

---

## Architecture

```text
GitHub API / webhooks       Local Mac / coding agent events
          |                            |
          +------------+---------------+
                       |
             Local event gateway (gateway/)
             ordered log · dedupe · auth
                       |
              Pet engine + storage (web/src)
                       |
        +--------------+---------------+
        |                              |
  Model adapters               Canvas 2D renderer
  (optional intelligence)      room · pet · animation
        |                              |
        +--------------+---------------+
                       |
            Meta Portal Android WebView
             touch / audio / microphone
```

The game is served by the gateway at `http://127.0.0.1:8787/`, so the WebView and API share an origin on the Portal after `adb reverse`. The gateway binds to loopback by default and never serves its data directory or `.env`.

### Event flow and guarantees

1. Events are normalized and validated (`id`, `type`, `source`, `timestamp`, optional `repository`, `message`, `metadata`).
2. The gateway rejects an event id it has already persisted. The WebView keeps its own processed-id set too.
3. The WebView remembers `lastSeq`, so reconnects fetch only newer events.
4. XP and item rewards are evaluated separately from reactions: a first-seen event always animates, but cooldown/daily-cap suppression can set its XP to zero.
5. Reactions are queued (max 8, coalesced by type) and always return to idle.

---

## Development events and rewards

| Event | Pet reaction | XP | Cooldown | Daily cap |
|---|---|---:|---:|---:|
| `commit` | Eats a snack | 6 | 20 s | 40 |
| `push` | Excited | 12 | 60 s | 20 |
| `pr_merged` | Dances | 40 | 2 min | 8 |
| `deploy_success` | Celebrates + accessory | 35 | 5 min | 4 |
| `build_failed` | Panics / worried | 0 | – | – |
| `bug_fixed` | Recovers | 20 | 60 s | 10 |
| `new_repo` | Mystery egg | 15 | 2 min | 6 |
| `star` | Gift | 10 | 30 s | 20 |
| `release` | Evolution milestone + crown | 80 | 5 min | 3 |
| `tests_passed` | Cheers | 8 | 45 s | 20 |
| `tests_failed` | Worried | 0 | – | – |
| `task_completed` | Celebrates | 15 | 60 s | 12 |

Rewards are configurable in `shared/constants.js` and per-call overrides in `shared/rewards.js`.

Evolution thresholds: **egg** 0 XP, **baby** 40 XP, **evolved** 220 XP. Evolving grants a scarf. Successful deploys unlock Dev Goggles, releases a crown, stars a pin, new repos a mystery egg.

The creature has no health and cannot die. Energy and fullness drift gently over time and restore with naps and snacks; long absences result in a sleepy, happy-to-see-you pet, never a penalty.

---

## Local gateway

Copy the environment template and edit it:

```bash
cp .env.example .env
```

```bash
npm start                 # gateway + game on http://127.0.0.1:8787
npm run demo              # send a labeled demo sequence
npm run poll              # poll GitHub once (needs GITHUB_REPOS)
```

### API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Instance id, sequence, GitHub config summary |
| `GET` | `/api/github` | Current GitHub username / repository configuration |
| `POST` | `/api/github/user` | Set or clear the GitHub username polled by the gateway |
| `POST` | `/api/github/repos` | Connect a repository (`{"repo":"owner/name"}`) |
| `DELETE` | `/api/github/repos?repo=owner/name` | Disconnect a repository |
| `GET` | `/api/models` | Desert Ant Labs model catalog + device target |
| `POST` | `/api/models/download` | Start a model download when a verified build exists |
| `GET` | `/api/events?after=N` | Ordered events after sequence `N` |
| `POST` | `/api/events` | Ingest an event (token required when `GITPET_TOKEN` is set) |
| `POST` | `/api/github/poll` | Poll GitHub now (token required) |

Example event:

```json
{
  "id": "agent-2026-12-08-001",
  "type": "tests_passed",
  "source": "agent",
  "timestamp": "2026-12-08T12:00:00Z",
  "repository": "owner/repo",
  "message": "auth suite green",
  "metadata": {}
}
```

### Connecting a coding agent

Any tool that can run a shell command can feed the pet. Use unique ids so retries are safe:

```bash
node gateway/cli.js send tests_failed --message "auth suite" --repo owner/repo
node gateway/cli.js send task_completed --message "refactor done"
```

Or POST directly (token stays on the Mac):

```bash
curl -s -X POST http://127.0.0.1:8787/api/events \
  -H 'content-type: application/json' \
  -H "authorization: Bearer $GITPET_TOKEN" \
  -d '{"id":"'"$(uuidgen)"'","type":"pr_merged","source":"agent"}'
```

Suggested mappings for agent hooks (implement only the hooks your tool actually exposes): task started → `push`, tests failed → `tests_failed`, tests passed → `tests_passed`, task completed → `task_completed`, build/deploy evidence → `deploy_success` only when the deployment actually succeeded. Claude Code, Codex and Hermes have different hook systems; this project ships the generic endpoint and CLI rather than claiming per-tool integrations.

---

## GitHub ingestion

### Easiest: a username, no token

On the Portal (or in the browser), tap the **computer** → **GitHub** → type your username → **Save**. The gateway stores the name and polls your public activity. The same value can be set on the host:

```bash
GITHUB_USER=your-login
```

or from the CLI while the gateway runs:

```bash
node gateway/cli.js github-user your-login
```

The username is not a secret and is stored in the gateway data directory. A token is still never sent to the WebView.

### Connecting specific repositories

In the same GitHub section, enter `owner/repo` (or paste a GitHub URL) and tap **Add repo**. Connected repositories are listed with a Remove button. The gateway persists the selection in `gateway/data/events.json` and polls each repository's events on the same interval. The equivalent host configuration is `GITHUB_REPOS=owner/repo,owner/other`.

### Repositories, private activity and higher rate limits

1. Create a **fine-grained personal access token** with read-only access to just the repositories you want to watch (repository metadata, contents, pull requests, issues, actions/deployments as needed).
2. Put it in `.env`:

```bash
GITHUB_TOKEN=github_pat_...
GITHUB_REPOS=owner/repo,owner/other
GITHUB_POLL_SECONDS=60
```

3. Restart `npm start`. The gateway polls repository events and, when `GITHUB_USER` is set, that user's public events too. Public events require no token but are rate-limited; a token raises the limit.

| GitHub event | GitPet event |
|---|---|
| `PushEvent` | `push` + up to 5 `commit` events |
| `PullRequestEvent` closed + merged | `pr_merged` |
| `ReleaseEvent` published | `release` |
| `WatchEvent` started | `star` |
| `CreateEvent` repository | `new_repo` |
| `IssuesEvent` closed with a `bug`/`fix` label | `bug_fixed` |
| `WorkflowRunEvent` failed/timed out | `build_failed` |
| `WorkflowRunEvent` success named test/ci/check | `tests_passed` |
| `DeploymentStatusEvent` success | `deploy_success` |
| `DeploymentStatusEvent` failure/error | `build_failed` |

A successful push is **not** treated as a deployment, and a commit alone is never treated as a bug fix. Webhooks are not implemented; polling is sufficient for a local, loopback-only setup.

---

## Diary and achievement card

Every local calendar day gets one entry, generated from event counts and rewarded items only. It is updated live during the day and frozen once the date rolls over.

> Day 12 of living with my developer. Today they made 7 commits, merged a pull request and shipped a deployment. Something broke, and then they fixed it. I held my breath, then did a little dance. I received Dev Goggles. It goes in the room. Life is good.

The shareable card (`Diary → Achievement card`) renders a 480×300 pixel-art PNG with the pet, stage, mood, day number and counts. It contains **no repository names, commit messages, URLs or usernames**. Save it as a PNG or use the system share sheet when the WebView supports sharing files.

---

## Desert Ant Labs model adapters

The build brief proposed on-device models. This build keeps inference behind small adapters and **does not claim any model integration is working**. Nothing was verified on a Portal.

| Adapter | Status in this build | Fallback behaviour |
|---|---|---|
| **Emo** | Model not bundled | Deterministic commit-message → emoji mapping (fix → 🩹, test → 🧪, perf → ⚡, …) |
| **Shapes** | Model not bundled | Real on-device geometric recognizer for heart / circle / star / line (`web/src/adapters/shapes.js`) |
| **Voz** | Adapter present | Web Speech API press-to-talk when the WebView exposes it; otherwise command buttons. No continuous recording. |
| **Eye / Face / Title / Uhm** | Not integrated | Not required for the MVP |

Before replacing a fallback with a Desert Ant Labs model, verify its current availability, official SDK/API, license, Android API 29 and ARM64 compatibility, input/output formats, and actual performance on the Portal. The adapters are intentionally tiny so that swap is contained.

The in-app **Play → Models** screen reads `shared/models.js` through the gateway. **Download** is enabled only when that registry entry has a verified `downloadUrl`; otherwise the app says the build is not published and keeps the fallback. This replaces the old inert “Check for Installed SDK” behaviour.

---

## Meta Portal deployment

```bash
# on the Mac
npm start
# on the Portal side over USB
adb devices
adb reverse tcp:8787 tcp:8787
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n dev.gitpet/.MainActivity
```

The wrapper is a minimal fullscreen immersive WebView (no Google Play Services, no AndroidX, `minSdk`/`targetSdk` 29), keeps the screen awake, enables DOM storage and loads `http://127.0.0.1:8787/`. It can be pointed elsewhere with `--es url <url>`.

**Not verified in this environment:** no Portal hardware or Android SDK was available here, so the APK was not built or installed, and the game was not performance-tested on the QCS605/Adreno 615 device. The web app was validated in Chromium at 1280×800, and the layout/behaviour was checked through the DOM and canvas exports.

---

## Tests

```bash
npm test
```

39 `node:test` cases cover:

- reward dedupe, cooldowns, daily caps and next-day reset
- event validation and normalization
- GitHub event mapping (push/commits, merged PRs, releases, stars, labelled bugs, workflow failures, deployment evidence, ETags, poll dedupe)
- diary facts, privacy, one-entry-per-day behaviour
- gesture recognition for circle/heart/star/line
- pet state: XP, hatching, duplicates, accessory unlocks, evolution, hydration, gentle absence, equipping
- gateway auth, duplicate POSTs, event feed, static serving and path traversal protection

Additional manual checks performed: gateway → WebView polling end-to-end (XP 47, goggles unlocked, `net: gateway`), duplicate delivery not recorded, and XP/inventory surviving a page reload.

---

## Fork and contribute

1. Fork the repository and clone your fork.
2. No install step is required: `npm test` and `npm start` work with Node 20+.
3. Open `http://127.0.0.1:8787/` and use the demo events while you iterate.
4. Keep the game dependency-free and the gateway dependency-free.
5. Add tests for shared logic, run `npm test`, then open a pull request.

Good places to start:

- `shared/constants.js` for event types, rewards, stages and items
- `shared/rewards.js` for deduplication / cooldown logic
- `web/src/render/` for room and creature art
- `web/src/ui/` for panels and the sheet
- `gateway/github.js` for new GitHub event mappings

Adding a new event type is a small, testable change:

```js
// shared/constants.js
export const EVENT_META = {
  // ...
  review_requested: {
    label: 'Review requested',
    icon: '◎',
    reaction: 'excited',
    mood: 'excited',
    xp: 8,
    cooldownMs: 45_000,
    dailyCap: 20,
    blurb: 'Perks up',
    emoji: '👀',
  },
};
```

```js
// tests/rewards.test.js
const result = evaluateEvent({ id: 'r1', type: 'review_requested' }, createRewardState(now), now);
assert.equal(result.granted, true);
assert.equal(result.meta.reaction, 'excited');
```

Feature ideas that fit the architecture:

- New creature variants (original Python snake, Rust crab, Go gopher-inspired pet)
- More rooms, evolution branches, accessories and seasonal decorations
- A GitHub App flow and an authenticated webhook receiver
- A canvas-rendered HUD fallback for constrained WebViews
- A verified Desert Ant Labs model runtime behind the existing adapters
- QR-code pet profiles (only once public hosting exists)
- More agent hooks and importable diary entries
- Localisation and a settings screen for reward tuning

## Known limitations

- No Desert Ant Labs model runs on-device in this build; the fallbacks are what you see. Portal compatibility and performance are unverified.
- The Android wrapper has not been compiled or tested on a real Portal. Treat it as a starting point.
- GitHub ingestion is polling-only; no webhooks. `deployment_status`, workflow runs and issue labels depend on what your repositories emit and what the token can read.
- Speech recognition availability depends on the Portal WebView; the command buttons always work.
- Diary text is template-based. There is intentionally no LLM dependency.
- History is bounded (240 entries) and the gateway log keeps the last 500 events; the dedupe index keeps 5,000 ids. That is ample for a desk pet but not an analytics system.
- The QR/profile-sharing extension was not built: there is no public hosting, so no QR code is shown.

---

## Security notes

- The gateway binds to `127.0.0.1` by default. Do not expose it to the public internet; the Portal has an old security patch level.
- GitHub tokens live only in the Mac's `.env` (gitignored) and are never sent to the WebView.
- Set `GITPET_TOKEN` before sharing the loopback port with anything else. With it empty, POST is open in dev mode (a warning is printed).
- `.env`, `gateway/data/`, and build outputs are gitignored.
- No continuous audio or camera capture. Voice is explicit press-to-talk; camera features are not part of the MVP.
