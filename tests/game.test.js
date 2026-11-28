'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../web/src/engine/game');
const { tile } = require('../web/src/engine/tiles');
const { flyCount } = require('../web/src/engine/scoring');
const { seedValue, randomFromState } = require('../web/src/engine/random');
const { SYSTEM, LocalSession } = require('../web/src/engine/session');
const { chooseAction, routeShanten } = require('../web/src/engine/ai');
const { play } = require('../scripts/simulate');
const { act, boot, fixture, respondAll, tripleFixture } = require('./helpers');

function discardType(state, seat, type) { return act(state, 'DISCARD', seat, { tileId: state.players[seat].hand.find(id => tile(id).type === type) }); }
function reject(state, type, seat, payload, message) {
  const before = JSON.stringify(state);
  const result = g.dispatch(state, g.makeAction(state, type, seat, payload));
  assert.equal(result.ok, false, message); assert.equal(result.state, state); assert.equal(JSON.stringify(state), before);
}

test('统一入口拒绝越权、错阶段、伪造实体牌、错数量、重复动作和旧版本', () => {
  let state = boot(42);
  reject(state, 'DISCARD', (state.currentSeat + 1) % 4, { tileId: state.players[state.currentSeat].hand[0] });
  reject(state, 'DISCARD', state.currentSeat, { tileId: 't99-0' });
  reject(state, 'DRAW', state.currentSeat);
  reject(state, 'KONG', state.currentSeat, { kind: 'CONCEALED_KONG', tileIds: state.players[state.currentSeat].hand.slice(0, 3) });
  const action = g.makeAction(state, 'DISCARD', state.currentSeat, { tileId: state.players[state.currentSeat].hand[0] });
  state = g.dispatch(state, action).state;
  assert.equal(g.dispatch(state, action).ok, false);
  reject(state, 'HU', state.currentSeat);
});

test('吃限上家，所有三种吃法可选；宝不替代缺牌去吃；碰数量严格', () => {
  let state = fixture({ bao: 33, hands: [[4], [2, 3, 3, 5, 5, 6], [2, 3, 4, 4], [33, 3]] });
  state = discardType(state, 0, 4);
  const patterns = new Set(g.legalActions(state, 1).filter(a => a.choice === 'CHOW').map(a => a.tileIds.map(id => tile(id).type).sort((a, b) => a - b).join(',')));
  assert.deepEqual([...patterns].sort(), ['2,3', '3,5', '5,6']);
  assert.equal(g.legalActions(state, 2).filter(a => a.choice === 'CHOW').length, 0);
  assert.equal(g.legalActions(state, 3).filter(a => a.choice === 'CHOW').length, 0);
  assert.ok(g.legalActions(state, 2).some(a => a.choice === 'PONG'));
  const pong = g.legalActions(state, 2).find(a => a.choice === 'PONG');
  reject(state, 'RESPOND', 2, Object.assign({}, pong, { tileIds: pong.tileIds.slice(0, 1) }));
  let missing = fixture({ bao: 33, hands: [[4], [3, 33], [], []] }); missing = discardType(missing, 0, 4);
  assert.equal(g.legalActions(missing, 1).some(a => a.choice === 'CHOW' && a.tileIds.some(id => tile(id).type === 33)), false);
});

test('碰优先于吃；认领弃牌转移且吃碰后直接出牌、不摸牌', () => {
  let state = fixture({ hands: [[4], [3, 5], [4, 4], []] }); state = discardType(state, 0, 4);
  const remaining = state.wall.length;
  state = respondAll(state, { 1: 'CHOW', 2: 'PONG' });
  assert.equal(state.currentSeat, 2); assert.equal(state.phase, 'DISCARD'); assert.equal(state.wall.length, remaining);
  assert.equal(state.players[2].melds[0].kind, 'PONG'); assert.equal(state.discards[0].active, false);
  reject(state, 'DRAW', null); assert.equal(g.assertState(state), true);
  let chow = fixture({ hands: [[4], [3, 5], [], []] }); chow = discardType(chow, 0, 4); chow = respondAll(chow, { 1: 'CHOW' });
  assert.equal(chow.phase, 'DISCARD'); assert.equal(chow.players[1].melds[0].kind, 'CHOW');
});

