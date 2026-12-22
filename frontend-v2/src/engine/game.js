'use strict';
const { RULES, DEALER_RULES, WIND_RULES, DRAGON_RULES, LEGACY_RULES, validateRules } = require('./config');
const { TILES, tile, countsOf, name, isSequence } = require('./tiles');
const { freshSeed, seedValue, randomFromState, rollDice } = require('../../../web/src/engine/random.js');
const { targetSeat, buildWall, deal } = require('../../../web/src/engine/wall.js');
const { evaluateHand } = require('./hu');
const { flyCount, scoreWins } = require('../../../web/src/engine/scoring.js');
const { isLegalChow, chowOptions } = require('./chow');

const PHASE = Object.freeze({ DEALER_ROLL: 'DEALER_ROLL', OPEN_ROLL: 'OPEN_ROLL', DEAL: 'DEAL', INITIAL: 'INITIAL', DRAW: 'DRAW', DISCARD: 'DISCARD', RESPONSE: 'RESPONSE', SUPPLEMENT: 'SUPPLEMENT', SETTLED: 'SETTLED', DRAWN: 'DRAWN' });
let sessionCounter = 0;
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function requireThat(condition, message) { if (!condition) throw new Error(message); }
function distanceClockwise(from, to) { return (to - from + 4) % 4; }
function distanceCounterclockwise(from, to) { return (from - to + 4) % 4; }
function freshPlayer(seat, nickname, score) {
  return { seat, nickname, score: score || 0, hand: [], melds: [], selfDrawn: [], flyRecords: [], fourBaoRevealed: false };
}
function startRound(state, dealer) {
  state.roundId = state.sessionId + ':' + state.round;
  state.players = state.players.map(p => freshPlayer(p.seat, p.nickname, p.score));
  state.roundStartScores = state.players.map(p => p.score);
  state.dealer = dealer;
  state.phase = dealer === null ? PHASE.DEALER_ROLL : PHASE.OPEN_ROLL;
  state.currentSeat = dealer;
  state.dealerRoll = null; state.openRoll = null;
  state.wall = []; state.wallCoordinates = []; state.dealTrace = [];
  state.indicator = null; state.baoType = null; state.dealt = false;
  state.discards = []; state.response = null; state.lastDraw = null;
  state.discardCount = 0; state.eventSequence = 0;
  state.skyEligible = false; state.settlement = null;
}
function createGame(options) {
  const opts = options || {};
  const seed = String(opts.seed === undefined ? freshSeed() : opts.seed);
  validateRules(opts.rules || RULES);
  const state = {
    version: 1, seed, sessionId: opts.sessionId || 'local-' + Date.now() + '-' + (++sessionCounter), rng: seedValue(seed),
    rules: clone(opts.rules || RULES), round: 1, revision: 0, paused: false,
    players: (opts.names || ['我', '小竹', '阿万', '圆圆']).map((n, seat) => freshPlayer(seat, n, 0)),
    ledger: [], actionLog: []
  };
  requireThat(state.players.length === 4, '必须有四位玩家');
  state.initialNames = state.players.map(p => p.nickname);
  startRound(state, null);
  return state;
}

