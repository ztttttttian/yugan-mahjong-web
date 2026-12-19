import { demo } from './demo.js';
import { faceOfType } from './public-events.js';
import { wallSize } from '../game3d/wall-layout.js';

export const demoDice = [3, 5];
// The engine's dragon cycle advances 發 (indicator) to 白 (active bao).
const demoBao = { indicator: 'Hatsu', face: 'Haku' };
const seatOrder = [0, 1, 2, 3];
const openingSeats = Array.from({ length: 3 }, () =>
  seatOrder.flatMap(seat => Array(4).fill(seat))).flat().concat(seatOrder, 0);
const repeat = (face, count) => Array(count).fill(face);

function shuffle(cards) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function deck(roundId) {
  return shuffle(Array.from({ length: wallSize }, (_, index) => ({
    id: roundId + ':tile-' + index, face: faceOfType(Math.floor(index / 4)),
  })));
}

function findCards(cards, faces) {
  const available = [...cards];
  return faces.map(face => {
    const index = available.findIndex(card => card.face === face);
    return index < 0 ? null : available.splice(index, 1)[0];
  });
}

function removeCards(cards, moved) {
  const ids = new Set(moved.map(card => card.id));
  return cards.filter(card => !ids.has(card.id));
}

function reserve(stock, faces) {
  const cards = findCards(stock, faces);
  if (cards.includes(null)) throw new Error('Invalid demo tile reservation: ' + faces.join(', '));
  for (const card of cards) stock.splice(stock.indexOf(card), 1);
  return cards;
}

function project(state) {
  const { hands, stock } = state.inventory;
  state.bao = state.indicator?.face === demoBao.indicator ? demoBao.face : null;
  state.own = hands[0];
  state.counts = [0, ...hands.slice(1).map(hand => hand.length)];
  state.revealed = hands.map((hand, seat) => seat === state.revealSeat ? hand : []);
  state.remaining = stock.length;
  state.wall = state.dealLayout ? stock.length : state.wallShown ? Math.min(20, stock.length) : 0;
  if (state.dealLayout) state.wallHead = wallSize - stock.length;
  return state;
}

// Reserve only the tiles needed by the scripted examples. The physical copies
// and the rest of the deal and wall come from the same shuffled deck.
function openingStock(roundId) {
  const stock = deck(roundId);
  const extra = reserve(stock, ['Pin4'])[0];
  const indicator = reserve(stock, [demoBao.indicator])[0];
  const draws = reserve(stock, [demoBao.face]);
  const hands = [
    ['Man1', 'Man2', 'Man5', 'Pin7', ...repeat('Sou7', 3)],
    ['Pin7', 'Pin7', 'Ton'],
    repeat('Ton', 3),
    ['Man3', 'Sou7', ...repeat('Pei', 4)],
  ].map(faces => reserve(stock, faces));
  draws.unshift(...stock.splice(0, 3));
  const dealt = hands.map(hand => shuffle(hand.concat(stock.splice(0, 13 - hand.length))));
  return openingSeats.slice(0, -1).map(seat => dealt[seat].shift()).concat(extra, indicator, draws, stock);
}

export function demoClaim(type, seat = 0, face = 'Pin7') {
  if (type === 'CHOW') return { type, seat, handFaces: ['Man1', 'Man2'], offeredFace: 'Man3' };
  if (type === 'ADDED_KONG') return { type, seat, handFaces: [face], pongFaces: repeat(face, 3) };
  if (type === 'CONCEALED_KONG') return { type, seat, handFaces: repeat(face, 4) };
  return { type, seat, handFaces: repeat(face, type === 'PONG' ? 2 : 3), offeredFace: face };
}

