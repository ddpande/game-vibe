// The 3D scene: sky, city, the cat, the crowd, and the camera behind the cat.
import * as THREE from 'three';
import type { Cat, Foe, Kind } from './game/types';
import type { Lump, Part } from './models';
import { CHEAP, H, W, fit, onFit } from './screen';
import { FURRY, HEAD, MODELS, V, along, ball, box, can, catHead, cone, cone4, furMat, globe, hardMat, lump, melt, orb, sculpt, skinMat, tube } from './models';
import { CELL, HALF, blocks, roofAt, roofs } from './game/city';
import { AMBER, PINK } from './game/colours';
import { clamp, mix } from './game/maths';
import { KINDS, lv, scene, state, wrecker, yarns } from './game/sim';
import { tune } from './config';

let ALPHA = 1; // how far the frame is between the last two steps
export const setAlpha = (a: number): void => { ALPHA = a; };
// ---- The 3D scene ---------------------------------------------------------------------------
export const view = document.querySelector<HTMLCanvasElement>('#view')!;
const gl = new THREE.WebGLRenderer({ canvas: view, antialias: !CHEAP });
gl.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 2)); gl.shadowMap.enabled = !CHEAP; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.4;
function fit3(w: number, h: number, top: string): void { gl.setSize(w, h, false); view.style.width = w + 'px'; view.style.height = h + 'px'; view.style.marginTop = top; }
onFit.run = fit3;
const world = new THREE.Scene(); world.fog = new THREE.Fog('#1b2a63', 60, 230);
const eye = new THREE.PerspectiveCamera(62, W / H, 0.1, 700);
const hemi = new THREE.HemisphereLight('#c3c9ff', '#a06a58', 1.6), moon = new THREE.DirectionalLight('#cfd8ff', 2.4);
moon.castShadow = !CHEAP; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05;
const lamp = new THREE.DirectionalLight('#ffd0ae', 1.3); // warm light from behind the camera, so faces and fur read
world.add(hemi, moon, moon.target, lamp, lamp.target);
const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 a; uniform vec3 b; varying float h; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-0.05, 0.55, h)), 1.0); \n#include <colorspace_fragment>\n }' }));
sky.renderOrder = -2; world.add(sky);
const SKY = ([[0, '#0d1238', '#4a4488'], [0.55, '#1a1950', '#8a5290'], [0.85, '#3a357f', '#dc7f8c'], [1, '#6f86d8', '#ffbd8c']] as [number, string, string][]).map(([k, a, b]): [number, THREE.Color, THREE.Color] => [k, new THREE.Color(a), new THREE.Color(b)]);
const stars = (() => { const p: number[] = []; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) { const a = r() * 6.28, y = 0.08 + r() * 0.9, q = Math.sqrt(1 - y * y); p.push(Math.sin(a) * q * 460, y * 460, Math.cos(a) * q * 460); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: 2.2, sizeAttenuation: false, transparent: true, fog: false })); })();
const moonBall = new THREE.Mesh(sculpt([[new THREE.IcosahedronGeometry(26, 2), '#fff6da'], [ball, '#e2d9b8', [-8, 6, 22], [0, 0, 0], [6, 5, 3]], [ball, '#e2d9b8', [9, -7, 21], [0, 0, 0], [8, 7, 3]]]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
moonBall.position.set(135, 165, -380); moonBall.lookAt(0, 0, 0); world.add(stars, moonBall);

/** Clay pavers, string lights and pots on every roof. */
function dressRoofs(): void {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pavers = (bump: boolean) => { s = 9; const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!, n = 6, w = 1024 / n; g.fillStyle = bump ? '#333' : '#4a3a42'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < n * n; i++) { const v = r(); g.fillStyle = bump ? `rgb(${150 + v * 40},${150 + v * 40},${150 + v * 40})` : `hsl(${12 + v * 10},${26 + v * 14}%,${40 + v * 13}%)`; g.beginPath(); g.roundRect(i % n * w + 5, Math.floor(i / n) * w + 5, w - 10, w - 10, 12); g.fill(); }
    for (let i = 0; i < 22000; i++) { g.globalAlpha = r() * 0.15; g.fillStyle = r() < 0.5 ? '#000' : '#fff'; const z = 1 + r() * 3; g.fillRect(r() * 1024, r() * 1024, z, z); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 8; if (!bump) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const top = new THREE.InstancedMesh(new THREE.PlaneGeometry(HALF * 2 - 0.6, HALF * 2 - 0.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pavers(false), bumpMap: pavers(true), bumpScale: 2, roughness: 0.78 }), roofs.length), m = new THREE.Matrix4(), tints = ['#ffffff', '#ffe2d2', '#e6dcf2', '#ffd9c4'].map(c => new THREE.Color(c));
  roofs.forEach((f, i) => { top.setMatrixAt(i, m.makeTranslation(f.x, f.h + 0.015, f.z)); top.setColorAt(i, tints[Math.floor(f.tint * 4)]); }); top.receiveShadow = true; top.frustumCulled = false; world.add(top);
  const parts: Part[] = [], bulbs: Part[] = [], halo: number[] = [], E = HALF - 0.35;
  const pot = (x: number, y: number, z: number, k: number) => { parts.push([can, '#b5623f', [x, y + 0.3 * k, z], [0, 0, 0], [0.42 * k, 0.6 * k, 0.42 * k]], [tube, '#c9775a', [x, y + 0.58 * k, z], [0, 0, 0], [0.47 * k, 0.1 * k, 0.47 * k]]); for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = r() * 0.42 * k; parts.push([cone4, r() < 0.5 ? '#4f8a4a' : '#6ba655', [x + Math.cos(a) * d, y + (0.8 + r() * 0.35) * k, z + Math.sin(a) * d], [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8], [0.13 * k, 0.75 * k, 0.05 * k]]); } };
  for (const b of blocks) if (b.kind === 'unit') pot(b.x + 1.1, b.top, b.z + 0.6 * (r() < 0.5 ? -1 : 1), 0.8 + r() * 0.3);
  for (const f of roofs) for (const side of [-1, 1]) {
    if (r() < 0.4) continue; const x = f.x + side * E, n = 14, y = (k: number) => f.h + 5.2 - Math.sin(k / n * Math.PI * 2 % Math.PI) * 1.1; // two swags along one edge, on three posts
    for (const z of [-E, 0, E]) parts.push([tube, '#5c3f38', [x, f.h + 2.6, f.z + z], [0, 0, 0], [0.07, 5.2, 0.07]]);
    for (let k = 0; k <= n; k++) { const z = f.z - E + k / n * E * 2; bulbs.push([globe, '#ffe0a0', [x, y(k) - 0.14, z], [0, 0, 0], [0.12, 0.15, 0.12]]); halo.push(x, y(k) - 0.14, z); if (k) { const d = E * 2 / n, dy = y(k) - y(k - 1); parts.push([box, '#33293a', [x, (y(k) + y(k - 1)) / 2, z - d / 2], [-Math.atan2(dy, d), 0, 0], [0.03, 0.03, Math.hypot(d, dy)]]); } }
  }
  const dress = new THREE.Mesh(sculpt(parts), flat); dress.castShadow = dress.receiveShadow = true; world.add(dress, new THREE.Mesh(sculpt(bulbs), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,215,140,.8)'); k.addColorStop(0.3, 'rgba(255,170,80,.3)'); k.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3)); world.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 1.7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })));
}
(function buildCity() {
  const parts: Part[] = [], lit: Part[] = []; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const windows = (x: number, z: number, w: number, d: number, y0: number, y1: number, step: number) => { // amber panes on all four faces
    for (let y = y1; y > y0; y -= step) for (let k = -w / 2 + 2.4; k < w / 2 - 1; k += 3.6) for (const side of [0, 1, 2, 3]) {
      if (r() < 0.52) continue; const c = r() < 0.12 ? '#8fd8ff' : r() < 0.35 ? '#ff9f4a' : AMBER, g = 0.55 + r() * 0.6, o = 0.06;
      const p = [[x + k, y, z + d / 2 + o], [x + k, y, z - d / 2 - o], [x + w / 2 + o, y, z + k], [x - w / 2 - o, y, z + k]][side];
      lit.push([box, c, p, [0, 0, 0], side < 2 ? [1.5, 1.9, 0.08] : [0.08, 1.9, 1.5], g]);
    }
  };
  for (const f of roofs) {
    const top = ['#39436f', '#41446f', '#334a69', '#48446c'][Math.floor(f.tint * 4)], w = HALF * 2;
    parts.push([box, '#54426a', [f.x, f.h - 15.2, f.z], [0, 0, 0], [w, 30, w]], [box, top, [f.x, f.h - 0.1, f.z], [0, 0, 0], [w, 0.2, w]]);
    for (const k of [-1, 1]) parts.push([box, '#e0bfae', [f.x + k * (HALF - 0.2), f.h + 0.05, f.z], [0, 0, 0], [0.4, 0.22, w]], [box, '#e0bfae', [f.x, f.h + 0.05, f.z + k * (HALF - 0.2)], [0, 0, 0], [w, 0.22, 0.4]]); // a pale rim: the edge you jump from
    windows(f.x, f.z, w, w, -14, f.h - 2.6, 4.2);
  }
  for (const b of blocks) {
    const m = (b.y + b.top) / 2, t = b.top - b.y;
    if (b.kind === 'chimney') { parts.push([box, '#a8604c', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]], [box, '#c98a72', [b.x, b.top - 0.15, b.z], [0, 0, 0], [b.w * 2 + 0.3, 0.3, b.d * 2 + 0.3]]); for (const k of [-0.5, 0.5]) parts.push([tube, '#7a4038', [b.x + k, b.top + 0.3, b.z], [0, 0, 0], [0.28, 0.7, 0.28]]); }
    else if (b.kind === 'unit') { parts.push([box, '#b9b6c4', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]], [tube, '#4a4a5c', [b.x - 0.6, b.top + 0.03, b.z], [0, 0, 0], [0.9, 0.1, 0.9]], ...[0, 1, 2].map((k): Part => [box, '#85829a', [b.x, b.y + 0.35 + k * 0.28, b.z], [0, 0, 0], [b.w * 2 + 0.06, 0.08, b.d * 2 + 0.06]])); for (const k of [0, 1.05, 2.1]) parts.push([box, '#dcd9e2', [b.x - 0.6, b.top + 0.1, b.z], [0, k, 0], [1.6, 0.05, 0.16]]); }
    else if (b.kind === 'skylight') { parts.push([box, '#85829a', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]]); for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) lit.push([box, AMBER, [b.x + x, b.top, b.z + z], [0, 0, 0], [2.1, 0.08, 1.45], 0.95]); }
    else { parts.push([tube, '#96664a', [b.x, b.y + 3.4, b.z], [0, 0, 0], [1.75, 2.9, 1.75]], [cone, '#6e4a44', [b.x, b.top + 0.1, b.z], [0, 0, 0], [2.1, 1.2, 2.1]], ...[2.4, 3.4, 4.4].map((y): Part => [tube, '#5c3f38', [b.x, b.y + y, b.z], [0, 0, 0], [1.79, 0.1, 1.79]]), [box, '#5c3f38', [b.x, b.y + 1.9, b.z], [0, 0, 0], [3.4, 0.2, 3.4]]); for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) parts.push([box, '#5c3f38', [b.x + x, b.y + 1, b.z + z], [0, 0, 0], [0.24, 2, 0.24]]); }
  }
  for (let k = -4; k <= 4; k++) for (const [x, z] of [[k, -4], [k, 4], [-4, k], [4, k]]) { // taller neighbours wall the block in
    const h = 9 + r() * 15, cx = x * CELL * 0.985 + Math.sign(Math.abs(x) === 4 ? x : 0) * 0.6, cz = z * CELL * 0.985 + Math.sign(Math.abs(z) === 4 ? z : 0) * 0.6;
    parts.push([box, '#41376a', [cx, h - 25, cz], [0, 0, 0], [37.4, 50, 37.4]], [box, '#8a6f94', [cx, h + 0.1, cz], [0, 0, 0], [37.8, 0.4, 37.8]]); windows(cx, cz, 37.4, 37.4, 0, h - 2.4, 3.8);
  }
  for (let k = 0; k < 70; k++) { const a = k / 70 * 6.283 + r() * 0.05, d = 205 + r() * 90, h = 22 + r() * 58, w = 13 + r() * 14, x = Math.sin(a) * d, z = Math.cos(a) * d; parts.push([box, '#2c2b5e', [x, h / 2 - 20, z], [0, 0, 0], [w, h + 40, w]]); if (r() < 0.3) parts.push([cone4, '#2c2b5e', [x, h + 5, z], [0, Math.PI / 4, 0], [w * 0.6, 10, w * 0.6]]); }
  const city = new THREE.Mesh(sculpt(parts), flat); city.receiveShadow = true; city.castShadow = true;
  world.add(city, new THREE.Mesh(sculpt(lit), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  dressRoofs();
})();