test('飞宝是普通弃牌、不补摸；原飞宝记录在被碰后保留，碰宝只计2', () => {
  let state = fixture({ bao: 4, hands: [[4], [4, 4], [], []] }); const length = state.wall.length;
  state = discardType(state, 0, 4);
  assert.equal(state.wall.length, length); assert.equal(state.players[0].hand.length, 13); assert.equal(flyCount(state.players[0]), 1);
  state = respondAll(state, { 1: 'PONG' });
  assert.equal(flyCount(state.players[0]), 1); assert.equal(flyCount(state.players[1]), 2);
  assert.equal(state.ledger.length, 0);
});

test('直杠宝即时明杠分与40责任分独立；补牌取尾端，事件不能重放', () => {
  let state = fixture({ bao: 4, hands: [[4], [4, 4, 4], [], []] }); state = discardType(state, 0, 4);
  const event = state.response.eventId;
  const tail = state.wall[state.wall.length - 1]; const length = state.wall.length;
  state = respondAll(state, { 1: 'KONG' });
  assert.equal(state.phase, 'SUPPLEMENT'); assert.equal(flyCount(state.players[1]), 3);
  assert.equal(state.players[1].score, 43); assert.equal(state.players[0].score, -41);
  assert.equal(state.ledger.filter(l => l.reason === '弃宝直杠责任分').length, 1);
  state = act(state, 'SUPPLEMENT', null);
  assert.equal(state.lastDraw.tileId, tail); assert.equal(state.lastDraw.kind, 'supplement'); assert.equal(state.wall.length, length - 1);
  reject(state, 'RESPOND', 2, { eventId: event, targetId: state.players[1].melds[0].claimedId, choice: 'PASS' });
});

test('补杠宝将2升级3，不能叠成5，不向原点牌者重复收40', () => {
  let state = fixture({ bao: 4, currentSeat: 1, hands: [[], [4], [], []], melds: [{ seat: 1, kind: 'PONG', types: [4, 4, 4], fromSeat: 0 }] });
  const meld = state.players[1].melds[0];
  state.players[1].flyRecords = [{ id: 'pong-bao', meldId: meld.id, kind: 'meld', count: 2, tileIds: meld.tiles.filter(id => id !== meld.claimedId) }];
  const kong = g.legalActions(state, 1).find(a => a.kind === 'ADDED_KONG');
  state = act(state, 'KONG', 1, kong);
  assert.equal(flyCount(state.players[1]), 3); assert.equal(state.players[1].flyRecords.length, 1);
  assert.equal(state.players[1].score, 3); assert.equal(state.ledger.length, 3);
  assert.ok(state.ledger.every(l => l.reason === '明杠分'));
  reject(state, 'KONG', 1, kong);
});

test('亮四宝严格检查来源、当前持有和一次领取；公开信息不改变手牌轮次', () => {
  let state = fixture({ bao: 4, hands: [[4, 4, 4, 4], [], [], []] });
  const hand = state.players[0].hand.slice(); const remaining = state.wall.length;
  const invalid = JSON.parse(JSON.stringify(state)); invalid.players[0].selfDrawn.splice(invalid.players[0].selfDrawn.indexOf(hand[0]), 1);
  reject(invalid, 'REVEAL_FOUR', 0);
  state = act(state, 'REVEAL_FOUR', 0);
  assert.deepEqual(state.players[0].hand, hand); assert.equal(state.wall.length, remaining); assert.equal(state.phase, 'DISCARD'); assert.equal(state.currentSeat, 0);
  assert.deepEqual(state.players.map(p => p.score), [60, -20, -20, -20]);
  reject(state, 'REVEAL_FOUR', 0);
  state = act(state, 'KONG', 0, g.legalActions(state, 0).find(a => a.kind === 'CONCEALED_KONG'));
  assert.equal(state.players[0].score, 66); assert.equal(flyCount(state.players[0]), 0);
  assert.equal(state.ledger.filter(l => l.reason === '亮四宝奖励').length, 3);
  let direct = fixture({ bao: 4, hands: [[4, 4, 4, 4], [], [], []] }); direct = act(direct, 'KONG', 0, g.legalActions(direct, 0).find(a => a.kind === 'CONCEALED_KONG'));
  assert.equal(direct.players[0].score, 6); assert.equal(direct.players[0].fourBaoRevealed, false); assert.equal(flyCount(direct.players[0]), 0);
});

