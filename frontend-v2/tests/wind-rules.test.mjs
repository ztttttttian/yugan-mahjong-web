import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveSession} from '../src/adapters/live-session.js';
import {decideAction} from '../src/ai/runtime.js';
import {experimentInput,analyze,examples} from '../src/lab/analysis.js';
import {checkReplay} from '../src/replay/archive.js';
import {api,game,fixture,ids,act,response,windHu,windHand} from './wind-fixtures.mjs';

test('任意三种不同风牌的全部四组和排列均合法；重复或混合字牌不算顺子',()=>{
 for(const group of api.WIND_SEQUENCES){
  for(const a of group)for(const b of group.filter(x=>x!==a)){
   const c=group.find(x=>x!==a&&x!==b);
   assert.equal(api.isSequence([a,b,c]),true);
   assert.equal(api.isSequence([a,b,c],api.DRAGON_RULES),false);
  }
  for(const incoming of group){
   const owned=group.filter(x=>x!==incoming),state=response({owned,incoming});
   const chow=game.legalActions(state,0).find(a=>a.choice==='CHOW'&&a.tileIds.every(id=>owned.includes(api.tile(id).type)));
   assert.ok(chow,group+' incoming '+incoming);
   const after=act(state,'RESPOND',0,chow);
   assert.equal(after.players[0].melds[0].kind,'CHOW');
   assert.deepEqual(after.players[0].melds[0].tiles.map(id=>api.tile(id).type).sort(),group);
   assert.equal(game.assertState(after),true);
  }
 }
 for(const group of [[27,27,28],[28,29,29],[27,28,31],[30,31,32],[31,31,33],[5,6,8],[7,8,9]])
  assert.equal(api.isSequence(group),false);
 assert.equal(api.isSequence([31,32,33]),true);
});

test('风牌只吃上家；宝可按本风牌吃碰杠，不得替代另一种风牌或三元牌',()=>{
 for(const from of [1,2])assert.equal(game.legalActions(response({from,owned:[28,29]}),0).some(a=>a.choice==='CHOW'),false);
 for(const bao of [21,27,28,29,30]){
  const state=response({bao,owned:[28,29]});
  assert.ok(game.legalActions(state,0).some(a=>a.choice==='CHOW'));
 }
 for(const owned of [[28,21],[29,21],[31,21],[28,28]]){
  const state=response({owned,bao:21});
  assert.equal(game.legalActions(state,0).some(a=>a.choice==='CHOW'),false);
 }
 const pong=response({owned:[27,27],incoming:27,bao:27});
 assert.ok(game.legalActions(pong,0).some(a=>a.choice==='PONG'));
 const kong=response({owned:[27,27,27],incoming:27,bao:27});
 assert.ok(game.legalActions(kong,0).some(a=>a.choice==='KONG'));
 const wild=response({owned:[27,21,21],incoming:27,bao:21});
 assert.equal(game.legalActions(wild,0).some(a=>a.choice==='PONG'||a.choice==='KONG'),false);
});

test('四种风牌组合均可普通胡，本牌优先，宝可补缺风但不会误判碰碰胡',()=>{
 for(const winds of api.WIND_SEQUENCES){
  const types=[0,1,2,3,4,5,9,10,11,...winds,18,18];
  const natural=api.evaluateHand({hand:ids(types),baoType:33});
  assert.equal(natural.find(p=>p.type==='normal').base,2);
  assert.equal(natural.some(p=>p.type==='triplets'),false);
  const ownBao=api.evaluateHand({hand:ids(types),baoType:winds[0]}).find(p=>p.type==='normal');
  assert.equal(ownBao.base,2);assert.equal(ownBao.usesWild,false);
  const withBao=types.slice();withBao[types.indexOf(winds[0])]=33;
  const proof=api.evaluateHand({hand:ids(withBao),baoType:33}).find(p=>p.type==='normal');
  assert.equal(proof.base,1);assert.equal(proof.usesWild,true);
  assert.ok(proof.substitutions[0].toType>=27 && proof.substitutions[0].toType<=30);
  assert.equal(api.evaluateHand({hand:ids(types),baoType:33,rules:api.DRAGON_RULES}).length,0);
 }
});

test('截图东风点炮可胡，四筒宝、东、北均听；新旧规则缓存独立',()=>{
 const state=windHu(),old=windHu('dragon'),own=state.players[0];
 const input={hand:own.hand,melds:own.melds,baoType:state.baoType};
 for(let i=0;i<2;i++){
  assert.deepEqual(api.waitingTiles({...input,rules:api.DRAGON_RULES}),[]);
  const waits=api.waitingTiles({...input,rules:api.RULES});
  assert.deepEqual(waits.map(x=>x.type),[21,27,30]);
  assert.deepEqual(waits.map(x=>x.candidates.find(p=>p.type==='normal').base),[1,2,2]);
 }
 assert.deepEqual(game.legalActions(state,0).map(a=>a.choice),['HU','CHOW','PASS']);
 assert.deepEqual(game.legalActions(old,0).map(a=>a.choice),['PASS']);
 assert.deepEqual(api.buildView(state).waits.map(x=>x.type),[21,27,30]);
 const c=api.countsOf(own.hand);
 assert.equal(api.routeShanten(c,own.melds,21,true,true).normal,0);
 assert.ok(api.routeShanten(c,own.melds,21,true,false).normal>0);
 const proof=api.evaluateHand({...input,hand:own.hand.concat(state.response.tileId)}).find(p=>p.type==='normal');
 assert.equal(proof.base,2);
 assert.deepEqual(proof.groups.find(g=>g.kind==='sequence'&&g.cards.every(c=>c.type>=27)).cards.map(c=>c.asType),[27,28,29]);
});

