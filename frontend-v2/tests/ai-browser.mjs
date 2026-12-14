import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js');
const output=fileURLToPath(new URL('../evidence/ai-algorithms/',import.meta.url));
await mkdir(output,{recursive:true});
const base=process.env.V2_URL||'http://127.0.0.1:5174/';
const browserPath=process.env.EDGE_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=await mkdtemp(join(tmpdir(),'lintable-ai-'));
const browser=spawn(browserPath,['--headless','--no-sandbox','--disable-gpu','--enable-unsafe-swiftshader',
  '--disable-features=RendererCodeIntegrity','--disable-extensions','--disable-background-networking',
  '--remote-debugging-port=0','--no-first-run','--no-default-browser-check','--user-data-dir='+profile,'about:blank'],
  {windowsHide:true,stdio:'ignore'});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,label,timeout=20000) {
  const end=Date.now()+timeout;
  while(Date.now()<end){const result=await fn();if(result)return result;await wait(80);}
  throw Error('等待超时：'+label);
}
let ws,id=0;const pending=new Map(),errors=[],report={modes:[],viewports:[]};
try {
  const port=await until(async()=>{
    if(browser.exitCode!==null)throw Error('测试浏览器启动失败：'+browser.exitCode);
    try{return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0];}catch{return null;}
  },'浏览器启动');
  const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  ws.addEventListener('message',({data})=>{
    const message=JSON.parse(data);
    if(message.id){const task=pending.get(message.id);if(!task)return;pending.delete(message.id);clearTimeout(task.timer);message.error?task.reject(Error(message.error.message)):task.resolve(message.result);}
    if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const token=++id,timer=setTimeout(()=>{pending.delete(token);reject(Error('CDP timeout '+method));},25000);
    pending.set(token,{resolve,reject,timer});ws.send(JSON.stringify({id:token,method,params}));
  });
  const evaluate=async expression=>{
    const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
    return result.result.value;
  };
  const click=selector=>evaluate('document.querySelector('+JSON.stringify(selector)+').click()');
  const dimensions=(width,height)=>call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
  const shot=async name=>{const {data}=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(join(output,name+'.png'),Buffer.from(data,'base64'));};
  await call('Page.enable');await call('Runtime.enable');
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.__aiWorkerMessages=[];
    const ActualWorker=window.Worker;
    window.Worker=class extends ActualWorker {
      postMessage(message,...rest) {
        if(message?.options?.algorithm)window.__aiWorkerMessages.push({algorithm:message.options.algorithm,viewKeys:Object.keys(message.view)});
        return super.postMessage(message,...rest);
      }
    };
  `});
  await dimensions(1536,960);
  const state=api.game.adoptRules(fixture({currentSeat:1,hands:[[],[0,0,2,3,6,8,9,11,15,18,22,27,28,31],[],[]]}));
  const serialized=api.game.serialize(state);
  for(const algorithm of ['rules','mcts','neural','hybrid']) {
    await call('Page.navigate',{url:base+'?ai-qa='+algorithm+'#/setup'});
    await until(()=>evaluate('document.querySelectorAll("input[name=algorithm]").length===4'),'四个算法选项');
    assert.deepEqual(await evaluate('Array.from(document.querySelectorAll(".setup-form legend")).map(e=>e.textContent)'),['选择电脑算法','电脑打法','出牌节奏']);
    await click('input[name=algorithm][value='+algorithm+']');
    await click('input[name=difficulty][value=challenge]');await click('input[name=speed][value=fast]');
    await evaluate('(()=>{const row=Array.from(document.querySelectorAll(".setup-toggles label")).find(e=>e.textContent.includes("牌桌动效"));const input=row.querySelector("input");if(input.checked)input.click();})()');
    if(algorithm==='hybrid')await shot('01-setup-four-algorithms');
    await click('.setup-submit button[type=submit]');
    await until(()=>evaluate('location.hash==="#/game"||!!document.querySelector("dialog[open]")'),'创建或确认牌局');
    if(await evaluate('!!document.querySelector("dialog[open]")'))await evaluate('Array.from(document.querySelectorAll("dialog[open] button")).find(b=>b.textContent.includes("确认新建")).click()');
    await until(()=>evaluate('location.hash==="#/game"'),'正式三维牌局');
    const chosen=await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).options');
    assert.equal(chosen.algorithm,algorithm);assert.equal(chosen.difficulty,'challenge');assert.equal(chosen.speed,'fast');
    assert.equal(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.preferences")).algorithm'),algorithm);
    // Dispose the active route before replacing this isolated QA save; pagehide
    // is allowed to persist the real live state and must not overwrite the fixture.
    await call('Page.navigate',{url:base+'?ai-fixture='+algorithm+'#/setup'});
    await until(()=>evaluate('document.querySelectorAll("input[name=algorithm]").length===4'),'退出后准备固定牌局');
    await evaluate('(()=>{const e=JSON.parse(localStorage.getItem("lintable.v2.game"));e.state='+JSON.stringify(serialized)+';e.paused=false;e.tracking={roundId:'+JSON.stringify(state.roundId)+',startedAt:null,decisions:[]};localStorage.setItem("lintable.v2.game",JSON.stringify(e));})()');
    await call('Page.navigate',{url:base+'?ai-live='+algorithm+'#/game'});
    await until(()=>evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")||"null")?.tracking?.decisions.some(t=>t.algorithm==='+JSON.stringify(algorithm)+'&&!t.diagnostics?.forced)'),'三维对局实际执行 '+algorithm,35000);
    const traces=await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).tracking.decisions');
    const trace=traces.find(t=>t.algorithm===algorithm&&!t.diagnostics.forced),d=trace.diagnostics;
    assert.equal(d.algorithm,algorithm);assert.equal(trace.seat,1);assert.equal(trace.revision,state.revision);assert.ok(trace.algorithmMs>=0);
    if(algorithm==='rules'){assert.equal(d.iterations,0);assert.equal(d.networkEvaluations,0);}
    if(algorithm==='mcts'){assert.ok(d.iterations>=16);assert.ok(d.simulatedDraws>0);assert.equal(d.networkEvaluations,0);}
    if(algorithm==='neural'){assert.ok(d.networkEvaluations>0);assert.equal(d.ruleEvaluations,0);assert.equal(d.iterations,0);}
    if(algorithm==='hybrid'){assert.ok(d.ruleEvaluations>0);assert.ok(d.networkEvaluations>0);assert.ok(d.iterations>=16);}
    const messages=await evaluate('window.__aiWorkerMessages');
    assert.ok(messages.some(m=>m.algorithm===algorithm));
    for(const message of messages){assert.equal(message.viewKeys.includes('wall'),false);assert.equal(message.viewKeys.includes('seed'),false);}
    await evaluate('document.querySelector("[aria-label=暂停游戏]")?.click()');
    await shot('02-live-'+algorithm);
    report.modes.push({algorithm,iterations:d.iterations,networkEvaluations:d.networkEvaluations,ruleEvaluations:d.ruleEvaluations,algorithmMs:trace.algorithmMs});
    console.log('通过：开局选择 '+algorithm+'，真实算法线程执行，存档与计数一致。');
  }
  await call('Page.navigate',{url:base+'?ai-qa=layout#/setup'});
  await until(()=>evaluate('document.querySelectorAll("input[name=algorithm]").length===4'),'保存的选择恢复');
  assert.equal(await evaluate('document.querySelector("input[name=algorithm]:checked").value'),'hybrid');
  for(const [width,height]of[[2048,1232],[1536,960],[1280,720],[1000,580],[390,844],[844,390],[320,700]]) {
    await dimensions(width,height);await evaluate('window.scrollTo(0,0)');await wait(120);
    const result=await evaluate('(()=>{const a=document.querySelector(".setup-algorithms").getBoundingClientRect();const d=document.querySelector("input[name=difficulty]").closest("fieldset").getBoundingClientRect();return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,above:a.bottom<=d.top+1,inside:Array.from(document.querySelectorAll(".setup-algorithms .ui-option-body")).every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})};})()');
    assert.equal(result.overflow,false,JSON.stringify(result));assert.equal(result.above,true);assert.equal(result.inside,true);
    await shot('03-setup-'+width+'x'+height);report.viewports.push({width,height,...result});
  }
  assert.deepEqual(errors,[]);
  report.errors=errors;await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({modes:report.modes,viewports:report.viewports.length,screenshots:output},null,2));
} catch(error) {
  await writeFile(join(output,'failure.json'),JSON.stringify({error:error.stack,errors,report},null,2));throw error;
} finally {
  ws?.close();browser.kill();
}
