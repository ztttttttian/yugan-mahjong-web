'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { TILES, tile, nextBao } = require('../web/src/engine/tiles');
const { seedValue, randomFromState, shuffle } = require('../web/src/engine/random');
const { targetSeat, buildWall, deal } = require('../web/src/engine/wall');
const { evaluateHand } = require('../web/src/engine/hu');
const { RULES } = require('../web/src/engine/config');
const { scoreWins } = require('../web/src/engine/scoring');
const { ids } = require('./helpers');

function hu(types, bao, melds) { return evaluateHand({ hand: ids(types), baoType: bao === undefined ? 33 : bao, melds: melds || [] }); }
const ORDINARY = [0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 27, 28, 28];

test('136张唯一实体牌、每种四张；Fisher–Yates 可重放且不丢牌', () => {
  assert.equal(TILES.length, 136); assert.equal(new Set(TILES.map(t => t.id)).size, 136);
  for (let type = 0; type < 34; type++) assert.equal(TILES.filter(t => t.type === type).length, 4);
  const a = { rng: seedValue('wall') }; const b = { rng: seedValue('wall') };
  const shuffled = shuffle(TILES, () => randomFromState(a));
  assert.deepEqual(shuffled, shuffle(TILES, () => randomFromState(b)));
  assert.deepEqual(shuffled.map(t => t.id).sort(), TILES.map(t => t.id).sort());
  assert.deepEqual(shuffle([1, 2, 3], () => 0), [2, 3, 1]);
});

test('全部座位与36种骰子组合；5和2从对家第三墩上层起取', () => {
  const offsets = { 2: 1, 3: 2, 4: 3, 5: 0, 6: 1, 7: 2, 8: 3, 9: 0, 10: 1, 11: 2, 12: 3 };
  for (let seat = 0; seat < 4; seat++) for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) assert.equal(targetSeat(seat, [a, b]), (seat + offsets[a + b]) % 4);
  const wall = buildWall(0, [5, 2], () => 0.5);
  const coord = wall.coordinates.find(c => c.id === wall.order[0]);
  assert.equal(wall.side, 2); assert.equal(wall.skippedStacks, 2);
  assert.deepEqual([coord.side, coord.stackFromRight, coord.layer], [2, 2, 'upper']);
  assert.equal(wall.order[30], wall.coordinates.find(c => c.side === 3 && c.stackFromRight === 0 && c.layer === 'upper').id);
});

test('严格发三轮四张和最后三墩；牌数14/13/13/13、指示牌1、余82', () => {
  for (let dealer = 0; dealer < 4; dealer++) {
    const wall = buildWall(dealer, [5, 2], () => 0.3);
    const result = deal(wall.order, dealer);
    result.hands.forEach((hand, seat) => assert.equal(hand.length, seat === dealer ? 14 : 13));
    const targets = [dealer, (dealer + 1) % 4, (dealer + 2) % 4, (dealer + 3) % 4, dealer, null];
    assert.deepEqual(result.trace.slice(48).map(t => t.seat), targets);
    assert.deepEqual(result.trace.slice(48).map(t => t.id), wall.order.slice(48, 54));
    for (let round = 0; round < 3; round++) for (let offset = 0; offset < 4; offset++) assert.deepEqual(result.hands[(dealer + offset) % 4].slice(round * 4, round * 4 + 4), wall.order.slice(round * 16 + offset * 4, round * 16 + offset * 4 + 4));
    assert.equal(result.indicator, wall.order[53]); assert.equal(result.remaining.length, RULES.remainingAfterDeal);
    assert.equal(136 - (14 + 13 * 3) - 1, 82);
    assert.equal(new Set(result.hands.flat().concat(result.indicator, result.remaining)).size, 136);
  }
});

test('三花色、四风、三元宝牌全部循环边界', () => {
  for (let type = 0; type < 27; type++) assert.equal(nextBao(type), Math.floor(type / 9) * 9 + (type % 9 + 1) % 9);
  assert.deepEqual([27, 28, 29, 30, 31, 32, 33].map(nextBao), [28, 29, 30, 27, 32, 33, 31]);
  assert.throws(() => nextBao(34));
});

test('普通胡和非胡；禁止跨花色、字牌顺子和未规定的七对', () => {
  assert.equal(hu(ORDINARY)[0].type, 'normal');
  assert.equal(hu([0, 1, 2, 9, 10, 11, 18, 19, 21, 27, 27, 27, 28, 28]).length, 0);
  assert.equal(hu([7, 8, 9, 10, 11, 12, 18, 19, 20, 27, 27, 27, 28, 28]).length, 0);
  assert.equal(hu([0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 28, 29, 31, 31]).length, 0);
  assert.equal(hu([0, 0, 3, 3, 6, 6, 9, 9, 12, 12, 15, 15, 27, 27]).length, 0);
});

