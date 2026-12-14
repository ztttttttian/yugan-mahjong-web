import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {api,game,response,windHu} from './wind-fixtures.mjs';
export async function verifyWindRules({call,evaluate,select,until,shot,dimensions,delay,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={release:'v2-wind-groups-20261214',cases:[]};let serial=0;
 const read=async()=>game.restore(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).state'));
 const noIcons=async()=>assert.equal(await evaluate('document.querySelectorAll("svg.lucide,svg[class*=lucide],.lucide").length'),0);
 async function mount(state,algorithm='rules',width=1536,height=960){
  await dimensions(width,height);
  await call('Page.navigate',{url:base+'?wind-prep='+ ++serial+'#/setup'});
  await until(()=>evaluate('!!document.querySelector(".setup-form")'));
  const options={algorithm,difficulty:'casual',speed:'fast',sorted:true,animations:false};
  const save={format:1,state:game.serialize(state),options,paused:false,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({...options,music:false,sound:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  await call('Page.navigate',{url:base+'?v=20261214-wind-groups&case='+serial+'#/game'});
  await until(()=>evaluate('!!document.querySelector("[data-live-action=CHOW]:enabled")'));
  await noIcons();
  assert.equal(await evaluate('document.querySelector("meta[name=app-release]").content'),report.release);
 }
 await dimensions(1536,960);
 for(const route of ['home','setup','algorithm','rules']){
  await call('Page.navigate',{url:base+'?v=20261214-wind-groups#/'+route});
  const page = {home:".home-screen",setup:".setup-form",algorithm:".lab-page",rules:".rules-page"}[route]; await until(()=>evaluate('!!document.querySelector('+JSON.stringify(page)+')'));await noIcons();
  if(route==='setup'){
   assert.deepEqual(await evaluate('[...document.querySelectorAll("input[name=algorithm]")].map(x=>x.value)'),['rules','mcts','neural','hybrid']);
   const order=await evaluate('[...document.querySelectorAll(".setup-form legend")].map(x=>x.textContent.trim())');
   assert.equal(order[0],'选择电脑算法');assert.equal(order[1],'电脑打法');
   await shot('01-setup-four-algorithms-no-icons');
  }
  if(route==='algorithm'){
   assert.equal(await evaluate('document.querySelectorAll(".lab-nav [data-module]").length'),6);
   await select('[data-module=hu]');await until(()=>evaluate('!!document.querySelector(".hand-lab")||document.body.textContent.includes("当前手牌")'));
   await noIcons();
   await until(()=>evaluate('[...document.querySelectorAll(".hand-lab img")].every(img=>img.complete&&img.naturalWidth>0)'));
   await shot('02-lab-text-navigation');
  }
 }
 await mount(response({profile:'dragon'}));
 await delay(1000);
 let state=await read();assert.equal(state.rules.windChow,true);assert.equal(state.phase,'RESPONSE');assert.equal(state.players[0].hand.length,13);
 await shot('03-east-chow-offer');const before=state.wall.length;
 await select('[data-live-action=CHOW]');await until(async()=>!!(await read()).players[0].melds.length);
 state=await read();assert.deepEqual(state.players[0].melds[0].tiles.map(id=>api.tile(id).type).sort(),[27,28,29]);assert.equal(state.wall.length,before);
 await shot('04-east-chow-owned-meld');report.cases.push({kind:'wind-chow',preserved:true,group:['东','南','西']});

 for(const algorithm of ['rules','mcts','neural','hybrid']){
  await mount(windHu('dragon'),algorithm);await delay(800);
  state=await read();assert.equal(state.phase,'RESPONSE');assert.equal(state.players[0].hand.length,10);
  assert.ok(await evaluate('!!document.querySelector("[data-live-action=HU]:enabled")'));
  assert.ok(await evaluate('!!document.querySelector("[data-ting-button]")'));
  if(algorithm==='rules'){
   const corners=await evaluate('(()=>{const s=document.querySelector("[data-live-status]").getBoundingClientRect(),t=document.querySelector("[data-ting-button]").getBoundingClientRect();return {status:s.left>innerWidth/2&&s.top>innerHeight/2,ting:t.left>innerWidth*.7&&t.top>innerHeight/2};})()');
   assert.deepEqual(corners,{status:true,ting:true});await shot('05-east-hu-and-ting');
   await select('[data-ting-button]');await until(()=>evaluate('!!document.querySelector("[data-ting-panel]")'));
   assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-wait-type]")].map(x=>Number(x.dataset.waitType))'),[21,27,30]);
   await shot('06-wind-waits');await select('dialog[open] [aria-label="关闭"]');
  }
  const wall=state.wall.length;
  await select('[data-live-action=HU]');await until(async()=>!!(await read()).settlement);
  state=await read();assert.equal(state.phase,'SETTLED');assert.deepEqual(state.settlement.winners,[0]);assert.equal(state.settlement.discarder,3);assert.equal(state.wall.length,wall);
  if(algorithm==='rules'){await delay(500);await shot('07-east-hu-reveal');}
  report.cases.push({algorithm,kind:'wind-hu',waits:[21,27,30],humanWait:true});
 }
 for(const [width,height]of [[390,844],[844,390]]){
  await mount(windHu('dragon'),'rules',width,height);
  assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
  const position=await evaluate('(()=>{const r=document.querySelector("[data-ting-button]").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;})()');
  assert.equal(position,true);await select('[data-ting-button]');
  await until(()=>evaluate('document.querySelectorAll("[data-wait-type]").length===3'));
  await shot('08-wind-ting-'+width+'x'+height);
  assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-wait-type]")].map(x=>Number(x.dataset.waitType))'),[21,27,30]);
  report.cases.push({width,height,tingVisible:true});
 }
 await writeFile(join(output,'wind-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}
