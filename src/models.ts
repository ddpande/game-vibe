// Every figure, built in code: smooth furry skins, shells of fur, eyes and hard parts.
import * as THREE from 'three';

import type { Kind } from './game/types';
import { clamp } from './game/maths';
import { MINT, NAVY, PINK } from './game/colours';

export type V3 = [number, number, number];
/** Geometry, colour, position, rotation, scale, glow, eye cell. */
export type Part = [THREE.BufferGeometry, string, number[]?, number[]?, number[]?, number?, number?];
/** A rounded lump from a to b: see lump(). */
export interface Lump { a: number[]; b: number[]; ra: number; rb: number; c: number[]; k: number; sq: number[]; w: number; sharp: number }
const at3 = (p: number[]): V3 => p as V3;
export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Merges parts [geometry, colour, position, rotation, scale, glow, eye cell] into one smooth geometry. */
export function sculpt(parts: Part[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const [geo, colour, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], glow = 1, cell = 3] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), o = geo.index ? geo.toNonIndexed().attributes.position.array : geo.attributes.position.array;
    g.applyMatrix4(m.compose(V(...at3(p)), q.setFromEuler(new THREE.Euler(...at3(r))), V(...at3(s))));
    c.set(colour); const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) {
      pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r * glow, c.g * glow, c.b * glow);
      const back = o[i + 2] < 0; uv.push((cell + (cell === 3 ? 0.5 : back ? 0.02 : 0.5 + o[i] * 0.48)) / 4, cell === 3 || back ? 0.5 : 0.5 + o[i + 1] * 0.48);
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]] as [string, number[], number][]) out.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  return out;
}
export const ball = new THREE.IcosahedronGeometry(1, 2), globe = new THREE.SphereGeometry(1, 20, 14), box = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 18), cone4 = new THREE.ConeGeometry(1, 1, 4), tube = new THREE.CylinderGeometry(1, 1, 1, 18), can = new THREE.CylinderGeometry(1, 0.8, 1, 24);