test('公开牌组计入四组；牌组不合法或实体重复会拒绝', () => {
  const meld = { kind: 'CHOW', tiles: ids([0, 1, 2]) };
  assert.equal(hu(ORDINARY.slice(3), 33, [meld])[0].type, 'normal');
  assert.equal(hu(ORDINARY, 33, [meld]).length, 0);
  assert.equal(hu(ORDINARY.slice(3), 33, [{ kind: 'CHOW', tiles: ids([7, 8, 9]) }]).length, 0);
  assert.equal(evaluateHand({ hand: [ids(ORDINARY)[0], ...ids(ORDINARY).slice(0, 13)], baoType: 33 }).length, 0);
});

test('宝本用为无宝，必要替代为带宝，保存替代实体和实际目标', () => {
  const natural = hu([12, 13, 14, 0, 1, 2, 18, 19, 20, 27, 27, 27, 28, 28], 14)[0];
  assert.equal(natural.usesWild, false); assert.equal(natural.base, 2); assert.equal(natural.substitutions.length, 0);
  const wild = hu([19, 20, 14, 0, 1, 2, 9, 10, 11, 27, 27, 27, 28, 28], 14)[0];
  assert.equal(wild.usesWild, true); assert.equal(wild.base, 1);
  assert.ok(wild.substitutions.some(s => s.fromType === 14 && [18, 21].includes(s.toType)));
  const representedIds = wild.groups.flatMap(g => g.cards.map(c => c.id));
  assert.equal(new Set(representedIds).size, 14);
});

test('多解按最高收益选择；纯本牌优先按牌形独立判定，不能混成统一去宝', () => {
  const result = hu([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4], 0);
  assert.ok(result.some(c => c.type === 'normal')); assert.equal(result[0].type, 'triplets');
  assert.equal(result[0].base, 8); assert.equal(result[0].usesWild, false);
  const openChow = { kind: 'CHOW', tiles: ids([18, 19, 20]) };
  assert.ok(hu([0, 0, 0, 9, 9, 9, 27, 27, 27, 28, 28], 33, [openChow]).every(c => c.type !== 'triplets'));
});

test('十三烂5/6/7种字牌、间隔边界和反例', () => {
  const five = [0, 3, 8, 10, 13, 17, 18, 22, 25, 27, 28, 29, 30, 31];
  const six = [0, 3, 6, 9, 12, 15, 18, 21, 27, 28, 29, 30, 31, 32];
  const seven = [0, 3, 6, 10, 13, 20, 23, 27, 28, 29, 30, 31, 32, 33];
  assert.equal(hu(five, 2)[0].base, 4); assert.equal(hu(six, 2)[0].base, 4);
  assert.equal(hu(seven, 2)[0].type, 'sevenStars'); assert.equal(hu(seven, 2)[0].base, 8);
  const tooClose = five.slice(); tooClose[1] = 2; assert.equal(hu(tooClose, 7).length, 0);
  const duplicateHonor = five.slice(); duplicateHonor[13] = 27; assert.equal(hu(duplicateHonor, 7).length, 0);
  const duplicateDigit = five.slice(); duplicateDigit[1] = 0; assert.equal(hu(duplicateDigit, 7).length, 0);
  assert.equal(hu(five.slice(3), 2, [{ kind: 'CHOW', tiles: ids([0, 1, 2]) }]).filter(c => c.type.includes('scattered')).length, 0);
});

test('十三烂约束搜索支持宝代字、代数字和七星补字', () => {
  const base = [0, 3, 8, 10, 13, 17, 18, 22, 25, 27, 28, 29, 30, 31];
  const honor = base.slice(); honor[13] = 5;
  assert.ok(hu(honor, 5).some(c => c.type === 'scattered' && c.usesWild && c.substitutions.some(s => s.toType >= 27)));
  const digit = base.slice(); digit[8] = 5;
  assert.ok(hu(digit, 5).some(c => c.type === 'scattered' && c.substitutions.some(s => s.toType < 27)));
  const seven = [0, 3, 6, 10, 13, 20, 23, 27, 28, 29, 30, 31, 32, 8];
  const result = hu(seven, 8)[0]; assert.equal(result.type, 'sevenStars'); assert.ok(result.substitutions.some(s => s.toType === 33));
});

