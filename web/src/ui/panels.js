// Sheet panels: Activity, Diary, Pet, Play/Intel.
import { EVENT_META, EVENT_TYPES, ITEMS, MOOD_META } from '../../../shared/constants.js';
import { dayNumber, xpProgress } from '../state.js';
import { recognizeShape } from '../adapters/shapes.js';
import { h } from './dom.js';

function eyebrow(text) {
  return h('p', { class: 'eyebrow' }, text);
}

function note(text) {
  return h('p', { class: 'note' }, text);
}

function statusPill(ok, text) {
  return h('span', { class: `pill ${ok ? 'ok' : 'warn'}` }, text);
}

function eventsPanel(ctx) {
  const { state, actions, gatewayStatus } = ctx;
  const grid = h(
    'div',
    { class: 'event-grid' },
    ...EVENT_TYPES.map((type) => {
      const meta = EVENT_META[type];
      return h(
        'button',
        { class: 'event-btn', onclick: () => actions.simulate(type), 'aria-label': `Simulate ${meta.label}` },
        h('span', { class: 'event-icon', 'aria-hidden': 'true' }, meta.emoji),
        h('span', { class: 'event-label' }, meta.label),
        h('span', { class: 'event-blurb' }, meta.blurb),
      );
    }),
  );

  const urlInput = h('input', {
    class: 'text-input',
    type: 'url',
    inputmode: 'url',
    placeholder: 'http://127.0.0.1:8787',
    value: state.settings.gatewayUrl ?? '',
    'aria-label': 'Gateway URL',
  });

  const ghInput = h('input', {
    class: 'text-input',
    placeholder: 'github username',
    value: state.settings.githubUser ?? '',
    'aria-label': 'GitHub username',
  });
  const repoInput = h('input', {
    class: 'text-input',
    placeholder: 'owner/repo or GitHub URL',
    'aria-label': 'Repository to connect',
  });
  const connectedRepos = Array.isArray(state.settings.githubRepos) ? state.settings.githubRepos : [];
  const github = h(
    'div',
    { class: 'block' },
    h(
      'div',
      { class: 'block-head' },
      h('h3', {}, 'GitHub'),
      statusPill(
        Boolean(state.settings.githubUser) || connectedRepos.length > 0,
        state.settings.githubUser ? `@${state.settings.githubUser}` : connectedRepos.length ? `${connectedRepos.length} repo(s)` : 'not set',
      ),
    ),
    note('Add a username for public activity, or connect specific repositories.'),
    h(
      'div',
      { class: 'row' },
      ghInput,
      h('button', { class: 'btn primary', onclick: () => actions.setGithubUser(ghInput.value) }, 'Save'),
    ),
    h(
      'div',
      { class: 'row' },
      repoInput,
      h('button', { class: 'btn', onclick: () => actions.addGithubRepo(repoInput.value) }, 'Add repo'),
    ),
    connectedRepos.length
      ? h(
          'div',
          { class: 'repo-list' },
          ...connectedRepos.map((repo) =>
            h(
              'div',
              { class: 'repo' },
              h('code', {}, repo),
              h('button', { class: 'btn small danger', onclick: () => actions.removeGithubRepo(repo) }, 'Remove'),
            ),
          ),
        )
      : note('No repositories connected yet.'),
    gatewayStatus.online ? null : note('Connect the local gateway below first.'),
    note('No GitHub token is entered on the Portal. Tokens stay on the host in .env.'),
  );

  const gwPill = statusPill(gatewayStatus.online, gatewayStatus.online ? 'connected' : 'offline');
  gwPill.dataset.gatewayStatus = '1';
  const gateway = h(
    'div',
    { class: 'block' },
    h(
      'div',
      { class: 'block-head' },
      h('h3', {}, 'Local event gateway'),
      gwPill,
    ),
    h(
      'div',
      { class: 'row' },
      urlInput,
      h('button', { class: 'btn primary', onclick: () => actions.connectGateway(urlInput.value) }, 'Connect'),
    ),
    note('On the Portal, pair over USB: adb reverse tcp:8787 tcp:8787'),
    gatewayStatus.error ? note(`Last error: ${gatewayStatus.error}`) : null,
    h('button', { class: 'btn small', onclick: () => actions.pollGateway() }, 'Refresh events'),
  );

  const snippet = 'node gateway/cli.js send commit --message "fix: CORS"';
  const agent = h(
    'div',
    { class: 'block' },
    h('h3', {}, 'Feed it from an agent'),
    note('Any local tool can POST an event. Keep the token on the Mac, never in the WebView.'),
    h('pre', { class: 'code' }, snippet),
    h('button', { class: 'btn small', onclick: () => actions.copyText(snippet) }, 'Copy command'),
  );

  return h(
    'div',
    { class: 'panel' },
    h(
      'div',
      { class: 'setup-hero' },
      h('h2', {}, 'Connect your code'),
      note('Add a GitHub username or a repository. Your pet reacts when the gateway on this Mac sees activity.'),
    ),
    eyebrow('DEMO EVENTS'),
    note('Simulated locally. No GitHub credentials needed. Duplicates and spam are rate-limited.'),
    grid,
    github,
    gateway,
    agent,
    note('GitHub polling runs on your Mac gateway. Repo names and commit messages stay on this device.'),
  );
}