// Furry figures: rounded lumps melted together into one smooth skin, then shells of fur drawn over it.
/** A lump from a to b, ra and rb thick. o: k how softly it melts in, sq squash, w and sharp how strongly its colour shows. */
export const lump = (a: number[], b: number[], ra: number, rb: number, colour: string, o: Partial<Lump> = {}): Lump => { const c = new THREE.Color(colour); return { a, b, ra, rb, c: [c.r, c.g, c.b], k: 0.09, sq: [1, 1, 1], w: 1, sharp: 38, ...o }; };
export const orb = (p: number[], r: number, colour: string, o?: Partial<Lump>): Lump => lump(p, p, r, r, colour, o);
function lumpDist(s: Lump, x: number, y: number, z: number): number {
  const q = s.sq, bx = (s.b[0] - s.a[0]) / q[0], by = (s.b[1] - s.a[1]) / q[1], bz = (s.b[2] - s.a[2]) / q[2], px = (x - s.a[0]) / q[0], py = (y - s.a[1]) / q[1], pz = (z - s.a[2]) / q[2], l = bx * bx + by * by + bz * bz;
  const t = l ? clamp((px * bx + py * by + pz * bz) / l, 0, 1) : 0, u = px - bx * t, v = py - by * t, w = pz - bz * t;
  return (Math.sqrt(u * u + v * v + w * w) - (s.ra + (s.rb - s.ra) * t)) * Math.min(q[0], q[1], q[2]);
}
/** One smooth mesh around the melted lumps (surface nets). */
export function melt(P: Lump[], step = 0.06): THREE.BufferGeometry {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const s of P) for (let i = 0; i < 3; i++) { const r = Math.max(s.ra, s.rb) * s.sq[i] + step * 2; lo[i] = Math.min(lo[i], s.a[i] - r, s.b[i] - r); hi[i] = Math.max(hi[i], s.a[i] + r, s.b[i] + r); }
  const f = (x: number, y: number, z: number) => { let d = 9; for (const s of P) { const e = lumpDist(s, x, y, z), h = Math.max(s.k - Math.abs(d - e), 0) / s.k; d = Math.min(d, e) - h * h * s.k * 0.25; } return d; };
  const [nx, ny, nz] = lo.map((l, i) => Math.ceil((hi[i] - l) / step) + 1), I = (i: number, j: number, k: number) => i + nx * (j + ny * k), F = new Float32Array(nx * ny * nz), id = new Int32Array(F.length).fill(-1), pos: number[] = [], nor: number[] = [], col: number[] = [], ix: number[] = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[I(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Array<number>(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    x = lo[0] + (i + x / n) * step; y = lo[1] + (j + y / n) * step; z = lo[2] + (k + z / n) * step; id[I(i, j, k)] = pos.length / 3; pos.push(x, y, z);
    const e = 0.015, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; nor.push(g[0] / l, g[1] / l, g[2] / l);
    let w = 0; const c = [0, 0, 0]; for (const s of P) { const u = Math.exp(-Math.max(lumpDist(s, x, y, z), -0.05) * s.sharp) * s.w; w += u; for (let a = 0; a < 3; a++) c[a] += s.c[a] * u; } col.push(c[0] / w, c[1] / w, c[2] / w);
  }
  const quad = (a: number, b: number, c: number, d: number, out: boolean) => { if (Math.min(a, b, c, d) < 0) return; if (out) ix.push(a, b, c, a, c, d); else ix.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[I(i, j, k)] < 0;
    if (s !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
const HASH = 'varying vec3 vR; varying float vH; vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); } float strand(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.); return mix(mix(mix(h3(i).x, h3(i + o.yxx).x, f.x), mix(h3(i + o.xyx).x, h3(i + o.yyx).x, f.x), f.y), mix(mix(h3(i + o.xxy).x, h3(i + o.yxy).x, f.x), mix(h3(i + o.xyy).x, h3(i + 1.).x, f.x), f.y), f.z); }';
/** Light that comes through from behind: thin fur, ears and tails glow at the edge towards the moon. */
export const through = (thin: string, tint = 'vec3(1.25, .82, .62)'): string => `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{ vec3 L = directionalLights[0].direction, E = normalize(vViewPosition); float back = pow(saturate(dot(E, -normalize(L + normal * .35))), 2.5), rim = pow(1. - saturate(dot(normal, E)), 1.6); reflectedLight.directDiffuse += (diffuseColor.rgb * .75 + .05) * ${tint} * directionalLights[0].color * (back * 1.1 + .10) * rim * ${thin}; }\n#endif`;
/** The skin under the fur; from afar its speckle passes for fur. */
export function skinMat(den = 16): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying float vH;').replace('#include <begin_vertex>', 'vR = position; vH = 0.; vec3 transformed = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HASH).replace('#include <color_fragment>', `#include <color_fragment>\nfloat st = strand(vR * vec3(${(den * 2.2).toFixed(1)}, ${(den * 1.1).toFixed(1)}, ${(den * 0.55).toFixed(1)}) + 90.), pt = strand(vR * 3.1 + 40.); diffuseColor.rgb *= (.62 + .56 * st) * (.84 + .32 * pt);`).replace('#include <lights_fragment_end>', through('.55')); };
  m.customProgramCacheKey = () => 'skin' + den; return m;
}
/** Shells of fur: each instance is one layer further out, thinning to tips. */
export function furMat(len: number, layers: number, den: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), L = len.toFixed(4);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying float vH;').replace('#include <begin_vertex>', `vH = float(gl_InstanceID % ${layers} + 1) / ${layers}.; vR = position; vec3 transformed = position + normal * vH * ${L} + vec3(0., -.55, -.35) * vH * vH * ${L};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HASH).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = vR * ${den.toFixed(1)}, b = floor(p - .5); float d = 9., id = 0.;
      for (int i = 0; i < 8; i++) { vec3 c = b + vec3(i & 1, (i >> 1) & 1, i >> 2), r = h3(c + 50.); float e = distance(p, c + .2 + r * .6); if (e < d) { d = e; id = r.x; } }
      if (d > .64 * (1. - vH * (.72 + .35 * id))) discard; float pt = strand(vR * 3.1 + 40.); diffuseColor.rgb *= mix(.42, 1.24, vH * vH * .4 + vH * .6) * (.74 + .5 * id) * (.84 + .32 * pt); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.0, .86), id * vH * .7);`).replace('#include <lights_fragment_end>', through('(.35 + 1.1 * vH)'));
  };
  m.customProgramCacheKey = () => ['fur', L, layers, den].join(); return m;
}
// Eyes: four cells, a round cat eye, a scowling left and right, and plain white for everything that is not an eye.
const eyeMap = ((glowOnly: boolean) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!; g.fillStyle = glowOnly ? '#000' : '#fff'; g.fillRect(768, 0, 256, 256);
  ([['#ffd23e', '#b87a10', 0], ['#ff9a3c', '#c04a08', -1], ['#ff9a3c', '#c04a08', 1]] as [string, string, number][]).forEach(([a, b, lid], i) => {
    g.save(); g.beginPath(); g.rect(i * 256, 0, 256, 256); g.clip(); g.fillStyle = '#0b0912'; g.fillRect(i * 256, 0, 256, 256); g.translate(i * 256 + 128, 128); g.scale(123, -123); const disc = (x: number, y: number, r: number, f: string | CanvasGradient) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const k = g.createRadialGradient(0, -0.2, 0.2, 0, 0, 0.8); k.addColorStop(0, a); k.addColorStop(1, b); disc(0, 0, 0.74, k); disc(0, 0, 0.45, '#07060c'); disc(-0.25, 0.3, 0.23, '#fff'); disc(0.24, -0.24, 0.1, '#e8e8ff');
    if (lid) { g.fillStyle = '#17131f'; g.beginPath(); g.moveTo(-1.1, 0.4 - lid * 0.42); g.lineTo(1.1, 0.4 + lid * 0.42); g.lineTo(1.1, 2); g.lineTo(-1.1, 2); g.fill(); } g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
export const hardMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, map: EYES, emissiveMap: EYEGLOW, emissive: '#ffffff', emissiveIntensity: 0.5 });
const EYES = eyeMap(false), EYEGLOW = eyeMap(true);
const eyePair = (x: number, y: number, z: number, r: number, scowl: boolean): Part[] => [-1, 1].map((k): Part => [globe, '#ffffff', [k * x, y, z], [0, k * 0.2, 0], [r, r, r], 1, scowl ? (k < 0 ? 1 : 2) : 0]);
export const HEAD = 1.38;
/** The same parts, moved. */
const moved = (parts: Part[], x: number, y: number, z: number): Part[] => parts.map(([g, c, p = [0, 0, 0], ...rest]): Part => [g, c, [p[0] + x, p[1] + y, p[2] + z], ...rest]);
/** A chubby cat's head: [lumps, eyes and nose], centred at p. */
export function catHead([x, y, z]: V3, h: number, fur: string, white: string, scowl: boolean, bent = false): [Lump[], Part[]] {
  const at = (a: number, b: number, c: number) => [x + a * h, y + b * h, z + c * h], P = [orb(at(0, 0, 0), 0.5 * h, fur, { k: 0.16, sq: [1.08, 0.94, 0.94] }), orb(at(0, -0.28, 0.34), 0.1 * h, white, { k: 0.08, w: 2 }), lump(at(0, 0.02, 0.44), at(0, -0.08, 0.48), 0.05 * h, 0.06 * h, white, { k: 0.07, w: 1.6 })];
  for (const s of [-1, 1]) {
    const tip = bent && s > 0 ? [0.56, 0.42, 0.1] : [0.4, 0.68, -0.02];
    P.push(orb(at(s * 0.24, -0.15, 0.2), 0.24 * h, fur, { k: 0.12 }), orb(at(s * 0.09, -0.17, 0.42), 0.115 * h, white, { k: 0.05, w: 2.2 }), lump(at(s * 0.27, 0.3, -0.02), at(s * tip[0], tip[1], tip[2]), 0.19 * h, 0.05, fur, { k: 0.06, sq: [1, 1, 0.55] }));
    if (!(bent && s > 0)) P.push(lump(at(s * 0.285, 0.36, 0.085), at(s * 0.375, 0.58, 0.055), 0.1 * h, 0.03, '#f09aa6', { k: 0.02, sq: [1, 1, 0.45], w: 3, sharp: 60 }));
  }
  const hard = moved([...eyePair(0.215 * h, 0.045 * h, 0.337 * h, 0.192 * h, scowl), [globe, '#f2869a', [0, -0.085 * h, 0.55 * h + 0.045], [0, 0, 0], [0.062 * h, 0.042 * h, 0.036 * h]],
    ...[-1, 1].flatMap((s): Part[] => [-1, 0, 1].map((i): Part => [tube, '#ffffff', [s * 0.42 * h, -0.18 * h + i * 0.05, 0.44 * h], [0, s * 0.35, Math.PI / 2 + s * i * 0.16], [0.008, 0.5 * h, 0.008]]))], x, y, z);
  return [P, hard];
}
const COON = '#8d8a94', MASK = '#2c2a33', CREAM = '#efe9e4';
function coonHead(y: number, z: number, h: number): [Lump[], Part[]] {
  const at = (a: number, b: number, c: number) => [a * h, y + b * h, z + c * h], P = [orb(at(0, 0, 0), 0.48 * h, COON, { k: 0.16, sq: [1.14, 0.92, 0.95] }), lump(at(0, -0.06, 0.4), at(0, -0.16, 0.6), 0.15 * h, 0.085 * h, CREAM, { k: 0.08, w: 1.8 })];
  for (const s of [-1, 1]) P.push(orb(at(s * 0.31, -0.13, 0.22), 0.2 * h, CREAM, { k: 0.1, w: 1.2 }), orb(at(s * 0.215, 0, 0.32), 0.165 * h, MASK, { k: 0.05, w: 2.6, sq: [1.25, 0.85, 1] }), lump(at(s * 0.1, 0.17, 0.36), at(s * 0.32, 0.2, 0.26), 0.05 * h, 0.05 * h, CREAM, { k: 0.05, w: 2 }), orb(at(s * 0.36, 0.39, -0.06), 0.16 * h, COON, { k: 0.06, sq: [1, 1.1, 0.55] }), orb(at(s * 0.36, 0.39, 0.01), 0.1 * h, MASK, { k: 0.03, sq: [1, 1.1, 0.45], w: 2.5 }));
  return [P, moved([...eyePair(0.205 * h, 0.01 * h, 0.412 * h, 0.139 * h, true), [globe, '#17151b', [0, -0.13 * h, 0.69 * h + 0.05], [0, 0, 0], [0.084 * h, 0.06 * h, 0.056 * h]]], 0, y, z)];
}
/** Lumps along a bent line, for tails. */
export const along = (pts: V3[], n: number, make: (a: number[], b: number[], i: number) => Lump): Lump[] => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...at3(p)))).getPoints(n); return c.slice(1).map((p, i) => make(c[i].toArray(), p.toArray(), i)); };
/** Every furry enemy, in two frames of its walk, wing beat or waddle. */
export const FURRY: Record<Exclude<Kind, 'king'>, (frame: number) => [Lump[], Part[]]> = {
  pigeon: f => {
    const by = 0.62, H = [0, 1.22, 0.36], P = [orb([0, by, 0], 0.46, '#8b94aa', { k: 0.2, sq: [0.95, 0.95, 1.15] }), orb([0, by + 0.02, 0.26], 0.36, '#a9a2bd', { k: 0.2 }), lump([0, by + 0.14, 0.26], [0, H[1] - 0.2, 0.34], 0.32, 0.26, '#3f9a86', { k: 0.12, w: 1.5 }), lump([0, by + 0.1, 0.3], [0, by + 0.14, 0.33], 0.33, 0.32, '#a55fb0', { k: 0.1, w: 1.1 }), orb(H, 0.36, '#7f8aa6', { k: 0.1 }), lump([0, by, -0.45], [0, by + 0.05, -1.0], 0.22, 0.17, '#5d6580', { k: 0.12, sq: [1.2, 0.45, 1] })];
    for (const s of [-1, 1]) { const up = f ? 0.5 : -0.22; P.push(lump([s * 0.32, by + 0.16, 0.02], [s * 0.95, by + 0.18 + up * 0.7, -0.06], 0.26, 0.24, '#b4bccd', { k: 0.1, sq: [1, 0.34, 1.25] }), lump([s * 0.95, by + 0.18 + up * 0.7, -0.08], [s * 1.38, by + 0.14 + up, -0.2], 0.22, 0.11, '#4a5068', { k: 0.08, sq: [1, 0.34, 1.25] })); }
    return [P, [...eyePair(0.2, H[1] + 0.05, H[2] + 0.2, 0.16, true), [cone, '#e9a15a', [0, H[1] - 0.07, H[2] + 0.46], [Math.PI / 2 + 0.3, 0, 0], [0.09, 0.28, 0.1]], ...[-1, 1].map((s): Part => [globe, '#f2ece6', [s * 0.04, H[1] - 0.01, H[2] + 0.37], [0, 0, 0], [0.06, 0.05, 0.06]]), ...[-1, 1].flatMap((s): Part[] => [[tube, '#e8776a', [s * 0.17, 0.12, 0.05], [0, 0, 0], [0.045, 0.24, 0.045]], ...[-0.5, 0, 0.5].map((a): Part => [globe, '#e8776a', [s * 0.17 + Math.sin(a) * 0.13, 0.03, 0.05 + Math.cos(a) * 0.13], [0, a, 0], [0.04, 0.035, 0.15]])])]];
  },
  raccoon: f => {
    const by = 0.74, w = f ? 1 : -1, [P, hard] = coonHead(1.8, 0.14, HEAD);
    P.push(orb([0, by, 0], 0.58, COON, { k: 0.2, sq: [1, 1.1, 0.95] }), orb([0, by - 0.02, 0.28], 0.4, CREAM, { k: 0.1, w: 1.4, sq: [1, 1.15, 0.8] }), lump([0, by + 0.3, 0], [0, 1.5, 0.08], 0.38, 0.36, COON, { k: 0.2 }));
    for (const s of [-1, 1]) P.push(lump([s * 0.46, by + 0.3, 0.05], [s * 0.98, by + 0.6 + s * w * 0.12, 0.34], 0.18, 0.14, COON, { k: 0.12 }), orb([s * 1.05, by + 0.68 + s * w * 0.13, 0.4], 0.17, MASK, { k: 0.06, w: 2 }), lump([s * 0.28, by - 0.3, 0.04], [s * 0.3, 0.2, 0.08 + s * w * 0.18], 0.22, 0.17, MASK, { k: 0.12 }), orb([s * 0.3, 0.14, 0.2 + s * w * 0.18], 0.18, MASK, { k: 0.06, sq: [1, 0.75, 1.4] }));
    P.push(...along([[0, 0.45, -0.45], [-0.4, 0.45, -0.95], [-0.75, 0.95, -1.15], [-0.75, 1.5, -1.0]], 8, (a, b, i) => lump(a, b, 0.23, 0.23, i % 4 < 2 ? '#b5b1ba' : MASK, { k: 0.05, sharp: 70 })));
    return [P, hard];
  },
  binner: f => {
    const w = f ? 0.06 : -0.06, [P, hard] = coonHead(1.82, 0.1, HEAD * 0.94);
    P.push(lump([0, 1.2, 0], [0, 1.5, 0.05], 0.5, 0.36, COON, { k: 0.2 }), lump([0.4, 1.45, 0.1], [0.98, 2.0, 0.1], 0.16, 0.13, COON, { k: 0.12 }), orb([1.02, 2.08, 0.1], 0.16, MASK, { k: 0.06, w: 2 }), lump([-0.4, 1.4, 0.1], [-0.88, 1.36, 0.42], 0.16, 0.13, COON, { k: 0.12 }), orb([-0.9, 1.32, 0.5], 0.16, MASK, { k: 0.06, w: 2 }));
    return [P, [...hard, [can, '#9db9c4', [0, 0.68, 0], [0, 0, w], [0.86, 1.3, 0.86]], ...[0.35, 0.72, 1.3].map((y): Part => [tube, '#6f909e', [0, y, 0], [0, 0, w], [0.88, 0.07, 0.88]]), [ball, '#4d6350', [1.15, 2.62, 0.1], [0, 0, 0], [0.5, 0.52, 0.46]], [cone, '#4d6350', [1.15, 3.14, 0.1], [Math.PI, 0, 0], [0.2, 0.26, 0.2]]]];
  },
  tomcat: f => {
    const fur = '#df9650', dark = '#8f4f24', white = '#f8ead6', [P, hard] = catHead([0, 1.42, 0.98], 1.22, fur, white, true, true);
    P.push(lump([0, 0.86, -0.75], [0, 0.92, 0.5], 0.52, 0.5, fur, { k: 0.2 }), orb([0, 0.8, 0.72], 0.34, white, { k: 0.12, w: 1.5 }));
    for (const z of [-0.85, -0.45, -0.05]) for (const s of [-1, 1]) P.push(lump([s * 0.05, 1.36, z], [s * 0.5, 0.98, z - 0.06], 0.075, 0.05, dark, { k: 0.05, w: 4 }));
    for (const s of [-1, 1]) for (const z of [-0.8, 0.55]) { const sw = (s * z > 0 ? 1 : -1) * (f ? 0.22 : -0.22); P.push(lump([s * 0.3, 0.7, z], [s * 0.31, 0.2, z + sw], 0.23, 0.16, fur, { k: 0.12 }), orb([s * 0.31, 0.15, z + sw + 0.07], 0.18, white, { k: 0.06, w: 1.8, sq: [1, 0.8, 1.15] })); }
    P.push(...along([[0, 1.0, -1.1], [0, 1.15, -1.55], [0.1, 1.7, -1.7], [0.3, 2.1, -1.5]], 7, (a, b, i) => lump(a, b, 0.16, 0.16, i % 2 ? dark : fur, { k: 0.05, sharp: 60 }))); return [P, hard];
  },
};
export const MODELS: Record<'king' | 'bag' | 'treat' | 'yarn' | 'shot' | 'puff', () => Part[]> = {
  king: () => [...FURRY.raccoon(0)[1].map(([g, c, p = [0, 0, 0], r, s = [1, 1, 1], w, cell]): Part => [g, c, p.map(v => v * 2.45), r, s.map(v => v * 2.45), w, cell]),
    [tube, '#ffcf4d', [0, 5.95, 0.3], [0, 0, 0], [0.98, 0.5, 0.98], 1.2], ...[0, 1, 2, 3, 4].map((k): Part => [cone, '#ffcf4d', [Math.sin(k * 1.257) * 0.82, 6.5, 0.3 + Math.cos(k * 1.257) * 0.82], [0, 0, 0], [0.24, 0.85, 0.24], 1.2]), ...[0, 1, 2, 3, 4].map((k): Part => [ball, PINK, [Math.sin(k * 1.257) * 0.98, 5.95, 0.3 + Math.cos(k * 1.257) * 0.98], [0, 0, 0], [0.14, 0.16, 0.14], 1.2]),
    [cone4, '#b02f52', [0, 2.0, -1.5], [-0.14, Math.PI / 4, 0], [2.3, 4.0, 0.7]], [new THREE.TorusGeometry(1.1, 0.26, 12, 28), '#f8f0ea', [0, 3.35, 0.1], [Math.PI / 2, 0, 0], [1, 1, 1]], [tube, '#c9a878', [2.9, 4.0, 1.1], [0.1, 0, 0], [0.12, 5.2, 0.12]], [cone4, '#e9f4f2', [2.9, 6.9, 1.35], [Math.PI, 0, 0], [0.6, 1.1, 0.22]], ...[-1, 0, 1].map((k): Part => [box, '#e9f4f2', [2.9, 5.5 + k * 0.42, 1.25], [0, 0, 0], [1.1 - k * 0.2, 0.12, 0.16]])],
  bag: () => [[ball, '#50604f', [0, 0, 0], [0, 0, 0], [0.62, 0.6, 0.58]], [cone, '#6c7f69', [0, 0.68, 0], [Math.PI, 0, 0], [0.24, 0.34, 0.24]]],
  treat: () => [[ball, MINT, [0, 0, 0], [0, 0, 0], [0.14, 0.2, 0.36], 1.3], [cone4, MINT, [0, 0, -0.42], [Math.PI / 2, 0, 0], [0.09, 0.3, 0.24], 1.3], [ball, NAVY, [0.1, 0.05, 0.2], [0, 0, 0], [0.05, 0.05, 0.05]], [ball, NAVY, [-0.1, 0.05, 0.2], [0, 0, 0], [0.05, 0.05, 0.05]]],
  yarn: () => [[ball, '#ff6fb4', [0, 0, 0], [0, 0, 0], [0.6, 0.6, 0.6], 1.2], ...[0, 0.8, 1.6, 2.4].map((r): Part => [new THREE.TorusGeometry(0.58, 0.07, 4, 14), '#ffc1df', [0, 0, 0], [r, r * 0.7, 0], [1, 1, 1], 1.2])],
  shot: () => [[ball, '#c8b29a', [0, 0, 0], [0, 0, 0], [0.26, 0.24, 0.4]], ...[0, 1, 2].map((k): Part => [cone4, '#e6d6c4', [Math.sin(k * 2.1) * 0.22, Math.cos(k * 2.1) * 0.22, -0.25], [-1.6, 0, 0], [0.07, 0.4, 0.07]])],
  puff: () => [[new THREE.TetrahedronGeometry(0.2), '#ffffff']],
};
