import { demo, seats } from './demo.js';

const makeCard = (id, face) => ({ id, face });
const kongTypes = ['EXPOSED_KONG', 'CONCEALED_KONG', 'ADDED_KONG'];
export const demoDice = [3, 5];

export function demoSnapshot(roundId, opening = false) {
  const own = demo.hand.map((face, index) => makeCard('hand-' + index, face));
  return {
    roundId, revision: 0, demo: true, turn: opening ? null : 0, canDiscard: !opening,
    own: opening ? [] : own, drawnId: opening ? null : own.at(-1).id,
    counts: opening ? [0, 0, 0, 0] : [0, ...seats.slice(1).map(seat => seat.count)],
    revealed: [[], [], [], []],
    rivers: demo.rivers.map((faces, seat) => opening ? [] : faces.map((face, i) => makeCard('river-' + seat + '-' + i, face))),
    melds: opening ? [[], [], [], []] : [
      [{ id: 'shown-pong', cards: ['Sou7', 'Sou7', 'Sou7'].map((face, index) => makeCard('shown-pong-' + index, face)) }],
      [],
      [{ id: 'shown-chow', cards: ['Pin1', 'Pin2', 'Pin3'].map((face, index) => makeCard('shown-chow-' + index, face)) }],
      [],
    ],
    wall: opening ? 0 : 20, remaining: opening ? 136 : demo.remaining, dice: null,
    bao: opening ? null : demo.bao, indicator: null, settled: false,
  };
}

const time = { fast: 1.22, normal: 1, relaxed: 0.87 };
export const demoSpeed = speed => time[speed] ?? 1;

