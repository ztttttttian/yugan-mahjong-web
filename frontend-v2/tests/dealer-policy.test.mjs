import test from 'node:test';
import assert from 'node:assert/strict';
import {checkReplay} from '../src/replay/archive.js';
import {roundReview} from '../src/adapters/round-review.js';
import {api,game,act,selfDraw,discardWin,tripleWin,drawn} from './dealer-fixtures.mjs';

function checkNextRound(terminal,expected){
 assert.equal(terminal.settlement.nextDealer,expected);
 const view=api.buildView(terminal);
 assert.equal(view.review.nextDealer,terminal.players[expected].nickname);
 assert.equal(roundReview(terminal,view).nextDealer,expected);
 let state=act(terminal,'NEXT_ROUND',0);
 assert.equal(state.dealer,expected);assert.equal(state.currentSeat,expected);
 assert.equal(state.round,terminal.round+1);assert.equal(state.phase,'OPEN_ROLL');
 assert.equal(state.dealerRoll,null);assert.equal(state.settlement,null);
 assert.deepEqual(state.players.map(p=>p.score),terminal.players.map(p=>p.score));
 assert.deepEqual(state.ledger,terminal.ledger);
 for(const type of ['ROLL_OPEN','DEAL','BEGIN'])state=act(state,type,null);
 assert.equal(state.dealer,expected);assert.equal(state.currentSeat,expected);
 assert.equal(state.phase,'DISCARD');
 assert.deepEqual(state.players.map(p=>p.hand.length),[0,1,2,3].map(seat=>seat===expected?14:13));
 assert.equal(game.assertState(state),true);
}

test('新牌局使用胡家或一炮三响点炮者接庄，历史规则配置独立保留',()=>{
 assert.equal(game.createGame({seed:'dealer-profile'}).rules.dealerPolicy,'winner-or-triple-discarder');
 for(const rules of [api.LEGACY_RULES,api.DRAGON_RULES,api.WIND_RULES]){
  assert.equal(game.createGame({seed:'old-dealer',rules}).rules.dealerPolicy,'dealer-win-or-draw-stays-else-clockwise');
 }
 assert.throws(()=>game.createGame({rules:{...api.RULES,dealerPolicy:'unknown'}}),/dealerPolicy/);
 assert.throws(()=>game.createGame({rules:{...api.RULES,windChow:false}}),/windChow/);
});

test('自摸胡：四个原庄与四个胡家全部16种情况，均由胡家接庄并实际先发14张',()=>{
 for(let dealer=0;dealer<4;dealer++)for(let winner=0;winner<4;winner++){
  const state=selfDraw(dealer,winner);
  assert.equal(state.settlement.selfDraw,true);assert.deepEqual(state.settlement.winners,[winner]);
  checkNextRound(state,winner);
 }
});

test('点炮胡：全部48种原庄、胡家与点炮者组合，下一局实际庄家为胡家',()=>{
 for(let dealer=0;dealer<4;dealer++)for(let winner=0;winner<4;winner++)for(let from=0;from<4;from++){
  if(from===winner)continue;
  const state=discardWin(dealer,winner,from);
  assert.equal(state.settlement.selfDraw,false);assert.equal(state.settlement.discarder,from);
  assert.deepEqual(state.settlement.winners,[winner]);checkNextRound(state,winner);
 }
});

test('一炮三响：四个原庄与四个点炮者全部16种情况，点炮者接庄并实际先发14张',()=>{
 for(let dealer=0;dealer<4;dealer++)for(let from=0;from<4;from++){
  const state=tripleWin(dealer,from);
  assert.equal(state.settlement.triple,true);assert.equal(state.settlement.winners.length,3);
  assert.equal(state.settlement.discarder,from);assert.ok(!state.settlement.winners.includes(from));
  checkNextRound(state,from);
 }
});

test('普通摸牌或杠后补牌耗尽的流局，均由原庄连庄',()=>{
 for(const kind of ['DRAW','SUPPLEMENT'])for(let dealer=0;dealer<4;dealer++){
  const state=drawn(dealer,kind);
  assert.equal(state.settlement.kind,'draw');assert.deepEqual(state.settlement.winners,[]);
  checkNextRound(state,dealer);
 }
});

test('旧实时存档已结算未开下一局时，接庄规则升级修正下一庄且保留手牌、账本和暂停状态',()=>{
 const cases=[[selfDraw(0,2,'wind'),2],[discardWin(1,3,2,'wind'),3],[tripleWin(0,3,'wind'),3],[drawn(2,'DRAW','wind'),2]];
 for(const [terminal,expected]of cases){
  const paused=act(game.restore(game.serialize(terminal)),'PAUSE',0);
  const next=game.adoptRules(paused);
  for(const key of ['players','wall','ledger','discards','response','paused','currentSeat','phase','lastDraw','baoType','dealer'])
   assert.deepEqual(next[key],paused[key],key);
  assert.deepEqual({...next.settlement,nextDealer:0},{...paused.settlement,nextDealer:0});
  assert.equal(next.settlement.nextDealer,expected);assert.deepEqual(next.initialRules,paused.initialRules);
  assert.equal(next.actionLog.at(-1).type,'ADOPT_SEVEN_PAIRS_RULES');assert.deepEqual(next.rules,api.RULES);
  assert.equal(game.adoptRules(next),next);
  checkNextRound(act(next,'RESUME',0),expected);
 }
});

test('接庄规则升级动作可回放且只允许系统执行，不会反复升级',()=>{
 let old=game.createGame({seed:'dealer-upgrade',sessionId:'dealer-upgrade',rules:api.WIND_RULES});
 for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])old=act(old,type,null);
 const denied=game.dispatch(old,game.makeAction(old,'ADOPT_DEALER_RULES',0));
 assert.equal(denied.ok,false);assert.equal(denied.state,old);
 const paused=act(old,'PAUSE',0),updated=game.adoptRules(paused);
 assert.deepEqual(updated.initialRules,api.WIND_RULES);assert.equal(updated.paused,true);
 const record=checkReplay(game.replayRecord(updated));assert.deepEqual(game.replay(record),updated);
 const duplicate=game.dispatch(updated,game.makeAction(updated,'ADOPT_DEALER_RULES',null));
 assert.equal(duplicate.ok,false);assert.equal(duplicate.state,updated);
 assert.deepEqual(game.replay(checkReplay(game.replayRecord(old))),old);
});

test('旧风牌棋谱保持原接庄行为，新配置才采用胡家和点炮者接庄',()=>{
 const oldSingle=selfDraw(0,2,'wind');assert.equal(oldSingle.settlement.nextDealer,1);
 const oldTriple=tripleWin(0,3,'wind');assert.equal(oldTriple.settlement.nextDealer,0);
 assert.equal(selfDraw(0,2).settlement.nextDealer,2);
 assert.equal(tripleWin(0,3).settlement.nextDealer,3);
});