function score(options) {
  return scoreWins(Object.assign({ dealer: 0, discarder: 2, selfDraw: false, kongWin: false, winners: [{ seat: 1, candidate: { base: 2 }, singleWait: false, flyCount: 0 }] }, options));
}
function sums(lines, to) { const result = [0, 0, 0, 0]; lines.forEach(l => { result[l.from] -= l.amount; result[l.to] += l.amount; }); assert.equal(result.reduce((a, b) => a + b, 0), 0); return to === undefined ? result : result[to]; }
test('普通计分覆盖需求五例与各家点炮支付', () => {
  assert.deepEqual(sums(score({ selfDraw: true, discarder: null }).lines), [-8, 16, -4, -4]);
  assert.deepEqual(sums(score({ selfDraw: true, discarder: null, winners: [{ seat: 0, candidate: { base: 2 }, singleWait: false, flyCount: 0 }] }).lines), [24, -8, -8, -8]);
  assert.deepEqual(sums(score({}).lines), [-4, 10, -4, -2]);
  assert.deepEqual(sums(score({ discarder: 0 }).lines), [-8, 12, -2, -2]);
  assert.deepEqual(sums(score({ winners: [{ seat: 0, candidate: { base: 2 }, singleWait: false, flyCount: 0 }] }).lines), [16, -4, -8, -4]);
});

test('单吊和杠开叠乘，飞宝不受倍数影响且单独记账', () => {
  const result = score({ selfDraw: true, discarder: null, kongWin: true, winners: [{ seat: 1, candidate: { base: 2 }, singleWait: true, flyCount: 2 }] });
  assert.equal(sums(result.lines, 1), 16 * 4 + 45);
  assert.deepEqual(result.lines.filter(l => l.reason === '飞宝奖励').map(l => l.amount), [15, 15, 15]);
  assert.equal(result.lines[0].factors.kong, 2); assert.equal(result.lines[0].factors.single, 2);
  const four = score({ selfDraw: true, discarder: null, winners: [{ seat: 1, candidate: { base: 2 }, singleWait: false, flyCount: 4 }] });
  assert.deepEqual(four.lines.filter(l => l.reason === '飞宝奖励').map(l => l.amount), [135, 135, 135]);
  assert.equal(sums(four.lines, 1), 16 + 405);
});

test('天胡、地胡固定分；三家地胡每家40且互不付款', () => {
  const winner = { seat: 0, candidate: { base: 8 }, singleWait: true, flyCount: 0 };
  assert.deepEqual(sums(score({ special: 'heaven', selfDraw: true, discarder: null, kongWin: true, winners: [winner] }).lines), [60, -20, -20, -20]);
  assert.deepEqual(sums(score({ special: 'earth', discarder: 0 }).lines), [-20, 40, -10, -10]);
  const winners = [1, 2, 3].map(seat => ({ seat, candidate: { base: 8 }, singleWait: true, flyCount: 0 }));
  const triple = score({ special: 'earth', discarder: 0, winners });
  assert.deepEqual(sums(triple.lines), [-120, 40, 40, 40]); assert.ok(triple.lines.every(l => l.from === 0));
});

test('三响庄家点炮每家28，飞宝和20分追加独立；闲家点炮庄家仅该笔翻倍', () => {
  const winners = [1, 2, 3].map(seat => ({ seat, candidate: { base: 2 }, singleWait: false, flyCount: 0 }));
  const a = score({ discarder: 0, winners, kongWin: true });
  assert.deepEqual(sums(a.lines), [-84, 28, 28, 28]); assert.ok(a.lines.every(l => l.from === 0));
  winners[0].flyCount = 1;
  assert.deepEqual(sums(score({ discarder: 0, winners }).lines), [-99, 43, 28, 28]);
  const b = score({ discarder: 1, winners: [0, 2, 3].map(seat => ({ seat, candidate: { base: 2 }, singleWait: false, flyCount: 0 })) });
  assert.deepEqual(sums(b.lines), [28, -76, 24, 24]);
});

test('缓存隔离：不同宝种、公开组和模式不会串用，顺序不影响结果', () => {
  const hand = [19, 20, 14, 0, 1, 2, 9, 10, 11, 27, 27, 27, 28, 28];
  assert.ok(hu(hand, 14).length); assert.equal(hu(hand, 33).length, 0); assert.ok(hu(hand.slice().reverse(), 14).length);
  assert.equal(tile(ids([14])[0]).type, 14);
});
