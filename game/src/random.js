// A tiny seeded random generator (mulberry32), so a screenshot seed always
// replays the same scrap pattern and a play-test can be repeated exactly.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one entry from a weighted table: [[weight, value], ...]. */
export function pickWeighted(random, table) {
  let total = 0;
  for (const [weight] of table) total += weight;
  let roll = random() * total;
  for (const [weight, value] of table) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return table[table.length - 1][1];
}
