import test from 'node:test';
import assert from 'node:assert/strict';
import {gsap} from 'gsap';
import * as THREE from 'three';
import {rollDice,showDice} from '../src/game3d/motion.js';
import {createAnimationQueue} from '../src/game3d/animation-queue.js';
import {demoSnapshot,makeDemoFlow} from '../src/adapters/demo-flow.js';

function harness(){
 const tracks=[],cues=[];
 const queue=createAnimationQueue({state(){},reconcile(){},notify:event=>cues.push(event),fail:assert.fail,
  animate(previous,batch,emit,done){
   const track={playing:false,killed:false,timeScale(){return this;},play(){this.playing=true;return this;},
    pause(){this.playing=false;},resume(){this.playing=true;},kill(){this.killed=true;this.playing=false;},
    complete(){if(this.playing){batch.events.forEach(emit);done();}},staleComplete(){batch.events.forEach(emit);done();},
   };tracks.push(track);return track;
  },
 });
 const initial=demoSnapshot('full-dice',true);queue.begin(initial);
 const flow=makeDemoFlow(initial);flow.dice([2,5],'定庄');flow.dice([4,6],'开牌');flow.wall();
 return{queue,flow,tracks,cues};
}

test('全部36种点数组合完整滚动并落定，之后准确保持一秒，点数与姿态稳定',()=>{
 for(let first=1;first<=6;first++)for(let second=1;second<=6;second++){
  const dice=[new THREE.Object3D(),new THREE.Object3D()],values=[first,second];
  showDice(dice,values);const expected=dice.map(cube=>cube.quaternion.clone());
  const timeline=gsap.timeline({paused:true});rollDice(timeline,dice,values);
  try{
   const hold=timeline.getChildren(false,true,false).at(-1);
   assert.equal(hold.duration(),1);assert.ok(hold.startTime()>=1.5);
   assert.ok(Math.abs(timeline.duration()-hold.startTime()-1)<1e-9);
   timeline.time(0.5);assert.ok(dice.some((cube,index)=>cube.quaternion.angleTo(expected[index])>0.1));
   for(const at of [0.001,0.5,0.999,1]){
    timeline.time(hold.startTime()+at);
    dice.forEach((cube,index)=>{
     assert.equal(cube.visible,true);assert.ok(cube.quaternion.angleTo(expected[index])<1e-6);
     assert.ok(Math.abs(cube.position.x-(index?2.3:-2.3))<1e-6);
     assert.ok(Math.abs(cube.position.y-0.43)<1e-6);assert.ok(Math.abs(cube.position.z+1.45)<1e-6);
    });
   }
  }finally{timeline.kill();}
 }
});

test('普通牌桌动效关闭仍完整展示定庄与开牌两次骰子，不提前发牌',()=>{
 const {queue,flow,tracks,cues}=harness();queue.setMotion(false);flow.batches.forEach(queue.accept);
 assert.equal(queue.busy,true);assert.equal(queue.activeType,'DICE');assert.equal(tracks.length,1);
 assert.equal(queue.current.revision,0);tracks[0].complete();
 assert.equal(queue.activeType,'DICE');assert.equal(tracks.length,2);assert.deepEqual(queue.current.dice,[2,5]);
 tracks[1].complete();assert.equal(queue.busy,false);assert.equal(queue.current.wallPose,'stack');
 assert.deepEqual(cues.map(event=>event.type),['DICE','DICE','SHUFFLE','STACK']);queue.dispose();
});

test('摇骰期间关闭普通动效不会中断当前或下一次骰子展示',()=>{
 const {queue,flow,tracks}=harness();flow.batches.forEach(queue.accept);queue.setMotion(false);
 assert.equal(tracks[0].killed,false);assert.equal(tracks[0].playing,true);
 assert.equal(queue.activeType,'DICE');tracks[0].complete();
 assert.equal(tracks.length,2);assert.equal(tracks[1].playing,true);tracks[1].complete();
 assert.equal(queue.busy,false);assert.equal(queue.current.wallPose,'stack');queue.dispose();
});

test('暂停和后台锁分别冻结骰子展示，全部解除后才继续并进入后续开局',()=>{
 const {queue,flow,tracks}=harness();flow.batches.forEach(queue.accept);
 queue.pause('manual');queue.pause('background');queue.resume('manual');
 tracks[0].complete();assert.equal(queue.current.revision,0);assert.equal(tracks.length,1);
 queue.resume('background');tracks[0].complete();assert.equal(tracks.length,2);
 tracks[1].complete();for(let i=0;queue.busy&&i<6;i++)tracks.at(-1).complete();
 assert.equal(queue.busy,false);queue.dispose();
});

test('主动跳过可立即略过开局，旧回调不会重播，下一局仍可正常展示骰子',()=>{
 const {queue,flow,tracks,cues}=harness();queue.accept(flow.batches[0]);
 queue.setMotion(false,{playOpening:false});flow.batches.slice(1).forEach(queue.accept);
 tracks[0].staleComplete();assert.equal(tracks[0].killed,true);assert.equal(tracks.length,1);
 assert.equal(queue.busy,false);assert.equal(queue.current.wallPose,'stack');
 assert.equal(cues.filter(event=>event.type==='DICE').length,1);
 queue.begin(demoSnapshot('next-dice',true));queue.setMotion(false,{playOpening:true});
 const next=makeDemoFlow(queue.current);next.dice([3,5]);queue.accept(next.batches[0]);
 assert.equal(queue.activeType,'DICE');assert.equal(tracks.length,2);queue.dispose();
});
