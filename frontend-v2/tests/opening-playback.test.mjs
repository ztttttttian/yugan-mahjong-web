import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createAnimationQueue} from '../src/game3d/animation-queue.js';
import {presentationBatches,project} from '../src/adapters/engine-presentation.js';
import {makeDemoFlow,demoSnapshot} from '../src/adapters/demo-flow.js';
import {validateBatch} from '../src/adapters/public-events.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{game}=api;
function opening(sorted=true){
 let state=game.createGame({seed:'complete-opening',sessionId:'complete-opening'});
 const initial=project(state,api.buildView(state)),batches=[];
 for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL']){
  const previous=state,result=game.dispatch(state,game.makeAction(state,type,null));assert.equal(result.ok,true,result.error);state=result.state;
  batches.push(...presentationBatches(api,previous,state,{sorted}).batches);
 }
 return{initial,state,batches};
}
function harness(initial){
 const tracks=[],cues=[];
 const queue=createAnimationQueue({state(){},reconcile(){},notify:event=>cues.push(event),fail:assert.fail,
  animate(previous,batch,emit,done){
   const track={playing:false,killed:false,timeScale(){return this;},play(){this.playing=true;return this;},
    pause(){this.playing=false;},resume(){this.playing=true;},kill(){this.killed=true;this.playing=false;},
    complete(){if(this.playing){batch.events.forEach(emit);done();}},staleComplete(){batch.events.forEach(emit);done();},
   };tracks.push(track);return track;
  },
 });queue.begin(initial);return{queue,tracks,cues};
}

test('真实开局的摇骰、洗牌、码牌、发牌、翻宝和理牌都标为完整开局；牌数与真实发牌一致',()=>{
 for(const sorted of [true,false]){
  const {state,batches}=opening(sorted),types=batches.map(batch=>batch.events[0].type);
  assert.deepEqual(types,['DICE','DICE','SHUFFLE','STACK','DEAL','REVEAL_BAO',...(sorted?['SORT']:[])]);
  assert.ok(batches.every(batch=>batch.opening&&validateBatch(batch)));
  const dealing=batches.find(batch=>batch.events[0].type==='DEAL').snapshot;
  assert.equal(dealing.wall,83);assert.equal(dealing.bao,null);assert.equal(dealing.indicator,null);
  assert.deepEqual([dealing.own.length,...dealing.counts.slice(1)],state.players.map(p=>p.hand.length));
  assert.equal(state.players.reduce((count,p)=>count+p.hand.length,0),53);
  const revealed=batches.find(batch=>batch.events[0].type==='REVEAL_BAO').snapshot;
  assert.equal(revealed.wall,82);assert.ok(revealed.indicator);assert.ok(revealed.bao);
 }
});

test('普通动效关闭仍逐步播放全部七个开局阶段，不会直接从骰子跳到已有手牌',()=>{
 const {initial,batches}=opening(),{queue,tracks,cues}=harness(initial);queue.setMotion(false);batches.forEach(queue.accept);
 for(let index=0;index<batches.length;index++){
  assert.equal(queue.activeType,batches[index].events[0].type);assert.equal(queue.activeOpening,true);
  assert.equal(queue.busy,true);assert.equal(tracks.length,index+1);tracks[index].complete();
  assert.deepEqual(queue.current,batches[index].snapshot);
 }
 assert.equal(queue.busy,false);assert.equal(tracks.length,7);
 assert.deepEqual(cues.map(event=>event.type),['DICE','DICE','SHUFFLE','STACK','DEAL','REVEAL_BAO','SORT']);queue.dispose();
});

test('发牌中关闭普通动效、暂停或进入后台都不会结束发牌；恢复后继续翻宝和理牌',()=>{
 const {initial,batches}=opening(),{queue,tracks}=harness(initial);batches.forEach(queue.accept);
 for(let i=0;queue.activeType!=='DEAL'&&i<10;i++)tracks.at(-1).complete();assert.equal(queue.activeType,'DEAL');
 const deal=tracks.at(-1);queue.setMotion(false);assert.equal(deal.killed,false);
 queue.pause('manual');queue.pause('background');queue.resume('manual');deal.complete();
 assert.equal(queue.activeType,'DEAL');assert.equal(queue.current.wall,136);
 queue.resume('background');deal.complete();assert.equal(queue.activeType,'REVEAL_BAO');assert.equal(queue.current.wall,83);
 tracks.at(-1).complete();assert.equal(queue.activeType,'SORT');assert.equal(queue.current.wall,82);
 tracks.at(-1).complete();assert.equal(queue.busy,false);queue.dispose();
});

test('发牌中主动跳过可抵达完整终态；迟到回调不会重播，后续普通理牌仍遵循动效设置',()=>{
 const {initial,batches}=opening(),{queue,tracks,cues}=harness(initial);queue.setMotion(false);batches.forEach(queue.accept);
 for(let i=0;queue.activeType!=='DEAL'&&i<10;i++)tracks.at(-1).complete();assert.equal(queue.activeType,'DEAL');const deal=tracks.at(-1);
 queue.setMotion(false,{playOpening:false});assert.equal(deal.killed,true);assert.equal(queue.busy,false);
 assert.deepEqual(queue.current,batches.at(-1).snapshot);const emitted=cues.length;deal.staleComplete();assert.equal(cues.length,emitted);queue.dispose();
 const demo=demoSnapshot('demo-opening',true),mock=harness(demo),flow=makeDemoFlow(demo);flow.opening(true);
 assert.ok(flow.batches.every(batch=>batch.opening));mock.queue.setMotion(false);flow.batches.forEach(mock.queue.accept);
 for(let i=0;mock.queue.busy&&i<12;i++)mock.tracks.at(-1).complete();assert.equal(mock.queue.busy,false);
 const count=mock.tracks.length,sort=makeDemoFlow(mock.queue.current);sort.sort();assert.ok(sort.batches.every(batch=>!batch.opening));
 sort.batches.forEach(mock.queue.accept);assert.equal(mock.tracks.length,count);assert.equal(mock.queue.busy,false);mock.queue.dispose();
});
