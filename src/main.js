// The game: the one-shot's script, carried over as it was. The grow step splits it
// by what the code does and moves it to TypeScript.
import * as THREE from 'three';
import './upgrades.js';
import './config.js';

'use strict';
// The one-shot's starter: only what the checks read. Keep the fixed step, the clock hook,
// window.game and the play and figures scenes. Everything else is the game's own: replace
// what is marked "the game", and draw every figure in the brief's look, in 2D or with three.js.

// ---- Built to be checked ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.speed is CONFIG.speed.value
const STEP = 1 / 60;            // simulation step in seconds; motion is per second, never per frame
const W = 1280, H = 720;        // logical size; a pixel look lowers it and sets PIXEL
const PIXEL = false;            // pixel looks: whole-number scale, no smoothing
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif'; // round and chunky, like the roofs
const TITLE = 'Ngebut di Atap';
const CONTROLS = ['WASD atau panah: lari', 'Mouse, atau Q dan E: putar kamera', 'Spasi: lompat', 'Shift: meluncur', '1, 2, 3: pilih peningkatan',
  'Esc atau P: jeda', 'M: bisukan suara']; // shown on the title screen
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 }; // a check may inject one
const CHEAP = params.get('render') === 'cheap'; // a headless shot or check: 3D draws cheap; players never see it
let seed;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const events = []; // window.game.events: anything the game wants a run to see

// ---- Screen ---------------------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
function fit() { // fills the window at any size and pixel ratio
  const k = Math.min(innerWidth / W, innerHeight / H);
  const s = PIXEL ? Math.max(1, Math.floor(k)) : k;
  const r = PIXEL ? 1 : s * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  canvas.style.width = Math.round(W * s) + 'px'; canvas.style.height = Math.round(H * s) + 'px';
  canvas.style.marginTop = Math.max(0, Math.floor((innerHeight - H * s) / 2)) + 'px';
  canvas.style.imageRendering = PIXEL ? 'pixelated' : 'auto';
  ctx.setTransform(r, 0, 0, r, 0, 0); ctx.imageSmoothingEnabled = !PIXEL;
  if (typeof fit3 === 'function') fit3(Math.round(W * s), Math.round(H * s), canvas.style.marginTop);
}
addEventListener('resize', fit);
function clear(c) { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }
function text(s, x, y, size, c, align = 'center') {
  ctx.fillStyle = c; ctx.font = `${size}px ${FONT}`; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}

// ---- Input: keys by position (event.code), OS key repeat ignored ------------------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code); // true for one step after the key goes down
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code.startsWith('Shift')) e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('pointerdown', () => startAudio());
addEventListener('blur', () => down.clear());

// ---- Audio: started on first input, mute on M --------------------------------------------
let audio = null, muted = false;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)(); // a check may inject one
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination); audio = { ac, out };
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; }
addEventListener('tune', () => setMuted(muted)); // the tweak panel (an add-on), when added, moved a value: the volume follows
function tone(freq, dur, type = 'square', vol = 0.3) {
  if (!audio || muted) return;
  const t = audio.ac.currentTime, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}

// ---- The game: rules ----------------------------------------------------------------------
const CELL = 38, HALF = 16.5, N = 7, EDGE = 3 * CELL + HALF - 0.8; // seven by seven roofs, 5 m gaps
const PINK = '#ff4fa3', MINT = '#7dffd0', AMBER = '#ffbe62', PALE = '#e9e6ff', ORANGE = '#ff8a2b', NAVY = '#0a1030';
let scene, state;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const lv = id => state.build[id] || 0;
const topSpeed = () => tune.top_speed * (1 + 0.08 * lv('legs'));

/** Slides a note from one pitch to another. */
function slide(a, b, dur, type = 'triangle', vol = 0.2, delay = 0) {
  if (!audio || muted) return;
  const t = audio.ac.currentTime + delay, o = audio.ac.createOscillator(), g = audio.ac.createGain();
  o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.out); o.start(t); o.stop(t + dur);
}
const sfx = {
  jump: () => slide(300, 560, 0.12, 'triangle', 0.12), land: () => slide(130, 70, 0.08, 'sine', 0.2),
  slide: () => slide(700, 180, 0.35, 'sawtooth', 0.05),
  ram: k => { slide(190 + k * 60, 50, 0.16, 'square', 0.12); slide(900, 300, 0.08, 'triangle', 0.08); },
  thud: () => slide(95, 40, 0.25, 'square', 0.2), hurt: () => { slide(620, 240, 0.3, 'sawtooth', 0.13); },
  treat: n => slide(660 * Math.pow(1.06, n), 700 * Math.pow(1.06, n), 0.07, 'triangle', 0.07),
  level: () => [523, 659, 784, 1047].forEach((f, i) => slide(f, f, 0.25, 'triangle', 0.13, i * 0.06)),
  spit: () => slide(420, 160, 0.09, 'square', 0.05), meow: () => { slide(440, 820, 0.18, 'sawtooth', 0.09); slide(820, 330, 0.35, 'sawtooth', 0.09, 0.18); },
  screech: () => slide(1300, 800, 0.16, 'sawtooth', 0.04), hiss: () => slide(500, 900, 0.5, 'sawtooth', 0.05),
  king: () => { slide(110, 45, 0.9, 'sawtooth', 0.25); slide(75, 40, 1.1, 'square', 0.2, 0.2); },
  bass: f => slide(f, f * 0.98, 0.16, 'triangle', 0.13), tick: () => slide(2400, 1800, 0.03, 'square', 0.015),
};

// ---- The rooftops: the same seven by seven block every night -------------------------------
const roofs = [], blocks = []; // blocks: chimneys, units, tanks and skylights, each a box you can hit
(function layRoofs() {
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = 1.2 * Math.round(1 + Math.sin(i * 0.9) * Math.cos(j * 0.8 + 0.4));
    const roof = { i, j, x: (i - 3) * CELL, z: (j - 3) * CELL, h, blocks: [], tint: r() };
    roofs.push(roof);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // corners only: the middle lanes stay clear to run
      if (r() < 0.3) continue;
      const kind = ['chimney', 'unit', 'unit', 'skylight', 'tank'][Math.floor(r() * 5)];
      const [w, d, t] = { chimney: [2.2, 1.8, 3.4], unit: [3.4, 2.6, 1.25], skylight: [5, 3.6, 0.8], tank: [3.6, 3.6, 5.4] }[kind];
      const b = { kind, x: roof.x + sx * (7.5 + r() * 4), z: roof.z + sz * (7.5 + r() * 4), w: w / 2, d: d / 2, y: h, top: h + t };
      roof.blocks.push(b); blocks.push(b);
    }
  }
})();
/** The roof under a point, or null over an alley. */
function roofAt(x, z) {
  const i = Math.floor((x + 3.5 * CELL) / CELL), j = Math.floor((z + 3.5 * CELL) / CELL);
  if (i < 0 || j < 0 || i >= N || j >= N) return null;
  const r = roofs[j * N + i];
  return Math.abs(x - r.x) <= HALF && Math.abs(z - r.z) <= HALF ? r : null;
}
function nearestRoof(x, z) { return roofs[clamp(Math.round(z / CELL) + 3, 0, 6) * N + clamp(Math.round(x / CELL) + 3, 0, 6)]; }

function reset() {
  seed = Number(params.get('seed')) || CONFIG.seed;
  const t = Number(params.get('t')) || 0; // ?t=seconds starts part-way through a night, to look at it
  // state.gained: what this run gained or learned, the high the ending shows.
  state = {
    t, score: 0, gained: '', best: 0, level: 1, xp: 0, build: {}, cards: [], owed: 0, card: 0,
    cat: { x: 0, y: roofs[24].h, z: 12, px: 0, py: roofs[24].h, pz: 12, yaw: Math.PI, s: 0, vy: 0, ground: true, coyote: 0, buffer: 0,
      slide: 0, slideRest: 0, hp: tune.health, max: tune.health, safe: 0, run: 0, lean: 0, still: 0 },
    cam: { yaw: Math.PI, idle: 9, shake: 0 },
    foes: [], shots: [], bags: [], treats: [], flung: [], puffs: [], rings: [], words: [],
    spawn: 0, opened: t > 0, flock: t > 0, king: null, kingDown: false, hair: 0, meow: 2, orbit: 0, stop: 0, chain: 0, chainT: 0, beat: 0, beatN: 0, trail: [],
  };
}

// ---- The cat --------------------------------------------------------------------------------
/** Runs into something flat: keeps the speed along it, loses the rest. */
function bump(c, nx, nz) {
  const vx = Math.sin(c.yaw) * c.s, vz = Math.cos(c.yaw) * c.s, into = vx * nx + vz * nz;
  if (into >= 0) return;
  const tx = vx - into * nx, tz = vz - into * nz, was = c.s;
  c.s = Math.hypot(tx, tz) * 0.9;
  if (c.s > 1) c.yaw = Math.atan2(tx, tz);
  if (was - c.s > 5) { sfx.thud(); state.cam.shake = Math.min(1, (was - c.s) / 18); puff(c.x, c.y + 0.6, c.z, 8, PALE, 5); }
}
/** The highest thing the cat's feet could rest on here. */
function supportAt(x, z, y) {
  const r = roofAt(x, z); if (!r) return -99;
  let h = r.h;
  for (const b of r.blocks) if (Math.abs(x - b.x) < b.w + 0.3 && Math.abs(z - b.z) < b.d + 0.3 && y >= b.top - 0.05) h = Math.max(h, b.top);
  return h;
}
function moveCat(c, dt) {
  const ox = c.x, oz = c.z;
  c.x += Math.sin(c.yaw) * c.s * dt; c.z += Math.cos(c.yaw) * c.s * dt;
  if (Math.abs(c.x) > EDGE) { bump(c, -Math.sign(c.x), 0); c.x = clamp(c.x, -EDGE, EDGE); }
  if (Math.abs(c.z) > EDGE) { bump(c, 0, -Math.sign(c.z)); c.z = clamp(c.z, -EDGE, EDGE); }
  const r = roofAt(c.x, c.z);
  if (r && c.y < r.h - 0.02) { // the side of a building
    if (r.h - c.y <= tune.mantle) { c.y = r.h; c.vy = 0; c.ground = true; }
    else {
      const nx = Math.abs(ox - r.x) > HALF ? Math.sign(ox - r.x) : 0;
      if (nx) { c.x = r.x + nx * (HALF + 0.05); bump(c, nx, 0); } else { const nz = Math.sign(oz - r.z) || 1; c.z = r.z + nz * (HALF + 0.05); bump(c, 0, nz); }
    }
  }
  if (r) for (const b of r.blocks) {
    const w = b.w + 0.55, d = b.d + 0.55, dx = c.x - b.x, dz = c.z - b.z;
    if (Math.abs(dx) >= w || Math.abs(dz) >= d || c.y >= b.top - 0.05) continue;
    if (b.top - c.y <= tune.mantle) { c.y = b.top; c.vy = Math.max(c.vy, 0); c.ground = true; continue; } // vaulted
    if (w - Math.abs(dx) < d - Math.abs(dz)) { const n = Math.sign(dx) || 1; c.x = b.x + n * w; bump(c, n, 0); }
    else { const n = Math.sign(dz) || 1; c.z = b.z + n * d; bump(c, 0, n); }
  }
  const floor = supportAt(c.x, c.z, c.y);
  c.vy -= tune.gravity * dt; const ny = c.y + c.vy * dt;
  if (c.vy <= 0 && ny <= floor && c.y >= floor - 0.3) { if (!c.ground && c.vy < -9) { sfx.land(); puff(c.x, floor, c.z, 5, '#8f8fc8', 3); } c.y = floor; c.vy = 0; c.ground = true; }
  else { c.y = ny; if (c.ground && c.vy < -1.2) c.ground = false; }
  if (c.y < -9) { // off the edge
    const back = nearestRoof(c.x, c.z);
    c.x = clamp(c.x, back.x - HALF + 2, back.x + HALF - 2); c.z = clamp(c.z, back.z - HALF + 2, back.z + HALF - 2);
    c.y = back.h; for (const b of back.blocks) if (Math.abs(c.x - b.x) < b.w + 1 && Math.abs(c.z - b.z) < b.d + 1) { c.x = back.x; c.z = back.z; }
    c.px = c.x; c.py = c.y; c.pz = c.z; c.vy = 0; c.s = 0; c.ground = true; c.slide = 0; c.safe = 0;
    state.trail = []; harm(tune.fall_damage, 'Terpeleset dari atap'); c.safe = 1.5;
  }
}
function updateCat(dt) {
  const c = state.cat, cam = state.cam, on = (...k) => k.some(x => down.has(x));
  c.px = c.x; c.py = c.y; c.pz = c.z;
  const f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0), r = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0);
  if (on('KeyQ')) { cam.yaw += tune.key_turn * dt; cam.idle = 0; }
  if (on('KeyE')) { cam.yaw -= tune.key_turn * dt; cam.idle = 0; }
  const top = topSpeed(), was = c.yaw;
  if (f || r) {
    const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), want = Math.atan2(sy * f - cy * r, cy * f + sy * r), diff = wrap(want - c.yaw);
    const rate = mix(tune.turn_slow, tune.turn_fast, clamp(c.s / top, 0, 1)) * (c.ground ? 1 : 0.55) * (c.slide > 0 ? 1.5 : 1);
    c.yaw = c.s < 2 ? want : wrap(c.yaw + clamp(diff, -rate * dt, rate * dt));
    const sharp = Math.max(0, Math.abs(diff) - 0.6);
    c.s = Math.max(0, c.s - sharp * tune.turn_loss * (1 - 0.2 * lv('paws')) * (c.s / 10) * dt);
    if (sharp < 1) {
      if (c.s < tune.jog_speed) c.s += tune.jog_accel * dt;
      else if (c.s < top) c.s = Math.min(top, c.s + tune.run_accel * (1 + 0.3 * lv('catnip')) * dt);
    }
  } else if (c.ground && c.slide <= 0) c.s = Math.max(0, c.s - tune.brake * dt);
  if (c.s > top && c.slide <= 0) c.s = Math.max(top, c.s - 6 * dt);
  c.lean = mix(c.lean, clamp(wrap(c.yaw - was) / dt / 3, -1, 1), 0.15);
  c.slide -= dt; c.slideRest -= dt; c.safe -= dt; c.buffer -= dt; c.coyote = c.ground ? tune.coyote_time : c.coyote - dt;
  if (pressed('Space')) c.buffer = tune.jump_buffer;
  if ((pressed('ShiftLeft') || pressed('ShiftRight')) && c.slideRest <= 0 && c.s > 4) {
    c.slide = tune.slide_time * (1 + 0.25 * lv('paws')); c.slideRest = tune.slide_rest; c.s = Math.min(top + tune.slide_boost, c.s + tune.slide_boost); sfx.slide();
  }
  if (c.buffer > 0 && c.coyote > 0) { c.vy = tune.jump_speed; c.buffer = 0; c.coyote = 0; c.ground = false; sfx.jump(); }
  moveCat(c, dt);
  c.run += c.s * dt; c.still = c.s < 5 ? c.still + dt : 0; state.best = Math.max(state.best, c.s);
  cam.idle += dt; cam.shake = Math.max(0, cam.shake - dt * 2.5);
  const off = wrap(c.yaw - cam.yaw);
  if (cam.idle > 0.8 && c.s > 4 && Math.abs(off) < 2.2) cam.yaw += off * tune.camera_follow * dt;
  if (Math.round(state.t * 60) % 2 === 0) { state.trail.unshift([c.x, c.y + 0.75, c.z, c.yaw]); if (state.trail.length > 44) state.trail.pop(); }
}
function harm(n, why) {
  const c = state.cat; if (c.safe > 0 || c.hp <= 0) return;
  c.hp -= n; c.safe = tune.safe_time; state.cam.shake = Math.max(state.cam.shake, 0.6); sfx.hurt();
  puff(c.x, c.y + 0.8, c.z, 10, PINK, 6); word(`-${Math.round(n)}`, c.x, c.y + 2.4, c.z, PINK);
  if (c.hp <= 0) { c.hp = 0; state.why = why; finish(false); }
}
function finish(won) {
  const kmh = Math.round(state.best * 3.6);
  state.gained = won ? 'Akhirnya fajar!' : 'Kehabisan napas'; state.kmh = kmh; state.won = won;
  events.push({ type: won ? 'won' : 'lost', t: state.t, smashed: state.score, level: state.level });
  scene = won ? 'results' : 'over'; won ? sfx.level() : sfx.king();
}

