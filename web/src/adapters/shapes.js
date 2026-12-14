// Shapes adapter: recognize simple gestures drawn on the touch screen.
// This is a real on-device geometric recognizer used as the fallback for the
// proposed Desert Ant Labs Shapes model (which is not bundled here).

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function polygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += dist(points[i - 1], points[i]);
  return total;
}

export function recognizeShape(rawPoints) {
  const points = (rawPoints ?? [])
    .filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y))
    .filter((p, i, arr) => i === 0 || dist(p, arr[i - 1]) > 1.5);
  if (points.length < 6) return { shape: 'none', confidence: 0 };

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const diag = Math.hypot(w, h);
  const norm = points.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));

  const closed = dist(points[0], points[points.length - 1]) < Math.max(10, diag * 0.3);
  const length = pathLength(points);
  const area = polygonArea(points);
  const fill = area / (w * h);

  // Straight line: open with almost no enclosed area, or a thin stroke.
  const thinness = Math.min(w, h) / Math.max(w, h);
  if (!closed && (thinness < 0.3 || fill < 0.16) && length < diag * 1.8) {
    return { shape: 'line', confidence: 0.75 };
  }

  if (closed) {
    // Heart: two lobes at the top, a notch in the middle, a point at the bottom.
    const topBand = norm.filter((p) => p.y < 0.32);
    const hasLeftLobe = topBand.some((p) => p.x < 0.35);
    const hasRightLobe = topBand.some((p) => p.x > 0.65);
    const bottom = norm.reduce((best, p) => (p.y > best.y ? p : best), norm[0]);
    const bottomTip = Math.abs(bottom.x - 0.5) < 0.24;
    const topMin = Math.min(...topBand.map((p) => p.y));
    const centerTop = norm.filter((p) => Math.abs(p.x - 0.5) < 0.06).map((p) => p.y);
    const notch = centerTop.length > 0 && Math.min(...centerTop) > topMin + 0.07;
    const aspect = w / h;
    if (hasLeftLobe && hasRightLobe && bottomTip && notch && aspect > 0.55 && aspect < 1.8) {
      return { shape: 'heart', confidence: 0.8 };
    }

    // Star: several alternating spikes around the centroid.
    const centroid = points.reduce((a, p) => ({ x: a.x + p.x / points.length, y: a.y + p.y / points.length }), { x: 0, y: 0 });
    const radii = points.map((p) => dist(p, centroid));
    const meanR = radii.reduce((a, b) => a + b, 0) / radii.length;
    let peaks = 0;
    let valleys = 0;
    for (let i = 0; i < radii.length; i += 1) {
      const prev = radii[(i - 1 + radii.length) % radii.length];
      const next = radii[(i + 1) % radii.length];
      const r = radii[i];
      if (r > prev && r >= next && r > meanR * 1.12) peaks += 1;
      if (r < prev && r <= next && r < meanR * 0.86) valleys += 1;
    }
    if (peaks >= 4 && valleys >= 3 && fill > 0.2 && fill < 0.62) {
      return { shape: 'star', confidence: 0.78 };
    }

    // Circle: closed, round, radius roughly constant, area close to pi/4 of bbox.
    if (fill > 0.6 && fill < 0.98) {
      const variance = radii.reduce((a, r) => a + (r - meanR) ** 2, 0) / radii.length;
      const cv = Math.sqrt(variance) / meanR;
      if (cv < 0.26) return { shape: 'circle', confidence: 0.85 };
    }

    return { shape: 'scribble', confidence: 0.4 };
  }

  if (thinness < 0.55) return { shape: 'line', confidence: 0.5 };
  return { shape: 'scribble', confidence: 0.3 };
}

export function shapeToReaction(shape) {
  switch (shape) {
    case 'heart':
      return { action: 'pet', bubble: '♥!', emoji: '💗' };
    case 'star':
      return { action: 'excited', bubble: 'STAR!', emoji: '🌟' };
    case 'circle':
      return { action: 'dance', bubble: 'WHEE', emoji: '🎵' };
    case 'line':
      return { action: 'excited', bubble: 'ZIP!', emoji: '⚡' };
    default:
      return { action: 'play', bubble: 'FUN', emoji: '✨' };
  }
}

export function createShapesAdapter() {
  return {
    id: 'shapes',
    label: 'Shapes',
    status: 'fallback',
    detail:
      'On-device geometric recognizer for hearts, circles, stars and lines. The Desert Ant Labs model is not bundled in this build.',
    recognize: recognizeShape,
  };
}
