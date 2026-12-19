import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { PerspectiveCamera, Vector3 } from 'three';
import { createAnimationQueue } from '../src/game3d/animation-queue.js';
import { frameTable } from '../src/game3d/layout.js';
import { arrangement } from '../src/game3d/table-layout.js';
import { tileSize } from '../src/game3d/tiles.js';
import { demoClaim, demoSnapshot, makeDemoFlow } from '../src/adapters/demo-flow.js';
import { faceOfType, projectLegacyEvents, projectLegacyView, validateBatch } from '../src/adapters/public-events.js';

const require = createRequire(import.meta.url);
const legacy = require('../../web/src/engine/game.js');
const { deal: dealLegacy } = require('../../web/src/engine/wall.js');
const { TILES } = require('../../web/src/engine/tiles.js');
const { nextBao } = require('../src/engine/tiles.js');
const { buildView } = require('../../web/src/view-model.js');
const { publicFeedback } = require('../../web/src/public-feedback.js');
const { fixture, act } = require('../../tests/helpers.js');

function harness() {
  const tracks = [];
  const cues = [];
  const seen = [];
  const queue = createAnimationQueue({
    reconcile: snapshot => seen.push(snapshot), notify: event => cues.push(event),
    state() {},
    animate(previous, batch, emit, done) {
      const track = {
        playing: false, killed: false, timeScale() { return this; },
        play() { this.playing = true; return this; },
        pause() { this.playing = false; },
        resume() { this.playing = true; },
        kill() { this.killed = true; },
        complete() { batch.events.forEach(emit); done(); },
      };
      tracks.push(track);
      return track;
    },
    fail: error => { throw error; },
  });
  return { queue, tracks, cues, seen };
}

test('serial checkpoints, duplicate delivery and independently owned pause reasons', () => {
  const { queue, tracks, cues } = harness();
  const base = demoSnapshot('abc');
  queue.begin(base);
  const flow = makeDemoFlow(base);
  flow.dice();
  flow.wall();
  assert.equal(queue.accept(flow.batches[0]), true);
  assert.equal(queue.accept(flow.batches[0]), false);
  assert.equal(queue.accept(flow.batches[1]), true);
  assert.equal(queue.accept(flow.batches[2]), true);
  assert.equal(tracks.length, 1);
  queue.pause('manual');
  queue.pause('settings');
  queue.resume('settings');
  assert.equal(tracks[0].playing, false);
  queue.resume('manual');
  assert.equal(tracks[0].playing, true);
  tracks[0].complete();
  tracks[1].complete();
  tracks[2].complete();
  assert.deepEqual(cues.map(cue => cue.type), ['DICE', 'SHUFFLE', 'STACK']);
  assert.equal(queue.current.wallPose, 'stack');
  assert.equal(queue.busy, false);
});

test('skip, cancel, resync and new round isolate killed callbacks and old batches', () => {
  const { queue, tracks, cues } = harness();
  const base = demoSnapshot('abc');
  queue.begin(base);
  const flow = makeDemoFlow(base);
  flow.wall();
  flow.batches.forEach(queue.accept);
  queue.skip();
  assert.equal(tracks[0].killed, true);
  assert.equal(queue.current.revision, 2);
  tracks[0].complete();
  assert.deepEqual(cues, []);
  const next = makeDemoFlow(queue.current);
  next.dice();
  assert.ok(queue.accept(next.batches[0]));
  queue.cancel();
  tracks[1].complete();
  assert.equal(queue.current.revision, 2);
  assert.equal(queue.accept(next.batches[0]), false);
  assert.ok(queue.synchronize({ ...queue.current, revision: 4 }));
  queue.begin(demoSnapshot('new'));
  assert.equal(queue.accept(next.batches[0]), false);
  assert.equal(queue.current.roundId, 'new');
});

