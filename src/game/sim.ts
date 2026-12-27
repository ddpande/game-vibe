// One night: the cat, the enemies, the weapons, treats and levels. No browser in here: sound and the
// mouse come in through wire().
import * as rules from './rules';
import { nightPay, perkGain } from './shop';
import type { Bag, Block, Cat, Foe, Kind, Owned, PerkId, Ring, SceneName, Sounds, State, UpgradeId } from './types';
import { clamp, makeRng, mix, wrap } from './maths';
import { PERKS, UPGRADES, tune } from '../config';
import { EDGE, HALF, nearestRoof, roofAt, roofs } from './city';
import { MINT, ORANGE, PALE, PINK } from './colours';
import { down, pressed } from './keys';

export let scene: SceneName, state: State;
type Spot = { x: number; y: number; z: number };
export let rng = makeRng(1);
export const setScene = (to: SceneName): void => { scene = to; };
export const events: Record<string, unknown>[] = []; // window.game.events: anything the game wants a run to see
export const quiet = () => {};
/** What the night asks of the page: sounds, and the mouse back after a pick. Silent until wired. */
export let sfx: Sounds = { jump: quiet, land: quiet, slide: quiet, ram: quiet, thud: quiet, hurt: quiet, treat: quiet, level: quiet, spit: quiet, meow: quiet, screech: quiet, hiss: quiet, king: quiet, bass: quiet, tick: quiet };
export let grabMouse = quiet;
let bank: (fish: number) => void = quiet;
export function wire(sounds: Sounds, mouse: () => void, purse: (fish: number) => void): void { sfx = sounds; grabMouse = mouse; bank = purse; }
/** What a permanent upgrade adds tonight. */
const perk = (id: PerkId): number => perkGain(PERKS, state.owned, id);
/** Fish for the purse, kept at once. */
function earn(fish: number): void { if (fish > 0) { state.fish += fish; bank(fish); } }
export const lv = (id: UpgradeId): number => state.build[id] || 0;
export const topSpeed = (): number => rules.topSpeed(tune.top_speed, lv('legs'), perk('thighs'));

/** A fresh night from a seed; t starts part-way through it; owned: the permanent upgrades. */
export function reset(seed: number, t = 0, owned: Owned = {}): void {
  const health = tune.health + perkGain(PERKS, owned, 'tummy');
  rng = makeRng(seed);
  // state.gained: what this run gained or learned, the high the ending shows.
  state = {
    t, score: 0, gained: '', best: 0, level: 1, xp: 0, build: {}, cards: [], owed: 0, card: 0,
    cat: { x: 0, y: roofs[24].h, z: 12, px: 0, py: roofs[24].h, pz: 12, yaw: Math.PI, s: 0, vy: 0, ground: true, coyote: 0, buffer: 0,
      slide: 0, slideRest: 0, hp: health, max: health, safe: 0, run: 0, lean: 0, still: 0 },
    cam: { yaw: Math.PI, idle: 9, shake: 0 },
    foes: [], shots: [], bags: [], treats: [], flung: [], puffs: [], rings: [], words: [],
    spawn: 0, opened: t > 0, flock: t > 0, king: null, kingDown: false, hair: 0, meow: 2, orbit: 0, stop: 0, chain: 0, chainT: 0, beat: 0, beatN: 0, trail: [],
    fish: 0, owned, spare: !!owned.spare,
  };
}

