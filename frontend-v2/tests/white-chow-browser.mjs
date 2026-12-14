import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js'),game=api.game;
const hand=[1,3,8,11,14,21,22,23,26,26,29,31,32];
function legacyResponse(){
 let state=fixture({currentSeat:3,bao:9,hands:[hand,[],[],[33]],melds:[{seat:2,kind:'PONG',types:[7,7,7]}]});
 const result=game.dispatch(state,game.makeAction(state,'DISCARD',3,{tileId:state.players[3].hand.find(id=>api.tile(id).type===33)}));assert.equal(result.ok,true);state=result.state;
 for(const seat of [1,2]){const pass=game.legalActions(state,seat).find(a=>a.choice==='PASS');const next=game.dispatch(state,game.makeAction(state,'RESPOND',seat,pass));assert.equal(next.ok,true);state=next.state;}
 return state;
}
export async function verifyWhiteChow({call,evaluate,select,until,shot,dimensions,delay,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={cases:[]};let serial=0;
 const read=async()=>game.restore(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).state'));
 async function mount(algorithm,width=1536,height=960){
  await dimensions(width,height);
  await call('Page.navigate',{url:base+'?white-prepare='+ ++serial+'#/setup'});await until(()=>evaluate('!!document.querySelector(".setup-form")'));
  const options={algorithm,difficulty:'casual',speed:'fast',sorted:true,animations:false};
  const save={format:1,state:game.serialize(legacyResponse()),options,paused:false,tracking:{roundId:legacyResponse().roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({...options,music:false,sound:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  await call('Page.navigate',{url:base+'?white-live='+serial+'#/game'});
  await until(()=>evaluate('!!document.querySelector("[data-live-action=CHOW]:enabled")'));
 }
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  await mount(algorithm);
  await delay(1800);
  let state=await read();assert.equal(state.rules.dragonChow,true);assert.equal(state.phase,'RESPONSE');assert.equal(state.players[0].hand.length,13);
  assert.equal(state.response.answers.some(a=>a.seat===0),false);
  assert.equal(await evaluate('document.querySelectorAll("svg.lucide").length'),0);
  if(algorithm==='rules')await shot('01-white-chow-offer');
  const target=state.response.tileId,wall=state.wall.length;
  await select('[data-live-action=CHOW]');await until(async()=>!!(await read()).players[0].melds.length);
  state=await read();assert.equal(state.phase,'DISCARD');assert.equal(state.currentSeat,0);assert.equal(state.players[0].hand.length,11);assert.equal(state.wall.length,wall);
  assert.deepEqual(state.players[0].melds[0].tiles.map(id=>api.tile(id).type).sort(),[31,32,33]);assert.equal(state.discards.find(d=>d.id===target).active,false);assert.equal(game.assertState(state),true);
  if(algorithm==='rules')await shot('02-white-chow-claimed');
  report.cases.push({algorithm,offer:['吃','过'],chow:['中','发','白板'],hand:11,waitingPreserved:true});console.log(JSON.stringify(report.cases.at(-1)));
 }
 await mount('rules',390,844);await shot('03-white-chow-mobile');
 assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
 await select('[data-live-action=CHOW]');await until(async()=>!!(await read()).players[0].melds.length);
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
}
