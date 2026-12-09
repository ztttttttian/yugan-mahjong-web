import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createAnimationQueue } from '../src/game3d/animation-queue.js';
import { demoSnapshot, makeDemoFlow } from '../src/adapters/demo-flow.js';
import { projectLegacyEvents, projectLegacyView, validateBatch } from '../src/adapters/public-events.js';

const require = createRequire(import.meta.url);
const legacy = require('../../web/src/engine/game.js');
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
  const final = flow.batches.at(-1).snapshot;
  assert.equal(final.own.length, 14);
  assert.deepEqual(final.counts, [0, 13, 13, 13]);
  assert.equal(final.own.at(-1).id, final.drawnId);
  assert.deepEqual(final.revealed, [[], [], [], []]);
  assert.equal(final.remaining, 82);
  assert.ok(final.canDiscard);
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