// ---- Enemies --------------------------------------------------------------------------------
const KINDS = { // r: half width; h: height; mass: how much speed a survivor costs you; xp: treats dropped
  pigeon: { r: 0.85, h: 1.3, mass: 0.3, xp: 1 }, raccoon: { r: 1.05, h: 2.3, mass: 1, xp: 2 }, binner: { r: 1.1, h: 2.5, mass: 1.2, xp: 3 },
  tomcat: { r: 1.2, h: 1.7, mass: 1, xp: 4 }, king: { r: 2.7, h: 6.2, mass: 1.5, xp: 30 },
};
function addFoe(kind, x, z, mode) {
  const r = roofAt(x, z) || nearestRoof(x, z), hp = tune[kind + '_health'] * (kind === 'king' ? 1 : 1 + tune.tougher * state.t / 60);
  const y = r.h + (kind === 'pigeon' && mode !== 'peck' ? 9 : 0);
  const e = { kind, x, y, z, px: x, py: y, pz: z, yaw: 0, hp, max: hp, mode: mode || 'come', t: 0, wait: 1 + rng() * 2, side: rng() < 0.5 ? -1 : 1, hit: 0, ram: 0, orb: 0, vx: 0, vz: 0, kx: 0, kz: 0, warn: 0, step: rng() * 6 };
  state.foes.push(e); return e;
}
function spawnFoes(dt) {
  const c = state.cat, t = state.t;
  if (!state.opened && c.z < 2) { // the first three, right in your path
    state.opened = true;
    [[-1.4, -13], [1.2, -15.5], [0, -18.5]].forEach(([x, z]) => { const e = addFoe('pigeon', c.x + x, clamp(z, -15.5, 15), 'peck'); e.yaw = 0; });
  }
  if (!state.flock && t > 22) { // then a flock
    state.flock = true; sfx.screech();
    for (let k = 0; k < 9; k++) { const a = c.yaw + (k - 4) * 0.13, d = 30 + (k % 3) * 3; addFoe('pigeon', clamp(c.x + Math.sin(a) * d, -EDGE, EDGE), clamp(c.z + Math.cos(a) * d, -EDGE, EDGE)); }
  }
  if (!state.king && !state.kingDown && t >= tune.boss_at) {
    const r = nearestRoof(c.x + Math.sin(c.yaw) * 40, c.z + Math.cos(c.yaw) * 40);
    state.king = addFoe('king', r.x, r.z); state.king.wait = 2.5; state.king.y += 26; state.king.mode = 'drop'; sfx.king();
    state.shout = 'Raja Rakun datang!'; state.shoutT = 3;
  }
  const k = clamp(t / tune.night, 0, 1), want = mix(tune.crowd_start, tune.crowd_end, Math.pow(k, tune.crowd_curve)) * (state.king ? 0.55 : 1);
  state.spawn += dt * mix(1.5, tune.spawn_rate, k);
  while (state.spawn >= 1) {
    state.spawn -= 1; if (state.foes.length >= want || t < 8) continue;
    const kinds = ['pigeon', 'pigeon']; // a new kind arrives, then keeps coming
    if (t > tune.raccoon_at) kinds.push('raccoon', 'raccoon'); if (t > tune.binner_at) kinds.push('binner'); if (t > tune.tomcat_at) kinds.push('tomcat');
    let kind = kinds[Math.floor(rng() * kinds.length)]; const a = c.yaw + (rng() - 0.5) * (c.s > 8 ? 2.6 : 6.2), d = 32 + rng() * 14;
    const x = clamp(c.x + Math.sin(a) * d, -EDGE + 1, EDGE - 1), z = clamp(c.z + Math.cos(a) * d, -EDGE + 1, EDGE - 1);
    if (kind === 'pigeon' && t > tune.raccoon_at && state.foes.filter(e => e.kind === 'pigeon').length > want * tune.pigeon_share) kind = 'raccoon';
    if (Math.hypot(x - c.x, z - c.z) > 20) addFoe(kind, x, z);
  }
}
/** Damage from any source. push: how hard it is thrown, and which way. */
function strike(e, n, vx, vz, ram) {
  if (e.hp <= 0) return;
  e.hp -= n; e.hit = 0.12; e.kx += vx * 0.25; e.kz += vz * 0.25;
  if (n >= 1) word(String(Math.round(n)), e.x, e.y + KINDS[e.kind].h + 0.4, e.z, ram ? '#ffffff' : '#b9b4e8');
  if (e.hp > 0) return;
  state.score++;
  if (state.flung.length < 60) state.flung.push({ kind: e.kind, x: e.x, y: e.y, z: e.z, vx: vx * 1.1 + (rng() - 0.5) * 5, vy: 7 + rng() * 6, vz: vz * 1.1 + (rng() - 0.5) * 5, yaw: e.yaw, spin: 6 + rng() * 9, a: 0, t: e.kind === 'king' ? 3 : 1.1 });
  puff(e.x, e.y + 1, e.z, e.kind === 'king' ? 60 : 9, e.kind === 'pigeon' ? PALE : '#c9c2dd', 8);
  const xp = KINDS[e.kind].xp;
  if (e.kind !== 'king' && rng() < tune.fish_chance) dropTreat(e.x, e.y, e.z, 0, true);
  dropTreat(e.x, e.y, e.z, xp);
  if (e.kind === 'king') { state.kingDown = true; state.king = null; state.cam.shake = 1; state.stop = 14; sfx.king(); state.shout = 'Raja Rakun tumbang! Bertahanlah.'; state.shoutT = 3; }
}
function dropTreat(x, y, z, xp, heal) {
  if (!heal && state.treats.length > 160) { state.treats[Math.floor(rng() * 100)].xp += xp; return; } // folded into another one
  const r = roofAt(x, z) || nearestRoof(x, z);
  if (!roofAt(x, z)) { x = clamp(x, r.x - HALF + 1, r.x + HALF - 1); z = clamp(z, r.z - HALF + 1, r.z + HALF - 1); }
  state.treats.push({ x, y: Math.max(y, r.h) + 0.5, z, floor: r.h + 0.6, xp, heal: !!heal, vy: 6, pull: 0, spin: rng() * 6 });
}
function throwBag(e, tx, tz) {
  const r = roofAt(tx, tz) || nearestRoof(tx, tz), T = 1.15, y0 = e.y + KINDS[e.kind].h;
  state.bags.push({ x: e.x, y: y0, z: e.z, tx, tz, ty: r.h, vx: (tx - e.x) / T, vz: (tz - e.z) / T, vy: (r.h - y0 + 0.5 * 22 * T * T) / T, t: T, spin: 0, dmg: tune[e.kind + '_damage'] });
}
function updateFoes(dt) {
  const c = state.cat, fast = c.s >= tune.ram_speed, hurry = c.s < 6 ? tune.still_danger : 1, foes = state.foes;
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i], K = KINDS[e.kind], dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) || 0.01, to = Math.atan2(dx, dz);
    e.px = e.x; e.py = e.y; e.pz = e.z; e.t += dt; e.hit -= dt; e.ram -= dt; e.orb -= dt; e.warn = 0;
    let vx = 0, vz = 0, face = to, attack = 0;
    const go = s => { vx = dx / d * s; vz = dz / d * s; };
    const lead = Math.min(d / 26, 1.2), ax = c.x + Math.sin(c.yaw) * c.s * lead, az = c.z + Math.cos(c.yaw) * c.s * lead; // where you will be
    if (e.kind === 'pigeon') {
      const ground = (roofAt(e.x, e.z) || nearestRoof(e.x, e.z)).h;
      if (e.mode === 'peck') { face = e.yaw; e.y = ground; if (e.t > 6) e.mode = 'come'; }
      else if (e.mode === 'come') { // circle overhead
        const a = c.yaw + e.side * (0.45 + (e.step0 = e.step0 || rng())), gx = c.x + Math.sin(a) * tune.pigeon_ring, gz = c.z + Math.cos(a) * tune.pigeon_ring, // ahead and to the sides, never between you and the camera
          gd = Math.hypot(gx - e.x, gz - e.z) || 1, s = Math.min(17, gd * 2.2);
        vx = (gx - e.x) / gd * s; vz = (gz - e.z) / gd * s; e.y += (c.y + 4.6 + Math.sin(e.t * 3 + e.step) * 0.5 - e.y) * 2.5 * dt;
        if (d < tune.pigeon_ring + 5) e.wait -= dt * hurry; if (e.wait <= 0) { e.mode = 'aim'; e.t = 0; if (d < 16) sfx.screech(); }
      } else if (e.mode === 'aim') { e.warn = 1; if (e.t > 0.45) { e.mode = 'swoop'; e.t = 0; const a = Math.atan2(ax - e.x, az - e.z); e.vx = Math.sin(a) * 21; e.vz = Math.cos(a) * 21; } }
      else if (e.mode === 'swoop') { vx = e.vx; vz = e.vz; face = Math.atan2(vx, vz); e.y += ((e.t < 0.75 ? Math.max(ground, c.y) + 0.4 : c.y + 5) - e.y) * 6 * dt; attack = 1; if (e.t > 1.2) { e.mode = 'come'; e.t = 0; e.wait = 2 + rng() * 2; } }
    } else {
      if (e.kind === 'raccoon') { // gets in the way, then swipes
        if (e.mode === 'come') { if (d > 1.9) go(tune.raccoon_speed); if (d < 3.2) { e.wait -= dt * hurry * 3; if (e.wait <= 0) { e.mode = 'wind'; e.t = 0; } } }
        else if (e.mode === 'wind') { e.warn = 1; if (e.t > 0.4) { e.mode = 'swipe'; e.t = 0; } }
        else if (e.mode === 'swipe') { go(9); if (d < 2.6 && e.t < 0.2 && c.slide <= 0) attack = 2; if (e.t > 0.3) { e.mode = 'come'; e.wait = 1.4; } }
      } else if (e.kind === 'binner') { // keeps its distance and lobs bags where you are going
        if (e.mode === 'come') { if (d > 19) go(5.5); else if (d < 10) go(-4.5); if (d < 30) e.wait -= dt * hurry; if (e.wait <= 0) { e.mode = 'wind'; e.t = 0; } }
        else if (e.mode === 'wind') { e.warn = 1; if (e.t > 0.55) { throwBag(e, c.x + Math.sin(c.yaw) * c.s * 1.05, c.z + Math.cos(c.yaw) * c.s * 1.05); sfx.spit(); e.mode = 'come'; e.wait = 2.6 + rng() * 1.6; } }
      } else if (e.kind === 'tomcat') { // lines up, then charges
        if (e.mode === 'come') { if (d > 12) go(9); else { const a = to + e.side * 1.4; vx = Math.sin(a) * 6; vz = Math.cos(a) * 6; } if (d < 22) e.wait -= dt * hurry; if (e.wait <= 0) { e.mode = 'wind'; e.t = 0; sfx.hiss(); } }
        else if (e.mode === 'wind') { e.warn = 1; e.aim = Math.atan2(ax - e.x, az - e.z); face = e.aim; if (e.t > 0.8) { e.mode = 'charge'; e.t = 0; } }
        else if (e.mode === 'charge') { face = e.aim; vx = Math.sin(e.aim) * tune.tomcat_charge; vz = Math.cos(e.aim) * tune.tomcat_charge; attack = 1; if (e.t > 0.95) { e.mode = 'rest'; e.t = 0; } }
        else { face = e.yaw; if (e.t > 1.1) { e.mode = 'come'; e.wait = 1.5 + rng() * 1.5; } }
      } else if (e.kind === 'king') updateKing(e, dt, d, go, to, hurry, () => { attack = 1; }, v => { vx = v[0]; vz = v[1]; face = v[2]; });
      const r = roofAt(e.x, e.z);
      if (r) { e.last = r.h; for (const b of r.blocks) { const bx = e.x - b.x, bz = e.z - b.z; if (Math.abs(bx) < b.w + K.r && Math.abs(bz) < b.d + K.r) { if (b.w + K.r - Math.abs(bx) < b.d + K.r - Math.abs(bz)) e.x = b.x + (Math.sign(bx) || 1) * (b.w + K.r); else e.z = b.z + (Math.sign(bz) || 1) * (b.d + K.r); } } }
      if (e.mode !== 'drop' && e.mode !== 'leap') e.y += ((r ? r.h : (e.last || 0) + 1.6) - e.y) * Math.min(1, 12 * dt); // hops the alleys
    }
    for (let j = i + 1; j < foes.length; j++) { // elbow room
      const o = foes[j], ex = o.x - e.x, ez = o.z - e.z, gap = K.r + KINDS[o.kind].r, q = ex * ex + ez * ez;
      if (q < gap * gap && q > 0.0001 && Math.abs(o.y - e.y) < 2) { const l = Math.sqrt(q), p = (gap - l) / l * 0.25; if (e.kind !== 'king') { e.x -= ex * p; e.z -= ez * p; } if (o.kind !== 'king') { o.x += ex * p; o.z += ez * p; } }
    }
    e.x = clamp(e.x + (vx + e.kx) * dt, -EDGE, EDGE); e.z = clamp(e.z + (vz + e.kz) * dt, -EDGE, EDGE);
    e.kx *= 1 - 5 * dt; e.kz *= 1 - 5 * dt; e.step += Math.hypot(vx, vz) * dt * 1.6 + dt; e.yaw += wrap(face - e.yaw) * Math.min(1, 10 * dt);
    if (d > 75 && e.kind !== 'king') { e.gone = true; continue; } // left behind; the crowd refills ahead of you
    // contact
    const reach = K.r + (c.slide > 0 ? 1.3 : 0.85), near = Math.hypot(c.x - e.x, c.z - e.z) < reach && c.y < e.y + K.h && c.y + 1.3 > e.y;
    if (near && fast && e.ram <= 0) ram(e, K, c);
    if (e.hp > 0 && c.safe <= 0 && ((attack === 2) || (near && (attack || !fast) && e.ram <= 0))) {
      harm(tune[e.kind + '_damage'] * (fast ? 0.5 : 1) * (attack ? 1 : 0.6), { pigeon: 'Dipatuk merpati', raccoon: 'Dicakar rakun', binner: 'Tertabrak rakun tong', tomcat: 'Diseruduk kucing garong', king: 'Digencet Raja Rakun' }[e.kind]);
      if (scene !== 'play') return;
    }
  }
  state.foes = foes.filter(e => e.hp > 0 && !e.gone);
}
function ram(e, K, c) {
  const power = c.s / 12; let n = tune.ram_damage * power * power * (1 + 0.25 * lv('shoulder')) * (c.slide > 0 ? 1.2 : 1);
  const weak = e.kind === 'king' && c.s < tune.king_speed; if (weak) n *= 0.1;
  const vx = Math.sin(c.yaw) * c.s, vz = Math.cos(c.yaw) * c.s; e.ram = e.kind === 'king' ? 0.7 : 0.35;
  strike(e, n, vx, vz, true); sfx.ram(Math.min(4, power)); puff(e.x, e.y + 1, e.z, 5, PINK, 7);
  if (weak) word('Terlalu pelan!', e.x, e.y + 7.4, e.z, ORANGE);
  if (e.hp > 0) { c.s *= 1 - tune.ram_slow * K.mass * (c.slide > 0 ? 0.6 : 1); state.cam.shake = Math.max(state.cam.shake, 0.45); if (e.kind === 'king') c.safe = Math.max(c.safe, 0.35); }
  else { c.s *= 1 - 0.03 * K.mass; state.cam.shake = Math.max(state.cam.shake, 0.2); if (K.mass >= 1 && state.stop < 2) state.stop = 2; }
}
function updateKing(e, dt, d, go, to, hurry, attack, drive) {
  if (e.mode === 'drop') { e.y -= 34 * dt; const g = (roofAt(e.x, e.z) || nearestRoof(e.x, e.z)).h; if (e.y <= g) { e.y = g; e.mode = 'come'; shockwave(e); } return; }
  if (e.mode === 'come') { if (d > 4) go(d > 24 ? 17 : 8.5); e.wait -= dt * Math.min(hurry, 1.5); if (e.wait <= 0) { e.move = ((e.move || 0) + 1) % 3; e.mode = ['bags', 'charge', 'leap'][e.move]; e.t = 0; e.n = 0; e.aim = to; if (e.mode !== 'bags') sfx.hiss(); } }
  else if (e.mode === 'leap') { // jump the ring when he lands
    e.warn = 1; const g = (roofAt(e.x, e.z) || nearestRoof(e.x, e.z)).h; if (d > 6) go(12); e.y = g + Math.sin(Math.min(1, e.t / 0.95) * Math.PI) * 6;
    if (e.t > 0.95) { e.y = g; e.mode = 'come'; e.wait = 2; shockwave(e); }
  } else if (e.mode === 'bags') { e.warn = 1; const c = state.cat; if (e.t > 0.4 + e.n * 0.3) { throwBag(e, c.x + Math.sin(c.yaw) * c.s * (0.7 + e.n * 0.35), c.z + Math.cos(c.yaw) * c.s * (0.7 + e.n * 0.35)); sfx.spit(); e.n++; } if (e.n >= 4) { e.mode = 'come'; e.wait = 1.8; } }
  else if (e.mode === 'charge') {
    if (e.t < 0.9) { e.warn = 1; e.aim = to; } else { attack(); drive([Math.sin(e.aim) * 24, Math.cos(e.aim) * 24, e.aim]); }
    if (e.t > 2) { e.mode = 'come'; e.wait = 2.2; }
  }
}
function shockwave(e) { state.rings.push({ x: e.x, y: e.y, z: e.z, r: 2, max: 24, speed: 17, foe: true, hit: false }); state.cam.shake = 0.9; sfx.thud(); puff(e.x, e.y + 0.3, e.z, 24, '#c9c2dd', 11); }

