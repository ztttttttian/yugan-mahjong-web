'use strict';
const { tile, countsOf, isSequence, WIND_SEQUENCES } = require('./tiles');
const { RULES } = require('./config');

const patternCache = new Map();
const CACHE_LIMIT = 2400;
function cachePut(key, value) {
  if (patternCache.size >= CACHE_LIMIT) patternCache.clear();
  patternCache.set(key, value);
  return value;
}

// 返回实际目标牌组。万能牌按需使用，不能把顺子限定为以最小实体牌开头。
function splitGroups(counts, wild, need, tripletsOnly, bao, dragonSequence, memo, windSequence=false) {
  if (need === 0) return wild === 0 && counts.every(n => n === 0) ? [] : null;
  const key = counts.join('') + ':' + wild + ':' + need;
  if (memo.has(key)) return memo.get(key);
  const first = counts.findIndex(n => n > 0);
  if (first < 0) {
    const result = wild === need * 3 ? Array.from({ length: need }, () => ({ kind: 'triplet', types: [bao, bao, bao] })) : null;
    memo.set(key, result); return result;
  }
  const options = [{ kind: 'triplet', types: [first, first, first] }];
  if (!tripletsOnly && first < 27) {
    const base = Math.floor(first / 9) * 9;
    for (let start = Math.max(base, first - 2); start <= first && start <= base + 6; start++) options.push({ kind: 'sequence', types: [start, start + 1, start + 2] });
  }
  if(!tripletsOnly&&dragonSequence&&first>=31)options.push({kind:'sequence',types:[31,32,33]});
  if(!tripletsOnly&&windSequence&&first>=27&&first<=30)
    for(const types of WIND_SEQUENCES)if(types.includes(first))options.push({kind:'sequence',types});
  for (const option of options) {
    const rest = counts.slice();
    let used = 0;
    option.types.forEach(t => { if (rest[t] > 0) rest[t]--; else used++; });
    if (used > wild) continue;
    const tail = splitGroups(rest, wild - used, need - 1, tripletsOnly, bao, dragonSequence, memo, windSequence);
    if (tail) { const result = [option].concat(tail); memo.set(key, result); return result; }
  }
  memo.set(key, null); return null;
}

function standardPattern(original, bao, melds, mode, useWild, dragonSequence, windSequence=false) {
  const key = ['standard', mode, useWild, bao, dragonSequence, windSequence, original.join(','), melds.map(m => m.kind + ':' + m.tiles.map(id => tile(id).type).join('.')).join('|')].join('/');
  if (patternCache.has(key)) return patternCache.get(key);
  if (mode === 'triplets' && melds.some(m => m.kind === 'CHOW')) return cachePut(key, null);
  const counts = original.slice();
  const wild = useWild && bao !== null ? counts[bao] : 0;
  if (useWild && bao !== null) counts[bao] = 0;
  const need = 4 - melds.length;
  const pairTypes = Array.from({ length: 34 }, (_, i) => i);
  // 本牌对子优先，避免在大量全万能分支上浪费搜索。
  pairTypes.sort((a, b) => counts[b] - counts[a] || a - b);
  for (const t of pairTypes) {
    const take = Math.min(2, counts[t]);
    if (2 - take > wild) continue;
    const rest = counts.slice(); rest[t] -= take;
    const groups = splitGroups(rest, wild - (2 - take), need, mode === 'triplets', bao, dragonSequence, new Map(), windSequence);
    if (groups) return cachePut(key, { groups, pair: { kind: 'pair', types: [t, t] } });
  }
  return cachePut(key, null);
}

const SUIT_SETS = [];
for (let mask = 0; mask < 512; mask++) {
  const ranks = [];
  for (let i = 0; i < 9; i++) if (mask & (1 << i)) ranks.push(i);
  if (ranks.every((rank, i) => i === 0 || rank - ranks[i - 1] >= 3)) SUIT_SETS.push({ mask, ranks, size: ranks.length });
}

function scatteredNatural(counts, seven) {
  if (counts.some(n => n > 1) || counts.reduce((a, b) => a + b, 0) !== 14) return false;
  const honors = counts.slice(27).reduce((a, b) => a + b, 0);
  if (honors < (seven ? 7 : 5)) return false;
  for (let suit = 0; suit < 3; suit++) {
    let prev = -3;
    for (let rank = 0; rank < 9; rank++) if (counts[suit * 9 + rank]) { if (rank - prev < 3) return false; prev = rank; }
  }
  return true;
}

function scatteredPattern(original, bao, seven, useWild) {
  const key = ['scattered', seven, useWild, bao, original.join(',')].join('/');
  if (patternCache.has(key)) return patternCache.get(key);
  if (!useWild) return cachePut(key, scatteredNatural(original, seven) ? original.flatMap((n, t) => n ? [t] : []) : null);
  const counts = original.slice(); const wild = counts[bao]; counts[bao] = 0;
  if (!wild || counts.some(n => n > 1)) return cachePut(key, null);
  const options = [];
  for (let suit = 0; suit < 3; suit++) {
    let mask = 0;
    for (let r = 0; r < 9; r++) if (counts[suit * 9 + r]) mask |= 1 << r;
    const compatible = SUIT_SETS.filter(set => (set.mask & mask) === mask);
    if (!compatible.length) return cachePut(key, null);
    options.push(compatible);
  }
  let fixedHonors = 0;
  for (let i = 0; i < 7; i++) if (counts[27 + i]) fixedHonors |= 1 << i;
  for (let h = 0; h < 128; h++) {
    if ((h & fixedHonors) !== fixedHonors) continue;
    const honorTypes = [];
    for (let i = 0; i < 7; i++) if (h & (1 << i)) honorTypes.push(27 + i);
    if (honorTypes.length < (seven ? 7 : 5)) continue;
    for (const a of options[0]) for (const b of options[1]) for (const c of options[2]) {
      if (a.size + b.size + c.size + honorTypes.length !== 14) continue;
      const types = a.ranks.concat(b.ranks.map(t => t + 9), c.ranks.map(t => t + 18), honorTypes);
      return cachePut(key, types);
    }
  }
  return cachePut(key, null);
}

