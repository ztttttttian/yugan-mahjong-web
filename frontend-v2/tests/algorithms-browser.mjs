import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function verifyAlgorithms({call,evaluate,select,until,shot,dimensions,delay,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={algorithms:[],viewports:[]};let serial=0;
 const read=()=>evaluate('JSON.parse(localStorage.getItem("lintable.v2.game"))');
 async function setup(){
  await call('Page.navigate',{url:base+'?ai-setup='+ ++serial+'#/setup'});
  await until(()=>evaluate('!!document.querySelector(".setup-form")'));
 }
 const board=()=>evaluate('document.querySelector("[data-table-canvas]")?.inspect?.()');
 await dimensions(1440,1000);
 await setup();
 await evaluate('localStorage.setItem("lintable.v2.preferences",JSON.stringify({algorithm:"rules",difficulty:"casual",speed:"fast",sorted:true,animations:false,music:false,sound:false}))');
 await setup();
 for(const algorithm of ['rules','mcts','neural','hybrid']){
  await setup();
  assert.equal(await evaluate('document.querySelectorAll("input[name=algorithm]").length'),4);
  const legends=await evaluate('[...document.querySelectorAll("legend")].map(x=>x.textContent.trim())');
  assert.ok(legends.indexOf('选择电脑算法')<legends.indexOf('电脑打法'));
  assert.equal(await evaluate('document.querySelectorAll("svg.lucide").length'),0);
  await select('input[name=algorithm][value='+algorithm+']');
  assert.equal(await evaluate('document.querySelector("input[name=algorithm]:checked").value'),algorithm);
  await shot('01-setup-'+algorithm);
  await select('.setup-submit button');
  if(await evaluate('!!document.querySelector("dialog[open]")'))await select('dialog[open] .ui-button--primary');
  await until(()=>evaluate('location.hash==="#/game"'));
  await until(async()=>{const info=await board();return info?.texturesReady&&info.frames>0;},30000);
  assert.equal((await read()).options.algorithm,algorithm);
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.preferences")).algorithm'),algorithm);
  let trace;const deadline=Date.now()+25000;
  while(Date.now()<deadline){
   const saved=await read();
   trace=saved.tracking?.decisions.find(t=>t.algorithm===algorithm&&!t.diagnostics?.forced);
   if(trace)break;
   const info=await board();
   if(info?.snapshot.canDiscard&&!info.busy&&await evaluate('!!document.querySelector(".live-controls .commit-button")')){
    const p=info.hand[0];
    for(const count of [1,2]){
     await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:count});
     await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:count});
    }
   }else if(await evaluate('!!document.querySelector("[data-live-action=PASS]:enabled")'))await select('[data-live-action=PASS]');
   await delay(120);
  }
  assert.ok(trace,'没有实际执行 '+algorithm);const d=trace.diagnostics;
  if(algorithm==='rules'){assert.equal(d.networkEvaluations,0);assert.equal(d.iterations,0);assert.ok(d.ruleEvaluations>0);}
  if(algorithm==='mcts'){assert.ok(d.iterations>0);assert.equal(d.networkEvaluations,0);}
  if(algorithm==='neural'){assert.ok(d.networkEvaluations>0);assert.equal(d.ruleEvaluations,0);assert.equal(d.iterations,0);}
  if(algorithm==='hybrid'){assert.ok(d.iterations>0);assert.ok(d.networkEvaluations>0);assert.ok(d.ruleEvaluations>0);}
  report.algorithms.push({algorithm,iterations:d.iterations,network:d.networkEvaluations,rule:d.ruleEvaluations});
  console.log(JSON.stringify(report.algorithms.at(-1)));
  await select('[aria-label="暂停游戏"]');
  await call('Page.reload');await until(()=>evaluate('!!document.querySelector("[data-table-canvas] canvas")'));
  assert.equal((await read()).options.algorithm,algorithm);
 }
 for(const [width,height]of[[1440,1000],[390,844],[844,390],[320,700]]){
  await dimensions(width,height);await setup();
  assert.equal(await evaluate('document.querySelectorAll("input[name=algorithm]").length'),4);
  assert.equal(await evaluate('document.querySelector("input[name=algorithm]:checked").value'),'hybrid');
  assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
  assert.equal(await evaluate('document.querySelectorAll("svg.lucide").length'),0);
  report.viewports.push({width,height,selected:'hybrid'});
  if(width===390)await shot('02-setup-mobile');
 }
 await writeFile(join(output,'ui-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({modes:report.algorithms.length,viewports:report.viewports.length},null,2));
}
