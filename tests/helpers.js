'use strict';
const assert = require('node:assert/strict');
const game = require('../web/src/engine/game');
const { TILES, nextBao } = require('../web/src/engine/tiles');

function ids(types) {
  const copies = Array(34).fill(0);
  return types.map(type => { assert.ok(copies[type] < 4); return 't' + String(type).padStart(2, '0') + '-' + copies[type]++; });
}
function act(state, type, seat, payload) {
  const result = game.dispatch(state, game.makeAction(state, type, seat, payload));
  assert.equal(result.ok, true, result.error);
  return result.state;
}
function boot(seed) {
  let state = game.createGame({ seed: seed === undefined ? 123 : seed, sessionId: 'test-' + (seed || 123) });
  for (const type of ['ROLL_DEALER', 'ROLL_OPEN', 'DEAL', 'BEGIN']) state = act(state, type, null);
  return state;
}
// 有明确实体位置的测试夹具；其余牌填入暗手/牌墙后立即验证守恒。
function fixture(options) {
  const o = options || {};
  const state = boot('fixture');
  const available = TILES.map(t => t.id);
  function take(type) {
    const i = available.findIndex(id => TILES.find(t => t.id === id).type === type);
    assert.ok(i >= 0, '夹具超过四张：' + type);
    return available.splice(i, 1)[0];
  }
  state.dealer = o.dealer === undefined ? 0 : o.dealer;
  state.currentSeat = o.currentSeat === undefined ? 0 : o.currentSeat;
  state.phase = o.phase || 'DISCARD';
  state.baoType = o.bao === undefined ? 33 : o.bao;
  state.indicator = take(Array.from({ length: 34 }, (_, i) => i).find(t => nextBao(t) === state.baoType));
  state.players.forEach(p => { p.hand = []; p.melds = []; p.selfDrawn = []; p.flyRecords = []; p.fourBaoRevealed = false; });
  (o.melds || []).forEach((m, i) => {
    const tiles = m.types.map(take);
    state.players[m.seat].melds.push({ id: 'fixture-m' + i, kind: m.kind, tiles, fromSeat: m.fromSeat === undefined ? (m.seat + 3) % 4 : m.fromSeat, claimedId: m.kind === 'CONCEALED_KONG' ? null : tiles[tiles.length - 1] });
  });
  (o.hands || [[], [], [], []]).forEach((types, seat) => { state.players[seat].hand = types.map(take); });
  state.players.forEach(p => {
    const size = 13 - p.melds.length * 3 + (p.seat === state.currentSeat && ['DISCARD', 'INITIAL'].includes(state.phase) ? 1 : 0);
    while (p.hand.length < size) p.hand.push(available.splice(Math.min(available.length - 1, 9), 1)[0]);
    assert.equal(p.hand.length, size);
    p.selfDrawn = p.hand.slice();
  });
  state.wall = available;
  state.discards = []; state.response = null; state.discardCount = o.first ? 0 : 5;
  state.skyEligible = !!o.sky;
  state.lastDraw = state.phase === 'DISCARD' ? { seat: state.currentSeat, tileId: state.players[state.currentSeat].hand.slice(-1)[0], handSizeBefore: state.players[state.currentSeat].hand.length - 1, kind: o.drawKind || 'normal' } : null;
  game.assertState(state);
  return state;
}
function respondAll(state, choices) {
  const from = state.response.fromSeat;
  for (let i = 1; i <= 3; i++) {
    const seat = (from + i) % 4;
    const choice = choices[seat] || 'PASS';
    const option = game.legalActions(state, seat).find(a => a.choice === choice);
    assert.ok(option, '缺少响应：' + choice + ' seat=' + seat);
    state = act(state, 'RESPOND', seat, option);
  }
  return state;
}
const THREE_READY = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 27, 27, 27, 30],
  [9, 10, 11, 12, 13, 14, 15, 16, 17, 28, 28, 28, 30],
  [18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 29, 29, 30]
];
function tripleFixture(first) { return fixture({ hands: [[30], ...THREE_READY], first }); }
function discardHistory(count=64) {
  let state=boot('river-history');
  for(let i=0;i<count;i++) {
    const seat=state.currentSeat;
    state=act(state,'DISCARD',seat,{tileId:state.players[seat].hand[0]});
    state=respondAll(state,{});
    state=act(state,'DRAW',null);
  }
  return state;
}
function claimFixture(seat,choice) {
  const fromSeat=(seat+(choice==='CHOW'?3:2))%4;
  const hands=[[],[],[],[]];hands[seat]=choice==='CHOW'?[3,5]:[4,4];hands[fromSeat]=[4];
  let state=fixture({currentSeat:fromSeat,hands});
  const targetId=state.players[fromSeat].hand.find(id=>TILES.find(t=>t.id===id).type===4);
  state=act(state,'DISCARD',fromSeat,{tileId:targetId});
  return respondAll(state,{[seat]:choice});
}
module.exports = { ids, act, boot, fixture, respondAll, THREE_READY, tripleFixture,discardHistory,claimFixture };