test('响应收齐才结算；两家胡按逆时针最近，最终三人选择才算三响', () => {
  let state = tripleFixture(false); state = discardType(state, 0, 30);
  state = act(state, 'RESPOND', 1, g.legalActions(state, 1).find(a => a.choice === 'HU'));
  assert.equal(state.phase, 'RESPONSE'); assert.equal(state.ledger.length, 0);
  state = act(state, 'RESPOND', 2, g.legalActions(state, 2).find(a => a.choice === 'HU'));
  assert.equal(state.phase, 'RESPONSE'); assert.equal(state.ledger.length, 0);
  state = act(state, 'RESPOND', 3, g.legalActions(state, 3).find(a => a.choice === 'PASS'));
  assert.deepEqual(state.settlement.winners, [2]); assert.equal(state.settlement.triple, false);
  let three = tripleFixture(false); three = discardType(three, 0, 30); three = respondAll(three, { 1: 'HU', 2: 'HU', 3: 'HU' });
  assert.deepEqual(three.settlement.winners, [1, 2, 3]); assert.deepEqual(three.players.map(p => p.score), [-84, 28, 28, 28]);
  assert.ok(three.ledger.every(l => l.from === 0)); assert.equal(g.assertState(three), true);
});

test('胡优先于碰；旧响应事件即使使用新版本也拒绝', () => {
  let state = fixture({ hands: [[30], [30, 30], [9, 10, 11, 12, 13, 14, 15, 16, 17, 28, 28, 28, 30], []] });
  state = discardType(state, 0, 30);
  const event = state.response.eventId;
  const pass = g.legalActions(state, 3).find(a => a.choice === 'PASS');
  reject(state, 'RESPOND', 3, Object.assign({}, pass, { eventId: 'obsolete' }));
  reject(state, 'RESPOND', 3, Object.assign({}, pass, { targetId: 't01-0' }));
  state = respondAll(state, { 1: 'PONG', 2: 'HU' });
  assert.deepEqual(state.settlement.winners, [2]); assert.equal(state.players[1].melds.length, 0);
  reject(state, 'RESPOND', 3, Object.assign({}, pass, { eventId: event }));
});

test('真实状态天胡与地胡固定结算；庄家胡/流局连庄，闲家胡顺时针换庄', () => {
  let sky = fixture({ sky: true, hands: [[0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 27, 28, 28], [], [], []] });
  sky = act(sky, 'HU', 0); assert.equal(sky.settlement.special, 'heaven'); assert.deepEqual(sky.players.map(p => p.score), [60, -20, -20, -20]);
  sky = act(sky, 'NEXT_ROUND', 0); assert.equal(sky.dealer, 0); assert.equal(sky.phase, 'OPEN_ROLL');
  let earth = tripleFixture(true); earth = discardType(earth, 0, 30); earth = respondAll(earth, { 1: 'HU', 2: 'HU', 3: 'HU' });
  assert.equal(earth.settlement.special, 'earth'); assert.deepEqual(earth.players.map(p => p.score), [-120, 40, 40, 40]);
  earth = act(earth, 'NEXT_ROUND', 0); assert.equal(earth.dealer, 1);
});

