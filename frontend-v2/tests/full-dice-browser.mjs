import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js'),game=api.game;
const act=(state,type,seat,payload={})=>{const result=game.dispatch(state,game.makeAction(state,type,seat,payload));assert.equal(result.ok,true,result.error);return result.state;};
const terminal=()=>act(game.adoptRules(fixture({dealer:2,currentSeat:0,bao:33,hands:[[0,1,2,9,10,11,18,19,20,27,27,27,28,28],[],[],[]]})),'HU',0);
const fresh=seed=>game.createGame({seed,sessionId:seed});

export async function verifyFullDice({call,evaluate,select,until,shot,dimensions,delay,inspect,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/';let serial=0;const report={cases:[]};
 const query=selector=>evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))');
 const read=async()=>game.restore(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).state'));
 async function mount(state,{motion=true,reduced=false,viaSetup=false,next=false}={}){
  await call('Page.navigate',{url:base+'?dice-prep='+ ++serial+'#/setup'});await until(()=>query('.setup-form'),25000);
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]});
  const options={algorithm:'rules',difficulty:'casual',speed:'relaxed',sorted:true,animations:motion};
  const save={format:1,state:game.serialize(state),options,paused:false,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({...options,music:false,sound:false,voice:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  if(viaSetup){
   await evaluate('localStorage.removeItem("lintable.v2.game")');await call('Page.navigate',{url:base+'?dice-new='+serial+'#/setup'});
   await until(()=>query('.setup-form'),25000);await select('.setup-form button[type=submit]');
  }else await call('Page.navigate',{url:base+'?dice-case='+serial+'#/game'});
  if(next){await until(()=>query('dialog[open] [data-live-result]'),25000);await select('dialog[open] .result-actions .ui-button--primary');}
 }
 function settled(frame){return frame.dicePose?.length===2&&frame.dicePose.every((pose,index)=>
  Math.abs(pose.position[0]-(index?2.3:-2.3))<1e-5&&Math.abs(pose.position[1]-.43)<1e-5&&Math.abs(pose.position[2]+1.45)<1e-5);}
 async function sample(name,{rolls=2,partial=false,skipped=false,diceAlreadyShown=false}={}){
  const frames=await evaluate('(async()=>{const samples=[],start=performance.now();while(performance.now()-start<21000){const info=document.querySelector("[data-table-canvas]")?.inspect?.();if(info){const save=JSON.parse(localStorage.getItem("lintable.v2.game")),state=JSON.parse(JSON.parse(save.state).payload);samples.push({at:performance.now()-start,dice:info.dice,dicePose:info.dicePose,dealing:info.dealing,busy:info.busy,animationType:info.animationType,feedback:info.feedback,phase:state.phase});if(state.dealt&&!info.busy&&["DISCARD","RESPONSE"].includes(state.phase))break;}await new Promise(r=>setTimeout(r,30));}return samples;})()');
  const state=await read(),events=frames.at(-1)?.feedback.filter(event=>event.type==='DICE')??[];
  const actual=[state.dealerRoll?.dice,state.openRoll?.dice].filter(Boolean).slice(-rolls);
  const groups=events.map((event,index)=>{
   const current=frames.filter(frame=>frame.dice.length===2&&frame.feedback.filter(cue=>cue.type==='DICE').at(-1)?.id===event.id);
   const fixed=current.filter(settled),moving=current.filter(frame=>!settled(frame));
   const steadyMs=fixed.length?fixed.at(-1).at-fixed[0].at:0;
   const poses=new Set(moving.map(frame=>JSON.stringify(frame.dicePose)));
   if(!skipped&&!diceAlreadyShown&&!(partial&&index===0)){
    assert.ok(poses.size>=8,name+' must show rolling, not just a still result: '+poses.size);
    assert.ok(steadyMs>=850,name+' result hold shorter than one second: '+steadyMs);
   }
   for(const frame of fixed)assert.deepEqual(frame.dice,actual[index],name+' must show the real points');
   return{id:event.id,movingFrames:moving.length,distinctPoses:poses.size,steadyMs,actual:actual[index]};
  });
  const deals=frames.filter(frame=>frame.animationType==='DEAL'&&frame.dealing);
  const totals=deals.map(frame=>frame.dealing.visible.reduce((sum,count)=>sum+count,0));
  const intermediate=[...new Set(totals.filter(count=>count>0&&count<53))];
  if(!skipped){
   assert.ok(intermediate.length>=4,name+' must visibly deal in multiple groups: '+intermediate);
   for(const frame of deals)assert.equal(frame.dealing.wallVisible+frame.dealing.visible.reduce((sum,count)=>sum+count,0),136,name+' physical tiles during deal');
   const stages=frames.at(-1).feedback.map(event=>event.type).filter(type=>['SHUFFLE','STACK','DEAL','REVEAL_BAO','SORT'].includes(type));
   assert.deepEqual(stages,['SHUFFLE','STACK','DEAL','REVEAL_BAO','SORT'],name+' complete opening order');
  }
  assert.equal(events.length,rolls,name+' roll count');assert.equal(state.dealt,true);
  assert.ok(['DISCARD','RESPONSE'].includes(frames.at(-1)?.phase),name+' opening did not finish');
  const summary={name,groups,dealing:{frames:deals.length,intermediate},elapsed:frames.at(-1)?.at,round:state.round,dealer:state.dealer};report.cases.push(summary);
  console.log(JSON.stringify(summary));return summary;
 }
 const diceReady=()=>until(async()=>{const info=await inspect();return info?.animationType==='DICE'&&info.dice.length===2&&info.feedback.some(e=>e.type==='DICE')&&info;},25000);
 await dimensions(1440,900);
 await mount(fresh('full-dice-ui'),{viaSetup:true});await sample('new-game-from-setup');
 await mount(fresh('full-dice-off'),{motion:false});await sample('tile-motion-off');
 await mount(fresh('full-dice-reduced'),{motion:true,reduced:true});await sample('system-reduced');
 for(const motion of [true,false]){const ended=terminal();await mount(ended,{motion,next:true});await sample('next-round-'+motion,{rolls:1});}
 await mount(fresh('full-dice-resize'));await diceReady();await shot('rolling');await dimensions(1366,768);
 assert.equal((await inspect()).animationType,'DICE');await sample('resize-during-roll',{partial:true});await dimensions(1440,900);
 await mount(fresh('full-dice-pause'),{motion:false});await diceReady();
 const before=await until(async()=>{const info=await inspect();return info?.animationType==='DICE'&&settled(info)&&info;},25000);
 await select('[aria-label="暂停游戏"]');const paused=await read();await shot('result-held');await delay(1450);
 assert.equal((await read()).revision,paused.revision);const after=await inspect();assert.deepEqual(after.dicePose,before.dicePose);assert.equal(after.animationType,'DICE');
 await select('[aria-label="继续游戏"]');await sample('pause-result-one-second',{partial:true});
 for(const motion of [true,false]){
  await mount(fresh('full-dice-skip-'+motion),{motion});await diceReady();await select('[aria-label="跳过动画"]');
  const result=await sample('manual-skip-'+motion,{skipped:true});assert.ok(result.elapsed<4500);
  const state=await read();assert.equal(state.actionLog.filter(action=>action.type==='ROLL_DEALER').length,1);assert.equal(state.actionLog.filter(action=>action.type==='ROLL_OPEN').length,1);
 }
 const dealReady=()=>until(async()=>{const info=await inspect();const total=info?.dealing?.visible.reduce((sum,count)=>sum+count,0);return info?.animationType==='DEAL'&&total>=4&&total<=36&&info;},25000);
 await mount(fresh('opening-deal-pause'),{motion:false});await dealReady();await select('[aria-label="暂停游戏"]');
 const pausedDeal=await inspect(),pausedState=await read();await dimensions(1366,768);await delay(1200);
 const frozen=await inspect();assert.equal(frozen.animationType,'DEAL');assert.deepEqual(frozen.dealing,pausedDeal.dealing);assert.equal((await read()).revision,pausedState.revision);
 await shot('dealing-paused');await select('[aria-label="继续游戏"]');await sample('pause-resize-during-deal',{diceAlreadyShown:true});await dimensions(1440,900);
 await mount(fresh('opening-deal-skip'),{motion:false});await dealReady();await select('[aria-label="跳过动画"]');
 const skippedDeal=await sample('skip-during-deal',{skipped:true,diceAlreadyShown:true});assert.ok(skippedDeal.elapsed<4500);
 await writeFile(join(output,'full-dice-report.json'),JSON.stringify(report,null,2));console.log('Full dice browser checks passed:',report.cases.length);
}
