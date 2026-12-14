// Cozy pixel-art room, drawn at 320x200. Original procedural artwork.
import { drawText } from './font.js';

export const ROOM_OBJECTS = {
  computer: { x: 220, y: 70, w: 88, h: 92, label: 'computer' },
  sofa: { x: 12, y: 108, w: 92, h: 50, label: 'sofa' },
  shelf: { x: 12, y: 22, w: 84, h: 40, label: 'shelf' },
  rug: { x: 110, y: 146, w: 104, h: 44, label: 'rug' },
  bowl: { x: 92, y: 154, w: 30, h: 22, label: 'bowl' },
  window: { x: 200, y: 14, w: 86, h: 60, label: 'window' },
  plant: { x: 186, y: 110, w: 26, h: 40, label: 'plant' },
};

const C = {
  wall: '#171c2e',
  wallStripe: '#1b2238',
  wainscot: '#242b40',
  trim: '#3a3f5c',
  floor: '#2b2130',
  plank: '#332738',
  seam: '#211923',
  rug: '#223b47',
  rugEdge: '#2a9d8f',
  rugWarm: '#e9c46a',
  wood: '#4a3548',
  woodLight: '#5d4358',
  woodDark: '#2e2130',
  sofa: '#5b3a5e',
  sofaLight: '#7b4f7e',
  cushion: '#8e5a8a',
  screen: '#0b1a17',
  green: '#7fe3b3',
  amber: '#ffd166',
  pink: '#ff9fb2',
  cream: '#f4e9d8',
};

const STARS = [
  [214, 24], [226, 38], [238, 22], [252, 32], [266, 20], [274, 42], [246, 50], [220, 52], [262, 54],
];

function has(state, id) {
  return Boolean(state?.inventory?.some((item) => item.id === id));
}

function roundRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y, w - 4, h);
  ctx.fillRect(x, y + 2, w, h - 4);
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
}

function drawWindow(ctx, night) {
  const x = 204;
  const y = 18;
  const w = 78;
  const h = 52;
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
  ctx.fillStyle = C.wood;
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  // Sky
  if (night) {
    ctx.fillStyle = '#0b1024';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1b2347';
    ctx.fillRect(x, y + h - 18, w, 18);
    for (const [sx, sy] of STARS) {
      const twinkle = (Math.floor((sx + sy) / 7) % 2) === 0;
      ctx.fillStyle = twinkle ? '#f4f1de' : '#9fb3c8';
      ctx.fillRect(sx, sy, 1, 1);
    }
    ctx.fillStyle = '#f4e9c8';
    ctx.fillRect(x + 54, y + 10, 10, 10);
    ctx.fillRect(x + 57, y + 8, 5, 14);
    ctx.fillStyle = '#0b1024';
    ctx.fillRect(x + 59, y + 10, 4, 5);
  } else {
    ctx.fillStyle = '#7fb7d9';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#a8d3e8';
    ctx.fillRect(x, y + 30, w, 22);
    ctx.fillStyle = '#ffe6a7';
    ctx.fillRect(x + 52, y + 10, 12, 12);
    ctx.fillStyle = '#f7fbff';
    ctx.fillRect(x + 12, y + 16, 18, 5);
    ctx.fillRect(x + 16, y + 12, 10, 4);
    ctx.fillRect(x + 40, y + 30, 22, 5);
  }
  // Mullions
  ctx.fillStyle = C.wood;
  ctx.fillRect(x + w / 2 - 2, y, 4, h);
  ctx.fillRect(x, y + h / 2 - 2, w, 4);
  // Sill
  ctx.fillStyle = C.woodLight;
  ctx.fillRect(x - 7, y + h + 5, w + 14, 4);
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(x - 7, y + h + 9, w + 14, 2);
}