function transfer(state, lines, reference) {
  lines.forEach(line => {
    requireThat(Number.isInteger(line.amount) && line.amount > 0 && line.from !== line.to && state.players[line.from] && state.players[line.to], '非法账本转账');
    const entry = Object.assign({}, line, { id: state.sessionId + ':tx:' + state.ledger.length, roundId: state.roundId, reference });
    state.players[entry.from].score -= entry.amount;
    state.players[entry.to].score += entry.amount;
    state.ledger.push(entry);
  });
}
function payEachOther(state, seat, amount, reason, reference) {
  transfer(state, [0, 1, 2, 3].filter(s => s !== seat).map(from => ({ from, to: seat, amount, reason })), reference);
}
function handIdsOfType(player, type) { return player.hand.filter(id => tile(id).type === type); }
function removeHand(player, ids) {
  requireThat(new Set(ids).size === ids.length && ids.every(id => player.hand.includes(id)), '所选实体牌不在当前暗手中');
  ids.forEach(id => player.hand.splice(player.hand.indexOf(id), 1));
}
function combinations(items, n) {
  if (n === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), n - 1).map(rest => [item].concat(rest)));
}
function sameIds(a, b) { return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.slice().sort().join('|') === b.slice().sort().join('|'); }
function fourBaoAvailable(state, seat) {
  const p = state.players[seat];
  if (!p || p.fourBaoRevealed || state.baoType === null) return false;
  const ids = handIdsOfType(p, state.baoType);
  return ids.length === 4 && ids.every(id => p.selfDrawn.includes(id));
}
function ownWin(state, seat) {
  if (state.currentSeat !== seat || ![PHASE.DISCARD, PHASE.INITIAL].includes(state.phase)) return [];
  if (!state.skyEligible && (!state.lastDraw || state.lastDraw.seat !== seat)) return [];
  const p = state.players[seat];
  return evaluateHand({ hand: p.hand, melds: p.melds, baoType: state.baoType, rules:state.rules });
}
function responseOptions(state, seat) {
  const r = state.response;
  if (state.phase !== PHASE.RESPONSE || !r || r.fromSeat === seat || r.answers.some(a => a.seat === seat)) return [];
  const p = state.players[seat];
  const t = tile(r.tileId).type;
  const options = [];
  const candidates = evaluateHand({ hand: p.hand.concat(r.tileId), melds: p.melds, baoType: state.baoType, rules:state.rules });
  if (candidates.length) options.push({ type: 'RESPOND', choice: 'HU', label: '胡', candidates });
  const matches = handIdsOfType(p, t);
  combinations(matches, 2).forEach(tileIds => options.push({ type: 'RESPOND', choice: 'PONG', label: '碰', tileIds }));
  if (matches.length === 3) options.push({ type: 'RESPOND', choice: 'KONG', label: '直杠', tileIds: matches });
  chowOptions(p.hand, r.fromSeat, seat, r.tileId,state.rules).forEach(tileIds => options.push({ type: 'RESPOND', choice: 'CHOW', label: '吃', tileIds }));
  options.push({ type: 'RESPOND', choice: 'PASS', label: '过' });
  return options.map(o => Object.assign(o, { eventId: r.eventId, targetId: r.tileId }));
}
function legalActions(state, seat) {
  if (!Number.isInteger(seat) || seat < 0 || seat > 3 || state.paused || !state.dealt) return [];
  if (state.phase === PHASE.RESPONSE) return responseOptions(state, seat);
  if (![PHASE.DISCARD, PHASE.INITIAL].includes(state.phase) || state.currentSeat !== seat) return [];
  const p = state.players[seat];
  const actions = [];
  const candidates = ownWin(state, seat);
  if (candidates.length) actions.push({ type: 'HU', label: state.skyEligible ? '天胡' : '胡', candidates });
  if (fourBaoAvailable(state, seat)) actions.push({ type: 'REVEAL_FOUR', label: '亮四宝' });
  const counts = countsOf(p.hand);
  counts.forEach((n, type) => {
    if (n === 4) actions.push({ type: 'KONG', kind: 'CONCEALED_KONG', tileIds: handIdsOfType(p, type), label: '暗杠 ' + name(type) });
  });
  p.melds.filter(m => m.kind === 'PONG').forEach(m => {
    const type = tile(m.tiles[0]).type;
    handIdsOfType(p, type).forEach(id => actions.push({ type: 'KONG', kind: 'ADDED_KONG', meldId: m.id, tileIds: [id], label: '补杠 ' + name(type) }));
  });
  p.hand.forEach(tileId => actions.push({ type: 'DISCARD', tileId, label: '出 ' + name(tile(tileId).type) }));
  return actions;
}

