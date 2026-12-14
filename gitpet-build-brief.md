# GitPet — Tamagotchi for Developers

**Your code keeps it alive.**

## Build objective

Build a working, fullscreen virtual pet game for the repurposed Meta Portal. The creature lives in a cozy pixel-art room and grows based on real developer activity from GitHub and optionally local coding agents. It should feel like a living desk pet, not a productivity dashboard.

Prioritize an immediately playable, visually delightful MVP over complex infrastructure. Use the supplied `meta-portal.md` hardware reference when available.

## Core experience

- One animated creature that walks, eats, sleeps, plays, dances and reacts to events.
- A cozy pixel-art room with a miniature computer, furniture and collectible trophies.
- Touch the creature to pet it; tap objects to interact with them.
- Persistent mood, XP, evolution stage, inventory and event history.
- Five moods: happy, excited, neutral, worried and sleepy.
- Three evolution stages: egg, baby and evolved pet.
- Unlock accessories and room decorations by shipping software.
- Rest periods are normal: the creature must never die or punish the owner for taking time off. Avoid rewarding spam commits.

## Development events

| Event | Pet reaction |
|---|---|
| Git commit | Receives food |
| Push to GitHub | Gains XP |
| Pull request merged | Celebrates and dances |
| Successful deployment | Unlocks an accessory |
| Build failure | Panics or looks worried |
| Bug fixed | Recovers health or mood |
| New repository | Receives a mystery egg |
| No activity | Sleeps or plays independently |
| GitHub star received | Receives a gift |
| Release published | Earns an evolution milestone |

Use explicit event evidence for bug fixes, builds and deployments; do not invent activity or infer success from a commit alone. Apply configurable XP rewards, cooldowns and event deduplication so repeated delivery or commit spam cannot inflate rewards. Use a consistent animation queue and return to idle after each reaction.

## Desert Ant Labs integration

Use small, specialized on-device models where they add meaningful interaction. Verify current model availability, official SDK/API, license, Android API 29 and ARM64 compatibility, input/output formats and actual device performance before integrating. The following names and applications are proposed candidates, not verified integration contracts.

| Candidate | Intended experience | Priority |
|---|---|---|
| Emo | Convert commit-message content into emoji-based reactions | MVP candidate |
| Shapes | Recognize drawn hearts, circles and stars for pet interactions | MVP candidate |
| Voz | Enable simple spoken commands, if supported by the model | MVP candidate |
| Eye | React to objects shown to the camera | Later |
| Face | Personalized owner greeting, only with explicit opt-in and local enrollment | Later |
| Title | Generate short diary titles from development activity | Later |
| Uhm | Optional filler-word counting mini-game | Later |

Start with Emo, Shapes and Voz if compatible. Keep inference behind a modular adapter. Run on the Portal where feasible; if unavailable, use deterministic emoji mapping, touch gestures and buttons as fallbacks. A Mac-hosted model is an optional, clearly identified alternative, not on-device inference. Never block the core game on model setup. Do not claim an integration is working until tested. Do not continuously record audio or camera data; use explicit user-triggered interactions.

## Daily diary and memory

Generate one persistent diary entry per local calendar day based on observed events. Start with templates; an LLM is optional later.

Example:

> Day 12 of living with my developer. Today they pushed seven commits. Two builds failed. They finally fixed something called CORS. I received a new sofa. Life is good.

Include only facts supported by events; personality and fictional pet reactions may be playful. Provide a compact diary view and a shareable achievement card without exposing private repository names or commit messages by default.

## Technical architecture

```text
GitHub API / webhooks       Local Mac / coding agent events
          |                            |
          +------------+---------------+
                       |
             Local event gateway
                       |
              Pet engine + storage
                       |
        +--------------+---------------+
        |                              |
  Model adapters               Canvas 2D renderer
  (optional intelligence)      (room, pet, animation)
        |                              |
        +--------------+---------------+
                       |
            Meta Portal Android WebView
             touch / audio / microphone
```

### Portal constraints

