// The fish shop: what permanent upgrades cost, buying them, and reading a saved purse. No browser in here.
import type { Owned, Perk, PerkId, Purse } from './types';

type Perks = Record<PerkId, Perk>;

/** The price of the next level, in fish; null when the upgrade is full. */
export const priceOf = (perk: Perk, level: number): number | null => (level >= perk.max ? null : perk.price + perk.price_step * level);

/** What the owned levels of an upgrade add up to; 0 when none is owned. */
export const perkGain = (perks: Perks, owned: Owned, id: PerkId): number => perks[id].gain * (owned[id] ?? 0);

/** The purse after buying one level, or null when it is full or too dear. */
export function buy(perks: Perks, purse: Purse, id: PerkId): Purse | null {
  const level = purse.owned[id] ?? 0, price = priceOf(perks[id], level);
  if (price === null || price > purse.fish) return null;
  return { fish: purse.fish - price, owned: { ...purse.owned, [id]: level + 1 } };
}

/** Fish paid when a night ends: some for each full minute, more for seeing the dawn. */
export const nightPay = (perMinute: number, dawn: number, seconds: number, won: boolean): number => perMinute * Math.floor(seconds / 60) + (won ? dawn : 0);

/** What an upgrade says, with its gain filled in: 0.02 reads as 2, 10 as 10. */
export const perkSays = (perk: Perk): string => perk.says.replace('{n}', String(perk.gain < 1 ? Math.round(perk.gain * 1000) / 10 : perk.gain).replace('.', ','));

/** A purse from saved text. Anything missing, broken or out of range counts as nothing. */
export function readPurse(perks: Perks, saved: string | null): Purse {
  const whole = (v: unknown, most: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0);
  let raw: { fish?: unknown; owned?: Record<string, unknown> } | null = null;
  try { raw = JSON.parse(saved ?? 'null'); } catch { /* broken text: an empty purse */ }
  const owned: Owned = {};
  for (const id of Object.keys(perks) as PerkId[]) { const n = whole(raw?.owned?.[id], perks[id].max); if (n) owned[id] = n; }
  return { fish: whole(raw?.fish, 999999), owned };
}
