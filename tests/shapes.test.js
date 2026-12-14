import test from 'node:test';
import assert from 'node:assert/strict';
import { recognizeShape } from '../web/src/adapters/shapes.js';

function circle(cx = 120, cy = 80, r = 40, n = 32) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r };
  });
}

function heart(cx = 120, cy = 80, s = 3, n = 64) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return { x: cx + x * s, y: cy - y * s };
  });
}

function star(cx = 120, cy = 80, outer = 45, inner = 18) {
  const pts = [];
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const t = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r });
  }
  return pts;
}

test('recognizes a circle', () => {
  const result = recognizeShape(circle());
  assert.equal(result.shape, 'circle');
  assert.ok(result.confidence > 0.6);
});

test('recognizes a heart', () => {
  const result = recognizeShape(heart());
  assert.equal(result.shape, 'heart');
});

test('recognizes a star', () => {
  const result = recognizeShape(star());
  assert.equal(result.shape, 'star');
});

test('recognizes a line', () => {
  const points = Array.from({ length: 20 }, (_, i) => ({ x: 20 + i * 8, y: 20 + i * 4 }));
  assert.equal(recognizeShape(points).shape, 'line');
});

test('too few points is none', () => {
  assert.equal(recognizeShape([{ x: 1, y: 1 }, { x: 2, y: 2 }]).shape, 'none');
  assert.equal(recognizeShape([]).shape, 'none');
});