// ---- The cat --------------------------------------------------------------------------------
/** Runs into something flat: keeps the speed along it, loses the rest. */
export function bump(c: Cat, nx: number, nz: number): void {
  const vx = Math.sin(c.yaw) * c.s, vz = Math.cos(c.yaw) * c.s, into = vx * nx + vz * nz;
  if (into >= 0) return;
  const tx = vx - into * nx, tz = vz - into * nz, was = c.s;
  c.s = Math.hypot(tx, tz) * 0.9;
  if (c.s > 1) c.yaw = Math.atan2(tx, tz);
  if (was - c.s > 5) { sfx.thud(); state.cam.shake = Math.min(1, (was - c.s) / 18); puff(c.x, c.y + 0.6, c.z, 8, PALE, 5); }
}
/** The highest thing the cat's feet could rest on here. */
export function supportAt(x: number, z: number, y: number): number {
  const r = roofAt(x, z); if (!r) return -99;
  let h = r.h;
  for (const b of r.blocks) if (Math.abs(x - b.x) < b.w + 0.3 && Math.abs(z - b.z) < b.d + 0.3 && y >= b.top - 0.05) h = Math.max(h, b.top);
  return h;
}
export function moveCat(c: Cat, dt: number): void {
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
    state.trail = []; harm(tune.fall_damage, 'Terpeleset dari atap'); c.safe = Math.max(c.safe, 1.5);
  }
}
export function updateCat(dt: number): void {
  const c = state.cat, cam = state.cam, on = (...k: string[]) => k.some(x => down.has(x));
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
export function harm(n: number, why: string): void {
  const c = state.cat; if (c.safe > 0 || c.hp <= 0) return;
  c.hp -= n; c.safe = tune.safe_time; state.cam.shake = Math.max(state.cam.shake, 0.6); sfx.hurt();
  puff(c.x, c.y + 0.8, c.z, 10, PINK, 6); word(`-${Math.round(n)}`, c.x, c.y + 2.4, c.z, PINK);
  if (c.hp <= 0 && state.spare) { // the spare life, once a night
    state.spare = false; c.hp = Math.ceil(c.max * perk('spare')); c.safe = tune.spare_safe; state.shout = 'Nyawa cadangan!'; state.shoutT = 2.5; sfx.meow(); puff(c.x, c.y + 1, c.z, 30, MINT, 9); return;
  }
  if (c.hp <= 0) { c.hp = 0; state.why = why; finish(false); }
}
export function finish(won: boolean): void {
  const kmh = Math.round(state.best * 3.6);
  earn(nightPay(tune.fish_minute, tune.fish_dawn, Math.min(state.t, tune.night), won));
  state.gained = won ? 'Akhirnya fajar!' : 'Kehabisan napas'; state.kmh = kmh; state.won = won;
  events.push({ type: won ? 'won' : 'lost', t: state.t, smashed: state.score, level: state.level });
  scene = won ? 'results' : 'over'; if (won) sfx.level(); else sfx.king();
}

// ---- Enemies --------------------------------------------------------------------------------
export const KINDS: Record<Kind, { r: number; h: number; mass: number; xp: number }> = { // r: half width; h: height; mass: how much speed a survivor costs you; xp: treats dropped
  pigeon: { r: 0.85, h: 1.3, mass: 0.3, xp: 1 }, raccoon: { r: 1.05, h: 2.3, mass: 1, xp: 2 }, binner: { r: 1.1, h: 2.5, mass: 1.2, xp: 3 },
  tomcat: { r: 1.2, h: 1.7, mass: 1, xp: 4 }, king: { r: 2.7, h: 6.2, mass: 1.5, xp: 30 },
};
export function addFoe(kind: Kind, x: number, z: number, mode?: string): Foe {
  const r = roofAt(x, z) || nearestRoof(x, z), hp = tune[`${kind}_health`] * (kind === 'king' ? 1 : 1 + tune.tougher * state.t / 60);
  const y = r.h + (kind === 'pigeon' && mode !== 'peck' ? 9 : 0);
  const e: Foe = { kind, x, y, z, px: x, py: y, pz: z, yaw: 0, hp, max: hp, mode: mode || 'come', t: 0, wait: 1 + rng() * 2, side: rng() < 0.5 ? -1 : 1, hit: 0, ram: 0, orb: 0, vx: 0, vz: 0, kx: 0, kz: 0, warn: 0, step: rng() * 6 };
  state.foes.push(e); return e;
}
export function spawnFoes(dt: number): void {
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
  const k = clamp(t / tune.night, 0, 1), want = rules.crowdSize(tune.crowd_start, tune.crowd_end, tune.crowd_curve, k, !!state.king);
  state.spawn += dt * mix(1.5, tune.spawn_rate, k);
  while (state.spawn >= 1) {
    state.spawn -= 1; if (state.foes.length >= want || t < 8) continue;
    const kinds: Kind[] = ['pigeon', 'pigeon']; // a new kind arrives, then keeps coming
    if (t > tune.raccoon_at) kinds.push('raccoon', 'raccoon'); if (t > tune.binner_at) kinds.push('binner'); if (t > tune.tomcat_at) kinds.push('tomcat');
    let kind = kinds[Math.floor(rng() * kinds.length)]; const a = c.yaw + (rng() - 0.5) * (c.s > 8 ? 2.6 : 6.2), d = 32 + rng() * 14;
    const x = clamp(c.x + Math.sin(a) * d, -EDGE + 1, EDGE - 1), z = clamp(c.z + Math.cos(a) * d, -EDGE + 1, EDGE - 1);
    if (kind === 'pigeon' && t > tune.raccoon_at && state.foes.filter(e => e.kind === 'pigeon').length > want * tune.pigeon_share) kind = 'raccoon';
    if (Math.hypot(x - c.x, z - c.z) > 20) addFoe(kind, x, z);
  }
}
/** Damage from any source. push: how hard it is thrown, and which way. */
export function strike(e: Foe, n: number, vx: number, vz: number, ram: boolean): void {
  if (e.hp <= 0) return;
  e.hp -= n; e.hit = 0.12; e.kx += vx * 0.25; e.kz += vz * 0.25;
  if (n >= 1) word(String(Math.round(n)), e.x, e.y + KINDS[e.kind].h + 0.4, e.z, ram ? '#ffffff' : '#b9b4e8');
  if (e.hp > 0) return;
  state.score++;
  if (state.flung.length < 60) state.flung.push({ kind: e.kind, x: e.x, y: e.y, z: e.z, vx: vx * 1.1 + (rng() - 0.5) * 5, vy: 7 + rng() * 6, vz: vz * 1.1 + (rng() - 0.5) * 5, yaw: e.yaw, spin: 6 + rng() * 9, a: 0, t: e.kind === 'king' ? 3 : 1.1 });
  puff(e.x, e.y + 1, e.z, e.kind === 'king' ? 60 : 9, e.kind === 'pigeon' ? PALE : '#c9c2dd', 8);
  const xp = KINDS[e.kind].xp;
  if (e.kind !== 'king' && rng() < tune.fish_chance + perk('nose')) dropTreat(e.x, e.y, e.z, 0, true);
  dropTreat(e.x, e.y, e.z, xp);
  if (e.kind === 'king') { earn(tune.fish_king); state.kingDown = true; state.king = null; state.cam.shake = 1; state.stop = 14; sfx.king(); state.shout = 'Raja Rakun tumbang! Bertahanlah.'; state.shoutT = 3; }
}
export function dropTreat(x: number, y: number, z: number, xp: number, heal = false): void {
  if (!heal && state.treats.length > 160) { state.treats[Math.floor(rng() * 100)].xp += xp; return; } // folded into another one
  const r = roofAt(x, z) || nearestRoof(x, z);
  if (!roofAt(x, z)) { x = clamp(x, r.x - HALF + 1, r.x + HALF - 1); z = clamp(z, r.z - HALF + 1, r.z + HALF - 1); }
  state.treats.push({ x, y: Math.max(y, r.h) + 0.5, z, floor: r.h + 0.6, xp, heal: !!heal, vy: 6, pull: 0, spin: rng() * 6 });
}
export function throwBag(e: Foe, tx: number, tz: number): void {
  const r = roofAt(tx, tz) || nearestRoof(tx, tz), T = 1.15, y0 = e.y + KINDS[e.kind].h;
  state.bags.push({ x: e.x, y: y0, z: e.z, tx, tz, ty: r.h, vx: (tx - e.x) / T, vz: (tz - e.z) / T, vy: (r.h - y0 + 0.5 * 22 * T * T) / T, t: T, spin: 0, dmg: tune[`${e.kind}_damage`] });
}
export function updateFoes(dt: number): void {
  const c = state.cat, fast = c.s >= tune.ram_speed, hurry = c.s < 6 ? tune.still_danger : 1, foes = state.foes;
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i], K = KINDS[e.kind], dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) || 0.01, to = Math.atan2(dx, dz);
    e.px = e.x; e.py = e.y; e.pz = e.z; e.t += dt; e.hit -= dt; e.ram -= dt; e.orb -= dt; e.warn = 0;
    let vx = 0, vz = 0, face = to, attack = 0;
    const go = (s: number): void => { vx = dx / d * s; vz = dz / d * s; };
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
        else if (e.mode === 'charge') { face = e.aim!; vx = Math.sin(e.aim!) * tune.tomcat_charge; vz = Math.cos(e.aim!) * tune.tomcat_charge; attack = 1; if (e.t > 0.95) { e.mode = 'rest'; e.t = 0; } }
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
      harm(tune[`${e.kind}_damage`] * (fast ? 0.5 : 1) * (attack ? 1 : 0.6), { pigeon: 'Dipatuk merpati', raccoon: 'Dicakar rakun', binner: 'Tertabrak rakun tong', tomcat: 'Diseruduk kucing garong', king: 'Digencet Raja Rakun' }[e.kind]);
      if (scene !== 'play') return;
    }
  }
  state.foes = foes.filter(e => e.hp > 0 && !e.gone);
}
export function ram(e: Foe, K: { mass: number }, c: Cat): void {
  const power = c.s / 12, weak = e.kind === 'king' && c.s < tune.king_speed;
  const n = rules.ramDamage(tune.ram_damage, c.s, lv('shoulder'), c.slide > 0, weak) * (1 + perk('skull'));
  const vx = Math.sin(c.yaw) * c.s, vz = Math.cos(c.yaw) * c.s; e.ram = e.kind === 'king' ? 0.7 : 0.35;
  strike(e, n, vx, vz, true); sfx.ram(Math.min(4, power)); puff(e.x, e.y + 1, e.z, 5, PINK, 7);
  if (weak) word('Terlalu pelan!', e.x, e.y + 7.4, e.z, ORANGE);
  if (e.hp > 0) { c.s *= 1 - tune.ram_slow * K.mass * (c.slide > 0 ? 0.6 : 1); state.cam.shake = Math.max(state.cam.shake, 0.45); if (e.kind === 'king') c.safe = Math.max(c.safe, 0.35); }
  else { c.s *= 1 - 0.03 * K.mass; state.cam.shake = Math.max(state.cam.shake, 0.2); if (K.mass >= 1 && state.stop < 2) state.stop = 2; }
}
export function updateKing(e: Foe, dt: number, d: number, go: (speed: number) => void, to: number, hurry: number, attack: () => void, drive: (v: [number, number, number]) => void): void {
  if (e.mode === 'drop') { e.y -= 34 * dt; const g = (roofAt(e.x, e.z) || nearestRoof(e.x, e.z)).h; if (e.y <= g) { e.y = g; e.mode = 'come'; shockwave(e); } return; }
  if (e.mode === 'come') { if (d > 4) go(d > 24 ? 17 : 8.5); e.wait -= dt * Math.min(hurry, 1.5); if (e.wait <= 0) { e.move = ((e.move || 0) + 1) % 3; e.mode = ['bags', 'charge', 'leap'][e.move]; e.t = 0; e.n = 0; e.aim = to; if (e.mode !== 'bags') sfx.hiss(); } }
  else if (e.mode === 'leap') { // jump the ring when he lands
    e.warn = 1; const g = (roofAt(e.x, e.z) || nearestRoof(e.x, e.z)).h; if (d > 6) go(12); e.y = g + Math.sin(Math.min(1, e.t / 0.95) * Math.PI) * 6;
    if (e.t > 0.95) { e.y = g; e.mode = 'come'; e.wait = 2; shockwave(e); }
  } else if (e.mode === 'bags') { e.warn = 1; const c = state.cat; if (e.t > 0.4 + e.n! * 0.3) { throwBag(e, c.x + Math.sin(c.yaw) * c.s * (0.7 + e.n! * 0.35), c.z + Math.cos(c.yaw) * c.s * (0.7 + e.n! * 0.35)); sfx.spit(); e.n!++; } if (e.n! >= 4) { e.mode = 'come'; e.wait = 1.8; } }
  else if (e.mode === 'charge') {
    if (e.t < 0.9) { e.warn = 1; e.aim = to; } else { attack(); drive([Math.sin(e.aim!) * 24, Math.cos(e.aim!) * 24, e.aim!]); }
    if (e.t > 2) { e.mode = 'come'; e.wait = 2.2; }
  }
}
export function shockwave(e: Foe): void { state.rings.push({ x: e.x, y: e.y, z: e.z, r: 2, max: 24, speed: 17, foe: true, hit: false }); state.cam.shake = 0.9; sfx.thud(); puff(e.x, e.y + 0.3, e.z, 24, '#c9c2dd', 11); }