function validateMelds(melds,rules=RULES) {
  return melds.length <= 4 && melds.every(m => {
    if (!m || !Array.isArray(m.tiles)) return false;
    const types = m.tiles.map(id => tile(id).type);
    if (m.kind === 'CHOW') return isSequence(types,rules);
    const count = m.kind === 'PONG' ? 3 : ['EXPOSED_KONG', 'ADDED_KONG', 'CONCEALED_KONG'].includes(m.kind) ? 4 : 0;
    return types.length === count && types.every(t => t === types[0]);
  });
}

function evidence(ids, bao, pattern) {
  const queues = Array.from({ length: 34 }, () => []);
  ids.forEach(id => queues[tile(id).type].push(id));
  const targets = pattern.groups.concat(pattern.pair ? [pattern.pair] : []);
  const substitutions = [];
  // 先分配所有本牌，再给缺口分配宝，避免提前耗掉后面需要本用的宝。
  const groups = targets.map(g => ({ kind: g.kind, cards: g.types.map(asType => ({ asType, id: queues[asType].shift() || null })) }));
  groups.forEach((g, groupIndex) => g.cards.forEach((card, position) => {
    if (!card.id) {
      card.id = queues[bao].shift();
      if (!card.id) throw new Error('胡牌成牌证据不完整');
    }
    card.type = tile(card.id).type;
    card.wild = card.type !== card.asType;
    if (card.wild) substitutions.push({ tileId: card.id, fromType: card.type, toType: card.asType, group: groupIndex, position });
  }));
  return { groups, substitutions, usesWild: substitutions.length > 0 };
}

function sevenPairsPattern(counts, bao) {
  const work=counts.slice(), groups=[];
  let wild=bao===null?0:work[bao];
  if(bao!==null)work[bao]=0;
  for(let type=0;type<34;type++) {
    for(let n=0;n<Math.floor(work[type]/2);n++)groups.push({kind:'pair',types:[type,type]});
    if(work[type]%2){if(!wild)return null;wild--;groups.push({kind:'pair',types:[type,type]});}
  }
  if(wild%2)return null;
  while(wild>0){groups.push({kind:'pair',types:[bao,bao]});wild-=2;}
  return groups.length===7?{groups}:null;
}
function evaluateHand(input) {
  const rules=input.rules||RULES;
  const ids = input.hand;
  const melds = input.melds || [];
  const bao = input.baoType === undefined ? null : input.baoType;
  if (!Array.isArray(ids) || !validateMelds(melds,rules) || ids.length !== 14 - melds.length * 3) return [];
  if (bao !== null && (!Number.isInteger(bao) || bao < 0 || bao > 33)) return [];
  const all = ids.concat(melds.flatMap(m => m.tiles));
  if (new Set(all).size !== all.length || countsOf(all).some(n => n > 4)) return [];
  const counts = countsOf(ids);
  const results = [];
  for (const mode of ['normal', 'triplets']) {
    let pattern = standardPattern(counts, bao, melds, mode, false,rules.dragonSequence===true,rules.windSequence===true);
    if (!pattern && bao !== null && counts[bao]) pattern = standardPattern(counts, bao, melds, mode, true,rules.dragonSequence===true,rules.windSequence===true);
    if (!pattern) continue;
    const proof = evidence(ids, bao, pattern);
    results.push(Object.assign({ type: mode, label: mode === 'normal' ? '普通胡' : '碰碰胡', base: RULES.bases[mode + (proof.usesWild ? 'Wild' : 'Natural')], openMelds: melds }, proof));
  }
  if(rules.sevenPairs===true && melds.length===0) {
    const pattern=sevenPairsPattern(counts,null)||sevenPairsPattern(counts,bao);
    if(pattern){const proof=evidence(ids,bao,pattern);
      results.push({type:'sevenPairs',label:'七小对',base:RULES.bases[proof.usesWild?'tripletsWild':'tripletsNatural'],openMelds:[],...proof});}
  }
  if (melds.length === 0) for (const seven of [false, true]) {
    let target = scatteredPattern(counts, bao, seven, false);
    if (!target && bao !== null && counts[bao]) target = scatteredPattern(counts, bao, seven, true);
    if (!target) continue;
    const proof = evidence(ids, bao, { groups: [{ kind: 'scattered', types: target }] });
    results.push(Object.assign({ type: seven ? 'sevenStars' : 'scattered', label: seven ? '七星十三烂' : '十三烂', base: seven ? RULES.bases.sevenStars : RULES.bases.scattered, openMelds: [] }, proof));
  }
  return results.sort((a, b) => b.base - a.base || Number(a.usesWild) - Number(b.usesWild) || a.substitutions.length - b.substitutions.length);
}

module.exports = { evaluateHand, validateMelds, SUIT_SETS, scatteredNatural };
