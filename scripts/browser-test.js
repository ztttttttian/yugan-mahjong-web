'use strict';
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');const {chooseAction}=require('../web/src/engine/ai');
const ROOT=path.resolve(__dirname,'..'),TEMP=fs.mkdtempSync(path.join(os.tmpdir(),'yugan-web-qa-'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const EDGE=process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
let server,browser,cdp,passed=0;const errors=[];
class CDP {
  constructor(ws){this.ws=ws;this.id=0;this.pending=new Map();ws.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.id){const p=this.pending.get(data.id);if(p){clearTimeout(p.timer);this.pending.delete(data.id);data.error?p.reject(Error(data.error.message)):p.resolve(data.result);}}else if(data.method==='Runtime.exceptionThrown')errors.push(data.params.exceptionDetails.exception?.description||data.params.exceptionDetails.text);});}
  call(method,params={}){return new Promise((resolve,reject)=>{const id=++this.id;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('浏览器响应超时：'+method));},12000);this.pending.set(id,{resolve,reject,timer});this.ws.send(JSON.stringify({id,method,params}));});}
  async eval(expression){const r=await this.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  async until(expression,label,ms=8000){const start=Date.now();while(Date.now()-start<ms){try{if(await this.eval(expression))return;}catch{}await wait(50);}throw Error('等待失败：'+label);}
  async click(selector){const box=await this.eval('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e||e.disabled)throw Error("按钮不可用");e.scrollIntoView({block:"center",inline:"center"});const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2};})()');await this.call('Input.dispatchMouseEvent',{type:'mouseMoved',...box});await this.call('Input.dispatchMouseEvent',{type:'mousePressed',...box,button:'left',clickCount:1});await this.call('Input.dispatchMouseEvent',{type:'mouseReleased',...box,button:'left',clickCount:1});}
  async shot(name,full=false){const params={format:'png',captureBeyondViewport:full};if(full){const m=await this.call('Page.getLayoutMetrics');params.clip={x:0,y:0,width:m.cssContentSize.width,height:m.cssContentSize.height,scale:1};}const r=await this.call('Page.captureScreenshot',params);const file=path.join(TEMP,name+'.png');fs.writeFileSync(file,Buffer.from(r.data,'base64'));return file;}
}
function pass(message){passed++;console.log('通过：'+message);}
const app='window.__mahjongTest.app';
async function metrics(width,height){await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});}
async function allImages(){await cdp.until('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)','全部牌面素材加载');}
async function separate(a,b){const result=await cdp.eval('(()=>{const a=document.querySelector('+JSON.stringify(a)+').getBoundingClientRect(),b=document.querySelector('+JSON.stringify(b)+').getBoundingClientRect();return {separate:a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top,a:a.toJSON(),b:b.toJSON()};})()');if(!result.separate){console.error('布局重叠：',a,b,JSON.stringify(result));await cdp.shot('layout-failure');}return result.separate;}
async function checkBaoCenter() {
  const {fixture,discardHistory}=require('../tests/helpers');
  const states={table:fixture({bao:15}),rivers:discardHistory(),review:require('../web/src/scenarios').createScenario('review')};
  for(const [width,height] of [[2560,1440],[1536,900],[1280,720],[1000,580],[390,844],[844,390]])for(const [kind,state] of Object.entries(states)) {
    await metrics(width,height);
    await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel()');await allImages();
    const position=await cdp.eval('(()=>{const t=document.querySelector(".table"),r=t.getBoundingClientRect(),b=document.querySelector(".center-bao .tile").getBoundingClientRect(),c=document.querySelector(".center-bao-copy").getBoundingClientRect();return {dx:b.x+b.width/2-(r.x+t.clientLeft+t.clientWidth/2),dy:b.y+b.height/2-(r.y+t.clientTop+t.clientHeight/2),labelAbove:c.bottom<b.top,labelCentered:Math.abs(c.x+c.width/2-(b.x+b.width/2))<1,tiles:document.querySelectorAll(".center-bao .tile").length};})()');
    assert.ok(Math.abs(position.dx)<1&&Math.abs(position.dy)<1,'宝牌偏离牌桌中央：'+width+' '+kind+' '+JSON.stringify(position));
    assert.equal(position.labelAbove,true);assert.equal(position.labelCentered,true);assert.equal(position.tiles,1);
    for(let seat=0;seat<4;seat++) {
      assert.equal(await separate('.center-bao','[data-rack-seat="'+seat+'"]'),true,'宝牌与玩家手牌重叠：'+width+' seat='+seat);
      if(kind==='rivers')for(const selector of ['.center-bao','.center-bao-copy'])assert.equal(await separate(selector,'[data-river-seat="'+seat+'"]'),true,'宝牌与弃牌重叠：'+width+' seat='+seat);
    }
    if(kind==='rivers')assert.equal(await separate('.hand','[data-river-seat="0"]'),true,'弃牌与自己的手牌重叠：'+width);
    if(kind==='rivers')await cdp.shot('18-centered-bao-'+width+'x'+height);
  }
  await metrics(1536,900);pass('六种屏幕下，对局、密集弃牌及亮牌结算的宝牌始终对齐桌心，文字与牌列互不遮挡');
}
async function checkMeldOwnership() {
  const {claimFixture,fixture}=require('../tests/helpers');
  await metrics(1536,900);
  for(const choice of ['CHOW','PONG'])for(let seat=0;seat<4;seat++) {
    const state=claimFixture(seat,choice),meld=state.players[seat].melds[0];
    await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel()');await allImages();
    const data=await cdp.eval('(()=>{const g=document.querySelector("[data-meld-id]");return {groups:document.querySelectorAll("[data-meld-id]").length,owner:Number(g.dataset.ownerSeat),rack:Number(g.closest("[data-rack-seat]").dataset.rackSeat),source:Number(g.dataset.fromSeat),ids:Array.from(g.querySelectorAll("[data-meld-card]")).map(e=>e.dataset.meldCard),claimed:g.querySelector(".claimed-tile").dataset.meldCard,river:Array.from(document.querySelectorAll("[data-discard-id]")).map(e=>e.dataset.discardId)};})()');
    assert.equal(data.groups,1);assert.equal(data.owner,seat);assert.equal(data.rack,seat);assert.equal(data.source,meld.fromSeat);
    assert.deepEqual(data.ids.slice().sort(),meld.tiles.slice().sort());assert.equal(data.claimed,meld.claimedId);assert.equal(data.river.includes(meld.claimedId),false);
  }
  pass('四个座位吃/碰的8种实际场景：副露跟随操作玩家，认领牌不留在原弃牌区');
  const mixed=fixture({melds:[{seat:0,kind:'CHOW',types:[0,1,2]},{seat:1,kind:'PONG',types:[27,27,27]},{seat:2,kind:'CHOW',types:[9,10,11]},{seat:3,kind:'PONG',types:[31,31,31]}]});
  for(const [width,height] of [[1536,900],[1280,720],[390,844],[844,390]]) {
    await metrics(width,height);
    for(let count=0;count<=4;count++) {
      const state=fixture({melds:[0,1,2,3].flatMap(seat=>Array.from({length:count},(_,i)=>({seat,kind:'EXPOSED_KONG',types:Array(4).fill(seat*4+i)})))});
      await cdp.eval(app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel()');await allImages();
      assert.equal(await cdp.eval('document.querySelectorAll("[data-meld-id]").length'),count*4);
      for(let seat=0;seat<4;seat++) {
        const rack='[data-rack-seat="'+seat+'"]';
        assert.equal(await separate(rack,'.center-bao'),true,'玩家牌列侵入中央：'+width+' seat='+seat+' melds='+count);
        const inside=await cdp.eval('(()=>{const r=document.querySelector('+JSON.stringify(rack)+').getBoundingClientRect(),t=document.querySelector(".table").getBoundingClientRect();return r.left>=t.left&&r.right<=t.right&&r.top>=t.top&&r.bottom<=t.bottom;})()');
        assert.equal(inside,true,'副露超出牌桌：'+width+' seat='+seat+' melds='+count);
        if(count&&seat!==0)assert.equal(await separate(rack+' .player-melds',rack+' .opponent-hand'),true);
      }
    }
    await cdp.eval(app+'.mount('+JSON.stringify(mixed)+',"test");'+app+'.session.cancel()');await allImages();
    await cdp.shot('17-melds-at-player-'+width+'x'+height);
  }
  await metrics(1536,900);pass('四种屏幕下四家0至4组副露均与本家手牌相邻，不进入桌中央');
}
async function checkClassicStyle() {
  const {fixture,act}=require('../tests/helpers');
  const engine=require('../web/src/engine/game'),{tile,name}=require('../web/src/engine/tiles');
  const {FILES,tileHTML,faceOfType}=require('../web/src/tiles');
  const mount=async state=>{await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel()');await allImages();};
  await metrics(1536,900);await cdp.eval(app+'.preferences.animations=true;'+app+'.render()');
  const sheet='<header style="grid-column:1/-1"><h1 style="font:32px var(--display);color:#f2d58e">传统麻将牌面</h1><p style="margin-top:8px;color:#c8dfe4">条 · 万 · 筒 · 风牌 · 三元牌</p></header>'+FILES.map((file,type)=>'<figure style="margin:0;text-align:center">'+tileHTML(faceOfType(type),{size:'sample-tile'})+'<figcaption style="padding-top:9px;color:#e1edf0">'+name(type)+'</figcaption></figure>').join('');
  await cdp.eval('(()=>{const s=document.createElement("section");s.id="tile-sheet";s.style="position:fixed;inset:0;z-index:999;background:radial-gradient(ellipse at 50% 25%,#397d98,#153e55);padding:30px;display:grid;grid-template-columns:repeat(9,1fr);gap:16px;align-content:start;overflow:auto";s.innerHTML='+JSON.stringify('<style>#tile-sheet .sample-tile{width:80px}</style>'+sheet)+';document.body.append(s);})()');await allImages();
  assert.equal(await cdp.eval('document.querySelectorAll("#tile-sheet .tile").length'),34);
  assert.equal(await cdp.eval('(async()=>{const i=document.querySelectorAll("#tile-sheet img")[7];return (await (await fetch(i.src)).text()).includes("traditional-eight")})()'),true);
  await cdp.shot('19-classic-tiles');await cdp.eval('document.querySelector("#tile-sheet").remove()');

  const reference=fixture({currentSeat:0,dealer:1,bao:14,hands:[[11,13,13,15,15,17,3,23,23,28,7],[],[],[]],melds:[{seat:0,kind:'PONG',types:[5,5,5],fromSeat:2},{seat:2,kind:'PONG',types:[7,7,7],fromSeat:3},{seat:2,kind:'PONG',types:[0,0,0],fromSeat:1},{seat:1,kind:'PONG',types:[20,20,20],fromSeat:0},{seat:3,kind:'PONG',types:[10,10,10],fromSeat:2}]});
  [2,2,2,3,3,0,0,0,1,1,1].forEach((seat,i)=>reference.discards.push({id:reference.wall.shift(),seat,eventId:reference.roundId+':show:'+i,active:true,claimedBy:null,winBy:[]}));
  engine.assertState(reference);await mount(reference);
  assert.equal(await cdp.eval('document.querySelector(".hand .drawn").getAttribute("aria-label")'),'八条');
  assert.equal(await cdp.eval('document.querySelectorAll(".latest-discard .discard-pointer").length'),1);
  await cdp.shot('20-classic-table');pass('传统八条折线、六条两排三根、34张牌面和参考风格蓝色牌桌');

  let chow=fixture({currentSeat:3,hands:[[3,5],[],[],[4]]});chow=act(chow,'DISCARD',3,{tileId:chow.players[3].hand.find(id=>tile(id).type===4)});
  for(const seat of [1,2])chow=act(chow,'RESPOND',seat,engine.legalActions(chow,seat).find(a=>a.choice==='PASS'));
  await mount(chow);await cdp.click('[data-group=CHOW]');if(await cdp.eval(app+'.modal==="choices"'))await cdp.click('[data-choice="0"]');
  const chowEffect=await cdp.eval('({phase:'+app+'.state.phase,events:'+app+'.visualEffects,toast:document.querySelector("#toast").textContent,modal:'+app+'.modal})');
  assert.ok(chowEffect.events.some(e=>e.kind==='CHOW'&&e.seat===0),'吃牌动效缺失：'+JSON.stringify(chowEffect));
  assert.equal(await cdp.eval('getComputedStyle(document.querySelector(".action-effect")).pointerEvents'),'none');await wait(160);await cdp.shot('21-chow-effect');
  let pong=fixture({currentSeat:3,hands:[[],[27,27],[],[27]]});pong=act(pong,'DISCARD',3,{tileId:pong.players[3].hand.find(id=>tile(id).type===27)});
  for(const seat of [0,2])pong=act(pong,'RESPOND',seat,engine.legalActions(pong,seat).find(a=>a.choice==='PASS'));
  await mount(pong);const pongAction=engine.legalActions(pong,1).find(a=>a.choice==='PONG');
  await cdp.eval(app+'.session.send(window.__mahjongTest.engine.makeAction('+app+'.state,"RESPOND",1,'+JSON.stringify(pongAction)+'));'+app+'.session.cancel()');
  assert.equal(await cdp.eval('document.querySelector("[data-effect-kind=PONG]").dataset.effectSeat'),'1');await wait(160);await cdp.shot('22-pong-effect');
  const kong=fixture({bao:12,hands:[[27,27,27,27],[],[],[]]});await mount(kong);await cdp.click('[data-group=KONG]');if(await cdp.eval(app+'.modal==="choices"'))await cdp.click('[data-choice="0"]');await cdp.eval(app+'.session.cancel()');
  assert.equal(await cdp.eval('document.querySelector("[data-effect-kind=KONG]").dataset.effectSeat'),'0');await wait(160);await cdp.shot('23-kong-effect');pass('真实吃、碰、杠后的金色提示归属操作玩家，且不会阻挡点击');

  const hands=Array.from({length:4},(_,p)=>Array.from({length:13},(_,i)=>9+(p*13+i)%25));
  const bao=fixture({currentSeat:0,phase:'DRAW',bao:7,hands});const bi=bao.wall.findIndex(id=>tile(id).type===7);assert.ok(bi>=0);[bao.wall[0],bao.wall[bi]]=[bao.wall[bi],bao.wall[0]];
  await mount(bao);await cdp.eval(app+'.session.send(window.__mahjongTest.engine.makeAction('+app+'.state,"DRAW",null));'+app+'.session.cancel()');
  assert.equal(await cdp.eval('document.querySelector(".fresh-bao").getAttribute("aria-label")'),'八条，宝牌');
  assert.equal(await cdp.eval('document.querySelector("[data-effect-kind=DRAW_BAO]").dataset.effectSeat'),'0');await wait(160);await cdp.shot('24-bao-effect');
  await cdp.eval(app+'.preferences.animations=false;'+app+'.render()');
  assert.equal(await cdp.eval('getComputedStyle(document.querySelector(".action-effect")).animationName'),'none');
  assert.equal(await cdp.eval('getComputedStyle(document.querySelector(".fresh-bao"),"::before").animationName'),'none');
  await cdp.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await cdp.eval(app+'.preferences.animations=true;'+app+'.render()');
  assert.equal(await cdp.eval('getComputedStyle(document.querySelector(".action-effect")).animationName'),'none');await cdp.call('Emulation.setEmulatedMedia',{features:[]});pass('本人摸宝高亮与八条牌面一致，动效开关和系统减少动态设置均生效');

  const hu=fixture({hands:[[0,1,2,3,4,5,6,7,8,27,27,27,28,28],[],[],[]]});await mount(hu);await cdp.click('[data-group=HU]');
  assert.equal(await cdp.eval('document.querySelector("[data-effect-kind=HU]").dataset.effectSeat'),'0');assert.equal(await cdp.eval('document.querySelectorAll("[data-revealed-seat]").length'),4);
  assert.equal(await cdp.eval('!!document.querySelector(".result-victory .review-score.positive")'),true);
  assert.equal(await cdp.eval('document.querySelector(".proofs").textContent.includes("七条 · 八条 · 九条")'),true);await wait(160);await cdp.shot('25-hu-effect');
  const round=await cdp.eval(app+'.state.round'),ledger=await cdp.eval('JSON.stringify('+app+'.state.ledger)');
  await cdp.until('!document.querySelector("[data-effect-kind]")','提示自动收起',2500);
  assert.equal(await cdp.eval(app+'.state.round'),round);assert.equal(await cdp.eval('JSON.stringify('+app+'.state.ledger)'),ledger);
  await cdp.until('!document.querySelector("#toast").classList.contains("show")','结算提示完成',5000);
  await cdp.eval('document.querySelector("#review").scrollIntoView({block:"start"})');await allImages();await cdp.shot('26-victory-review');
  await metrics(390,844);await cdp.eval('document.querySelector("#review").scrollIntoView({block:"start"})');
  assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true);await cdp.shot('27-phone-review');
  await metrics(1536,900);await cdp.eval('window.scrollTo(0,0)');pass('胡牌特效后保留金色积分结算、四家亮牌及文字牌名，不自动开下一局或重复计分');
}
async function main(){
  assert.ok(fs.existsSync(EDGE),'未找到 Edge，可通过 EDGE_PATH 指定 Chrome/Edge 可执行文件。');
  assert.equal(typeof WebSocket,'function','浏览器测试需要 Node.js 22 或更新版本。');
  const port=17500+Math.floor(Math.random()*1000);let log='';
  server=spawn(process.execPath,[path.join(ROOT,'web/scripts/serve.js'),'--port',String(port)],{cwd:ROOT,windowsHide:true,stdio:['ignore','pipe','pipe']});
  server.stdout.on('data',d=>{log+=d;});server.stderr.on('data',d=>{log+=d;});
  const start=Date.now();while(!log.includes('已启动')&&Date.now()-start<10000){if(server.exitCode!==null)throw Error(log);await wait(50);}assert.ok(log.includes('已启动'),log);
  assert.equal((await fetch('http://127.0.0.1:'+port)).status,200);
  const profile=path.join(TEMP,'edge-profile');fs.mkdirSync(profile);
  const fd=fs.openSync(path.join(TEMP,'edge.log'),'w');
  browser=spawn(EDGE,['--headless','--no-sandbox','--disable-gpu','--disable-features=RendererCodeIntegrity','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore',fd]});fs.closeSync(fd);
  const portFile=path.join(profile,'DevToolsActivePort');const boot=Date.now();while(!fs.existsSync(portFile)&&Date.now()-boot<10000){if(browser.exitCode!==null)throw Error('Edge启动失败：'+browser.exitCode);await wait(50);}assert.ok(fs.existsSync(portFile),'Edge调试连接未就绪');
  const debugPort=fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0];const targets=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json();const page=targets.find(t=>t.type==='page');
  const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});cdp=new CDP(ws);
  await cdp.call('Page.enable');await cdp.call('Runtime.enable');await metrics(1536,900);
  await cdp.call('Page.navigate',{url:'http://127.0.0.1:'+port+'/?test=1'});await cdp.until('!!window.__mahjongTest','网页启动');await allImages();
  if(process.argv.includes('--style-only')) {
    await checkClassicStyle();await checkBaoCenter();await checkMeldOwnership();assert.deepEqual(errors,[]);
    console.log(JSON.stringify({checks:passed,screenshots:TEMP},null,2));return;
  }
  if(process.argv.includes('--center-only')) {
    await checkBaoCenter();assert.deepEqual(errors,[]);
    console.log(JSON.stringify({checks:passed,screenshots:TEMP},null,2));return;
  }
  if(process.argv.includes('--melds-only')) {
    await checkMeldOwnership();assert.deepEqual(errors,[]);
    console.log(JSON.stringify({checks:passed,screenshots:TEMP},null,2));return;
  }

  await cdp.eval(app+'.preferences.animations=false;'+app+'.persistPreferences()');
  await cdp.until(app+'.state.dealt','默认随机发牌');await allImages();
  assert.equal(await cdp.eval(app+'.mode'),'normal');
  assert.equal(await cdp.eval(app+'.preferences.difficulty'),'casual');
  assert.equal(await cdp.eval('document.querySelectorAll("[data-practice],.masthead,.bao-panel,.compass,.sort-button").length'),0);
  assert.equal(await cdp.eval('document.querySelectorAll(".center-bao .tile").length'),1);
  assert.equal(await cdp.eval('document.querySelector(".settings-button").getBoundingClientRect().left<90'),true);
  assert.equal(await cdp.eval('document.querySelectorAll(".concealed img").length'),0);
  await cdp.shot('01-random-table');pass('默认随机对局，中央只显示本局宝牌，左上角唯一设置入口');

  const firstSeed=await cdp.eval(app+'.state.seed');
  await cdp.click('[data-action=settings]');assert.equal(await cdp.eval(app+'.state.paused'),true);
  assert.equal(await cdp.eval('document.querySelector("[role=tabpanel]").textContent.includes("吃只限上家弃牌")'),true);
  await cdp.shot('02-settings-rules');
  await cdp.click('[data-settings-tab=sound]');
  assert.equal(await cdp.eval('document.querySelectorAll("[role=tabpanel]").length'),1);
  await cdp.click('[data-preference=sound]');
  assert.equal(await cdp.eval(app+'.preferences.sound'),true);
  await cdp.eval('(()=>{const e=document.querySelector("[data-preference=volume]");e.value="70";e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  assert.equal(await cdp.eval(app+'.audio.volume'),.7);
  await cdp.click('[data-action=sound-preview]');await cdp.shot('03-settings-sound');
  await cdp.click('[data-settings-tab=game]');
  assert.equal(await cdp.eval('document.querySelector("[data-preference=difficulty]").value'),'casual');
  assert.equal(await cdp.eval('document.querySelector("[data-preference=speed]").textContent.includes("2.6秒")'),true);
  await cdp.shot('16-game-pace-settings');
  await cdp.eval('(()=>{const e=document.querySelector("[data-preference=difficulty]");e.value="challenge";e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  assert.equal(await cdp.eval(app+'.session.options.difficulty'),'challenge');
  await cdp.click('[data-action=new]');await cdp.click('[data-action=new-confirm]');
  await cdp.until(app+'.state.dealt','重新随机发牌');await allImages();
  assert.notEqual(await cdp.eval(app+'.state.seed'),firstSeed);assert.equal(await cdp.eval(app+'.preferences.sound'),true);
  assert.equal(await cdp.eval('document.querySelector("dialog").open'),false);assert.equal(await cdp.eval(app+'.preferences.difficulty'),'challenge');pass('规则/声音/牌局分页面、两种电脑打法及速度设置生效');

  await cdp.click('[data-action=settings]');await cdp.click('[data-settings-tab=sound]');
  await cdp.click('[data-preference=sound]');assert.equal(await cdp.eval(app+'.preferences.sound'),false);
  await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await cdp.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert.equal(await cdp.eval('document.querySelector("dialog").open'),false);
  assert.equal(await cdp.eval(app+'.state.paused'),false);pass('关闭音效并保存，关闭设置后恢复对局');

  const aiSoundState=require('../tests/helpers').fixture({currentSeat:1});
  await cdp.eval(app+'.mount('+JSON.stringify(aiSoundState)+',"test");'+app+'.preferences.sound=true;window.__soundEvents=0;window.__nativeAudioPlay='+app+'.audio.play;'+app+'.audio.play=()=>{window.__soundEvents++;return Promise.resolve();};');
  await cdp.eval(app+'.session.send(window.__mahjongTest.engine.makeAction('+app+'.state,"DISCARD",1,{tileId:'+app+'.state.players[1].hand[0]}))');
  assert.equal(await cdp.eval('window.__soundEvents'),1);
  await cdp.eval(app+'.audio.play=window.__nativeAudioPlay;'+app+'.preferences.sound=false;'+app+'.persistPreferences()');pass('音量实际生效，电脑出牌也遵循游戏音效开关');

  await cdp.eval('window.__mahjongTest.loadScenario("chow")');await allImages();
  assert.deepEqual(await cdp.eval('Array.from(document.querySelectorAll("[data-group]")).map(e=>e.dataset.group)'),['CHOW','PASS']);
  assert.equal(await cdp.eval('document.querySelectorAll(".discard-pointer").length'),1);
  await cdp.shot('04-chow-table');
  const wall=await cdp.eval(app+'.state.wall.length');await cdp.click('[data-group=CHOW]');
  assert.deepEqual(await cdp.eval('Array.from(document.querySelectorAll(".choice")).map(e=>[e.querySelectorAll(".choice-owned .tile").length,e.querySelectorAll(".choice-target .tile").length])'),[[2,1],[2,1],[2,1]]);
  await cdp.eval('document.querySelector(\'[data-choice="0"]\').focus()');assert.equal(await cdp.eval('document.querySelectorAll(".hand .match").length'),2);
  await cdp.shot('05-chow-choices');await cdp.click('[data-choice="0"]');
  assert.deepEqual(await cdp.eval('['+app+'.state.phase,'+app+'.state.currentSeat,'+app+'.state.players[0].hand.length,'+app+'.state.wall.length]'),['DISCARD',0,11,wall]);
  assert.equal(await cdp.eval('document.querySelectorAll(".own-melds .tile").length'),3);pass('吃牌仍严格检查手中两张牌，最新弃牌只有一个指针');

  const first=await cdp.eval('document.querySelector(".hand [data-tile]").dataset.tile');await cdp.click('.hand [data-tile]');
  assert.equal(await cdp.eval(app+'.selected'),first);
  await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await cdp.call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  assert.notEqual(await cdp.eval(app+'.selected'),first);const chosen=await cdp.eval(app+'.selected');await cdp.click('[data-action=discard]');
  assert.equal(await cdp.eval(app+'.state.actionLog.some(a=>a.type==="DISCARD"&&a.seat===0&&a.tileId==='+JSON.stringify(chosen)+')'),true);pass('重新排列的手牌仍支持真实点击、键盘选择和确认出牌');

  await cdp.eval('window.__mahjongTest.loadScenario("bao")');await allImages();
  assert.equal(await cdp.eval('document.querySelectorAll(".hand .bao").length'),2);
  assert.equal(await cdp.eval('document.querySelectorAll(".hand .fresh-bao").length'),1);
  assert.equal(await cdp.eval('document.querySelector(".center-bao").textContent.includes("六条")'),true);
  await cdp.shot('06-bao-table');pass('中央宝牌、手中全部宝牌高亮及新摸宝提示一致');

  const files=require('../web/src/tiles').FILES;
  await cdp.eval('(()=>{const sheet=document.createElement("section");sheet.id="tile-sheet";sheet.style="position:fixed;inset:0;z-index:999;background:#dfe5d7;padding:35px;display:grid;grid-template-columns:repeat(9,1fr);gap:18px;overflow:auto";sheet.innerHTML='+JSON.stringify(files.map((file,i)=>'<figure style="margin:0;text-align:center;color:#183e2e"><img style="height:145px;background:#fffcef;border-radius:6px;border:1px solid #ced2ba;box-shadow:0 5px 0 #48734b" src="./assets/tiles/'+file+'.svg"><figcaption style="padding-top:12px;font-size:14px">'+require('../web/src/engine/tiles').name(i)+'</figcaption></figure>').join(''))+';document.body.append(sheet);})()');
  await allImages();await cdp.shot('07-chinese-tile-faces');await cdp.eval('document.querySelector("#tile-sheet").remove()');pass('34种自绘中式SVG牌面全部正常加载');

  await cdp.eval('window.__mahjongTest.loadScenario("review")');await allImages();
  assert.equal(await cdp.eval('document.querySelectorAll("[data-revealed-seat]").length'),4);
  assert.equal(await cdp.eval('document.querySelectorAll(".concealed.revealed img").length'),39);
  assert.equal(await cdp.eval('Array.from(document.querySelectorAll(".concealed.revealed")).every(e=>getComputedStyle(e).display==="flex")'),true);
  assert.deepEqual(await cdp.eval(app+'.state.players.map(p=>p.score)'),[-84,28,28,28]);
  const ledger=await cdp.eval('JSON.stringify('+app+'.state.ledger)');await wait(500);
  assert.equal(await cdp.eval(app+'.state.round'),1);assert.equal(await cdp.eval('JSON.stringify('+app+'.state.ledger)'),ledger);
  await cdp.shot('08-revealed-table');await cdp.click('[data-action=review]');await cdp.shot('09-four-hands-review');pass('四家亮牌是完整牌列，结算明细保留且不会自动跳局');

  await cdp.eval(app+'.mount('+app+'.state,"normal")');await cdp.call('Page.reload');
  await cdp.until('!!window.__mahjongTest&&!!window.__mahjongTest.app.state.settlement','自动恢复已结算牌局');
  assert.equal(await cdp.eval('JSON.stringify('+app+'.state.ledger)'),ledger);
  assert.equal(await cdp.eval(app+'.preferences.sound'),false);
  await cdp.click('.next-button');await cdp.until(app+'.state.round===2','手动下一局');
  assert.equal(await cdp.eval('JSON.stringify('+app+'.state.ledger)'),ledger);pass('刷新直接恢复牌局及音效偏好，下一局不重复计分');

  const {fixture}=require('../tests/helpers');
  for(let count=0;count<=4;count++) {
    const state=fixture({melds:Array.from({length:count},(_,i)=>({seat:0,kind:'CHOW',types:[i*3,i*3+1,i*3+2]}))});
    await cdp.eval(app+'.mount('+JSON.stringify(state)+',"test")');
    assert.equal(await cdp.eval('document.querySelectorAll("[data-hand-id]").length'),14-count*3);
    assert.equal(await cdp.eval('document.querySelectorAll(".own-melds .tile").length'),count*3);
    assert.equal(await cdp.eval('(()=>{const b=document.querySelector(".hand").getBoundingClientRect(),t=document.querySelector(".table").getBoundingClientRect();return b.left>=t.left&&b.right<=t.right;})()'),true);
  }
  pass('0至4组副露与暗手共同排列，不遮挡或移出牌桌');
  await checkMeldOwnership();

  await cdp.eval('window.__mahjongTest.loadScenario("chow")');await metrics(390,844);await allImages();
  assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.equal(await separate('.p1 .avatar','.concealed.seat1'),true);
  assert.equal(await separate('.p3 .avatar','.concealed.seat3'),true);
  await cdp.shot('10-phone-table');await cdp.click('[data-group=CHOW]');
  assert.equal(await cdp.eval('document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth'),true);
  await cdp.click('[data-choice="1"]');assert.equal(await cdp.eval(app+'.state.currentSeat'),0);
  await metrics(844,390);await cdp.eval('window.__mahjongTest.loadScenario("bao")');await allImages();
  assert.equal(await separate('.player.p0','.hand'),true);assert.equal(await separate('.hand','.concealed.seat3'),true);
  assert.equal(await separate('.turn-actions','.concealed.seat3'),true);await cdp.shot('11-phone-landscape');
  await cdp.click('[data-action=settings]');await cdp.click('[data-settings-tab=sound]');
  assert.equal(await cdp.eval('document.querySelector("dialog").getBoundingClientRect().height<=innerHeight'),true);
  await cdp.shot('12-phone-settings');await cdp.click('[data-action=close]');pass('手机横竖屏、14张手牌和设置分页均可操作');


  const history=require('../tests/helpers').discardHistory();
  for(const [width,height] of [[1536,900],[1280,720],[390,844],[844,390]]) {
    await metrics(width,height);await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(history)+',"test");'+app+'.session.cancel()');await allImages();
    assert.equal(await cdp.eval('document.querySelectorAll("[data-river-seat]").length'),4);
    for(let seat=0;seat<4;seat++) {
      const selector='[data-river-seat="'+seat+'"]';
      assert.equal(await separate('.center-bao',selector),true,'弃牌侵入中央宝牌区：'+width+' seat='+seat);
      const actual=await cdp.eval('Array.from(document.querySelector('+JSON.stringify(selector)+').querySelectorAll("[data-discard-id]")).map(e=>e.dataset.discardId)');
      assert.deepEqual(actual,history.discards.filter(d=>d.seat===seat&&d.active).map(d=>d.id));
    }
    assert.equal(await separate('.hand','[data-river-seat="0"]'),true);
    await cdp.shot('14-player-rivers-'+width+'x'+height);
  }
  pass('四种屏幕尺寸下，每家16张弃牌均在自己的区域，桌中央只保留宝牌');
  await checkBaoCenter();

  await metrics(1536,900);
  const thinkingState=fixture({currentSeat:1,hands:[[],[0,0,2,3,6,8,9,11,15,18,22,27,28,31],[],[]]});
  const started=Date.now();
  await cdp.eval(app+'.preferences.speed="normal";'+app+'.preferences.difficulty="casual";'+app+'.mount('+JSON.stringify(thinkingState)+',"test")');
  await wait(1000);assert.equal(await cdp.eval(app+'.state.discards.length'),0);
  assert.equal(await cdp.eval('!!document.querySelector(".p1 .thinking")'),true);
  await cdp.shot('15-ai-thinking');await cdp.until(app+'.state.discards.length>0','电脑正常思考后出牌',5000);
  assert.ok(Date.now()-started>=2300);
  assert.equal(await cdp.eval(app+'.state.discards[0].seat'),1);
  assert.equal(await cdp.eval('document.querySelectorAll("[data-river-seat=\\"1\\"] [data-discard-id]").length'),1);
  pass('真实浏览器中电脑1秒内不出牌，思考2秒多后才把牌放到自己面前');

  await metrics(1536,900);await cdp.eval(app+'.begin();'+app+'.preferences.speed="fast";'+app+'.preferences.animations=false;'+app+'.persistPreferences()');
  const fullStart=Date.now();let clicks=0;
  while(Date.now()-fullStart<150000) {
    const data=await cdp.eval('({state:'+app+'.state,modal:'+app+'.modal})');if(data.state.settlement)break;
    if(data.state.paused)await cdp.click('[data-action=pause]');
    const action=chooseAction(gView(data.state));
    if(action&&(!data.modal||data.modal==='choices')) {
      if(action.type==='DISCARD'){await cdp.click('[data-tile="'+action.tileId+'"]');await cdp.click('[data-action=discard]');clicks++;}
      else {const group=action.choice||action.type;if(!data.modal)await cdp.click('[data-group="'+group+'"]');if(await cdp.eval(app+'.modal==="choices"'))await cdp.click('[data-choice="0"]');clicks++;}
    } else await wait(30);
  }
  assert.equal(await cdp.eval('!!'+app+'.state.settlement'),true,'真实对局未在150秒内完成');assert.ok(clicks>0);
  assert.equal(await cdp.eval('document.querySelectorAll("[data-revealed-seat]").length'),4);
  assert.equal(await cdp.eval('JSON.stringify(window.__mahjongTest.engine.replay(window.__mahjongTest.engine.replayRecord('+app+'.state)))===JSON.stringify('+app+'.state)'),true);
  await cdp.eval('document.querySelector("#review").scrollIntoView()');await allImages();
  await cdp.until('!document.querySelector("#toast").classList.contains("show")','结算提示完成');await cdp.shot('13-live-round-review');
  pass('全新随机对局到胡牌结算、四家亮牌及精确复盘（真人位实际点击'+clicks+'次）');
  await checkClassicStyle();
  assert.deepEqual(errors,[]);pass('无浏览器脚本异常');
  console.log(JSON.stringify({checks:passed,screenshots:TEMP},null,2));
}

function gView(state){return require('../web/src/engine/game').getPlayerView(state,0);}
main().catch(error=>{console.error(error.stack);process.exitCode=1;}).finally(async()=>{try{if(cdp){await cdp.call('Browser.close');cdp.ws.close();}}catch{}if(browser&&browser.exitCode===null)browser.kill();if(server&&server.exitCode===null)server.kill();console.log('浏览器截图目录：'+TEMP);});
