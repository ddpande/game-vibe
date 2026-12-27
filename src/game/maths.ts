// Small maths the rules and the view share.

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Seeded random numbers (mulberry32), 0 to 1: the same seed gives the same night. */
export function makeRng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
