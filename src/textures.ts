// Surfaces with the look of photographs, worked out pixel by pixel when the page loads: clay pavers,
// brick, plaster, sheet metal, planks and windows. Every one tiles, and each has colour, relief and shine.
import * as THREE from 'three';
import { clamp, makeRng, mix } from './game/maths';

/** The maps of one surface, ready to spread into a MeshStandardMaterial. */
export interface Surface { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; aoMap: THREE.Texture }
/** One pixel: red, green and blue 0 to 255, height and roughness 0 to 1. */
type Pixel = [r: number, g: number, b: number, height: number, rough: number];
type Rgb = [number, number, number];

const GRID = (() => { const r = makeRng(77), a = new Float32Array(65536); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
/** Smooth noise, 0 to 1, that repeats after p cells. salt picks another pattern. */
function noise(x: number, y: number, p: number, q = p, salt = 0): number {
  const xf = Math.floor(x), yf = Math.floor(y), a = x - xf, b = y - yf, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const x0 = ((xf % p) + p) % p, x1 = (x0 + 1) % p, y0 = ((yf % q) + q) % q, y1 = (y0 + 1) % q, at = (i: number, j: number) => GRID[(j * p + i + salt * 7919) & 65535];
  return mix(mix(at(x0, y0), at(x1, y0), u), mix(at(x0, y1), at(x1, y1), u), v);
}
/** Noise at several sizes on top of each other. u and v run 0 to 1 over the tile. */
function cloud(u: number, v: number, p: number, octaves: number, salt = 0, q = p): number {
  let sum = 0, weight = 0.5, total = 0;
  for (let i = 0; i < octaves; i++) { sum += noise(u * p, v * q, p, q, salt + i) * weight; total += weight; weight *= 0.55; p *= 2; q *= 2; }
  return sum / total;
}
const ease = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const blend = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const cellRandom = (i: number, j: number, salt: number): number => GRID[(i * 131 + j * 977 + salt * 4591) & 65535];

/** The mean height around each pixel, r pixels each way, wrapping at the edges. */
function around(high: Float32Array, size: number, r: number): Float32Array {
  const pass = (from: Float32Array, step: number, line: number) => {
    const to = new Float32Array(from.length);
    for (let j = 0; j < size; j++) { let sum = 0; for (let k = -r; k <= r; k++) sum += from[j * line + ((k + size) % size) * step]; for (let i = 0; i < size; i++) { to[j * line + i * step] = sum / (r * 2 + 1); sum += from[j * line + ((i + r + 1) % size) * step] - from[j * line + ((i - r + size) % size) * step]; } }
    return to;
  };
  return pass(pass(high, 1, size), size, 1);
}

/** Runs a pixel function over a tile, and turns the heights into a normal map and ambient occlusion: what lies lower than its surroundings gets less sky. */
function bake(size: number, relief: number, pixel: (u: number, v: number) => Pixel): Surface {
  const colour = new Uint8Array(size * size * 4), shine = new Uint8Array(size * size * 4), bumps = new Uint8Array(size * size * 4), high = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, p = pixel((x + 0.5) / size, (y + 0.5) / size);
    for (let k = 0; k < 3; k++) { colour[i * 4 + k] = clamp(p[k], 0, 255); shine[i * 4 + k] = clamp(p[4], 0, 1) * 255; }
    colour[i * 4 + 3] = shine[i * 4 + 3] = 255; high[i] = p[3];
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = (a: number, b: number) => high[((b + size) % size) * size + (a + size) % size], i = (y * size + x) * 4;
    const nx = (at(x - 1, y) - at(x + 1, y)) * relief, ny = (at(x, y - 1) - at(x, y + 1)) * relief, l = Math.hypot(nx, ny, 1);
    bumps[i] = (nx / l * 0.5 + 0.5) * 255; bumps[i + 1] = (ny / l * 0.5 + 0.5) * 255; bumps[i + 2] = (1 / l * 0.5 + 0.5) * 255; bumps[i + 3] = 255;
  }
  const near = around(high, size, Math.round(size / 90)), wide = around(high, size, Math.round(size / 28)); // occlusion in red, roughness in green: one picture for both
  for (let i = 0; i < high.length; i++) shine[i * 4] = clamp(1 - Math.max(0, near[i] - high[i]) * 1.5 - Math.max(0, wide[i] - high[i]) * 0.9, 0.08, 1) * 255;
  const make = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const packed = make(shine, false); return { map: make(colour, true), normalMap: make(bumps, false), roughnessMap: packed, aoMap: packed };
}

/** Six by six fired clay pavers: chipped edges, stains, lime bloom, hairline cracks, moss in the joints, damp patches. */
export const pavers = (size: number): Surface => bake(size, size / 80, (u, v) => {
  const n = 6, i = Math.floor(u * n), j = Math.floor(v * n), fx = u * n - i, fy = v * n - j, a = cellRandom(i, j, 1), b = cellRandom(i, j, 2), c = cellRandom(i, j, 3);
  const grain = cloud(u, v, 64, 3, 5), patch = cloud(u, v, 14, 4, 11), big = cloud(u, v, 3, 2, 23), rag = cloud(u, v, 40, 2, 31);
  const corner = Math.hypot(Math.max(0, 0.12 - Math.min(fx, 1 - fx)), Math.max(0, 0.12 - Math.min(fy, 1 - fy))), edge = Math.min(fx, 1 - fx, fy, 1 - fy, 0.12 - corner + 0.02) + (rag - 0.5) * 0.045;
  const tile = ease(0.022, 0.042, edge), worn = 1 - ease(0.04, 0.12, edge);
  let col = blend(blend([156, 94, 74], [188, 122, 94], a), [140, 104, 94], b > 0.8 ? 0.7 : b * 0.25);
  const light = 0.86 + (patch - 0.5) * 0.34 + (grain - 0.5) * 0.42 + (c - 0.5) * 0.16; col = [col[0] * light, col[1] * light, col[2] * light];
  col = blend(col, [206, 188, 174], ease(0.58, 0.8, cloud(u, v, 16, 3, 41)) * 0.34); // lime bloom
  col = blend(col, [66, 50, 50], ease(0.54, 0.8, cloud(u, v, 11, 4, 53)) * 0.3); // old stains
  col = blend(col, [212, 160, 132], worn * tile * 0.25);
  const crack = a > 0.84 ? (1 - ease(0.001, 0.007, Math.abs(cloud(u, v, 7, 5, 61) - 0.5))) * ease(0.45, 0.6, noise(u * 18, v * 18, 18, 18, 66)) : 0; col = blend(col, [70, 50, 48], crack * 0.6);
  const moss = ease(0.5, 0.66, big) * (1 - ease(0.03, 0.12, edge)); let joint: Rgb = blend([72, 62, 64], [104, 92, 88], grain); joint = blend(joint, [74, 86, 48], ease(0.45, 0.65, big) * 0.8);
  col = blend(joint, blend(col, [82, 92, 54], moss * 0.6), tile);
  const damp = ease(0.5, 0.8, cloud(u, v, 5, 3, 71)); col = blend(col, [col[0] * 0.84, col[1] * 0.84, col[2] * 0.88], damp);
  const relief = tile * (0.72 + (a - 0.5) * 0.1) + (grain - 0.5) * 0.12 + patch * 0.08 - crack * 0.12, dry = 0.95 - grain * 0.14 - worn * tile * 0.12;
  // rain left in the low spots: it fills the joints flat, darkens the clay and mirrors
  const pool = ease(0.655, 0.7, cloud(u, v, 5, 3, 71) + (0.5 - relief) * 0.06), wet = ease(0.58, 0.68, cloud(u, v, 5, 3, 71)); col = blend(col, [col[0] * 0.72, col[1] * 0.72, col[2] * 0.8], Math.max(pool, wet * 0.5));
  return [...col, mix(relief, 0.74, pool), mix(mix(dry, 0.55, wet), 0.2, pool)];
});

/** Old brick, sixteen courses to the tile, with pale mortar, soot and the odd burnt brick. */
export const bricks = (size: number): Surface => bake(size, size / 110, (u, v) => {
  const rows = 16, across = 8, j = Math.floor(v * rows), x = u * across + (j % 2 ? 0.5 : 0), i = Math.floor(x) % across, fx = x - Math.floor(x), fy = v * rows - j, a = cellRandom(i, j, 7), b = cellRandom(i, j, 8);
  const grain = cloud(u, v, 64, 3, 6), patch = cloud(u, v, 6, 5, 14), rag = cloud(u, v, 48, 2, 34);
  const edge = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy) + (rag - 0.5) * 0.12, face = ease(0.06, 0.13, edge);
  let col = blend([148, 92, 84], [190, 124, 106], a); if (b > 0.86) col = [104, 74, 80]; else if (b < 0.1) col = [198, 154, 134];
  const light = 0.68 + patch * 0.45 + (grain - 0.5) * 0.55; col = [col[0] * light, col[1] * light, col[2] * light];
  const mortar = 0.8 + grain * 0.4; col = blend([134 * mortar, 124 * mortar, 126 * mortar], col, face);
  col = blend(col, [58, 48, 60], ease(0.5, 0.78, cloud(u, v, 4, 4, 91, 2)) * 0.45); // soot runs down the wall
  return [...col, face * (0.7 + (a - 0.5) * 0.2) + (grain - 0.5) * 0.25, mix(0.98, 0.62 + a * 0.24 - grain * 0.1, face)]; // fired faces are smoother than mortar
});

