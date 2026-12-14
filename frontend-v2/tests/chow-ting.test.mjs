import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createLiveSession} from '../src/adapters/live-session.js';
import {decideAction,features,modelInfo} from '../src/ai/runtime.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs');
const oldGame=require('../../web/src/engine/game.js'),{fixture,ids}=require('../../tests/helpers.js');
const {isLegalChow,chowOptions}=require('../src/engine/chow.js'),g=api.game;
const act=(s,type,seat,p={})=>{const r=g.dispatch(s,g.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
const upgrade=s=>g.adoptRules(s);
function passRest(s,choice={}){while(s.phase==='RESPONSE'){const seat=[0,1,2,3].find(i=>i!==s.response.fromSeat&&!s.response.answers.some(a=>a.seat===i));const a=g.legalActions(s,seat).find(a=>a.choice===(choice[seat]||'PASS'));assert.ok(a);s=act(s,'RESPOND',seat,a);}return s;}
function allocate(types,meldTypes=[]){const copies=Array(34).fill(0),take=t=>'t'+String(t).padStart(2,'0')+'-'+copies[t]++;const melds=meldTypes.map(m=>({kind:m.kind,tiles:m.types.map(take)}));return {hand:types.map(take),melds};}
export const screenshotOne=[1,8,8,19,21,21,23,24,28,30,30,32,33];
export const screenshotTwo=[1,3,8,8,30,30,33];
const melds=[{kind:'PONG',types:[21,21,21]},{kind:'CHOW',types:[22,23,24]}];
test('四席中发白吃牌逐种穷举：白板宝按本牌吃中，宝不替代缺张',()=>{
 for(let seat=0;seat<4;seat++)for(const target of [31,32,33]){
  const own=[31,32,33].filter(t=>t!==target),h=ids(own),id=ids([target])[0];
  assert.equal(isLegalChow(h,(seat+3)%4,seat,id,h),true);
  assert.equal(isLegalChow(h,(seat+1)%4,seat,id,h),false);
  assert.equal(isLegalChow(h,(seat+3)%4,seat,id,h,api.LEGACY_RULES),false);
 }
 const white=ids([33,33]),red=ids([31])[0];assert.equal(isLegalChow(white,3,0,red,white),false);
 assert.equal(isLegalChow(ids([27,32]),3,0,red,ids([27,32])),false);
 const numeric=ids([4,5]),seven=ids([6])[0];assert.equal(isLegalChow(numeric,3,0,seven,numeric),true);
 const missing=ids([33,4]),six=ids([5])[0];assert.equal(isLegalChow(missing,3,0,six,missing),false);
 assert.equal(isLegalChow(ids([27,28]),3,0,ids([29])[0],ids([27,28]),api.DRAGON_RULES),false);
 assert.equal(isLegalChow(ids([27,28]),3,0,ids([29])[0],ids([27,28]),api.RULES),true);
});
test('截图一真实响应：保留吃/过提示，吃后移交中发白实体且直接出牌',()=>{
 let s=upgrade(fixture({currentSeat:3,bao:33,hands:[screenshotOne,[],[],[31]]}));
 const target=s.players[3].hand.find(id=>api.tile(id).type===31);s=act(s,'DISCARD',3,{tileId:target});
 const choices=g.legalActions(s,0),chow=choices.find(a=>a.choice==='CHOW');assert.ok(chow);
 assert.deepEqual(chow.tileIds.map(id=>api.tile(id).type).sort(),[32,33]);
 let snapshot;const session=new api.LocalSession(s,{setTimer:()=>null,clearTimer(){},onChange:n=>snapshot=n});
 assert.equal(snapshot.phase,'RESPONSE');assert.equal(snapshot.response.answers.some(a=>a.seat===0),false);session.dispose();
 s=passRest(snapshot,{0:'CHOW'});assert.equal(s.currentSeat,0);assert.equal(s.phase,'DISCARD');assert.equal(s.players[0].hand.length,11);
 assert.deepEqual(s.players[0].melds[0].tiles.map(id=>api.tile(id).type).sort(),[31,32,33]);
 assert.equal(s.discards.find(d=>d.id===target).active,false);assert.equal(s.players[0].flyRecords.length,0);assert.equal(g.assertState(s),true);
 s=act(s,'DISCARD',0,{tileId:s.players[0].hand[0]});assert.equal(g.assertState(s),true);assert.deepEqual(g.restore(g.serialize(s)),s);
});

test('宝牌按真实牌面可碰与直杠，认领实体、副露和后续阶段正确',()=>{
 for(const choice of ['PONG','KONG']){
  const count=choice==='PONG'?2:3;
  let s=upgrade(fixture({currentSeat:2,bao:33,hands:[Array(count).fill(33),[],[33],[]]}));
  const target=s.players[2].hand.find(id=>api.tile(id).type===33);s=act(s,'DISCARD',2,{tileId:target});
  const option=g.legalActions(s,0).find(a=>a.choice===choice);assert.ok(option);
  assert.equal(option.tileIds.length,count);assert.ok(option.tileIds.every(id=>api.tile(id).type===33));
  s=passRest(s,{0:choice});const group=s.players[0].melds[0];
  assert.equal(group.kind,choice==='PONG'?'PONG':'EXPOSED_KONG');assert.equal(group.claimedId,target);
  assert.equal(group.tiles.length,count+1);assert.ok(group.tiles.every(id=>api.tile(id).type===33));
  assert.equal(s.phase,choice==='PONG'?'DISCARD':'SUPPLEMENT');assert.equal(s.currentSeat,0);
  assert.equal(g.assertState(s),true);assert.deepEqual(g.restore(g.serialize(s)),s);
 }
});

test('伪造宝替代吃牌、非上家吃牌及不同牌碰杠全部由引擎拒绝',()=>{
 for(const hand of [[27,32],[33,33],[33,33,33]]){
  const own=hand.concat(Array(13-hand.length).fill(null)).filter(t=>t!==null);
  let s=upgrade(fixture({currentSeat:3,bao:33,hands:[own,[],[],[31]]}));const id=s.players[3].hand.find(id=>api.tile(id).type===31);
  s=act(s,'DISCARD',3,{tileId:id});const before=g.serialize(s),tiles=s.players[0].hand.filter(id=>hand.includes(api.tile(id).type));
  for(const choice of ['CHOW','PONG','KONG']){const result=g.dispatch(s,g.makeAction(s,'RESPOND',0,{choice,eventId:s.response.eventId,targetId:id,tileIds:tiles.slice(0,choice==='KONG'?3:2)}));assert.equal(result.ok,false);assert.equal(g.serialize(s),before);}
 }
 let s=upgrade(fixture({currentSeat:1,bao:33,hands:[[32,33],[31],[],[]]}));s=act(s,'DISCARD',1,{tileId:s.players[1].hand.find(id=>api.tile(id).type===31)});assert.equal(g.legalActions(s,0).some(a=>a.choice==='CHOW'),false);
});
test('截图二七张暗手与两组副露，准确听三条、九条、北、白板',()=>{
 const input={...allocate(screenshotTwo,melds),baoType:33},before=JSON.stringify(input),waits=api.waitingTiles(input);
 assert.deepEqual(waits.map(w=>w.type),[2,8,30,33]);assert.ok(waits.every(w=>w.candidates[0].base===1));
 for(let type=0;type<34;type++){const used=new Set(input.hand.concat(input.melds.flatMap(m=>m.tiles))),extra=api.TILES.find(t=>t.type===type&&!used.has(t.id));const candidates=extra?api.evaluateHand({...input,hand:input.hand.concat(extra.id)}):[];
  assert.equal(candidates.length>0,[2,8,30,33].includes(type),String(type));
  for(const candidate of candidates){const cards=candidate.groups.flatMap(g=>g.cards);assert.deepEqual(cards.map(c=>c.id).sort(),input.hand.concat(extra.id).sort());for(const card of cards)if(card.wild)assert.equal(card.type,33);}
 }
 assert.equal(JSON.stringify(input),before);
});
test('吃中发白后听牌、宝在副露中本用不算带宝；胡牌组合保留原始实体',()=>{
 const input={...allocate([0,1,2,9,10,11,18,19,20,27],[{kind:'CHOW',types:[31,32,33]}]),baoType:33};
 const waits=api.waitingTiles(input);assert.deepEqual(waits.map(w=>w.type),[27,33]);assert.equal(waits[0].candidates[0].usesWild,false);assert.equal(waits[0].candidates[0].base,2);assert.equal(waits[1].candidates[0].base,1);
});
test('中发白暗手组可胡，新旧规则缓存独立；原宝本用优先',()=>{
 const types=[4,5,6,11,12,13,24,25,26,31,32,33,15,15],hand=ids(types);
 for(let i=0;i<2;i++){assert.equal(api.evaluateHand({hand,baoType:33,rules:api.LEGACY_RULES}).length,0);const c=api.evaluateHand({hand,baoType:33})[0];assert.equal(c.type,'normal');assert.equal(c.usesWild,false);assert.equal(c.base,2);}
 const wild=ids(types.map(t=>t===31?0:t));assert.deepEqual(api.evaluateHand({hand:wild,baoType:0})[0].substitutions.map(s=>s.toType),[31]);
});
test('听牌不使用隐藏牌墙、不生成第五张，不在完整暗手或结算后显示',()=>{
 const input={...allocate([0,0,0,0,3,4,5,9,10,11,27,27,28]),baoType:33};assert.equal(api.waitingTiles(input).some(w=>w.type===0),false);
 let s=upgrade(fixture({currentSeat:1,bao:33,hands:[screenshotTwo,[],[],[]],melds:melds.map(m=>({...m,seat:0,fromSeat:3}))}));
 const before=JSON.stringify(s),a=api.buildView(s).waits,b=structuredClone(s);b.wall.reverse();b.players[2].hand.reverse();assert.deepEqual(api.buildView(b).waits,a);assert.equal(JSON.stringify(s),before);
 let latest;const live=createLiveSession(api,s,{options:{algorithm:'rules'},timers:{setTimer:()=>null,clearTimer(){}},update:v=>latest=v,present(){},save(){}});assert.deepEqual(latest.waits.map(w=>w.face),['Sou3','Sou9','Pei','Haku']);live.hold('ting',true);live.hold('ting',false);live.dispose();
 const full={...allocate(screenshotTwo.concat(2),melds),baoType:33};assert.deepEqual(api.waitingTiles(full),[]);
});
test('旧存档规则升级保留牌和积分，升级动作可完整复盘且拒绝重复伪造',()=>{
 let s=g.createGame({seed:'dragon-migration',sessionId:'dragon-migration',rules:api.LEGACY_RULES});
 for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])s=act(s,type,null);
 assert.deepEqual(g.replay(g.replayRecord(s)),s);const legacy=oldGame.replay({...g.replayRecord(s),rules:undefined});assert.equal(oldGame.serialize(legacy),g.serialize(s));
 s=act(s,'PAUSE',0);const physical=JSON.stringify([s.players,s.wall,s.ledger]);
 assert.equal(g.dispatch(s,g.makeAction(s,'ADOPT_DRAGON_RULES',0)).ok,false);
 s=g.adoptRules(s);assert.equal(s.paused,true);assert.equal(s.rules.dragonChow,true);assert.equal(JSON.stringify([s.players,s.wall,s.ledger]),physical);
 assert.deepEqual(g.replay(g.replayRecord(s)),s);assert.deepEqual(g.restore(g.serialize(s)),s);assert.equal(g.dispatch(s,g.makeAction(s,'ADOPT_DRAGON_RULES',null)).ok,false);
});
test('四算法保持真实规则、搜索、网络及融合执行路径，新规则共享合法动作边界',()=>{
 let s=g.createGame({seed:'algorithms-regression',sessionId:'algorithms-regression'});for(const t of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])s=act(s,t,null);
 const view=g.getPlayerView(s,s.currentSeat);for(const algorithm of ['rules','mcts','neural','hybrid']){
  const r=decideAction(api,view,{algorithm,difficulty:'challenge',iterations:32,horizon:2,budgetMs:Infinity}),d=r.diagnostics;
  assert.ok(view.legal.some(a=>JSON.stringify(a)===JSON.stringify(r.action)));
  if(algorithm==='mcts'){assert.equal(d.iterations,32);assert.equal(d.networkEvaluations,0);}
  if(algorithm==='neural'){assert.ok(d.networkEvaluations>0);assert.equal(d.ruleEvaluations,0);}
  if(algorithm==='hybrid'){assert.ok(d.networkEvaluations>0);assert.ok(d.ruleEvaluations>0);assert.equal(d.iterations,32);}
 }
 assert.equal(modelInfo.layers[0][0],162);assert.equal(modelInfo.training.examples,12656);
});
