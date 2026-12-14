import { createEmoAdapter } from './emo.js';
import { createShapesAdapter } from './shapes.js';
import { createVozAdapter } from './voz.js';

export function createAdapters(win = globalThis) {
  return {
    emo: createEmoAdapter(),
    shapes: createShapesAdapter(),
    voz: createVozAdapter(win),
  };
}
