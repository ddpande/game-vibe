// The page: the scenes, the loop and the mouse. The rules are in src/game/, the drawing in view.ts
// and hud.ts; what the checks drive is in hook.ts.
import './input';
import type { Kind, SceneName } from './game/types';
import { CHEAP, H, W, canvas, fit, icon, lines, outlined, plate, text, wipe } from './screen';
import { clock, install, manual, params, seedFrom } from './hook';
import { LEVEL_NAMES, type Level } from './effects';
import { CAT, clearBatches, drawWorld, fx, onScreen, paintSky, put, render3, sendBatches, setAlpha, shoot, view } from './view';
import { deal, events, finish, lv, moveDebris, music, reset, scene, setScene, spawnFoes, state, take, updateCat, updateFoes, updateLoose, updateWeapons, wire } from './game/sim';
import { CONFIG, PERKS, UPGRADES, tune } from './config';
import { blowWind, muted, setMuted, sfx } from './audio';
import { roofs } from './game/city';
import { down, hit, pressed } from './game/keys';
import { MINT, PALE, PINK } from './game/colours';
import { END_SHOP, PERK_IDS, SHOP_BACK, SHOP_GO, TITLE_SHOP, cardAt, clockText, drawHud, drawShop, ending, inside, shelfAt, shopButton } from './hud';
import { bank, purchase, purse } from './purse';
import { priceOf } from './game/shop';

const STEP = 1 / 60;            // simulation step in seconds; motion is per second, never per frame
const TITLE = 'Ngebut di Atap';
const CONTROLS = ['WASD atau panah: lari', 'Mouse, atau Q dan E: putar kamera', 'Spasi: lompat', 'Shift: meluncur', '1, 2, 3: pilih peningkatan',
  'Esc atau P: jeda', 'M: bisukan suara', 'F: efek visual penuh, ringan, atau mati']; // shown on the title screen

