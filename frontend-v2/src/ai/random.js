// Independent, reproducible randomness from public information, never engine RNG.
export function hash(text) {
  let value = 2166136261;
  for (const char of String(text)) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}
export function random(seed) {
  let value = typeof seed === 'number' ? seed >>> 0 : hash(seed);
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let n = Math.imul(value ^ value >>> 15, value | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}
export function publicSeed(view, algorithm) {
  return hash([algorithm, view.roundId, view.revision, view.seat,
    view.hand.map(card => card.id).sort().join(','), view.baoType].join('/'));
}
export function weightedType(counts, rng) {
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (!total) return null;
  let pick = rng() * total;
  for (let type = 0; type < 34; type++) { pick -= counts[type]; if (pick < 0) return type; }
  throw Error('未知牌抽样失败');
}
