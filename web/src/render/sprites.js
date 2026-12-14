// Procedural pixel-art sprites. Everything is drawn as integer rectangles so
// the 320x200 canvas upscales cleanly with image-rendering: pixelated.

const PAL = {
  outline: '#14211f',
  body: '#7fe3b3',
  bodyDark: '#4fbf8c',
  bodyLight: '#b6f5d5',
  belly: '#dcffec',
  pink: '#ff9fb2',
  eye: '#12201e',
  white: '#f7fff9',
  scarf: '#ff7a90',
  gold: '#ffd166',
  goldDark: '#d99b2b',
  cyan: '#8be9ff',
  purple: '#b8a1ff',
  shadow: 'rgba(8, 10, 20, 0.28)',
};

const BODY_ROWS = [
  [-17, -5, 10],
  [-16, -7, 14],
  [-15, -8, 16],
  [-14, -9, 18],
  [-13, -10, 20],
  [-12, -10, 20],
  [-11, -10, 20],
  [-10, -10, 20],
  [-9, -10, 20],
  [-8, -10, 20],
  [-7, -9, 18],
  [-6, -9, 18],
  [-5, -8, 16],
  [-4, -7, 14],
  [-3, -5, 10],
];

const BELLY_ROWS = [
  [-9, -4, 8],
  [-8, -5, 10],
  [-7, -5, 10],
  [-6, -5, 10],
  [-5, -4, 8],
  [-4, -3, 6],
];

