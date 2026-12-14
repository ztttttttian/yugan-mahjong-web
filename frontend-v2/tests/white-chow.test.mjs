import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createLiveSession} from '../src/adapters/live-session.js';
import {lessons} from '../src/adapters/lessons.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js'),game=api.game;
const hand=[1,3,8,11,14,21,22,23,26,26,29,31,32];
const act=(s,type,seat,p={})=>{const r=game.dispatch(s,game.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
function response({bao=9,from=3,owned=hand,modern=true}={}){
 const hands=[owned,[],[],[]];hands[from]=[33];
 let state=fixture({currentSeat:from,bao,hands,melds:[{seat:2,kind:'PONG',types:[7,7,7]}]});
 if(modern)state=game.adoptRules(state);
 const drawn=state.wall.findIndex(id=>api.tile(id).type===25);[state.wall[0],state.wall[drawn]]=[state.wall[drawn],state.wall[0]];
 state=act(state,'DISCARD',from,{tileId:state.players[from].hand.find(id=>api.tile(id).type===33)});
 for(const seat of [1,2,3].filter(x=>x!==from))state=act(state,'RESPOND',seat,game.legalActions(state,seat).find(a=>a.choice==='PASS'));
 return state;
}
test('截图手牌中发吃上家白板；旧待响应存档升级后给出吃和过',()=>{
 const old=response({modern:false});assert.deepEqual(game.legalActions(old,0).map(x=>x.choice),['PASS']);
 const state=game.adoptRules(old),choices=game.legalActions(state,0);
 assert.deepEqual(choices.map(x=>x.choice),['CHOW','PASS']);
 assert.deepEqual(choices[0].tileIds.map(id=>api.tile(id).type).sort(),[31,32]);
 assert.equal(state.players[0].hand.length,13);
});
test('四算法均保留真人吃牌响应，不自动过牌或继续摸牌',()=>{
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  let saved,view;const jobs=new Map();let ticket=0;
  const session=createLiveSession(api,response(),{options:{algorithm,speed:'fast'},timers:{setTimer(fn){jobs.set(++ticket,fn);return ticket;},clearTimer:id=>jobs.delete(id)},save:s=>saved=s,update:v=>view=v,present(){}});
  assert.equal(saved.phase,'RESPONSE');assert.equal(saved.response.answers.some(a=>a.seat===0),false);
  assert.deepEqual(view.actions.map(x=>x.type),['CHOW','PASS']);assert.equal(saved.players[0].hand.length,13);
  assert.equal(jobs.size,0,'只有真人待响应时不再自动推进');
  const choice=view.actions.find(x=>x.type==='CHOW').choices[0],wall=saved.wall.length;
  assert.equal(session.submit({type:'CHOW',key:choice.key,revision:view.revision}).ok,true);
  assert.equal(saved.currentSeat,0);assert.equal(saved.phase,'DISCARD');assert.equal(saved.wall.length,wall);
  assert.equal(saved.players[0].hand.length,11);assert.deepEqual(saved.players[0].melds[0].tiles.map(id=>api.tile(id).type).sort(),[31,32,33]);
  assert.equal(game.assertState(saved),true);session.dispose();
 }
});
test('中发白中任一张为宝时仍可本牌吃白；数字宝不能替代缺少的中或发',()=>{
 for(const bao of [9,31,32,33])assert.ok(game.legalActions(response({bao}),0).some(a=>a.choice==='CHOW'));
 for(const owned of [[31,9],[32,9],[9,9]]){
  const state=response({bao:9,owned});
  assert.equal(game.legalActions(state,0).some(a=>a.choice==='CHOW'),false);
 }
});
test('非上家的白板不能吃，已经过牌并摸八筒后也不能补吃',()=>{
 for(const from of [1,2]){
  const state=response({from});
  assert.equal(game.legalActions(state,0).some(a=>a.choice==='CHOW'),false);
 }
 let state=response();
 while(state.phase==='RESPONSE'){
  const seat=[0,1,2,3].find(i=>i!==state.response.fromSeat&&!state.response.answers.some(a=>a.seat===i));
  state=act(state,'RESPOND',seat,game.legalActions(state,seat).find(a=>a.choice==='PASS'));
 }
 state=act(state,'DRAW',null);
 assert.equal(state.players[0].hand.length,14);assert.equal(api.tile(state.lastDraw.tileId).type,25);
 assert.equal(game.legalActions(state,0).some(a=>a.choice==='CHOW'),false);assert.equal(game.assertState(state),true);
});
test('吃牌教学明确包含中发白，题目由当前引擎验证',()=>{
 const lesson=lessons.find(x=>x.title==='吃牌');assert.match(lesson.note,/中.*发.*白/);
 const quiz=lesson.practice(api);assert.equal(quiz.correct,1);assert.match(quiz.reason,/中.*发.*白/);
});