test('单吊用最后接牌前暗手数，四组公开牌组；普通摸牌无杠开遗留', () => {
  const melds = [0, 9, 18, 27].map(type => ({ seat: 1, kind: 'PONG', types: [type, type, type] }));
  let state = fixture({ currentSeat: 1, melds, hands: [[], [30, 30], [], []], drawKind: 'supplement' });
  state = act(state, 'HU', 1);
  const detail = state.settlement.details[0]; assert.equal(detail.singleWait, true); assert.equal(detail.kongWin, true);
  assert.ok(detail.payments.every(p => p.factors.single === 2 && p.factors.kong === 2));
  let normal = fixture({ currentSeat: 1, melds, hands: [[], [30, 30], [], []] }); normal = act(normal, 'HU', 1);
  assert.equal(normal.settlement.details[0].kongWin, false);
});

test('牌墙头部摸牌；取尽流局保留暗杠和四宝奖励，下一局不重记', () => {
  let state = fixture({ bao: 4, hands: [[4, 4, 4, 4], [], [], []] });
  state = act(state, 'REVEAL_FOUR', 0); state = act(state, 'KONG', 0, g.legalActions(state, 0).find(a => a.kind === 'CONCEALED_KONG'));
  // 模拟已经消耗至最后一张：转移其余墙牌到有效弃牌，守恒仍成立。
  state.wall.splice(0, state.wall.length - 1).forEach((id, i) => state.discards.push({ id, seat: i % 4, eventId: 'fixture-used-' + i, active: true, claimedBy: null, winBy: [] }));
  state = act(state, 'SUPPLEMENT', null);
  state = act(state, 'DISCARD', 0, { tileId: state.players[0].hand[0] }); state = respondAll(state, {});
  state = act(state, 'DRAW', null);
  assert.equal(state.phase, 'DRAWN'); assert.deepEqual(state.players.map(p => p.score), [66, -22, -22, -22]);
  const length = state.ledger.length; state = act(state, 'NEXT_ROUND', 0); assert.equal(state.dealer, 0); assert.equal(state.ledger.length, length);
  let head = fixture({ phase: 'DRAW' }); const id = head.wall[0]; head = act(head, 'DRAW', null); assert.equal(head.lastDraw.tileId, id);
});

test('别人弃宝可替代胡牌，标明该实体用途；原出牌者飞宝不因别人胡而领奖', () => {
  let state = fixture({ bao: 14, hands: [[14], [19, 20, 0, 1, 2, 9, 10, 11, 27, 27, 27, 28, 28], [], []] });
  const id = state.players[0].hand.find(id => tile(id).type === 14);
  state = act(state, 'DISCARD', 0, { tileId: id });
  state = respondAll(state, { 1: 'HU' });
  const c = state.settlement.details[0].candidate;
  assert.equal(c.usesWild, true); assert.equal(c.base, 1);
  assert.ok(c.substitutions.some(s => s.tileId === id && [18, 21].includes(s.toType)));
  assert.equal(flyCount(state.players[0]), 1);
  assert.equal(state.ledger.some(l => l.reason === '飞宝奖励'), false);
  assert.equal(g.assertState(state), true);
});

test('重复响应即使用最新版本仍拒绝；杠后弃牌不能让别人继承杠开', () => {
  let state = fixture({ hands: [[30], [0, 1, 2, 3, 4, 5, 6, 7, 8, 27, 27, 27, 30], [], []], drawKind: 'supplement' });
  state = discardType(state, 0, 30);
  const hu = g.legalActions(state, 1).find(a => a.choice === 'HU'); state = act(state, 'RESPOND', 1, hu);
  reject(state, 'RESPOND', 1, hu);
  const p2 = g.legalActions(state, 2).find(a => a.choice === 'PASS'); state = act(state, 'RESPOND', 2, p2);
  const p3 = g.legalActions(state, 3).find(a => a.choice === 'PASS'); state = act(state, 'RESPOND', 3, p3);
  assert.equal(state.settlement.details[0].kongWin, false);
  assert.ok(state.settlement.details[0].payments.every(p => p.factors.kong === 1));
});

