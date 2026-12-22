import test from 'node:test';
import assert from 'node:assert/strict';
import {api,game,fixture,ids,act,response} from './wind-fixtures.mjs';
import {decideAction} from '../src/ai/runtime.js';
import {DEALER_RULES} from '../src/engine/config.js';
const types=[0,0,3,3,6,6,9,9,12,12,15,15,27,27];
const seven=(hand,baoType=null,rules=api.RULES,melds=[])=>api.evaluateHand({hand:ids(hand),baoType,rules,melds}).find(p=>p.type==='sevenPairs');
test('七小对独立牌型：七组证据、无宝8分、宝本用仍8分、四张同牌计两对',()=>{
 for(const hand of [types,[0,0,0,0,6,6,9,9,12,12,15,15,27,27]]){
  const p=seven(hand,27);assert.equal(p.base,8);assert.equal(p.usesWild,false);assert.equal(p.groups.length,7);
  assert.equal(new Set(p.groups.flatMap(g=>g.cards.map(c=>c.id))).size,14);
  assert.ok(p.groups.every(g=>g.cards.length===2&&g.cards[0].asType===g.cards[1].asType));
 }
 assert.equal(seven(types,null,DEALER_RULES),undefined);
});
test('七小对宝牌填补一至四个缺口，按实际替代计2分',()=>{
 for(let n=1;n<=4;n++){
  const hand=types.slice();for(let i=0;i<n;i++)hand[i*2]=33;
  const p=seven(hand,33);assert.ok(p);assert.equal(p.base,2);assert.equal(p.substitutions.length,n);
 }
 assert.equal(seven(types.slice(1)),undefined);
 assert.equal(seven([0,0,3,3,6,6,9,9,12,12,15,15,27,28]),undefined);
});
test('七小对不允许副露，听牌缓存区分新旧规则，向听包含七小对',()=>{
 const hand=ids(types.slice(1));
 const before=api.waitingTiles({hand,baoType:null,rules:DEALER_RULES});assert.equal(before.length,0);
 const waits=api.waitingTiles({hand,baoType:null});assert.deepEqual(waits.map(x=>x.type),[0]);
 assert.ok(waits[0].candidates.some(x=>x.type==='sevenPairs'));
 assert.equal(api.waitingTiles({hand,baoType:null,rules:DEALER_RULES}).length,0);
 assert.equal(api.routeShanten(api.countsOf(hand),[],null).sevenPairs,0);
 assert.equal(api.routeShanten(api.countsOf(ids(types)),[],null).sevenPairs,-1);
 const melds=[{kind:'PONG',tiles:ids([30,30,30])}];
 assert.equal(seven(types.slice(3),null,api.RULES,melds),undefined);
 assert.equal(api.routeShanten(api.countsOf(hand),melds,null).sevenPairs,Infinity);
});
test('真人七小对自摸结算且胡家接庄，四种电脑算法均能选择胡牌',()=>{
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  let s=game.adoptRules(fixture({currentSeat:0,bao:33,hands:[types,[],[],[]]}));
  const view=game.getPlayerView(s,0),decision=decideAction(api,view,{algorithm,iterations:8,budgetMs:Infinity});
  assert.ok(['HU','SELF_HU'].includes(decision.action.type),JSON.stringify(decision.action));
  s=act(s,decision.action.type,0,decision.action);
  assert.equal(s.settlement.nextDealer,0);assert.ok(JSON.stringify(s.settlement).includes('sevenPairs'));assert.equal(game.assertState(s),true);
 }
});
test('上家点炮七小对可响应胡牌，不跳过发牌',()=>{
 const s=response({owned:types.slice(1),incoming:0,bao:33});
 assert.ok(game.legalActions(s,0).some(a=>a.choice==='HU'));
 const next=act(s,'RESPOND',0,game.legalActions(s,0).find(a=>a.choice==='HU'));
 assert.ok(JSON.stringify(next.settlement).includes('sevenPairs'));assert.equal(next.settlement.nextDealer,0);
});
test('旧接庄规则升级七小对可回放、幂等，保留旧棋谱结果',()=>{
 const old=game.createGame({seed:'seven-pairs-upgrade',sessionId:'seven-pairs-upgrade',rules:DEALER_RULES});
 const next=game.adoptRules(old);assert.equal(next.actionLog.at(-1).type,'ADOPT_SEVEN_PAIRS_RULES');
 assert.deepEqual(game.replay(game.replayRecord(next)),next);assert.deepEqual(game.replay(game.replayRecord(old)),old);
 assert.equal(game.adoptRules(next),next);
 assert.equal(game.dispatch(next,game.makeAction(next,'ADOPT_SEVEN_PAIRS_RULES',null)).ok,false);
});