test('visual opening uses two rolls, anonymous wall and correct four-seat deal counts', () => {
  const flow = makeDemoFlow(demoSnapshot('opening', true));
  flow.opening(true);
  assert.deepEqual(flow.batches.flatMap(batch => batch.events.map(event => event.type)),
    ['OPEN', 'DICE', 'DICE', 'SHUFFLE', 'STACK', 'DEAL', 'REVEAL_BAO', 'SORT', 'PREPARE']);
  assert.ok(flow.batches.every(validateBatch));
  const at = type => flow.batches.find(batch => batch.events[0].type === type).snapshot;
  const stacked = at('STACK');
  const dealt = at('DEAL');
  const revealed = at('REVEAL_BAO');
  assert.deepEqual([stacked.wallHead, stacked.wall, stacked.own.length], [0, 136, 0]);
  assert.deepEqual([dealt.wallHead, dealt.wall, dealt.remaining], [53, 83, 83]);
  assert.equal(dealt.indicator, null);
  assert.deepEqual([revealed.wallHead, revealed.wall, revealed.remaining], [54, 82, 82]);
  assert.equal(revealed.indicator.face, 'Hatsu');
  const final = flow.batches.at(-1).snapshot;
  assert.equal(final.own.length, 14);
  assert.deepEqual(final.counts, [0, 13, 13, 13]);
  assert.equal(final.own.at(-1).id, final.drawnId);
  assert.deepEqual(final.revealed, [[], [], [], []]);
  assert.equal(final.remaining, 82);
  assert.ok(final.canDiscard);
});

test('demo displays the white bao derived from its physical green dragon indicator', () => {
  const options = { portrait: false, inset: 0, baoDock: new Vector3() };
  const reset = demoSnapshot('bao-reset');
  const opening = demoSnapshot('bao-deal', true, null, true);
  const deal = makeDemoFlow(opening);
  deal.deal(false);
  assert.equal(arrangement(opening, options).has('@bao'), false);

  for (const snapshot of [reset, deal.batches.at(-1).snapshot]) {
    const type = TILES.find(tile => faceOfType(tile.type) === snapshot.indicator.face).type;
    assert.equal(snapshot.indicator.face, 'Hatsu');
    assert.equal(snapshot.bao, faceOfType(nextBao(type)));
    assert.equal(snapshot.bao, 'Haku');
    assert.equal(arrangement(snapshot, options).get('@bao').face, 'Haku');
  }
  assert.equal(deal.batches[1].snapshot.indicator.id, opening.inventory.stock[53].id);
});

test('demo rivers and melds clear the full wall and neighboring seats in all three views', () => {
  const opening = makeDemoFlow(demoSnapshot('spacing', true));
  opening.opening(true);
  const snapshot = structuredClone(opening.batches.at(-1).snapshot);
  // Keep all four walls so every occupied discard and meld slot is tested
  // against the wall, regardless of when that slot is reached in a real round.
  Object.assign(snapshot, { wall: 136, wallHead: 0 });
  const card = id => ({ id, face: 'Man1' });
  for (let seat = 0; seat < 4; seat++) {
    snapshot.rivers[seat] = Array.from({ length: 18 }, (_, index) => card(`river-${seat}-${index}`));
    snapshot.melds[seat] = Array.from({ length: 4 }, (_, group) => ({
      cards: Array.from({ length: 4 }, (_, index) => card(`meld-${seat}-${group}-${index}`)),
    }));
  }
  const footprint = ({ point, yaw, scale }) => {
    const sideways = Math.abs(Math.sin(yaw)) > 0.5;
    const halfX = (sideways ? tileSize.height : tileSize.width) * scale / 2;
    const halfZ = (sideways ? tileSize.width : tileSize.height) * scale / 2;
    return { left: point.x - halfX, right: point.x + halfX, near: point.z + halfZ, far: point.z - halfZ };
  };
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
    const camera = new PerspectiveCamera(34, width / height, 0.1, 110);
    const portrait = frameTable(camera, width, height);
    const entries = [...arrangement(snapshot, { camera, portrait, inset: 0, baoDock: new Vector3() }).values()];
    const wall = entries.filter(tile => tile.area === 'wall');
    const played = entries.filter(tile => tile.area === 'river' || tile.area === 'meld');
    assert.equal(wall.length, 136);
    assert.equal(played.length, 136);
    for (const [index, tile] of played.entries()) {
      const first = footprint(tile);
      for (const neighbor of [...wall, ...played.slice(index + 1)]) {
        const second = footprint(neighbor);
        assert.ok(Math.max(second.left - first.right, first.left - second.right,
          second.far - first.near, first.far - second.near) > 0.015,
        `${width}×${height}: ${tile.id} and ${neighbor.id}`);
      }
    }
  }
});

