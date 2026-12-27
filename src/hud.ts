// What is written on the screen during a night, and on the two end screens.
import type { UpgradeId } from './game/types';
import { UPGRADES, tune } from './config';
import { lv, state, topSpeed, xpNeed } from './game/sim';
import { onScreen } from './view';
import { H, W, bar, ctx, icon, outlined, plate, strokes, text } from './screen';
import { MINT, ORANGE, PALE, PINK } from './game/colours';

export function clockText(): string { const left = Math.max(0, Math.ceil(tune.night - state.t)); return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
export function drawHud(): void {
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
  (Object.keys(state.build) as UpgradeId[]).filter(id => !(id === 'yarn' && lv('wrecker'))).forEach((id, i) => { const ix = W - 44 - (i % 5) * 54, iy = H - 44 - Math.floor(i / 5) * 60; plate(ix - 23, iy - 23, 46, 46, 'rgba(8,12,40,0.78)', UPGRADES[id].weapon ? PINK : '#4d5aa8'); icon(id, ix, iy - 2, 0.6); outlined(String(lv(id)), ix + 16, iy + 15, 16, '#ffffff'); });
  if (state.shoutT! > 0) outlined(state.shout!, W / 2, 230, 46, '#ffffff');
  if (state.t < 7) outlined('Lari! Tahan W, lalu belok dengan mouse atau A dan D', W / 2, H - 130, 26, PALE); else if (state.t < 13) outlined('Spasi untuk melompati gang. Shift untuk meluncur.', W / 2, H - 130, 26, PALE);
}
export const cardAt = (i: number): number[] => [W / 2 - 480 + i * 330, 210, 300, 350];
export function ending(c: string, sub: string, go: string): void {
  outlined(state.gained || 'Malam telah usai', W / 2, 170, 78, c); outlined(sub, W / 2, 246, 28, '#ffffff');
  [['Kecepatan puncak', `${state.kmh || 0} km/jam`], ['Ditabrak', String(state.score)], ['Level', String(state.level)]].forEach(([k, v], i) => { const x = W / 2 + (i - 1) * 270; plate(x - 120, 310, 240, 130, 'rgba(8,12,40,0.8)', '#4d5aa8'); text(v, x, 362, 42, '#ffffff'); text(k, x, 410, 21, PALE); });
  outlined(go, W / 2, 530, 34, MINT);
}