function drawShelf(ctx, state, now) {
  const x = 16;
  const y = 26;
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(x, y + 26, 76, 4);
  ctx.fillStyle = C.wood;
  ctx.fillRect(x, y + 22, 76, 5);
  ctx.fillStyle = C.woodLight;
  ctx.fillRect(x, y + 22, 76, 1);
  // Brackets
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(x + 5, y + 27, 3, 6);
  ctx.fillRect(x + 68, y + 27, 3, 6);

  // Books always present.
  ctx.fillStyle = '#8e5a8a';
  ctx.fillRect(x + 4, y + 13, 4, 9);
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(x + 9, y + 15, 3, 7);
  ctx.fillStyle = C.amber;
  ctx.fillRect(x + 13, y + 16, 3, 6);

  if (has(state, 'trophy')) {
    ctx.fillStyle = C.amber;
    ctx.fillRect(x + 26, y + 14, 8, 5);
    ctx.fillRect(x + 28, y + 19, 4, 3);
    ctx.fillStyle = '#b57c1d';
    ctx.fillRect(x + 34, y + 15, 2, 3);
    ctx.fillStyle = C.cream;
    ctx.fillRect(x + 27, y + 14, 2, 2);
  }
  if (has(state, 'mystery_egg')) {
    ctx.fillStyle = '#ffedc9';
    ctx.fillRect(x + 44, y + 14, 6, 8);
    ctx.fillRect(x + 45, y + 12, 4, 2);
    ctx.fillStyle = C.green;
    ctx.fillRect(x + 46, y + 16, 2, 1);
    ctx.fillRect(x + 47, y + 19, 2, 1);
  }
  if (has(state, 'star_pin')) {
    ctx.fillStyle = C.amber;
    ctx.fillRect(x + 60, y + 15, 2, 2);
    ctx.fillRect(x + 58, y + 17, 6, 2);
    ctx.fillRect(x + 60, y + 19, 2, 2);
  }
  if (!has(state, 'trophy') && !has(state, 'mystery_egg')) {
    const float = Math.floor(now / 900) % 2;
    ctx.fillStyle = 'rgba(244, 241, 222, 0.18)';
    ctx.fillRect(x + 38, y + 18 + float, 1, 1);
  }
}

function drawSofa(ctx) {
  const x = 16;
  const y = 116;
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(x + 4, y + 38, 5, 6);
  ctx.fillRect(x + 66, y + 38, 5, 6);
  // Back
  roundRect(ctx, x + 4, y - 2, 68, 22, C.sofa);
  roundRect(ctx, x + 2, y + 4, 72, 20, C.sofaLight);
  // Seat
  roundRect(ctx, x + 2, y + 22, 72, 16, C.sofa);
  // Cushions
  ctx.fillStyle = C.cushion;
  ctx.fillRect(x + 10, y + 8, 20, 12);
  ctx.fillRect(x + 36, y + 8, 20, 12);
  ctx.fillStyle = '#a06b9c';
  ctx.fillRect(x + 12, y + 9, 16, 2);
  ctx.fillRect(x + 38, y + 9, 16, 2);
  // Arms
  roundRect(ctx, x - 2, y + 12, 12, 24, C.sofa);
  roundRect(ctx, x + 64, y + 12, 12, 24, C.sofa);
  ctx.fillStyle = C.cushion;
  ctx.fillRect(x - 1, y + 14, 8, 3);
  ctx.fillRect(x + 67, y + 14, 8, 3);
}

function drawDesk(ctx, now) {
  // Desk top
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(218, 118, 92, 5);
  ctx.fillStyle = C.wood;
  ctx.fillRect(218, 114, 92, 5);
  ctx.fillStyle = C.woodLight;
  ctx.fillRect(218, 114, 92, 1);
  // Legs
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(222, 119, 5, 42);
  ctx.fillRect(300, 119, 5, 42);
  ctx.fillRect(222, 156, 5, 5);
  ctx.fillRect(300, 156, 5, 5);

  // Monitor
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(240, 106, 8, 9);
  ctx.fillRect(234, 112, 20, 3);
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(230, 72, 64, 37);
  ctx.fillStyle = '#2f3b4c';
  ctx.fillRect(232, 74, 60, 33);
  ctx.fillStyle = C.screen;
  ctx.fillRect(234, 76, 56, 29);

  // Terminal lines
  const tick = Math.floor(now / 480) % 10;
  const lines = [
    { w: 24, c: C.green },
    { w: 34, c: '#4fbf8c' },
    { w: 16, c: C.amber },
    { w: 40, c: '#4fbf8c' },
    { w: 28, c: C.green },
    { w: 20, c: C.pink },
  ];
  lines.forEach((line, i) => {
    if (i > tick) return;
    ctx.fillStyle = line.c;
    ctx.fillRect(238, 80 + i * 4, line.w, 2);
  });
  const cursorVisible = Math.floor(now / 500) % 2 === 0;
  if (cursorVisible) {
    ctx.fillStyle = C.green;
    ctx.fillRect(238 + (lines[Math.min(tick, 5)].w + 2), 80 + Math.min(tick, 5) * 4, 3, 2);
  }

  // Keyboard + mug
  ctx.fillStyle = '#2f3b4c';
  ctx.fillRect(244, 110, 34, 4);
  ctx.fillStyle = '#46536a';
  ctx.fillRect(246, 110, 30, 1);
  ctx.fillStyle = '#d9d4c7';
  ctx.fillRect(292, 104, 8, 10);
  ctx.fillStyle = '#8b6f5e';
  ctx.fillRect(300, 107, 3, 4);
  ctx.fillStyle = '#4a3548';
  ctx.fillRect(293, 105, 6, 1);
  // Steam
  const steam = Math.floor(now / 700) % 2;
  ctx.fillStyle = 'rgba(244, 241, 222, 0.25)';
  ctx.fillRect(294 + steam, 99, 1, 1);
  ctx.fillRect(296 - steam, 96, 1, 2);
}