test('存档校验、恢复幂等、旧动作拒绝以及固定种子完整动作回放', () => {
  const run = play('restore-replay', 1); const state = run.state;
  const saved = g.serialize(state); const restored = g.restore(saved);
  assert.deepEqual(restored, state);
  assert.deepEqual(g.replay(g.replayRecord(state)), state);
  reject(restored, 'HU', restored.settlement.winners[0] || 0);
  assert.equal(restored.ledger.length, state.ledger.length);
  const broken = JSON.parse(saved); broken.payload += ' ';
  assert.throws(() => g.restore(JSON.stringify(broken)), /存档损坏/);
});

test('电脑视图白名单不暴露别家暗手、牌墙、坐标、种子或内部随机状态', () => {
  const state = boot(21); const view = g.getPlayerView(state, 0);
  for (const key of ['wall', 'wallCoordinates', 'seed', 'rng', 'actionLog', 'selfDrawn', 'dealTrace']) assert.equal(key in view, false);
  view.players.forEach(p => { assert.equal('hand' in p, false); assert.equal('selfDrawn' in p, false); });
  assert.equal(view.hand.length, state.players[0].hand.length);
  const alternate = JSON.parse(JSON.stringify(state)); alternate.players[1].hand.reverse(); alternate.wall.reverse(); alternate.rng++;
  assert.deepEqual(g.getPlayerView(alternate, 0), view);
});

test('向听评估包含普通/碰碰/十三烂，合法胡必选，决策不修改视图', () => {
  let state = fixture({ hands: [[0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 27, 28, 28], [], [], []] });
  const view = g.getPlayerView(state, 0); const copy = JSON.stringify(view);
  assert.equal(chooseAction(view).type, 'HU'); assert.equal(JSON.stringify(view), copy);
  const counts = Array(34).fill(0); [0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 27, 28].forEach(t => counts[t]++);
  const routes = routeShanten(counts, [], 33); assert.equal(routes.normal, 0); assert.ok(Number.isFinite(routes.triplets)); assert.ok(Number.isFinite(routes.scattered));
});

test('暂停、切换配置、退出会话清理电脑定时器；失效回调不生效', () => {
  const queue = []; const cleared = [];
  const session = new LocalSession(g.createGame({ seed: 1 }), { setTimer: fn => { queue.push(fn); return queue.length; }, clearTimer: id => cleared.push(id) });
  const callback = queue[0]; const revision = session.state.revision;
  session.control('PAUSE'); callback();
  assert.equal(session.state.revision, revision + 1); assert.equal(session.state.phase, 'DEALER_ROLL'); assert.ok(cleared.length > 0);
  session.control('RESUME'); const nextCallback = queue[queue.length - 1]; session.configure({ speed: 'fast' }); nextCallback();
  assert.equal(session.state.phase, 'DEALER_ROLL');
  const latest = queue[queue.length - 1]; session.dispose(); latest(); assert.equal(session.state.phase, 'DEALER_ROLL');
});

test('原生风格计时器以普通函数调用，避免 Illegal invocation 接收者错误', () => {
  let scheduled = 0; let cancelled = 0;
  const session = new LocalSession(g.createGame({ seed: 'native-timer' }), {
    setTimer: function () { assert.equal(this, undefined); scheduled++; return 1; },
    clearTimer: function () { assert.equal(this, undefined); cancelled++; }
  });
  assert.equal(scheduled, 1); session.dispose(); assert.equal(cancelled, 1);
});

