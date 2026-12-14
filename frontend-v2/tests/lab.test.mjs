import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { analyze, benchmark, examples, experimentInput } from '../src/lab/analysis.js';
import { playRound, scenario, settings, summarize, timing } from '../src/lab/batch.js';
import { localRecords, recordKey, roundsCsv, storeRecords, summaryCsv } from '../src/lab/export.js';
import { analyzeDiscards, adviceInput } from '../src/adapters/discard-advice.js';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const { play } = require('../../scripts/simulate.js');
const draft = index => ({ melds: [], discards: [], ...structuredClone(examples[index]) });

test('ordinary and seven-star evidence follow actual engine routes and wildcard targets', () => {
  const ordinary = analyze(api, draft(0), 'hu');
  assert.equal(ordinary.proofs[0].type, 'normal');
  assert.ok(ordinary.proofs[0].groups.flatMap(row => row.cards).some(card => card.face === 'Haku' && card.wild));
  const special = analyze(api, draft(2), 'hu');
  assert.equal(special.proofs[0].type, 'sevenStars');
  assert.equal(special.proofs[0].groups[0].cards.length, 14);
});
test('shape and exposed information feed the actual candidate ordering and reconcile all effective counts', () => {
  for (const i of [0, 3, 4, 5]) {
    const input = draft(i);
    const actual = analyze(api, input, 'discard');
    const expected = analyzeDiscards(adviceInput(experimentInput(api, input, 'discard')), api.rank);
    assert.deepEqual(actual.candidates.map(row => [row.type, row.value]), expected.candidates.map(row => [row.type, row.value]));
    for (const row of actual.candidates) assert.equal(row.estimatedCopies, row.kinds.reduce((total, kind) => total + kind.available, 0));
    input.hand.pop();
    const shape = analyze(api, input, 'shape');
    const view = experimentInput(api, input, 'shape');
    const routes = api.routeShanten(api.countsOf(view.hand.map(tile => tile.id)), view.players[0].melds, view.baoType);
    assert.equal(shape.routes.best, routes.best);
    assert.equal(shape.estimated, shape.kinds.reduce((acc, kind) => acc + kind.available, 0));
  }
});
test('invalid count, fifth copy, opponent concealed kong and illegal chow are rejected', () => {
  const hand = draft(0);
  hand.hand.pop();
  assert.throws(() => experimentInput(api, hand, 'hu'), /14 张/);
  hand.hand.push(27);
  hand.discards = [33,33,33,33];
  assert.throws(() => experimentInput(api, hand, 'hu'), /超过四张/);
  hand.discards = [];
  hand.melds = [{ seat: 1, kind: 'CONCEALED_KONG', types: [8,8,8,8] }];
  assert.throws(() => experimentInput(api, hand, 'hu'), /暗杠/);
  hand.melds = [{ seat: 1, kind: 'CHOW', types: [7,8,9] }];
  assert.throws(() => experimentInput(api, hand, 'hu'), /连续三张/);
});
test('mixed recipes rotate fairly, keep paired seeds and reproduce an actual round', () => {
  const config = settings({ name: '复测', rounds: 4, seed: 'lab-test', mode: 'mixed' });
  const cases = [0,1,2,3].map(index => scenario(config, index));
  assert.equal(new Set(cases.map(row => row.seed)).size, 1);
  assert.deepEqual(cases.map(row => row.strategies.indexOf('challenge')), [0,1,2,3]);
  assert.equal(new Set([0,1,2,3,4,5].map(index => scenario({ ...config, mode:'pairs' }, index).strategies.join())).size, 6);
  const setup = scenario({ ...config, mode: 'challenge' }, 0);
  const legacyApi={...api,game:{...api.game,createGame:options=>api.game.createGame({...options,rules:api.LEGACY_RULES})}};
  const run = playRound(legacyApi, setup);
  const authority = play(setup.seed, 1, { difficulty: 'challenge' });
  assert.deepEqual(run.scores, authority.results[0].scores);
  assert.deepEqual(run.winners, authority.results[0].winners);
  assert.equal(run.steps, authority.state.revision);
  const repeat = playRound(legacyApi, setup);
  assert.deepEqual({ ...repeat, decisions: null }, { ...run, decisions: null });
  const limited = playRound(api, setup, 1);
  const summary = summarize([run, limited]);
  assert.equal(summary.natural, 1);
  assert.equal(summary.errors, 1);
  assert.equal(summary.strategies.challenge.players, 4);
});
test('statistics and CSV share scope, and experiment store leaves save untouched', () => {
  const setup = scenario({ mode: 'mixed', seed: 'csv' }, 0);
  const row = playRound(api, setup);
  const record = { id: 'test', version:'test', config:{ name:'=unsafe', seed: 'csv', rounds: 1 },
    rows: [row], elapsedMs: 1, summary: summarize([row]) };
  assert.ok(summaryCsv(record).startsWith('\uFEFF'));
  assert.ok(summaryCsv(record).includes("'=unsafe"));
  assert.ok(roundsCsv(record).includes(row.seed));
  assert.deepEqual(timing([1,2,3,4]), { n:4, mean:2.5, median:2.5, p95:4 });
  const data = new Map([['lintable.v2.game', 'keep']]);
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  storeRecords(storage, [record]);
  assert.equal(localRecords(storage)[0].id, record.id);
  assert.ok(data.has(recordKey));
  assert.equal(data.get('lintable.v2.game'), 'keep');
});
test('benchmark obtains consistent engine output across all measured operations', () => {
  const rows = benchmark(api);
  assert.equal(rows.length, 6);
  assert.ok(rows.every(row => row.n === 25 && row.initialMs >= 0 && row.median >= 0));
});