export function demoSnapshot(roundId, opening = false, scenario = null, dealLayout = false) {
  const stock = opening ? openingStock(roundId) : deck(roundId);
  const hands = seatOrder.map(() => []);
  const melds = seatOrder.map(() => []);
  const rivers = seatOrder.map(() => []);
  let indicator = null;
  let drawnId = null;
  if (!opening) {
    indicator = reserve(stock, [demoBao.indicator])[0];
    const [extra] = reserve(stock, ['Pin4']);
    if (scenario?.handFaces) {
      const { seat, handFaces, offeredFace, pongFaces } = scenario;
      hands[seat] = reserve(stock, handFaces);
      if (offeredFace) hands[(seat + 3) % 4].push(...reserve(stock, [offeredFace]));
      if (pongFaces) melds[seat].push({ id: roundId + ':prepared-pong', cards: reserve(stock, pongFaces) });
    } else {
      hands[0] = reserve(stock, ['Man1', 'Man2', 'Man5']);
      melds[0].push({ id: roundId + ':shown-pong', cards: reserve(stock, repeat('Sou7', 3)) });
      melds[2].push({ id: roundId + ':shown-chow', cards: reserve(stock, ['Pin1', 'Pin2', 'Pin3']) });
    }
    const nextDraws = reserve(stock, scenario?.flyBao ? [demoBao.face]
      : stock.filter(card => card.face !== demoBao.face).slice(0, 2).map(card => card.face));
    hands.forEach((hand, seat) => {
      const meldSlots = scenario?.handFaces ? 3 * melds[seat].length : 0;
      hand.push(...stock.splice(0, 13 - hand.length - meldSlots));
    });
    hands[0].push(extra);
    drawnId = extra.id;
    rivers.forEach((river, seat) => river.push(...stock.splice(0, demo.riverCounts[seat])));
    stock.unshift(...nextDraws);
  }
  return project({
    roundId, revision: 0, demo: true, turn: opening ? null : 0, canDiscard: !opening,
    inventory: { hands, stock, concealed: seatOrder.map(() => []) },
    rivers, melds, drawnId, wallShown: !opening, dealLayout, dice: null,
    indicator, settled: false,
  });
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
    project(goal);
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
  function wall(opening = false) {
    stage([['SHUFFLE']], state => {
      // The opening wall already contains the reserved tiles in deal order.
      if (opening) state.dealLayout = true;
      else shuffle(state.inventory.stock);
      state.wallShown = true;
      state.wallPose = 'shuffle';
      state.dice = null;
    });
    stage([['STACK']], state => { state.wallPose = 'stack'; });
  }
  function sort(prepare = false) {
    if (prepare) stage([['PREPARE']], state => {
      const hand = state.inventory.hands[0];
      const drawn = hand.find(card => card.id === state.drawnId);
      const order = shuffle(hand.filter(card => card.id !== state.drawnId));
      state.inventory.hands[0] = drawn ? order.concat(drawn) : order;
    });
    const suits = ['Man', 'Sou', 'Pin', 'Ton', 'Nan', 'Shaa', 'Pei', 'Chun', 'Hatsu', 'Haku'];
    const order = face => {
      const [, suit, rank] = /^([A-Za-z]+)(\d+)?$/.exec(face);
      return suits.indexOf(suit) * 10 + Number(rank ?? 0);
    };
    stage([['SORT', 0]], state => {
      state.inventory.hands[0].sort((a, b) => {
        if (a.id === state.drawnId) return 1;
        if (b.id === state.drawnId) return -1;
        return order(a.face) - order(b.face);
      });
    });
  }
  function deal(inOpening) {
    stage([['DEAL', 0, { standalone: !inOpening }]], state => {
      const { hands, stock } = state.inventory;
      for (const seat of openingSeats) hands[seat].push(stock.shift());
      state.drawnId = hands[0].at(-1).id;
      state.wallPose = null;
      state.dice = null;
    });
    stage([['REVEAL_BAO', null]], state => {
      state.indicator = state.inventory.stock.shift();
    });
    if (!inOpening) prepare();
  }
  function prepare() {
    stage([['PREPARE']], state => { state.turn = 0; state.canDiscard = true; });
  }
  function opening(autoSort) {
    const first = batches.length;
    stage([['OPEN', 0]]);
    dice([2, 3], '定庄');
    dice(demoDice, '开牌');
    wall(true);
    deal(true);
    if (autoSort) sort();
    prepare();
    batches.slice(first).forEach(batch => { batch.opening = true; });
  }
  function draw(seat) {
    const card = snapshot.inventory.stock[0];
    if (!card || snapshot.settled) return;
    const isOwn = seat === 0;
    if (isOwn && snapshot.own.length >= 14 && snapshot.canDiscard) discard(snapshot.own.at(-1).id);
    if (snapshot.inventory.hands[seat].length >= 14) return;
    stage([[isOwn && card.face === snapshot.bao ? 'DRAW_BAO' : 'DRAW', seat, isOwn ? { tileId: card.id } : {}]], state => {
      state.canDiscard = isOwn;
      state.inventory.hands[seat].push(state.inventory.stock.shift());
      if (isOwn) state.drawnId = card.id;
      state.turn = seat;
    });
  }
  function discard(id, seat = 0, teaching = false) {
    const item = snapshot.inventory.hands[seat].find(tile => tile.id === id);
    if (!item || snapshot.settled || snapshot.rivers[seat].length >= 18 ||
        (seat === 0 && !snapshot.canDiscard && !teaching)) return;
    const events = [['DISCARD', seat, { tileId: id, ...(seat === 0 ? { face: item.face } : {}) }]];
    if (item.face === snapshot.bao) events.push(['FLY_BAO', seat, { tileId: id }]);
    stage(events, state => {
      state.rivers[seat].push(item);
      state.inventory.hands[seat] = removeCards(state.inventory.hands[seat], [item]);
      if (seat === 0) {
        state.drawnId = null;
        state.canDiscard = false;
      }
    });
  }
  function claim({ type, seat, handFaces, offeredFace, pongFaces }) {
    if (snapshot.settled) return false;
    const cards = findCards(snapshot.inventory.hands[seat], handFaces);
    const fromSeat = offeredFace ? (seat + 3) % 4 : null;
    const offered = offeredFace && snapshot.inventory.hands[fromSeat].find(card => card.face === offeredFace);
    const pong = pongFaces && snapshot.melds[seat].find(group =>
      group.cards?.length === 3 && group.cards.every(card => card.face === pongFaces[0]));
    if (cards.includes(null) || (offeredFace && (!offered || snapshot.rivers[fromSeat].length >= 18)) ||
        (pongFaces && !pong)) return false;
    if (offered) discard(offered.id, fromSeat, true);
    const hidden = type === 'CONCEALED_KONG' && seat !== 0;
    const meldId = pong?.id ?? snapshot.roundId + ':meld-' + (snapshot.revision + 1);
    const claimedId = offered ? offered.id : null;
    stage([[type, seat, hidden ? {} : { meldId, claimedId, fromSeat }]], state => {
      state.inventory.hands[seat] = removeCards(state.inventory.hands[seat], cards);
      if (offered) state.rivers[fromSeat] = removeCards(state.rivers[fromSeat], [offered]);
      if (hidden) {
        state.inventory.concealed[seat].push({ index: state.melds[seat].length, cards });
        state.melds[seat].push({ hidden: true, count: cards.length });
      } else if (pong) {
        state.melds[seat].find(group => group.id === meldId).cards.push(...cards);
      } else {
        state.melds[seat].push({ id: meldId, cards: offered ? cards.concat(offered) : cards });
      }
      if (cards.some(card => card.id === state.drawnId)) state.drawnId = null;
      state.turn = seat;
      state.canDiscard = seat === 0;
    });
    return true;
  }
  function prepareAddedKong(face) {
    const cards = findCards(snapshot.own, [face, face]);
    const [third] = findCards(snapshot.inventory.hands[3], [face]);
    stage([['PREPARE']], state => {
      state.inventory.hands[3] = removeCards(state.inventory.hands[3], [third]);
      state.rivers[3].push(third);
    });
    stage([['PREPARE']], state => {
      state.inventory.hands[0] = removeCards(state.inventory.hands[0], cards);
      state.rivers[3] = removeCards(state.rivers[3], [third]);
      state.melds[0].push({ id: state.roundId + ':prepared-pong', cards: cards.concat(third) });
    });
  }
  function finish(type, seat = 0, selfDraw = false) {
    stage([[type, type === 'DRAWN' ? null : seat, type === 'HU' ? { selfDraw } : {}]], state => {
      state.canDiscard = false;
      state.turn = null;
      if (type === 'HU' && seat !== 0) state.revealSeat = seat;
    });
    stage([['SETTLE']], state => { state.settled = true; state.dice = null; });
  }
  function fourBao(seat = 0) {
    const { stock, hands, concealed } = snapshot.inventory;
    const displayed = [];
    const add = (cards, renderId) => cards.forEach((card, index) => {
      if (card.face === snapshot.bao) displayed.push({ ...card, renderId: renderId(card, index) });
    });
    // The compact preview draws only the tail of the wall, with the stock
    // head nearest the next slot that disappears as the wall is consumed.
    add(stock, (_, index) => '@wall-' + (snapshot.dealLayout ? snapshot.wallHead + index : stock.length - 1 - index));
    hands.forEach((hand, player) => add(hand, (card, index) => player === 0 || player === snapshot.revealSeat
      ? card.id : '@rack-' + player + '-' + index));
    snapshot.rivers.forEach(river => add(river, card => card.id));
    snapshot.melds.flat().forEach(group => add(group.cards || [], card => card.id));
    concealed.forEach((groups, player) => groups.forEach(({ index, cards }) =>
      add(cards, (_, slot) => '@kong-' + player + '-' + index + '-' + slot)));
    stage([['FOUR_BAO', seat, { publicCards: displayed }]]);
  }
  function flyBao() {
    const card = snapshot.inventory.stock[0];
    if (!card || card.face !== snapshot.bao || snapshot.settled) return false;
    if (snapshot.own.length === 14) discard(snapshot.own.at(-1).id);
    draw(0);
    discard(card.id);
    return true;
  }
  function continuous(autoSort) {
    opening(autoSort);
    discard(snapshot.drawnId);
    draw(1);
    draw(2);
    draw(3);
    flyBao();
    claim(demoClaim('CHOW'));
    claim(demoClaim('PONG', 1));
    claim(demoClaim('EXPOSED_KONG', 2, 'Ton'));
    claim(demoClaim('CONCEALED_KONG', 3, 'Pei'));
    prepareAddedKong('Sou7');
    claim(demoClaim('ADDED_KONG', 0, 'Sou7'));
    fourBao(0);
    finish('HU', 2, true);
  }
  return { batches, opening, wall, dice, deal, draw, discard, claim, sort, fourBao, flyBao, finish, continuous };
}