function diaryPanel(ctx) {
  const { state, actions } = ctx;
  const entries = state.diary ?? [];
  const [today, ...past] = entries;
  return h(
    'div',
    { class: 'panel' },
    eyebrow('DIARY'),
    today
      ? h(
          'article',
          { class: 'diary-entry today' },
          h('div', { class: 'diary-head' }, h('strong', {}, `Day ${today.day}`), h('span', {}, today.date)),
          h('p', {}, today.text),
        )
      : note('No entry yet. It writes itself from today’s events.'),
    h(
      'div',
      { class: 'row' },
      h('button', { class: 'btn primary', onclick: () => actions.openCard() }, 'Achievement card'),
      h('button', { class: 'btn', onclick: () => actions.rest() }, 'Tuck it in'),
    ),
    past.length
      ? h(
          'div',
          { class: 'diary-past' },
          h('h3', {}, 'Earlier days'),
          ...past.slice(0, 20).map((entry) =>
            h(
              'details',
              { class: 'diary-entry' },
              h('summary', {}, h('strong', {}, `Day ${entry.day}`), h('span', {}, entry.date)),
              h('p', {}, entry.text),
            ),
          ),
        )
      : null,
    note('Entries are built from event counts only. Repository names and commit messages never appear here or on shared cards.'),
  );
}

function stat(label, value) {
  return h('div', { class: 'stat' }, h('span', { class: 'stat-label' }, label), h('strong', {}, value));
}

function bar(label, value, color) {
  return h(
    'div',
    { class: 'stat-bar-wrap' },
    h('div', { class: 'stat-bar-head' }, h('span', {}, label), h('span', {}, `${Math.round(value)}%`)),
    h('div', { class: 'stat-bar' }, h('div', { class: 'stat-fill', style: `width:${Math.round(value)}%;background:${color}` })),
  );
}

function petPanel(ctx) {
  const { state, actions, now } = ctx;
  const progress = xpProgress(state);
  const mood = MOOD_META[state.mood] ?? MOOD_META.neutral;

  const items = Object.entries(ITEMS).map(([id, item]) => {
    const owned = state.inventory.some((entry) => entry.id === id);
    const equipped = state.equipped === id;
    return h(
      'div',
      { class: `item ${owned ? 'owned' : 'locked'}` },
      h('span', { class: 'item-glyph', 'aria-hidden': 'true' }, owned ? item.glyph : '?'),
      h(
        'div',
        { class: 'item-main' },
        h('strong', {}, item.name),
        h('span', { class: 'item-desc' }, owned ? item.desc : 'Locked · keep shipping'),
      ),
      item.kind === 'accessory' && owned
        ? h('button', { class: 'btn small', onclick: () => actions.equip(equipped ? null : id) }, equipped ? 'Unequip' : 'Equip')
        : h('span', { class: 'tag' }, owned ? (item.kind === 'decor' ? 'in room' : 'worn') : 'locked'),
    );
  });

  let armed = false;
  let armTimer = null;
  const resetBtn = h('button', { class: 'btn danger small' }, 'Reset pet…');
  resetBtn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetBtn.textContent = 'Tap again to reset';
      armTimer = setTimeout(() => {
        armed = false;
        resetBtn.textContent = 'Reset pet…';
      }, 2500);
    } else {
      clearTimeout(armTimer);
      actions.reset();
    }
  });

  return h(
    'div',
    { class: 'panel' },
    eyebrow('YOUR PET'),
    h(
      'div',
      { class: 'stat-grid' },
      stat('stage', progress.stage),
      stat('mood', `${mood.emoji} ${mood.label}`),
      stat('xp', String(state.xp)),
      stat('day', String(dayNumber(state, now))),
      stat('events', String(state.stats.eventsApplied)),
      stat('total xp', String(state.stats.totalXp)),
    ),
    h('div', { class: 'xp-line' }, h('span', {}, `Next stage: ${progress.next ? `${progress.next.minXp} XP` : 'maxed'}`)),
    bar('energy', state.energy, '#8be9ff'),
    bar('fullness', state.fullness, '#ffd166'),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => actions.rest() }, 'Let it nap'), resetBtn),
    h('h3', {}, 'Collectibles'),
    h('div', { class: 'items' }, ...items),
    note('Accessories unlock from deploys, releases, stars and evolution. No purchases, no streaks to lose.'),
  );
}

