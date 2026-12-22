import { adviceInput, analyzeDiscards } from '../adapters/discard-advice.js';
import { faceOfType, publicCard } from '../adapters/public-events.js';
import { timing } from './batch.js';

export const paths = { normal: '普通胡', triplets: '碰碰胡', scattered: '十三烂类', sevenPairs:'七小对', best: '排序采用的最小估值' };
export const proofNames = { sequence: '顺子', triplet: '刻子', pair: '对子（将牌）', scattered: '散牌结构' };
export const examples = [
  { name: '普通顺子 · 含宝', hand: [0,1,2,3,4,33,9,10,11,18,19,20,27,27], bao: 33 },
  { name: '全刻 · 碰碰胡', hand: [0,0,0,8,8,8,13,13,13,20,20,20,27,27], bao: 33 },
  { name: '散牌 · 七星十三烂', hand: [0,3,6,9,12,15,18,27,28,29,30,31,32,33], bao: 33 },
  { name: '同向听 · 余张不同', hand: [0,1,11,3,4,6,9,10,11,12,17,22,23,30], bao: 11 },
  { name: '已吃 · 一二三万', hand: [0,1,2,3,4,5,6,27,27,30,3], bao: 33, melds: [{ kind: 'CHOW', types: [9,10,11], seat: 0 }] },
  { name: '公开信息 · 三组副露', hand: [0,1,11,3,4,6,9,10,11,12,17,22,23,30], bao: 11, discards: [17,17], melds: [
    { seat: 1, kind: 'PONG', types: [26,26,26] }, { seat: 1, kind: 'PONG', types: [27,27,27] },
    { seat: 1, kind: 'PONG', types: [28,28,28] },
  ] },
  { name: '任意三风 · 无宝普通胡', hand: [0,1,2,3,4,5,9,10,11,27,28,29,18,18], bao: 33 },
  { name: '任意三风 · 宝代东', hand: [0,1,2,3,4,5,9,10,11,33,28,29,18,18], bao: 33 },
  { name:'七小对 · 无宝替代', hand:[0,0,3,3,6,6,9,9,12,12,15,15,27,27], bao:33 },
  { name:'七小对 · 宝补对子', hand:[0,0,3,3,6,6,9,9,12,12,15,15,27,33], bao:33 },
];

export function experimentInput(api, draft, mode) {
  const { hand, bao, melds, discards } = draft;
  if (!Number.isInteger(bao) || !faceOfType(bao)) throw Error('请选择有效宝牌。');
  const facesUsed = new Uint8Array(34);
  const seat = 0;
  function take(type) {
    if (!Number.isInteger(type) || !faceOfType(type)) throw Error('存在无效牌种。');
    if (facesUsed[type] >= 4) throw Error('手牌、副露、弃牌和指示牌合计出现同一牌种超过四张。');
    return api.TILES[type * 4 + facesUsed[type]++].id;
  }
  const indicator = take(Array.from({ length: 34 }, (_, type) => type).find(type => api.nextBao(type) === bao));
  const cards = hand.map(type => ({ id: take(type), type }));
  const players = [0,1,2,3].map(playerSeat => ({ seat: playerSeat, flyCount: 0,
    melds: melds.filter(group => group.seat === playerSeat).map(({ kind, types }) => ({ kind, tiles: types.map(take) })) }));
  if (players.some(player => !api.validateMelds(player.melds))) throw Error('每家最多四组，吃须同花色连续三张、中发白或任意三种不同风牌；碰须三张同牌，杠须四张同牌。');
  if (melds.some(group => !players[group.seat] || group.seat !== 0 && group.kind === 'CONCEALED_KONG')) throw Error('对手暗杠牌面不能用于公开分析。');
  const expected = (mode === 'shape' ? 13 : 14) - players[seat].melds.length * 3;
  if (hand.length !== expected) throw Error('当前模块需要 ' + expected + ' 张手牌，已选 ' + hand.length + ' 张。');
  return { roundId: 'isolated-hand:1', revision: 0, seat, baoType: bao, indicator,
    hand: cards, players, discards: discards.map(type => ({ id: take(type), active: true })),
    legal: mode !== 'discard' ? [] : cards.map(({ id }) => ({ type: 'DISCARD', tileId: id })) };
}

