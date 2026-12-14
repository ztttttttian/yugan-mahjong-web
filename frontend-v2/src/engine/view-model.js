'use strict';
const { face, sortIds, name } = require('./tiles');
const { legalActions, makeAction } = require('./game');
const { flyCount } = require('../../../web/src/engine/scoring.js');
const {waitingTiles}=require('./ting');
const meldNames = { CHOW: '吃', PONG: '碰', EXPOSED_KONG: '明杠', ADDED_KONG: '补杠', CONCEALED_KONG: '暗杠' };
function meldView(m,ownerSeat) { return { id: m.id, label: meldNames[m.kind], cards: sortIds(m.tiles).map(face), ownerSeat,fromSeat: m.fromSeat, claimedId: m.claimedId }; }
function reviewView(state) {
  const s = state.settlement;
  if (!s) return null;
  return {
    title: s.kind === 'draw' ? '本局流局' : s.triple ? '一炮三响' : s.special === 'heaven' ? '天胡' : s.special === 'earth' ? '地胡' : s.selfDraw ? '自摸胡牌' : '点炮胡牌',
    subtitle: s.kind === 'draw' ? '牌墙已空，杠分和已领取的奖励保留。' : s.winners.map(i => state.players[i].nickname).join('、') + '胡牌' + (s.selfDraw ? '' : '，' + state.players[s.discarder].nickname + '点炮') + '。',
    kind: s.kind, winningCard: s.winningId ? face(s.winningId) : null, selfDraw: s.selfDraw,
    discarder: s.discarder, winners: s.winners, nextDealer: state.players[s.nextDealer].nickname,
    players: state.players.map(p => ({ seat: p.seat, nickname: p.nickname, dealer: p.seat === state.dealer,
      hand: sortIds(p.hand).map(face), melds: p.melds.map(m=>meldView(m,p.seat)), score: p.score, delta: s.delta[p.seat],
      winner: s.winners.includes(p.seat), discarder: s.kind === 'win' && !s.selfDraw && s.discarder === p.seat,
      // 点炮牌保留在弃牌区；展示为来源引用，不伪造为赢家暗手中的第二张实体。
      incoming: s.kind === 'win' && !s.selfDraw && s.winners.includes(p.seat) ? face(s.winningId) : null
    })),
    details: s.details.map(d => ({ seat: d.seat, nickname: state.players[d.seat].nickname, label: d.candidate.label,
      base: d.candidate.base, usesWild: d.candidate.usesWild, fly: d.flyCount,
      singleWait: d.singleWait, kongWin: d.kongWin, special: d.special,
      groups: d.candidate.groups.map(g => ({ kind: g.kind, cards: g.cards.map(c => ({ ...face(c.id), asType: c.asType, wild: c.wild })) })),
      open: d.candidate.openMelds.map(m=>meldView(m,d.seat)),
      substitutions: d.candidate.substitutions.map(c => ({ ...c, from: name(c.fromType), to: name(c.toType) }))
    })),
    lines: state.ledger.filter(l => l.roundId === state.roundId).map(l => ({ id: l.id, from: state.players[l.from].nickname,
      to: state.players[l.to].nickname, fromSeat:l.from, toSeat:l.to, amount: l.amount, reason: l.reason,
      formula: l.factors ? l.factors.base + ' × 胡' + l.factors.win + ' × 庄' + l.factors.dealer + ' × 杠开' + l.factors.kong + ' × 单吊' + l.factors.single : null
    }))
  };
}
function buildView(state, sorted = true, selectedId = null) {
  const legal = legalActions(state, 0);
  const ended = !!state.settlement;
  const groups = new Map();
  legal.filter(a => a.type !== 'DISCARD').forEach(option => {
    const group = option.choice || option.type;
    if (!groups.has(group)) groups.set(group, []);
    let ids = (option.tileIds || []).slice();
    if (option.kind === 'ADDED_KONG') ids = state.players[0].melds.find(m => m.id === option.meldId).tiles.concat(ids);
    if (option.targetId) ids.push(option.targetId);
    const key = (option.kind || '') + ':' + ids.map(id => face(id).type).sort((a,b) => a-b).join(',');
    if (groups.get(group).some(e => e.key === key)) return;
    groups.get(group).push({ key, label: option.label, owned: (option.tileIds || []).map(face), target: option.targetId ? face(option.targetId) : null,
      cards: sortIds(ids).map(face), action: makeAction(state, option.type, 0, option) });
  });
  const players = state.players.map(p => ({ seat: p.seat, nickname: p.nickname, score: p.score, dealer: p.seat === state.dealer,
    active: !ended && !state.paused && (state.currentSeat === p.seat && ['INITIAL', 'DRAW', 'SUPPLEMENT', 'DISCARD'].includes(state.phase) || state.response && state.response.fromSeat!==p.seat && !state.response.answers.some(a=>a.seat===p.seat)),
    handCount: p.hand.length, hand: p.seat === 0 || ended ? sortIds(p.hand).map(face) : [],
    melds: p.melds.map(m=>meldView(m,p.seat)), fly: flyCount(p), delta: ended ? state.settlement.delta[p.seat] : null
  }));
  const drawnId = state.lastDraw && state.lastDraw.seat === 0 ? state.lastDraw.tileId : null;
  let hand = sorted ? sortIds(state.players[0].hand) : state.players[0].hand.slice();
  if (sorted && drawnId && hand.includes(drawnId)) hand = hand.filter(id => id !== drawnId).concat(drawnId);
  const latest = state.discards[state.discards.length - 1];
  const rivers = state.players.map(p => ({ seat: p.seat, cards: state.discards.filter(d => d.seat === p.seat && d.active).map(d => ({ ...face(d.id), latest: latest?.eventId === d.eventId, won: d.winBy.length > 0 })) }));
  const canDiscard = legal.some(a => a.type === 'DISCARD');
  const meaningful = [...groups.keys()].filter(g => g !== 'PASS');
  const phaseLabels = { DEALER_ROLL: '掷骰定庄', OPEN_ROLL: '庄家开牌', DEAL: '正在发牌', INITIAL: '起手判断', DRAW: '正在摸牌', SUPPLEMENT: '杠后补牌' };
  let status = ended ? '四家已亮牌，请核对后进入下一局' : state.paused ? '对局已暂停' : canDiscard ? (selectedId ? '已选' + face(selectedId).label : '轮到你出牌') : state.phase === 'RESPONSE' ? (meaningful.length ? '你可以' + meaningful.map(g => ({ CHOW:'吃', PONG:'碰', KONG:'杠', HU:'胡' }[g] || g)).join('、') : '其他玩家正在选择') : phaseLabels[state.phase] || (players[state.currentSeat]?.nickname + '正在思考');
  return { round: state.round, phase: state.phase, paused: state.paused, ended, canDiscard, status, players, groups,
    waits:!ended&&state.dealt?waitingTiles({hand:state.players[0].hand,melds:state.players[0].melds,baoType:state.baoType,rules:state.rules}):[],
    wallRemaining: state.wall.length, baoType: state.baoType, indicator: state.indicator ? face(state.indicator) : null,
    hand: hand.map(id => ({ ...face(id), selected: id === selectedId, drawn: id === drawnId,
      isBao: face(id).type === state.baoType, fresh: id === drawnId && face(id).type === state.baoType && state.lastDraw.kind !== 'deal' })),
    rivers, latest: latest?.active ? { ...face(latest.id), seat: latest.seat, won: latest.winBy.length > 0 } : null,
    response: state.response ? { seat: state.response.fromSeat, target: face(state.response.tileId), waiting: [0,1,2,3].filter(i => i !== state.response.fromSeat && !state.response.answers.some(a=>a.seat === i)) } : null,
    review: reviewView(state), dice: (state.openRoll || state.dealerRoll)?.dice || null
  };
}
module.exports = { buildView, reviewView };
