import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js');
const hand=[0,0,3,7,9,13,16,19,21,24,27,28,30,31];
export async function verifyAudioPolicy({call,evaluate,select,until,delay,inspect,shot,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={};
 const audio=()=>evaluate('document.getElementById("app").inspectAudio()');
 const reminder=()=>evaluate('document.querySelector("[data-table-canvas]").inspectTurnReminder()');
 async function physical(selector){
  const p=await evaluate('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',clickCount:1});
 }
 async function mount(tag){
  await call('Page.navigate',{url:base+'?audio-prep='+tag+'#/setup'});await until(()=>evaluate('!!document.querySelector(".setup-form")'));
  const state=api.game.adoptRules(fixture({currentSeat:0,bao:33,hands:[hand,[],[],[]]})),options={algorithm:'rules',difficulty:'casual',speed:'relaxed',sorted:true,animations:false};
  const save={format:1,state:api.game.serialize(state),options,paused:true,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({...options,voice:true,voiceVolume:65,music:false,sound:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  await call('Page.navigate',{url:base+'?audio-case='+tag+'#/game'});await until(async()=>{const v=await inspect();return v?.texturesReady&&!v.busy;},25000);
  await until(()=>evaluate('!!document.querySelector("[aria-label=继续游戏]")'));return state;
 }
 const state=await mount('delay');
 assert.equal((await reminder()).blocked,true);
 const started=await evaluate('performance.now()');await physical('[aria-label=继续游戏]');
 await until(async()=>(await reminder()).blocked===false);
 await delay(9300);assert.equal((await audio()).samples.some(s=>s.name==='system/your_turn'),false,'轮到出牌时不立即播报');
 const reminded=await until(async()=>{const s=(await audio()).samples.find(s=>s.name==='system/your_turn');return s||false;},8000);
 report.reminderDelayMs=reminded.time-started;assert.ok(report.reminderDelayMs>=9950);assert.ok(report.reminderDelayMs<15000);
 await delay(1800);assert.equal((await audio()).samples.filter(s=>s.name==='system/your_turn').length,1);await shot('01-ten-second-reminder');

 const access='document.getElementById("app").__vue_app__._context.provides.gameAudio';
 report.seats=[];
 for(const [seat,face,name]of [[0,'Sou2','tiles/tiao_2'],[1,'Man3','tiles/wan_3'],[2,'Pin4','tiles/tong_4'],[3,'Pei','tiles/north']]){
  await evaluate(access+'.cancelClips()');const before=(await audio()).samples.length;
  const event={roundId:state.roundId,eventId:'voice-seat-'+seat,seat,type:'DISCARD',face};
  await evaluate(access+'.event('+JSON.stringify(event)+')');
  const played=await until(async()=>{const s=(await audio()).samples.slice(before).find(s=>s.name===name);return s||false;});
  assert.ok(played.duration>0);await evaluate(access+'.event('+JSON.stringify(event)+')');await delay(100);
  assert.equal((await audio()).samples.slice(before).filter(s=>s.name===name).length,1);
  report.seats.push({seat,face,name,duration:played.duration});
 }
 // A queued reminder must be removable without cutting an unrelated tile announcement.
 await evaluate(access+'.cancelClips();'+access+'.event('+JSON.stringify({roundId:state.roundId,eventId:'blocker',seat:1,type:'DISCARD',face:'Sou1'})+')');
 await until(async()=>(await audio()).currentVoice==='tiles/tiao_1');
 const remindersBefore=(await audio()).samples.filter(s=>s.name==='system/your_turn').length;
 await evaluate(access+'.turn('+JSON.stringify(state.roundId)+',999);'+access+'.cancelTurn()');
 assert.equal((await audio()).voiceQueue.includes('system/your_turn'),false);
 await delay(1800);assert.equal((await audio()).samples.filter(s=>s.name==='system/your_turn').length,remindersBefore);
 report.pendingReminderCanceled=true;

 await mount('discard');await physical('[aria-label=继续游戏]');
 await until(async()=>(await reminder()).blocked===false);
 const target=(await inspect()).hand[3];
 for(const count of [1,2]){
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:target.x,y:target.y,button:'left',clickCount:count});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:target.x,y:target.y,button:'left',clickCount:count});
 }
 await until(async()=>(await inspect()).hand.length===13);
 assert.equal((await reminder()).pending,false);assert.equal((await reminder()).key,null);
 assert.equal((await audio()).samples.some(s=>s.name==='system/your_turn'),false);
 report.discardCancelsTimer=true;await shot('02-discard-cancels-reminder');
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
