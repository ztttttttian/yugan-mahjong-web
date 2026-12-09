import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createLiveSession } from '../src/adapters/live-session.js';
import { createGameStorage, GAME_SAVE, LEGACY_SAVE } from '../src/adapters/game-storage.js';
import { createSessionClock } from '../src/adapters/session-clock.js';
import { validateBatch } from '../src/adapters/public-events.js';
import { analyzeDiscards } from '../src/adapters/discard-advice.js';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const { chooseAction } = require('../../web/src/engine/ai.js');
const { fixture, act } = require('../../tests/helpers.js');
const { game, LocalSession, buildView } = api;

function fakeTimers() {
  let time = 0;
  let serial = 0;
  const tasks = new Map();
  return {
    now: () => time,
    setTimer(run, wait) {
      assert.equal(tasks.size, 0, 'single engine timer');
      tasks.set(++serial, { run, wait });
      return serial;
    },
    clearTimer: id => tasks.delete(id),
    next() { return tasks.values().next().value; },
    run() {
      const [id, task] = tasks.entries().next().value;
      tasks.delete(id);
      time += task.wait;
      task.run();
    },
  };
}

function harness(initial, options = {}) {
  const timers = fakeTimers();
  const timeline = [];
  let state, view;
  const session = createLiveSession(api, initial, {
    timers, options,
    save(s) { state = s; },
    update(v) { view = v; },
    present(type, frame) {
      assert.notEqual(type, 'sync', 'expected ordered action checkpoints');
      if (type === 'batch') {
        assert.ok(validateBatch(frame));
        timeline.push(...frame.events);
      }
    },
    error: assert.fail,
  });
  return { timers, timeline, session, get state() { return state; }, get view() { return view; } };
}

function submit(run, type, match = () => true) {
  const group = run.view.actions.find(group => group.type === type);
  const choice = group?.choices.find(match);
  assert.ok(choice, 'no visible choice for ' + type);
  assert.deepEqual(run.session.submit({ type, key: choice.key, revision: run.view.revision }), { ok: true });
}

for (const difficulty of ['casual', 'challenge']) {
  test(difficulty + ' natural round matches the original LocalSession byte for byte', () => {
    const initial = game.createGame({ seed: 'stage4-' + difficulty, sessionId: 'stage4-' + difficulty });
    const run = harness(initial, { difficulty });
    const timer = fakeTimers();
    const reference = new LocalSession(initial, { difficulty, animations: false,
      setTimer: timer.setTimer, clearTimer: timer.clearTimer, onError: assert.fail });
    const check = () => {
      assert.equal(game.serialize(run.state), game.serialize(reference.state));
      assert.equal(run.view.snapshot.remaining, reference.state.wall.length);
      assert.deepEqual(run.view.snapshot.own.map(card => card.id), buildView(reference.state).hand.map(card => card.id));
      assert.deepEqual(run.view.actions.map(action => action.type), [...buildView(reference.state).groups.keys()]);
    };
    let turns = 0;
    let adviceCalls = 0;
    while (!reference.state.settlement) {
      assert.ok(++turns < 900);
      check();
      if (timer.next()) {
        assert.equal(run.timers.next()?.wait, timer.next().wait);
        timer.run();
        run.timers.run();
      } else {
        if (run.view.snapshot.canDiscard) {
          const before = game.serialize(run.state);
          const input = run.session.advice(run.view.revision);
          const one = analyzeDiscards(input, api.rank);
          const two = analyzeDiscards(input, api.rank);
          assert.deepEqual(one.candidates, two.candidates);
          assert.equal(game.serialize(run.state), before);
          assert.equal(run.session.advice(run.view.revision - 1), null);
          adviceCalls += 2;
        }
        const state = reference.state;
        const option = chooseAction(game.getPlayerView(state, 0), { difficulty });
        assert.ok(option);
        const action = game.makeAction(state, option.type, 0, option);
        if (option.type === 'DISCARD') {
          assert.deepEqual(run.session.submit({ type: 'DISCARD', id: option.tileId, revision: state.revision }), { ok: true });
        } else {
          const key = buildView(state).groups.get(option.choice || option.type).find(({ action: candidate }) =>
            (candidate.kind || null) === (action.kind || null) && JSON.stringify(candidate.tileIds || []) === JSON.stringify(action.tileIds || []));
          submit(run, option.choice || option.type, choice => choice.key === key?.key);
        }
        assert.ok(reference.send(action).ok);
      }
    }
    assert.ok(adviceCalls >= 4);
    check();
    const end = reference.state;
    assert.deepEqual(run.view.review.players.map(p => p.delta), end.settlement.delta);
    assert.deepEqual(run.view.review.players.map(p => p.score), end.players.map(p => p.score));
    assert.equal(new Set(run.timeline.map(event => event.eventId)).size, run.timeline.length);
    assert.deepEqual(run.timeline.filter(event => event.type === 'DICE').map(event => event.dice), [end.dealerRoll.dice, end.openRoll.dice]);
    assert.deepEqual(game.replay(run.session.replayRecord()), end);
    console.log(JSON.stringify({ difficulty, seed: end.seed, revision: end.revision, wall: end.wall.length,
      dice: [end.dealerRoll.dice, end.openRoll.dice], bao: end.baoType, result: run.view.review.title,
      winners: end.settlement.winners, scores: run.view.review.players.map(p => p.score) }));
    assert.deepEqual(run.session.nextRound(), { ok: true });
    assert.equal(run.state.round, end.round + 1);
    assert.equal(run.session.nextRound().ok, false);
    run.session.dispose();
    reference.dispose();
  });
}