test('三家都无合法响应时同步自动过牌，只安排一次正常摸牌，不逐家等待', () => {
  let state = fixture({ currentSeat: 3, bao: 27, hands: [[], [], [], [33]] });
  state = discardType(state, 3, 33); const revision = state.revision; const event = state.response;
  const timers = []; const snapshots = [];
  const session = new LocalSession(state, { setTimer: (fn, delay) => { timers.push({ fn, delay }); return timers.length; }, clearTimer: () => {}, onChange: s => snapshots.push(s) });
  try {
    assert.equal(session.state.phase, 'DRAW'); assert.equal(session.state.currentSeat, 0);
    assert.equal(session.state.revision, revision + 3); assert.equal(snapshots.length, 1);
    assert.equal(timers.length, 1); assert.equal(timers[0].delay, 90);
    const passes = session.state.actionLog.slice(-3);
    assert.deepEqual(passes.map(a => a.seat), [0, 1, 2]);
    assert.ok(passes.every(a => a.choice === 'PASS' && a.automatic === true && a.eventId === event.eventId && a.targetId === event.tileId));
    assert.equal(g.legalActions(session.state, 0).length, 0); assert.equal(g.assertState(session.state), true);
  } finally { session.dispose(); }
});

test('有合法吃法的人保留吃/过选择，其余无操作玩家自动过，不漏掉真人胡牌', () => {
  let state = fixture({ currentSeat: 3, hands: [[2, 3, 5, 6, 14, 15, 16, 18, 19, 20, 27, 28, 29], [4, 4], [9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12, 13], [4]] });
  state = discardType(state, 3, 4);
  state = act(state, 'RESPOND', 1, g.legalActions(state, 1).find(a => a.choice === 'PASS'));
  let scheduled = 0;
  const session = new LocalSession(state, { setTimer: () => { scheduled++; return scheduled; }, clearTimer: () => {} });
  try {
    assert.equal(session.state.phase, 'RESPONSE'); assert.equal(scheduled, 0);
    assert.deepEqual(new Set(g.legalActions(session.state, 0).map(a => a.choice)), new Set(['CHOW', 'PASS']));
    assert.equal(session.state.response.answers.find(a => a.seat === 2).choice, 'PASS');
    assert.equal(session.state.response.answers.some(a => a.seat === 0), false);
    const option = g.legalActions(session.state, 0).find(a => a.choice === 'CHOW');
    const result = session.send(g.makeAction(session.state, 'RESPOND', 0, option));
    assert.equal(result.state.phase, 'DISCARD'); assert.equal(result.state.currentSeat, 0); assert.equal(result.state.players[0].melds[0].kind, 'CHOW');
  } finally { session.dispose(); }
  let hu = fixture({ currentSeat: 3, hands: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 27, 27, 27, 30], [], [], [30]] });
  hu = discardType(hu, 3, 30);
  const human = new LocalSession(hu, { setTimer: () => 1, clearTimer: () => {} });
  try { assert.ok(g.legalActions(human.state, 0).some(a => a.choice === 'HU')); assert.equal(human.state.response.answers.some(a => a.seat === 0), false); }
  finally { human.dispose(); }
});

test('自动过牌不将其他合法胡牌视作过牌，仍按最终选择收齐三响或逆时针争胡', () => {
  for (const triple of [true, false]) {
    let state = tripleFixture(false); state = discardType(state, 0, 30);
    const session = new LocalSession(state, { setTimer: () => 1, clearTimer: () => {} });
    try {
      for (const seat of [1, 2]) {
        const option = g.legalActions(session.state, seat).find(a => a.choice === 'HU');
        session.send(g.makeAction(session.state, 'RESPOND', seat, option));
        assert.equal(session.state.phase, 'RESPONSE'); assert.equal(session.state.ledger.length, 0);
      }
      const option = g.legalActions(session.state, 3).find(a => a.choice === (triple ? 'HU' : 'PASS'));
      session.send(g.makeAction(session.state, 'RESPOND', 3, option));
      assert.equal(session.state.settlement.triple, triple);
      assert.deepEqual(session.state.settlement.winners, triple ? [1, 2, 3] : [2]);
      if (triple) assert.deepEqual(session.state.players.map(p => p.score), [-84, 28, 28, 28]);
    } finally { session.dispose(); }
  }
});

