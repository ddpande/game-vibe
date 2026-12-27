// The block of rooftops: where the roofs are, and what stands on them.
import { clamp } from './maths';
import type { Block, Roof } from './types';

export const CELL = 38, HALF = 16.5, N = 7, EDGE = 3 * CELL + HALF - 0.8; // seven by seven roofs, 5 m gaps

// ---- The rooftops: the same seven by seven block every night -------------------------------
export const roofs: Roof[] = [], blocks: Block[] = []; // blocks: chimneys, units, tanks and skylights, each a box you can hit
(function layRoofs() {
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = 1.2 * Math.round(1 + Math.sin(i * 0.9) * Math.cos(j * 0.8 + 0.4));
    const roof: Roof = { i, j, x: (i - 3) * CELL, z: (j - 3) * CELL, h, blocks: [], tint: r() };
    roofs.push(roof);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // corners only: the middle lanes stay clear to run
      if (r() < 0.3) continue;
      const kind = (['chimney', 'unit', 'unit', 'skylight', 'tank'] as const)[Math.floor(r() * 5)];
      const [w, d, t] = { chimney: [2.2, 1.8, 3.4], unit: [3.4, 2.6, 1.25], skylight: [5, 3.6, 0.8], tank: [3.6, 3.6, 5.4] }[kind];
      const b = { kind, x: roof.x + sx * (7.5 + r() * 4), z: roof.z + sz * (7.5 + r() * 4), w: w / 2, d: d / 2, y: h, top: h + t };
      roof.blocks.push(b); blocks.push(b);
    }
  }
})();
/** The roof under a point, or null over an alley. */
export function roofAt(x: number, z: number): Roof | null {
  const i = Math.floor((x + 3.5 * CELL) / CELL), j = Math.floor((z + 3.5 * CELL) / CELL);
  if (i < 0 || j < 0 || i >= N || j >= N) return null;
  const r = roofs[j * N + i];
  return Math.abs(x - r.x) <= HALF && Math.abs(z - r.z) <= HALF ? r : null;
}
export function nearestRoof(x: number, z: number): Roof { return roofs[clamp(Math.round(z / CELL) + 3, 0, 6) * N + clamp(Math.round(x / CELL) + 3, 0, 6)]; }
