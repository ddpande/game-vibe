// The fish and permanent upgrades kept between nights, in this browser's own storage.
import type { PerkId, Purse } from './game/types';
import { buy, readPurse } from './game/shop';
import { PERKS } from './config';

const KEY = 'ngebut-di-atap.purse.v1';
/** False when the browser will not keep it: the shop says so. */
export let kept = true;
/** What the player has now. */
export let purse: Purse = load();

function load(): Purse {
  try { return readPurse(PERKS, localStorage.getItem(KEY)); } catch { kept = false; return readPurse(PERKS, null); }
}
function store(): void {
  try { localStorage.setItem(KEY, JSON.stringify(purse)); kept = true; } catch { kept = false; }
}
/** Adds fish and saves at once, so closing the page in mid-night loses none. */
export function bank(fish: number): void { purse = { ...purse, fish: purse.fish + fish }; store(); }
/** Buys one level and saves. False when it is full or too dear. */
export function purchase(id: PerkId): boolean {
  const next = buy(PERKS, purse, id); if (!next) return false;
  purse = next; store(); return true;
}