function grabMouse(): void { if (CHEAP || manual || document.pointerLockElement) return; try { const p = view.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* the mouse is optional: Q, E and the follow camera steer too */ } }
function freeMouse(): void { if (document.pointerLockElement) { letGo = true; document.exitPointerLock(); } }
let letGo = false, click: number[] | null = null;
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { if (!letGo && scene === 'play') setScene('pause'); letGo = false; } });
document.addEventListener('mousemove', e => { if (document.pointerLockElement && scene === 'play') { state.cam.yaw -= e.movementX * tune.mouse_turn; state.cam.idle = 0; } });
canvas.addEventListener('pointerdown', e => { const b = canvas.getBoundingClientRect(); click = [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; if (scene === 'play') grabMouse(); });
// ---- Scenes -------------------------------------------------------------------------------
const fresh = () => reset(seedFrom(CONFIG.seed), Number(params.get('t')) || 0, purse.owned); // ?t=seconds starts part-way through a night, to look at it
const begin = () => { fresh(); setScene('play'); grabMouse(); };
wire(sfx, grabMouse, bank);
let shelf = 0, note = ''; // the shop: the card picked out, and what the last try to buy said
const openShop = (): void => { fresh(); note = ''; freeMouse(); setScene('shop'); };
function tryBuy(i: number): void {
  const id = PERK_IDS[i], price = priceOf(PERKS[id], purse.owned[id] ?? 0); shelf = i;
  if (purchase(id)) { note = `${PERKS[id].name} dibeli!`; sfx.level(); } else { note = price === null ? `${PERKS[id].name} sudah maksimal` : `Kurang ${price - purse.fish} ikan`; sfx.thud(); }
}
/** The cat on its roof, behind the title and the shop. */
function drawPorch(): void {
  const c = state.cat, a = 0.5 + Math.sin(state.t * 0.25) * 0.25; drawWorld(c.x, c.y, c.z); CAT.rotation.y = a + 0.5; shoot(c.x + Math.sin(a) * 6.5, c.y + 1.7, c.z + Math.cos(a) * 6.5, c.x - Math.cos(a) * 2.6, c.y + 2.5, c.z + Math.sin(a) * 2.6, 58);
}
/** The two end screens: again, or to the shop. */
function endKeys(): void { freeMouse(); if (pressed('KeyB') || inside(click, END_SHOP)) openShop(); else if (pressed('KeyR') || pressed('Enter')) begin(); }
const scenes: Record<SceneName, { update(dt: number): void; draw(): void }> = {
  figures: {
    update(dt) { state.t += dt; },
    draw() {
      const c = state.cat, row = ([['pigeon', 'Merpati: menukik'], ['raccoon', 'Rakun: mengadang dan mencakar'], ['binner', 'Rakun tong: melempar sampah'], ['tomcat', 'Kucing garong: menyeruduk'], ['king', 'Raja Rakun']] as [Kind, string][]), X = [-6.5, -2.3, 2.3, 6.8, 13.2];
      clearBatches(); paintSky(0.2); state.foes = []; const y = roofs[24].h + 20; drawWorld(-10.5, y, 0); CAT.rotation.y = 0.75; CAT.visible = true; clearBatches();
      row.forEach(([k], i) => put(k, 0, X[i], y, 0, 0, 0.55, 0, 1, undefined, true)); sendBatches(); shoot(1.4, y + 4.5, 25, 1.4, y + 2.4, 0, 41); wipe();
      const say = (s: string, x: number) => { const p = onScreen(x, y, 2.4)!; outlined(s, p[0], 610, 20, '#ffffff'); }; say('Si kucing', -10.5); row.forEach(([, s], i) => { const p = onScreen(X[i], y, 2.4)!; outlined(s, p[0], i % 2 ? 650 : 610, 20, '#ffffff'); });
    },
  },
  title: {
    update(dt) { state.t += dt * 0.4; if (pressed('KeyB') || inside(click, TITLE_SHOP)) openShop(); else if (pressed('Enter') || pressed('Space') || click) begin(); },
    draw() {
      drawPorch(); wipe(0.18);
      outlined(TITLE, W / 2, 130, 92, PINK); outlined('Makin kencang larimu, makin keras tabrakanmu.', W / 2, 212, 30, '#ffffff');
      plate(70, 296, 500, 320, 'rgba(8,12,40,0.72)'); CONTROLS.forEach((s, i) => text(s, 98, 326 + i * 37, 24, PALE, 'left'));
      outlined('Tekan Enter untuk mulai', W / 2, 662, 34, MINT); shopButton(TITLE_SHOP);
    },
  },
  shop: {
    update(dt) {
      state.t += dt * 0.4; const n = PERK_IDS.length;
      if (pressed('Space') || inside(click, SHOP_GO)) return begin();
      if (pressed('Escape') || pressed('KeyB') || inside(click, SHOP_BACK)) { fresh(); return setScene('title'); }
      const move = (pressed('ArrowRight') || pressed('KeyD') ? 1 : 0) - (pressed('ArrowLeft') || pressed('KeyA') ? 1 : 0) + (pressed('ArrowDown') || pressed('KeyS') ? 3 : 0) - (pressed('ArrowUp') || pressed('KeyW') ? 3 : 0);
      if (move) { shelf = (shelf + move + n) % n; note = ''; }
      let i = PERK_IDS.findIndex((_, k) => pressed(`Digit${k + 1}`) || pressed(`Numpad${k + 1}`) || inside(click, shelfAt(k))); if (i < 0 && pressed('Enter')) i = shelf;
      if (i >= 0) tryBuy(i);
    },
    draw() { drawPorch(); wipe(0.6); drawShop(shelf, note); },
  },
  play: {
    update(dt) {
      if (pressed('KeyP') || pressed('Escape')) { setScene('pause'); freeMouse(); return; }
      if (state.stop > 0) { state.stop--; return; } // a beat of stillness on a heavy hit
      state.t += dt; state.shoutT = (state.shoutT || 0) - dt; music(dt);
      updateCat(dt); if (scene !== 'play') return;
      spawnFoes(dt); updateFoes(dt); if (scene !== 'play') return;
      updateWeapons(dt); updateLoose(dt); if (scene !== 'play') return; moveDebris(dt);
      if (state.kingDown && state.t >= tune.night) return finish(true);
      if (state.owed > 0 && deal()) { setScene('levelup'); sfx.level(); freeMouse(); }
    },
    draw() { render3(); wipe(); drawHud(); },
  },
  levelup: {
    update() {
      const n = state.cards.length; if (pressed('ArrowRight') || pressed('KeyD')) state.card = (state.card + 1) % n; if (pressed('ArrowLeft') || pressed('KeyA')) state.card = (state.card + n - 1) % n;
      let i = ['Digit1', 'Digit2', 'Digit3'].findIndex(k => pressed(k)); if (i < 0) i = ['Numpad1', 'Numpad2', 'Numpad3'].findIndex(k => pressed(k)); if (pressed('Enter')) i = state.card;
      const at = click; if (at) state.cards.forEach((_, k) => { const [x, y, w, h] = cardAt(k); if (at[0] > x && at[0] < x + w && at[1] > y && at[1] < y + h) i = k; });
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
    update() { if (pressed('KeyP') || pressed('Escape') || pressed('Enter') || click) { setScene('play'); grabMouse(); } },
    draw() { render3(); wipe(0.7); outlined('Jeda', W / 2, 150, 64, PINK); CONTROLS.forEach((s, i) => text(s, W / 2, 236 + i * 40, 24, PALE)); outlined('Enter atau klik untuk lanjut', W / 2, 580, 30, MINT); },
  },
  over: {
    update(dt) { moveDebris(dt); endKeys(); },
    draw() { render3(); wipe(0.66); ending(PINK, `${state.why || 'Malam yang menang'}, ${clockText()} sebelum fajar`, 'Enter: ulangi malam ini'); },
  },
  results: {
    update(dt) { moveDebris(dt); endKeys(); },
    draw() { const c = state.cat; drawWorld(c.x, c.y, c.z); CAT.visible = true; const a = c.yaw + 0.7; shoot(c.x + Math.sin(a) * 7, c.y + 1.8, c.z + Math.cos(a) * 7, c.x, c.y + 2.2, c.z, 58); wipe(0.3); ending('#ffcf4d', 'Atap ini milikmu. Saatnya tidur siang.', 'Enter: satu malam lagi'); },
  },
};
// ---- How much of the picture effects is on: kept in the browser, F steps down and round -----
const FX_KEY = 'ngebut-di-atap.effects.v1'; let told = 0;
try { const k = localStorage.getItem(FX_KEY); if (k === '0' || k === '1') fx.level = Number(k) as Level; } catch { /* no storage: start with everything on */ }
function nextEffects(): void { fx.level = ((fx.level + 2) % 3) as Level; told = 1.6; try { localStorage.setItem(FX_KEY, String(fx.level)); } catch { /* it still changes for now */ } }
// ---- Loop: fixed step, frame time clamped ---------------------------------------------
function step(): void {
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  if (pressed('KeyF')) { nextEffects(); hit.delete('KeyF'); }
  if (told > 0) told -= STEP;
  blowWind(); scenes[scene].update(STEP); hit.clear(); click = null;
}
let last = 0, acc = 0;
function tick(): void {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now; // a stall never fast-forwards the game
  while (acc >= STEP) { step(); acc -= STEP; }
  setAlpha(acc / STEP); // draw between steps, so the view never judders
  drawFrame();
}
function drawFrame(): void { scenes[scene].draw(); if (told > 0) outlined(`Efek visual: ${LEVEL_NAMES[fx.level]}`, W / 2, 690, 24, MINT); }
function frame(): void { tick(); requestAnimationFrame(frame); }
// A headless browser on a time budget runs timers but almost no animation frames: a timer
// ticks when no frame has come for 100 ms on a visible page; a hidden tab stays paused.
function timer(): void { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) ----
install({
  get scene() { return scene; },
  get state() { return state; },
  press(code) { hit.add(code); },
  hold(code, on) { if (on) down.add(code); else down.delete(code); },
  get events() { return events; }, // the loop steps; a check empties it
  step(n = 1, draw = true, alpha = 1) {
    for (let i = 0; i < n; i++) step();
    if (draw) { setAlpha(alpha); drawFrame(); }
  },
});

fit(); fresh();
setScene((params.get('scene') || 'title') as SceneName);
last = clock.now();
if (params.get('manual') === '1') drawFrame();
else { requestAnimationFrame(frame); setInterval(timer, 50); }
