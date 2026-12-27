// Every tuning value, from data/config.json (each with value, min, max and step), and the upgrade
// cards, from data/upgrades.json. The tweak panel is on the dev server only: no build has it.
import data from '../data/config.json';
import cards from '../data/upgrades.json';
import shop from '../data/shop.json';
import type { Perk, PerkId, UpgradeId, Upgrade } from './game/types';

/** The tuning file as it is, seed included. */
export const CONFIG = data;
/** The name of a tuning value. */
export type TuneKey = Exclude<keyof typeof data, 'seed'>;
/** The live value of each tuning key: tune.top_speed is CONFIG.top_speed.value. */
export const tune = new Proxy({} as Record<TuneKey, number>, { get: (_, k) => data[k as TuneKey].value });
/** The upgrade cards. max: levels; weapon: fires on its own. */
export const UPGRADES: Record<UpgradeId, Upgrade> = cards;
/** The permanent upgrades the fish shop sells. */
export const PERKS: Record<PerkId, Perk> = shop;

if (typeof window !== 'undefined' && import.meta.env.DEV) void import('./dev/tune');
