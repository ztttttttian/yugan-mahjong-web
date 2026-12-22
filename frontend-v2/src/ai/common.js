import { weightedType } from './random.js';
export const clamp = value => Math.max(0, Math.min(1, value));
export const actionKey = action => JSON.stringify([action.type, action.choice, action.kind, action.tileId, action.tileIds, action.meldId, action.targetId]);
export function candidates(view, api) {
  const seen = new Set();
  return view.legal.filter(action => {
    const key = [action.type, action.choice, action.kind, action.meldId,
      action.tileId ? api.tile(action.tileId).type : '',
      (action.tileIds || []).map(id => api.tile(id).type).sort().join(',')].join('/');
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
export function context(api, view) {
  const hand = api.countsOf(view.hand.map(card => card.id));
  const melds = view.players[view.seat].melds.map(meld => ({ id: meld.id, kind: meld.kind,
    types: meld.tiles.map(id => api.tile(id).type) }));
  const unseen = api.visibleCounts(view).map(n => Math.max(0, 4 - n));
  return { hand, melds, unseen, bao: view.baoType, rules:view.rules||api.RULES, wall: view.wallRemaining,
    stage: 'discard', drawCost: 4, drawn: 0 };
}
export function copy(state) {
  return { ...state, hand: state.hand.slice(), unseen: state.unseen.slice(),
    melds: state.melds.map(m => ({ ...m, types: m.types.slice() })) };
}
export function afterAction(api, view, state, action) {
  const next = copy(state), kind = action.choice || action.type;
  if (kind === 'DISCARD') { next.hand[api.tile(action.tileId).type]--; next.stage = 'draw'; }
  else if (kind === 'PASS') {
    next.stage = 'draw'; next.drawCost = (view.seat - view.response.fromSeat + 4) % 4;
  } else if (['CHOW','PONG','KONG'].includes(kind)) {
    for (const id of action.tileIds) next.hand[api.tile(id).type]--;
    if (kind === 'KONG' && action.kind === 'ADDED_KONG') {
      const meld = next.melds.find(m => m.id === action.meldId);
      meld.kind = 'ADDED_KONG'; meld.types.push(api.tile(action.tileIds[0]).type);
    } else {
      next.melds.push({ kind: kind === 'KONG' ? action.kind || 'EXPOSED_KONG' : kind,
        types: [...action.tileIds, ...(action.targetId ? [action.targetId] : [])].map(id => api.tile(id).type) });
    }
    next.stage = kind === 'KONG' ? 'supplement' : 'discard';
    next.drawCost = kind === 'KONG' ? 1 : 4;
  } else throw Error('搜索不支持的行动：' + kind);
  if (next.hand.some(n => n < 0)) throw Error('虚拟行动移除了不存在的牌');
  return next;
}
// Canonical simulation IDs only; no access to the actual hidden wall or opponents.
export function materialize(state) {
  const used = Array(34).fill(0);
  const take = type => {
    if (used[type] >= 4) throw Error('模拟产生第五张同牌');
    return 't' + String(type).padStart(2, '0') + '-' + used[type]++;
  };
  const melds = state.melds.map(m => ({ kind: m.kind, tiles: m.types.map(take) }));
  const hand = state.hand.flatMap((n, type) => Array.from({ length: n }, () => take(type)));
  return { hand, melds, baoType: state.bao, rules:state.rules };
}
export function canWin(api, state) {
  if (state.hand.reduce((a,b) => a+b, 0) !== 14 - 3 * state.melds.length) return false;
  return api.evaluateHand(materialize(state)).length > 0;
}
export function draw(state, rng) {
  const next = copy(state);
  if (next.wall < next.drawCost) return null;
  const type = weightedType(next.unseen, rng);
  if (type === null) return null;
  next.unseen[type]--; next.hand[type]++; next.wall -= next.drawCost;
  next.drawn++; next.stage = 'discard'; next.drawCost = 4;
  return { state: next, type };
}
export function discards(state) {
  return state.hand.flatMap((n, type) => n ? [type] : []);
}
export function discard(state, type) {
  const next = copy(state);
  if (!next.hand[type]) throw Error('模拟弃牌不存在');
  next.hand[type]--; next.stage = 'draw'; next.drawCost = 4;
  return next;
}
export function heuristicValue(api, state) {
  const route = api.routeShanten(state.hand, state.melds, state.bao,(state.rules||api.RULES).dragonSequence===true,(state.rules||api.RULES).windSequence===true,(state.rules||api.RULES).sevenPairs===true).best;
  return clamp((7 - Math.max(0, route)) / 8);
}
export function rolloutDiscard(state, rng) {
  let best, lowest = Infinity;
  for (const type of discards(state)) {
    const n = state.hand[type];
    let support = (n - 1) * 2.8;
    if (type < 27) {
      for (const delta of [-2,-1,1,2]) {
        const other = type + delta;
        if (other >= 0 && other < 27 && Math.floor(type/9) === Math.floor(other/9))
          support += state.hand[other] * (Math.abs(delta) === 1 ? 1 : .55);
      }
    }
    if (type === state.bao) support += 8;
    support += rng() * 1.8;
    if (support < lowest) { lowest = support; best = type; }
  }
  return best;
}
export function casualChoice(rows, rng, tolerance = .025) {
  const sorted = rows.slice().sort((a,b) => b.value - a.value);
  const nearby = sorted.filter(row => row.value >= sorted[0].value - tolerance).slice(0, 3);
  const roll = rng();
  return nearby[Math.min(nearby.length - 1, roll < .72 ? 0 : roll < .93 ? 1 : 2)];
}
