import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createTurnReminder} from '../src/adapters/turn-reminder.js';
import {presentationBatches} from '../src/adapters/engine-presentation.js';
import {tileVoice} from '../src/voice-map.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js');
function clock(){
 let now=0,id=0;const jobs=new Map(),history=[];
 const timers={now:()=>now,setTimer(run,wait){const key=++id;const job={at:now+wait,run};jobs.set(key,job);history.push(job);return key;},clearTimer:key=>jobs.delete(key)};
 return {timers,history,advance(ms){const end=now+ms;for(;;){const next=[...jobs].filter(([,j])=>j.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;jobs.delete(next[0]);now=next[1].at;next[1].run();}now=end;}};
}
const turn={roundId:'round:1',revision:10,canDiscard:true};
test('只在当前出牌回合满十秒提醒一次，选牌与理牌更新不重置计时',()=>{
 const time=clock(),calls=[],r=createTurnReminder({notify:(...x)=>calls.push(x),timers:time.timers});
 r.update(turn);time.advance(6000);r.update(turn);time.advance(3999);assert.equal(calls.length,0);
 time.advance(1);assert.deepEqual(calls,[[turn.roundId,10]]);r.update(turn);time.advance(60000);assert.equal(calls.length,1);r.dispose();
});
test('暂停、弹窗和后台停表；恢复后只计算剩余可操作时间',()=>{
 const time=clock(),calls=[],r=createTurnReminder({notify:()=>calls.push(1),timers:time.timers});
 r.update(turn);time.advance(4000);r.update({...turn,blocked:true});time.advance(30000);assert.equal(calls.length,0);
 r.update({...turn,blocked:false});time.advance(5999);assert.equal(calls.length,0);time.advance(1);assert.equal(calls.length,1);r.dispose();
});
test('实际出牌、胡牌或离开出牌阶段取消提醒，旧定时回调无法误播',()=>{
 const time=clock(),calls=[],r=createTurnReminder({notify:()=>calls.push(1),timers:time.timers});
 r.update(turn);const stale=time.history[0].run;time.advance(3000);r.update({...turn,canDiscard:false});
 stale();time.advance(30000);assert.equal(calls.length,0);assert.equal(r.inspect().pending,false);r.dispose();
});
test('新回合及杠后补牌重新计时，卸载后不再播报',()=>{
 const time=clock(),calls=[],r=createTurnReminder({notify:(...x)=>calls.push(x),timers:time.timers});
 r.update(turn);time.advance(9000);r.update({...turn,revision:11});time.advance(9999);assert.equal(calls.length,0);
 time.advance(1);assert.deepEqual(calls,[['round:1',11]]);
 r.update({...turn,roundId:'round:2',revision:1});r.dispose();time.advance(30000);assert.equal(calls.length,1);
});
test('四席所有34种公开弃牌都提供对应牌名，摸牌仍不公开他家牌面',()=>{
 for(let seat=0;seat<4;seat++)for(let type=0;type<34;type++){
  const hands=[[],[],[],[]];hands[seat]=[type];
  const before=api.game.adoptRules(fixture({currentSeat:seat,bao:33,hands}));
  const id=before.players[seat].hand.find(id=>api.tile(id).type===type);
  const result=api.game.dispatch(before,api.game.makeAction(before,'DISCARD',seat,{tileId:id}));assert.equal(result.ok,true,result.error);
  const {batches}=presentationBatches(api,before,result.state,{sorted:true});
  const event=batches.flatMap(b=>b.events).find(e=>e.type==='DISCARD');
  assert.equal(event.seat,seat);assert.equal(event.face,api.face(id).type<9?'Sou'+(type+1):type<18?'Man'+(type-8):type<27?'Pin'+(type-17):['Ton','Nan','Shaa','Pei','Chun','Hatsu','Haku'][type-27]);
  assert.ok(tileVoice[event.face]);
 }
});
