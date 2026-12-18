/**
 * Small seeded pseudo random number generator (mulberry32, seeded through a
 * SplitMix32 style mixer so nearby seeds give unrelated sequences).
 *
 * The same seed always gives the same sequence, so the same seed always gives
 * the same mission within this app. It does not reproduce the Android app's
 * java.util.Random sequences.
 */
export interface Rng {
  /** integer in [0, bound) */
  nextInt(bound: number): number;
  /** float in [0, 1) */
  nextDouble(): number;
  nextBoolean(): boolean;
}

/** Inclusive integer range, like Kotlin's IntRange. */
export type IntRange = readonly [first: number, last: number];

export function inRange(value: number, [first, last]: IntRange): boolean {
  return value >= first && value <= last;
}

/** Random integer in an inclusive range. */
export function randomIn(rng: Rng, [first, last]: IntRange): number {
  return first + rng.nextInt(last - first + 1);
}

/** Shuffled copy (Fisher-Yates). */
export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function mix32(seed: number): number {
  let z = (seed + 0x9e3779b9) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

export function createRng(seed: number): Rng {
  let state = mix32(seed);
  const nextUint32 = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  const nextDouble = () => nextUint32() / 4294967296;
  return {
    nextDouble,
    nextInt(bound: number) {
      if (!Number.isInteger(bound) || bound <= 0) throw new RangeError(`bound must be positive: ${bound}`);
      return Math.floor(nextDouble() * bound);
    },
    nextBoolean: () => (nextUint32() & 1) === 1,
  };
}

/** A fresh, non-zero 32-bit seed. Falls back to Math.random when crypto is unavailable. */
export function randomSeed(): number {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    do {
      globalThis.crypto.getRandomValues(buf);
    } while (buf[0] === 0);
    return buf[0];
  }
  let seed = 0;
  while (seed === 0) {
    seed = Math.floor(Math.random() * 0xffffffff);
  }
  return seed;
}