// Query the exported evaluators by hypothetical draw, and reconcile with the actual rank total.
export function improvement(api, ids, melds, view, known) {
  const base = api.routeShanten(api.countsOf(ids), melds, view.baoType);
  const start = Math.max(0, base.best);
  const used = new Set(ids.concat(melds.flatMap(group => group.tiles)));
  const kinds = [];
  for (let type = 0; type < 34; type++) {
    const available = 4 - known[type];
    if (available <= 0) continue;
    const extra = api.TILES.slice(type * 4, type * 4 + 4).find(tile => !used.has(tile.id));
    const hand = [...ids, extra.id];
    if (start === 0) {
      if (api.evaluateHand({ hand, melds, baoType: view.baoType }).length) kinds.push({ type, face: faceOfType(type), available, before: 0, win: true });
    } else {
      const next = api.routeShanten(api.countsOf(hand), melds, view.baoType);
      if (next.best < start) kinds.push({ type, face: faceOfType(type), available, before: start, after: next.best });
    }
  }
  return { routes: Object.fromEntries(Object.entries(base).map(([name, value]) => [name, Number.isFinite(value) ? value : null])),
    kinds, estimated: kinds.reduce((count, entry) => count + entry.available, 0) };
}

export function analyze(api, draft, mode) {
  const view = experimentInput(api, draft, mode);
  const hand = view.hand.map(card => card.id);
  const melds = view.players[0].melds;
  const begin = performance.now();
  if (mode === 'hu') {
    const proofs = api.evaluateHand({ hand, melds, baoType: view.baoType });
    const elapsed = performance.now() - begin;
    return { elapsed, proofs: proofs.map(({ label, base, type, groups }) => ({ label, base, type,
      groups: groups.map(({ kind, cards }) => ({ kind, cards: cards.map(card => ({ ...publicCard(card),
        wild: card.wild, asFace: faceOfType(card.asType) })) })),
      melds: melds.map(group => ({ kind: group.kind, cards: group.tiles.map(id => publicCard(api.tile(id))) })),
    })) };
  }
  const known = api.visibleCounts(view);
  if (mode === 'shape') {
    const result = improvement(api, hand, melds, view, known);
    return { ...result, elapsed: performance.now() - begin };
  }
  const ranked = analyzeDiscards(adviceInput(view), api.rank);
  const decisions = ['casual', 'challenge'].map(difficulty => {
    const action = api.chooseAction(view, { difficulty });
    return { difficulty, action: action?.type, face: action?.tileId ? faceOfType(api.tile(action.tileId).type) : null };
  });
  const candidates = ranked.candidates.map(row => {
    const details = improvement(api, hand.filter(id => id !== row.id), melds, view, known);
    return { ...row, kinds: details.estimated === row.estimatedCopies ? details.kinds : null,
      publicCopies: known[row.type] - view.hand.filter(card => card.type === row.type).length };
  });
  return { ...ranked, candidates, decisions, elapsed: performance.now() - begin };
}

export function benchmark(api) {
  const hu = experimentInput(api, { ...examples[0], melds: [], discards: [] }, 'hu');
  const special = experimentInput(api, { ...examples[2], melds: [], discards: [] }, 'hu');
  const shape = experimentInput(api, { hand: examples[3].hand.slice(0, 13), bao: 11, melds: [], discards: [] }, 'shape');
  const discard = experimentInput(api, { ...examples[3], melds: [], discards: [] }, 'discard');
  const ids = shape.hand.map(card => card.id);
  const operations = [
    ['普通样本的完整胡牌判定', () => api.evaluateHand({ hand: hu.hand.map(card => card.id), baoType: hu.baoType })],
    ['特殊样本的完整胡牌判定', () => api.evaluateHand({ hand: special.hand.map(card => card.id), baoType: special.baoType })],
    ['三路向听估值', () => api.routeShanten(api.countsOf(ids), [], shape.baoType)],
    ['13 张手牌逐种进张探测', () => improvement(api, ids, [], shape, api.visibleCounts(shape))],
    ['14 张手牌候选排序', () => api.rank(discard)],
    ['挑战策略动作选择', () => api.chooseAction(discard, { difficulty: 'challenge' })],
  ];
  return operations.map(([label, run]) => {
    const begin = performance.now();
    const first = run();
    const initialMs = performance.now() - begin;
    const matches = JSON.stringify(first);
    const times = [];
    for (let i = 0; i < 25; i++) {
      const start = performance.now();
      const result = run();
      times.push(performance.now() - start);
      if (JSON.stringify(result) !== matches) throw Error(label + '重复结果不一致');
    }
    return { label, initialMs, ...timing(times) };
  });
}
