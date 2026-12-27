// The shapes of a night: the cat, the enemies and everything loose.

export type UpgradeId = 'hairball' | 'yarn' | 'meow' | 'shoulder' | 'legs' | 'paws' | 'catnip' | 'whiskers' | 'fur' | 'wrecker';
/** One upgrade card in data/upgrades.json. */
export interface Upgrade { name: string; max: number; says: string[]; weapon?: boolean; evolved?: boolean; recipe?: string }
/** The level of each upgrade taken this night. */
export type Build = Partial<Record<UpgradeId, number>>;
export type PerkId = 'tummy' | 'thighs' | 'skull' | 'collar' | 'nose' | 'spare';
/** One permanent upgrade in data/shop.json. */
export interface Perk { name: string; says: string; gain: number; max: number; price: number; price_step: number }
/** The levels of the permanent upgrades a player owns. */
export type Owned = Partial<Record<PerkId, number>>;
/** What is kept between nights. */
export interface Purse { fish: number; owned: Owned }
export type Kind = 'pigeon' | 'raccoon' | 'binner' | 'tomcat' | 'king';
export type SceneName = 'figures' | 'title' | 'play' | 'levelup' | 'pause' | 'over' | 'results' | 'shop';

/** Something standing on the roofs that you can hit, vault or run on. */
export interface Block { kind: string; x: number; z: number; w: number; d: number; y: number; top: number }
export interface Roof { i: number; j: number; x: number; z: number; h: number; blocks: Block[]; tint: number }

export interface Cat {
  x: number; y: number; z: number; px: number; py: number; pz: number; yaw: number;
  /** Speed along the ground, m/s. */ s: number; vy: number; ground: boolean; coyote: number; buffer: number;
  slide: number; slideRest: number; hp: number; max: number; safe: number; run: number; lean: number; still: number;
}
export interface Foe {
  kind: Kind; x: number; y: number; z: number; px: number; py: number; pz: number; yaw: number; hp: number; max: number;
  /** What it is doing now: come, aim, swoop, wind, charge... */ mode: string; t: number; wait: number; side: number;
  hit: number; ram: number; orb: number; vx: number; vz: number; kx: number; kz: number; warn: number; step: number;
  step0?: number; last?: number; gone?: boolean; aim?: number; move?: number; n?: number;
}
export interface Shot { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
export interface Bag extends Shot { tx: number; tz: number; ty: number; spin: number; dmg: number }
export interface Treat { x: number; y: number; z: number; floor: number; xp: number; heal: boolean; vy: number; pull: number; spin: number; got?: boolean }
export interface Flung extends Shot { kind: Kind; yaw: number; spin: number; a: number }
export interface Puff extends Shot { c: string }
export interface Ring { x: number; y: number; z: number; r: number; max: number; speed: number; foe: boolean; hit?: boolean; done?: Foe[] }
export interface Word { s: string; x: number; y: number; z: number; c: string; t: number }

/** One night. */
export interface State {
  t: number; score: number; gained: string; best: number; level: number; xp: number; build: Build; cards: UpgradeId[]; owed: number; card: number;
  cat: Cat; cam: { yaw: number; idle: number; shake: number; y?: number };
  foes: Foe[]; shots: Shot[]; bags: Bag[]; treats: Treat[]; flung: Flung[]; puffs: Puff[]; rings: Ring[]; words: Word[];
  spawn: number; opened: boolean; flock: boolean; king: Foe | null; kingDown: boolean; hair: number; meow: number; orbit: number;
  stop: number; chain: number; chainT: number; beat: number; beatN: number;
  /** Where the streak behind the cat has been: x, y, z, yaw. */ trail: [number, number, number, number][];
  /** Fish earned this night. */ fish: number; /** Permanent upgrades in force. */ owned: Owned; /** A spare life is left. */ spare: boolean;
  why?: string; kmh?: number; won?: boolean; shout?: string; shoutT?: number;
}
/** The sounds a night asks for. */
export interface Sounds {
  jump(): void; land(): void; slide(): void; ram(power: number): void; thud(): void; hurt(): void; treat(chain: number): void; level(): void;
  spit(): void; meow(): void; screech(): void; hiss(): void; king(): void; bass(freq: number): void; tick(): void;
}