function winningDescriptor(state, seat, discardId) {
  const p = state.players[seat];
  const hand = discardId ? p.hand.concat(discardId) : p.hand;
  const candidates = evaluateHand({ hand, melds: p.melds, baoType: state.baoType, rules:state.rules });
  requireThat(candidates.length > 0, '当前牌形不能胡');
  const beforeCount = discardId ? p.hand.length : state.lastDraw ? state.lastDraw.handSizeBefore : 13;
  return { seat, candidate: candidates[0], alternatives: candidates.map(c => ({ label: c.label, base: c.base, usesWild: c.usesWild })), singleWait: p.melds.length === 4 && beforeCount === 1, flyCount: flyCount(p) };
}
function nextDealerAfterWin(state, winners, discarder) {
  if (state.rules.dealerPolicy === RULES.dealerPolicy) return winners.length === 3 ? discarder : winners[0];
  return winners.includes(state.dealer) ? state.dealer : (state.dealer + 1) % 4;
}
function settleWin(state, seats, discarder, winningId, earth) {
  requireThat(!state.settlement, '本局已结算');
  const selfDraw = discarder === null;
  const special = selfDraw && state.skyEligible ? 'heaven' : earth ? 'earth' : null;
  const winners = seats.map(seat => winningDescriptor(state, seat, selfDraw ? null : winningId));
  const result = scoreWins({ dealer: state.dealer, discarder, winners, selfDraw, kongWin: selfDraw && state.lastDraw && state.lastDraw.kind === 'supplement', special });
  transfer(state, result.lines, 'win-' + state.roundId);
  if (!selfDraw) state.discards.find(d => d.id === winningId && d.active).winBy = seats;
  state.settlement = {
    kind: 'win', winners: seats, details: result.details, alternatives: winners.map(w => ({ seat: w.seat, choices: w.alternatives })),
    selfDraw, winningId, discarder, special, triple: result.triple,
    nextDealer: nextDealerAfterWin(state, seats, discarder),
    delta: state.players.map((p, i) => p.score - state.roundStartScores[i])
  };
  state.phase = PHASE.SETTLED; state.response = null;
}
function settleDraw(state) {
  requireThat(!state.settlement, '本局已结算');
  state.settlement = { kind: 'draw', winners: [], nextDealer: state.dealer, delta: state.players.map((p, i) => p.score - state.roundStartScores[i]), details: [] };
  state.phase = PHASE.DRAWN; state.response = null; state.lastDraw = null;
}
function recordBaoMeld(state, player, meld, ownedIds, count) {
  if (tile(meld.tiles[0]).type !== state.baoType || meld.kind === 'CONCEALED_KONG') return;
  const existing = player.flyRecords.find(r => r.meldId === meld.id);
  if (existing) { existing.count = count; existing.tileIds = ownedIds; }
  else player.flyRecords.push({ id: meld.id + ':bao', kind: 'meld', meldId: meld.id, tileIds: ownedIds, count });
}
function applyClaim(state, answer) {
  const r = state.response;
  const p = state.players[answer.seat];
  if (answer.choice === 'CHOW') requireThat(isLegalChow(p.hand, r.fromSeat, answer.seat, r.tileId, answer.tileIds,state.rules), '吃牌须用两张真实手牌与上家弃牌组成同色数字顺子、中发白或三种不同风牌');
  removeHand(p, answer.tileIds);
  const kind = answer.choice === 'CHOW' ? 'CHOW' : answer.choice === 'PONG' ? 'PONG' : 'EXPOSED_KONG';
  const meld = { id: r.eventId + ':meld', kind, tiles: answer.tileIds.concat(r.tileId), fromSeat: r.fromSeat, claimedId: r.tileId };
  p.melds.push(meld);
  const discard = state.discards.find(d => d.eventId === r.eventId);
  discard.active = false; discard.claimedBy = { seat: answer.seat, meldId: meld.id };
  if (kind !== 'CHOW') recordBaoMeld(state, p, meld, answer.tileIds, kind === 'PONG' ? 2 : 3);
  state.currentSeat = answer.seat; state.lastDraw = null; state.skyEligible = false;
  if (kind === 'EXPOSED_KONG') {
    payEachOther(state, answer.seat, RULES.exposedKongPerPayer, '明杠分', meld.id);
    if (tile(r.tileId).type === state.baoType) transfer(state, [{ from: r.fromSeat, to: answer.seat, amount: RULES.baoKongLiability, reason: '弃宝直杠责任分' }], meld.id);
    state.phase = PHASE.SUPPLEMENT;
  } else state.phase = PHASE.DISCARD;
  state.response = null;
}
function resolveResponses(state) {
  const r = state.response;
  requireThat(r.answers.length === 3, '必须收齐三家响应');
  const hu = r.answers.filter(a => a.choice === 'HU');
  if (hu.length) {
    const seats = hu.length === 3 ? hu.map(a => a.seat).sort((a, b) => distanceClockwise(r.fromSeat, a) - distanceClockwise(r.fromSeat, b)) : [hu.slice().sort((a, b) => distanceCounterclockwise(r.fromSeat, a.seat) - distanceCounterclockwise(r.fromSeat, b.seat))[0].seat];
    settleWin(state, seats, r.fromSeat, r.tileId, r.isDealerFirstDiscard);
    return;
  }
  const ranked = r.answers.filter(a => ['PONG', 'KONG', 'CHOW'].includes(a.choice)).sort((a, b) => (a.choice === 'CHOW' ? 1 : 0) - (b.choice === 'CHOW' ? 1 : 0) || distanceClockwise(r.fromSeat, a.seat) - distanceClockwise(r.fromSeat, b.seat));
  if (ranked.length) applyClaim(state, ranked[0]);
  else { state.currentSeat = (r.fromSeat + 1) % 4; state.phase = PHASE.DRAW; state.response = null; state.lastDraw = null; }
}