/** Weathered cement: near white, to be tinted by the colour under it. */
export const plaster = (size: number): Surface => bake(size, size / 260, (u, v) => {
  const grain = cloud(u, v, 64, 3, 9), patch = cloud(u, v, 5, 5, 17), crack = 1 - ease(0.002, 0.01, Math.abs(cloud(u, v, 4, 5, 27) - 0.5)), stain = ease(0.5, 0.8, cloud(u, v, 12, 4, 37, 3));
  const light = (0.62 + patch * 0.55 + (grain - 0.5) * 0.3) * (1 - stain * 0.35) * (1 - crack * 0.4), pit = ease(0.72, 0.8, cloud(u, v, 90, 2, 47));
  return [232 * light * (1 - pit * 0.3), 226 * light * (1 - pit * 0.3), 222 * light * (1 - pit * 0.3), grain * 0.4 + patch * 0.3 - crack * 0.5 - pit * 0.5, 0.9];
});

/** Galvanised sheet: brushed, scuffed, with rust running from the seams. */
export const sheet = (size: number): Surface => bake(size, size / 300, (u, v) => {
  const brush = cloud(u, v, 128, 2, 12, 4), patch = cloud(u, v, 6, 4, 22), seam = Math.min(v * 2 % 1, 1 - v * 2 % 1), rust = ease(0.55, 0.75, cloud(u, v, 24, 4, 32, 3) + (0.25 - seam) * 0.35), rivet = Math.hypot((u * 12 % 1) - 0.5, (seam - 0.06) * 6) < 0.16 ? 1 : 0;
  const light = 0.7 + patch * 0.4 + (brush - 0.5) * 0.3; let col: Rgb = [214 * light, 216 * light, 224 * light]; col = blend(col, [128, 74, 48], rust * 0.75); col = blend(col, [70, 70, 80], seam < 0.015 ? 0.8 : 0);
  return [...col, ease(0.005, 0.03, seam) * 0.5 + rivet * 0.4 + rust * 0.1 + brush * 0.05, mix(0.2 + brush * 0.22 + patch * 0.16, 0.95, rust)];
});

