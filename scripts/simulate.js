'use strict';
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { createGame, dispatch, makeAction, getPlayerView, assertState } = require('../web/src/engine/game');
const { chooseAction } = require('../web/src/engine/ai');
const { SYSTEM } = require('../web/src/engine/session');

function play(seed, rounds,options={}) {
  let state = createGame({ seed, sessionId: 'simulation-' + seed });
  const results = [];
  let maxDecisionMs = 0;
  let steps = 0;
  while (results.length < rounds) {
    assert.ok(steps++ < rounds * 1600, '对局未在限定步数内结束');
    if (['SETTLED', 'DRAWN'].includes(state.phase)) {
      results.push({ round: state.round, kind: state.settlement.kind, winners: state.settlement.winners, scores: state.players.map(p => p.score) });
      if (results.length === rounds) break;
      const next = dispatch(state, makeAction(state, 'NEXT_ROUND', 0)); assert.ok(next.ok, next.error); state = next.state; continue;
    }
    let option; let seat = null;
    if (SYSTEM[state.phase]) option = { type: SYSTEM[state.phase] };
    else {
      seat = state.phase === 'RESPONSE' ? [1, 2, 3].map(d => (state.response.fromSeat + d) % 4).find(s => !state.response.answers.some(a => a.seat === s)) : state.currentSeat;
      const start = performance.now();
      option = chooseAction(getPlayerView(state, seat),options);
      maxDecisionMs = Math.max(maxDecisionMs, performance.now() - start);
      assert.ok(option, '电脑无行动');
    }
    const result = dispatch(state, makeAction(state, option.type, seat, option));
    assert.ok(result.ok, result.error); state = result.state; assertState(state);
  }
  return { state, results, steps, maxDecisionMs };
}
if (require.main === module) {
  const rounds = Number(process.argv[3] || 3);
  assert.ok(Number.isInteger(rounds) && rounds > 0 && rounds <= 100, '局数需为1~100');
  const difficulty=process.argv[4]||'casual';assert.ok(['casual','challenge'].includes(difficulty),'电脑打法需为casual或challenge');
  const result = play(process.argv[2] || 'yugan-demo', rounds,{difficulty});
  console.log(JSON.stringify({ seed: result.state.seed, difficulty, rounds: result.results, actions: result.steps, maxDecisionMs: Math.round(result.maxDecisionMs) }, null, 2));
}
module.exports = { play };