test('continuous claims transfer the source entity once and keep concealed material anonymous', () => {
  const flow = makeDemoFlow(demoSnapshot('continuous', true));
  flow.continuous(true);
  for (const batch of flow.batches) {
    const { events, snapshot } = batch;
    const ids = [snapshot.own, ...snapshot.rivers, ...snapshot.revealed,
      ...snapshot.melds.flat().map(group => group.cards || [])].flat().map(card => card.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const action of events) {
      if (action.claimedId) {
        assert.ok(!snapshot.rivers.flat().some(card => card.id === action.claimedId));
        const group = snapshot.melds[action.seat].find(group => group.id === action.meldId);
        assert.equal(group.cards.filter(card => card.id === action.claimedId).length, 1);
        assert.equal(group.cards.length, action.type === 'EXPOSED_KONG' ? 4 : 3);
      }
      if (action.type === 'CONCEALED_KONG') {
        assert.equal(action.meldId, undefined);
        assert.deepEqual(snapshot.melds[action.seat].at(-1), { hidden: true, count: 4 });
      }
    }
  }
  const final = flow.batches.at(-1).snapshot;
  assert.ok(final.settled);
  assert.equal(final.canDiscard, false);
});

test('demo shuffles and example actions conserve all 136 physical tiles and their faces', () => {
  const expected = Array.from({ length: 34 }, (_, index) => faceOfType(index)).sort();
  function audit(snapshot, identities) {
    const { stock, hands, concealed } = snapshot.inventory;
    const cards = [stock, ...hands, ...snapshot.rivers, ...snapshot.melds.flat().map(group => group.cards || []),
      ...concealed.flat().map(group => group.cards), snapshot.indicator ? [snapshot.indicator] : []].flat();
    assert.equal(cards.length, 136);
    assert.equal(new Set(cards.map(card => card.id)).size, 136);
    const counts = new Map();
    for (const { id, face } of cards) {
      counts.set(face, (counts.get(face) ?? 0) + 1);
      assert.equal(face, identities.get(id));
    }
    assert.deepEqual([...counts.keys()].sort(), expected);
    assert.ok([...counts.values()].every(count => count === 4));
    assert.equal(snapshot.remaining, stock.length);
    assert.deepEqual(snapshot.own, hands[0]);
    assert.deepEqual(snapshot.counts, [0, ...hands.slice(1).map(hand => hand.length)]);
  }
  function run(start, build) {
    const initial = [start.inventory.stock, ...start.inventory.hands, ...start.rivers,
      ...start.melds.flat().map(group => group.cards || []), start.indicator ? [start.indicator] : []].flat();
    const identities = new Map(initial.map(({id, face}) => [id, face]));
    const flow = makeDemoFlow(start);
    build(flow);
    audit(start, identities);
    let previous = start;
    for (const { snapshot, events } of flow.batches) {
      audit(snapshot, identities);
      for (const event of events) {
        if (event.type === 'DEAL') {
          assert.deepEqual(snapshot.inventory.hands.map(hand => hand.length), [14, 13, 13, 13]);
          const engineId = card => TILES[Number(card.id.split(':tile-').at(-1))].id;
          const official = dealLegacy(previous.inventory.stock.map(engineId), event.seat);
          assert.deepEqual(snapshot.inventory.hands.map(hand => hand.map(engineId)), official.hands);
          assert.equal(snapshot.drawnId, previous.inventory.stock[52].id);
        }
        if (event.type === 'REVEAL_BAO') assert.equal(snapshot.indicator.id, previous.inventory.stock[0].id);
        if (event.type === 'DRAW' || event.type === 'DRAW_BAO') {
          assert.equal(snapshot.inventory.hands[event.seat].at(-1).id, previous.inventory.stock[0].id);
        }
        if (event.type === 'DISCARD') {
          assert.ok(previous.inventory.hands[event.seat].some(card => card.id === event.tileId));
          assert.equal(snapshot.rivers[event.seat].at(-1).id, event.tileId);
          assert.ok(!snapshot.inventory.stock.some(card => card.id === event.tileId));
          assert.ok(snapshot.inventory.hands.every(hand => !hand.some(card => card.id === event.tileId)));
        }
        if (event.claimedId) {
          assert.equal(previous.rivers[event.fromSeat].at(-1).id, event.claimedId);
          assert.ok(snapshot.rivers.every(river => !river.some(card => card.id === event.claimedId)));
        }
        if (event.type === 'FOUR_BAO') {
          assert.equal(new Set(event.publicCards.map(card => card.id)).size, 4);
          assert.ok(event.publicCards.every(card => identities.get(card.id) === snapshot.bao));
        }
      }
      previous = snapshot;
    }
  }
  for (let i = 0; i < 12; i++) {
    run(demoSnapshot('mix-' + i, true), flow => flow.continuous(i % 2 === 0));
  }
  for (const type of ['CHOW', 'PONG', 'EXPOSED_KONG', 'CONCEALED_KONG', 'ADDED_KONG']) {
    const example = demoClaim(type, type === 'CONCEALED_KONG' ? 2 : 0);
    run(demoSnapshot(type, false, example), flow => assert.equal(flow.claim(example), true));
  }
  run(demoSnapshot('fly', false, { flyBao: true }), flow => assert.equal(flow.flyBao(), true));
  run(demoSnapshot('wash'), flow => { flow.wall(); flow.draw(0); flow.finish('DRAWN'); });
  const order = () => demoSnapshot('shuffle-check', true).inventory.stock.map(({ id }) => id);
  assert.notDeepEqual(order(), order());
});

