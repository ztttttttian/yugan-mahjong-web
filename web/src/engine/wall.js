'use strict';
const { TILES, nextBao, tile } = require('./tiles');
const { shuffle } = require('./random');

function targetSeat(roller, dice) {
  if (!Number.isInteger(roller) || roller < 0 || roller > 3 || !Array.isArray(dice) || dice.length !== 2 || dice.some(d => !Number.isInteger(d) || d < 1 || d > 6)) throw new Error('座位或骰子无效');
  return (roller + dice[0] + dice[1] - 1) % 4;
}
function buildWall(dealer, dice, random) {
  const side = targetSeat(dealer, dice);
  const skippedStacks = Math.min(dice[0], dice[1]);
  const deck = shuffle(TILES.map(t => t.id), random);
  const coordinates = deck.map((id, index) => ({ id, side: Math.floor(index / 34), stackFromRight: Math.floor(index % 34 / 2), layer: index % 2 === 0 ? 'upper' : 'lower' }));
  const offset = side * 34 + skippedStacks * 2;
  return { side, skippedStacks, coordinates, order: deck.slice(offset).concat(deck.slice(0, offset)) };
}
function deal(order, dealer) {
  const remaining = order.slice();
  const hands = [[], [], [], []];
  const trace = [];
  function take(seat, count, stage) {
    for (let i = 0; i < count; i++) {
      const id = remaining.shift(); hands[seat].push(id); trace.push({ id, seat, stage });
    }
  }
  for (let round = 0; round < 3; round++) for (let offset = 0; offset < 4; offset++) take((dealer + offset) % 4, 4, 'four-' + round);
  [dealer, (dealer + 1) % 4, (dealer + 2) % 4, (dealer + 3) % 4, dealer].forEach((seat, i) => take(seat, 1, 'jump-' + i));
  const indicator = remaining.shift(); trace.push({ id: indicator, seat: null, stage: 'indicator' });
  return { hands, remaining, indicator, baoType: nextBao(tile(indicator).type), trace };
}
module.exports = { targetSeat, buildWall, deal };
