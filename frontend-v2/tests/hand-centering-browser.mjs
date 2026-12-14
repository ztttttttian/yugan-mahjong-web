import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js'),game=api.game;
const act=(s,type,seat,p={})=>{const r=game.dispatch(s,game.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
const fillers=[9,12,15,18,21,24,27,28,29,30,31];
function response(kind,open){
 const owned=kind==='CHOW'?[3,5]:kind==='PONG'?[4,4]:[4,4,4];
 const hand=owned.concat(fillers.slice(0,13-open*3-owned.length));
 const melds=[[9,10,11],[12,13,14],[18,19,20]].slice(0,open).map(types=>({seat:0,kind:'CHOW',types,fromSeat:3}));
 let s=game.adoptRules(fixture({currentSeat:3,bao:33,hands:[hand,[],[],[4]],melds}));
 s=act(s,'DISCARD',3,{tileId:s.players[3].hand.find(id=>api.tile(id).type===4)});
 for(const seat of [1,2])s=act(s,'RESPOND',seat,game.legalActions(s,seat).find(a=>a.choice==='PASS'));
 return s;
}
export async function verifyHandCentering({call,evaluate,select,until,shot,dimensions,delay,inspect,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={cases:[]};let serial=0;
 const read=async()=>game.restore(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).state'));
 const ready=async()=>{const v=await inspect();return v?.texturesReady&&v.frames>0&&!v.busy;};
 for(const open of [0,3])for(const kind of ['CHOW','PONG','KONG']){
  await dimensions(1536,960);
  await call('Page.navigate',{url:base+'?center-prep='+ ++serial+'#/setup'});await until(()=>evaluate('!!document.querySelector(".setup-form")'));
  const s=response(kind,open),options={algorithm:'rules',difficulty:'casual',speed:'relaxed',sorted:true,animations:false};
  const save={format:1,state:game.serialize(s),options,paused:false,tracking:{roundId:s.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({...options,music:false,sound:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  await call('Page.navigate',{url:base+'?center='+serial+'#/game'});await until(ready,25000);
  await select('[data-live-action='+kind+']');
  const expected=14-(open+1)*3;
  await until(async()=>{const state=await read(),v=await inspect();return state.players[0].melds.length===open+1&&state.players[0].hand.length===expected&&state.phase==='DISCARD'&&v?.hand.length===expected&&!v.busy;});
  for(const [width,height]of [[1536,960],[390,844],[844,390],[320,700]]){
   await dimensions(width,height);await delay(200);await until(ready,25000);
   const v=await inspect(),left=Math.min(...v.hand.map(c=>c.left)),right=Math.max(...v.hand.map(c=>c.right)),error=Math.abs((left+right)/2-width/2);
   assert.ok(error<2,'hand is centered after '+kind+': '+JSON.stringify({open,width,height,left,right,error}));
   assert.ok(left>=0&&right<=width,'hand fits viewport');assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
   report.cases.push({kind,melds:open+1,hand:expected,width,height,centerErrorPx:error});
   if(width===1536||width===390)await shot(kind.toLowerCase()+'-'+(open+1)+'-melds-'+width);
  }
 }
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({cases:report.cases.length,maxCenterErrorPx:Math.max(...report.cases.map(c=>c.centerErrorPx))}));
}
