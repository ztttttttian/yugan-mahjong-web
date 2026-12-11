import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { createLiveSession } from '../src/adapters/live-session.js';
import { createGameStorage, GAME_SAVE } from '../src/adapters/game-storage.js';
import { seal, checkReplay, importEnvelope, validDecisions } from '../src/replay/archive.js';
import { createReplayIndex, decisionAt, replaySnapshot, shapeSeries } from '../src/replay/index.js';
import { csv } from '../src/replay/export.js';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const { game, LocalSession } = api;
function fakeClock() {
  let ticket, time = 0;
  return {
    now: () => time,
    setTimer(run, wait) { ticket = { run, wait }; return ticket; },
    clearTimer(id) { if (ticket === id) ticket = null; },
    pending: () => Boolean(ticket),
    run() { const task = ticket; ticket = null; time += task.wait; task.run(); },
  };
}
for (const difficulty of ['casual', 'challenge']) test('tracked ' + difficulty + ' matches LocalSession and replays every step', () => {
  const initial = game.createGame({ seed:'stage-eight-' + difficulty, sessionId:'stage-eight-' + difficulty });
  const originalClock = fakeClock();
  const trackedClock = fakeClock();
  const memory = new Map();
  const storage = createGameStorage(game, { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) });
  const authority = new LocalSession(initial, { difficulty, animations:false,
    setTimer: originalClock.setTimer, clearTimer: originalClock.clearTimer });
  let archived;
  let count = 0;
  let view;
  function mount(saved) {
    return createLiveSession(api, saved.state, {
      timers: trackedClock, options: { difficulty }, tracking: saved.tracking,
      save: storage.write, update(update) { view = update; }, present() {},
      complete(state, options, tracking) { archived = seal(api, state, options, tracking); count++; },
    });
  }
  let live = mount({ state:initial });
  const revisions = new Map([[0, game.serialize(initial)]]);
  while (!authority.state.settlement) {
    if (authority.state.revision > 16 && authority.state.revision < 45 && !view.testRestored && !live.restored) {
      const saved = storage.read();
      if (saved.tracking.decisions.length) {
        live.dispose();
        live = mount(saved);
        live.restored = true;
      }
    }
    assert.equal(originalClock.pending(), trackedClock.pending());
    if (originalClock.pending()) {
      originalClock.run();
      trackedClock.run();
    } else if (view.snapshot.canDiscard) {
      const id = authority.state.players[0].hand.at(-1);
      const option = game.legalActions(authority.state, 0).find(row => row.tileId === id && row.type === 'DISCARD');
      authority.send(game.makeAction(authority.state, option.type, 0, option));
      assert.ok(live.submit({ type:'DISCARD', id, revision:view.revision }).ok);
    } else {
      const pass = game.legalActions(authority.state, 0).find(row => row.choice === 'PASS');
      authority.send(game.makeAction(authority.state, pass.type, 0, pass));
      assert.ok(live.submit({ type:'PASS', key:view.actions.find(group => group.type === 'PASS').choices[0].key, revision:view.revision }).ok);
    }
    const saved = storage.read();
    assert.equal(game.serialize(saved.state), game.serialize(authority.state));
    revisions.set(saved.state.revision, game.serialize(saved.state));
  }
  assert.equal(count, 1);
  assert.ok(archived.decisions.length > 0);
  const data = createReplayIndex(api, archived);
  assert.ok(data.metrics.checkpoints < data.rows.length);
  assert.equal(data.final, game.serialize(authority.state));
  data.rows.forEach(({ step, revision }) => {
    assert.equal(data.stateAt(step).revision, revision);
    if (revisions.has(revision)) assert.equal(game.serialize(data.stateAt(step)), revisions.get(revision));
  });
  const traced = data.rows.find(row => row.trace && row.type === 'DISCARD');
  assert.ok(traced.trace.algorithmMs >= 0);
  assert.equal(traced.trace.revision + 1, traced.revision);
  const original = decisionAt(api, data, traced.step);
  assert.equal(original.hand, undefined);
  const analysis = decisionAt(api, data, traced.step, true, true);
  assert.ok(analysis.hand.length && analysis.analysis.candidates.length);
  const prior = data.stateAt(traced.step - 1);
  assert.equal(replaySnapshot(api, prior, 0).revealed.flat().length, 0);
  assert.equal(replaySnapshot(api, prior, 'all').revealed.flat().length, prior.players.slice(1).reduce((n, p) => n+p.hand.length, 0));
  assert.equal(replaySnapshot(api, prior, traced.seat).own.length, prior.players[traced.seat].hand.length);
  assert.equal(shapeSeries(api, data, traced.seat).length, data.rows.length);
  assert.equal(validDecisions(archived).size, archived.decisions.length);
  assert.equal(createReplayIndex(api, importEnvelope(archived.replay)).final, archived.final);
  assert.equal(storeFormat(memory), 1);
  if (process.env.REPLAY_EVIDENCE) {
    mkdirSync(process.env.REPLAY_EVIDENCE, { recursive:true });
    writeFileSync(process.env.REPLAY_EVIDENCE + '/' + difficulty + '-authority.json', JSON.stringify(archived));
    writeFileSync(process.env.REPLAY_EVIDENCE + '/' + difficulty + '-audit.json', JSON.stringify({
      ...data.metrics, originalCheckpoints:revisions.size, traces:archived.decisions.length,
      ending: archived.result.title, scores:archived.result.players.map(player => player.score),
    }, null, 2));
  }
  live.dispose();
  authority.dispose();
});
function storeFormat(memory) { return JSON.parse(memory.get(GAME_SAVE)).format; }
test('import rejects damaged, unended and out-of-order records and protects CSV cells', () => {
  assert.throws(() => checkReplay({ version:9 }), /棋谱/);
  const start = game.createGame({ seed:'incomplete' });
  const unended = game.dispatch(start, game.makeAction(start,'ROLL_DEALER',null)).state;
  const raw = game.replayRecord(unended);
  assert.throws(() => createReplayIndex(api, importEnvelope(raw)), /终局/);
  raw.actions[0].revision = 4;
  assert.throws(() => importEnvelope(raw), /顺序/);
  assert.equal(csv([['=name', -2]]), '\uFEFF"\'=name","-2"');
});