// The cat is the one figure with moving joints; everything else is drawn in batches.
const CAT_FUR = CHEAP ? 14 : 20;
export const CAT = (() => {
  const g = new THREE.Group(), body = new THREE.Group(), fur = '#4a4653', white = '#f6efe6', skin = skinMat(24), coat = furMat(0.1, CAT_FUR, 26), hard = hardMat();
  const part = (P: Lump[] | null, extra: Part[] | null, geo?: THREE.BufferGeometry) => { const o = new THREE.Group(), a = geo || melt(P!, 0.05), m = new THREE.Mesh(a, skin), f = new THREE.InstancedMesh(a, coat, CAT_FUR), one = new THREE.Matrix4(); for (let i = 0; i < CAT_FUR; i++) f.setMatrixAt(i, one); f.frustumCulled = false; m.castShadow = true; m.receiveShadow = f.receiveShadow = true; o.add(m, f); if (extra) { const e = new THREE.Mesh(sculpt(extra), hard); e.castShadow = true; o.add(e); } return o; };
  body.add(part([lump([0, 0.76, -0.62], [0, 0.8, 0.36], 0.5, 0.47, fur, { k: 0.2 }), lump([0, 0.86, 0.36], [0, 1.2, 0.6], 0.42, 0.38, fur, { k: 0.2 }), orb([0, 0.7, 0.55], 0.35, white, { k: 0.12, w: 1.6 })],
    [[new THREE.TorusGeometry(0.53, 0.06, 12, 36), '#ff4f93', [0, 1.02, 0.52], [Math.PI / 2 - 0.5, 0, 0], [1, 1, 1], 1.3], [globe, '#ffc94a', [0, 0.74, 1.04], [0, 0, 0], [0.13, 0.13, 0.13], 1.2]]));
  const [hp, hx] = catHead([0, 0, 0], HEAD, fur, white, false), head = part(hp, hx); head.position.set(0, 1.55, 0.82); body.add(head);
  const leg = melt([lump([0, 0, 0], [0, -0.42, 0.02], 0.22, 0.15, fur, { k: 0.1 }), orb([0, -0.48, 0.09], 0.185, white, { k: 0.06, w: 1.8, sq: [1, 0.8, 1.15] })], 0.045);
  const legs = [[-1, 0.42], [1, 0.42], [-1, -0.6], [1, -0.6]].map(([k, z]) => { const l = part(null, null, leg); l.position.set(k * 0.29, 0.64, z); body.add(l); return l; });
  const bit = (c: string) => melt([lump([0, 0, 0.02], [0, 0, -0.36], 0.155, 0.15, c)], 0.045), dark = bit(fur), tip = bit(white), tail: THREE.Group[] = []; let at = body;
  for (let k = 0; k < 5; k++) { const t = part(null, null, k > 3 ? tip : dark); t.position.set(0, k ? 0 : 0.95, k ? -0.33 : -1.0); at.add(t); at = t; tail.push(t); }
  g.add(body); world.add(g); return Object.assign(g, { joints: { body, head, legs, tail } });
})();
function poseCat(t: number, c: Cat, x: number, y: number, z: number): void {
  const { body, head, legs, tail } = CAT.joints, k = clamp(c.s / 22, 0, 1.2), run = c.run * 0.62, slide = c.slide > 0;
  CAT.position.set(x, y, z); CAT.rotation.set(0, c.yaw, 0); CAT.scale.setScalar(1);
  const gait = c.s > 1 && c.ground && !slide ? 1 : 0, bound = Math.sin(run) * gait * k;
  body.rotation.set((c.ground ? bound * 0.16 : clamp(-c.vy * 0.03, -0.4, 0.4)) + (slide ? -0.12 : 0), 0, -c.lean * 0.38 * k); body.position.y = slide ? -0.26 : Math.abs(Math.cos(run)) * 0.24 * gait * k; body.scale.set(1, 1, 1 + bound * 0.12);
  legs.forEach((l, i) => { const front = i < 2; l.rotation.x = slide ? (front ? -1.45 : 1.45) : !c.ground ? (front ? -1.1 : 1.1) : gait ? Math.sin(run + (front ? 0 : Math.PI * 0.8) + (i % 2) * 0.45) * (0.45 + 0.7 * k) : 0; });
  head.rotation.set(-body.rotation.x * 0.8, 0, 0); tail.forEach((s, i) => { s.rotation.x = i ? mix(0.36, -0.02, k) : mix(0.75, 0.1, k); s.rotation.y = Math.sin(t * (3 + k * 9) - i * 0.7) * mix(0.16, 0.22, k); });
}