function mutate(state, action) {
  const seat = action.seat;
  if(action.type==='ADOPT_DRAGON_RULES'){
    requireThat(seat===null&&!state.rules.dragonChow,'当前牌局无需升级三元牌规则');
    if(!state.initialRules)state.initialRules=clone(state.rules);
    state.rules=clone(DRAGON_RULES);return;
  }
  if(action.type==='ADOPT_WIND_RULES'){
    requireThat(seat===null&&state.rules.dragonChow===true&&!state.rules.windChow,'当前牌局无需升级风牌规则');
    if(!state.initialRules)state.initialRules=clone(state.rules);
    state.rules=clone(WIND_RULES);return;
  }
  if(action.type==='ADOPT_DEALER_RULES'){
    requireThat(seat===null&&state.rules.windChow===true&&state.rules.dealerPolicy!==RULES.dealerPolicy,'当前牌局无需升级接庄规则');
    if(!state.initialRules)state.initialRules=clone(state.rules);
    state.rules=clone(DEALER_RULES);
    // A live save may be waiting at the result screen; only its upcoming dealer changes.
    if(state.settlement)state.settlement.nextDealer=state.settlement.kind==='draw'?state.dealer:
      nextDealerAfterWin(state,state.settlement.winners,state.settlement.discarder);
    return;
  }
  if(action.type==='ADOPT_SEVEN_PAIRS_RULES'){
    requireThat(seat===null&&state.rules.dealerPolicy===RULES.dealerPolicy&&!state.rules.sevenPairs,'当前牌局无需升级七小对规则');
    if(!state.initialRules)state.initialRules=clone(state.rules);
    state.rules=clone(RULES);return;
  }
  if (action.type === 'PAUSE' || action.type === 'RESUME') {
    requireThat(seat === 0, '仅真人可暂停或继续');
    requireThat(state.paused === (action.type === 'RESUME'), '暂停状态已变化');
    state.paused = action.type === 'PAUSE'; return;
  }
  requireThat(!state.paused, '牌局已暂停');
  if (action.type === 'NEXT_ROUND') {
    requireThat(seat === 0 && [PHASE.SETTLED, PHASE.DRAWN].includes(state.phase), '尚不能开始下一局');
    const dealer = state.settlement.nextDealer; state.round++; startRound(state, dealer); return;
  }
  const random = () => randomFromState(state);
  if (['ROLL_DEALER', 'ROLL_OPEN', 'DEAL', 'BEGIN', 'DRAW', 'SUPPLEMENT'].includes(action.type)) {
    requireThat(seat === null, '流程动作必须由系统发起');
    const expected = { ROLL_DEALER: PHASE.DEALER_ROLL, ROLL_OPEN: PHASE.OPEN_ROLL, DEAL: PHASE.DEAL, BEGIN: PHASE.INITIAL, DRAW: PHASE.DRAW, SUPPLEMENT: PHASE.SUPPLEMENT }[action.type];
    requireThat(state.phase === expected, '流程阶段不匹配');
    if (action.type === 'ROLL_DEALER') {
      const rollerSeat = Math.floor(random() * 4); const dice = rollDice(random);
      state.dealer = targetSeat(rollerSeat, dice); state.currentSeat = state.dealer;
      state.dealerRoll = { rollerSeat, dice, targetSeat: state.dealer }; state.phase = PHASE.OPEN_ROLL;
    } else if (action.type === 'ROLL_OPEN') {
      const dice = rollDice(random);
      state.openRoll = { rollerSeat: state.dealer, dice, targetSeat: targetSeat(state.dealer, dice), skippedStacks: Math.min(dice[0], dice[1]) }; state.phase = PHASE.DEAL;
    } else if (action.type === 'DEAL') {
      const wall = buildWall(state.dealer, state.openRoll.dice, random);
      const dealt = deal(wall.order, state.dealer);
      state.wallCoordinates = wall.coordinates; state.dealTrace = dealt.trace; state.wall = dealt.remaining;
      state.indicator = dealt.indicator; state.baoType = dealt.baoType;
      state.players.forEach((p, i) => { p.hand = dealt.hands[i]; p.selfDrawn = p.hand.slice(); });
      state.dealt = true; state.skyEligible = true;
      state.lastDraw = { seat: state.dealer, tileId: state.players[state.dealer].hand.slice(-1)[0], kind: 'deal', handSizeBefore: 13 };
      state.phase = PHASE.INITIAL;
    } else if (action.type === 'BEGIN') state.phase = PHASE.DISCARD;
    else {
      if (state.wall.length <= RULES.reservedTiles) { settleDraw(state); return; }
      const p = state.players[state.currentSeat];
      const handSizeBefore = p.hand.length;
      const id = action.type === 'DRAW' ? state.wall.shift() : state.wall.pop();
      p.hand.push(id); p.selfDrawn.push(id);
      state.lastDraw = { seat: state.currentSeat, tileId: id, handSizeBefore, kind: action.type === 'DRAW' ? 'normal' : 'supplement' };
      state.skyEligible = false; state.phase = PHASE.DISCARD;
    }
    return;
  }
  requireThat(Number.isInteger(seat) && seat >= 0 && seat <= 3, '无效操作座位');
  if (action.type === 'RESPOND') {
    const r = state.response;
    requireThat(state.phase === PHASE.RESPONSE && r && action.eventId === r.eventId && action.targetId === r.tileId, '响应事件已过期或目标弃牌不匹配');
    if (action.choice === 'CHOW') requireThat(isLegalChow(state.players[seat].hand, r.fromSeat, seat, r.tileId, action.tileIds,state.rules), '吃牌须用两张真实手牌与上家弃牌组成同色数字顺子、中发白或三种不同风牌');
    const option = responseOptions(state, seat).find(o => o.choice === action.choice && (!o.tileIds || sameIds(o.tileIds, action.tileIds)));
    requireThat(option, '不合法或重复的响应');
    r.answers.push({ seat, choice: action.choice, tileIds: option.tileIds || [] });
    if (r.answers.length === 3) resolveResponses(state);
    return;
  }
  requireThat([PHASE.DISCARD, PHASE.INITIAL].includes(state.phase) && state.currentSeat === seat, '尚未轮到该玩家操作');
  const player = state.players[seat];
  if (action.type === 'HU') {
    requireThat(ownWin(state, seat).length > 0, '当前不能自摸胡');
    settleWin(state, [seat], null, state.lastDraw && state.lastDraw.tileId, false);
  } else if (action.type === 'REVEAL_FOUR') {
    requireThat(fourBaoAvailable(state, seat), '四宝来源、持有数量或领取状态不满足');
    player.fourBaoRevealed = true;
    payEachOther(state, seat, RULES.fourBaoPerPayer, '亮四宝奖励', state.roundId + ':four:' + seat);
  } else if (action.type === 'KONG') {
    const option = legalActions(state, seat).find(o => o.type === 'KONG' && o.kind === action.kind && o.meldId === action.meldId && sameIds(o.tileIds, action.tileIds));
    requireThat(option, '非法杠牌实体、数量或目标牌组');
    removeHand(player, option.tileIds);
    let meld;
    if (option.kind === 'ADDED_KONG') {
      meld = player.melds.find(m => m.id === option.meldId);
      meld.kind = 'ADDED_KONG'; meld.tiles.push(option.tileIds[0]);
      const owned = meld.tiles.filter(id => id !== meld.claimedId);
      recordBaoMeld(state, player, meld, owned, 3);
    } else {
      meld = { id: state.roundId + ':dark:' + (++state.eventSequence), kind: 'CONCEALED_KONG', tiles: option.tileIds, fromSeat: seat, claimedId: null };
      player.melds.push(meld);
    }
    payEachOther(state, seat, option.kind === 'CONCEALED_KONG' ? RULES.concealedKongPerPayer : RULES.exposedKongPerPayer, option.kind === 'CONCEALED_KONG' ? '暗杠分' : '明杠分', meld.id);
    state.phase = PHASE.SUPPLEMENT; state.lastDraw = null; state.skyEligible = false;
  } else if (action.type === 'DISCARD') {
    requireThat(typeof action.tileId === 'string' && player.hand.includes(action.tileId), '只能打出当前手中的实体牌');
    removeHand(player, [action.tileId]);
    const eventId = state.roundId + ':discard:' + (++state.eventSequence);
    if (tile(action.tileId).type === state.baoType) player.flyRecords.push({ id: eventId + ':fly', kind: 'discard', tileIds: [action.tileId], count: 1 });
    state.discards.push({ id: action.tileId, seat, eventId, active: true, claimedBy: null, winBy: [] });
    state.response = { eventId, tileId: action.tileId, fromSeat: seat, answers: [], isDealerFirstDiscard: state.discardCount === 0 && seat === state.dealer };
    state.discardCount++; state.skyEligible = false; state.lastDraw = null; state.phase = PHASE.RESPONSE;
  } else throw new Error('未知动作：' + action.type);
}