test('legacy real view projection maps ranks and strips concealed-kong IDs and types', () => {
  const fresh = legacy.createGame({ seed: 'scene-adapter' });
  const roll = act(act(fresh, 'ROLL_DEALER', null), 'ROLL_OPEN', null);
  const dealt = act(roll, 'DEAL', null);
  const view = buildView(dealt);
  const projected = projectLegacyView(view, dealt);
  assert.equal(projected.own.length, dealt.players[0].hand.length);
  assert.equal(projected.counts[1], dealt.players[1].hand.length);
  assert.ok(projected.own.every(tile => tile.face));
  const actions = projectLegacyEvents(publicFeedback(fresh, dealt));
  assert.ok(validateBatch({ events: actions, snapshot: projected }));
  const hidden = fixture({ currentSeat: 1, hands: [[10], [4, 4, 4, 4, 9], [], []] });
  const option = legacy.legalActions(hidden, 1).find(action => action.kind === 'CONCEALED_KONG');
  assert.ok(option);
  const melded = act(hidden, 'KONG', 1, option);
  const publicState = projectLegacyView(buildView(melded), melded);
  const publicAction = projectLegacyEvents(publicFeedback(hidden, melded)).find(event => event.type === 'CONCEALED_KONG');
  assert.ok(publicAction);
  assert.deepEqual(publicState.melds[1], [{ hidden: true, count: 4 }]);
  assert.equal(publicAction.meldId, undefined);
  assert.ok(option.tileIds.every(id => !JSON.stringify(publicState).includes(id)));
});

test('all public dice values accepted, but invalid faces and mixed-round batches rejected', () => {
  const base = demoSnapshot('dice');
  for (let first = 1; first <= 6; first++) for (let second = 1; second <= 6; second++) {
    const flow = makeDemoFlow(base);
    flow.dice([first, second]);
    assert.ok(validateBatch(flow.batches[0]));
  }
  for (const points of [[0, 6], [1, 7], [1.5, 1], [2]]) {
    const flow = makeDemoFlow(base);
    flow.dice(points);
    assert.equal(validateBatch(flow.batches[0]), false);
  }
});


test('full opening survives disabled table motion and only explicit skip cancels it',()=>{
 const {queue,tracks}=harness();const base=demoSnapshot('mandatory-opening',true);queue.begin(base);queue.setMotion(false);
 const flow=makeDemoFlow(base);flow.opening(true);flow.batches.forEach(queue.accept);assert.equal(queue.activeOpening,true);queue.setMotion(false);assert.equal(tracks[0].killed,false);
 let count=0;while(queue.busy){const track=tracks[count++];assert.ok(track);track.complete();}
 assert.ok(count>=8);assert.equal(queue.current.canDiscard,true);assert.equal(queue.current.own.length,14);
 const next=makeDemoFlow(queue.current);next.dice();next.batches.forEach(queue.accept);assert.equal(queue.activeType,'DICE');queue.setMotion(false,{playOpening:false});assert.equal(queue.busy,false);assert.equal(tracks.at(-1).killed,true);
});
