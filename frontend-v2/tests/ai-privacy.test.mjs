import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { publicInput } from '../src/ai/public-view.js';
import { decideAction } from '../src/ai/index.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs');
const {fixture}=require('../../tests/helpers.js');
test('四算法统一隐藏他家暗杠实体，本座暗杠保留；原视图不变',()=>{
  const state=fixture({currentSeat:1,melds:[{seat:2,kind:'CONCEALED_KONG',types:[27,27,27,27]}]});
  const view=api.game.getPlayerView(state,1),before=JSON.stringify(view),safe=publicInput(view);
  assert.deepEqual(safe.players[2].melds[0].tiles,[]);assert.equal(JSON.stringify(view),before);
  const own=publicInput({...view,seat:2});assert.equal(own.players[2].melds[0].tiles.length,4);
  const changed=structuredClone(view);changed.players[2].melds[0].tiles=['t28-0','t28-1','t28-2','t28-3'];
  for(const algorithm of ['rules','mcts','neural','hybrid'])assert.deepEqual(
    decideAction(api,view,{algorithm,iterations:32,horizon:2,budgetMs:Infinity}),
    decideAction(api,changed,{algorithm,iterations:32,horizon:2,budgetMs:Infinity}));
});