/** Upright planks, near white so the colour under them tints the wood: long grain, knots, dark gaps. */
export const planks = (size: number): Surface => bake(size, size / 170, (u, v) => {
  const n = 12, i = Math.floor(u * n), f = u * n - i, a = cellRandom(i, 3, 5), edge = Math.min(f, 1 - f), bend = (cloud(u, v, 3, 3, 15 + i) - 0.5) * 0.05;
  const grain = cloud(u + bend, v, 128, 2, 13, 3), ring = Math.abs(Math.sin((f * 5 + cloud(u, v, 4, 3, 21 + i) * 9 + a * 6) * Math.PI)), weather = cloud(u, v, 5, 4, 29, 2), gap = ease(0.02, 0.07, edge);
  const light = (0.6 + a * 0.28 + weather * 0.35) * (0.78 + grain * 0.36) * (0.86 + ring * 0.14); let col: Rgb = [230 * light, 208 * light, 190 * light];
  col = blend(col, [150, 150, 158], ease(0.5, 0.75, weather) * 0.35); col = blend([34, 26, 28], col, gap);
  return [...col, gap * (0.6 + a * 0.15) + grain * 0.22 + ring * 0.06, mix(1, 0.86 - grain * 0.3 - a * 0.12, gap)];
});

/** Bin bag plastic: sharp creases between slack folds, and a wet shine. */
export const crumple = (size: number): Surface => bake(size, size / 60, (u, v) => {
  const fold = (p: number, salt: number) => 1 - Math.abs(cloud(u, v, p, 2, salt) - 0.5) * 2, h = fold(5, 81) * 0.6 + fold(11, 84) * 0.3, light = 190 + h * 60;
  return [light, light, light, h, 0.2 + (1 - h) * 0.3];
});