function claimState(hand) {
  const state = fixture({ currentSeat: 3, hands: [hand,
    [10, 11, 12, 13, 14, 15, 16, 17, 18, 23, 27, 28, 30],
    [10, 11, 12, 13, 14, 15, 16, 17, 19, 24, 27, 29, 31], [4]] });
  return act(state, 'DISCARD', 3, { tileId: state.players[3].hand[0] });
}

test('fixed engine cases cover actual chow, pong and exposed-kong adjudication', () => {
  for (const [action, hand, kind] of [
    ['CHOW', [2, 3, 5, 6], 'CHOW'], ['PONG', [4, 4], 'PONG'], ['KONG', [4, 4, 4], 'EXPOSED_KONG'],
  ]) {
    const run = harness(claimState(hand));
    if (action === 'CHOW') assert.ok(run.view.actions.find(group => group.type === 'CHOW').choices.length > 1);
    submit(run, action);
    for (let turns = 0; run.state.phase === 'RESPONSE' && turns < 3; turns++) run.timers.run();
    assert.ok(run.state.players[0].melds.some(meld => meld.kind === kind), kind);
    assert.ok(run.timeline.some(event => event.type === kind));
    run.session.dispose();
  }
});

test('fixed engine cases cover Four Bao, Fly Bao, concealed and added kong, and exhaustion', () => {
  let run = harness(fixture({ bao: 4, hands: [[4, 4, 4, 4], [], [], []] }));
  submit(run, 'REVEAL_FOUR');
  assert.deepEqual(run.view.snapshot.players.map(p => p.score), [60, -20, -20, -20]);
  assert.equal(run.timeline.find(e => e.type === 'FOUR_BAO').publicCards.length, 4);
  submit(run, 'KONG');
  assert.ok(run.timeline.some(e => e.type === 'CONCEALED_KONG'));
  run.session.dispose();
  run = harness(fixture({ melds: [{ seat: 0, kind: 'PONG', types: [6, 6, 6] }], hands: [[6], [], [], []] }));
  submit(run, 'KONG', choice => choice.key.startsWith('ADDED_KONG'));
  assert.ok(run.timeline.some(e => e.type === 'ADDED_KONG'));
  run.session.dispose();
  run = harness(fixture({ bao: 33, hands: [[33], [], [], []] }));
  const { revision } = run.view;
  assert.equal(run.session.submit({ type: 'DISCARD', id: 'fake', revision }).ok, false);
  assert.equal(run.timeline.length, 0);
  const id = run.state.players[0].hand[0];
  assert.deepEqual(run.session.submit({ type: 'DISCARD', id, revision }), { ok: true });
  assert.equal(run.session.submit({ type: 'DISCARD', id, revision }).ok, false);
  assert.ok(run.timeline.some(e => e.type === 'FLY_BAO'));
  run.session.dispose();
  const empty = fixture({ phase: 'DRAW' });
  empty.wall.splice(0).forEach((id, index) => empty.discards.push({
    id, seat: index % 4, eventId: 'fixture-used-' + index, active: true, claimedBy: null, winBy: [],
  }));
  run = harness(empty);
  run.timers.run();
  assert.equal(run.view.review.kind, 'draw');
  assert.ok(run.timeline.some(e => e.type === 'DRAWN'));
  run.session.dispose();
});