function drawRug(ctx) {
  const x = 112;
  const y = 150;
  const w = 100;
  const h = 38;
  roundRect(ctx, x, y, w, h, C.rug);
  ctx.fillStyle = C.rugEdge;
  ctx.fillRect(x + 6, y + 4, w - 12, 2);
  ctx.fillRect(x + 6, y + h - 6, w - 12, 2);
  ctx.fillRect(x + 6, y + 4, 2, h - 8);
  ctx.fillRect(x + w - 8, y + 4, 2, h - 8);
  ctx.fillStyle = C.rugWarm;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(x + 18 + i * 18, y + 14, 8, 2);
    ctx.fillRect(x + 22 + i * 18, y + 20, 4, 2);
  }
  ctx.fillStyle = '#1a2c36';
  ctx.fillRect(x + 10, y + 12, w - 20, 14);
  ctx.fillStyle = C.rugEdge;
  ctx.fillRect(x + 14, y + 16, 6, 6);
  ctx.fillStyle = C.rugWarm;
  ctx.fillRect(x + w - 22, y + 16, 8, 6);
}

function drawBowl(ctx, fullness) {
  ctx.fillStyle = 'rgba(8,10,20,0.3)';
  ctx.fillRect(96, 170, 20, 3);
  ctx.fillStyle = '#b8a1ff';
  ctx.fillRect(96, 160, 20, 3);
  ctx.fillRect(98, 163, 16, 5);
  ctx.fillStyle = '#8e7ad1';
  ctx.fillRect(100, 168, 12, 2);
  if (fullness > 10) {
    ctx.fillStyle = '#d99b2b';
    ctx.fillRect(100, 157, 4, 3);
    ctx.fillRect(105, 156, 4, 4);
    ctx.fillRect(110, 158, 3, 2);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(101, 157, 2, 1);
  }
}

function drawPlant(ctx, extraFern) {
  ctx.fillStyle = '#8b5a3c';
  ctx.fillRect(192, 134, 14, 12);
  ctx.fillStyle = '#a86e49';
  ctx.fillRect(192, 134, 14, 2);
  ctx.fillStyle = '#2a9d8f';
  ctx.fillRect(196, 124, 3, 10);
  ctx.fillRect(190, 128, 8, 3);
  ctx.fillRect(201, 126, 7, 3);
  ctx.fillStyle = '#4fbf8c';
  ctx.fillRect(195, 120, 5, 4);
  ctx.fillRect(189, 126, 5, 2);
  ctx.fillRect(203, 124, 5, 2);
  if (extraFern) {
    ctx.fillStyle = '#3d7a5f';
    ctx.fillRect(186, 140, 5, 6);
    ctx.fillRect(182, 136, 6, 2);
    ctx.fillRect(183, 133, 2, 4);
    ctx.fillRect(188, 134, 2, 4);
  }
}

function drawPoster(ctx) {
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(116, 34, 34, 28);
  ctx.fillStyle = '#222a3d';
  ctx.fillRect(118, 36, 30, 24);
  ctx.fillStyle = C.pink;
  // Pixel heart
  ctx.fillRect(127, 42, 3, 3);
  ctx.fillRect(136, 42, 3, 3);
  ctx.fillRect(126, 44, 14, 3);
  ctx.fillRect(128, 47, 10, 2);
  ctx.fillRect(131, 49, 4, 2);
  ctx.fillRect(132, 51, 2, 1);
  ctx.fillStyle = C.amber;
  ctx.fillRect(120, 54, 3, 2);
  ctx.fillRect(143, 54, 2, 2);
}

