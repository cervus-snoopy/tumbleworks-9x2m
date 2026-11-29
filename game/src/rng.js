// A tiny seeded random generator (mulberry32), so staged screenshot scenes
// and the quake's jitter play out identically on every run. The game itself
// uses Math.random for nothing that matters; only staged scenes take a seed.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a value in [min, max) from a seeded generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one item from an array with a seeded generator.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