/** Wound wool: slanting threads, each with its own twist. */
export const wool = (size: number): Surface => bake(size, size / 130, (u, v) => {
  const n = 14, s = (u + v + (cloud(u, v, 4, 2, 87) - 0.5) * 0.06) * n, f = s - Math.floor(s), round = Math.sin(f * Math.PI), twist = Math.sin((u - v) * 40 * Math.PI + f * 3) * 0.5 + 0.5, light = 130 + round * 95 + twist * 25;
  return [light, light, light, round * 0.8 + twist * round * 0.25, 0.95];
});

/** Lays a flat pattern over boxes: each face takes the two directions it lies in. metres: how wide one tile is. */
export function boxUv(g: THREE.BufferGeometry, metres: number): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; // three corners at a time, so no triangle is torn between two directions
  for (let i = 0; i < p.count; i += 3) {
    const sum = (f: (k: number) => number) => Math.abs(f(i) + f(i + 1) + f(i + 2)), x = sum(k => n.getX(k)), y = sum(k => n.getY(k)), z = sum(k => n.getZ(k));
    for (let k = i; k < i + 3; k++) uv.setXY(k, (x > y && x > z ? p.getZ(k) : p.getX(k)) / metres, (y >= x && y >= z ? p.getZ(k) : p.getY(k)) / metres);
  }
  return g;
}

/** A window: frame, bars, glass, and inside it a curtain, a blind, a lamp or a plant. kind 0 to 3 lit, 4 dark glass. */
export function windowPane(kind: number): THREE.Texture {
  const c = document.createElement('canvas'), w = 192, h = 256, r = makeRng(40 + kind); c.width = w; c.height = h; const g = c.getContext('2d')!;
  const fill = (stops: [number, string][], x0: number, y0: number, x1: number, y1: number) => { const k = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([a, b]) => k.addColorStop(a, b)); g.fillStyle = k; };
  if (kind === 4) { fill([[0, '#2a3358'], [0.45, '#141a33'], [1, '#0c1022']], 0, 0, w, h); g.fillRect(0, 0, w, h); g.globalAlpha = 0.14; g.fillStyle = '#cfdcff'; g.beginPath(); g.moveTo(20, h); g.lineTo(110, 0); g.lineTo(150, 0); g.lineTo(60, h); g.fill(); g.globalAlpha = 1; } else {
    fill([[0, '#fff3dc'], [0.5, '#e8c8a0'], [1, '#8a6650']], 0, 0, 0, h); g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * (0.3 + r() * 0.4), h * 0.3, 4, w / 2, h * 0.4, h * 0.6); glow.addColorStop(0, 'rgba(255,255,255,.95)'); glow.addColorStop(1, 'rgba(120,70,40,.35)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
    if (kind === 0 || kind === 3) for (const side of [0, 1]) for (let i = 0; i < 9; i++) { const x = side ? w - 14 - i * 6 : 14 + i * 6; g.fillStyle = `rgba(${i % 2 ? '150,96,72' : '222,170,132'},.72)`; g.fillRect(x - 4, 0, 7, h - (kind === 3 ? 60 - i * 5 : 0)); }
    if (kind === 1) for (let y = 8; y < h * 0.62; y += 11) { g.fillStyle = 'rgba(120,84,66,.62)'; g.fillRect(12, y, w - 24, 4); g.fillStyle = 'rgba(255,240,214,.3)'; g.fillRect(12, y + 4, w - 24, 4); }
    if (kind === 2) { g.fillStyle = '#5a3a30'; g.fillRect(w * 0.6, h - 62, 38, 50); for (let i = 0; i < 16; i++) { const a = -Math.PI * r(), l = 30 + r() * 42; g.strokeStyle = r() < 0.5 ? '#3f5a35' : '#2f4630'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.6 + 19, h - 60); g.quadraticCurveTo(w * 0.6 + 19 + Math.cos(a) * l * 0.5, h - 80 - l * 0.6, w * 0.6 + 19 + Math.cos(a) * l, h - 60 + Math.sin(a) * l); g.stroke(); } }
  }
  const frame = kind === 4 ? '#4b4658' : '#4a3630'; g.strokeStyle = frame; g.lineWidth = 22; g.strokeRect(0, 0, w, h); g.lineWidth = 8; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h * 0.42); g.lineTo(w, h * 0.42); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