function drawEgg(ctx, { x, y, u, t, crack = 0 }) {
  const wobble = Math.sin(t * 5) > 0.7 ? 1 : 0;
  const ox = Math.round(x) + wobble;
  const oy = Math.round(y);
  const rows = [
    [-20, -3, 6],
    [-19, -5, 10],
    [-18, -6, 12],
    [-17, -7, 14],
    [-16, -7, 14],
    [-15, -8, 16],
    [-14, -8, 16],
    [-13, -8, 16],
    [-12, -8, 16],
    [-11, -8, 16],
    [-10, -8, 16],
    [-9, -8, 16],
    [-8, -7, 14],
    [-7, -7, 14],
    [-6, -6, 12],
    [-5, -5, 10],
    [-4, -3, 6],
  ];
  for (const [dy, dx, w] of rows) {
    ctx.fillStyle = PAL.outline;
    ctx.fillRect(ox + (dx - 1) * u, oy + (dy - 1) * u, (w + 2) * u, 3 * u);
  }
  for (const [dy, dx, w] of rows) {
    ctx.fillStyle = '#ffedc9';
    ctx.fillRect(ox + dx * u, oy + dy * u, w * u, u);
  }
  // Mint speckles.
  ctx.fillStyle = PAL.body;
  ctx.fillRect(ox - 3 * u, oy - 14 * u, 3 * u, 2 * u);
  ctx.fillRect(ox + 2 * u, oy - 8 * u, 2 * u, 2 * u);
  ctx.fillRect(ox - 1 * u, oy - 5 * u, 2 * u, 1 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(ox - 4 * u, oy - 17 * u, 3 * u, 2 * u);
  if (crack > 0.3) {
    ctx.fillStyle = PAL.outline;
    ctx.fillRect(ox - 2 * u, oy - 18 * u, u, 3 * u);
    ctx.fillRect(ox - 1 * u, oy - 15 * u, 2 * u, u);
    ctx.fillRect(ox + u, oy - 14 * u, u, 3 * u);
  }
  if (crack > 0.7) {
    ctx.fillRect(ox - 5 * u, oy - 11 * u, 2 * u, u);
    ctx.fillRect(ox - 3 * u, oy - 10 * u, u, 2 * u);
  }
  // Shadow.
  ctx.fillStyle = PAL.shadow;
  ctx.fillRect(ox - 6 * u, oy - u, 12 * u, 2 * u);
}

export function drawPet(ctx, options = {}) {
  const {
    x = 160,
    y = 168,
    u = 1,
    stage = 'baby',
    action = 'idle',
    t = 0,
    facing = 1,
    accessory = null,
    xp = 0,
    mood = 'happy',
  } = options;

  if (stage === 'egg') {
    drawEgg(ctx, { x, y, u, t, crack: Math.min(1, xp / 40) });
    return;
  }

  let bob = 0;
  let sway = 0;
  if (action === 'walk') bob = Math.floor(t * 9) % 2 ? -1 : 0;
  else if (action === 'dance') {
    bob = Math.floor(t * 7) % 2 ? -2 : 0;
    sway = Math.floor(t * 7) % 3 - 1;
  } else if (action === 'celebrate' || action === 'excited' || action === 'evolve') {
    bob = -(Math.floor(t * 6) % 3);
  } else if (action === 'panic') {
    sway = Math.floor(t * 18) % 2 ? 1 : -1;
  } else if (action === 'sleep') {
    bob = 1;
  } else {
    bob = Math.sin(t * 2.6) > 0.55 ? -1 : 0;
  }

  const evolved = stage === 'evolved';
  const ox = Math.round(x) + sway;
  const oy = Math.round(y) + bob;

  // Shadow stays on the floor.
  ctx.fillStyle = PAL.shadow;
  ctx.fillRect(ox - 10 * u, Math.round(y) - u, 20 * u, 2 * u);

  ctx.save();
  ctx.translate(ox, oy);
  if (facing < 0) ctx.scale(-1, 1);

  const p = (dx, dy, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(dx) * u, Math.round(dy) * u, w * u, h * u);
  };

  const sleeping = action === 'sleep';
  const blink = !sleeping && (t % 3.6) > 3.42;
  const happyEyes = action === 'pet' || action === 'eat' || action === 'recover';
  const worried = action === 'panic' || mood === 'worried';

  // Tail (behind body), wags faster when excited.
  const wag = Math.floor(t * (action === 'dance' ? 10 : 4)) % 2;
  const tailY = -10 + wag;
  p(9, tailY + 2, 3, 2, PAL.outline);
  p(11, tailY, 3, 2, PAL.outline);
  p(14, tailY - 1, 2, 3, PAL.outline);
  p(10, tailY + 2, 2, 1, PAL.bodyDark);
  p(12, tailY + 1, 2, 1, PAL.bodyDark);
  if (evolved) p(15, tailY - 3, 2, 3, PAL.bodyDark);

  // Feet.
  const foot = action === 'walk' ? Math.floor(t * 9) % 2 : 0;
  p(-8, -3 + foot, 5, 3, PAL.outline);
  p(3, -3 - foot, 5, 3, PAL.outline);
  p(-7, -2 + foot, 3, 2, PAL.bodyDark);
  p(4, -2 - foot, 3, 2, PAL.bodyDark);

  // Body outline then fill (rows painted top-to-bottom).
  for (const [dy, dx, w] of BODY_ROWS) p(dx - 1, dy, w + 2, 1, PAL.outline);
  for (const [dy, dx, w] of BODY_ROWS) p(dx, dy, w, 1, PAL.body);
  for (const [dy, dx, w] of BELLY_ROWS) p(dx, dy, w, 1, PAL.belly);

  // Ears / leaf nubs.
  p(-9, -20, 4, 4, PAL.outline);
  p(-8, -19, 2, 2, PAL.pink);
  p(5, -20, 4, 4, PAL.outline);
  p(6, -19, 2, 2, PAL.pink);

  // Evolved crest.
  if (evolved) {
    p(-1, -22, 2, 3, PAL.outline);
    p(0, -23, 1, 2, PAL.gold);
    p(-4, -21, 2, 2, PAL.goldDark);
    p(3, -21, 2, 2, PAL.goldDark);
  }

  // Face.
  if (sleeping) {
    p(-6, -11, 3, 1, PAL.eye);
    p(3, -11, 3, 1, PAL.eye);
  } else if (blink) {
    p(-5, -11, 2, 1, PAL.eye);
    p(3, -11, 2, 1, PAL.eye);
  } else if (happyEyes) {
    p(-6, -11, 1, 1, PAL.eye);
    p(-5, -10, 2, 1, PAL.eye);
    p(-4, -11, 1, 1, PAL.eye);
    p(3, -11, 1, 1, PAL.eye);
    p(4, -10, 2, 1, PAL.eye);
    p(5, -11, 1, 1, PAL.eye);
  } else if (worried) {
    p(-5, -12, 2, 3, PAL.eye);
    p(3, -12, 2, 3, PAL.eye);
    p(-7, -14, 3, 1, PAL.outline);
    p(4, -14, 3, 1, PAL.outline);
    p(-4, -12, 1, 1, PAL.white);
    p(4, -12, 1, 1, PAL.white);
  } else {
    p(-5, -12, 2, 3, PAL.eye);
    p(3, -12, 2, 3, PAL.eye);
    p(-4, -12, 1, 1, PAL.white);
    p(4, -12, 1, 1, PAL.white);
  }

  // Mouth.
  if (action === 'eat') {
    p(-1, -8, 3, 2, PAL.eye);
    p(-1, -7, 3, 1, PAL.pink);
  } else if (worried) {
    p(0, -7, 2, 2, PAL.eye);
  } else if (sleeping) {
    p(-1, -7, 3, 1, PAL.eye);
  } else {
    p(-2, -8, 1, 1, PAL.eye);
    p(-1, -7, 3, 1, PAL.eye);
    p(2, -8, 1, 1, PAL.eye);
  }

  // Blush.
  p(-8, -9, 2, 1, PAL.pink);
  p(6, -9, 2, 1, PAL.pink);

  // Accessories.
  if (accessory === 'goggles') {
    p(-8, -16, 16, 2, PAL.outline);
    p(-8, -18, 5, 4, PAL.outline);
    p(3, -18, 5, 4, PAL.outline);
    p(-7, -17, 3, 2, PAL.cyan);
    p(4, -17, 3, 2, PAL.cyan);
    p(-6, -17, 1, 1, PAL.white);
    p(5, -17, 1, 1, PAL.white);
  } else if (accessory === 'crown') {
    p(-5, -25, 10, 2, PAL.gold);
    p(-5, -23, 2, 2, PAL.gold);
    p(-1, -23, 2, 2, PAL.gold);
    p(3, -23, 2, 2, PAL.gold);
    p(-5, -27, 1, 2, PAL.gold);
    p(0, -26, 1, 3, PAL.gold);
    p(4, -27, 1, 2, PAL.gold);
  } else if (accessory === 'star_pin') {
    p(4, -8, 1, 1, PAL.gold);
    p(3, -7, 3, 1, PAL.gold);
    p(2, -6, 1, 1, PAL.gold);
    p(4, -6, 1, 1, PAL.gold);
    p(6, -6, 1, 1, PAL.gold);
  } else if (accessory === 'scarf') {
    p(-9, -5, 18, 2, PAL.scarf);
    p(-7, -3, 3, 4, PAL.scarf);
    p(4, -3, 2, 3, PAL.scarf);
    p(-9, -5, 18, 1, '#ffb3c1');
  }

  ctx.restore();
}

export const PET_PALETTE = PAL;