function drawPad(ctx) {
  const canvas = h('canvas', { class: 'draw-pad', width: 240, height: 140, 'aria-label': 'Draw a shape for your pet' });
  const c = canvas.getContext('2d');
  const result = h('span', { class: 'draw-result' }, 'Draw a heart, circle or star');
  let points = [];
  let drawing = false;

  const paint = () => {
    c.fillStyle = '#0d1220';
    c.fillRect(0, 0, 240, 140);
    c.strokeStyle = 'rgba(127, 227, 179, 0.12)';
    c.lineWidth = 1;
    for (let x = 20; x < 240; x += 20) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, 140);
      c.stroke();
    }
    for (let y = 20; y < 140; y += 20) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(240, y);
      c.stroke();
    }
    c.strokeStyle = '#7fe3b3';
    c.lineWidth = 2;
    c.beginPath();
    points.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
    c.stroke();
  };

  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 240,
      y: ((event.clientY - rect.top) / rect.height) * 140,
    };
  };

  canvas.addEventListener('pointerdown', (event) => {
    drawing = true;
    points = [];
    canvas.setPointerCapture?.(event.pointerId);
    points.push(point(event));
    paint();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drawing) return;
    points.push(point(event));
    paint();
  });
  const finish = () => {
    if (!drawing) return;
    drawing = false;
    const shape = recognizeShape(points);
    result.textContent = `${shape.shape} · ${Math.round(shape.confidence * 100)}%`;
    ctx.actions.shape(shape.shape);
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);
  paint();

  return h(
    'div',
    { class: 'block' },
    h('div', { class: 'block-head' }, h('h3', {}, 'Shapes'), statusPill(ctx.adapters.shapes.status !== 'offline', 'on-device') ),
    note('Draw with a finger. The recognizer runs locally; no model download needed.'),
    canvas,
    h(
      'div',
      { class: 'row' },
      result,
      h('button', { class: 'btn small', onclick: () => { points = []; result.textContent = 'Draw a heart, circle or star'; paint(); } }, 'Clear'),
    ),
  );
}

function voiceBlock(ctx) {
  const voz = ctx.adapters.voz;
  const output = h('span', { class: 'draw-result' }, voz.detail);
  return h(
    'div',
    { class: 'block' },
    h('div', { class: 'block-head' }, h('h3', {}, 'Voz'), statusPill(voz.status === 'web-speech', voz.status === 'web-speech' ? 'mic ready' : 'fallback') ),
    h(
      'div',
      { class: 'row' },
      h(
        'button',
        {
          class: 'btn',
          disabled: voz.status !== 'web-speech',
          onclick: () => {
            output.textContent = 'listening…';
            ctx.actions.startVoice((text) => {
              output.textContent = text ? `heard: “${text}”` : 'nothing heard';
            });
          },
        },
        'Press to talk',
      ),
      ...voz.commands.map((cmd) => h('button', { class: 'btn small', onclick: () => ctx.actions.voice(cmd) }, cmd)),
    ),
    output,
    note('Explicit press only. No continuous listening, no recording saved.'),
  );
}

