// The legacy view numbers tiles in Sou, Man, Pin order.
const faces = ['Sou', 'Man', 'Pin'].flatMap(suit =>
  Array.from({ length: 9 }, (_, index) => suit + (index + 1)))
  .concat('Ton', 'Nan', 'Shaa', 'Pei', 'Chun', 'Hatsu', 'Haku');
const labels = {
  OPEN: '开局', DICE: '掷骰', SHUFFLE: '洗牌', STACK: '码牌', DEAL: '发牌',
  REVEAL_BAO: '揭宝', SORT: '理牌', DRAW: '摸牌', DRAW_BAO: '摸到宝', DISCARD: '出牌',
  CHOW: '吃', PONG: '碰', EXPOSED_KONG: '明杠', CONCEALED_KONG: '暗杠', ADDED_KONG: '补杠',
  HU: '胡', FOUR_BAO: '四宝', FLY_BAO: '飞宝', DRAWN: '流局', SETTLE: '结算', PREPARE: '',
};
const visualSteps = new Set(['DICE', 'STACK', 'REVEAL_BAO', 'SORT', 'PREPARE']);
export const eventLabel = event => event.type === 'HU' && event.selfDraw ? '自摸' : labels[event.type];
export const claimTypes = ['CHOW', 'PONG', 'EXPOSED_KONG', 'CONCEALED_KONG', 'ADDED_KONG'];
export const faceOfType = type => faces[type];

export function publicCard({ id, type }) {
  if (typeof id !== 'string' || !faces[type]) throw new Error('Invalid public tile');
  return { id, face: faces[type] };
}

// Only invoke with buildView output and its separately supplied session envelope.
export function projectLegacyView(view, { roundId, revision, turn = null }) {
  if (view.players.length !== 4) throw new Error('Expected four public seats');
  return {
    roundId, revision, turn, canDiscard: view.canDiscard, remaining: view.wallRemaining,
    demo: false, own: view.hand.map(publicCard), drawnId: view.hand.find(tile => tile.drawn)?.id ?? null,
    counts: [0, ...view.players.slice(1).map(player => player.handCount)],
    revealed: view.players.map(player => view.ended && player.seat !== 0 ? player.hand.map(publicCard) : []),
    rivers: view.rivers.map(river => river.cards.map(publicCard)),
    melds: view.players.map(player => player.melds.map(meld => {
      const hidden = player.seat !== 0 && !view.ended && meld.label === '暗杠';
      return hidden
        ? { hidden: true, count: meld.cards.length }
        : { id: meld.id, cards: meld.cards.map(publicCard), claimedId: meld.claimedId };
    })),
    wall: view.wallRemaining,
    dice: view.dice ? [...view.dice] : null,
    indicator: view.indicator ? publicCard(view.indicator) : null,
    bao: faces[view.baoType] ?? null,
    settled: view.ended,
  };
}

export function projectLegacyEvents(events) {
  return events.map(input => {
    const { eventId, revision, roundId, seat, type } = input;
    if (visualSteps.has(type) || !Object.hasOwn(labels, type)) throw new Error('Unknown legacy event type');
    const event = { eventId, revision, roundId, seat, type, demo: false };
    if (type === 'HU') event.selfDraw = input.label === '自摸';
    if ((type === 'DRAW' || type === 'DRAW_BAO') && seat === 0) event.tileId = input.tileId;
    if (type === 'DISCARD' || type === 'FLY_BAO') event.tileId = input.tileId;
    if (claimTypes.includes(type) && !(type === 'CONCEALED_KONG' && seat !== 0)) {
      event.meldId = input.meldId;
      event.claimedId = input.claimedId;
      event.fromSeat = input.fromSeat;
    }
    return event;
  });
}

export function validateBatch(batch) {
  const { events, snapshot } = batch;
  if (!snapshot || typeof snapshot.roundId !== 'string' || !Number.isSafeInteger(snapshot.revision) ||
      !Array.isArray(events) || !events.length) return false;
  return events.every(event => event && typeof event.eventId === 'string' && event.eventId.length &&
    event.roundId === snapshot.roundId && event.revision === snapshot.revision &&
    event.demo === snapshot.demo && Object.hasOwn(labels, event.type) &&
    (event.seat === null || (Number.isInteger(event.seat) && event.seat >= 0 && event.seat < 4)) &&
    (event.type !== 'DICE' || (Array.isArray(event.dice) && event.dice.length === 2 &&
      event.dice.every(value => Number.isInteger(value) && value >= 1 && value <= 6))));
}
