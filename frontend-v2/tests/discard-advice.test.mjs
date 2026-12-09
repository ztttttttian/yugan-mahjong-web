import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { adviceInput, analyzeDiscards } from '../src/adapters/discard-advice.js';
import { project } from '../src/adapters/engine-presentation.js';
import { createAdviceClient } from '../src/adapters/advice-client.js';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const { boot, fixture } = require('../../tests/helpers.js');
const { evaluateHand } = require('../../web/src/engine/hu.js');
const { visibleCounts, rankDiscards } = require('../../web/src/engine/ai.js');
const { game } = api;
const scattered = [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 28, 29, 30, 31];
const sevenStars = [0, 3, 6, 9, 12, 15, 18, 27, 28, 29, 30, 31, 32, 33];
const triplets = [0, 0, 0, 8, 8, 8, 13, 13, 13, 20, 20, 20, 27, 27];
const options = [
  ['opening', () => boot('stage-five-opening-3')],
  ['bao', () => fixture({ bao: 11, hands: [[0, 1, 11, 3, 4, 6, 9, 10, 11, 12, 17, 22, 23, 30]] })],
  ['chow', () => fixture({ melds: [{ seat: 0, kind: 'CHOW', types: [9, 10, 11] }],
    hands: [[0, 1, 2, 3, 4, 5, 6, 27, 27, 30]] })],
  ['triplets', () => fixture({ hands: [triplets] }), 'triplets'],
  ['scattered', () => fixture({ hands: [scattered] }), 'scattered'],
  ['seven-stars', () => fixture({ hands: [sevenStars] }), 'sevenStars'],
  ['four-bao', () => fixture({ bao: 11, hands: [[0, 1, 11, 11, 11, 11, 3, 4, 6, 9, 10, 12, 17, 22]] })],
];

function compare(state, legacy) {
  const input = adviceInput(legacy);
  const result = analyzeDiscards(input, api.rank);
  assert.equal(result.roundId, state.roundId);
  assert.equal(result.revision, state.revision);
  const reference = api.rank(legacy);
  assert.deepEqual(result.candidates.map(({ id, type, shanten, estimatedCopies, value }) =>
    ({ tileId: id, type, shanten, effective: estimatedCopies, value })),
  reference.map(({ routes, ...row }) => row));
  assert.deepEqual(reference, rankDiscards(legacy.hand.map(card => card.id), legacy.players[0].melds, legacy, visibleCounts(legacy)));
  result.candidates.forEach((row, index) => {
    assert.ok(input.legal.some(action => action.tileId === row.id));
    const tiedAt = reference.findIndex(candidate => candidate.value === row.value);
    assert.equal(row.rank, tiedAt + 1);
    if (tiedAt !== index) assert.ok(row.type > reference[tiedAt].type);
  });
  assert.ok(result.candidates.length > 1);
  return { input, reference, result };
}

for (const [label, create, win] of options) {
  test(label + ' produces the exact legacy ranks and metrics', () => {
    const state = create();
    if (win) assert.ok(evaluateHand({ hand: state.players[0].hand, melds: [], baoType: state.baoType }).some(result => result.type === win));
    if (label === 'four-bao') assert.ok(game.legalActions(state, 0).some(action => action.type === 'REVEAL_FOUR'));
    const before = game.serialize(state);
    const comparison = compare(state, api.visibleAdviceView(state, 0));
    assert.equal(game.serialize(state), before);
    if (process.env.ADVICE_EVIDENCE) console.log(JSON.stringify({ label, phase: state.phase, ...comparison }));
  });
}

test('a duplicate face maps to a legal physical entity even when the first copy is excluded', () => {
  const state = fixture({ hands: [triplets] });
  const view = api.visibleAdviceView(state);
  const unavailable = view.hand[0];
  view.legal = view.legal.filter(action => action.tileId !== unavailable.id);
  const result = analyzeDiscards(adviceInput(view), api.rank);
  const row = result.candidates.find(row => row.type === unavailable.type);
  assert.ok(row);
  assert.notEqual(row.id, unavailable.id);
  assert.ok(view.legal.some(action => action.tileId === row.id));
});

test('different hidden wall and hand identities yield identical advice and public scene', () => {
  const initial = fixture({ melds: [{ seat: 2, kind: 'CONCEALED_KONG', types: [17, 17, 17, 17] }] });
  const hidden = structuredClone(initial);
  const hand = hidden.players[1].hand;
  const wallIndex = hidden.wall.findIndex(id => id.slice(0, 3) !== hand[0].slice(0, 3));
  [hand[0], hidden.wall[wallIndex]] = [hidden.wall[wallIndex], hand[0]];
  hidden.wall.reverse();
  game.assertState(hidden);
  assert.notEqual(game.serialize(initial), game.serialize(hidden));
  const input = state => adviceInput(api.visibleAdviceView(state));
  const original = input(initial);
  assert.deepEqual(input(hidden), original);
  assert.deepEqual(analyzeDiscards(input(hidden), api.rank).candidates, analyzeDiscards(original, api.rank).candidates);
  assert.deepEqual(original.players[2].melds[0], { kind: 'CONCEALED_KONG', tiles: [] });
  for (const id of [...initial.players[1].hand, ...initial.players[2].melds[0].tiles, ...initial.wall]) {
    assert.ok(!JSON.stringify(original).includes(id), id);
  }
  const snapshot = state => project(state, api.buildView(state));
  assert.deepEqual(snapshot(initial), snapshot(hidden));
});

test('worker replies from a cancelled revision or a disposed view cannot publish', () => {
  const messages = [];
  const delivered = [];
  const worker = {
    events: new Map(),
    addEventListener(name, handler) { this.events.set(name, handler); },
    postMessage(message) { messages.push(message); },
    reply(id) { this.events.get('message')({ data: { id, result: id } }); },
    terminate() { this.terminated = true; },
  };
  const client = createAdviceClient((key, result) => delivered.push({ key, result }), assert.fail, () => worker);
  client.request('revision-1', {});
  client.cancel();
  client.request('revision-2', {});
  worker.reply(messages[0].id);
  assert.deepEqual(delivered, []);
  worker.reply(messages[1].id);
  assert.deepEqual(delivered, [{ key: 'revision-2', result: messages[1].id }]);
  client.request('next-round', {});
  client.dispose();
  assert.equal(worker.terminated, true);
  worker.reply(messages[2].id);
  assert.equal(delivered.length, 1);
});