test('暂停的旧响应存档不自动推进，继续后补齐自动过牌且恢复不重复执行', () => {
  let state = fixture({ currentSeat: 3, bao: 27, hands: [[], [], [], [33]] }); state = discardType(state, 3, 33);
  state = act(state, 'PAUSE', 0); let calls = 0;
  const session = new LocalSession(g.restore(g.serialize(state)), { setTimer: () => { calls++; return calls; }, clearTimer: () => {} });
  try {
    assert.equal(session.state.phase, 'RESPONSE'); assert.equal(session.state.response.answers.length, 0); assert.equal(calls, 0);
    session.control('RESUME'); assert.equal(session.state.phase, 'DRAW'); assert.equal(calls, 1);
    const saved = g.restore(g.serialize(session.state)); const revision = saved.revision;
    const restored = new LocalSession(saved, { setTimer: () => 1, clearTimer: () => {} });
    try { assert.equal(restored.state.revision, revision); assert.equal(restored.state.ledger.length, state.ledger.length); }
    finally { restored.dispose(); }
  } finally { session.dispose(); }
});

test('真实种子的自动过牌动作可完整回放，目标事件、实体牌和积分一致', () => {
  let initial; let discard;
  for (const seed of [21, 22, 23, 24]) {
    const state = boot(seed);
    for (const option of g.legalActions(state, state.currentSeat).filter(a => a.type === 'DISCARD')) {
      const next = g.dispatch(state, g.makeAction(state, 'DISCARD', state.currentSeat, option)).state;
      if ([0, 1, 2, 3].filter(s => s !== state.currentSeat).every(s => g.legalActions(next, s).every(a => a.choice === 'PASS'))) { initial = state; discard = option; break; }
    }
    if (initial) break;
  }
  assert.ok(initial);
  const session = new LocalSession(initial, { setTimer: () => 1, clearTimer: () => {} });
  try {
    const result = session.send(g.makeAction(session.state, 'DISCARD', session.state.currentSeat, discard));
    assert.equal(result.state, session.state); assert.equal(session.state.phase, 'DRAW');
    assert.deepEqual(g.replay(g.replayRecord(session.state)), session.state);
    assert.equal(g.assertState(session.state), true);
  } finally { session.dispose(); }
});

test('固定种子电脑连续9个完整对局：无死循环、越权、牌数错误或非零和', { timeout: 120000 }, () => {
  for (const seed of ['local-A', 'local-B', 'local-C']) {
    const run = play(seed, 3);
    assert.equal(run.results.length, 3); assert.ok(run.steps < 4800);
    assert.equal(run.state.players.reduce((sum, p) => sum + p.score, 0), 0); assert.equal(g.assertState(run.state), true);
  }
});

test('随机合法操作属性测试：4种种子，每种300步持续检查136张唯一位置', () => {
  for (const seed of [7, 19, 31, 43]) {
    let state = g.createGame({ seed }); const rng = { rng: seedValue('actions-' + seed) };
    for (let step = 0; step < 300; step++) {
      let seat = null; let option;
      if (SYSTEM[state.phase]) option = { type: SYSTEM[state.phase] };
      else if (['SETTLED', 'DRAWN'].includes(state.phase)) { seat = 0; option = { type: 'NEXT_ROUND' }; }
      else {
        seat = state.phase === 'RESPONSE' ? [0, 1, 2, 3].find(s => s !== state.response.fromSeat && !state.response.answers.some(a => a.seat === s)) : state.currentSeat;
        const legal = g.legalActions(state, seat); assert.ok(legal.length);
        option = legal[Math.floor(randomFromState(rng) * legal.length)];
      }
      state = act(state, option.type, seat, option); assert.equal(g.assertState(state), true);
    }
  }
});
