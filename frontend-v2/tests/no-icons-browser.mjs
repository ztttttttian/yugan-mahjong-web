import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {seal} from '../src/replay/archive.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs'),{fixture}=require('../../tests/helpers.js');
const game=api.game;
const act=(s,type,seat,p={})=>{const r=game.dispatch(s,game.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
export async function verifyNoIcons({call,evaluate,select,until,shot,dimensions,delay,output}){
 const base=process.env.V2_URL||'http://127.0.0.1:5174/',report={pages:[],panels:[],viewports:[]};let serial=0;
 const present=selector=>evaluate('!!document.querySelector('+JSON.stringify(selector)+')');
 async function check(name){
  const result=await evaluate(`({
   icons:[...document.querySelectorAll('svg.lucide')].filter(icon=>
    icon.getAttribute('aria-hidden')!=='true'||!icon.matches('.ui-close-button > svg, .start-game > svg, .resume-game > svg, .home-rules > svg, .home-header button > svg, .setup-submit button[type=submit] > svg.lucide-arrow-right, .table-menu > svg, .game-menu .ui-icon-label > svg, .ui-dialog-header .ui-icon-label > svg, .settings-sections button > svg, .settings-body .ui-icon-label > svg, .settings-sections ~ .dialog-actions button > svg')).length,
   empty:[...document.querySelectorAll('button,a')].filter(e=>e.getClientRects().length&&!e.textContent.trim()&&!e.querySelector('img[alt],canvas')&&!e.matches('.ui-close-button[aria-label]')).map(e=>e.outerHTML),
   invalidClose:[...document.querySelectorAll('.ui-close-button')].filter(button=>{
    if(!button.getClientRects().length)return false;
    const icon=button.querySelector('svg.lucide-x'), box=button.getBoundingClientRect();
    const mark=icon?.getBoundingClientRect(), open=document.querySelector('dialog[open]');
    const buttonStyle=getComputedStyle(button), iconStyle=icon&&getComputedStyle(icon);
    const covered=(!open||open.contains(button))&&!button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
    return !mark||button.textContent.trim()||!button.getAttribute('aria-label')||
      buttonStyle.width!=='44px'||buttonStyle.height!=='44px'||iconStyle.width!=='24px'||iconStyle.height!=='24px'||
      iconStyle.strokeWidth!=='2px'||Math.abs(mark.left+mark.right-box.left-box.right)>1||
      Math.abs(mark.top+mark.bottom-box.top-box.bottom)>1||box.x<0||box.y<0||box.right>innerWidth||box.bottom>innerHeight||covered;
   }).map(e=>e.outerHTML),
   overflow:document.documentElement.scrollWidth>innerWidth
  })`);
  assert.equal(result.icons,0,name);assert.deepEqual(result.empty,[],name);assert.deepEqual(result.invalidClose,[],name);assert.equal(result.overflow,false,name);report.pages.push(name);console.log('[UI] '+name);
 }
 async function page(path,selector){await call('Page.navigate',{url:base+'?plain='+ ++serial+'#'+path});await until(()=>present(selector));await check(path);}
 const iconViewports=[[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];
 await dimensions(1440,900);
 await page('/home','.start-game');
 assert.ok(await present('.start-game > svg[aria-hidden="true"]'));
 for(const [width,height] of iconViewports){
  await dimensions(width,height);
  await check('首页箭头 '+width+'x'+height);
  assert.ok(await evaluate(`[...document.querySelectorAll('.home-header svg,.home-actions svg,.home-upcoming svg')].every(icon=>{
   const bounds=icon.getBoundingClientRect(), row=icon.parentElement.getBoundingClientRect();
   return bounds.width===Number(icon.getAttribute('width')) && bounds.left>=row.left && bounds.right<=row.right &&
    Math.abs((bounds.top+bounds.bottom-row.top-row.bottom)/2)<1;
  })`));
  await shot('home-arrow-'+width+'x'+height);
  await select('.home-header button');
  await until(()=>present('dialog[open]'));
  await delay(250);
  await check('首页显示设置 '+width+'x'+height);
  await shot('home-display-'+width+'x'+height);
  await select('.settings-sections button:nth-child(2)');
  assert.equal(await evaluate('document.querySelectorAll("dialog[open] .ui-volume svg").length'),3);
  await check('首页声音设置 '+width+'x'+height);
  await shot('home-audio-'+width+'x'+height);
  await select('dialog[open] [aria-label="关闭"]');
  await until(async()=>!(await present('dialog[open]')));
 }
 await dimensions(1440,900);
 await select('[aria-label="设置"]');await until(()=>present('dialog[open]'));await check('首页设置');
 assert.ok(await evaluate('document.activeElement.matches("dialog[open] .ui-close-button")'));
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await until(async()=>!(await present('dialog[open]')));
 await until(()=>evaluate('document.activeElement.matches(".home-header button")'));
 await page('/setup','.setup-form');assert.equal(await evaluate('document.querySelectorAll("input[name=algorithm]").length'),4);
 assert.ok(await present('.setup-submit button[type=submit] > svg.lucide-arrow-right[aria-hidden="true"]'));
 await page('/rules','.rules-content h1');
 await page('/algorithm','.lab-content h1');
 assert.deepEqual(await evaluate('[...document.querySelectorAll("[data-module]")].map(e=>e.textContent.trim())'),['算法总览','胡牌算法','向听与进张','智能出牌','AI 策略对照','算法性能']);
 await shot('01-algorithm-text-navigation');
 for(const key of ['hu','shape','discard','batch','performance']){
  const before=await evaluate('document.querySelector(".lab-content h1").textContent');await select('[data-module='+key+']');
  await until(()=>evaluate('document.querySelector(".lab-content h1")?.textContent!=='+JSON.stringify(before)+'&&!!document.querySelector(".lab-content h1")'));
  await check('算法-'+key);report.panels.push(key);
 }
 await page('/tiles','.model-controls');
 assert.equal(await evaluate('document.querySelectorAll(".faces img").length'),34);
 await page('/history','.history-page');
 await page('/prototype','[data-table-canvas] canvas');
 await select('[aria-label="游戏菜单"]');await select('[aria-label="演示设置"]');await until(()=>present('dialog[open]'));await check('演示设置');await select('dialog[open] [aria-label="关闭"]');
 const ordinary=[0,1,2,9,10,11,18,19,20,27,27,27,28,28];
 async function mount(state,paused=false){
  await page('/setup','.setup-form');
  const pref={algorithm:'rules',difficulty:'casual',speed:'relaxed',sorted:true,animations:false,music:false,sound:false};
  const save={format:1,state:game.serialize(state),options:pref,paused,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
  await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify(pref))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
  await page('/game','[data-table-canvas] canvas');await until(()=>present('[aria-label="暂停游戏"],[aria-label="继续游戏"],dialog[open]'));
 }
 await mount(game.adoptRules(fixture({currentSeat:0,bao:33,hands:[ordinary,[],[],[]]})));
 assert.equal(await evaluate('document.querySelector("[aria-label=暂停游戏]").textContent.trim()'),'暂停');
 await select('[aria-label="暂停游戏"]');assert.equal(await evaluate('document.querySelector("[aria-label=继续游戏]").textContent.trim()'),'继续');
 await select('[aria-label="继续游戏"]');await select('[aria-label="游戏菜单"]');await select('.game-menu button');
 await until(()=>present('dialog[open]'));await check('正式对局设置');
 assert.equal(await evaluate('document.querySelectorAll("dialog[open] svg.lucide").length'),8);
 await select('dialog[open] [aria-label="关闭"]');
 await until(async()=>!(await present('dialog[open]')));
 for(const [width,height] of iconViewports){
  await dimensions(width,height);
  await until(()=>present('.game-menu'));
  assert.equal(await evaluate('document.querySelectorAll(".game-menu svg.lucide").length'),3);
  await check('正式对局菜单 '+width+'x'+height);
  await shot('table-menu-'+width+'x'+height);
  await select('.game-menu button');
  await until(()=>present('dialog[open]'));
  await delay(250);
  await check('正式对局设置 '+width+'x'+height);
  await shot('settings-icons-'+width+'x'+height);
  await select('dialog[open] [aria-label="关闭"]');
  await until(async()=>!(await present('dialog[open]')));
 }
 const closeViewports=[[1440,900],[390,844],[844,390]];
 for(const [width,height] of closeViewports){
  await dimensions(width,height);
  await select('[aria-label="智能提示"]');
  await until(()=>present('[aria-label="关闭提示"]'));
  await check('智能提示关闭按钮 '+width+'x'+height);
  await shot('advice-close-'+width+'x'+height);
  await select('[aria-label="关闭提示"]');
  await until(async()=>!(await present('[aria-label="关闭提示"]')));
 }
 await dimensions(1440,900);
 await until(()=>present('[data-live-action="HU"]:enabled'));await select('[data-live-action="HU"]');
 await until(()=>present('dialog[open] .round-result'));await check('真实结算与账本');
 assert.ok(await evaluate('document.querySelector(".result-ledger").textContent.includes("支付给")'));
 for(const [width,height] of closeViewports){
  await dimensions(width,height);await check('结算关闭按钮 '+width+'x'+height);
  await shot('result-close-'+width+'x'+height);
 }
 await select('dialog[open] [aria-label="关闭"]');
 let s=game.createGame({seed:'stage4-challenge',sessionId:'plain-ui-replay'}),steps=0;
 while(!s.settlement){
  assert.ok(++steps<1500);
  const system=api.SYSTEM[s.phase];if(system){s=act(s,system,null);continue;}
  const seat=s.phase==='RESPONSE'?[0,1,2,3].find(i=>i!==s.response.fromSeat&&!s.response.answers.some(a=>a.seat===i)):s.currentSeat;
  const legal=game.legalActions(s,seat),a=s.phase==='RESPONSE'?(legal.find(a=>a.choice==='HU')||legal.find(a=>a.choice==='PASS')):(legal.find(a=>a.type==='HU')||api.chooseAction(game.getPlayerView(s,seat),'challenge'));
  assert.ok(a);s=act(s,a.type,seat,a);
 }
 const record=seal(api,s,{algorithm:'rules',difficulty:'challenge',speed:'fast'});console.log('[UI] 准备复盘 '+steps+' 个动作');
 await evaluate('(async()=>{const module=await import('+JSON.stringify(base+'src/replay/history-store.js')+');return module.history.add('+JSON.stringify(record)+');})()');
 console.log('[UI] 复盘记录已写入');await page('/review?id='+encodeURIComponent(record.id),'.review-timeline');
 const labels=await evaluate('[...document.querySelectorAll(".review-buttons button")].map(e=>e.textContent.trim())');
 assert.deepEqual(labels,['开局','上一步','播放','下一步','终局']);
 await select('[aria-label="下一步"]');await select('[aria-label="回到开局"]');
 for(const [width,height]of[...closeViewports,[320,700]]){
  await dimensions(width,height);await delay(120);await check('复盘-'+width);report.viewports.push({page:'review',width,height});
  await shot('review-close-'+width+'x'+height);
 }
 await select('[aria-label="跳到终局"]');
 for(const [width,height]of[...closeViewports,[320,700]]){
  await dimensions(width,height);await page('/algorithm','.lab-content h1');await check('侧栏-'+width);
  report.viewports.push({page:'algorithm',width,height});if(width===390)await shot('02-mobile-text-navigation');
  for(const [path,selector] of [['rules','.rules-content h1'],['history','.history-page'],['tiles','.model-controls']]){
   await page('/'+path,selector);
   await shot(path+'-close-'+width+'x'+height);
   await select('.ui-close-button');
   await until(()=>present('.start-game'));
  }
  await page('/setup','.setup-form');await check('设置-'+width);
 }
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({pages:report.pages.length,algorithmPanels:report.panels.length+1,viewports:report.viewports.length},null,2));
}