// ---- Weapons, treats and everything loose ---------------------------------------------------
function wrecker() { // the evolved yarn: where it is now
  const c = state.cat, a = state.orbit * 0.8; return { x: c.x + Math.sin(a) * 6, y: c.y + 1.4, z: c.z + Math.cos(a) * 6 };
}
function yarns() {
  const n = lv('wrecker') ? 0 : lv('yarn'), c = state.cat, out = [];
  for (let k = 0; k < n; k++) { const a = state.orbit + k / n * Math.PI * 2; out.push({ x: c.x + Math.sin(a) * tune.yarn_reach, y: c.y + 1, z: c.z + Math.cos(a) * tune.yarn_reach }); }
  return out;
}
function updateWeapons(dt) {
  const c = state.cat; state.orbit += dt * 4;
  if (lv('hairball')) {
    state.hair -= dt;
    if (state.hair <= 0) {
      const near = state.foes.map(e => [Math.hypot(e.x - c.x, e.z - c.z), e]).filter(p => p[0] < 28).sort((a, b) => a[0] - b[0]).slice(0, lv('hairball'));
      if (near.length) { state.hair = tune.hairball_every; sfx.spit(); }
      for (let k = 0; k < lv('hairball') && near.length; k++) {
        const e = near[k % near.length][1], ty = e.y + KINDS[e.kind].h / 2, l = Math.hypot(e.x - c.x, ty - c.y - 1, e.z - c.z) || 1, v = 34;
        state.shots.push({ x: c.x, y: c.y + 1, z: c.z, vx: (e.x - c.x) / l * v, vy: (ty - c.y - 1) / l * v, vz: (e.z - c.z) / l * v, t: 1 });
      }
    }
  }
  for (const s of state.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.t -= dt;
    for (const e of state.foes) if (e.hp > 0 && Math.abs(s.y - e.y - KINDS[e.kind].h / 2) < KINDS[e.kind].h && Math.hypot(s.x - e.x, s.z - e.z) < KINDS[e.kind].r + 0.5) { auto(e, tune.hairball_damage * (1 + 0.2 * (lv('hairball') - 1)), s.vx * 0.3, s.vz * 0.3); s.t = 0; break; }
  }
  state.shots = state.shots.filter(s => s.t > 0);
  for (const y of yarns()) for (const e of state.foes) if (e.orb <= 0 && e.hp > 0 && Math.abs(e.y - y.y) < 3.4 && Math.hypot(e.x - y.x, e.z - y.z) < KINDS[e.kind].r + 0.8) { e.orb = 0.4; auto(e, tune.yarn_damage * (1 + 0.15 * lv('yarn')), (e.x - c.x) * 3, (e.z - c.z) * 3); }
  if (lv('wrecker')) {
    const w = wrecker(), k = Math.pow(Math.max(c.s, 5) / 12, 2);
    for (const e of state.foes) if (e.orb <= 0 && e.hp > 0 && Math.abs(e.y - w.y) < 6 && Math.hypot(e.x - w.x, e.z - w.z) < KINDS[e.kind].r + 2.2) { e.orb = 0.45; auto(e, tune.wrecker_damage * k, (e.x - c.x) * 4, (e.z - c.z) * 4); state.cam.shake = Math.max(state.cam.shake, 0.15); }
  }
  if (lv('meow')) {
    state.meow -= dt;
    if (state.meow <= 0) { state.meow = tune.meow_every - 0.5 * lv('meow'); state.rings.push({ x: c.x, y: c.y, z: c.z, r: 1, max: 6.5 + 2 * lv('meow'), speed: 30, foe: false, done: [] }); sfx.meow(); }
  }
}
function auto(e, n, vx, vz) { strike(e, e.kind === 'king' ? n * 0.35 : n, vx, vz, false); }
function updateLoose(dt) {
  const c = state.cat;
  for (const r of state.rings) {
    r.r += r.speed * dt;
    if (r.foe) { if (!r.hit && Math.abs(Math.hypot(c.x - r.x, c.z - r.z) - r.r) < 0.9 && c.y < r.y + 2.4 && c.ground) { r.hit = true; harm(tune.king_damage, 'Terkena hentakan Raja Rakun'); if (scene !== 'play') return; } }
    else for (const e of state.foes) { const dx = e.x - r.x, dz = e.z - r.z, d = Math.hypot(dx, dz) || 1; if (d < r.r && !r.done.includes(e)) { r.done.push(e); auto(e, tune.meow_damage * (1 + 0.35 * (lv('meow') - 1)), dx / d * 45, dz / d * 45); } }
  }
  state.rings = state.rings.filter(r => r.r < r.max);
  for (const b of state.bags) {
    b.t -= dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += dt * 7;
    if (b.t <= 0) { puff(b.tx, b.ty + 0.3, b.tz, 12, '#8fa08a', 7); sfx.land(); if (Math.hypot(c.x - b.tx, c.z - b.tz) < 2.5 && c.y < b.ty + 1.6) { harm(b.dmg, 'Tertimpa kantong sampah'); if (scene !== 'play') return; c.s *= 0.7; } }
  }
  state.bags = state.bags.filter(b => b.t > 0);
  const pull = tune.treat_pull * (1 + 0.45 * lv('whiskers')) + c.s * 0.08;
  for (const p of state.treats) {
    p.spin += dt * 3; const dx = c.x - p.x, dy = c.y + 0.8 - p.y, dz = c.z - p.z, d = Math.hypot(dx, dy, dz) || 0.01;
    if (d < pull) p.pull = Math.max(p.pull, 14);
    if (p.pull) { p.pull += 60 * dt; const m = Math.min(d, p.pull * dt); p.x += dx / d * m; p.y += dy / d * m; p.z += dz / d * m; if (d - m < 0.7) p.got = true; }
    else { p.vy -= 20 * dt; p.y = Math.max(p.floor, p.y + p.vy * dt); }
    if (p.got) {
      if (p.heal) { c.hp = Math.min(c.max, c.hp + tune.fish_heal); word(`+${tune.fish_heal}`, c.x, c.y + 2.4, c.z, MINT); sfx.level(); }
      else { state.chain = state.chainT > 0 ? Math.min(12, state.chain + 1) : 0; state.chainT = 0.8; sfx.treat(state.chain); state.xp += p.xp; }
    }
  }
  state.treats = state.treats.filter(p => !p.got); state.chainT -= dt;
  let need; while (state.xp >= (need = xpNeed())) { state.xp -= need; state.level++; state.owed++; }
}
function moveDebris(dt) {
  for (const f of state.flung) { f.t -= dt; f.vy -= 26 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.spin * dt; }
  for (const p of state.puffs) { p.t -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  for (const w of state.words) { w.t -= dt; w.y += 2.2 * dt; }
  state.flung = state.flung.filter(f => f.t > 0); state.puffs = state.puffs.filter(p => p.t > 0); state.words = state.words.filter(w => w.t > 0);
}
const xpNeed = () => tune.level_first + tune.level_step * (state.level - 1);
function puff(x, y, z, n, c, v) { for (let k = 0; k < n && state.puffs.length < 260; k++) state.puffs.push({ x, y, z, c, vx: (rng() - 0.5) * v * 2, vy: rng() * v, vz: (rng() - 0.5) * v * 2, t: 0.35 + rng() * 0.4 }); }
function word(s, x, y, z, c) { if (state.words.length < 26) state.words.push({ s, x, y, z, c, t: 0.7 }); }

/** Deals three upgrades. The evolution, once earned, is always among them. */
function deal() {
  if (lv('yarn') >= UPGRADES.yarn.max && lv('legs') && !lv('wrecker')) state.cards = ['wrecker']; else state.cards = [];
  const open = Object.keys(UPGRADES).filter(id => !UPGRADES[id].evolved && lv(id) < UPGRADES[id].max);
  if (state.level === 2) state.cards.push(...open.splice(0, 1)); // the first pick always has a weapon in it
  while (state.cards.length < 3 && open.length) { const [id] = open.splice(Math.floor(rng() * open.length), 1); if (!state.cards.includes(id)) state.cards.push(id); }
  state.card = 0; if (!state.cards.length) { state.owed = 0; return false; }
  return true;
}
function take(id) {
  state.build[id] = lv(id) + 1; const c = state.cat;
  if (id === 'fur') { c.max += 20; c.hp = Math.min(c.max, c.hp + 30); }
  if (id === 'wrecker') { state.shout = 'Benang Penghancur!'; state.shoutT = 2.5; }
  state.owed--; events.push({ type: 'pick', id, level: state.build[id], t: state.t }); sfx.level();
  if (state.owed > 0 && deal()) return;
  c.safe = Math.max(c.safe, 0.6); scene = 'play'; grabMouse();
}
function music(dt) { // a low pulse that quickens with your speed
  state.beat -= dt; if (state.beat > 0) return;
  const c = state.cat, n = state.beatN++, notes = state.king ? [55, 55, 58, 52] : [73, 73, 87, 65];
  state.beat = mix(0.34, 0.17, clamp(c.s / topSpeed(), 0, 1)); if (n % 2 === 0) sfx.bass(notes[Math.floor(n / 8) % 4] * (n % 8 === 6 ? 1.5 : 1)); else sfx.tick();
}

// ---- Models: low-poly shapes merged into one mesh per figure ---------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Merges parts [geometry, colour, position, rotation, scale, glow, eye cell] into one smooth geometry. */
function sculpt(parts) {
  const pos = [], nor = [], col = [], uv = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (const [geo, colour, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], glow = 1, cell = 3] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), o = geo.index ? geo.toNonIndexed().attributes.position.array : geo.attributes.position.array;
    g.applyMatrix4(m.compose(V(...p), q.setFromEuler(new THREE.Euler(...r)), V(...s)));
    c.set(colour); const a = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) {
      pos.push(a[i], a[i + 1], a[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r * glow, c.g * glow, c.b * glow);
      const back = o[i + 2] < 0; uv.push((cell + (cell === 3 ? 0.5 : back ? 0.02 : 0.5 + o[i] * 0.48)) / 4, cell === 3 || back ? 0.5 : 0.5 + o[i + 1] * 0.48);
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) out.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  return out;
}
const ball = new THREE.IcosahedronGeometry(1, 2), globe = new THREE.SphereGeometry(1, 20, 14), box = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 18), cone4 = new THREE.ConeGeometry(1, 1, 4), tube = new THREE.CylinderGeometry(1, 1, 1, 18), can = new THREE.CylinderGeometry(1, 0.8, 1, 24);