type Drawn = Kind | 'bag' | 'treat' | 'yarn' | 'shot' | 'puff';
interface Batch { solid: THREE.InstancedMesh[]; fur: THREE.InstancedMesh | null; all: THREE.InstancedMesh[] }
const MAX: Record<Drawn, number> = { pigeon: 150, raccoon: 150, binner: 150, tomcat: 150, king: 3, bag: 30, treat: 200, yarn: 8, shot: 40, puff: 260 }, batch = {} as Record<Drawn, Batch[]>;
const LAYERS = 10, FURMAX = 16, skinFoe = skinMat(), coatFoe = furMat(0.1, LAYERS, 18), hardFoe = hardMat(), kingMats = [skinMat(), hardMat()], kingCoat = furMat(0.1, LAYERS, 30);
let furNear = CHEAP ? 7 : 12, furCut = 0, kingHides = false; // how many foes wear full fur this frame, and how near that is
/** One batch: solid layers in list, and a fur layer that only near ones use. */
function batchOf(kind: Drawn, list: [THREE.BufferGeometry, THREE.Material][], coat?: THREE.Material, geo?: THREE.BufferGeometry): Batch {
  const make = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, new THREE.Color(1, 1, 1)); world.add(o); return o; };
  const b: Batch = { all: [], solid: list.map(([g, m]) => { const o = make(g, m, MAX[kind]); o.castShadow = kind !== 'puff' && kind !== 'treat'; return o; }), fur: coat ? make(geo!, coat, LAYERS * (kind === 'king' ? 3 : FURMAX)) : null }; b.all = b.fur ? [...b.solid, b.fur] : b.solid; return b;
}
for (const kind of Object.keys(FURRY) as (keyof typeof FURRY)[]) batch[kind] = [0, 1].map(f => { const [P, hard] = FURRY[kind](f), g = melt(P, 0.065); if (kind === 'raccoon' && !f) batch.king = [batchOf('king', [[g.clone().scale(2.45, 2.45, 2.45), kingMats[0]], [sculpt(MODELS.king()), kingMats[1]]], kingCoat, g.clone().scale(2.45, 2.45, 2.45))]; return batchOf(kind, [[g, skinFoe], [sculpt(hard), hardFoe]], coatFoe, g); });
for (const kind of ['bag', 'treat', 'yarn', 'shot', 'puff'] as const) batch[kind] = [batchOf(kind, [[sculpt(MODELS[kind]()), flat]])];
/** Fades the King while he stands between the camera and the cat. */
function fadeKing(x: number, y: number, z: number): void {
  const e = state.king; let hides = false;
  if (e) { const dx = x - eye.position.x, dz = z - eye.position.z, l = Math.hypot(dx, dz) || 1, along = ((e.x - eye.position.x) * dx + (e.z - eye.position.z) * dz) / l, side = Math.abs((e.x - eye.position.x) * dz - (e.z - eye.position.z) * dx) / l; hides = along > -3 && along < l + 0.5 && side < 4.5; }
  kingHides = hides; for (const m of kingMats) { if (m.transparent !== hides) { m.transparent = hides; m.depthWrite = !hides; m.needsUpdate = true; } m.opacity = hides ? 0.22 : 1; }
}
/** Drops fur, then sharpness, on a machine that cannot keep up. */
const pace = { last: 0, sum: 0, n: 0 };
function keepPace(): void {
  if (CHEAP) return; const now = performance.now(), d = now - pace.last; pace.last = now; if (d > 250) return; pace.sum += d; if (++pace.n < 90) return;
  const mean = pace.sum / pace.n; pace.sum = pace.n = 0; if (mean < 23) return; if (furNear > 0) furNear = furNear > 6 ? 5 : 0; else if (gl.getPixelRatio() > 1) { gl.setPixelRatio(1); fit(); }
}
const soft = new THREE.MeshBasicMaterial({ color: '#050818', transparent: true, opacity: 0.42, depthWrite: false }), blob = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), soft, 200); blob.frustumCulled = false; world.add(blob);
const warnMat = new THREE.MeshBasicMaterial({ color: '#fff27a', toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), marks = new THREE.InstancedMesh(new THREE.RingGeometry(0.84, 1, 28).rotateX(-Math.PI / 2), warnMat, 30); marks.frustumCulled = false; world.add(marks);
const waves = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; world.add(m); return m; });
const T = 44, streakGeo = new THREE.BufferGeometry(); streakGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(T * 6), 3)); streakGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(T * 6), 3));
{ const ix: number[] = []; for (let i = 0; i < T - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); streakGeo.setIndex(ix); }
const streak = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })); streak.frustumCulled = false; world.add(streak);
const cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new THREE.LineBasicMaterial({ color: '#ffc1df' })); cord.frustumCulled = false; world.add(cord);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(0, 0, 0), _s = V(1, 1, 1), _c = new THREE.Color();
export function put(kind: Drawn, frame: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, s = 1, colour?: THREE.Color, near = false): void {
  const b = batch[kind][frame % batch[kind].length], n = b.solid[0].count; if (n >= MAX[kind]) return; colour = colour || _c.setRGB(1, 1, 1);
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s)); for (const m of b.solid) { m.setMatrixAt(n, _m); m.setColorAt(n, colour); m.count++; }
  if (near && b.fur && b.fur.count + LAYERS <= b.fur.instanceMatrix.count) for (let i = 0; i < LAYERS; i++) { b.fur.setMatrixAt(b.fur.count, _m); b.fur.setColorAt(b.fur.count++, colour); }
}
function shade3(x: number, _y: number, z: number, r: number): void { const f = roofAt(x, z); if (!f || blob.count >= 200) return; blob.setMatrixAt(blob.count++, _m.compose(_p.set(x, f.h + 0.05, z), _q.identity(), _s.set(r, 1, r))); }
export function clearBatches(): void { for (const k in batch) batch[k as Drawn].forEach(b => b.all.forEach(m => { m.count = 0; })); blob.count = 0; marks.count = 0; }
export function sendBatches(): void { for (const k in batch) batch[k as Drawn].forEach(b => b.all.forEach(m => { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; })); blob.instanceMatrix.needsUpdate = true; marks.instanceMatrix.needsUpdate = true; }
export function paintSky(k: number): void {
  let i = 0; while (i < SKY.length - 2 && k > SKY[i + 1][0]) i++;
  const f = clamp((k - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1), u = sky.material.uniforms;
  u.a.value.lerpColors(SKY[i][1], SKY[i + 1][1], f); u.b.value.lerpColors(SKY[i][2], SKY[i + 1][2], f); world.fog!.color.copy(u.b.value).lerp(u.a.value, 0.35);
  const dawn = clamp((k - 0.6) / 0.4, 0, 1); hemi.intensity = mix(1.6, 2.3, dawn); moon.intensity = mix(2.4, 3, dawn); moon.color.set('#cfd8ff').lerp(_c.set('#ffc49a'), dawn); stars.material.opacity = 1 - dawn;
}
export function drawWorld(x: number, y: number, z: number): void { // everything but the camera
  const c = state.cat, t = state.t; clearBatches(); fadeKing(x, y, z); paintSky(clamp(t / tune.night, 0, 1));
  const a = scene === 'play' ? ALPHA : 1; poseCat(t, c, x, y, z); CAT.visible = !(c.safe > 0 && scene === 'play' && c.hp < c.max && Math.floor(t * 18) % 2 && c.safe < tune.safe_time); shade3(x, y, z, 0.85);
  const far = (e: Foe) => Math.hypot(e.x - eye.position.x, e.y - eye.position.y, e.z - eye.position.z); furCut = furNear ? Math.min(34, state.foes.map(far).sort((p, q) => p - q)[furNear] || 34) : 0;
  for (const e of state.foes) {
    const ex = mix(e.px, e.x, a), ey = mix(e.py, e.y, a), ez = mix(e.pz, e.z, a), fly = e.kind === 'pigeon' && e.mode !== 'peck';
    if (scene !== 'results' && Math.hypot(ex - eye.position.x, ey + 0.8 - eye.position.y, ez - eye.position.z) < (e.kind === 'king' ? 3.5 : 5.5 + KINDS[e.kind].r)) continue; // right against the lens
    const beat = fly ? Math.floor(t * (e.mode === 'swoop' ? 4 : 11) + e.step) : Math.floor(e.step), hop = fly ? 0 : Math.abs(Math.sin(e.step * Math.PI)) * 0.18;
    const colour = e.hit > 0 ? _c.setRGB(3, 3, 3) : e.warn && Math.floor(t * 14) % 2 ? _c.setRGB(1.9, 0.85, 0.5) : _c.setRGB(1, 1, 1);
    const tip = e.kind === 'pigeon' ? (e.mode === 'swoop' ? 0.45 : e.mode === 'peck' ? Math.max(0, Math.sin(t * 5 + e.step)) * 0.7 : -0.15) : e.kind === 'tomcat' && e.mode === 'wind' ? -0.12 : e.mode === 'swipe' ? 0.35 : 0;
    put(e.kind, beat, ex, ey + hop, ez, tip, e.yaw, fly ? Math.sin(t * 2 + e.step) * 0.15 : 0, e.kind === 'king' ? 1 : 1.05, colour, e.kind === 'king' ? !kingHides && furNear > 0 : far(e) < furCut); shade3(ex, ey, ez, KINDS[e.kind].r * 0.95);
  }
  for (const f of state.flung) put(f.kind, 0, f.x, f.y, f.z, f.a, f.yaw, f.a * 0.6, Math.min(1, f.t * 2.5) * (f.kind === 'king' ? 1 : 1.05));
  for (const b of state.bags) { put('bag', 0, b.x, b.y, b.z, b.spin, 0, b.spin * 0.7, 1); if (marks.count < 30) marks.setMatrixAt(marks.count++, _m.compose(_p.set(b.tx, b.ty + 0.12, b.tz), _q.identity(), _s.set(2.5, 1, 2.5).multiplyScalar(0.55 + 0.45 * Math.max(0, b.t / 1.15)))); }
  for (const p of state.treats) put('treat', 0, p.x, p.y + Math.sin(p.spin * 1.4) * 0.1, p.z, 0, p.spin, 0, p.heal ? 2.4 : 0.85 + Math.min(1, p.xp * 0.09), p.heal ? _c.set('#ffb0d8') : undefined);
  for (const s of state.shots) put('shot', 0, s.x, s.y, s.z, 0, Math.atan2(s.vx, s.vz), 0, 1.2);
  for (const o of yarns()) put('yarn', 0, o.x, o.y, o.z, t * 5, 0, t * 3, 1);
  cord.visible = !!lv('wrecker'); if (cord.visible) { const w = wrecker(); put('yarn', 0, w.x, w.y, w.z, t * 5, 0, t * 3, 3.4); const q = cord.geometry.attributes.position; q.setXYZ(0, x, y + 1, z); q.setXYZ(1, w.x, w.y, w.z); q.needsUpdate = true; }
  for (const p of state.puffs) put('puff', 0, p.x, p.y, p.z, p.t * 9, p.t * 7, 0, Math.min(1.5, p.t * 3.2), _c.set(p.c));
  waves.forEach((m, i) => { const r = state.rings[i]; m.visible = !!r; if (!r) return; m.position.set(r.x, r.y + (r.foe ? 0.7 : 0.9), r.z); m.scale.set(r.r, r.foe ? 1.4 : 1.8, r.r); m.material.color.set(r.foe ? '#fff27a' : '#ff9fd0'); m.material.opacity = 0.65 * (1 - r.r / r.max * 0.7); });
  const pos = streakGeo.attributes.position, col = streakGeo.attributes.color, pow = clamp((c.s - 6) / 18, 0, 1.3), n = state.trail.length, long = 6 + pow * 38;
  for (let i = 0; i < T; i++) {
    const p = i === 0 || !n ? [x, y + 0.75, z, c.yaw] : state.trail[Math.min(i, n - 1)], f = Math.max(0, 1 - i / long), w = (0.12 + 0.5 * pow) * f, k = f * pow; _c.set(PINK);
    pos.setXYZ(i * 2, p[0] + Math.cos(p[3]) * w, p[1] + w * 0.8, p[2] - Math.sin(p[3]) * w); pos.setXYZ(i * 2 + 1, p[0] - Math.cos(p[3]) * w, p[1] - w * 0.4, p[2] + Math.sin(p[3]) * w); col.setXYZ(i * 2, _c.r * k, _c.g * k, _c.b * k); col.setXYZ(i * 2 + 1, _c.r * k * 0.7, _c.g * k * 0.5, _c.b * k * 1.6);
  }
  pos.needsUpdate = col.needsUpdate = true; sendBatches();
  lamp.position.set(eye.position.x, eye.position.y + 5, eye.position.z); lamp.target.position.set(x, y, z);
  moon.position.set(x - 34, 62, z - 40); moon.target.position.set(x, y, z);
}
export function shoot(px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov: number): void { eye.fov = fov; eye.updateProjectionMatrix(); eye.position.set(px, py, pz); eye.lookAt(tx, ty, tz); sky.position.set(px, 0, pz); stars.position.copy(sky.position); gl.render(world, eye); }
let zoom = 0;
export function render3(): void {
  keepPace();
  const c = state.cat, x = mix(c.px, c.x, ALPHA), y = mix(c.py, c.y, ALPHA), z = mix(c.pz, c.z, ALPHA), k = clamp(c.s / tune.top_speed, 0, 1.3); zoom = mix(zoom, k, 0.08);
  drawWorld(x, y, z); const yaw = state.cam.yaw, d = 10.5 + zoom * 2.5, j = state.cam.shake * state.cam.shake * 0.5, sx = Math.sin(state.t * 91) * j, sy = Math.sin(state.t * 77) * j; state.cam.y = state.cam.y === undefined ? y : mix(state.cam.y, y, 0.16);
  shoot(x - Math.sin(yaw) * d + sx, Math.max(state.cam.y, y - 3) + 5.6 + sy, z - Math.cos(yaw) * d, x + Math.sin(yaw) * 5, state.cam.y + 1.6 + sy, z + Math.cos(yaw) * 5, 60 + zoom * tune.camera_wide);
}
/** Where a point in the world is on the overlay, or null behind the camera. */
export function onScreen(x: number, y: number, z: number): [number, number] | null { _p.set(x, y, z).project(eye); return _p.z > 1 ? null : [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H]; }