function drawNeon(ctx, now) {
  const glow = 0.55 + Math.sin(now / 600) * 0.15;
  ctx.save();
  ctx.globalAlpha = 0.12 * glow;
  ctx.fillStyle = C.pink;
  ctx.fillRect(24, 62, 60, 34);
  ctx.globalAlpha = 0.22 * glow;
  ctx.fillRect(32, 68, 44, 22);
  ctx.restore();
  ctx.fillStyle = C.pink;
  // Lightning bolt
  ctx.fillRect(50, 68, 8, 3);
  ctx.fillRect(46, 71, 8, 3);
  ctx.fillRect(50, 74, 8, 3);
  ctx.fillRect(46, 77, 8, 3);
  ctx.fillRect(42, 80, 8, 3);
  drawText(ctx, 'GIT', 32, 88, { color: C.pink, scale: 1 });
}

function drawLamp(ctx, lit, now) {
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(158, 0, 2, 16);
  ctx.fillStyle = '#d99b2b';
  ctx.fillRect(148, 16, 22, 4);
  ctx.fillStyle = C.amber;
  ctx.fillRect(150, 20, 18, 3);
  if (!lit) return;
  const flicker = Math.sin(now / 900) * 0.015;
  ctx.save();
  ctx.globalAlpha = 0.06 + flicker;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(150, 23);
  ctx.lineTo(168, 23);
  ctx.lineTo(206, 176);
  ctx.lineTo(112, 176);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.05;
  ctx.beginPath();
  ctx.moveTo(154, 23);
  ctx.lineTo(164, 23);
  ctx.lineTo(188, 176);
  ctx.lineTo(130, 176);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawDust(ctx, now) {
  ctx.fillStyle = 'rgba(255, 240, 200, 0.35)';
  for (let i = 0; i < 4; i += 1) {
    const x = 130 + ((i * 47 + Math.floor(now / 90)) % 100);
    const y = 70 + ((i * 31 + Math.floor(now / 130)) % 60);
    ctx.fillRect(x, y, 1, 1);
  }
}

export function isNight(now = Date.now()) {
  const hour = new Date(now).getHours();
  return hour >= 19 || hour < 6;
}

export function drawRoom(ctx, { now = Date.now(), state, highlight = null, lampOn } = {}) {
  const night = isNight(now);
  const lamp = lampOn ?? night;
  // Wall
  ctx.fillStyle = C.wall;
  ctx.fillRect(0, 0, 320, 124);
  ctx.fillStyle = C.wallStripe;
  for (let x = 0; x < 320; x += 18) ctx.fillRect(x, 0, 2, 124);
  // Wainscot + baseboard
  ctx.fillStyle = C.wainscot;
  ctx.fillRect(0, 104, 320, 20);
  ctx.fillStyle = C.trim;
  ctx.fillRect(0, 104, 320, 2);
  ctx.fillRect(0, 118, 320, 3);
  // Floor
  ctx.fillStyle = C.floor;
  ctx.fillRect(0, 124, 320, 76);
  for (let y = 124; y < 200; y += 11) {
    ctx.fillStyle = C.seam;
    ctx.fillRect(0, y, 320, 1);
    ctx.fillStyle = C.plank;
    ctx.fillRect(0, y + 1, 320, 2);
    const offset = (y / 11) % 2 ? 0 : 30;
    for (let x = offset; x < 320; x += 60) {
      ctx.fillStyle = C.seam;
      ctx.fillRect(x, y, 1, 11);
    }
  }

  drawWindow(ctx, night);
  drawPoster(ctx);
  if (has(state, 'neon_sign')) drawNeon(ctx, now);
  drawShelf(ctx, state, now);
  drawSofa(ctx);
  drawDesk(ctx, now);
  drawRug(ctx);
  drawBowl(ctx, state?.fullness ?? 60);
  drawPlant(ctx, has(state, 'fern'));

  // Day / night grade.
  if (night) {
    ctx.fillStyle = 'rgba(10, 14, 40, 0.18)';
    ctx.fillRect(0, 0, 320, 200);
  } else {
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.moveTo(204, 70);
    ctx.lineTo(282, 70);
    ctx.lineTo(250, 200);
    ctx.lineTo(120, 200);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawLamp(ctx, lamp, now);
  drawDust(ctx, now);

  if (highlight && now < highlight.until) {
    const obj = ROOM_OBJECTS[highlight.id];
    if (obj) {
      ctx.save();
      ctx.strokeStyle = 'rgba(127, 227, 179, 0.9)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(obj.x + 0.5, obj.y + 0.5, obj.w - 1, obj.h - 1);
      ctx.restore();
    }
  }

  return { night };
}