// Furry figures: rounded lumps melted together into one smooth skin, then shells of fur drawn over it.
/** A lump from a to b, ra and rb thick. o: k how softly it melts in, sq squash, w and sharp how strongly its colour shows. */
const lump = (a, b, ra, rb, colour, o = {}) => { const c = new THREE.Color(colour); return { a, b, ra, rb, c: [c.r, c.g, c.b], k: 0.09, sq: [1, 1, 1], w: 1, sharp: 38, ...o }; };
const orb = (p, r, colour, o) => lump(p, p, r, r, colour, o);
function lumpDist(s, x, y, z) {
  const q = s.sq, bx = (s.b[0] - s.a[0]) / q[0], by = (s.b[1] - s.a[1]) / q[1], bz = (s.b[2] - s.a[2]) / q[2], px = (x - s.a[0]) / q[0], py = (y - s.a[1]) / q[1], pz = (z - s.a[2]) / q[2], l = bx * bx + by * by + bz * bz;
  const t = l ? clamp((px * bx + py * by + pz * bz) / l, 0, 1) : 0, u = px - bx * t, v = py - by * t, w = pz - bz * t;
  return (Math.sqrt(u * u + v * v + w * w) - (s.ra + (s.rb - s.ra) * t)) * Math.min(q[0], q[1], q[2]);
}
/** One smooth mesh around the melted lumps (surface nets). */
function melt(P, step = 0.06) {
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const s of P) for (let i = 0; i < 3; i++) { const r = Math.max(s.ra, s.rb) * s.sq[i] + step * 2; lo[i] = Math.min(lo[i], s.a[i] - r, s.b[i] - r); hi[i] = Math.max(hi[i], s.a[i] + r, s.b[i] + r); }
  const f = (x, y, z) => { let d = 9; for (const s of P) { const e = lumpDist(s, x, y, z), h = Math.max(s.k - Math.abs(d - e), 0) / s.k; d = Math.min(d, e) - h * h * s.k * 0.25; } return d; };
  const [nx, ny, nz] = lo.map((l, i) => Math.ceil((hi[i] - l) / step) + 1), I = (i, j, k) => i + nx * (j + ny * k), F = new Float32Array(nx * ny * nz), id = new Int32Array(F.length).fill(-1), pos = [], nor = [], col = [], ix = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[I(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = F[I(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    x = lo[0] + (i + x / n) * step; y = lo[1] + (j + y / n) * step; z = lo[2] + (k + z / n) * step; id[I(i, j, k)] = pos.length / 3; pos.push(x, y, z);
    const e = 0.015, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; nor.push(g[0] / l, g[1] / l, g[2] / l);
    let w = 0; const c = [0, 0, 0]; for (const s of P) { const u = Math.exp(-Math.max(lumpDist(s, x, y, z), -0.05) * s.sharp) * s.w; w += u; for (let a = 0; a < 3; a++) c[a] += s.c[a] * u; } col.push(c[0] / w, c[1] / w, c[2] / w);
  }
  const quad = (a, b, c, d, out) => { if (Math.min(a, b, c, d) < 0) return; if (out) ix.push(a, b, c, a, c, d); else ix.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[I(i, j, k)] < 0;
    if (s !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
const HASH = 'varying vec3 vR; varying float vH; vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }';
/** The skin under the fur; from afar its speckle passes for fur. */
function skinMat(den = 16) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying float vH;').replace('#include <begin_vertex>', 'vR = position; vH = 0.; vec3 transformed = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HASH).replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= .78 + .34 * h3(floor(vR * ${den.toFixed(1)}) + 50.).x;`); };
  m.customProgramCacheKey = () => 'skin' + den; return m;
}
/** Shells of fur: each instance is one layer further out, thinning to tips. */
function furMat(len, layers, den) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), L = len.toFixed(4);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying float vH;').replace('#include <begin_vertex>', `vH = float(gl_InstanceID % ${layers} + 1) / ${layers}.; vR = position; vec3 transformed = position + normal * vH * ${L} + vec3(0., -.55, -.35) * vH * vH * ${L};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HASH).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = vR * ${den.toFixed(1)}, b = floor(p - .5); float d = 9., id = 0.;
      for (int i = 0; i < 8; i++) { vec3 c = b + vec3(i & 1, (i >> 1) & 1, i >> 2), r = h3(c + 50.); float e = distance(p, c + .2 + r * .6); if (e < d) { d = e; id = r.x; } }
      if (d > .64 * (1. - vH * (.72 + .35 * id))) discard; diffuseColor.rgb *= mix(.55, 1.2, vH) * (.86 + .28 * id);`);
  };
  m.customProgramCacheKey = () => ['fur', L, layers, den].join(); return m;
}
// Eyes: four cells, a round cat eye, a scowling left and right, and plain white for everything that is not an eye.
const eyeMap = (glowOnly => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = glowOnly ? '#000' : '#fff'; g.fillRect(768, 0, 256, 256);
  [['#ffd23e', '#b87a10', 0], ['#ff9a3c', '#c04a08', -1], ['#ff9a3c', '#c04a08', 1]].forEach(([a, b, lid], i) => {
    g.save(); g.beginPath(); g.rect(i * 256, 0, 256, 256); g.clip(); g.fillStyle = '#0b0912'; g.fillRect(i * 256, 0, 256, 256); g.translate(i * 256 + 128, 128); g.scale(123, -123); const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const k = g.createRadialGradient(0, -0.2, 0.2, 0, 0, 0.8); k.addColorStop(0, a); k.addColorStop(1, b); disc(0, 0, 0.74, k); disc(0, 0, 0.45, '#07060c'); disc(-0.25, 0.3, 0.23, '#fff'); disc(0.24, -0.24, 0.1, '#e8e8ff');
    if (lid) { g.fillStyle = '#17131f'; g.beginPath(); g.moveTo(-1.1, 0.4 - lid * 0.42); g.lineTo(1.1, 0.4 + lid * 0.42); g.lineTo(1.1, 2); g.lineTo(-1.1, 2); g.fill(); } g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
const hardMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, map: EYES, emissiveMap: EYEGLOW, emissive: '#ffffff', emissiveIntensity: 0.5 });
const EYES = eyeMap(false), EYEGLOW = eyeMap(true);
const eyePair = (x, y, z, r, scowl) => [-1, 1].map(k => [globe, '#ffffff', [k * x, y, z], [0, k * 0.2, 0], [r, r, r], 1, scowl ? (k < 0 ? 1 : 2) : 0]);
const HEAD = 1.38;
/** A chubby cat's head: [lumps, eyes and nose], centred at p. */
function catHead([x, y, z], h, fur, white, scowl, bent) {
  const at = (a, b, c) => [x + a * h, y + b * h, z + c * h], P = [orb(at(0, 0, 0), 0.5 * h, fur, { k: 0.16, sq: [1.08, 0.94, 0.94] }), orb(at(0, -0.28, 0.34), 0.1 * h, white, { k: 0.08, w: 2 }), lump(at(0, 0.02, 0.44), at(0, -0.08, 0.48), 0.05 * h, 0.06 * h, white, { k: 0.07, w: 1.6 })];
  for (const s of [-1, 1]) {
    const tip = bent && s > 0 ? [0.56, 0.42, 0.1] : [0.4, 0.68, -0.02];
    P.push(orb(at(s * 0.24, -0.15, 0.2), 0.24 * h, fur, { k: 0.12 }), orb(at(s * 0.09, -0.17, 0.42), 0.115 * h, white, { k: 0.05, w: 2.2 }), lump(at(s * 0.27, 0.3, -0.02), at(s * tip[0], tip[1], tip[2]), 0.19 * h, 0.05, fur, { k: 0.06, sq: [1, 1, 0.55] }));
    if (!(bent && s > 0)) P.push(lump(at(s * 0.285, 0.36, 0.085), at(s * 0.375, 0.58, 0.055), 0.1 * h, 0.03, '#f09aa6', { k: 0.02, sq: [1, 1, 0.45], w: 3, sharp: 60 }));
  }
  const hard = [...eyePair(0.215 * h, 0.045 * h, 0.337 * h, 0.192 * h, scowl), [globe, '#f2869a', [0, -0.085 * h, 0.55 * h + 0.045], [0, 0, 0], [0.062 * h, 0.042 * h, 0.036 * h]],
    ...[-1, 1].flatMap(s => [-1, 0, 1].map(i => [tube, '#ffffff', [s * 0.42 * h, -0.18 * h + i * 0.05, 0.44 * h], [0, s * 0.35, Math.PI / 2 + s * i * 0.16], [0.008, 0.5 * h, 0.008]]))].map(([g, c, p, ...rest]) => [g, c, [p[0] + x, p[1] + y, p[2] + z], ...rest]);
  return [P, hard];
}
const COON = '#8d8a94', MASK = '#2c2a33', CREAM = '#efe9e4';
function coonHead(y, z, h) {
  const at = (a, b, c) => [a * h, y + b * h, z + c * h], P = [orb(at(0, 0, 0), 0.48 * h, COON, { k: 0.16, sq: [1.14, 0.92, 0.95] }), lump(at(0, -0.06, 0.4), at(0, -0.16, 0.6), 0.15 * h, 0.085 * h, CREAM, { k: 0.08, w: 1.8 })];
  for (const s of [-1, 1]) P.push(orb(at(s * 0.31, -0.13, 0.22), 0.2 * h, CREAM, { k: 0.1, w: 1.2 }), orb(at(s * 0.215, 0, 0.32), 0.165 * h, MASK, { k: 0.05, w: 2.6, sq: [1.25, 0.85, 1] }), lump(at(s * 0.1, 0.17, 0.36), at(s * 0.32, 0.2, 0.26), 0.05 * h, 0.05 * h, CREAM, { k: 0.05, w: 2 }), orb(at(s * 0.36, 0.39, -0.06), 0.16 * h, COON, { k: 0.06, sq: [1, 1.1, 0.55] }), orb(at(s * 0.36, 0.39, 0.01), 0.1 * h, MASK, { k: 0.03, sq: [1, 1.1, 0.45], w: 2.5 }));
  return [P, [...eyePair(0.205 * h, 0.01 * h, 0.412 * h, 0.139 * h, true), [globe, '#17151b', [0, -0.13 * h, 0.69 * h + 0.05], [0, 0, 0], [0.084 * h, 0.06 * h, 0.056 * h]]].map(([g, c, p, ...rest]) => [g, c, [p[0], p[1] + y, p[2] + z], ...rest])];
}
/** Lumps along a bent line, for tails. */
const along = (pts, n, make) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))).getPoints(n); return c.slice(1).map((p, i) => make(c[i].toArray(), p.toArray(), i)); };
/** Every furry enemy, in two frames of its walk, wing beat or waddle. */
const FURRY = {
  pigeon: f => {
    const by = 0.62, H = [0, 1.22, 0.36], P = [orb([0, by, 0], 0.46, '#8b94aa', { k: 0.2, sq: [0.95, 0.95, 1.15] }), orb([0, by + 0.02, 0.26], 0.36, '#a9a2bd', { k: 0.2 }), lump([0, by + 0.14, 0.26], [0, H[1] - 0.2, 0.34], 0.32, 0.26, '#3f9a86', { k: 0.12, w: 1.5 }), lump([0, by + 0.1, 0.3], [0, by + 0.14, 0.33], 0.33, 0.32, '#a55fb0', { k: 0.1, w: 1.1 }), orb(H, 0.36, '#7f8aa6', { k: 0.1 }), lump([0, by, -0.45], [0, by + 0.05, -1.0], 0.22, 0.17, '#5d6580', { k: 0.12, sq: [1.2, 0.45, 1] })];
    for (const s of [-1, 1]) { const up = f ? 0.5 : -0.22; P.push(lump([s * 0.32, by + 0.16, 0.02], [s * 0.95, by + 0.18 + up * 0.7, -0.06], 0.26, 0.24, '#b4bccd', { k: 0.1, sq: [1, 0.34, 1.25] }), lump([s * 0.95, by + 0.18 + up * 0.7, -0.08], [s * 1.38, by + 0.14 + up, -0.2], 0.22, 0.11, '#4a5068', { k: 0.08, sq: [1, 0.34, 1.25] })); }
    return [P, [...eyePair(0.2, H[1] + 0.05, H[2] + 0.2, 0.16, true), [cone, '#e9a15a', [0, H[1] - 0.07, H[2] + 0.46], [Math.PI / 2 + 0.3, 0, 0], [0.09, 0.28, 0.1]], ...[-1, 1].map(s => [globe, '#f2ece6', [s * 0.04, H[1] - 0.01, H[2] + 0.37], [0, 0, 0], [0.06, 0.05, 0.06]]), ...[-1, 1].flatMap(s => [[tube, '#e8776a', [s * 0.17, 0.12, 0.05], [0, 0, 0], [0.045, 0.24, 0.045]], ...[-0.5, 0, 0.5].map(a => [globe, '#e8776a', [s * 0.17 + Math.sin(a) * 0.13, 0.03, 0.05 + Math.cos(a) * 0.13], [0, a, 0], [0.04, 0.035, 0.15]])])]];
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
    return [P, [...hard, [can, '#9db9c4', [0, 0.68, 0], [0, 0, w], [0.86, 1.3, 0.86]], ...[0.35, 0.72, 1.3].map(y => [tube, '#6f909e', [0, y, 0], [0, 0, w], [0.88, 0.07, 0.88]]), [ball, '#4d6350', [1.15, 2.62, 0.1], [0, 0, 0], [0.5, 0.52, 0.46]], [cone, '#4d6350', [1.15, 3.14, 0.1], [Math.PI, 0, 0], [0.2, 0.26, 0.2]]]];
  },
  tomcat: f => {
    const fur = '#df9650', dark = '#8f4f24', white = '#f8ead6', [P, hard] = catHead([0, 1.42, 0.98], 1.22, fur, white, true, true);
    P.push(lump([0, 0.86, -0.75], [0, 0.92, 0.5], 0.52, 0.5, fur, { k: 0.2 }), orb([0, 0.8, 0.72], 0.34, white, { k: 0.12, w: 1.5 }));
    for (const z of [-0.85, -0.45, -0.05]) for (const s of [-1, 1]) P.push(lump([s * 0.05, 1.36, z], [s * 0.5, 0.98, z - 0.06], 0.075, 0.05, dark, { k: 0.05, w: 4 }));
    for (const s of [-1, 1]) for (const z of [-0.8, 0.55]) { const sw = (s * z > 0 ? 1 : -1) * (f ? 0.22 : -0.22); P.push(lump([s * 0.3, 0.7, z], [s * 0.31, 0.2, z + sw], 0.23, 0.16, fur, { k: 0.12 }), orb([s * 0.31, 0.15, z + sw + 0.07], 0.18, white, { k: 0.06, w: 1.8, sq: [1, 0.8, 1.15] })); }
    P.push(...along([[0, 1.0, -1.1], [0, 1.15, -1.55], [0.1, 1.7, -1.7], [0.3, 2.1, -1.5]], 7, (a, b, i) => lump(a, b, 0.16, 0.16, i % 2 ? dark : fur, { k: 0.05, sharp: 60 }))); return [P, hard];
  },
};
const MODELS = {
  king: () => [...FURRY.raccoon(0)[1].map(([g, c, p, r, s, w, cell]) => [g, c, p.map(v => v * 2.45), r, s.map(v => v * 2.45), w, cell]),
    [tube, '#ffcf4d', [0, 5.95, 0.3], [0, 0, 0], [0.98, 0.5, 0.98], 1.2], ...[0, 1, 2, 3, 4].map(k => [cone, '#ffcf4d', [Math.sin(k * 1.257) * 0.82, 6.5, 0.3 + Math.cos(k * 1.257) * 0.82], [0, 0, 0], [0.24, 0.85, 0.24], 1.2]), ...[0, 1, 2, 3, 4].map(k => [ball, PINK, [Math.sin(k * 1.257) * 0.98, 5.95, 0.3 + Math.cos(k * 1.257) * 0.98], [0, 0, 0], [0.14, 0.16, 0.14], 1.2]),
    [cone4, '#b02f52', [0, 2.0, -1.5], [-0.14, Math.PI / 4, 0], [2.3, 4.0, 0.7]], [new THREE.TorusGeometry(1.1, 0.26, 12, 28), '#f8f0ea', [0, 3.35, 0.1], [Math.PI / 2, 0, 0], [1, 1, 1]], [tube, '#c9a878', [2.9, 4.0, 1.1], [0.1, 0, 0], [0.12, 5.2, 0.12]], [cone4, '#e9f4f2', [2.9, 6.9, 1.35], [Math.PI, 0, 0], [0.6, 1.1, 0.22]], ...[-1, 0, 1].map(k => [box, '#e9f4f2', [2.9, 5.5 + k * 0.42, 1.25], [0, 0, 0], [1.1 - k * 0.2, 0.12, 0.16]])],
  bag: () => [[ball, '#50604f', [0, 0, 0], [0, 0, 0], [0.62, 0.6, 0.58]], [cone, '#6c7f69', [0, 0.68, 0], [Math.PI, 0, 0], [0.24, 0.34, 0.24]]],
  treat: () => [[ball, MINT, [0, 0, 0], [0, 0, 0], [0.14, 0.2, 0.36], 1.3], [cone4, MINT, [0, 0, -0.42], [Math.PI / 2, 0, 0], [0.09, 0.3, 0.24], 1.3], [ball, NAVY, [0.1, 0.05, 0.2], [0, 0, 0], [0.05, 0.05, 0.05]], [ball, NAVY, [-0.1, 0.05, 0.2], [0, 0, 0], [0.05, 0.05, 0.05]]],
  yarn: () => [[ball, '#ff6fb4', [0, 0, 0], [0, 0, 0], [0.6, 0.6, 0.6], 1.2], ...[0, 0.8, 1.6, 2.4].map(r => [new THREE.TorusGeometry(0.58, 0.07, 4, 14), '#ffc1df', [0, 0, 0], [r, r * 0.7, 0], [1, 1, 1], 1.2])],
  shot: () => [[ball, '#c8b29a', [0, 0, 0], [0, 0, 0], [0.26, 0.24, 0.4]], ...[0, 1, 2].map(k => [cone4, '#e6d6c4', [Math.sin(k * 2.1) * 0.22, Math.cos(k * 2.1) * 0.22, -0.25], [-1.6, 0, 0], [0.07, 0.4, 0.07]])],
  puff: () => [[new THREE.TetrahedronGeometry(0.2), '#ffffff']],
};

// ---- The 3D scene ---------------------------------------------------------------------------
const view = document.getElementById('view');
const gl = new THREE.WebGLRenderer({ canvas: view, antialias: !CHEAP });
gl.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 2)); gl.shadowMap.enabled = !CHEAP; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.4;
function fit3(w, h, top) { gl.setSize(w, h, false); view.style.width = w + 'px'; view.style.height = h + 'px'; view.style.marginTop = top; }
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
const SKY = [[0, '#0d1238', '#4a4488'], [0.55, '#1a1950', '#8a5290'], [0.85, '#3a357f', '#dc7f8c'], [1, '#6f86d8', '#ffbd8c']].map(([k, a, b]) => [k, new THREE.Color(a), new THREE.Color(b)]);
const stars = (() => { const p = []; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) { const a = r() * 6.28, y = 0.08 + r() * 0.9, q = Math.sqrt(1 - y * y); p.push(Math.sin(a) * q * 460, y * 460, Math.cos(a) * q * 460); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe6ff', size: 2.2, sizeAttenuation: false, transparent: true, fog: false })); })();
const moonBall = new THREE.Mesh(sculpt([[new THREE.IcosahedronGeometry(26, 2), '#fff6da'], [ball, '#e2d9b8', [-8, 6, 22], [0, 0, 0], [6, 5, 3]], [ball, '#e2d9b8', [9, -7, 21], [0, 0, 0], [8, 7, 3]]]), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
moonBall.position.set(135, 165, -380); moonBall.lookAt(0, 0, 0); world.add(stars, moonBall);

/** Clay pavers, string lights and pots on every roof. */
function dressRoofs() {
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pavers = bump => { s = 9; const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), n = 6, w = 1024 / n; g.fillStyle = bump ? '#333' : '#4a3a42'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < n * n; i++) { const v = r(); g.fillStyle = bump ? `rgb(${150 + v * 40},${150 + v * 40},${150 + v * 40})` : `hsl(${12 + v * 10},${26 + v * 14}%,${40 + v * 13}%)`; g.beginPath(); g.roundRect(i % n * w + 5, Math.floor(i / n) * w + 5, w - 10, w - 10, 12); g.fill(); }
    for (let i = 0; i < 22000; i++) { g.globalAlpha = r() * 0.15; g.fillStyle = r() < 0.5 ? '#000' : '#fff'; const z = 1 + r() * 3; g.fillRect(r() * 1024, r() * 1024, z, z); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 8; if (!bump) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const top = new THREE.InstancedMesh(new THREE.PlaneGeometry(HALF * 2 - 0.6, HALF * 2 - 0.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pavers(false), bumpMap: pavers(true), bumpScale: 2, roughness: 0.78 }), roofs.length), m = new THREE.Matrix4(), tints = ['#ffffff', '#ffe2d2', '#e6dcf2', '#ffd9c4'].map(c => new THREE.Color(c));
  roofs.forEach((f, i) => { top.setMatrixAt(i, m.makeTranslation(f.x, f.h + 0.015, f.z)); top.setColorAt(i, tints[Math.floor(f.tint * 4)]); }); top.receiveShadow = true; top.frustumCulled = false; world.add(top);
  const parts = [], bulbs = [], halo = [], E = HALF - 0.35;
  const pot = (x, y, z, k) => { parts.push([can, '#b5623f', [x, y + 0.3 * k, z], [0, 0, 0], [0.42 * k, 0.6 * k, 0.42 * k]], [tube, '#c9775a', [x, y + 0.58 * k, z], [0, 0, 0], [0.47 * k, 0.1 * k, 0.47 * k]]); for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = r() * 0.42 * k; parts.push([cone4, r() < 0.5 ? '#4f8a4a' : '#6ba655', [x + Math.cos(a) * d, y + (0.8 + r() * 0.35) * k, z + Math.sin(a) * d], [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8], [0.13 * k, 0.75 * k, 0.05 * k]]); } };
  for (const b of blocks) if (b.kind === 'unit') pot(b.x + 1.1, b.top, b.z + 0.6 * (r() < 0.5 ? -1 : 1), 0.8 + r() * 0.3);
  for (const f of roofs) for (const side of [-1, 1]) {
    if (r() < 0.4) continue; const x = f.x + side * E, n = 14, y = k => f.h + 5.2 - Math.sin(k / n * Math.PI * 2 % Math.PI) * 1.1; // two swags along one edge, on three posts
    for (const z of [-E, 0, E]) parts.push([tube, '#5c3f38', [x, f.h + 2.6, f.z + z], [0, 0, 0], [0.07, 5.2, 0.07]]);
    for (let k = 0; k <= n; k++) { const z = f.z - E + k / n * E * 2; bulbs.push([globe, '#ffe0a0', [x, y(k) - 0.14, z], [0, 0, 0], [0.12, 0.15, 0.12]]); halo.push(x, y(k) - 0.14, z); if (k) { const d = E * 2 / n, dy = y(k) - y(k - 1); parts.push([box, '#33293a', [x, (y(k) + y(k - 1)) / 2, z - d / 2], [-Math.atan2(dy, d), 0, 0], [0.03, 0.03, Math.hypot(d, dy)]]); } }
  }
  const dress = new THREE.Mesh(sculpt(parts), flat); dress.castShadow = dress.receiveShadow = true; world.add(dress, new THREE.Mesh(sculpt(bulbs), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,215,140,.8)'); k.addColorStop(0.3, 'rgba(255,170,80,.3)'); k.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halo, 3)); world.add(new THREE.Points(hg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 1.7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })));
}
(function buildCity() {
  const parts = [], lit = []; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const windows = (x, z, w, d, y0, y1, step) => { // amber panes on all four faces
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
    else if (b.kind === 'unit') { parts.push([box, '#b9b6c4', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]], [tube, '#4a4a5c', [b.x - 0.6, b.top + 0.03, b.z], [0, 0, 0], [0.9, 0.1, 0.9]], ...[0, 1, 2].map(k => [box, '#85829a', [b.x, b.y + 0.35 + k * 0.28, b.z], [0, 0, 0], [b.w * 2 + 0.06, 0.08, b.d * 2 + 0.06]])); for (const k of [0, 1.05, 2.1]) parts.push([box, '#dcd9e2', [b.x - 0.6, b.top + 0.1, b.z], [0, k, 0], [1.6, 0.05, 0.16]]); }
    else if (b.kind === 'skylight') { parts.push([box, '#85829a', [b.x, m, b.z], [0, 0, 0], [b.w * 2, t, b.d * 2]]); for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) lit.push([box, AMBER, [b.x + x, b.top, b.z + z], [0, 0, 0], [2.1, 0.08, 1.45], 0.95]); }
    else { parts.push([tube, '#96664a', [b.x, b.y + 3.4, b.z], [0, 0, 0], [1.75, 2.9, 1.75]], [cone, '#6e4a44', [b.x, b.top + 0.1, b.z], [0, 0, 0], [2.1, 1.2, 2.1]], ...[2.4, 3.4, 4.4].map(y => [tube, '#5c3f38', [b.x, b.y + y, b.z], [0, 0, 0], [1.79, 0.1, 1.79]]), [box, '#5c3f38', [b.x, b.y + 1.9, b.z], [0, 0, 0], [3.4, 0.2, 3.4]]); for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) parts.push([box, '#5c3f38', [b.x + x, b.y + 1, b.z + z], [0, 0, 0], [0.24, 2, 0.24]]); }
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
const CAT = (() => {
  const g = new THREE.Group(), body = new THREE.Group(), fur = '#4a4653', white = '#f6efe6', skin = skinMat(24), coat = furMat(0.1, CAT_FUR, 26), hard = hardMat();
  const part = (P, extra, geo) => { const o = new THREE.Group(), a = geo || melt(P, 0.05), m = new THREE.Mesh(a, skin), f = new THREE.InstancedMesh(a, coat, CAT_FUR), one = new THREE.Matrix4(); for (let i = 0; i < CAT_FUR; i++) f.setMatrixAt(i, one); f.frustumCulled = false; m.castShadow = true; m.receiveShadow = f.receiveShadow = true; o.add(m, f); if (extra) { const e = new THREE.Mesh(sculpt(extra), hard); e.castShadow = true; o.add(e); } return o; };
  body.add(part([lump([0, 0.76, -0.62], [0, 0.8, 0.36], 0.5, 0.47, fur, { k: 0.2 }), lump([0, 0.86, 0.36], [0, 1.2, 0.6], 0.42, 0.38, fur, { k: 0.2 }), orb([0, 0.7, 0.55], 0.35, white, { k: 0.12, w: 1.6 })],
    [[new THREE.TorusGeometry(0.53, 0.06, 12, 36), '#ff4f93', [0, 1.02, 0.52], [Math.PI / 2 - 0.5, 0, 0], [1, 1, 1], 1.3], [globe, '#ffc94a', [0, 0.74, 1.04], [0, 0, 0], [0.13, 0.13, 0.13], 1.2]]));
  const [hp, hx] = catHead([0, 0, 0], HEAD, fur, white, false), head = part(hp, hx); head.position.set(0, 1.55, 0.82); body.add(head);
  const leg = melt([lump([0, 0, 0], [0, -0.42, 0.02], 0.22, 0.15, fur, { k: 0.1 }), orb([0, -0.48, 0.09], 0.185, white, { k: 0.06, w: 1.8, sq: [1, 0.8, 1.15] })], 0.045);
  const legs = [[-1, 0.42], [1, 0.42], [-1, -0.6], [1, -0.6]].map(([k, z]) => { const l = part(null, null, leg); l.position.set(k * 0.29, 0.64, z); body.add(l); return l; });
  const bit = c => melt([lump([0, 0, 0.02], [0, 0, -0.36], 0.155, 0.15, c)], 0.045), dark = bit(fur), tip = bit(white), tail = []; let at = body;
  for (let k = 0; k < 5; k++) { const t = part(null, null, k > 3 ? tip : dark); t.position.set(0, k ? 0 : 0.95, k ? -0.33 : -1.0); at.add(t); at = t; tail.push(t); }
  g.add(body); g.userData = { body, head, legs, tail }; world.add(g); return g;
})();
function poseCat(t, c, x, y, z) {
  const { body, head, legs, tail } = CAT.userData, k = clamp(c.s / 22, 0, 1.2), run = c.run * 0.62, slide = c.slide > 0;
  CAT.position.set(x, y, z); CAT.rotation.set(0, c.yaw, 0); CAT.scale.setScalar(1);
  const gait = c.s > 1 && c.ground && !slide ? 1 : 0, bound = Math.sin(run) * gait * k;
  body.rotation.set((c.ground ? bound * 0.16 : clamp(-c.vy * 0.03, -0.4, 0.4)) + (slide ? -0.12 : 0), 0, -c.lean * 0.38 * k); body.position.y = slide ? -0.26 : Math.abs(Math.cos(run)) * 0.24 * gait * k; body.scale.set(1, 1, 1 + bound * 0.12);
  legs.forEach((l, i) => { const front = i < 2; l.rotation.x = slide ? (front ? -1.45 : 1.45) : !c.ground ? (front ? -1.1 : 1.1) : gait ? Math.sin(run + (front ? 0 : Math.PI * 0.8) + (i % 2) * 0.45) * (0.45 + 0.7 * k) : 0; });
  head.rotation.set(-body.rotation.x * 0.8, 0, 0); tail.forEach((s, i) => { s.rotation.x = i ? mix(0.36, -0.02, k) : mix(0.75, 0.1, k); s.rotation.y = Math.sin(t * (3 + k * 9) - i * 0.7) * mix(0.16, 0.22, k); });
}

const MAX = { pigeon: 150, raccoon: 150, binner: 150, tomcat: 150, king: 3, bag: 30, treat: 200, yarn: 8, shot: 40, puff: 260 }, batch = {};
const LAYERS = 10, FURMAX = 16, skinFoe = skinMat(), coatFoe = furMat(0.1, LAYERS, 18), hardFoe = hardMat(), kingMats = [skinMat(), hardMat()], kingCoat = furMat(0.1, LAYERS, 30);
let furNear = CHEAP ? 7 : 12, furCut = 0, kingHides = false; // how many foes wear full fur this frame, and how near that is
/** One batch: solid layers in list, and a fur layer that only near ones use. */
function batchOf(kind, list, coat, geo) {
  const make = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, new THREE.Color(1, 1, 1)); world.add(o); return o; };
  const b = { solid: list.map(([g, m]) => { const o = make(g, m, MAX[kind]); o.castShadow = kind !== 'puff' && kind !== 'treat'; return o; }), fur: coat ? make(geo, coat, LAYERS * (kind === 'king' ? 3 : FURMAX)) : null }; b.all = b.fur ? [...b.solid, b.fur] : b.solid; return b;
}
for (const kind in FURRY) batch[kind] = [0, 1].map(f => { const [P, hard] = FURRY[kind](f), g = melt(P, 0.065); if (kind === 'raccoon' && !f) batch.king = [batchOf('king', [[g.clone().scale(2.45, 2.45, 2.45), kingMats[0]], [sculpt(MODELS.king()), kingMats[1]]], kingCoat, g.clone().scale(2.45, 2.45, 2.45))]; return batchOf(kind, [[g, skinFoe], [sculpt(hard), hardFoe]], coatFoe, g); });
for (const kind of ['bag', 'treat', 'yarn', 'shot', 'puff']) batch[kind] = [batchOf(kind, [[sculpt(MODELS[kind](0)), flat]])];
/** Fades the King while he stands between the camera and the cat. */
function fadeKing(x, y, z) {
  const e = state.king; let hides = false;
  if (e) { const dx = x - eye.position.x, dz = z - eye.position.z, l = Math.hypot(dx, dz) || 1, along = ((e.x - eye.position.x) * dx + (e.z - eye.position.z) * dz) / l, side = Math.abs((e.x - eye.position.x) * dz - (e.z - eye.position.z) * dx) / l; hides = along > -3 && along < l + 0.5 && side < 4.5; }
  kingHides = hides; for (const m of kingMats) { if (m.transparent !== hides) { m.transparent = hides; m.depthWrite = !hides; m.needsUpdate = true; } m.opacity = hides ? 0.22 : 1; }
}
/** Drops fur, then sharpness, on a machine that cannot keep up. */
const pace = { last: 0, sum: 0, n: 0 };
function keepPace() {
  if (CHEAP) return; const now = performance.now(), d = now - pace.last; pace.last = now; if (d > 250) return; pace.sum += d; if (++pace.n < 90) return;
  const mean = pace.sum / pace.n; pace.sum = pace.n = 0; if (mean < 23) return; if (furNear > 0) furNear = furNear > 6 ? 5 : 0; else if (gl.getPixelRatio() > 1) { gl.setPixelRatio(1); fit(); }
}
const soft = new THREE.MeshBasicMaterial({ color: '#050818', transparent: true, opacity: 0.42, depthWrite: false }), blob = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), soft, 200); blob.frustumCulled = false; world.add(blob);
const warnMat = new THREE.MeshBasicMaterial({ color: '#fff27a', toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), marks = new THREE.InstancedMesh(new THREE.RingGeometry(0.84, 1, 28).rotateX(-Math.PI / 2), warnMat, 30); marks.frustumCulled = false; world.add(marks);
const waves = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; world.add(m); return m; });
const T = 44, streakGeo = new THREE.BufferGeometry(); streakGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(T * 6), 3)); streakGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(T * 6), 3));
{ const ix = []; for (let i = 0; i < T - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); streakGeo.setIndex(ix); }
const streak = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })); streak.frustumCulled = false; world.add(streak);
const cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new THREE.LineBasicMaterial({ color: '#ffc1df' })); cord.frustumCulled = false; world.add(cord);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(0, 0, 0), _s = V(1, 1, 1), _c = new THREE.Color();
function put(kind, frame, x, y, z, rx, ry, rz, s = 1, colour, near) {
  const b = batch[kind][frame % batch[kind].length], n = b.solid[0].count; if (n >= MAX[kind]) return; colour = colour || _c.setRGB(1, 1, 1);
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.setScalar(s)); for (const m of b.solid) { m.setMatrixAt(n, _m); m.setColorAt(n, colour); m.count++; }
  if (near && b.fur && b.fur.count + LAYERS <= b.fur.instanceMatrix.count) for (let i = 0; i < LAYERS; i++) { b.fur.setMatrixAt(b.fur.count, _m); b.fur.setColorAt(b.fur.count++, colour); }
}
function shade3(x, y, z, r) { const f = roofAt(x, z); if (!f || blob.count >= 200) return; blob.setMatrixAt(blob.count++, _m.compose(_p.set(x, f.h + 0.05, z), _q.identity(), _s.set(r, 1, r))); }
function clearBatches() { for (const k in batch) batch[k].forEach(b => b.all.forEach(m => { m.count = 0; })); blob.count = 0; marks.count = 0; }
function sendBatches() { for (const k in batch) batch[k].forEach(b => b.all.forEach(m => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; })); blob.instanceMatrix.needsUpdate = true; marks.instanceMatrix.needsUpdate = true; }
function paintSky(k) {
  let i = 0; while (i < SKY.length - 2 && k > SKY[i + 1][0]) i++;
  const f = clamp((k - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]), 0, 1), u = sky.material.uniforms;
  u.a.value.lerpColors(SKY[i][1], SKY[i + 1][1], f); u.b.value.lerpColors(SKY[i][2], SKY[i + 1][2], f); world.fog.color.copy(u.b.value).lerp(u.a.value, 0.35);
  const dawn = clamp((k - 0.6) / 0.4, 0, 1); hemi.intensity = mix(1.6, 2.3, dawn); moon.intensity = mix(2.4, 3, dawn); moon.color.set('#cfd8ff').lerp(_c.set('#ffc49a'), dawn); stars.material.opacity = 1 - dawn;
}
function drawWorld(x, y, z) { // everything but the camera
  const c = state.cat, t = state.t; clearBatches(); fadeKing(x, y, z); paintSky(clamp(t / tune.night, 0, 1));
  const a = scene === 'play' ? ALPHA : 1; poseCat(t, c, x, y, z); CAT.visible = !(c.safe > 0 && scene === 'play' && c.hp < c.max && Math.floor(t * 18) % 2 && c.safe < tune.safe_time); shade3(x, y, z, 0.85);
  const far = e => Math.hypot(e.x - eye.position.x, e.y - eye.position.y, e.z - eye.position.z); furCut = furNear ? Math.min(34, state.foes.map(far).sort((p, q) => p - q)[furNear] || 34) : 0;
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
function shoot(px, py, pz, tx, ty, tz, fov) { eye.fov = fov; eye.updateProjectionMatrix(); eye.position.set(px, py, pz); eye.lookAt(tx, ty, tz); sky.position.set(px, 0, pz); stars.position.copy(sky.position); gl.render(world, eye); }
let zoom = 0;
function render3() {
  keepPace();
  const c = state.cat, x = mix(c.px, c.x, ALPHA), y = mix(c.py, c.y, ALPHA), z = mix(c.pz, c.z, ALPHA), k = clamp(c.s / tune.top_speed, 0, 1.3); zoom = mix(zoom, k, 0.08);
  drawWorld(x, y, z); const yaw = state.cam.yaw, d = 10.5 + zoom * 2.5, j = state.cam.shake * state.cam.shake * 0.5, sx = Math.sin(state.t * 91) * j, sy = Math.sin(state.t * 77) * j; state.cam.y = state.cam.y === undefined ? y : mix(state.cam.y, y, 0.16);
  shoot(x - Math.sin(yaw) * d + sx, Math.max(state.cam.y, y - 3) + 5.6 + sy, z - Math.cos(yaw) * d, x + Math.sin(yaw) * 5, state.cam.y + 1.6 + sy, z + Math.cos(yaw) * 5, 60 + zoom * tune.camera_wide);
}
/** Where a point in the world is on the overlay, or null behind the camera. */
function onScreen(x, y, z) { _p.set(x, y, z).project(eye); return _p.z > 1 ? null : [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H]; }

// ---- The overlay ----------------------------------------------------------------------------
function plate(x, y, w, h, fill, edge) { ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); } }
function bar(x, y, w, h, k, c) { plate(x, y, w, h, 'rgba(8,12,40,0.78)'); if (k > 0.01) { ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip(); ctx.fillStyle = c; ctx.fillRect(x, y, w * Math.min(1, k), h); ctx.restore(); } }
function wipe(a) { ctx.clearRect(0, 0, W, H); if (a) { ctx.fillStyle = `rgba(7,10,34,${a})`; ctx.fillRect(0, 0, W, H); } }
function outlined(s, x, y, size, c, align = 'center') { ctx.font = `bold ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size / 5; ctx.strokeStyle = '#0a1030'; ctx.strokeText(s, x, y); ctx.fillStyle = c; ctx.fillText(s, x, y); }
function strokes(list, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; for (const l of list) { ctx.beginPath(); l.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); } }
function shape(pts, c) { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
/** One drawn icon per upgrade, 64 units across, centred. */
const ICONS = {
  hairball() { shape([[-16, 4], [-10, -12], [4, -16], [17, -7], [16, 9], [3, 17], [-11, 14]], '#c8b29a'); strokes([[[-12, 0], [2, -8], [13, 0]], [[-8, 9], [3, 2], [12, 8]], [[-26, -6], [-18, -4]], [[-28, 5], [-19, 5]]], '#6d5a48', 3); },
  yarn() { ctx.fillStyle = '#ff6fb4'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 7); ctx.fill(); strokes([[[-16, -6], [0, -12], [15, -8]], [[-18, 2], [0, -4], [17, 0]], [[-14, 11], [2, 4], [16, 8]], [[12, 13], [22, 20], [28, 14]]], '#ffd3e8', 3); },
  wrecker() { ctx.save(); ctx.translate(5, 6); ctx.scale(1.2, 1.2); ICONS.yarn(); ctx.restore(); strokes([[[-28, -28], [-9, -9]]], '#ffcf4d', 5); shape([[14, -30], [18, -20], [28, -18], [20, -12], [22, -2], [14, -8], [6, -4], [9, -13], [2, -20], [11, -21]], '#ffcf4d'); },
  meow() { shape([[-22, 14], [-20, -14], [-10, -6], [0, -6], [9, -14], [11, 14], [-5, 20]], PALE); shape([[-10, 4], [0, 4], [-5, 13]], PINK); for (const k of [0, 1]) { ctx.strokeStyle = PINK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(8, 3, 14 + k * 9, -0.7, 0.7); ctx.stroke(); } },
  shoulder() { shape([[-24, 16], [-4, -20], [6, -6], [26, -12], [12, 4], [22, 18], [2, 12]], ORANGE); shape([[-14, 12], [-3, -6], [4, 4], [0, 10]], '#ffe27a'); },
  legs() { strokes([[[-14, -20], [-4, 0], [-14, 18], [-4, 20]], [[10, -20], [18, 0], [8, 18], [18, 20]]], '#9fb0ff', 7); strokes([[[-28, -8], [-20, -8]], [[-30, 4], [-20, 4]]], PALE, 3); },
  paws() { ctx.fillStyle = '#ffd88a'; ctx.beginPath(); ctx.ellipse(0, 9, 13, 10, 0, 0, 7); ctx.fill(); for (const [x, y] of [[-16, -3], [-6, -13], [6, -13], [16, -3]]) { ctx.beginPath(); ctx.ellipse(x, y, 5, 7, x * 0.02, 0, 7); ctx.fill(); } },
  catnip() { shape([[0, 22], [-20, 6], [-15, -8], [-4, 0], [0, -24], [4, 0], [15, -8], [20, 6]], '#7fe08a'); strokes([[[0, 26], [0, -14]], [[0, 10], [-12, 0]], [[0, 10], [12, 0]]], '#2f7a4a', 3); },
  whiskers() { strokes([[[-6, -4], [-28, -12]], [[-6, 2], [-29, 2]], [[-6, 8], [-27, 16]], [[6, -4], [28, -12]], [[6, 2], [29, 2]], [[6, 8], [27, 16]]], MINT, 3.5); shape([[-7, -4], [7, -4], [0, 6]], PINK); },
  fur() { shape([[0, 22], [-24, -2], [-20, -17], [-8, -19], [0, -9], [8, -19], [20, -17], [24, -2]], '#ff6f91'); strokes([[[-10, -6], [-6, 2], [-2, -5], [2, 3], [6, -5], [10, 2]]], '#ffd3e0', 3); },
};
function icon(id, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ICONS[id](); ctx.restore(); }
function clockText() { const left = Math.max(0, Math.ceil(tune.night - state.t)); return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
function drawHud() {
  const c = state.cat, top = topSpeed(), kmh = Math.round(c.s * 3.6);
  for (const w of state.words) { const p = onScreen(w.x, w.y, w.z); if (p) { ctx.globalAlpha = Math.min(1, w.t * 3); outlined(w.s, p[0], p[1], w.s.length > 4 ? 26 : 22, w.c); ctx.globalAlpha = 1; } }
  bar(20, 16, W - 40, 14, state.xp / xpNeed(), MINT); outlined(`Level ${state.level}`, 24, 52, 24, MINT, 'left');
  outlined(state.t < tune.night ? clockText() : 'Raja Rakun menahan fajar', W / 2, 60, state.t < tune.night ? 40 : 30, '#ffffff'); if (state.t < tune.night) outlined('menuju fajar', W / 2, 90, 18, PALE);
  outlined(`${state.score} ditabrak`, W - 24, 52, 24, PALE, 'right');
  if (state.king) { const k = state.king; outlined('Raja Rakun', W / 2, 122, 22, ORANGE); bar(W / 2 - 230, 138, 460, 16, k.hp / k.max, ORANGE); }
  bar(24, H - 48, 250, 24, c.hp / c.max, c.hp < c.max * 0.3 && Math.floor(state.t * 5) % 2 ? '#ffffff' : '#ff6f91'); outlined(`${Math.ceil(c.hp)} / ${c.max}`, 149, H - 35, 18, '#ffffff');
  const x = W / 2 - 210, y = H - 50, w = 420, fast = c.s >= tune.ram_speed; // the speed bar, with the line where bumps become rams
  bar(x, y, w, 26, c.s / (top + tune.slide_boost), fast ? PINK : '#7b86c8'); const at = x + w * tune.ram_speed / (top + tune.slide_boost); strokes([[[at, y - 6], [at, y + 30]]], '#ffffff', 3);
  outlined(fast ? `${kmh} km/jam` : c.still > 1 ? 'Lari!' : `${kmh} km/jam`, W / 2, y - 22, fast ? 30 : 26, fast ? '#ffffff' : ORANGE);
  Object.keys(state.build).filter(id => !(id === 'yarn' && lv('wrecker'))).forEach((id, i) => { const ix = W - 44 - (i % 5) * 54, iy = H - 44 - Math.floor(i / 5) * 60; plate(ix - 23, iy - 23, 46, 46, 'rgba(8,12,40,0.78)', UPGRADES[id].weapon ? PINK : '#4d5aa8'); icon(id, ix, iy - 2, 0.6); outlined(String(lv(id)), ix + 16, iy + 15, 16, '#ffffff'); });
  if (state.shoutT > 0) outlined(state.shout, W / 2, 230, 46, '#ffffff');
  if (state.t < 7) outlined('Lari! Tahan W, lalu belok dengan mouse atau A dan D', W / 2, H - 130, 26, PALE); else if (state.t < 13) outlined('Spasi untuk melompati gang. Shift untuk meluncur.', W / 2, H - 130, 26, PALE);
}
const cardAt = i => [W / 2 - 480 + i * 330, 210, 300, 350];
function grabMouse() { if (CHEAP || params.get('manual') === '1' || document.pointerLockElement) return; try { const p = view.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the mouse is optional: Q, E and the follow camera steer too */ } }
function freeMouse() { if (document.pointerLockElement) { letGo = true; document.exitPointerLock(); } }
let letGo = false, click = null;
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { if (!letGo && scene === 'play') scene = 'pause'; letGo = false; } });
document.addEventListener('mousemove', e => { if (document.pointerLockElement && scene === 'play') { state.cam.yaw -= e.movementX * tune.mouse_turn; state.cam.idle = 0; } });
canvas.addEventListener('pointerdown', e => { const b = canvas.getBoundingClientRect(); click = [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; if (scene === 'play') grabMouse(); });
let wind = null;
function blowWind() { // the wind rises with your speed
  if (!audio) return;
  if (!wind) { try { const ac = audio.ac, b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let s = 3; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; } const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0; n.connect(f).connect(g).connect(audio.out); n.start(); wind = { f, g }; } catch (e) { wind = { f: null }; } }
  if (wind.f) { const k = scene === 'play' ? clamp(state.cat.s / 26, 0, 1.2) : 0; wind.g.gain.value = k * k * 0.16; wind.f.frequency.value = 300 + k * 1100; }
}

