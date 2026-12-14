import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {algorithms} from '../src/ai/catalog.js';
import {decideAction,modelInfo} from '../src/ai/runtime.js';
import {gameOptions,createGameStorage,GAME_SAVE} from '../src/adapters/game-storage.js';
import {createLiveSession} from '../src/adapters/live-session.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js'),game=api.game;
const act=(s,type,seat,p={})=>{const r=game.dispatch(s,game.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
const comp=[0,0,2,3,6,8,9,11,15,18,22,27,28,31];
const start=()=>game.adoptRules(fixture({currentSeat:1,hands:[[],comp,[],[]]}));

test('四算法选择写入牌局、读取和旧存档默认值正确',()=>{
 assert.deepEqual(algorithms.map(x=>x.value),['rules','mcts','neural','hybrid']);
 const memory=new Map(),storage=createGameStorage(game,{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)});
 for(const algorithm of algorithms.map(x=>x.value)){storage.write(start(),{algorithm});assert.equal(storage.read().options.algorithm,algorithm);assert.equal(JSON.parse(memory.get(GAME_SAVE)).options.algorithm,algorithm);}
 assert.equal(gameOptions({algorithm:'unknown'}).algorithm,'rules');
 assert.equal(gameOptions({}).algorithm,'rules');
});
for(const algorithm of ['rules','mcts','neural','hybrid']){
 test(algorithm+' 实际执行对应计算路径并提交合法动作',()=>{
  const state=start(),view=game.getPlayerView(state,1);
  const a=decideAction(api,view,{algorithm,difficulty:'challenge',iterations:32,horizon:2,budgetMs:Infinity}),d=a.diagnostics;
  assert.ok(view.legal.some(x=>JSON.stringify(x)===JSON.stringify(a.action)));assert.equal(d.algorithm,algorithm);
  if(algorithm==='rules'){assert.equal(d.networkEvaluations,0);assert.equal(d.iterations,0);assert.ok(d.ruleEvaluations>0);}
  if(algorithm==='mcts'){assert.equal(d.iterations,32);assert.equal(d.networkEvaluations,0);assert.ok(d.nodes>1);}
  if(algorithm==='neural'){assert.ok(d.networkEvaluations>0);assert.equal(d.ruleEvaluations,0);assert.equal(d.iterations,0);}
  if(algorithm==='hybrid'){assert.equal(d.iterations,32);assert.ok(d.networkEvaluations>0);assert.ok(d.ruleEvaluations>0);}
  const next=act(state,a.action.type,1,a.action);assert.equal(game.assertState(next),true);
 });
}
test('神经网络保留真实训练权重、网络结构与验证结果',()=>{
 assert.deepEqual(modelInfo.layers,[[162,32],[32,16],[16,1]]);
 assert.equal(modelInfo.id,'lintable-value-mlp-v2-dragon');assert.equal(modelInfo.training.examples,12656);
 assert.ok(modelInfo.training.validationMSE<modelInfo.training.baselineMSE);
});
test('暂停后拒绝旧 Worker 结果，不会串到下个回合',async()=>{
 const jobs=new Map();let ticket=0,resolve,latest=start(),accepted=0;
 const client={decide(){return new Promise(done=>resolve=done);},cancel(){},dispose(){}};
 const session=createLiveSession(api,latest,{options:{algorithm:'neural'},aiClient:client,timers:{setTimer(fn){jobs.set(++ticket,fn);return ticket;},clearTimer:id=>jobs.delete(id)},save:s=>latest=s,update(){},present(){},decision(){accepted++;}});
 const before=latest.revision,[id,run]=jobs.entries().next().value;jobs.delete(id);run();
 assert.equal(typeof resolve,'function');session.hold('dialog',true);
 resolve(decideAction(api,game.getPlayerView(latest,1),{algorithm:'neural'}));await Promise.resolve();await Promise.resolve();
 assert.equal(latest.revision,before);assert.equal(accepted,0);session.dispose();
});
test('恢复算法同时保留中发白按本牌吃、听牌与规则升级复盘',()=>{
 let state=game.adoptRules(fixture({currentSeat:3,bao:33,hands:[[32,33],[],[],[31]]}));
 const target=state.players[3].hand.find(id=>api.tile(id).type===31);state=act(state,'DISCARD',3,{tileId:target});
 const chow=game.legalActions(state,0).find(a=>a.choice==='CHOW');assert.ok(chow);assert.deepEqual(chow.tileIds.map(id=>api.tile(id).type).sort(),[32,33]);
 const ready=game.adoptRules(fixture({currentSeat:1,bao:33,hands:[[1,3,8,8,30,30,33],[],[],[]],melds:[{seat:0,kind:'PONG',types:[21,21,21]},{seat:0,kind:'CHOW',types:[22,23,24],fromSeat:3}]}));
 assert.deepEqual(api.buildView(ready).waits.map(x=>x.type),[2,8,30,33]);
 let s=game.createGame({seed:'replay-upgrade',sessionId:'replay-upgrade',rules:api.LEGACY_RULES});for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])s=act(s,type,null);
 s=game.adoptRules(s);assert.deepEqual(game.replay(game.replayRecord(s)),s);
});
