// Merpati Sky Run — a tiny seeded random number generator.
// Every random choice in the game comes from here, so a seed always builds
// the same valley, the same rings and the same clouds.

/** mulberry32: a small fast seeded PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max]. */
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of an array. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A stable 0..1 hash of two integers, for patchy terrain colour. */
export function hash2(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth interpolation helper for layered sine ridges. */
export function smooth(t) {
  return t * t * (3 - 2 * t);
}
