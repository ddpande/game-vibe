// Vitest: the rules in src/game/, run in Node with no browser.
import { describe, expect, it } from 'vitest';
import config from '../../data/config.json';
import cards from '../../data/upgrades.json';
import { makeRng } from '../../src/game/maths';
import { crowdSize, dealCards, ramDamage, topSpeed, treatsForLevel } from '../../src/game/rules';

const base = config.ram_damage.value, jog = config.jog_speed.value, top = config.top_speed.value;

describe('makeRng', () => {
  it('repeats the same numbers for the same seed', () => {
    const a = makeRng(7), b = makeRng(7), first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect(first.every(n => n >= 0 && n < 1)).toBe(true);
  });
});

describe('ramDamage', () => {
  it('hits four times as hard at twice the speed', () => {
    expect(ramDamage(base, jog * 2, 0, false, false)).toBeCloseTo(ramDamage(base, jog, 0, false, false) * 4, 6);
  });
  it('fells a fresh pigeon at top speed, but not a raccoon at a jog', () => {
    expect(ramDamage(base, top, 0, false, false)).toBeGreaterThan(config.pigeon_health.value);
    expect(ramDamage(base, jog, 0, false, false)).toBeLessThan(config.raccoon_health.value);
  });
  it('does a tenth to the King when too slow, and more with Sharp Shoulder', () => {
    const full = ramDamage(base, top, 0, false, false);
    expect(ramDamage(base, top, 0, false, true)).toBeCloseTo(full / 10, 6);
    expect(ramDamage(base, top, 2, false, false)).toBeCloseTo(full * 1.5, 6);
  });
});

describe('levels and speed', () => {
  it('asks for more treats each level', () => {
    const need = (level: number): number => treatsForLevel(config.level_first.value, config.level_step.value, level);
    expect(need(1)).toBe(config.level_first.value);
    expect(need(5) - need(4)).toBe(config.level_step.value);
  });
  it('raises top speed 8% a level of Long Legs', () => {
    expect(topSpeed(top, 0)).toBe(top);
    expect(topSpeed(top, 2)).toBeCloseTo(top * 1.16, 6);
  });
});

describe('crowdSize', () => {
  const crowd = (part: number, king = false): number => crowdSize(config.crowd_start.value, config.crowd_end.value, config.crowd_curve.value, part, king);
  it('grows from the first number to the last through the night', () => {
    expect(crowd(0)).toBe(config.crowd_start.value);
    expect(crowd(1)).toBe(config.crowd_end.value);
    expect(crowd(0.6)).toBeGreaterThan(crowd(0.3));
  });
  it('thins while the King is out', () => expect(crowd(1, true)).toBeLessThan(crowd(1)));
});

describe('dealCards', () => {
  it('deals three different cards, with a weapon in the first deal', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const hand = dealCards(cards, {}, 2, makeRng(seed));
      expect(new Set(hand).size).toBe(3);
      expect(hand.some(id => 'weapon' in cards[id])).toBe(true);
      expect(hand).not.toContain('wrecker');
    }
  });
  it('always offers the evolution once it is earned, and only then', () => {
    const earned = { yarn: cards.yarn.max, legs: 1 };
    expect(dealCards(cards, earned, 9, makeRng(3))).toContain('wrecker');
    expect(dealCards(cards, { yarn: cards.yarn.max - 1, legs: 1 }, 9, makeRng(3))).not.toContain('wrecker');
    expect(dealCards(cards, { ...earned, wrecker: 1 }, 9, makeRng(3))).not.toContain('wrecker');
  });
  it('never offers a card that is already full', () => {
    const full = Object.fromEntries(Object.entries(cards).map(([id, c]) => [id, c.max]));
    expect(dealCards(cards, full, 30, makeRng(1))).toEqual([]);
  });
});
