// What is written on the screen during a night, and on the two end screens.
import type { PerkId, UpgradeId } from './game/types';
import { PERKS, UPGRADES, tune } from './config';
import { perkSays, priceOf } from './game/shop';
import { kept, purse } from './purse';
import { lv, state, topSpeed, xpNeed } from './game/sim';
import { onScreen } from './view';
import { H, W, bar, ctx, icon, lines, outlined, plate, strokes, text } from './screen';
import { MINT, ORANGE, PALE, PINK } from './game/colours';

export function clockText(): string { const left = Math.max(0, Math.ceil(tune.night - state.t)); return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
export function drawHud(): void {
  const c = state.cat, top = topSpeed(), kmh = Math.round(c.s * 3.6);
  for (const w of state.words) { const p = onScreen(w.x, w.y, w.z); if (p) { ctx.globalAlpha = Math.min(1, w.t * 3); outlined(w.s, p[0], p[1], w.s.length > 4 ? 26 : 22, w.c); ctx.globalAlpha = 1; } }
  bar(20, 16, W - 40, 14, state.xp / xpNeed(), MINT); outlined(`Level ${state.level}`, 24, 52, 24, MINT, 'left');
  outlined(state.t < tune.night ? clockText() : 'Raja Rakun menahan fajar', W / 2, 60, state.t < tune.night ? 40 : 30, '#ffffff'); if (state.t < tune.night) outlined('menuju fajar', W / 2, 90, 18, PALE);
  outlined(`${state.score} ditabrak`, W - 24, 52, 24, PALE, 'right'); outlined(String(state.fish), W - 64, 86, 24, '#ffb0d8', 'right'); icon('fish', W - 40, 86, 0.6); if (state.spare) icon('spare', 300, H - 37, 0.6);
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
  [['Kecepatan puncak', `${state.kmh || 0} km/jam`], ['Ditabrak', String(state.score)], ['Level', String(state.level)], ['Ikan didapat', `+${state.fish}`]].forEach(([k, v], i) => { const x = W / 2 + (i - 1.5) * 260; plate(x - 120, 310, 240, 130, 'rgba(8,12,40,0.8)', '#4d5aa8'); text(v, x, 362, 42, '#ffffff'); text(k, x, 410, 21, PALE); });
  outlined(go, W / 2, 510, 34, MINT); shopButton(END_SHOP);
}

// ---- The fish shop ------------------------------------------------------------------------------
type Box = [x: number, y: number, w: number, h: number];
export const inside = (at: number[] | null, [x, y, w, h]: Box): boolean => !!at && at[0] > x && at[0] < x + w && at[1] > y && at[1] < y + h;
/** Where the button to the shop is, on the title and on the two end screens. */
export const TITLE_SHOP: Box = [W - 390, 634, 330, 56], END_SHOP: Box = [W / 2 - 165, 566, 330, 56];
/** The shop's own two buttons. */
export const SHOP_GO: Box = [W / 2 + 15, 640, 330, 52], SHOP_BACK: Box = [W / 2 - 345, 640, 330, 52];
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
export const shelfAt = (i: number): Box => [80 + (i % 3) * 380, 146 + Math.floor(i / 3) * 216, 360, 200];
const canBuy = (id: PerkId): boolean => { const p = priceOf(PERKS[id], purse.owned[id] ?? 0); return p !== null && p <= purse.fish; };

/** The way in: how many fish there are, brighter when they buy something. */
export function shopButton(box: Box): void {
  const [x, y, w, h] = box, on = PERK_IDS.some(canBuy); plate(x, y, w, h, on ? '#26307a' : 'rgba(8,12,40,0.8)', on ? PINK : '#4d5aa8');
  text('B: toko ikan', x + 24, y + h / 2, 25, '#ffffff', 'left'); text(String(purse.fish), x + w - 66, y + h / 2, 25, '#ffb0d8', 'right'); icon('fish', x + w - 36, y + h / 2, 0.68);
}
/** The shelves. at: the card picked out; note: what the last try to buy said. */
export function drawShop(at: number, note: string): void {
  outlined('Toko Ikan', W / 2, 54, 54, PINK); outlined(String(purse.fish), W / 2 - 4, 108, 34, '#ffb0d8', 'right'); icon('fish', W / 2 + 34, 108, 0.85);
  PERK_IDS.forEach((id, i) => {
    const [x, y, w, h] = shelfAt(i), p = PERKS[id], level = purse.owned[id] ?? 0, price = priceOf(p, level), on = i === at, mid = x + 230;
    plate(x, y, w, h, on ? '#26307a' : '#161d52', on ? PINK : '#4d5aa8'); icon(id, x + 58, y + 72, 1.35);
    text(p.name, mid, y + 34, 26, '#ffffff'); lines(perkSays(p), mid, y + 70, 19, PALE, w - 130);
    for (let k = 0; k < p.max; k++) plate(mid - p.max * 13 + k * 26 + 3, y + 126, 20, 10, k < level ? MINT : '#0a1030', k < level ? MINT : '#4d5aa8');
    text(String(i + 1), x + 58, y + 164, 20, '#aab2ff');
    if (price === null) text('Sudah maksimal', mid, y + 166, 22, MINT); else { text(String(price), mid - 4, y + 166, 27, canBuy(id) ? '#ffffff' : '#ff9aa8', 'right'); icon('fish', mid + 26, y + 166, 0.6); }
  });
  outlined(note || (kept ? 'Panah: pilih. Enter atau angka: beli.' : 'Browser ini tidak menyimpan data: belanjaanmu hilang saat halaman ditutup.'), W / 2, 602, 23, note || !kept ? '#ffcf4d' : PALE);
  for (const [box, s] of [[SHOP_BACK, 'Esc: kembali'], [SHOP_GO, 'Spasi: mulai malam']] as [Box, string][]) { plate(...box, 'rgba(8,12,40,0.85)', '#4d5aa8'); text(s, box[0] + box[2] / 2, box[1] + box[3] / 2, 25, MINT); }
}
