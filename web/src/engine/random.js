'use strict';

let seedCounter = 0;
function freshSeed() {
  const bytes = new Uint32Array(4);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return 'random-' + Array.from(bytes, n => n.toString(16).padStart(8, '0')).join('');
  }
  return 'random-' + Date.now().toString(36) + '-' + (++seedCounter) + '-' + Math.random().toString(36).slice(2);
}

function seedValue(seed) {
  let hash = 2166136261;
  for (const c of String(seed)) { hash ^= c.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0 || 1;
}
// 序列状态完全可序列化；测试也可直接向 shuffle/rollDice 注入随机函数。
function randomFromState(holder) {
  let x = holder.rng >>> 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  holder.rng = x >>> 0;
  return holder.rng / 4294967296;
}
function shuffle(items, random) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    if (j < 0 || j > i) throw new Error('随机源必须返回 [0, 1)');
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}
function rollDice(random) { return [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)]; }
module.exports = { freshSeed, seedValue, randomFromState, shuffle, rollDice };