- Android 10 / SDK 29, locked and non-rooted; ARM64 Qualcomm QCS605, Adreno 615, approximately 2.7 GiB RAM and 5 GB free storage.
- Landscape 1280 × 800, mdpi, touchscreen; Chromium 131 WebView.
- No Google Play Services. Use standard Android APIs and a thin native bridge only where required.
- Prefer HTML/CSS/TypeScript or JavaScript and Canvas 2D, with lightweight sprite animations. Keep rendering and memory use modest.
- Immersive fullscreen, keep screen awake, kiosk-compatible, large touch targets and dark ambient scenes. Avoid unnecessary continuous CPU/GPU load.
- Camera was previously preview-only; camera frame access is not assumed. Camera features are not MVP blockers.
- Use ADB over USB, optionally `adb reverse tcp:8080 tcp:8080`, or a trusted local network. Re-establish forwarding after disconnects.
- The device has an old OS security patch. Do not expose it directly to the public internet or put GitHub secrets in WebView code.

### Event gateway

Run a lightweight service on the Mac for GitHub polling and local event ingestion. Webhooks may be added when a suitable authenticated receiver exists. Keep tokens on the host, use least-privilege GitHub access and provide `.env.example` without secrets. Support manual demo events before real credentials are configured.

Suggested event schema:

```json
{
  "id": "unique-event-id",
  "type": "push",
  "source": "github",
  "timestamp": "2026-12-08T12:00:00Z",
  "repository": "owner/repo",
  "message": "Optional event description",
  "metadata": {}
}
```

Persist the last processed event IDs, pet state, diary and inventory. LocalStorage or SQLite is sufficient for the initial game. The pet should remain interactive if the host disconnects and reconnect gracefully without replaying rewards.

### Coding agent integration

Expose a small authenticated local event endpoint or CLI for Codex, Claude Code, Hermes and other tools to report events such as task started, tests passed, tests failed and task completed. Implement one generic integration first; do not assume all agents have identical hooks. The pet celebrates successes and dramatically reacts to failures.

## Visual direction

- Cozy pixel-art aesthetic, readable at arm's length, with a full-screen room rather than cards or charts.
- Use original sprite assets and consistent lighting, scale and animation style.
- Include idle loops, walking, eating, sleeping, celebration and worried animations.
- The creature itself is the primary interface; keep settings and diary behind small touch-friendly controls.
- Optional day/night scene transitions and sound effects, with a mute toggle.
- Future creature variants could reference programming languages: Python snake, Rust crab, Go gopher-inspired creature (use original artwork).

## MVP scope and build order

1. Build the animated room, one pet, touch interactions and a simulated event panel for development testing.
2. Implement the state machine, XP, three evolution stages, inventory and persistence.
3. Add GitHub activity ingestion, local event endpoint and reconnect/deduplication behavior.
4. Add the daily diary and shareable achievement cards.
5. Validate Desert Ant Labs model candidates and integrate compatible Emo, Shapes and Voz capabilities incrementally, with fallbacks.
6. Package and deploy to the real Portal; test performance, touch, offline behavior and restart persistence.
7. Optionally add a QR code leading to a read-only pet profile. Only show a QR code if the destination actually works; public hosting is a separate opt-in extension.

## Acceptance criteria

- The game works without GitHub credentials using clearly labeled demo events.
- With configured credentials, actual GitHub events trigger correct pet reactions.
- Sending the same event twice does not award duplicate XP.
- Petting, feeding animations, moods, evolution and inventory work and survive a restart.
- The pet remains usable when disconnected; reconnection does not lose or duplicate recorded events.
- Diary entries reflect actual observed activity, and private information is excluded from shared cards by default.
- Any enabled model integration is tested on its target runtime; unsupported features have usable fallbacks and are documented.
- The APK or chosen kiosk deployment works on the real 1280 × 800 Portal without relying on GMS or root.
- Provide a README with setup, `.env.example`, build/deploy commands, demo controls, supported events, model status and known limitations.

## Future ideas (not required for first playable build)

- Visit other developers' pets and share pet profiles.
- More rooms, evolution branches, accessories and achievements.
- Additional agent integrations and optional vision interactions.
- Optional creative LLM-generated diary dialogue.

## Launch hook

**I turned an abandoned Facebook Portal into a Tamagotchi that eats my code.**

The demo should show the idle creature, a real or explicitly labeled simulated development event, an immediate animated reaction, a touch interaction and a persistent evolution or accessory reward.