function emoBlock(ctx) {
  const input = h('input', { class: 'text-input', placeholder: 'fix: CORS headers', 'aria-label': 'Commit message for Emo' });
  const output = h('span', { class: 'emoji-out', 'aria-live': 'polite' }, '💬');
  return h(
    'div',
    { class: 'block' },
    h('div', { class: 'block-head' }, h('h3', {}, 'Emo'), statusPill(ctx.adapters.emo.status !== 'offline', 'fallback') ),
    h(
      'div',
      { class: 'row' },
      input,
      h('button', { class: 'btn small', onclick: () => { output.textContent = ctx.adapters.emo.react(input.value).emoji; } }, 'React'),
      output,
    ),
    note('Deterministic message → emoji mapping. The Desert Ant Labs model is not bundled or verified on this device.'),
  );
}

function settingsBlock(ctx) {
  const { state, actions } = ctx;
  const lamp = h(
    'select',
    {
      class: 'text-input',
      'aria-label': 'Lamp mode',
      onchange: (event) => actions.setLamp(event.target.value),
    },
    ...['auto', 'on', 'off'].map((value) =>
      h('option', { value, selected: (state.settings.lamp ?? 'auto') === value }, `lamp: ${value}`),
    ),
  );
  return h(
    'div',
    { class: 'block' },
    h('h3', {}, 'Settings'),
    h(
      'div',
      { class: 'row' },
      h(
        'button',
        { class: 'btn', onclick: () => actions.setMuted(!state.settings.muted) },
        state.settings.muted ? 'Unmute' : 'Mute',
      ),
      lamp,
    ),
    note('Day and night follow the Portal clock. The lamp is decorative.'),
  );
}

function modelsBlock(ctx) {
  const models = ctx.models;
  const anyAvailable = models?.some((m) => m.available);
  return h(
    'div',
    { class: 'block' },
    h('div', { class: 'block-head' }, h('h3', {}, 'Models'), statusPill(anyAvailable, anyAvailable ? 'download available' : 'fallbacks active')),
    note('Desert Ant Labs models are optional. Only verified builds for this device can be downloaded.'),
    models
      ? h(
          'div',
          { class: 'model-list' },
          ...models.map((model) =>
            h(
              'div',
              { class: 'model' },
              h(
                'div',
                { class: 'model-head' },
                h('strong', {}, model.name),
                statusPill(model.available, model.available ? 'downloadable' : model.verified ? 'verified' : 'not published'),
              ),
              h('p', {}, model.purpose),
              h('p', {}, `Fallback: ${model.fallback}`),
              h(
                'button',
                {
                  class: 'btn small',
                  disabled: !model.available,
                  onclick: () => ctx.actions.downloadModel(model.id),
                },
                model.available ? 'Download' : 'Download unavailable',
              ),
            ),
          ),
        )
      : note('Checking the catalog…'),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => ctx.actions.checkModels() }, 'Check for models')),
    ctx.modelNotice ? note(ctx.modelNotice) : null,
  );
}

function intelPanel(ctx) {
  const { adapters } = ctx;
  return h(
    'div',
    { class: 'panel' },
    eyebrow('PLAY & INTELLIGENCE'),
    drawPad(ctx),
    voiceBlock(ctx),
    emoBlock(ctx),
    settingsBlock(ctx),
    modelsBlock(ctx),
    h(
      'div',
      { class: 'credits' },
      note('GitPet · original pixel art · Canvas 2D · no Google Play Services required'),
      h(
        'p',
        {},
        'Built by ',
        h('a', { href: 'https://harishkotra.me', target: '_blank', rel: 'noopener' }, 'Harish Kotra'),
        ' · ',
        h('a', { href: 'https://dailybuild.xyz', target: '_blank', rel: 'noopener' }, 'Checkout my other builds'),
      ),
    ),
  );
}

export function renderPanel(tab, ctx) {
  switch (tab) {
    case 'diary':
      return diaryPanel(ctx);
    case 'pet':
      return petPanel(ctx);
    case 'intel':
      return intelPanel(ctx);
    case 'events':
    default:
      return eventsPanel(ctx);
  }
}
