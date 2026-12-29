// The 3D scene: sky, city, the cat, the crowd, and the camera behind the cat.
import * as THREE from 'three';
import type { Cat, Foe, Kind } from './game/types';
import type { Lump, Part } from './models';
import { Effects } from './effects';
import { CHEAP, H, W, fit, onFit } from './screen';
import { FURRY, HEAD, MODELS, V, along, ball, box, can, catHead, cone, cone4, furMat, globe, hardMat, lump, melt, orb, sculpt, skinMat, tube, through } from './models';
import { CELL, HALF, blocks, roofAt, roofs } from './game/city';
import { AMBER, PINK } from './game/colours';
import { clamp, makeRng, mix } from './game/maths';
import type { Surface } from './textures';
import { boxUv, bricks, crumple, pavers, planks, plaster, sheet, windowPane, wool } from './textures';
import { KINDS, lv, scene, state, wrecker, yarns } from './game/sim';
import { tune } from './config';

let ALPHA = 1; // how far the frame is between the last two steps
export const setAlpha = (a: number): void => { ALPHA = a; };
// ---- The 3D scene ---------------------------------------------------------------------------
export const view = document.querySelector<HTMLCanvasElement>('#view')!;
const gl = new THREE.WebGLRenderer({ canvas: view, antialias: false });
gl.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 2)); gl.shadowMap.enabled = !CHEAP; gl.shadowMap.type = THREE.VSMShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.4;
/** The effects on the finished picture; F steps through how much is on. */
export const fx = new Effects(gl);
function fit3(w: number, h: number, top: string): void { gl.setSize(w, h, false); view.style.width = w + 'px'; view.style.height = h + 'px'; view.style.marginTop = top; }
onFit.run = fit3;
/** The strength a painted shadow needs to look this dark: the effects blend in linear light, which weakens it. */
const dark = (a: number): number => CHEAP ? a : 1 - (1 - a) ** 2.2;
/** Where the moon stands; its light comes from there too. */
const MOON_AT = V(135, 165, -380).normalize();
const world = new THREE.Scene(); world.fog = new THREE.Fog('#1b2a63', 60, 230);
const eye = new THREE.PerspectiveCamera(62, W / H, 0.1, 700);
const hemi = new THREE.HemisphereLight('#c3c9ff', '#a06a58', 1.6), moon = new THREE.DirectionalLight('#cfd8ff', 2.4);
moon.castShadow = !CHEAP; moon.shadow.mapSize.set(1024, 1024); moon.shadow.radius = 5; moon.shadow.blurSamples = 10; Object.assign(moon.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.05;
const lamp = new THREE.DirectionalLight('#ffd0ae', 1.3); // warm light from behind the camera, so faces and fur read
world.add(hemi, moon, moon.target, lamp, lamp.target);
const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
/** Clouds all around, baked once: red is how thick, green how much moon comes through. */
const CLOUDS = (() => {
  const t = new THREE.WebGLRenderTarget(CHEAP ? 512 : 1024, CHEAP ? 256 : 512, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }), s = new THREE.Scene();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { moonAt: { value: MOON_AT } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; uniform vec3 moonAt;
    float h(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.); return mix(mix(mix(h(i), h(i + o.yxx), f.x), mix(h(i + o.xyx), h(i + o.yyx), f.x), f.y), mix(mix(h(i + o.xxy), h(i + o.yxy), f.x), mix(h(i + o.xyy), h(i + 1.), f.x), f.y), f.z); }
    float puffs(vec3 d){ vec3 p = vec3(d.x, 0., d.z) / (max(d.y, 0.) + .16) * .85 + vec3(7., d.y * 2., 3.); p += .5 * vec3(n(p * 1.3), 0., n(p * 1.3 + 9.)); float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * n(p); p = p * 2.07 + 4.; a *= .5; } return s; }
    void main(){ float a = (vUv.x - .5) * 6.2831853, y = sin((vUv.y - .5) * 3.14159265), q = sqrt(1. - y * y); vec3 d = vec3(sin(a) * q, y, cos(a) * q);
      float c = smoothstep(.46, .74, puffs(d)), t = smoothstep(.46, .8, puffs(normalize(d + (moonAt - d) * .07))); gl_FragColor = vec4(c * smoothstep(-.02, .1, y), clamp(1. - t * .85, 0., 1.), 0., 1.); }` }));
  s.add(m); gl.setRenderTarget(t); gl.render(s, new THREE.Camera()); gl.setRenderTarget(null); return t.texture;
})();
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, k: { value: 0 }, clouds: { value: CLOUDS }, moonAt: { value: MOON_AT } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 a, b, moonAt; uniform float k; uniform sampler2D clouds; varying vec3 d;
    void main(){ vec3 v = normalize(d); vec3 base = mix(b, a, smoothstep(-.05, .55, v.y)); float near = max(0., dot(v, moonAt));
      vec2 c = texture2D(clouds, vec2(atan(v.x, v.z) / 6.2831853 + .5, asin(v.y) / 3.14159265 + .5)).rg; vec3 light = mix(vec3(.62, .68, 1.), vec3(1.5, .82, .55), k);
      base += light * (pow(near, 6.) * .10 + pow(near, 60.) * .35 + pow(near, 500.) * 1.4) + b * exp(-abs(v.y) * 9.) * .35; // the moon's halo, and the glow of the town
      vec3 cloud = mix(a * .7 + b * .25, b * .75 + light * (.10 + .9 * pow(near, 5.)), c.g); gl_FragColor = vec4(mix(base, cloud, c.r * .8), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -2; world.add(sky);
const DIM = CHEAP ? 1 : 0.62; // the tone curve lifts the sky, so it starts lower
const SKY = ([[0, '#0d1238', '#4a4488'], [0.55, '#1a1950', '#8a5290'], [0.85, '#3a357f', '#dc7f8c'], [1, '#6f86d8', '#ffbd8c']] as [number, string, string][]).map(([k, a, b]): [number, THREE.Color, THREE.Color] => [k, new THREE.Color(a).multiplyScalar(DIM), new THREE.Color(b).multiplyScalar(DIM)]);
const _c = new THREE.Color(), _w = new THREE.Color('#ffd9a0');
const stars = (() => { const p: number[] = []; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) { const a = r() * 6.28, y = 0.08 + r() * 0.9, q = Math.sqrt(1 - y * y); p.push(Math.sin(a) * q * 460, y * 460, Math.cos(a) * q * 460); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: 2.2, sizeAttenuation: false, transparent: true, fog: false })); })();
const moonBall = new THREE.Mesh(sculpt([[new THREE.IcosahedronGeometry(26, 2), '#fff6da'], [ball, '#e2d9b8', [-8, 6, 22], [0, 0, 0], [6, 5, 3]], [ball, '#e2d9b8', [9, -7, 21], [0, 0, 0], [8, 7, 3]]]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, color: new THREE.Color(2.6, 2.5, 2.3) }));
moonBall.position.set(135, 165, -380); moonBall.lookAt(0, 0, 0); world.add(stars, moonBall);

const FINE = CHEAP ? 256 : 768; // pixels across a surface
const CEMENT = plaster(FINE / 2), WOOD = planks(FINE / 2);
/** What smooth surfaces mirror at five moments between night and dawn: the sky, the glow of the streets, lit windows and bulbs. */
const MIRRORS = (() => {
  const s = new THREE.Scene(), r = makeRng(21), p = new THREE.PMREMGenerator(gl); s.add(sky.clone());
  const glow = (colour: string, power: number, size: number, a: number, y: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power) })); m.position.set(Math.sin(a) * 36, y, Math.cos(a) * 36); s.add(m); };
  for (let i = 0; i < 34; i++) glow(r() < 0.8 ? '#ffb45e' : '#9fd8ff', 2 + r() * 3, 0.5 + r() * 0.8, r() * 6.28, 1 + r() * 13);
  return [0, 0.55, 0.75, 0.9, 1].map(at => { let made: THREE.Texture | null = null; return { at, get: () => { if (!made) { paintSky(at); made = p.fromScene(s, 0.01, 0.1, 1000).texture; } return made; } }; }); // each is made when its hour first comes, so the game opens sooner
})();
const MIRROR = MIRRORS[0].get(), shiny: THREE.MeshStandardMaterial[] = []; // every material that holds the mirror, to change it as the night goes on
let mirrored = 0;
/** Takes the mirror of the hour; k: 0 at dusk, 1 at dawn. Call before paintSky, which it borrows. */
function turnMirror(k: number): void { let m = 0; MIRRORS.forEach((x, i) => { if (k >= x.at - 0.05) m = i; }); if (m === mirrored) return; mirrored = m; const t = MIRRORS[m].get(); for (const s of shiny) s.envMap = t; }
/** Keeps the mirror to the shine: it must not tint or brighten the colour under it. */
const ONLY_SHINE = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');
const shineOnly: THREE.Material['onBeforeCompile'] = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', ONLY_SHINE); };
/** The same for the roofs, and marks how wet they are, for the reflections in effects.ts. */
const wetShine: THREE.Material['onBeforeCompile'] = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', ONLY_SHINE).replace('#include <opaque_fragment>', CHEAP ? '#include <opaque_fragment>' : '#include <opaque_fragment>\ngl_FragColor.rgb /= 1. + max(0., max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)) - .45); gl_FragColor.a = smoothstep(.2, .66, roughnessFactor);'); };
/** Relief and reflection of a surface. relief: 1 is as baked; shine: how much it mirrors where its roughness map is smooth. */
const deep = (relief: number, shine = 1, onBeforeCompile = shineOnly): THREE.MeshStandardMaterialParameters => ({ normalScale: new THREE.Vector2(relief, relief), envMap: MIRROR, envMapIntensity: shine, aoMapIntensity: 1.25, onBeforeCompile } as THREE.MeshStandardMaterialParameters);
/** Lays a surface over merged shapes. metres: how wide one tile of it is. */
function lay(list: Part[], surface: Surface, metres: number, relief: number, shine: number, extra: THREE.MeshStandardMaterialParameters = {}, shade?: (g: THREE.BufferGeometry) => void): void {
  const g = boxUv(sculpt(list), metres); shade?.(g);
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, ...surface, ...deep(relief, shine), ...extra })); o.castShadow = o.receiveShadow = true; world.add(o);
}
/** Walls get darker the deeper they stand in the alleys: little sky reaches down there. */
function sinkWalls(g: THREE.BufferGeometry): void {
  const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) + 13) / 14, 0, 1), k = mix(0.12, 1, t * t); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
}
/** Soft contact shade on the roofs: around everything that stands there, and along the rims. */
function shadeCorners(): void {
  const pos: number[] = [], col: number[] = [], fall: [number, number][] = [[0, 0.62], [0.22, 0.4], [0.6, 0.16], [1.25, 0]]; // metres out, darkness
  const quad = (p: number[][], a: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); col.push(1, 1, 1, dark(a[i])); } };
  /** Rings around a box; out is 1 outward, -1 inward. */
  const skirt = (x: number, y: number, z: number, w: number, d: number, out: number, dark: number, reach: number) => {
    for (let k = 0; k < fall.length - 1; k++) {
      const [r0, a0] = fall[k], [r1, a1] = fall[k + 1], ring = (r: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * (w + out * r * reach), y, z + j * (d + out * r * reach)]), A = ring(r0), B = ring(r1);
      for (let s = 0; s < 4; s++) { const t = (s + 1) % 4; quad([A[s], A[t], B[t], B[s]], [a0 * dark, a0 * dark, a1 * dark, a1 * dark]); }
    }
  };
  for (const b of blocks) {
    const y = b.y + 0.035;
    if (b.kind === 'tank') { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [b.x + i * 1.1, y, b.z + j * 1.1]); quad(c, [0.42, 0.42, 0.42, 0.42]); skirt(b.x, y, b.z, 1.1, 1.1, 1, 0.68, 1.5); for (const i of [-1.4, 1.4]) for (const j of [-1.4, 1.4]) skirt(b.x + i, y + 0.004, b.z + j, 0.12, 0.12, 1, 0.8, 0.35); }
    else skirt(b.x, y, b.z, b.w, b.d, 1, 1, clamp((b.top - b.y) / 2.2, 0.6, 1.2));
  }
  for (const f of roofs) skirt(f.x, f.h + 0.03, f.z, HALF - 0.4, HALF - 0.4, -1, 0.75, 0.55);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0b0714', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); m.renderOrder = -1; world.add(m);
}
/** Clay pavers, string lights and pots on every roof. */
function dressRoofs(): void {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const clay = pavers(FINE); for (const t of Object.values(clay) as THREE.Texture[]) t.repeat.set(3, 3);
  const top = new THREE.InstancedMesh(new THREE.PlaneGeometry(HALF * 2 - 0.6, HALF * 2 - 0.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ ...clay, ...deep(1.8, 1.5, wetShine) }), roofs.length), m = new THREE.Matrix4(), tints = ['#ffffff', '#ffe2d2', '#e6dcf2', '#ffd9c4'].map(c => new THREE.Color(c));
  roofs.forEach((f, i) => { top.setMatrixAt(i, m.makeTranslation(f.x, f.h + 0.015, f.z)); top.setColorAt(i, tints[Math.floor(f.tint * 4)]); }); top.receiveShadow = true; top.frustumCulled = false; world.add(top);
  const parts: Part[] = [], pots: Part[] = [], posts: Part[] = [], bulbs: Part[] = [], halo: number[] = [], E = HALF - 0.35;
  const pot = (x: number, y: number, z: number, k: number) => { pots.push([can, '#d9805a', [x, y + 0.3 * k, z], [0, 0, 0], [0.42 * k, 0.6 * k, 0.42 * k]], [tube, '#ec9a78', [x, y + 0.58 * k, z], [0, 0, 0], [0.47 * k, 0.1 * k, 0.47 * k]]); for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = r() * 0.42 * k; parts.push([cone4, r() < 0.5 ? '#4f8a4a' : '#6ba655', [x + Math.cos(a) * d, y + (0.8 + r() * 0.35) * k, z + Math.sin(a) * d], [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8], [0.13 * k, 0.75 * k, 0.05 * k]]); } };
  for (const b of blocks) if (b.kind === 'unit') pot(b.x + 1.1, b.top, b.z + 0.6 * (r() < 0.5 ? -1 : 1), 0.8 + r() * 0.3);
  for (const f of roofs) for (const side of [-1, 1]) {
    if (r() < 0.4) continue; const x = f.x + side * E, n = 14, y = (k: number) => f.h + 5.2 - Math.sin(k / n * Math.PI * 2 % Math.PI) * 1.1; // two swags along one edge, on three posts
    for (const z of [-E, 0, E]) posts.push([tube, '#8a6052', [x, f.h + 2.6, f.z + z], [0, 0, 0], [0.07, 5.2, 0.07]]);
    for (let k = 0; k <= n; k++) { const z = f.z - E + k / n * E * 2; bulbs.push([globe, '#ffe0a0', [x, y(k) - 0.14, z], [0, 0, 0], [0.12, 0.15, 0.12]]); halo.push(x, y(k) - 0.14, z); if (k) { const d = E * 2 / n, dy = y(k) - y(k - 1); parts.push([box, '#33293a', [x, (y(k) + y(k - 1)) / 2, z - d / 2], [-Math.atan2(dy, d), 0, 0], [0.03, 0.03, Math.hypot(d, dy)]]); } }
  }
  lay(pots, CEMENT, 1.1, 2, 0.3); lay(posts, WOOD, 1.6, 1.8, 0.3);
  const dress = new THREE.Mesh(sculpt(parts), flat); dress.castShadow = dress.receiveShadow = true; world.add(dress, new THREE.Mesh(sculpt(bulbs), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(5, 4.4, 3.6) })));
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,215,140,.8)'); k.addColorStop(0.3, 'rgba(255,170,80,.3)'); k.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3)); world.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: CHEAP ? 1.7 : 1.2, transparent: true, opacity: CHEAP ? 1 : 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })));
}
(function buildCity() {
  const tall = new THREE.BoxGeometry(1, 1, 1, 1, 14, 1); // sliced, so the shade can deepen on the way down
  const parts: Part[] = [], lit: Part[] = [], walls: Part[] = [], cement: Part[] = [], metal: Part[] = [], panes: { p: number[]; size: number[]; colour: THREE.Color }[][] = [[], [], [], [], []]; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const windows = (x: number, z: number, w: number, d: number, y0: number, y1: number, step: number) => { // amber panes on all four faces
    for (let y = y1; y > y0; y -= step) for (let k = -w / 2 + 2.4; k < w / 2 - 1; k += 3.6) for (const side of [0, 1, 2, 3]) {
      const dark = r() < 0.52, c = r() < 0.12 ? '#8fd8ff' : r() < 0.35 ? '#ff9f4a' : AMBER, g = 0.55 + r() * 0.6, o = 0.06;
      const p = [[x + k, y, z + d / 2 + o], [x + k, y, z - d / 2 - o], [x + w / 2 + o, y, z + k], [x - w / 2 - o, y, z + k]][side];
      panes[dark ? 4 : Math.floor(r() * 4)].push({ p, size: side < 2 ? [1.5, 1.9, 0.08] : [0.08, 1.9, 1.5], colour: dark ? new THREE.Color('#ffffff') : new THREE.Color(c).multiplyScalar(g * 1.35) });
      cement.push([box, '#a08c98', [p[0], y - 1.05, p[2]], [0, 0, 0], side < 2 ? [1.9, 0.18, 0.4] : [0.4, 0.18, 1.9]]); // the sill
    }
  };
  for (const f of roofs) {
    const top = ['#39436f', '#41446f', '#334a69', '#48446c'][Math.floor(f.tint * 4)], w = HALF * 2;
    walls.push([tall, ['#b7a0c0', '#c0a6b4', '#a6a2c4', '#bda2a8'][Math.floor(f.tint * 4)], [f.x, f.h - 15.2, f.z], [0, 0, 0], [w, 30, w]]); parts.push([box, top, [f.x, f.h - 0.1, f.z], [0, 0, 0], [w, 0.2, w]]);
    for (const k of [-1, 1]) cement.push([box, '#f0d2c2', [f.x + k * (HALF - 0.2), f.h + 0.05, f.z], [0, 0, 0], [0.4, 0.22, w]], [box, '#f0d2c2', [f.x, f.h + 0.05, f.z + k * (HALF - 0.2)], [0, 0, 0], [w, 0.22, 0.4]]); // a pale rim: the edge you jump from
    windows(f.x, f.z, w, w, -14, f.h - 2.6, 4.2);
  }
  const tanks: typeof blocks = [], legs: Part[] = [];
  for (const b of blocks) {
    const m = (b.y + b.top) / 2, t = b.top - b.y;
    if (b.kind === 'chimney') { walls.push([box, '#ffd9cc', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]]); cement.push([box, '#e2b8a4', [b.x, b.top - 0.15, b.z], [0, 0, 0], [b.w * 2 + 0.3, 0.3, b.d * 2 + 0.3]]); for (const k of [-0.5, 0.5]) parts.push([tube, '#7a4038', [b.x + k, b.top + 0.3, b.z], [0, 0, 0], [0.28, 0.7, 0.28]]); }
    else if (b.kind === 'unit') { metal.push([box, '#d2d0dc', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]]); parts.push([tube, '#4a4a5c', [b.x - 0.6, b.top + 0.03, b.z], [0, 0, 0], [0.9, 0.1, 0.9]], ...[0, 1, 2].map((k): Part => [box, '#85829a', [b.x, b.y + 0.35 + k * 0.28, b.z], [0, 0, 0], [b.w * 2 + 0.06, 0.08, b.d * 2 + 0.06]])); for (const k of [0, 1.05, 2.1]) parts.push([box, '#dcd9e2', [b.x - 0.6, b.top + 0.1, b.z], [0, k, 0], [1.6, 0.05, 0.16]]); }
    else if (b.kind === 'skylight') { metal.push([box, '#a5a2b8', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]]); for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) lit.push([box, AMBER, [b.x + x, b.top, b.z + z], [0, 0, 0], [2.1, 0.08, 1.45], 0.95]); }
    else { tanks.push(b); parts.push(...[2.4, 3.4, 4.4].map((y): Part => [tube, '#5c3f38', [b.x, b.y + y, b.z], [0, 0, 0], [1.79, 0.1, 1.79]])); legs.push([box, '#8a6052', [b.x, b.y + 1.9, b.z], [0, 0, 0], [3.4, 0.2, 3.4]]); for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) legs.push([box, '#8a6052', [b.x + x, b.y + 1, b.z + z], [0, 0, 0], [0.24, 2, 0.24]]); }
  }
  for (let k = -4; k <= 4; k++) for (const [x, z] of [[k, -4], [k, 4], [-4, k], [4, k]]) { // taller neighbours wall the block in
    const h = 9 + r() * 15, cx = x * CELL * 0.985 + Math.sign(Math.abs(x) === 4 ? x : 0) * 0.6, cz = z * CELL * 0.985 + Math.sign(Math.abs(z) === 4 ? z : 0) * 0.6;
    walls.push([tall, ['#8d7fae', '#94809e', '#7f80ac'][Math.floor(r() * 3)], [cx, h - 25, cz], [0, 0, 0], [37.4, 50, 37.4]]); cement.push([box, '#a88cb0', [cx, h + 0.1, cz], [0, 0, 0], [37.8, 0.4, 37.8]]); windows(cx, cz, 37.4, 37.4, 0, h - 2.4, 3.8);
  }
  for (let k = 0; k < 70; k++) { const a = k / 70 * 6.283 + r() * 0.05, d = 205 + r() * 90, h = 22 + r() * 58, w = 13 + r() * 14, x = Math.sin(a) * d, z = Math.cos(a) * d; parts.push([box, '#2c2b5e', [x, h / 2 - 20, z], [0, 0, 0], [w, h + 40, w]]); if (r() < 0.3) parts.push([cone4, '#2c2b5e', [x, h + 5, z], [0, Math.PI / 4, 0], [w * 0.6, 10, w * 0.6]]); }
  lay(walls, bricks(FINE), 4, 2, 0.35, {}, sinkWalls); lay(cement, CEMENT, 3, 1.8, 0.35); lay(metal, sheet(FINE / 2), 2.6, 1.6, 0.9, { metalness: 0.65 }); lay(legs, WOOD, 1.6, 1.8, 0.3);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), wood = { ...WOOD, ...deep(1.8, 0.45) }, timber = new THREE.MeshStandardMaterial({ ...wood, color: '#c98d68' }), roofing = new THREE.MeshStandardMaterial({ ...wood, color: '#8d625a' });
  for (const [g, mat, up, size] of [[new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), timber, 3.4, [1.75, 2.9, 1.75]], [new THREE.ConeGeometry(1, 1, 24), roofing, 5.5, [2.1, 1.2, 2.1]]] as [THREE.BufferGeometry, THREE.Material, number, [number, number, number]][]) {
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2);
    const o = new THREE.InstancedMesh(g, mat, tanks.length); tanks.forEach((b, i) => o.setMatrixAt(i, M.compose(V(b.x, b.y + up, b.z), Q, V(...size)))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; world.add(o);
  }
  panes.forEach((list, k) => { // lit rooms glow by themselves; dark glass takes the moon
    const map = windowPane(k), o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), k === 4 ? new THREE.MeshStandardMaterial({ map, roughness: 0.08, metalness: 0.2, envMap: MIRROR, envMapIntensity: 1.6 }) : new THREE.MeshBasicMaterial({ map, toneMapped: false, color: new THREE.Color(1.5, 1.4, 1.25) }), list.length);
    list.forEach((w, i) => { o.setMatrixAt(i, M.compose(V(w.p[0], w.p[1], w.p[2]), Q, V(w.size[0], w.size[1], w.size[2]))); o.setColorAt(i, w.colour); }); o.frustumCulled = false; world.add(o);
  });
  const city = new THREE.Mesh(sculpt(parts), flat); city.receiveShadow = true; city.castShadow = true;
  world.add(city, new THREE.Mesh(sculpt(lit), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: new THREE.Color(1.15, 0.9, 0.5) })));
  dressRoofs(); shadeCorners();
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
const FUR = CHEAP ? [7, 7, 7] : [3, 6, 12]; // how many foes wear full fur, by effects level
let furNear = FUR[2], shorn = false, furCut = 0, kingHides = false; // how many foes wear full fur this frame, and how near that is
/** One batch: solid layers in list, and a fur layer that only near ones use. */
function batchOf(kind: Drawn, list: [THREE.BufferGeometry, THREE.Material][], coat?: THREE.Material, geo?: THREE.BufferGeometry): Batch {
  const make = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, new THREE.Color(1, 1, 1)); world.add(o); return o; };
  const b: Batch = { all: [], solid: list.map(([g, m]) => { const o = make(g, m, MAX[kind]); o.castShadow = kind !== 'puff' && kind !== 'treat'; return o; }), fur: coat ? make(geo!, coat, LAYERS * (kind === 'king' ? 3 : FURMAX)) : null }; b.all = b.fur ? [...b.solid, b.fur] : b.solid; return b;
}
for (const kind of Object.keys(FURRY) as (keyof typeof FURRY)[]) batch[kind] = [0, 1].map(f => { const [P, hard] = FURRY[kind](f), g = melt(P, 0.065); if (kind === 'raccoon' && !f) batch.king = [batchOf('king', [[g.clone().scale(2.45, 2.45, 2.45), kingMats[0]], [sculpt(MODELS.king()), kingMats[1]]], kingCoat, g.clone().scale(2.45, 2.45, 2.45))]; return batchOf(kind, [[g, skinFoe], [sculpt(hard), hardFoe]], coatFoe, g); });
for (const kind of ['treat', 'shot', 'puff'] as const) batch[kind] = [batchOf(kind, [[sculpt(MODELS[kind]()), flat]])];
const thinPlastic: THREE.Material['onBeforeCompile'] = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', ONLY_SHINE).replace('#include <lights_fragment_end>', through('1.4', 'vec3(.8, 1.3, .7)')); };
batch.bag = [batchOf('bag', [[boxUv(sculpt(MODELS.bag()), 1.4), new THREE.MeshStandardMaterial({ vertexColors: true, ...crumple(FINE / 2), ...deep(1.6, 0.6, thinPlastic) })]])];
batch.yarn = [batchOf('yarn', [[boxUv(sculpt(MODELS.yarn()), 0.9), new THREE.MeshStandardMaterial({ vertexColors: true, ...wool(FINE / 2), ...deep(1.6, 0.2) })]])];
world.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m.envMap === MIRROR && !shiny.includes(m)) shiny.push(m); });
/** Fades the King while he stands between the camera and the cat. */
function fadeKing(x: number, y: number, z: number): void {
  const e = state.king; let hides = false;
  if (e) { const dx = x - eye.position.x, dz = z - eye.position.z, l = Math.hypot(dx, dz) || 1, along = ((e.x - eye.position.x) * dx + (e.z - eye.position.z) * dz) / l, side = Math.abs((e.x - eye.position.x) * dz - (e.z - eye.position.z) * dx) / l; hides = along > -3 && along < l + 0.5 && side < 4.5; }
  kingHides = hides; for (const m of kingMats) { if (m.transparent !== hides) { m.transparent = hides; m.depthWrite = !hides; m.needsUpdate = true; } m.opacity = hides ? 0.22 : 1; }
}
/** Drops the costly effects, then fur, then sharpness, on a machine that cannot keep up. */
const pace = { last: 0, sum: 0, n: 0 };
function keepPace(): void {
  if (CHEAP) return; const now = performance.now(), d = now - pace.last; pace.last = now; if (d > 250) return; pace.sum += d; if (++pace.n < 90) return;
  const mean = pace.sum / pace.n; pace.sum = pace.n = 0; if (mean < 23) return; if (fx.level > 0) fx.level--; else if (!shorn) shorn = true; else if (gl.getPixelRatio() > 1) { gl.setPixelRatio(1); fit(); }
}
const soft = new THREE.MeshBasicMaterial({ color: '#050818', transparent: true, opacity: dark(0.42), depthWrite: false }), blob = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), soft, 200); blob.frustumCulled = false; world.add(blob);
const warnMat = new THREE.MeshBasicMaterial({ color: CHEAP ? '#fff27a' : new THREE.Color(2.1, 1.5, 0.12), toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), marks = new THREE.InstancedMesh(new THREE.RingGeometry(0.84, 1, 28).rotateX(-Math.PI / 2), warnMat, 30); marks.frustumCulled = false; world.add(marks);
// Things in the air: dust and fireflies around the camera, smoke from the chimneys, sparks off a hit.
const AIR = { value: 0 }, TALL = { value: 720 };
const motes = (() => {
  const r = makeRng(77), n = CHEAP ? 0 : 340, p: number[] = [], q: number[] = []; for (let i = 0; i < n; i++) { p.push(r() * 44, r() * 22, r() * 44); q.push(r(), i % 5 ? 0 : 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(q, 2));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: AIR, tall: TALL },
    vertexShader: `attribute vec2 kind; uniform float t, tall; varying vec3 c; void main(){ vec3 p = position + vec3(t * .5 + sin(t * .7 + kind.x * 40.) * .8, sin(t * .5 + kind.x * 90.) * .7 - t * .12, cos(t * .6 + kind.x * 60.) * .8); p = mod(p - cameraPosition, vec3(44., 22., 44.)) - vec3(22., 11., 22.) + cameraPosition;
      vec4 v = viewMatrix * vec4(p, 1.); float far = -v.z, fade = smoothstep(2., 5., far) * (1. - smoothstep(14., 22., far)); c = (kind.y > .5 ? vec3(1.5, 1.25, .45) * (.35 + .65 * pow(.5 + .5 * sin(t * 2.2 + kind.x * 50.), 3.)) : vec3(.34, .36, .5)) * fade; gl_Position = projectionMatrix * v; gl_PointSize = max(1.5, tall * (kind.y > .5 ? .075 : .045) / max(far, .5)); }`,
    fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c, max(0., 1. - d) * max(0., 1. - d)); }' })); o.frustumCulled = false; o.visible = n > 0; world.add(o); return o;
})();
{ // each chimney breathes seven soft puffs that rise, widen and thin out
  const p: number[] = [], q: number[] = []; if (!CHEAP) blocks.filter(b => b.kind === 'chimney').forEach((b, k) => { for (let i = 0; i < 7; i++) { p.push(b.x, b.top + 0.6, b.z); q.push(i / 7, (k * 0.37) % 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(q, 2));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: AIR, tall: TALL, tint: { value: world.fog!.color } },
    vertexShader: `attribute vec2 kind; uniform float t, tall; varying float a; void main(){ float l = fract(t * .13 + kind.x + kind.y); vec3 p = position + vec3(l * l * 3.2 + sin(l * 7. + kind.y * 20.) * .25 * l, l * 5.5, l * 1.2); vec4 v = viewMatrix * vec4(p, 1.); float far = -v.z; a = smoothstep(0., .12, l) * (1. - l) * .34 * smoothstep(4., 10., far) * (1. - smoothstep(60., 110., far)); gl_Position = projectionMatrix * v; gl_PointSize = min(200., tall * (.55 + l * 2.) / max(far, .5)); }`,
    fragmentShader: 'uniform vec3 tint; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float s = max(0., 1. - d * d); gl_FragColor = vec4(tint * .7 + vec3(.16, .15, .2), a * s * s);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); o.frustumCulled = false; o.visible = p.length > 0; world.add(o);
}
const SPARKS = 260, sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3)); sparkGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3)); sparkGeo.setDrawRange(0, 0);
const sparks = new THREE.Points(sparkGeo, new THREE.ShaderMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tall: TALL }, vertexShader: 'uniform float tall; varying vec3 c; void main(){ c = color; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(tall * .26 / max(-v.z, .5), 2., 60.); }',
  fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float s = max(0., 1. - d); gl_FragColor = vec4(c, s * s * s); }' })); sparks.frustumCulled = false; sparks.visible = !CHEAP; world.add(sparks);
/** Every flying scrap carries a spark that burns out before it lands. */
function drawSparks(): void {
  const p = sparkGeo.attributes.position, c = sparkGeo.attributes.color, n = Math.min(SPARKS, state.puffs.length); for (let i = 0; i < n; i++) { const q = state.puffs[i], k = clamp(q.t * 2.6, 0, 1); p.setXYZ(i, q.x - q.vx * 0.03, q.y - q.vy * 0.03, q.z - q.vz * 0.03); _c.set(q.c).lerp(_w, 0.25).multiplyScalar(2.4 * k * k); c.setXYZ(i, _c.r, _c.g, _c.b); }
  sparkGeo.setDrawRange(0, n); p.needsUpdate = c.needsUpdate = true;
}
const waves = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; world.add(m); return m; });
const T = 44, streakGeo = new THREE.BufferGeometry(); streakGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(T * 6), 3)); streakGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(T * 6), 3));
{ const ix: number[] = []; for (let i = 0; i < T - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); streakGeo.setIndex(ix); }
const streak = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })); streak.frustumCulled = false; world.add(streak);
const cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new THREE.LineBasicMaterial({ color: '#ffc1df' })); cord.frustumCulled = false; world.add(cord);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(0, 0, 0), _s = V(1, 1, 1);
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
  u.a.value.lerpColors(SKY[i][1], SKY[i + 1][1], f); u.b.value.lerpColors(SKY[i][2], SKY[i + 1][2], f); u.k.value = clamp((k - 0.6) / 0.4, 0, 1); world.fog!.color.copy(u.b.value).lerp(u.a.value, 0.35);
  const dawn = clamp((k - 0.6) / 0.4, 0, 1); hemi.intensity = mix(1.6, 2.3, dawn); moon.intensity = mix(2.4, 3, dawn); moon.color.set('#cfd8ff').lerp(_c.set('#ffc49a'), dawn); stars.material.opacity = 1 - dawn; fx.dawn = dawn;
}
export function drawWorld(x: number, y: number, z: number): void { // everything but the camera
  const c = state.cat, t = state.t; furNear = shorn ? 0 : FUR[fx.level]; clearBatches(); fadeKing(x, y, z); turnMirror(clamp(t / tune.night, 0, 1)); paintSky(clamp(t / tune.night, 0, 1)); AIR.value = t; fx.focus.set(x, y, z);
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
  pos.needsUpdate = col.needsUpdate = true; sendBatches(); drawSparks();
  lamp.position.set(eye.position.x, eye.position.y + 5, eye.position.z); lamp.target.position.set(x, y, z);
  moon.position.set(x + MOON_AT.x * 80 + 4, y + 46, z + MOON_AT.z * 80); moon.target.position.set(x, y, z);
}
export function shoot(px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov: number): void { eye.fov = fov; eye.updateProjectionMatrix(); eye.position.set(px, py, pz); eye.lookAt(tx, ty, tz); sky.position.set(px, 0, pz); stars.position.copy(sky.position); TALL.value = view.height; if (CHEAP) gl.render(world, eye); else fx.render(world, eye); }
let zoom = 0;
export function render3(): void {
  keepPace();
  const c = state.cat, x = mix(c.px, c.x, ALPHA), y = mix(c.py, c.y, ALPHA), z = mix(c.pz, c.z, ALPHA), k = clamp(c.s / tune.top_speed, 0, 1.3); zoom = mix(zoom, k, 0.08);
  drawWorld(x, y, z); const yaw = state.cam.yaw, d = 10.5 + zoom * 2.5, j = state.cam.shake * state.cam.shake * 0.5, sx = Math.sin(state.t * 91) * j, sy = Math.sin(state.t * 77) * j; state.cam.y = state.cam.y === undefined ? y : mix(state.cam.y, y, 0.16);
  shoot(x - Math.sin(yaw) * d + sx, Math.max(state.cam.y, y - 3) + 5.6 + sy, z - Math.cos(yaw) * d, x + Math.sin(yaw) * 5, state.cam.y + 1.6 + sy, z + Math.cos(yaw) * 5, 60 + zoom * tune.camera_wide);
}
/** Where a point in the world is on the overlay, or null behind the camera. */
export function onScreen(x: number, y: number, z: number): [number, number] | null { _p.set(x, y, z).project(eye); return _p.z > 1 ? null : [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H]; }
