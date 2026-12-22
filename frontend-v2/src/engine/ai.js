'use strict';
const { tile, TILES, countsOf, WIND_SEQUENCES } = require('./tiles');
const { evaluateHand, SUIT_SETS } = require('./hu');
const { flyReward } = require('../../../web/src/engine/scoring.js');
const {seedValue,randomFromState}=require('../../../web/src/engine/random.js');
const {SPEEDS}=require('../../../web/src/engine/pacing.js');

const {RULES}=require('./config');
const suitCache = new Map();
const routeCache = new Map();
function boundedSet(cache, key, value, limit) { if (cache.size >= limit) cache.clear(); cache.set(key, value); return value; }

// 普通形向听的局部拆分：完整面子、两张搭子、将。每个花色独立缓存。
function suitStates(counts, suited,dragonSequence,windSequence=false) {
  const key = (suited ? 's' : dragonSequence ? 'd' : 'h') + ':' + windSequence + ':' + counts.join('');
  if (suitCache.has(key)) return suitCache.get(key);
  const first = counts.findIndex(n => n > 0);
  if (first < 0) return [[0, 0, 0]];
  const best = new Map();
  function branch(indices, dm, dt, dp) {
    const rest = counts.slice();
    for (const i of indices) { if (!rest[i]) return; rest[i]--; }
    suitStates(rest, suited,dragonSequence,windSequence).forEach(([m, t, p]) => {
      m += dm; t += dt; p += dp;
      if (m > 4 || t > 4 || p > 1) return;
      const k = m + ':' + p;
      if (!best.has(k) || best.get(k)[1] < t) best.set(k, [m, t, p]);
    });
  }
  branch([first], 0, 0, 0);
  if (counts[first] >= 3) branch([first, first, first], 1, 0, 0);
  if (counts[first] >= 2) { branch([first, first], 0, 1, 0); branch([first, first], 0, 0, 1); }
  if (suited) {
    if (first <= 6 && counts[first + 1] && counts[first + 2]) branch([first, first + 1, first + 2], 1, 0, 0);
    for (const delta of [1, 2]) if (first + delta <= 8 && counts[first + delta]) branch([first, first + delta], 0, 1, 0);
  }
  if(!suited&&windSequence&&first<4){
    for(const group of WIND_SEQUENCES){const indices=group.map(type=>type-27);if(indices.includes(first))branch(indices,1,0,0);}
    for(let other=first+1;other<4;other++)branch([first,other],0,1,0);
  }
  if(!suited&&dragonSequence&&first>=4){branch([4,5,6],1,0,0);for(let other=first+1;other<=6;other++)branch([first,other],0,1,0);}
  return boundedSet(suitCache, key, Array.from(best.values()), 18000);
}
function standardShanten(counts, open,dragonSequence=true,windSequence=true) {
  let combined = [[0, 0, 0]];
  for (let part = 0; part < 4; part++) {
    const local = suitStates(counts.slice(part * 9, part === 3 ? 34 : part * 9 + 9), part < 3,part===3&&dragonSequence,part===3&&windSequence);
    const next = new Map();
    combined.forEach(a => local.forEach(b => {
      const m = a[0] + b[0]; const t = Math.min(4, a[1] + b[1]); const p = a[2] + b[2];
      if (m + open > 4 || p > 1) return;
      const key = m + ':' + p;
      if (!next.has(key) || next.get(key)[1] < t) next.set(key, [m, t, p]);
    }));
    combined = Array.from(next.values());
  }
  return Math.min(...combined.map(([m, t, p]) => 8 - (m + open) * 2 - Math.min(t, 4 - m - open) - p));
}
function tripletsShanten(counts, open, wild) {
  const need = 4 - open;
  let dp = Array.from({ length: need + 1 }, () => [-Infinity, -Infinity]); dp[0][0] = 0;
  for (let type = 0; type < 34; type++) {
    const next = Array.from({ length: need + 1 }, () => [-Infinity, -Infinity]);
    for (let m = 0; m <= need; m++) for (let p = 0; p <= 1; p++) if (Number.isFinite(dp[m][p])) {
      for (let addM = 0; m + addM <= need; addM++) for (let addP = 0; p + addP <= 1; addP++) {
        next[m + addM][p + addP] = Math.max(next[m + addM][p + addP], dp[m][p] + Math.min(counts[type], addM * 3 + addP * 2));
      }
    }
    dp = next;
  }
  const target = need * 3 + 2;
  return target - Math.min(target, dp[need][1] + wild) - 1;
}
function scatteredShanten(counts, wild) {
  const best = [];
  for (let suit = 0; suit < 3; suit++) {
    const sizes = [-Infinity, -Infinity, -Infinity, -Infinity];
    SUIT_SETS.forEach(set => { sizes[set.size] = Math.max(sizes[set.size], set.ranks.reduce((n, r) => n + (counts[suit * 9 + r] > 0 ? 1 : 0), 0)); });
    best.push(sizes);
  }
  const honors = counts.slice(27).filter(n => n > 0).length;
  let retained = 0;
  for (let h = 5; h <= 7; h++) for (let a = 0; a <= 3; a++) for (let b = 0; b <= 3; b++) {
    const c = 14 - h - a - b;
    if (c < 0 || c > 3) continue;
    retained = Math.max(retained, Math.min(h, honors) + best[0][a] + best[1][b] + best[2][c]);
  }
  return 13 - Math.min(14, retained + wild);
}
function routeShanten(counts, melds, bao,dragonSequence=true,windSequence=true,sevenPairs=true) {
  const key = counts.join('') + '/' + bao + '/' + dragonSequence + '/' + windSequence + '/' + sevenPairs + '/' + melds.map(m => m.kind).sort().join(',');
  if (routeCache.has(key)) return routeCache.get(key);
  const noBao = counts.slice();
  const wild = bao === null ? 0 : counts[bao];
  if (bao !== null) noBao[bao] = 0;
  // 宝的普通形距离采用可缓存的向听估值；临近成牌时用完整胡牌算法校正实际进张。
  const normal = Math.min(standardShanten(counts, melds.length,dragonSequence,windSequence), standardShanten(noBao, melds.length,dragonSequence,windSequence) - wild);
  const triplets = melds.some(m => m.kind === 'CHOW') ? Infinity : Math.min(tripletsShanten(counts, melds.length, 0), tripletsShanten(noBao, melds.length, wild));
  const scattered = melds.length ? Infinity : Math.min(scatteredShanten(counts, 0), scatteredShanten(noBao, wild));
  const odd=noBao.reduce((n,c)=>n+c%2,0), matched=Math.min(odd,wild);
  const pairCount=noBao.reduce((n,c)=>n+Math.floor(c/2),0)+matched+Math.floor((wild-matched)/2);
  const pairs=sevenPairs&&!melds.length?6-pairCount:Infinity;
  return boundedSet(routeCache, key, { normal, triplets, scattered, ...(sevenPairs?{sevenPairs:pairs}:{}), best: Math.max(-1, Math.min(normal, triplets, scattered,pairs)) }, 9000);
}
function visibleCounts(view) {
  const visible = countsOf(view.hand.map(t => t.id));
  view.players.forEach(p => p.melds.forEach(m => m.tiles.forEach(id => visible[tile(id).type]++)));
  view.discards.filter(d => d.active).forEach(d => visible[tile(d.id).type]++);
  if (view.indicator) visible[tile(view.indicator).type]++;
  return visible;
}
function hypotheticalWin(ids, melds, bao, type,rules=RULES) {
  const used = new Set(ids.concat(melds.flatMap(m => m.tiles)));
  const extra = TILES.find(t => t.type === type && !used.has(t.id));
  return extra && evaluateHand({ hand: ids.concat(extra.id), melds, baoType: bao,rules }).length > 0;
}
function quality(ids, melds, view, known) {
  const counts = countsOf(ids);
  const routes = routeShanten(counts, melds, view.baoType,(view.rules||RULES).dragonSequence===true,(view.rules||RULES).windSequence===true,(view.rules||RULES).sevenPairs===true);
  let shanten = Math.max(0, routes.best);
  let effective = 0;
  for (let type = 0; type < 34; type++) {
    const available = Math.max(0, 4 - known[type]);
    if (!available) continue;
    if (shanten === 0) { if (hypotheticalWin(ids, melds, view.baoType, type,view.rules||RULES)) effective += available; }
    else {
      counts[type]++;
      if (routeShanten(counts, melds, view.baoType,(view.rules||RULES).dragonSequence===true,(view.rules||RULES).windSequence===true,(view.rules||RULES).sevenPairs===true).best < shanten) effective += available;
      counts[type]--;
    }
  }
  if (shanten === 0 && effective === 0) shanten = 1;
  return { shanten, effective, routes, value: -shanten * 100 + effective * 0.7 };
}
function rankDiscards(ids, melds, view, known) {
  const unique = new Set();
  const rankings = [];
  ids.forEach(id => {
    const type = tile(id).type;
    if (unique.has(type)) return; unique.add(type);
    const rest = ids.filter(x => x !== id);
    const q = quality(rest, melds, view, known);
    let value = q.value;
    if (type === view.baoType) {
      const count = view.players[view.seat].flyCount;
      const rewardGain = count < 4 ? flyReward(count + 1) - flyReward(count) : 0;
      const chance = q.shanten === 0 ? 0.3 : q.shanten === 1 ? 0.1 : 0.015;
      value += rewardGain * chance * 0.15;
    }
    // 相同进度时略偏向已经出现的安全牌；不读取对手暗手。
    const pressure = view.players.filter(p => p.seat !== view.seat && p.melds.length >= 3).length;
    value += pressure * Math.max(0, known[type] - countsOf(ids)[type]) * 0.2;
    rankings.push({ tileId: id, type, shanten: q.shanten, effective: q.effective, routes: q.routes, value });
  });
  return rankings.sort((a, b) => b.value - a.value || a.type - b.type);
}
function variety(view,tag) {
  // 只使用该玩家可见的状态，不能读取暗手、牌墙或消耗引擎随机序列。
  const holder={rng:seedValue([view.roundId,view.revision,view.seat,tag,view.hand.map(t=>t.id).slice().sort().join(',')].join('/'))};
  return randomFromState(holder);
}
function casualDiscard(rankings,view) {
  const best=rankings[0];
  const allowance=best.shanten>=2?1:0;
  const pool=rankings.filter(r=>r.shanten<=best.shanten+allowance&&(r.type!==view.baoType||r===best)).slice(0,4);
  const roll=variety(view,'discard');
  const index=roll<.5?0:roll<.77?1:roll<.94?2:3;
  return pool[Math.min(index,pool.length-1)]||best;
}
function chooseAction(view,options={}) {
  if (view.paused || !view.legal.length) return null;
  const hu = view.legal.find(a => a.type === 'HU' || a.choice === 'HU');
  if (hu) return hu;
  const reveal = view.legal.find(a => a.type === 'REVEAL_FOUR');
  if (reveal) return reveal;
  const ids = view.hand.map(t => t.id);
  const melds = view.players[view.seat].melds;
  const known = visibleCounts(view);
  const casual=options.difficulty==='casual';
  const discards = view.legal.filter(a => a.type === 'DISCARD');
  if (discards.length) {
    const rankings=rankDiscards(ids,melds,view,known);
    const best=rankings[0];
    for (const kong of view.legal.filter(a => a.type === 'KONG')) {
      const after = ids.filter(id => !kong.tileIds.includes(id));
      const afterMelds = kong.kind === 'ADDED_KONG' ? melds : melds.concat({ kind: 'CONCEALED_KONG', tiles: kong.tileIds });
      const q = quality(after, afterMelds, view, known);
      if (view.wallRemaining > 0 && q.value + 2 >= best.value && (tile(kong.tileIds[0]).type !== view.baoType || q.shanten < best.shanten)) return kong;
    }
    const selected=casual?casualDiscard(rankings,view):best;
    return discards.find(a => a.tileId === selected.tileId);
  }
  const pass = view.legal.find(a => a.choice === 'PASS');
  if (pass) {
    const baseline = quality(ids, melds, view, known);
    let bestValue = baseline.value + (casual?7:1.5);
    let choice = pass;
    const seen = new Set();
    for (const option of view.legal.filter(a => ['CHOW', 'PONG', 'KONG'].includes(a.choice))) {
      const key = option.choice + option.tileIds.map(id => tile(id).type).sort().join(',');
      if (seen.has(key)) continue; seen.add(key);
      const rest = ids.filter(id => !option.tileIds.includes(id));
      const afterMelds = melds.concat({ kind: option.choice === 'KONG' ? 'EXPOSED_KONG' : option.choice, tiles: option.tileIds.concat(option.targetId) });
      let value;
      if (option.choice === 'KONG') value = view.wallRemaining ? quality(rest, afterMelds, view, known).value + 3 : -Infinity;
      else value = rankDiscards(rest, afterMelds, view, known)[0].value;
      if (value > bestValue) { bestValue = value; choice = option; }
    }
    return choice;
  }
  return null;
}

module.exports = { SPEEDS, standardShanten, scatteredShanten, routeShanten, visibleCounts, rankDiscards, chooseAction };
