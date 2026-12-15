import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as THREE from 'three';
import {frameTable} from '../src/game3d/layout.js';
import {arrangement} from '../src/game3d/table-layout.js';
import {project} from '../src/adapters/engine-presentation.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs');
const {fixture,claimFixture}=require('../../tests/helpers.js');
const sizes=[[1536,960],[2560,1440],[390,844],[320,700],[844,390]];
function check(snapshot,width,height){
 const camera=new THREE.PerspectiveCamera(34,width/height,.1,110),portrait=frameTable(camera,width,height);
 const entries=arrangement(snapshot,{camera,portrait,inset:0,height,baoDock:new THREE.Vector3()});
 for(let start=0;start<snapshot.own.length;start+=portrait?7:snapshot.own.length){
  const cards=snapshot.own.slice(start,start+(portrait?7:snapshot.own.length));
  const xs=cards.map(card=>entries.get(card.id).point.clone().project(camera).x);
  assert.ok(Math.abs((Math.min(...xs)+Math.max(...xs))/2)<1e-10,'hand row centered: '+width+'x'+height+' count='+snapshot.own.length);
  assert.ok(xs.every(x=>Number.isFinite(x)&&Math.abs(x)<1),'hand remains on screen');
 }
 return entries;
}
test('吃、碰、明杠及补牌后的实际手牌都保持居中',()=>{
 for(const choice of ['CHOW','PONG','KONG']){
  let state=api.game.adoptRules(claimFixture(0,choice));
  const states=[state];
  if(choice==='KONG'){
   const r=api.game.dispatch(state,api.game.makeAction(state,'SUPPLEMENT',null));assert.equal(r.ok,true,r.error);states.push(r.state);
  }
  for(const s of states)for(const [width,height]of sizes)check(project(s,api.buildView(s)),width,height);
 }
});
test('1 到 14 张合法暗手长度逐行居中，摸牌留缝不再把整手牌推偏',()=>{
 const state=api.game.adoptRules(fixture({currentSeat:0})),base=project(state,api.buildView(state));
 for(const count of [1,2,4,5,7,8,10,11,13,14]){
  const own=base.own.slice(0,count);
  for(const drawn of [false,true]){
   const snapshot={...base,own,drawnId:drawn?own.at(-1).id:null};
   for(const [width,height]of sizes)check(snapshot,width,height);
  }
 }
 const own=base.own.slice(0,11),plain=check({...base,own,drawnId:null},1536,960),drawn=check({...base,own,drawnId:own.at(-1).id},1536,960);
 const distance=map=>map.get(own.at(-1).id).point.x-map.get(own.at(-2).id).point.x;
 assert.ok(distance(drawn)>distance(plain),'newly drawn tile keeps its separating gap');
});