// ---- Weapons, treats and everything loose ---------------------------------------------------
export function wrecker(): Spot { // the evolved yarn: where it is now
  const c = state.cat, a = state.orbit * 0.8; return { x: c.x + Math.sin(a) * 6, y: c.y + 1.4, z: c.z + Math.cos(a) * 6 };
}
export function yarns(): Spot[] {
  const n = lv('wrecker') ? 0 : lv('yarn'), c = state.cat, out: Spot[] = [];
  for (let k = 0; k < n; k++) { const a = state.orbit + k / n * Math.PI * 2; out.push({ x: c.x + Math.sin(a) * tune.yarn_reach, y: c.y + 1, z: c.z + Math.cos(a) * tune.yarn_reach }); }
  return out;
}
export function updateWeapons(dt: number): void {
  const c = state.cat; state.orbit += dt * 4;
  if (lv('hairball')) {
    state.hair -= dt;
    if (state.hair <= 0) {
      const near = state.foes.map((e): [number, Foe] => [Math.hypot(e.x - c.x, e.z - c.z), e]).filter(p => p[0] < 28).sort((a, b) => a[0] - b[0]).slice(0, lv('hairball'));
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
export function auto(e: Foe, n: number, vx: number, vz: number): void { strike(e, e.kind === 'king' ? n * 0.35 : n, vx, vz, false); }
export function updateLoose(dt: number): void {
  const c = state.cat;
  for (const r of state.rings) {
    r.r += r.speed * dt;
    if (r.foe) { if (!r.hit && Math.abs(Math.hypot(c.x - r.x, c.z - r.z) - r.r) < 0.9 && c.y < r.y + 2.4 && c.ground) { r.hit = true; harm(tune.king_damage, 'Terkena hentakan Raja Rakun'); if (scene !== 'play') return; } }
    else for (const e of state.foes) { const dx = e.x - r.x, dz = e.z - r.z, d = Math.hypot(dx, dz) || 1; if (d < r.r && !r.done!.includes(e)) { r.done!.push(e); auto(e, tune.meow_damage * (1 + 0.35 * (lv('meow') - 1)), dx / d * 45, dz / d * 45); } }
  }
  state.rings = state.rings.filter(r => r.r < r.max);
  for (const b of state.bags) {
    b.t -= dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin += dt * 7;
    if (b.t <= 0) { puff(b.tx, b.ty + 0.3, b.tz, 12, '#8fa08a', 7); sfx.land(); if (Math.hypot(c.x - b.tx, c.z - b.tz) < 2.5 && c.y < b.ty + 1.6) { harm(b.dmg, 'Tertimpa kantong sampah'); if (scene !== 'play') return; c.s *= 0.7; } }
  }
  state.bags = state.bags.filter(b => b.t > 0);
  const pull = tune.treat_pull * (1 + 0.45 * lv('whiskers')) * (1 + perk('collar')) + c.s * 0.08;
  for (const p of state.treats) {
    p.spin += dt * 3; const dx = c.x - p.x, dy = c.y + 0.8 - p.y, dz = c.z - p.z, d = Math.hypot(dx, dy, dz) || 0.01;
    if (d < pull) p.pull = Math.max(p.pull, 14);
    if (p.pull) { p.pull += 60 * dt; const m = Math.min(d, p.pull * dt); p.x += dx / d * m; p.y += dy / d * m; p.z += dz / d * m; if (d - m < 0.7) p.got = true; }
    else { p.vy -= 20 * dt; p.y = Math.max(p.floor, p.y + p.vy * dt); }
    if (p.got) {
      if (p.heal) { earn(1); c.hp = Math.min(c.max, c.hp + tune.fish_heal); word(`+${tune.fish_heal}`, c.x, c.y + 2.4, c.z, MINT); sfx.level(); }
      else { state.chain = state.chainT > 0 ? Math.min(12, state.chain + 1) : 0; state.chainT = 0.8; sfx.treat(state.chain); state.xp += p.xp; }
    }
  }
  state.treats = state.treats.filter(p => !p.got); state.chainT -= dt;
  let need; while (state.xp >= (need = xpNeed())) { state.xp -= need; state.level++; state.owed++; }
}
export function moveDebris(dt: number): void {
  for (const f of state.flung) { f.t -= dt; f.vy -= 26 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.spin * dt; }
  for (const p of state.puffs) { p.t -= dt; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  for (const w of state.words) { w.t -= dt; w.y += 2.2 * dt; }
  state.flung = state.flung.filter(f => f.t > 0); state.puffs = state.puffs.filter(p => p.t > 0); state.words = state.words.filter(w => w.t > 0);
}
export const xpNeed = (): number => rules.treatsForLevel(tune.level_first, tune.level_step, state.level);
export function puff(x: number, y: number, z: number, n: number, c: string, v: number): void { for (let k = 0; k < n && state.puffs.length < 260; k++) state.puffs.push({ x, y, z, c, vx: (rng() - 0.5) * v * 2, vy: rng() * v, vz: (rng() - 0.5) * v * 2, t: 0.35 + rng() * 0.4 }); }
export function word(s: string, x: number, y: number, z: number, c: string): void { if (state.words.length < 26) state.words.push({ s, x, y, z, c, t: 0.7 }); }

/** Deals three upgrades. The evolution, once earned, is always among them. */
export function deal(): boolean {
  state.cards = rules.dealCards(UPGRADES, state.build, state.level, rng);
  state.card = 0; if (!state.cards.length) { state.owed = 0; return false; }
  return true;
}
export function take(id: UpgradeId): void {
  state.build[id] = lv(id) + 1; const c = state.cat;
  if (id === 'fur') { c.max += 20; c.hp = Math.min(c.max, c.hp + 30); }
  if (id === 'wrecker') { state.shout = 'Benang Penghancur!'; state.shoutT = 2.5; }
  state.owed--; events.push({ type: 'pick', id, level: state.build[id], t: state.t }); sfx.level();
  if (state.owed > 0 && deal()) return;
  c.safe = Math.max(c.safe, 0.6); scene = 'play'; grabMouse();
}
export function music(dt: number): void { // a low pulse that quickens with your speed
  state.beat -= dt; if (state.beat > 0) return;
  const c = state.cat, n = state.beatN++, notes = state.king ? [55, 55, 58, 52] : [73, 73, 87, 65];
  state.beat = mix(0.34, 0.17, clamp(c.s / topSpeed(), 0, 1)); if (n % 2 === 0) sfx.bass(notes[Math.floor(n / 8) % 4] * (n % 8 === 6 ? 1.5 : 1)); else sfx.tick();
}