test('private scorer and tile identities stay out of public active presentation and hints', () => {
  const run = harness(fixture({ melds: [{ seat: 1, kind: 'CONCEALED_KONG', types: [3, 3, 3, 3] }] }));
  const publicState = JSON.stringify(run.view);
  assert.deepEqual(run.view.snapshot.melds[1], [{ hidden: true, count: 4 }]);
  for (const id of [...run.state.wall, ...run.state.players.slice(1).flatMap(p => [...p.hand, ...p.melds.flatMap(m => m.tiles)])]) {
    assert.equal(publicState.includes(id), false);
  }
  const before = game.serialize(run.state);
  const hint = analyzeDiscards(run.session.advice(run.view.revision), api.rank);
  assert.ok(run.state.players[0].hand.includes(hint.candidates[0].id));
  assert.equal(game.serialize(run.state), before);
  run.session.dispose();
});

test('three schedules preserve equivalent decision and ownership can pause or dispose pending work', () => {
  const initial = fixture({ currentSeat: 1 });
  const runs = ['fast', 'normal', 'relaxed'].map(speed => harness(initial, { speed }));
  const waits = runs.map(run => run.timers.next().wait);
  assert.ok(waits[0] < waits[1] && waits[1] < waits[2]);
  for (const run of runs) {
    const abandonedCallback = run.timers.next().run;
    run.session.pause(true);
    run.session.hold('exit', true);
    run.session.pause(false);
    abandonedCallback();
    assert.equal(run.timers.next(), undefined);
    assert.equal(run.state.revision, initial.revision);
    run.session.hold('exit', false);
    run.timers.run();
    const pending = run.timers.next()?.run;
    const revision = run.state.revision;
    run.session.dispose();
    pending?.();
    assert.equal(run.state.revision, revision);
  }
  assert.deepEqual(runs.map(run => game.serialize(run.state)), Array(3).fill(game.serialize(runs[0].state)));
  const timers = fakeTimers();
  const clock = createSessionClock(timers);
  clock.setTimer(() => assert.fail('stale timer'), 90);
  clock.dispose();
  assert.equal(timers.next(), undefined);
});

test('authority save maintains pending actions, rejects damage and keeps legacy and result keys', () => {
  const values = new Map();
  const store = createGameStorage(game, {
    getItem: key => values.get(key) ?? null, setItem: (key, data) => values.set(key, data),
    removeItem: key => values.delete(key),
  });
  const responding = claimState([3, 5]);
  values.set(LEGACY_SAVE, game.serialize(responding));
  assert.equal(store.read().imported, true);
  store.write(responding, { difficulty: 'challenge', speed: 'relaxed' }, true);
  const saved = store.read();
  assert.equal(saved.paused, true);
  assert.equal(saved.options.difficulty, 'challenge');
  assert.deepEqual(saved.state, responding);
  const ordinary = harness(saved.state, saved.options);
  submit(ordinary, 'CHOW');
  assert.equal(ordinary.state.players[0].melds[0].kind, 'CHOW');
  ordinary.session.dispose();
  const won = act(fixture({ hands: [[0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 27, 28, 28], [], [], []] }), 'HU', 0);
  store.write(won);
  store.abandon('other-round');
  assert.deepEqual(store.read().state, won);
  store.abandon(won.roundId);
  assert.equal(values.get(LEGACY_SAVE), game.serialize(responding));
  assert.equal(store.read().state, undefined);
  assert.ok(values.has('lintable.v2.result.' + won.roundId));
  values.set(GAME_SAVE, '{');
  assert.ok(store.read().error);
});