export function makeDemoFlow(base, floor = base.revision) {
  const batches = [];
  let snapshot = { ...base, revision: Math.max(base.revision, floor) };
  function stage(steps, update = () => {}) {
    const goal = structuredClone(snapshot);
    goal.revision++;
    update(goal);
    const events = steps.map(([type, seat = null, extra = {}], index) => ({
      ...extra, eventId: goal.roundId + ':' + goal.revision + ':' + index,
      roundId: goal.roundId, revision: goal.revision, type, seat, demo: true,
    }));
    batches.push({ events, snapshot: goal });
    snapshot = goal;
  }
  function dice(points = demoDice, phase = '') {
    stage([['DICE', 0, { dice: points, phase }]], state => { state.dice = [...points]; });
  }
  function wall() {
    stage([['SHUFFLE']], state => { state.wall = 20; state.wallPose = 'shuffle'; state.dice = null; });
    stage([['STACK']], state => { state.wallPose = 'stack'; });
  }
  function shuffledHand(state) {
    const order = state.own.filter(tile => tile.id !== state.drawnId);
    for (let i = 0; i + 1 < order.length; i += 2) [order[i], order[i + 1]] = [order[i + 1], order[i]];
    const drawn = state.own.find(tile => tile.id === state.drawnId);
    return drawn ? [...order, drawn] : order;
  }
  function sort(prepare = false) {
    if (prepare) stage([['PREPARE']], state => { state.own = shuffledHand(state); });
    const order = /^([A-Za-z]+)(\d+)?$/;
    const suit = ['Man', 'Sou', 'Pin', 'Ton', 'Nan', 'Shaa', 'Pei', 'Chun', 'Hatsu', 'Haku'];
    stage([['SORT', 0]], state => {
      state.own.sort((a, b) => {
        if (a.id === state.drawnId) return 1;
        if (b.id === state.drawnId) return -1;
        const [, suitA, rankA = 0] = a.face.match(order);
        const [, suitB, rankB = 0] = b.face.match(order);
        return suit.indexOf(suitA) - suit.indexOf(suitB) || rankA - rankB;
      });
    });
  }
  function deal(scrambled) {
    const baseline = demoSnapshot(base.roundId);
    stage([['DEAL', 0]], state => {
      state.own = scrambled ? shuffledHand(baseline) : baseline.own;
      state.drawnId = baseline.drawnId;
      state.counts = baseline.counts;
      state.remaining = 82;
      state.dice = null;
    });
  }
  function opening(autoSort) {
    const first = batches.length;
    stage([['OPEN', 0]]);
    dice([2, 3], '定庄');
    dice(demoDice, '开牌');
    wall();
    deal(true);
    stage([['REVEAL_BAO', null]], state => {
      state.indicator = makeCard('opening-indicator', 'Hatsu');
      state.bao = 'Haku';
    });
    if (autoSort) sort();
    stage([['PREPARE']], state => { state.turn = 0; state.canDiscard = true; });
    batches.slice(first).forEach(batch => { batch.opening = true; });
  }
  function draw(seat, face = 'Pin4') {
    const isOwn = seat === 0;
    if (isOwn && snapshot.own.length >= 14 && snapshot.canDiscard) discard(snapshot.own.at(-1).id);
    const tileId = 'draw-' + (snapshot.revision + 1);
    if (isOwn && snapshot.own.length >= 14) return;
    if (!isOwn && snapshot.counts[seat] >= 14) return;
    stage([[isOwn && face === snapshot.bao ? 'DRAW_BAO' : 'DRAW', seat, isOwn ? { tileId } : {}]], state => {
      state.canDiscard = isOwn;
      if (isOwn) {
        state.own.push(makeCard(tileId, face));
        state.drawnId = tileId;
      } else state.counts[seat]++;
      state.turn = seat;
      state.wall = Math.max(0, state.wall - 1);
      state.remaining = Math.max(0, state.remaining - 1);
    });
  }
  function discard(id, seat = 0, face) {
    const item = seat === 0 ? snapshot.own.find(tile => tile.id === id) : makeCard(id, face);
    if (!item || snapshot.settled || (seat === 0 && (!snapshot.canDiscard || snapshot.rivers[0].length >= 18))) return;
    const events = [['DISCARD', seat, { tileId: id }]];
    if (item.face === snapshot.bao) events.push(['FLY_BAO', seat, { tileId: id }]);
    stage(events, state => {
      state.rivers[seat].push(item);
      if (seat === 0) {
        state.own = state.own.filter(tile => tile.id !== id);
        state.drawnId = null;
        state.canDiscard = false;
      } else state.counts[seat]--;
    });
  }
  function claim(type, seat = 0) {
    const addKong = type === 'ADDED_KONG';
    const concealed = type === 'CONCEALED_KONG';
    const group = type === 'CHOW' ? ['Man1', 'Man2', 'Man3'] : Array(kongTypes.includes(type) ? 4 : 3).fill('Pin7');
    const fromSeat = !addKong && !concealed ? (seat + 3) % 4 : null;
    const marker = 'claim-' + (snapshot.revision + 1);
    const claimedId = fromSeat === null ? null : marker + '-target';
    if (fromSeat === 0) {
      stage([['PREPARE']], state => {
        state.own = [makeCard(claimedId, group.at(-1)), ...state.own.slice(1)];
        state.canDiscard = true;
      });
    }
    if (claimedId) discard(claimedId, fromSeat, group.at(-1));
    const meldId = addKong ? marker + '-pong' : marker;
    const ownFaces = addKong ? group.slice(-1) : group.slice(0, group.length - Number(Boolean(claimedId)));
    const hidden = concealed && seat !== 0;
    const cards = hidden ? [] : ownFaces.map((face, i) => makeCard(marker + '-' + i, face));
    const shownPong = group.slice(0, 3).map((face, i) => makeCard(meldId + '-' + i, face));
    if (seat === 0 || addKong) {
      stage([['PREPARE']], state => {
        if (addKong) state.melds[seat].push({ id: meldId, cards: shownPong });
        if (seat === 0) {
          state.own = cards.concat(state.own.slice(cards.length));
          if (!state.own.some(tile => tile.id === state.drawnId)) state.drawnId = null;
        }
      });
    }
    stage([[type, seat, hidden ? {} : { meldId, claimedId, fromSeat }]], state => {
      if (hidden) state.melds[seat].push({ hidden: true, count: 4 });
      else {
        const claimed = claimedId ? state.rivers[fromSeat].find(tile => tile.id === claimedId) : null;
        if (claimed) state.rivers[fromSeat] = state.rivers[fromSeat].filter(tile => tile.id !== claimedId);
        const meld = { id: meldId, cards: [...(addKong ? shownPong : []), ...cards, ...(claimed ? [claimed] : [])] };
        state.melds[seat] = state.melds[seat].filter(group => group.id !== meldId).concat(meld);
      }
      if (seat === 0) state.own = state.own.filter(tile => !cards.some(card => card.id === tile.id));
      else state.counts[seat] = Math.max(0, state.counts[seat] - ownFaces.length);
      state.turn = seat;
      state.canDiscard = seat === 0;
    });
  }
  function finish(type, seat = 0, selfDraw = false) {
    stage([[type, type === 'DRAWN' ? null : seat, type === 'HU' ? { selfDraw } : {}]], state => {
      state.canDiscard = false;
      state.turn = null;
      if (type === 'HU' && seat !== 0) {
        const allowed = ['Pin1', 'Pin2', 'Pin3', 'Sou2', 'Sou3', 'Sou4', 'Man1',
          'Man2', 'Man3', 'Pin6', 'Pin7', 'Pin8', 'Haku', 'Haku'];
        state.revealed[seat] = allowed.slice(0, state.counts[seat]).map((face, i) => makeCard('revealed-' + seat + '-' + i, face));
      }
      if (type === 'DRAWN') {
        state.remaining = 0;
        state.wall = 0;
      }
    });
    stage([['SETTLE']], state => { state.settled = true; state.dice = null; });
  }
  function fourBao(seat = 0) {
    const faces = Array.from({ length: 4 }, (_, index) => makeCard('four-bao-' + (snapshot.revision + 1) + '-' + index, snapshot.bao || 'Haku'));
    stage([['FOUR_BAO', seat, { publicCards: faces }]]);
  }
  function continuous(autoSort) {
    opening(autoSort);
    discard(snapshot.own.at(-1).id);
    draw(1);
    draw(2);
    draw(3);
    draw(0, 'Haku');
    discard(snapshot.drawnId);
    claim('CHOW', 0);
    claim('PONG', 1);
    claim('EXPOSED_KONG', 2);
    claim('CONCEALED_KONG', 3);
    claim('ADDED_KONG', 0);
    fourBao(0);
    finish('HU', 2, true);
  }
  return { batches, opening, wall, dice, deal, draw, discard, claim, sort, fourBao, finish, continuous };
}
