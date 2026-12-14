import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {api,game,selfDraw,discardWin,tripleWin,drawn} from './dealer-fixtures.mjs';

export async function verifyDealerPolicy({call,evaluate,select,until,shot,dimensions,inspect,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/';
 const report={rule:api.RULES.dealerPolicy,cases:[]};let serial=0;
 const read=async()=>game.restore(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).state'));
 async function mount(state){
  await call('Page.navigate',{url:base+'?dealer-prep='+ ++serial+'#/setup'});
  await until(()=>evaluate('!!document.querySelector(".setup-form")'));
  const options={algorithm:'rules',difficulty:'casual',speed:'relaxed',sorted:true,animations:false};
  const save={format:1,state:game.serialize(state),options,paused:false,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({...options,music:false,sound:false,voice:false,motion:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  await call('Page.navigate',{url:base+'?dealer-case='+serial+'#/game'});
  await until(async()=>{const table=await inspect();return table?.texturesReady&&table.frames>0;},25000);
  await until(()=>evaluate('!!document.querySelector("dialog[open] [data-live-result]")'),12000);
 }
 await dimensions(1440,900);
 const cases=[];
 for(let winner=0;winner<4;winner++)cases.push(['self-draw-'+winner,selfDraw((winner+2)%4,winner),winner]);
 cases.push(['discard-hu',discardWin(1,0,3),0]);
 for(let from=0;from<4;from++)cases.push(['triple-'+from,tripleWin((from+1)%4,from),from]);
 cases.push(['old-save-winner',selfDraw(0,2,'wind'),2],['old-save-triple',tripleWin(0,3,'wind'),3],['draw',drawn(2),2]);
 for(const [name,state,expected]of cases){
  await mount(state);
  const before=await read(),text=await evaluate('document.querySelector("dialog[open] .result-lead p").textContent');
  assert.equal(before.rules.dealerPolicy,api.RULES.dealerPolicy);
  assert.equal(before.settlement.nextDealer,expected);
  assert.ok(text.includes('下局庄家 '+before.players[expected].nickname+'。'),text);
  assert.equal((await inspect()).snapshot.dealer,state.dealer);
  if(name==='old-save-triple'||name==='self-draw-2')await shot(name+'-result');
  await select('dialog[open] .result-actions .ui-button--primary');
  const next=await until(async()=>{const saved=await read();return saved.round===state.round+1&&saved.dealt&&saved;},25000);
  assert.equal(next.dealer,expected);
  assert.equal(next.players[expected].hand.length,14);
  assert.deepEqual(next.players.map(p=>p.score),state.players.map(p=>p.score));
  assert.deepEqual(next.ledger,state.ledger);
  await until(async()=>{const table=await inspect();return table?.snapshot?.dealer===expected&&table.snapshot.roundId===next.roundId;},15000);
  if(name==='old-save-triple'||name==='self-draw-2')await shot(name+'-next-round');
  report.cases.push({name,originalDealer:state.dealer,winners:state.settlement.winners,discarder:state.settlement.discarder??null,resultText:text,nextDealer:next.dealer,dealerCards:next.players[expected].hand.length,upgraded:state.rules.dealerPolicy!==before.rules.dealerPolicy});
 }
 await writeFile(join(output,'dealer-report.json'),JSON.stringify(report,null,2));
 console.log('Dealer browser checks passed:',report.cases.length);
}