function makeAction(state, type, seat, payload) {
  return Object.assign({}, payload || {}, { type, seat, roundId: state.roundId, revision: state.revision, actionId: state.roundId + ':a:' + state.revision + ':' + seat + ':' + type });
}
function dispatch(state, action) {
  try {
    requireThat(action && typeof action.actionId === 'string' && action.actionId.length > 0 && action.roundId === state.roundId && action.revision === state.revision, '动作已过期，请使用最新牌局状态');
    requireThat(!state.actionLog.some(a => a.actionId === action.actionId), '重复动作');
    const next = clone(state);
    mutate(next, action);
    next.revision++;
    next.actionLog.push(clone(action));
    assertState(next);
    return { ok: true, state: next };
  } catch (error) { return { ok: false, state, error: error.message }; }
}

function assertState(state) {
  requireThat(state.version === 1 && state.players.length === 4 && Object.values(PHASE).includes(state.phase), '存档结构无效');
  validateRules(state.rules);
  if(state.initialRules)validateRules(state.initialRules);
  requireThat(state.revision === state.actionLog.length, '动作日志与版本不一致');
  const balances = [0, 0, 0, 0]; const ledgerIds = new Set();
  state.ledger.forEach(line => {
    requireThat(!ledgerIds.has(line.id) && Number.isInteger(line.amount) && line.amount > 0 && line.from !== line.to && balances[line.from] !== undefined && balances[line.to] !== undefined, '账本无效或重复');
    ledgerIds.add(line.id); balances[line.from] -= line.amount; balances[line.to] += line.amount;
  });
  requireThat(state.players.every((p, i) => p.seat === i && Number.isSafeInteger(p.score) && p.score === balances[i]), '积分不守恒或账本不一致');
  if (!state.dealt) return true;
  requireThat(state.baoType >= 0 && state.baoType < 34, '宝牌无效');
  const locations = state.wall.concat(state.indicator);
  state.players.forEach(p => {
    locations.push(...p.hand);
    p.melds.forEach(m => {
      if (m.kind === 'CHOW') requireThat(m.fromSeat === (p.seat + 3) % 4 && isSequence(m.tiles.map(id => tile(id).type),state.rules), '吃牌副露须来自上家且为真实数字顺子或中发白');
      locations.push(...m.tiles);
    });
    const extra = p.seat === state.currentSeat && ([PHASE.INITIAL, PHASE.DISCARD].includes(state.phase) || (state.phase === PHASE.SETTLED && state.settlement.selfDraw)) ? 1 : 0;
    requireThat(p.hand.length === 13 - 3 * p.melds.length + extra, '玩家' + p.seat + '暗手张数不符：' + p.hand.length);
    requireThat(flyCount(p) >= 0 && flyCount(p) <= 4, '飞宝实体计数超过四张');
    const records = p.flyRecords.flatMap(r => r.tileIds);
    requireThat(new Set(records).size === records.length && records.every(id => tile(id).type === state.baoType), '重复或非法飞宝计数');
  });
  state.discards.forEach(d => {
    if (d.active) locations.push(d.id);
    else requireThat(d.claimedBy && state.players[d.claimedBy.seat].melds.some(m => m.id === d.claimedBy.meldId && m.tiles.includes(d.id)), '弃牌认领关系无效');
  });
  requireThat(locations.length === 136 && new Set(locations).size === 136 && locations.every(id => TILES.some(t => t.id === id)), '136张实体牌不守恒或位置重复');
  requireThat(state.wallCoordinates.length === 136 && new Set(state.wallCoordinates.map(c => c.id)).size === 136, '牌墙坐标映射无效');
  if (state.phase === PHASE.RESPONSE) requireThat(state.response && new Set(state.response.answers.map(a => a.seat)).size === state.response.answers.length && state.response.answers.every(a => a.seat !== state.response.fromSeat), '响应状态无效');
  return true;
}

