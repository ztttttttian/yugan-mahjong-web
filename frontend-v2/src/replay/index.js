import { checkReplay, validDecisions } from './archive.js';
import { project, presentationBatches } from '../adapters/engine-presentation.js';
import { projectLegacyEvents, publicCard } from '../adapters/public-events.js';
import { roundReview } from '../adapters/round-review.js';
import { adviceInput, analyzeDiscards } from '../adapters/discard-advice.js';

const interval = 16;
export const actionNames = {
  OPEN:'开局', ROLL_DEALER:'定庄', ROLL_OPEN:'开牌', DEAL:'发牌 / 揭宝', BEGIN:'开始行动',
  DRAW:'摸牌', SUPPLEMENT:'杠后补牌', DISCARD:'出牌', RESPOND:'响应', PASS:'过',
  CHOW:'吃', PONG:'碰', KONG:'杠', EXPOSED_KONG:'明杠', CONCEALED_KONG:'暗杠', ADDED_KONG:'补杠',
  HU:'胡', SELF_DRAW:'自摸', DRAWN:'流局', FLY_BAO:'飞宝', FOUR_BAO:'亮四宝', REVEAL_FOUR:'亮四宝',
  PAUSE:'暂停', RESUME:'继续', SETTLE:'结算',
};
const keyTypes = new Set(['DEAL','CHOW','PONG','EXPOSED_KONG','CONCEALED_KONG','ADDED_KONG','HU','SELF_DRAW','DRAWN','FLY_BAO','FOUR_BAO']);

export function createReplayIndex(api, record) {
  const start = performance.now();
  const { game } = api;
  const input = checkReplay(record.replay);
  const trace = validDecisions(record);
  const checkpoints = new Map();
  const rows = [];
  let state = game.createGame({ seed: input.seed, sessionId: input.sessionId, names: input.names,rules:input.rules||api.LEGACY_RULES });
  let offset;
  function add(item, accepted, events = []) {
    const step = rows.length;
    if (step % interval === 0) checkpoints.set(step, item);
    rows.push({ step, revision: item.revision, seat: accepted?.seat ?? null, type: accepted?.type ?? 'OPEN',
      choice: accepted?.choice, actionId: accepted?.actionId, wall: item.wall.length,
      scores: item.players.map(player => player.score), trace: accepted ? trace.get(accepted.revision) : undefined,
      events: events.map(({ type, seat, eventId, label }) =>
        ({ type: type === 'HU' && label === '自摸' ? 'SELF_DRAW' : type, seat, eventId })) });
  }
  if (state.roundId === record.roundId) { offset = 0; add(state); }
  for (const action of input.actions) {
    const next = game.dispatch(state, action);
    if (!next.ok) throw Error('第 ' + (action.revision + 1) + ' 个动作无法恢复：' + next.error);
    if (next.state.roundId === record.roundId) {
      if (offset === undefined) { offset = next.state.revision; add(next.state); }
      else add(next.state, action, api.publicFeedback(state, next.state));
    }
    state = next.state;
  }
  if (!state.settlement || state.roundId !== record.roundId || offset === undefined) throw Error('仅可导入具有真实终局的棋谱。');
  if (record.final && game.serialize(state) !== record.final) throw Error('动作复演与原始终局不一致。');
  const final = state;
  const result = roundReview(final, api.buildView(final));
  checkpoints.set(rows.length - 1, final);
  function stateAt(step) {
    if (!Number.isInteger(step) || step < 0 || step >= rows.length) throw Error('复盘步骤超出范围。');
    if (checkpoints.has(step)) return checkpoints.get(step);
    const at = Math.floor(step / interval) * interval;
    let cursor = checkpoints.get(at);
    for (let i = at; i < step; i++) cursor = game.dispatch(cursor, input.actions[offset + i]).state;
    return cursor;
  }
  const landmarks = [{ step: 0, type: 'OPEN', seat: null }, ...rows.flatMap(row => row.events
    .filter(event => keyTypes.has(event.type)).map(event => ({ step: row.step, ...event })))];
  return { rows, landmarks, result, stateAt, final: game.serialize(final), offset,
    metrics: { checkpoints: checkpoints.size, buildMs: performance.now() - start, steps: rows.length - 1 } };
}

