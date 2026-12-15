import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createGameStorage, createSessionStorage, GAME_SAVE, LEGACY_SAVE, SESSION_SAVE } from '../src/adapters/game-storage.js';

const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
const { boot } = require('../../tests/helpers.js');

function memory() {
  const values = new Map();
  return {
    fail: false,
    get length() { return values.size; },
    key: i => [...values.keys()][i] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem(key, value) { if (this.fail) throw Error('QuotaExceededError'); values.set(key, value); },
    removeItem: key => values.delete(key),
  };
}

test('three sessions recover full states and options independently', () => {
  const raw = memory();
  const store = createSessionStorage(game, raw);
  const states = ['A', 'B', 'C'].map(boot);
  const algorithms = ['rules', 'mcts', 'hybrid'];
  states.forEach((state, i) => store.create(state, { algorithm: algorithms[i] }));
  const restarted = createSessionStorage(game, raw);
  for (const i of [2, 0, 1, 0, 2]) {
    const { saved } = restarted.open(states[i].sessionId);
    assert.deepEqual(saved.state, states[i]);
    assert.equal(saved.options.algorithm, algorithms[i]);
  }
  const [a, b, c] = states;
  const result = game.dispatch(b, game.makeAction(b, 'DISCARD', b.currentSeat, { tileId: b.players[b.currentSeat].hand[0] }));
  assert.ok(result.ok);
  const left = raw.getItem(SESSION_SAVE + a.sessionId);
  const right = raw.getItem(SESSION_SAVE + c.sessionId);
  restarted.open(b.sessionId).write(result.state, { algorithm: 'mcts' });
  assert.deepEqual(store.open(b.sessionId).saved.state, result.state);
  assert.equal(raw.getItem(SESSION_SAVE + a.sessionId), left);
  assert.equal(raw.getItem(SESSION_SAVE + c.sessionId), right);
  store.open(b.sessionId).remove();
  assert.equal(store.list().saves.length, 2);
});

for (const source of [GAME_SAVE, LEGACY_SAVE]) {
  test(`migrate ${source} once, retain source on failure and after deletion`, () => {
    const raw = memory();
    const store = createSessionStorage(game, raw);
    const state = boot('migration');
    if (source === GAME_SAVE) createGameStorage(game, raw).write(state, { algorithm: 'mcts' }, true, { roundId: state.roundId });
    else raw.setItem(source, game.serialize(state));
    const original = raw.getItem(source);
    raw.fail = true;
    assert.throws(() => store.migrate({ algorithm: 'mcts' }), /QuotaExceeded/);
    assert.equal(raw.getItem(source), original);
    raw.fail = false;
    store.migrate({ algorithm: 'mcts' });
    store.migrate({ algorithm: 'rules' });
    assert.equal(store.list().saves.length, 1);
    const handle = store.open(state.sessionId);
    assert.deepEqual(handle.saved.state, state);
    assert.equal(handle.saved.options.algorithm, 'mcts');
    if (source === GAME_SAVE) {
      assert.equal(handle.saved.paused, true);
      assert.equal(handle.saved.tracking.roundId, state.roundId);
    }
    handle.remove();
    store.migrate();
    assert.equal(store.list().saves.length, 0);
    assert.equal(raw.getItem(source), original);
  });
}

test('quota failure keeps the previous save, corrupt entries are isolated, and stale handles cannot write', () => {
  const raw = memory();
  const store = createSessionStorage(game, raw);
  const state = boot('concurrent');
  const id = store.create(state);
  const owner = store.open(id);
  const stale = store.open(id);
  const original = raw.getItem(SESSION_SAVE + id);
  raw.setItem(SESSION_SAVE + 'corrupt', '{');
  assert.equal(store.list().invalid, 1);
  raw.fail = true;
  assert.throws(() => owner.write(state, { algorithm: 'hybrid' }), /QuotaExceeded/);
  assert.equal(raw.getItem(SESSION_SAVE + id), original);
  raw.fail = false;
  owner.write(state, { algorithm: 'hybrid' });
  assert.throws(() => stale.write(state), /其他标签页/);
  owner.remove();
  assert.throws(() => owner.write(state), /其他标签页/);
  assert.equal(store.open(id), null);
});