// ---- Scenes -------------------------------------------------------------------------------
const begin = () => { reset(); scene = 'play'; grabMouse(); };
const scenes = {
  figures: {
    update(dt) { state.t += dt; },
    draw() {
      const c = state.cat, row = [['pigeon', 'Merpati: menukik'], ['raccoon', 'Rakun: mengadang dan mencakar'], ['binner', 'Rakun tong: melempar sampah'], ['tomcat', 'Kucing garong: menyeruduk'], ['king', 'Raja Rakun']], X = [-6.5, -2.3, 2.3, 6.8, 13.2];
      clearBatches(); paintSky(0.2); state.foes = []; const y = roofs[24].h + 20; drawWorld(-10.5, y, 0); CAT.rotation.y = 0.75; CAT.visible = true; clearBatches();
      row.forEach(([k], i) => put(k, 0, X[i], y, 0, 0, 0.55, 0, 1, undefined, true)); sendBatches(); shoot(1.4, y + 4.5, 25, 1.4, y + 2.4, 0, 41); wipe();
      const say = (s, x) => { const p = onScreen(x, y, 2.4); outlined(s, p[0], 610, 20, '#ffffff'); }; say('Si kucing', -10.5); row.forEach(([, s], i) => { const p = onScreen(X[i], y, 2.4); outlined(s, p[0], i % 2 ? 650 : 610, 20, '#ffffff'); });
    },
  },
  title: {
    update(dt) { state.t += dt * 0.4; if (pressed('Enter') || pressed('Space') || click) begin(); },
    draw() {
      const c = state.cat, a = 0.5 + Math.sin(state.t * 0.25) * 0.25; drawWorld(c.x, c.y, c.z); CAT.rotation.y = a + 0.5; shoot(c.x + Math.sin(a) * 6.5, c.y + 1.7, c.z + Math.cos(a) * 6.5, c.x - Math.cos(a) * 2.6, c.y + 2.5, c.z + Math.sin(a) * 2.6, 58); wipe(0.18);
      outlined(TITLE, W / 2, 130, 92, PINK); outlined('Makin kencang larimu, makin keras tabrakanmu.', W / 2, 212, 30, '#ffffff');
      plate(70, 300, 470, 296, 'rgba(8,12,40,0.72)'); CONTROLS.forEach((s, i) => text(s, 98, 330 + i * 40, 24, PALE, 'left'));
      outlined('Tekan Enter untuk mulai', W / 2, 662, 34, MINT);
    },
  },
  play: {
    update(dt) {
      if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; freeMouse(); return; }
      if (state.stop > 0) { state.stop--; return; } // a beat of stillness on a heavy hit
      state.t += dt; state.shoutT = (state.shoutT || 0) - dt; music(dt);
      updateCat(dt); if (scene !== 'play') return;
      spawnFoes(dt); updateFoes(dt); if (scene !== 'play') return;
      updateWeapons(dt); updateLoose(dt); if (scene !== 'play') return; moveDebris(dt);
      if (state.kingDown && state.t >= tune.night) return finish(true);
      if (state.owed > 0 && deal()) { scene = 'levelup'; sfx.level(); freeMouse(); }
    },
    draw() { render3(); wipe(); drawHud(); },
  },
  levelup: {
    update() {
      const n = state.cards.length; if (pressed('ArrowRight') || pressed('KeyD')) state.card = (state.card + 1) % n; if (pressed('ArrowLeft') || pressed('KeyA')) state.card = (state.card + n - 1) % n;
      let i = ['Digit1', 'Digit2', 'Digit3'].findIndex(k => pressed(k)); if (i < 0) i = ['Numpad1', 'Numpad2', 'Numpad3'].findIndex(k => pressed(k)); if (pressed('Enter')) i = state.card;
      if (click) state.cards.forEach((_, k) => { const [x, y, w, h] = cardAt(k); if (click[0] > x && click[0] < x + w && click[1] > y && click[1] < y + h) i = k; });
      if (i >= 0 && i < n) take(state.cards[i]);
    },
    draw() {
      render3(); wipe(0.62); outlined(`Level ${state.level - state.owed + 1}`, W / 2, 90, 54, MINT); outlined('Pilih satu', W / 2, 146, 26, PALE);
      state.cards.forEach((id, i) => {
        const [x, y, w, h] = cardAt(i), u = UPGRADES[id], on = i === state.card, mid = x + w / 2, next = lv(id) + 1; plate(x, y, w, h, on ? '#26307a' : '#161d52', u.evolved ? '#ffcf4d' : on ? PINK : '#4d5aa8');
        icon(id, mid, y + 78, 1.55); text(u.name, mid, y + 158, 27, u.evolved ? '#ffcf4d' : '#ffffff'); text(u.evolved ? 'Senjata evolusi' : next === 1 ? 'Baru' : `Level ${next} dari ${u.max}`, mid, y + 192, 19, MINT);
        lines(u.says[Math.min(next, u.says.length) - 1], mid, y + 230, 20, PALE, w - 40); if (u.recipe) lines(u.recipe, mid, y + 280, 18, '#ffcf4d', w - 40); text(`Tekan ${i + 1}`, mid, y + h - 20, 18, '#aab2ff');
      });
    },
  },
  pause: {
    update() { if (pressed('KeyP') || pressed('Escape') || pressed('Enter') || click) { scene = 'play'; grabMouse(); } },
    draw() { render3(); wipe(0.7); outlined('Jeda', W / 2, 150, 64, PINK); CONTROLS.forEach((s, i) => text(s, W / 2, 236 + i * 40, 24, PALE)); outlined('Enter atau klik untuk lanjut', W / 2, 580, 30, MINT); },
  },
  over: {
    update(dt) { moveDebris(dt); if (pressed('KeyR') || pressed('Enter')) begin(); },
    draw() { render3(); wipe(0.66); ending(PINK, `${state.why || 'Malam yang menang'}, ${clockText()} sebelum fajar`, 'Enter: ulangi malam ini'); },
  },
  results: {
    update(dt) { moveDebris(dt); state.t += 0; if (pressed('KeyR') || pressed('Enter')) begin(); },
    draw() { const c = state.cat; drawWorld(c.x, c.y, c.z); CAT.visible = true; const a = c.yaw + 0.7; shoot(c.x + Math.sin(a) * 7, c.y + 1.8, c.z + Math.cos(a) * 7, c.x, c.y + 2.2, c.z, 58); wipe(0.3); ending('#ffcf4d', 'Atap ini milikmu. Saatnya tidur siang.', 'Enter: satu malam lagi'); },
  },
};
function lines(s, x, y, size, c, w) { // wraps to the card
  ctx.font = `${size}px ${FONT}`; let row = '', at = y; for (const word of s.split(' ')) { if (ctx.measureText(row + word).width > w) { text(row.trim(), x, at, size, c); at += size * 1.25; row = ''; } row += word + ' '; } text(row.trim(), x, at, size, c);
}
function ending(c, sub, go) {
  outlined(state.gained || 'Malam telah usai', W / 2, 170, 78, c); outlined(sub, W / 2, 246, 28, '#ffffff');
  [['Kecepatan puncak', `${state.kmh || 0} km/jam`], ['Ditabrak', String(state.score)], ['Level', String(state.level)]].forEach(([k, v], i) => { const x = W / 2 + (i - 1) * 270; plate(x - 120, 310, 240, 130, 'rgba(8,12,40,0.8)', '#4d5aa8'); text(v, x, 362, 42, '#ffffff'); text(k, x, 410, 21, PALE); });
  outlined(go, W / 2, 530, 34, MINT);
}

// ---- Loop: fixed step, frame time clamped ---------------------------------------------
function step() {
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  blowWind(); scenes[scene].update(STEP); hit.clear(); click = null;
}
let last, acc = 0, ALPHA = 1; // ALPHA: how far the frame is between the last two steps
function tick() {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now; // a stall never fast-forwards the game
  while (acc >= STEP) { step(); acc -= STEP; }
  ALPHA = acc / STEP; // draw between steps, so the view never judders
  drawFrame();
}
function drawFrame() { scenes[scene].draw(); }
function frame() { tick(); requestAnimationFrame(frame); }
// A headless browser on a time budget runs timers but almost no animation frames: a timer
// ticks when no frame has come for 100 ms on a visible page; a hidden tab stays paused.
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) ----
window.game = {
  get scene() { return scene; },
  get state() { return state; },
  press(code) { hit.add(code); },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  get events() { return events; }, // the loop steps; a check empties it
  step(n = 1, draw = true, alpha = 1) {
    for (let i = 0; i < n; i++) step();
    if (draw) { ALPHA = alpha; drawFrame(); }
  },
};

fit(); reset();
scene = params.get('scene') || 'title';
last = clock.now();
if (params.get('manual') === '1') drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