export function replaySnapshot(api, state, perspective = 0) {
  const base = project(state, api.buildView(state));
  if (perspective === 0) return { ...base, canDiscard: false };
  const global = perspective === 'all';
  const ownSeat = global ? 0 : perspective;
  const order = [0,1,2,3].map(index => (ownSeat + index) % 4);
  const drawn = state.lastDraw?.seat === ownSeat ? state.lastDraw.tileId : null;
  const cards = player => player.hand.map(id => publicCard(api.tile(id)));
  const own = cards(state.players[ownSeat]).sort((a,b) => a.id.localeCompare(b.id));
  const at = own.findIndex(card => card.id === drawn);
  if (at >= 0) own.push(own.splice(at, 1)[0]);
  const relative = seat => seat === null || seat === undefined ? null : (seat - ownSeat + 4) % 4;
  return { ...base, canDiscard: false, own, drawnId: drawn, turn: relative(base.turn), dealer: relative(base.dealer),
    counts: order.map((seat,index) => index ? state.players[seat].hand.length : 0),
    winningGroups: base.winningGroups.map(proof => ({ ...proof, seat: relative(proof.seat) })),
    players: order.map(seat => base.players[seat]), rivers: order.map(seat => base.rivers[seat]),
    revealed: order.map((seat,index) => index && (global || state.settlement) ? cards(state.players[seat]) : []),
    melds: order.map(seat => state.players[seat].melds.map(group =>
      group.kind === 'CONCEALED_KONG' && seat !== ownSeat && !global && !state.settlement ? { hidden:true, count:4 } :
        { id:group.id, claimedId:group.claimedId, cards:group.tiles.map(id => publicCard(api.tile(id))) })),
  };
}

export function decisionAt(api, index, step, showHand = false, calculate = false) {
  const row = index.rows[step];
  if (!row?.actionId || ![1,2,3].includes(row.seat)) return null;
  const post = index.stateAt(step);
  const action = post.actionLog[row.revision - 1];
  const before = index.stateAt(step - 1);
  const view = api.game.getPlayerView(before, row.seat);
  const decision = {
    trace: row.trace ?? null, seat: row.seat, type: action.choice ?? action.type, automatic: Boolean(action.automatic),
    card: action.tileId && action.type === 'DISCARD' ? publicCard(api.tile(action.tileId)) : null,
    before: { revision: before.revision, remaining: before.wall.length, score: before.players[row.seat].score },
    after: { revision: post.revision, remaining: post.wall.length, score: post.players[row.seat].score },
  };
  if (!showHand) return decision;
  decision.hand = view.hand.map(publicCard);
  decision.legal = view.legal.map(option => ({ label: option.label, type: option.choice ?? option.type,
    cards: (option.tileId ? [option.tileId] : option.tileIds ?? []).map(id => publicCard(api.tile(id))) }));
  if (calculate && action.type === 'DISCARD') {
    const input = adviceInput(api.visibleAdviceView(before, row.seat));
    decision.analysis = analyzeDiscards(input, api.rank);
    decision.labDraft = { hand: input.hand.map(card => card.type), bao: input.baoType,
      discards: input.discards.map(card => api.tile(card.id).type),
      melds: input.players.flatMap(player => player.melds.filter(meld => meld.tiles.length).map(meld => ({
        seat: (player.seat - row.seat + 4) % 4, kind: meld.kind, types: meld.tiles.map(id => api.tile(id).type),
      }))) };
  }
  return decision;
}

export function stepPresentation(api, index, step) {
  const result = presentationBatches(api, index.stateAt(step - 1), index.stateAt(step), { sorted: true });
  return result.batches.map(batch => ({ ...batch, snapshot: { ...batch.snapshot, canDiscard: false } }));
}

export function shapeSeries(api, index, seat) {
  return index.rows.map(row => {
    if (row.type !== 'DISCARD' || row.seat !== seat) return null;
    const state = index.stateAt(row.step);
    const { hand, melds } = state.players[seat];
    const result = api.routeShanten(api.countsOf(hand), melds, state.baoType,state.rules?.dragonSequence===true,state.rules?.windSequence===true,state.rules?.sevenPairs===true);
    return ['normal','triplets','scattered'].map(key => Number.isFinite(result[key]) ? result[key] : null);
  });
}
