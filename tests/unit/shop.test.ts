// Vitest: the fish shop's rules, run in Node with no browser.
import { describe, expect, it } from 'vitest';
import perks from '../../data/shop.json';
import type { PerkId, Purse } from '../../src/game/types';
import { buy, nightPay, perkGain, perkSays, priceOf, readPurse } from '../../src/game/shop';

const ids = Object.keys(perks) as PerkId[];

describe('buy', () => {
  it('takes the price and adds a level, and leaves the old purse alone', () => {
    const before: Purse = { fish: perks.tummy.price + 1, owned: {} };
    expect(buy(perks, before, 'tummy')).toEqual({ fish: 1, owned: { tummy: 1 } });
    expect(before).toEqual({ fish: perks.tummy.price + 1, owned: {} });
  });
  it('refuses when one fish short', () => expect(buy(perks, { fish: perks.tummy.price - 1, owned: {} }, 'tummy')).toBeNull());
  it('asks more for each level, and stops at the last', () => {
    for (const id of ids) {
      for (let level = 1; level < perks[id].max; level++) expect(priceOf(perks[id], level)!).toBeGreaterThan(priceOf(perks[id], level - 1)!);
      expect(buy(perks, { fish: 9999, owned: { [id]: perks[id].max } }, id)).toBeNull();
    }
  });
});

describe('perkGain', () => {
  it('is nothing until bought, then adds up', () => {
    expect(perkGain(perks, {}, 'tummy')).toBe(0);
    expect(perkGain(perks, { tummy: 3 }, 'tummy')).toBe(perks.tummy.gain * 3);
  });
});

describe('nightPay', () => {
  it('pays for full minutes only, and extra for the dawn', () => {
    expect(nightPay(2, 5, 59, false)).toBe(0);
    expect(nightPay(2, 5, 150, false)).toBe(4);
    expect(nightPay(2, 5, 300, true)).toBe(15);
  });
});

describe('perkSays', () => {
  it('fills in every gain', () => {
    expect(perkSays(perks.nose)).toContain('0,5%');
    for (const id of ids) expect(perkSays(perks[id])).not.toContain('{');
  });
});

describe('readPurse', () => {
  it('reads back what was saved', () => {
    const purse: Purse = { fish: 12, owned: { tummy: 2, spare: 1 } };
    expect(readPurse(perks, JSON.stringify(purse))).toEqual(purse);
  });
  it('starts empty from nothing or broken text', () => {
    for (const text of [null, '', '{oops', 'null', '[]', '7']) expect(readPurse(perks, text)).toEqual({ fish: 0, owned: {} });
  });
  it('drops wrong values and caps levels', () => {
    expect(readPurse(perks, '{"fish":-4,"owned":{"tummy":99,"skull":"3","ghost":2}}')).toEqual({ fish: 0, owned: { tummy: perks.tummy.max } });
  });
});
