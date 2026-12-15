import { projectLegacyView, projectLegacyEvents, publicCard } from './public-events.js';
import { wallSize } from '../game3d/wall-layout.js';

const stride = 16;
export const visualVersion = revision => revision * stride + stride - 1;

export function project(state, view) {
  const turn = view.ended ? null : view.phase === 'RESPONSE'
    ? (view.response?.waiting.includes(0) ? 0 : view.response?.waiting[0] ?? null)
    : state.currentSeat;
  return {
    ...projectLegacyView(view, { roundId: state.roundId, revision: visualVersion(state.revision), turn }),
    engineRevision: state.revision,
    roundText: '第 ' + state.round + ' 局',
    dealer: state.dealer,
    players: view.players.map(({ seat, nickname, score, dealer, active }) => ({ seat, nickname, score, dealer, active })),
    dice: state.dealt ? null : view.dice,
    winningId: view.review?.winningCard?.id ?? null,
    winningGroups: state.settlement?.details.map(({ seat, candidate }) => ({
      seat, groups: candidate.groups.map(group => group.cards.map(card => card.id)),
    })) ?? [],
    wallHead: state.dealt ? wallSize - view.wallRemaining -
      state.actionLog.filter(action => action.roundId === state.roundId && action.type === 'SUPPLEMENT').length : 0,
  };
}

export function presentationBatches(api, previous, next, options) {
  const goal = project(next, api.buildView(next, options.sorted));
  const action = next.actionLog.at(-1);
  const events = projectLegacyEvents(api.publicFeedback(previous, next));
  for (const event of events) {
    if (event.seat === 0 && event.type === 'DISCARD') {
      event.face = goal.rivers[0].find(card => card.id === event.tileId)?.face;
    }
    if (event.type === 'HU') event.winners = [...next.settlement.winners];
  }
  const batches = [];
  let step = 0;
  function push(items, snapshot = goal) {
    const revision = next.revision * stride + step++;
    batches.push({
      opening: ['ROLL_DEALER', 'ROLL_OPEN', 'DEAL'].includes(action.type),
      snapshot: { ...snapshot, revision },
      events: items.map(item => ({
        seat: null, demo: false, ...item, roundId: next.roundId, revision, engineRevision: next.revision,
        eventId: item.eventId || action.actionId + ':view:' + item.type + ':' + step,
        source: item.eventId ? 'public-feedback' : 'presentation',
      })),
    });
  }
  if (action.type === 'ROLL_DEALER' || action.type === 'ROLL_OPEN') {
    const roll = action.type === 'ROLL_DEALER' ? next.dealerRoll : next.openRoll;
    push([{ type: 'DICE', seat: roll.rollerSeat, dice: [...roll.dice],
      phase: action.type === 'ROLL_DEALER' ? '定庄' : '开牌' }]);
  } else if (action.type === 'DEAL' && events.some(event => event.type === 'DEAL')) {
    const actualOrder = project(next, api.buildView(next, false));
    const wall = { ...project(previous, api.buildView(previous, false)), remaining: wallSize,
      engineRevision: next.revision, dealer: goal.dealer, players: goal.players, dice: null, wall: wallSize };
    push(events.filter(event => event.type === 'SHUFFLE'), { ...wall, wallPose: 'shuffle' });
    push([{ type: 'STACK' }], { ...wall, wallPose: 'stack' });
    push(events.filter(event => event.type === 'DEAL'), { ...actualOrder, bao: null, indicator: null,
      wall: actualOrder.wall + 1, remaining: actualOrder.remaining + 1, wallHead: actualOrder.wallHead - 1 });
    push([{ type: 'REVEAL_BAO' }], { ...actualOrder });
    if (options.sorted) push([{ type: 'SORT', seat: 0 }]);
  } else if (events.length) {
    if (events.some(event => event.type === 'FOUR_BAO')) {
      for (const event of events.filter(event => event.type === 'FOUR_BAO')) {
        event.publicCards = event.seat === 0
          ? api.buildView(next, false).hand.filter(card => card.isBao).map(publicCard) : [];
      }
    }
    // Show the committed end state for all linked cues (including multi-winner ends).
    push(events);
  }
  if (batches.length) {
    const last = batches.at(-1);
    last.snapshot = goal;
    last.events = last.events.map(event => ({ ...event, revision: goal.revision }));
  }
  return { goal, batches };
}