test('四算法都等待真人胡牌响应，点击胡后亮四家手牌及真实组合',()=>{
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  let saved,view;const jobs=new Map();let ticket=0;
  const session=createLiveSession(api,windHu(),{options:{algorithm,speed:'fast'},timers:{setTimer(fn){jobs.set(++ticket,fn);return ticket;},clearTimer:id=>jobs.delete(id)},save:s=>saved=s,update:v=>view=v,present(){}});
  assert.equal(jobs.size,0);assert.equal(saved.phase,'RESPONSE');assert.equal(saved.players[0].hand.length,10);
  assert.ok(view.actions.some(a=>a.type==='HU'));assert.deepEqual(view.waits.map(x=>x.type),[21,27,30]);
  const wall=saved.wall.slice(),hu=view.actions.find(a=>a.type==='HU').choices[0];
  assert.equal(session.submit({type:'HU',key:hu.key,revision:view.revision}).ok,true);
  assert.equal(saved.phase,'SETTLED');assert.deepEqual(saved.settlement.winners,[0]);assert.equal(saved.settlement.discarder,3);
  assert.deepEqual(saved.wall,wall);const result=api.buildView(saved).review;
  assert.ok(result.players.every(p=>p.hand.length>0));assert.equal(result.details[0].base,2);
  assert.equal(saved.settlement.nextDealer,0);session.dispose();
 }
});

test('四种真实算法使用相同合法动作，电脑也能识别风牌胡牌',()=>{
 const state=windHu();
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  const decision=decideAction(api,game.getPlayerView(state,0),{algorithm,iterations:16,horizon:2,budgetMs:Infinity});
  assert.equal(decision.action.choice,'HU');assert.equal(decision.diagnostics.algorithm,algorithm);
 }
});

test('升级已有三元规则牌局仅更换规则和记录，不改牌墙手牌分数；历史棋谱可复现',()=>{
 let legacy=game.createGame({seed:'wind-upgrade',sessionId:'wind-upgrade',rules:api.LEGACY_RULES});
 for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])legacy=act(legacy,type,null);
 const dragon=act(legacy,'ADOPT_DRAGON_RULES',null);
 assert.deepEqual(dragon.rules,api.DRAGON_RULES);
 assert.deepEqual(game.replay(game.replayRecord(dragon)),dragon);
 const paused=act(dragon,'PAUSE',0),updated=game.adoptRules(paused);
 for(const key of ['players','wall','ledger','discards','response','paused','currentSeat','phase','lastDraw','baoType'])assert.deepEqual(updated[key],paused[key],key);
 assert.deepEqual(updated.actionLog.slice(-3).map(a=>a.type),['ADOPT_WIND_RULES','ADOPT_DEALER_RULES','ADOPT_SEVEN_PAIRS_RULES']);assert.equal(updated.rules.windChow,true);
 assert.equal(game.adoptRules(updated),updated);
 assert.deepEqual(checkReplay(game.replayRecord(updated)),game.replayRecord(updated));
 assert.deepEqual(game.replay(game.replayRecord(updated)),updated);
 const pending=windHu('dragon'),migrated=game.adoptRules(pending);
 assert.deepEqual(game.legalActions(migrated,0).map(a=>a.choice),['HU','CHOW','PASS']);
});

test('实验室可以构造风牌吃组及截图胡牌，重复风牌吃组仍被拒绝',()=>{
 for (const [name,base] of [['任意三风 · 无宝普通胡',2],['任意三风 · 宝代东',1]]) {
  const preset=examples.find(x=>x.name===name);assert.ok(preset);
  assert.equal(analyze(api,{melds:[],discards:[],...preset},'hu').proofs.find(p=>p.type==='normal').base,base);
 }
 const draft={hand:[0,1,2,5,5,5,11,11,27,28,29],bao:21,discards:[],melds:[{seat:0,kind:'CHOW',types:[12,13,14]}]};
 const result=analyze(api,draft,'hu');assert.equal(result.proofs.find(p=>p.type==='normal').base,2);
 const windOpen={hand:[0,1,2,3,4,5,9,10,11,18,18],bao:33,discards:[],melds:[{seat:0,kind:'CHOW',types:[27,29,30]}]};
 assert.ok(experimentInput(api,windOpen,'hu'));
 assert.equal(analyze(api,windOpen,'hu').proofs.find(p=>p.type==='normal').base,2);
 windOpen.melds[0].types=[27,27,30];assert.throws(()=>experimentInput(api,windOpen,'hu'),/不同风牌/);
});
