// The numbers of the game as small functions: speed, ramming, levels, the crowd and the cards.
import { mix } from './maths';
import type { Build, Upgrade, UpgradeId } from './types';

/** Top speed in m/s with a number of Long Legs levels. extra: the share permanent upgrades add. */
export const topSpeed = (base: number, legs: number, extra = 0): number => base * (1 + 0.08 * legs) * (1 + extra);

/** Treats needed to leave a level. */
export const treatsForLevel = (first: number, step: number, level: number): number => first + step * (level - 1);

/** Damage of a ram: it grows with the square of speed. weak: the King, hit too slowly. */
export function ramDamage(base: number, speed: number, shoulder: number, sliding: boolean, weak: boolean): number {
  const power = speed / 12, n = base * power * power * (1 + 0.25 * shoulder) * (sliding ? 1.2 : 1);
  return weak ? n * 0.1 : n;
}

/** How many enemies the night wants about. part: 0 at dusk to 1 at dawn; the King thins the crowd. */
export const crowdSize = (start: number, end: number, curve: number, part: number, king: boolean): number =>
  mix(start, end, Math.pow(part, curve)) * (king ? 0.55 : 1);

/** Deals up to three cards. The evolution, once earned, is always among them. */
export function dealCards(cards: Record<UpgradeId, Upgrade>, build: Build, level: number, rng: () => number): UpgradeId[] {
  const lv = (id: UpgradeId): number => build[id] || 0;
  const hand: UpgradeId[] = lv('yarn') >= cards.yarn.max && lv('legs') && !lv('wrecker') ? ['wrecker'] : [];
  const open = (Object.keys(cards) as UpgradeId[]).filter(id => !cards[id].evolved && lv(id) < cards[id].max);
  if (level === 2) hand.push(...open.splice(0, 1)); // the first pick always has a weapon in it
  while (hand.length < 3 && open.length) { const [id] = open.splice(Math.floor(rng() * open.length), 1); if (!hand.includes(id)) hand.push(id); }
  return hand;
}