// 白名单视图：不传种子、RNG、动作日志、完整坐标、别家暗手或剩余牌墙实体。
function getPlayerView(state, seat) {
  requireThat(Number.isInteger(seat) && seat >= 0 && seat < 4, '视图座位无效');
  return clone({
    roundId: state.roundId, revision: state.revision, seat, phase: state.phase, paused: state.paused,
    dealer: state.dealer, currentSeat: state.currentSeat, baoType: state.baoType, indicator: state.indicator, wallRemaining: state.wall.length, rules:state.rules,
    players: state.players.map(p => ({ seat: p.seat, nickname: p.nickname, score: p.score, handCount: p.hand.length, melds: p.melds, flyCount: flyCount(p), fourBaoRevealed: p.fourBaoRevealed })),
    hand: state.players[seat].hand.map(id => ({ id, type: tile(id).type })),
    discards: state.discards,
    response: state.response ? { eventId: state.response.eventId, tileId: state.response.tileId, fromSeat: state.response.fromSeat, responded: state.response.answers.map(a => a.seat) } : null,
    lastDraw: state.lastDraw && state.lastDraw.seat === seat ? state.lastDraw : null,
    legal: legalActions(state, seat)
  });
}
function serialize(state) {
  assertState(state);
  const payload = JSON.stringify(state);
  return JSON.stringify({ format: 1, checksum: seedValue(payload), payload });
}
function restore(serialized) {
  const envelope = JSON.parse(serialized);
  requireThat(envelope.format === 1 && seedValue(envelope.payload) === envelope.checksum, '存档损坏或格式不支持');
  const state = JSON.parse(envelope.payload); assertState(state); return state;
}
function replay(record) {
  let state = createGame({ seed: record.seed, sessionId: record.sessionId, names: record.names,rules:record.rules||LEGACY_RULES });
  record.actions.forEach(action => { const result = dispatch(state, action); requireThat(result.ok, '回放失败：' + result.error); state = result.state; });
  return state;
}
function replayRecord(state) { return { version: 1, seed: state.seed, sessionId: state.sessionId, names: state.initialNames,rules:clone(state.initialRules||state.rules), actions: clone(state.actionLog) }; }

function adoptRules(state){
 let current=state;
 for(const [flag,type] of [['dragonChow','ADOPT_DRAGON_RULES'],['windChow','ADOPT_WIND_RULES'],['dealerPolicy','ADOPT_DEALER_RULES'],['sevenPairs','ADOPT_SEVEN_PAIRS_RULES']]){
  if(flag==='dealerPolicy'?current.rules[flag]===RULES.dealerPolicy:current.rules[flag])continue;
  const result=dispatch(current,makeAction(current,type,null));requireThat(result.ok,result.error);current=result.state;
 }
 return current;
}
module.exports = { adoptRules, PHASE, createGame, dispatch, makeAction, legalActions, responseOptions, getPlayerView, assertState, serialize, restore, replay, replayRecord, fourBaoAvailable, distanceClockwise, distanceCounterclockwise };
