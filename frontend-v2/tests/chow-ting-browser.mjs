import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js');
const first=[1,8,8,19,21,21,23,24,28,30,30,32,33],second=[1,3,8,8,30,30,33];
const melds=[{seat:0,kind:'PONG',types:[21,21,21]},{seat:0,kind:'CHOW',types:[22,23,24],fromSeat:3}];
const comp=[0,0,2,3,6,8,9,11,15,18,22,27,28,31],g=api.game;
const act=(s,type,seat,p={})=>{const r=g.dispatch(s,g.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
export async function verifyChowTing({call,evaluate,select,until,shot,dimensions,delay,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={checks:[],viewports:[],algorithms:[]};let serial=0;
 const read=()=>evaluate('JSON.parse(JSON.parse(JSON.parse(localStorage.getItem("lintable.v2.game")).state).payload)');
 async function mount(state,{paused=false,algorithm='rules',speed='relaxed'}={}){
  await call('Page.navigate',{url:base+'?rule-prepare='+ ++serial+'#/setup'});
  await until(()=>evaluate('!!document.querySelector(".setup-form")'));
  const envelope={format:1,state:g.serialize(state),options:{algorithm,speed,difficulty:'challenge',sorted:true},paused,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify({algorithm,speed,difficulty:'challenge',sorted:true,animations:false,hints:true,music:false,sound:false}))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(envelope))+')');
  await call('Page.navigate',{url:base+'?rule-live='+serial+'#/game'});
  await until(()=>evaluate('!!document.querySelector("[data-table-canvas] canvas")'));
 }
 const close=async()=>{await select('dialog[open] [aria-label="关闭"]');await until(()=>evaluate('!document.querySelector("dialog[open]")'));};
 const allImages=()=>until(()=>evaluate('Array.from(document.querySelectorAll("dialog[open] img")).every(i=>i.complete&&i.naturalWidth>0)'));
 await dimensions(1536,960);
 let chow=g.adoptRules(fixture({currentSeat:3,bao:33,hands:[first,[],[],[31]]}));
 const target=chow.players[3].hand.find(id=>api.tile(id).type===31);
 chow=act(chow,'DISCARD',3,{tileId:target});
 for(const seat of [1,2])chow=act(chow,'RESPOND',seat,g.legalActions(chow,seat).find(a=>a.choice==='PASS'));
 await mount(chow);await until(()=>evaluate('!!document.querySelector("[data-live-action=CHOW]:not(:disabled)")'));await shot('01-white-bao-chow-offer');
 await select('[data-live-action=CHOW]');
 await until(async()=>{const s=await read();return s.players[0].melds.some(m=>m.kind==='CHOW');});
 const claimed=await read();assert.equal(claimed.players[0].hand.length,11);assert.deepEqual(claimed.players[0].melds[0].tiles.map(id=>api.tile(id).type).sort(),[31,32,33]);assert.equal(claimed.discards.find(d=>d.id===target).active,false);assert.equal(g.assertState(claimed),true);
 await shot('02-white-bao-chow-committed');report.checks.push('真实上家中 + 发/白板宝可吃，点击后实体转移、暗手数量及副露正确');
 const ready=g.adoptRules(fixture({currentSeat:1,bao:33,hands:[second,comp,[],[]],melds}));
 await mount(ready);await until(()=>evaluate('!!document.querySelector("[data-ting-button]")'));await shot('03-ting-badge');
 const before=JSON.stringify(await read());await select('[data-ting-button]');await until(()=>evaluate('!!document.querySelector("dialog[open] [data-ting-panel]")'));await allImages();
 assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("[data-wait-type]")).map(e=>Number(e.dataset.waitType))'),[2,8,30,33]);await shot('04-ting-four-types');
 await delay(4500);assert.equal(JSON.stringify(await read()),before);await close();
 await until(()=>evaluate('document.activeElement?.hasAttribute("data-ting-button")')).catch(async e=>{console.log('focus diagnostic',await evaluate('({active:document.activeElement?.tagName,ting:document.querySelector("[data-ting-button]")?.outerHTML,dialogs:document.querySelectorAll("dialog[open]").length,busy:document.querySelector("[data-table-canvas]")?.inspect?.()?.busy})'));await shot('debug-focus');throw e;});
 assert.equal(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).paused'),false);
 report.checks.push('截图二准确列出三条、九条、北、白板；查看期间停止推进且关闭后恢复');
 await mount(ready,{paused:true});await until(()=>evaluate('!!document.querySelector("[data-ting-button]")'));await select('[data-ting-button]');await allImages();await close();assert.equal(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).paused'),true);
 report.checks.push('手动暂停状态下查看再关闭听牌不会擅自继续');
 const any=g.adoptRules(fixture({currentSeat:1,bao:33,hands:[[33],[],[],[]],melds:[0,9,18,27].map(type=>({seat:0,kind:'PONG',types:[type,type,type]}))}));
 for(const [width,height]of[[2048,1232],[1536,960],[1280,720],[1000,580],[390,844],[844,390],[320,700]]){
  await dimensions(width,height);await mount(any,{paused:true});await until(()=>evaluate('!!document.querySelector("[data-ting-button]")'));
  const b=await evaluate('(()=>{const r=document.querySelector("[data-ting-button]").getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight}})()');
  assert.ok(b.left>b.width/2&&b.top>b.height/2&&b.right<=b.width&&b.bottom<=b.height,JSON.stringify(b));
  await select('[data-ting-button]');await allImages();assert.equal(await evaluate('document.querySelectorAll("[data-wait-type]").length'),34);
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.equal(await evaluate('(()=>{const s=document.querySelector("dialog[open] .ui-dialog-surface");const r=s.getBoundingClientRect();return s.scrollHeight>s.clientHeight&&r.top>=0&&r.bottom<=innerHeight+1&&r.width<=innerWidth})()'),true);
  if(width===390||width===844)await shot('05-ting-'+width+'x'+height);
  await close();report.viewports.push({width,height,position:'bottom-right',waitTypes:34});
 }
 report.checks.push('七种尺寸下听按钮位于右下、34种听牌弹窗可滚动且无横向溢出');
 await dimensions(1536,960);
 const full=g.adoptRules(fixture({currentSeat:0,bao:33,hands:[second.concat(8),[],[],[]],melds}));
 await mount(full);await until(()=>evaluate('!!document.querySelector("[data-live-action=HU]:not(:disabled)")'));assert.equal(await evaluate('!!document.querySelector("[data-ting-button]")'),false);await select('[data-live-action=HU]');
 await until(async()=>!!(await read()).settlement);const ended=await read();assert.equal(ended.settlement.details[0].candidate.base,1);assert.equal(g.assertState(ended),true);await shot('06-screenshot-hand-actual-hu');
 report.checks.push('补成胡牌后隐藏听按钮，点击真实胡牌成功并保留带宝证明');
 const notReady=g.adoptRules(fixture({currentSeat:1,bao:33,hands:[[0,3,7,10,16,27,29],comp,[],[]],melds}));
 await mount(notReady,{paused:true});await delay(400);assert.equal(await evaluate('!!document.querySelector("[data-ting-button]")'),false);
 report.checks.push('未听牌时不显示听按钮');
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  const state=g.adoptRules(fixture({currentSeat:1,hands:[[],comp,[],[]]}));await mount(state,{algorithm,speed:'fast'});
  await until(()=>evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).tracking?.decisions.some(t=>t.algorithm==='+JSON.stringify(algorithm)+'&&!t.diagnostics?.forced)'));
  const traces=await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).tracking.decisions'),d=traces.find(t=>t.algorithm===algorithm&&!t.diagnostics.forced).diagnostics;
  if(algorithm==='mcts'){assert.ok(d.iterations>=16);assert.equal(d.networkEvaluations,0);}
  if(algorithm==='neural'){assert.ok(d.networkEvaluations>0);assert.equal(d.ruleEvaluations,0);}
  if(algorithm==='hybrid'){assert.ok(d.iterations>=16);assert.ok(d.networkEvaluations>0);assert.ok(d.ruleEvaluations>0);}
  report.algorithms.push({algorithm,iterations:d.iterations,network:d.networkEvaluations});await evaluate('document.querySelector("[aria-label=暂停游戏]")?.click()');
 }
 report.checks.push('四种原有算法均在三维对局中实际执行，搜索与网络计数符合各自路径');
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
