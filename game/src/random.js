// Turkey Run — a small seeded random number generator.
//
// The game takes its seed from the page's ?seed= query, so the same seed
// always grows the same farm: the same fences, the same corn, the same run.
// That is what makes the screenshots reproducible — a frame the maker took
// is a frame any run with that seed really plays.

/** Mulberry32: a tiny, fast generator with a good spread for a game. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A die that rolls from a generator: helpers the world uses to spawn. */
export function makeDie(seed) {
  const next = makeRandom(seed);
  return {
    /** A float from 0 (inclusive) to 1 (exclusive). */
    float: () => next(),
    /** A float between min and max. */
    range: (min, max) => min + next() * (max - min),
    /** An integer from min to max, both inclusive. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** True with the given probability. */
    chance: (p) => next() < p,
    /** One item from a list, each equally likely. */
    pick: (list) => list[Math.floor(next() * list.length)],
    /** A shuffled copy of a list, for dealing obstacles without repeats. */
    shuffle: (list) => {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}
