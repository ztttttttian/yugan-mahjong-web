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
  async click(selector){
    const box=await this.eval('(async()=>{const selector='+JSON.stringify(selector)+';const deadline=performance.now()+1500;while(performance.now()<deadline){const e=document.querySelector(selector);if(!e||e.disabled)throw Error("按钮不可用："+selector);e.scrollIntoView({block:"center",inline:"center",behavior:"instant"});await new Promise(requestAnimationFrame);const live=document.querySelector(selector);const b=live.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;if(live.contains(document.elementFromPoint(x,y)))return{x,y};}const rect=document.querySelector(selector).getBoundingClientRect();throw Error("按钮未命中："+selector+" "+JSON.stringify(rect)+" "+document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.outerHTML.slice(0,160));})()');
    await this.call('Input.dispatchMouseEvent',{type:'mouseMoved',...box});
    await this.call('Input.dispatchMouseEvent',{type:'mousePressed',...box,button:'left',clickCount:1});
    await this.call('Input.dispatchMouseEvent',{type:'mouseReleased',...box,button:'left',clickCount:1});
  }
  async shot(name,full=false){const params={format:'png',optimizeForSpeed:true,captureBeyondViewport:full};if(full){const m=await this.call('Page.getLayoutMetrics');params.clip={x:0,y:0,width:m.cssContentSize.width,height:m.cssContentSize.height,scale:1};}const r=await this.call('Page.captureScreenshot',params);const file=path.join(TEMP,name+'.png');fs.writeFileSync(file,Buffer.from(r.data,'base64'));return file;}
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
  assert.equal(await cdp.eval('document.querySelector(".hand .drawn").getAttribute("aria-label")'),'八条，摸入牌');
  assert.equal(await cdp.eval('document.querySelectorAll(".latest-discard .discard-pointer").length'),1);
  await cdp.shot('20-classic-table');pass('传统八条折线、六条两排三根及34张牌面');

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
  await mount(bao);
  // Keep this real event mounted while the screenshot and both motion policies are inspected.
  // Mounting the next fixture resets the feedback queue.
  await cdp.eval(app+'.session.send(window.__mahjongTest.engine.makeAction('+app+'.state,"DRAW",null));'+app+'.session.cancel();clearTimeout('+app+'.feedback.timer)');
  assert.equal(await cdp.eval('document.querySelector(".fresh-bao").getAttribute("aria-label")'),'八条，宝牌，摸入牌');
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

const PHASE_TWO_VIEWS=[[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];
async function checkPhaseTwoLayouts() {
  const {fixture,discardHistory,tripleFixture,act}=require('../tests/helpers');
  const engine=require('../web/src/engine/game');
  const {tile}=require('../web/src/engine/tiles');
  const mount=async state=>{
    await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel();window.scrollTo(0,0)');
    await allImages();
  };
  const hit=selector=>cdp.eval('(()=>{const nodes=[...document.querySelectorAll('+JSON.stringify(selector)+')];return [nodes.length,nodes.filter(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}).length]})()');
  const fits=()=>cdp.eval('document.documentElement.scrollWidth<=innerWidth');
  const cards=fixture({hands:[[0,1,2,3,4,5,6,7,8,9,10,11,12,13],[],[],[]],bao:7});
  const dense=discardHistory(76);
  const review=require('../web/src/scenarios').createScenario('review');
  let response=fixture({currentSeat:3,hands:[[2,3,4,4,4,11,12,13,19,20,22,27,33],[],[],[4]]});
  response=act(response,'DISCARD',3,{tileId:response.players[3].hand.find(id=>tile(id).type===4)});
  let pending=tripleFixture();
  pending=act(pending,'DISCARD',0,{tileId:pending.players[0].hand.find(id=>tile(id).type===30)});
  const melds=Array.from({length:5},(_,count)=>fixture({melds:[0,1,2,3].flatMap(seat=>Array.from({length:count},(_,i)=>({seat,kind:'EXPOSED_KONG',types:Array(4).fill(seat*4+i)})))}));
  for(const [width,height] of PHASE_TWO_VIEWS) {
    await metrics(width,height);
    const tag='phase2-'+width+'x'+height;
    await cdp.eval(app+'.goHome()');await allImages();assert.equal(await fits(),true);
    await cdp.shot(tag+'-home');
    await cdp.click('[data-action=setup]');assert.equal(await fits(),true);
    assert.deepEqual(await hit('#setup-form button[type=submit]'),[1,1]);await cdp.shot(tag+'-setup');
    await mount(cards);
    assert.deepEqual(await hit('.rack-tiles [data-tile]'),[14,14]);
    await cdp.click('.rack-tiles [data-tile]');
    assert.deepEqual(await hit('.discard-button'),[1,1]);
    assert.equal(await separate('.hand','.turn-tools'),true);
    assert.equal(await fits(),true);await cdp.shot(tag+'-table');
    await cdp.click('[data-action=table-sound]');assert.equal(await cdp.eval(app+'.settingsTab'),'sound');
    assert.equal(await fits(),true);await cdp.shot(tag+'-settings');
    for(let count=0;count<=4;count++) {
      await mount(melds[count]);
      assert.equal(await cdp.eval('document.querySelectorAll(".table-meld").length'),4*count);
      for(let seat=0;seat<4;seat++){
        assert.equal(await separate('[data-rack-seat="'+seat+'"]','.center-bao'),true,tag+' meld '+count);
        assert.equal(await separate('[data-rack-seat="'+seat+'"]','.player.p'+seat),true,tag+' player '+seat+' meld '+count);
      }
    }
    assert.equal(await separate('.table-info','[data-rack-seat="2"]'),true,tag+' HUD');
    await cdp.shot(tag+'-melds');
    await mount(dense);assert.equal(await fits(),true);
    assert.equal(await cdp.eval('document.querySelectorAll("[data-discard-id]").length'),76);
    for(let seat=0;seat<4;seat++)assert.equal(await separate('[data-river-seat="'+seat+'"]','.center-bao'),true,tag+' river '+seat);
    assert.equal(await separate('.hand','.r0'),true,tag+' own river');
    await cdp.shot(tag+'-rivers');
    await mount(response);
    const buttons=await cdp.eval('Array.from(document.querySelectorAll(".turn-actions [data-group]")).map(e=>e.dataset.group)');
    for(const key of ['CHOW','PONG','KONG','PASS'])assert.ok(buttons.includes(key),tag+' legal '+key);
    assert.deepEqual(await hit('.turn-actions [data-group]'),[buttons.length,buttons.length]);
    assert.equal(await separate('.hand','.turn-tools'),true,tag+' claim dock');
    await cdp.shot(tag+'-actions');await cdp.click('[data-group=CHOW]');
    assert.deepEqual(await hit('[data-choice]'),[1,1]);await cdp.shot(tag+'-chow');
    await mount(review);await cdp.eval('document.querySelector("#review").scrollIntoView()');
    assert.equal(await fits(),true);assert.ok(await cdp.eval('document.querySelector(".proof-face")!==null'));await cdp.shot(tag+'-review');
  }
  pass('七种视口实测14张手牌、0至4组副露、76张弃牌、多合法响应、吃牌与结算');
  await metrics(1536,900);await mount(pending);
  assert.equal(await cdp.eval('document.querySelectorAll(".player[data-seat-status=waiting]").length'),3);
  assert.equal(await cdp.eval('document.querySelectorAll(".thinking").length'),0);
  await cdp.shot('phase2-waiting-three-seats');
  await metrics(390,844);await mount(cards);
  assert.ok(await cdp.eval('document.querySelector(".rack-tiles [data-tile]").getBoundingClientRect().width')>=38);
  await cdp.call('Emulation.setTouchEmulationEnabled',{enabled:true});
  const point=await cdp.eval('(()=>{const r=Array.from(document.querySelectorAll(".rack-tiles [data-tile]")).at(-1).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await cdp.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await cdp.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await cdp.call('Emulation.setTouchEmulationEnabled',{enabled:false});
  assert.equal(await cdp.eval(app+'.selected'),await cdp.eval('Array.from(document.querySelectorAll(".rack-tiles [data-tile]")).at(-1).dataset.tile'));
  await cdp.click('.discard-button');
  assert.equal(await cdp.eval(app+'.state.actionLog.filter(a=>a.seat===0&&a.type==="DISCARD").length'),1);
  await metrics(1536,900);
  pass('多席待响应正确显示，手机双排手牌末张可用触摸选中并确认出牌');
}
async function checkPhaseTwoRoutes(port) {
  const base='http://127.0.0.1:'+port;
  const proxy=require('node:http').createServer((req,res)=>{
    if(!req.url.startsWith('/yugan-mahjong-web/')){res.writeHead(404).end();return;}
    const upstream=require('node:http').request(base+req.url.slice('/yugan-mahjong-web'.length),r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});
    upstream.on('error',()=>res.writeHead(502).end());upstream.end();
  });
  await new Promise(r=>proxy.listen(0,'127.0.0.1',r));
  try {
    const url='http://127.0.0.1:'+proxy.address().port+'/yugan-mahjong-web/?test=1';
    await cdp.call('Page.navigate',{url:url+'#/game'});
    await cdp.until('window.__mahjongTest?.app.page==="setup"','新访客直达对局回到设置');
    assert.equal(await cdp.eval(app+'.session===null&&'+app+'.saved===null'),true);
    await cdp.click('[data-action=lobby-rules]');
    assert.equal(await cdp.eval('location.hash==="#/rules"&&document.querySelector(".rules-page").textContent.includes("吃只限上家弃牌")'),true);
    await cdp.eval('history.back()');await cdp.until(app+'.page==="setup"','从玩法后退到设置');
    await cdp.eval('location.hash="#/not-a-page"');await cdp.until(app+'.page==="home"&&location.hash===""','非法路由回到首页');
    await cdp.click('[data-action=lobby-sound]');await cdp.click('[data-preference=music]');
    const music=app+'.audioManager.music';
    await cdp.until(music+'.currentSrc.endsWith("/hall.wav")&&'+music+'.currentTime>0','子路径大厅音乐');
    await cdp.click('[data-action=close]');await cdp.click('[data-action=setup]');
    await cdp.eval('document.querySelector("[name=animations]").checked=false');
    await cdp.click('#setup-form [type=submit]');await cdp.until(app+'.state?.dealt','子路径开局');await allImages();
    await cdp.until(music+'.currentSrc.endsWith("/table.wav")&&'+music+'.currentTime>0','子路径牌桌音乐');
    const sessionId=await cdp.eval(app+'.state.sessionId');
    await cdp.eval('window.originalMusic='+music+';window.oldSessions=[]');
    for(let i=0;i<12;i++){
      await cdp.eval('window.oldSessions.push('+app+'.session);location.hash="#/setup"');
      await cdp.until(app+'.page==="setup"&&'+app+'.session===null','退出保存暂停');
      assert.equal(await cdp.eval(app+'.saved.paused'),true);
      await cdp.eval('location.hash="#/game"');
      await cdp.until(app+'.page==="table"','再次进入牌桌');
      assert.equal(await cdp.eval(app+'.state.sessionId'),sessionId);
    }
    assert.equal(await cdp.eval('window.oldSessions.every(s=>s.disposed&&s.timer===null)&&new Set(window.oldSessions).size===12&&window.originalMusic==='+music),true);
    await cdp.call('Page.reload');await cdp.until('window.__mahjongTest?.app.page==="table"','子路径刷新恢复同一局');
    assert.equal(await cdp.eval(app+'.state.sessionId'),sessionId);
    await cdp.eval('location.hash="#/algorithm"');
    await cdp.until('!!document.querySelector("#algorithm-title")&&'+app+'.session===null','子路径算法页并暂停离桌');
    assert.equal(await cdp.eval(app+'.saved.sessionId'),sessionId);
    await cdp.eval('window.__mahjongTest.app.mount(window.__mahjongTest.scenario("bao"),"test")');
    await cdp.until('!!document.querySelector(".recommended-tile")','仓库子路径 Worker 计算');
    const paths=require('../web/src/tiles').FILES.map(file=>'./assets/tiles/'+file+'.svg').concat(['./styles.css','./app.js','./advice-worker.js','./assets/tap.wav','./assets/music/hall.wav','./assets/music/table.wav'],Object.values(require('../web/src/audio').SFX));
    assert.equal(await cdp.eval('(async()=>{const files='+JSON.stringify(paths)+';const r=await Promise.all(files.map(x=>fetch(x)));return r.every(x=>x.ok&&new URL(x.url).pathname.startsWith("/yugan-mahjong-web/"))})()'),true);
  } finally {await new Promise(r=>proxy.close(r));}
  pass('GitHub Pages 子路径直达、非法路由、12次切换、刷新、静态资源和背景音乐');
}


async function checkStageThree(port) {
  await cdp.call('Page.navigate',{url:'http://127.0.0.1:'+port+'/?test=1'});
  await cdp.until('!!window.__mahjongTest&&'+app+'.page==="home"','音频验收首页');
  await metrics(1536,900);
  const {fixture,act}=require('../tests/helpers');
  const {tile}=require('../web/src/engine/tiles');
  const engine=require('../web/src/engine/game');
  const paths=Object.values(require('../web/src/audio').SFX);
  const read=await cdp.eval('(async()=>{const ac=new AudioContext();try{return await Promise.all('+JSON.stringify(paths)+'.map(async x=>{const r=await fetch(x);if(!r.ok)throw Error(x);const b=await ac.decodeAudioData(await r.arrayBuffer());return [b.length,b.numberOfChannels,b.duration] }))}finally{await ac.close()}})()');
  assert.equal(read.length,17);assert.ok(read.every(([length,channels,seconds])=>length>0&&channels===1&&seconds>0));
  await cdp.click('[data-action=lobby-sound]');
  await cdp.shot('phase3-sound-settings',true);
  const voices=await cdp.eval('({total:speechSynthesis?.getVoices().length??0,localChinese:'+app+'.audioManager.voice.available})');
  console.log('本机语音能力 '+JSON.stringify(voices));
  await cdp.click('[data-preference=voice]');
  if(voices.localChinese) {
    await cdp.eval('window.voiceTrace=[];const nativeSpeak=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=u=>{u.addEventListener("start",()=>window.voiceTrace.push("start"));u.addEventListener("end",()=>window.voiceTrace.push("end"));u.addEventListener("error",e=>window.voiceTrace.push("error:"+e.error));nativeSpeak(u)}');
    await cdp.click('[data-action=voice-preview]');
    await cdp.until('window.voiceTrace.some(x=>x==="end"||x.startsWith("error:"))','本机中文试听回传结束或系统异常',9000);
    await cdp.until('!'+app+'.audioManager.voice.current','本机语音播报结束',15000);
    console.log('本机中文实际试听 '+JSON.stringify(await cdp.eval('window.voiceTrace')));
  }
  await cdp.eval(app+'.audioManager.voice.voice=null');
  await cdp.click('[data-action=voice-preview]');
  assert.ok(await cdp.eval('document.querySelector("#toast").textContent.includes("暂无可用的本机中文语音")'));
  await cdp.eval(app+'.audioManager.voice.refresh()');
  const saved=await cdp.eval('localStorage.getItem("yugan.web.game.v2")');
  await cdp.click('[data-action=audio-defaults]');
  assert.equal(await cdp.eval('localStorage.getItem("yugan.web.game.v2")'),saved);
  assert.equal(await cdp.eval(app+'.preferences.voice'),false);
  await cdp.click('[data-action=close]');
  pass('17 类本地 WAV 实际解码、无本机中文音色可降级、恢复声音默认值保留存档');

  await cdp.eval('window.intro=[];new MutationObserver(()=>{const kind=document.querySelector("[data-feedback-type]")?.dataset.feedbackType;if(kind&&window.intro.at(-1)!==kind)window.intro.push(kind)}).observe(document.querySelector("#feedback-layer"),{childList:true})');
  await cdp.click('[data-action=setup]');
  if(await cdp.eval('!!document.querySelector("[name=replace]")'))await cdp.click('[name=replace]');
  await cdp.eval('document.querySelector("[name=animations]").checked=true');
  await cdp.click('#setup-form [type=submit]');
  await cdp.until('document.querySelector("[data-feedback-type=SHUFFLE]")','实际洗牌动效');
  await cdp.shot('phase3-shuffle');
  await cdp.until('document.querySelector("[data-feedback-type=DEAL]")','实际四家发牌动效');
  assert.equal(await cdp.eval('document.querySelectorAll(".fx-flight.fx-back").length'),4);
  await cdp.shot('phase3-deal');
  assert.deepEqual((await cdp.eval('window.intro')).slice(0,3),['OPEN','SHUFFLE','DEAL']);
  await cdp.eval(app+'.goHome()');assert.equal(await cdp.eval('document.querySelector("#feedback-layer").childElementCount'),0);
  await cdp.click('[data-action=continue]');
  assert.equal(await cdp.eval('!!document.querySelector("[data-feedback-type=OPEN]")'),false);
  pass('新开局按序播放且真实发牌四家仅牌背，退出取消，恢复不重播开局');

  const mount=async state=>{
    await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel()');
    await allImages();
  };
  const send=async(type,seat,payload={})=>cdp.eval(app+'.session.send(window.__mahjongTest.engine.makeAction('+app+'.state,'+JSON.stringify(type)+','+seat+','+JSON.stringify(payload)+'));'+app+'.session.cancel()');
  for(const seat of [0,1,2,3]) {
    const draw=fixture({phase:'DRAW',currentSeat:seat});
    await mount(draw);
    await send('DRAW',null);
    assert.equal(await cdp.eval('Number(document.querySelector("[data-effect-kind=DRAW]").dataset.effectSeat)'),seat);
    assert.equal(await cdp.eval('document.querySelectorAll(".fx-flight img").length'),seat===0?1:0);
    if(seat===0)await cdp.shot('phase3-draw');
    const s=fixture({currentSeat:seat});
    await mount(s);
    await send('DISCARD',seat,{tileId:s.players[seat].hand[0]});
    const kind=await cdp.eval('document.querySelector("[data-effect-kind=DISCARD]")?.dataset.effectSeat');
    assert.equal(Number(kind),seat);
    if(seat===1)await cdp.shot('phase3-discard-ai');
  }
  let s=fixture({currentSeat:3,hands:[[2,3],[4,4],[],[4]]});
  s=act(s,'DISCARD',3,{tileId:s.players[3].hand.find(id=>tile(id).type===4)});
  await mount(s);
  await cdp.click('[data-group=CHOW]');
  await cdp.eval('document.querySelector("[data-choice]").focus();window.oldChoice=document.activeElement;'+app+'.render()');
  assert.equal(await cdp.eval('window.oldChoice===document.activeElement'),true);
  await cdp.click('[data-choice="0"]');
  assert.equal(await cdp.eval('!!document.querySelector("[data-effect-kind=CHOW]")'),false);
  const claim=engine.legalActions(s,1).find(x=>x.choice==='PONG');
  await send('RESPOND',1,claim);
  await cdp.until('!!document.querySelector("[data-effect-kind=PONG]")','碰实际生效');
  assert.equal(await cdp.eval('!!document.querySelector("[data-effect-kind=CHOW]")'),false);
  pass('四座摸出牌动画归属正确，AI 摸牌无图案，吃碰竞争只播放获胜动作且选择焦点稳定');

  await metrics(390,844);
  const flying=fixture({bao:7,hands:[[7],[],[],[]]});
  await mount(flying);
  await cdp.click('[data-tile="'+flying.players[0].hand.find(id=>tile(id).type===7)+'"]');
  await cdp.eval('document.querySelector(".discard-button").focus();'+app+'.render()');
  assert.equal(await cdp.eval('document.activeElement.matches(".discard-button")'),true);
  await cdp.click('.discard-button');
  await cdp.eval('window.priorFeedback=document.querySelector("[data-effect-kind=DISCARD]");'+app+'.render()');
  assert.equal(await cdp.eval('window.priorFeedback===document.querySelector("[data-effect-kind=DISCARD]")'),true);
  await cdp.shot('phase3-discard-phone');
  await cdp.until('!!document.querySelector("[data-effect-kind=FLY_BAO]")','飞宝按出牌后顺序播放');
  await cdp.shot('phase3-fly-bao-phone');
  await cdp.eval(app+'.goHome()');await wait(850);
  assert.equal(await cdp.eval('document.querySelector("#feedback-layer").childElementCount'),0);
  pass('飞宝等候普通出牌、重绘保留反馈 DOM 和出牌焦点，快速退出无残留');

  await metrics(1536,900);
}


async function checkExitRound() {
  await metrics(1536,900);
  const {fixture}=require('../tests/helpers');
  const g=require('../web/src/engine/game');
  const active=fixture({currentSeat:1});
  const mount=async state=>cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"normal")');
  const saveKey='yugan.web.game.v2', prefKey='yugan.web.preferences.v2', historyKey='yugan.web.exit-test-history';
  const saved=key=>cdp.eval('localStorage.getItem('+JSON.stringify(key)+')');
  await cdp.eval(app+'.goHome();'+app+'.preferences.speed="relaxed";'+app+'.persistPreferences()');
  await cdp.click('[data-action=lobby-sound]');
  if(!(await cdp.eval(app+'.preferences.music')))await cdp.click('[data-preference=music]');
  await cdp.click('[data-action=close]');
  const track=app+'.audioManager.music';
  await cdp.until(track+'.currentSrc.endsWith("hall.wav")&&'+track+'.currentTime>0','退出检查大厅音乐');
  await mount(active);
  await cdp.click('[data-action=exit-round]');
  assert.equal(await cdp.eval(app+'.state.paused&&'+app+'.session.timer===null'),true);
  const revision=await cdp.eval(app+'.state.revision');
  await wait(500);
  assert.equal(await cdp.eval(app+'.state.revision'),revision);
  assert.equal(await cdp.eval('document.activeElement.dataset.action'),'exit-continue');
  await cdp.shot('exit-round-desktop');
  await cdp.click('[data-action=exit-continue]');
  assert.equal(await cdp.eval('!'+app+'.state.paused&&'+app+'.session.timer!==null'),true);
  assert.equal(await cdp.eval('document.activeElement.dataset.action'),'exit-round');
  await cdp.eval(app+'.session.control("PAUSE")');
  const prePaused=await cdp.eval(app+'.state.revision');
  await cdp.click('[data-action=exit-round]');
  await cdp.click('[data-action=exit-continue]');
  assert.equal(await cdp.eval(app+'.state.paused&&'+app+'.session.timer===null'),true);
  assert.equal(await cdp.eval(app+'.state.revision'),prePaused);
  pass('退出确认会暂停 AI，取消后恢复运行或原有暂停状态并归还焦点');

  await cdp.until(track+'.currentSrc.endsWith("table.wav")&&'+track+'.currentTime>0','退出检查牌桌音乐');
  await cdp.eval('window.exitOldSession='+app+'.session;window.exitMusic='+track);
  const roundBefore=await cdp.eval(app+'.state.sessionId');
  await cdp.click('[data-action=exit-round]');
  await cdp.eval('window.restoreSetItem=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error("test blocked storage")}');
  await cdp.click('[data-action=exit-save]');
  assert.equal(await cdp.eval(app+'.page==="table"&&'+app+'.state.paused&&document.querySelector(".exit-notice").textContent.includes("未能保存")'),true);
  await cdp.eval('Storage.prototype.setItem=window.restoreSetItem');
  await cdp.click('[data-action=exit-save]');
  assert.equal(await cdp.eval(app+'.page==="home"&&'+app+'.session===null&&window.exitOldSession.disposed&&window.exitOldSession.timer===null'),true);
  assert.equal(await cdp.eval('document.querySelector("#feedback-layer").childElementCount'),0);
  assert.equal(await cdp.eval(app+'.audioManager.effect.paused&&'+app+'.audioManager.pool.every(media=>media.paused)&&!'+app+'.audioManager.voice.current'),true);
  const stored=await saved(saveKey);
  assert.equal(g.restore(stored).paused,true);
  await cdp.until(track+'.currentSrc.endsWith("hall.wav")&&'+track+'.currentTime>0','保存退出切回大厅音乐');
  assert.equal(await cdp.eval('window.exitMusic==='+track),true);
  await cdp.click('[data-action=continue]');
  assert.equal(await cdp.eval(app+'.state.sessionId'),roundBefore);
  assert.equal(await cdp.eval(app+'.state.paused'),false);
  pass('保存退出销毁会话、清理反馈、切回大厅音乐，并可恢复同一牌局');

  await cdp.eval('localStorage.setItem('+JSON.stringify(historyKey)+',"保留")');
  const preferences=await saved(prefKey);
  await cdp.click('[data-action=exit-round]');
  const checkpoint=await saved(saveKey);
  await cdp.click('[data-action=exit-abandon]');
  assert.equal(await saved(saveKey),checkpoint);
  await cdp.click('[data-action=exit-abandon-back]');
  assert.equal(await cdp.eval(app+'.state.paused&&'+app+'.session.timer===null'),true);
  await cdp.click('[data-action=exit-abandon]');
  await cdp.shot('exit-round-discard');
  await cdp.click('[data-action=exit-abandon-confirm]');
  assert.equal(await saved(saveKey),null);
  assert.equal(await saved(prefKey),preferences);
  assert.equal(await saved(historyKey),'保留');
  assert.equal(await cdp.eval(app+'.page==="home"&&'+app+'.session===null&&!'+app+'.saved'),true);
  assert.equal(await cdp.eval('!!document.querySelector("[data-action=continue]")'),false);

  const completed=require('./simulate').play('exit-confirm-preservation',1,{difficulty:'challenge'}).state;
  const next=g.dispatch(completed,g.makeAction(completed,'NEXT_ROUND',0));
  assert.equal(next.ok,true);
  await mount(next.state);
  await cdp.click('[data-action=exit-round]');
  await cdp.click('[data-action=exit-abandon]');
  await cdp.click('[data-action=exit-abandon-confirm]');
  assert.deepEqual(g.restore(await saved(saveKey)),completed);
  await cdp.click('[data-action=continue]');
  await cdp.click('[data-action=exit-round]');
  assert.equal(await cdp.eval('!!document.querySelector("[data-action=exit-abandon]")'),false);
  await cdp.click('[data-action=exit-save]');
  await cdp.eval('localStorage.removeItem('+JSON.stringify(historyKey)+')');
  pass('放弃须二次确认，仅移除未完成存档，保留偏好、其他记录及上一局已结算状态');

  const dense=fixture({melds:[0,1,2,3].flatMap(seat=>Array.from({length:4},(_,i)=>({seat,kind:'EXPOSED_KONG',types:Array(4).fill(seat*4+i)})))});
  for(const [w,h] of PHASE_TWO_VIEWS) {
    await metrics(w,h);
    await mount(dense);
    for(const sel of ['.p2','.table-info','[data-rack-seat="2"]','.hand','.turn-tools'])
      assert.equal(await separate('.table-exit',sel),true,w+'x'+h+' exit '+sel);
    for(const sel of ['.p2','.r2'])if(await cdp.eval('!!document.querySelector('+JSON.stringify(sel)+')'))
      assert.equal(await separate('[data-rack-seat="2"]',sel),true,w+'x'+h+' north '+sel);
    if(w===390||h===390)await cdp.shot('exit-entry-'+w+'x'+h);
    await cdp.click('[data-action=exit-round]');
    assert.equal(await cdp.eval('!!document.querySelector("[data-action=exit-abandon]")'),true);
    assert.equal(await cdp.eval('document.querySelector("dialog").open && document.querySelector("dialog").getBoundingClientRect().height<=innerHeight && document.documentElement.scrollWidth<=innerWidth && document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth'),true);
    if(w===390||h===390)await cdp.shot('exit-round-'+w+'x'+h);
    await cdp.click('[data-action=exit-continue]');
  }
  await metrics(1536,900);
  pass('七种视口退出按钮可点击，密集副露、北家身份与手牌不遮挡');
}

async function checkStageFour(port) {
  const {teachingExample,huExample}=require('../web/src/teaching');
  const {evaluateAdvice,visibleAdviceView}=require('../web/src/advice');
  const {table,send,createScenario}=require('../web/src/scenarios');
  const g=require('../web/src/engine/game');
  const {fixture,act,claimFixture,discardHistory}=require('../tests/helpers');
  const {SFX}=require('../web/src/audio');
  const sizes=[[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];
  const root='http://127.0.0.1:'+port+'/?test=1';
  const navigate=async(route,selector)=>{
    await cdp.call('Page.navigate',{url:root+route});
    await cdp.until('!!document.querySelector('+JSON.stringify(selector)+')',selector);
    await allImages();
  };
  const onchange=(selector,value,property='onchange')=>cdp.eval('(()=>{const node=document.querySelector('+JSON.stringify(selector)+');node.value='+JSON.stringify(value)+';node.dispatchEvent(new Event('+(property==='oninput'?'"input"':'"change"')+',{bubbles:true}));})()');
  const mount=async state=>{
    await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test");'+app+'.session.cancel();window.scrollTo(0,0)');
    await allImages();
  };
  const shotAt=async(selector,name)=>{
    await cdp.eval('document.querySelector('+JSON.stringify(selector)+').scrollIntoView({block:"start",behavior:"instant"})');
    await cdp.shot('phase4-'+name);
  };
  await metrics(1440,900);await navigate('','#lobby-title');await cdp.shot('phase4-home');
  await cdp.click('[data-action=lobby-settings]');await cdp.until('!!document.querySelector("[data-preference=hintMode]")','大厅设置');
  assert.equal(await cdp.eval('document.querySelector("[data-preference=hintMode]").value'),'simple');
  await cdp.click('[data-action=close]');
  const save=await cdp.eval('localStorage.getItem("yugan.web.game.v2")');
  await cdp.click('[data-action=lobby-rules]');await cdp.shot('phase4-rules');
  assert.equal(await cdp.eval('document.querySelectorAll("[data-lesson-face] img").length'),34);
  await cdp.click('[data-lesson-anchor=lesson-tiles]');await allImages();await cdp.shot('phase4-gallery');
  await onchange('#sequence-choice','1');assert.ok((await cdp.eval('document.querySelector("#sequence-demo").textContent')).includes('不能'));
  await onchange('#sequence-choice','2');assert.ok((await cdp.eval('document.querySelector("#sequence-demo").textContent')).includes('可以'));
  await onchange('#hu-choice','1');assert.ok((await cdp.eval('document.querySelector("#hu-demo").textContent')).includes('无法胡牌'));
  await cdp.click('[data-response-next]');assert.ok((await cdp.eval('document.querySelector("#response-demo").textContent')).includes('0 组'));
  await cdp.click('[data-response-next]');assert.ok((await cdp.eval('document.querySelector("#response-demo").textContent')).includes('1 组'));
  await shotAt('#lesson-actions','actions');await shotAt('#lesson-bao','bao');await cdp.click('[data-hu-bao]');
  assert.ok((await cdp.eval('document.querySelector("#hu-demo").textContent')).includes('白替代三条'));
  await cdp.click('[data-action=lobby-algorithm]');await cdp.shot('phase4-algorithm');
  for(const section of ['flow','shanten','waits','formula','rank'])await shotAt('#algorithm-'+section,section);
  for(let i=0;i<3;i++) {
    await onchange('#experiment-choice',String(i));
    assert.deepEqual(await cdp.eval('[...document.querySelectorAll("#experiment-result [data-rank-type]")].map(r=>[+r.dataset.rankType,+r.dataset.rankScore])'),teachingExample(i).rows.map(x=>[x.type,x.value]));
  }
  await onchange('#formula-s','2','oninput');await onchange('#formula-e','10','oninput');
  assert.equal(await cdp.eval('document.querySelector("#formula-result").textContent'),'-193.00');
  assert.match(await cdp.eval('document.querySelector("#wait-demo").textContent'),/2 种.*7 张/);
  assert.equal(await cdp.eval('localStorage.getItem("yugan.web.game.v2")'),save);
  assert.equal(await cdp.eval(app+'.session===null&&'+app+'.state===null'),true);
  await cdp.call('Page.reload');await cdp.until('!!document.querySelector("#algorithm-title")','刷新算法路由');
  pass('玩法 34 张 SVG、合法交互、独立教学状态、算法实验直接评分、公式与进张口径');

  let state=createScenario('review');await mount(state);
  await shotAt('#review','review');
  const shared=state.settlement.winningId;
  assert.equal(await cdp.eval('document.querySelectorAll("[data-shared-ref]").length'),3);
  assert.equal(await cdp.eval('document.querySelectorAll("[data-reveal-id='+shared+']").length'),0);
  await onchange('[data-review-filter=reveal]','2');
  assert.equal(await cdp.eval('document.querySelectorAll("[data-revealed-seat]:not([hidden])").length'),1);
  const group='[data-proof-seat="2"][data-proof-ids~="'+shared+'"]';
  await cdp.click(group);assert.ok(await cdp.eval('!!document.querySelector('+JSON.stringify('[data-revealed-seat="2"] .proof-linked[data-shared-ref]')+')'));
  await shotAt('[data-revealed-seat="2"]','proof');
  await cdp.click('[data-action=review-ledger]');
  await onchange('[data-review-filter=ledger]','2');
  assert.equal(await cdp.eval('[...document.querySelectorAll("[data-ledger-from]:not([hidden])")].every(x=>x.dataset.ledgerFrom==="2"||x.dataset.ledgerTo==="2")'),true);
  await cdp.click('[data-ledger-from]:not([hidden]) .transfer-detail summary');
  assert.ok(await cdp.eval('document.querySelector(".transfer-detail[open] small").textContent.includes("×")'));
  await shotAt('#review-ledger','ledger');
  const fixtureHu=huExample(2);state=send(table([fixtureHu.types,[],[],[]],0,33),'HU',0);
  await mount(state);
  await cdp.click('button.wild-pair');assert.ok(await cdp.eval('document.querySelector(".proof-linked[data-reveal-id]")!==null'));
  await shotAt('#review-proofs','wild');
  const exhausted=fixture({phase:'DRAW'}); exhausted.wall.splice(0).forEach((id,i)=>exhausted.discards.push({id,seat:i%4,eventId:'phase-four-'+i,active:true,claimedBy:null,winBy:[]}));
  const draw=act(exhausted,'DRAW',null);
  await mount(draw);assert.equal(await cdp.eval('document.querySelector("#review-title").textContent'),'本局流局');
  pass('结算总览、三响共享胡入牌引用、高亮、真实宝牌替代、账本筛选和流局');

  const live=table([teachingExample(1).types,[],[],[]],0,33);
  const expected=evaluateAdvice(visibleAdviceView(live)).rows[0];
  await mount(live);
  await cdp.until('!!document.querySelector(".recommended-tile")','Worker 真实弃牌推荐');
  assert.equal(await cdp.eval('document.querySelector(".recommended-tile").dataset.tile'),expected.tileId);
  assert.equal(await cdp.eval(app+'.selected'),null);
  await cdp.shot('phase4-hint-highlight');await cdp.click('[data-action=hint-open]');await cdp.shot('phase4-hint-simple');
  await cdp.click('[data-action=hint-select]');
  assert.equal(await cdp.eval(app+'.selected'),expected.tileId);
  assert.equal(await cdp.eval(app+'.state.revision'),live.revision);
  assert.equal(await cdp.eval('document.querySelector(".recommended-tile").getAttribute("aria-pressed")'),'true');
  await cdp.click('[data-action=hint-open]');await onchange('[data-preference=hintMode]','detail');
  const detail='document.querySelector(".hint-panel tr[data-rank-type]")';
  assert.equal(await cdp.eval('Number('+detail+'.dataset.rankScore)'),expected.value);
  await cdp.shot('phase4-hint-detail');
  await onchange('[data-preference=hintMode]','off');
  assert.equal(await cdp.eval('!document.querySelector(".recommended-tile")&&'+app+'.advice.worker==null'),true);
  await onchange('[data-preference=hintMode]','detail');await cdp.click('[data-action=close]');
  const other=g.legalActions(live,0).find(x=>x.type==='DISCARD'&&x.tileId!==expected.tileId);
  await cdp.click('[data-tile="'+other.tileId+'"]');await cdp.click('[data-action=discard]');
  assert.ok(await cdp.eval(app+'.state.discards.some(x=>x.id==='+JSON.stringify(other.tileId)+')'));
  assert.equal(await cdp.eval('document.querySelector(".recommended-tile")===null'),true);
  for(const claim of ['CHOW','PONG']) {
    const claimed=claimFixture(0,claim);
    await mount(claimed);
    await cdp.until('!!document.querySelector(".recommended-tile")','裁决后更新 '+claim);
    assert.equal(await cdp.eval('document.querySelector(".recommended-tile").dataset.tile'),evaluateAdvice(visibleAdviceView(claimed)).rows[0].tileId);
  }
  await mount(createScenario('chow'));await cdp.click('[data-action=hint-open]');
  await cdp.until('document.querySelector(".hint-panel").textContent.includes("当前合法操作")','合法响应提示');
  assert.equal(await cdp.eval('document.querySelector(".recommended-tile")===null'),true);
  await cdp.click('[data-action=close]');
  await navigate('','#lobby-title');
  assert.equal(await cdp.eval(app+'.preferences.hintMode'),'detail');
  pass('真实 Worker 推荐与引擎排名一致、选择和推荐分离、允许忽略、模式持久化以及动作后更新');

  for(const [width,height] of sizes) {
    const tag=width+'x'+height;
    await metrics(width,height);
    for(const [route,selector,label] of [['','#lobby-title','home'],['#/rules','#rules-title','rules'],['#/algorithm','#algorithm-title','algorithm']]) {
      await navigate(route,selector);
      assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true,label+' '+tag);
      if(width===390)await cdp.shot('phase4-phone-'+label);
    }
    await mount(createScenario('review'));
    assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true,'结算 '+tag);
    if(width===390)await shotAt('#review','phone-review');
    await mount(live);
    await cdp.until('!!document.querySelector(".recommended-tile")','七种视口推荐 '+tag);
    assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true,'牌桌 '+tag);
    for(const selector of ['.hand','.p0','.center-bao','.turn-tools','.table-shortcuts','.table-exit'])assert.equal(await separate('.hint-button',selector),true,tag+' '+selector);
    await cdp.click('[data-action=hint-open]');
    await cdp.until('!!document.querySelector(".hint-panel .rank-table")','七种视口候选 '+tag);
    assert.equal(await cdp.eval('document.querySelector(".rank-scroll").clientWidth>240&&document.documentElement.scrollWidth<=innerWidth'),true,tag);
    if(width===390)assert.equal(await cdp.eval('document.querySelector(".rank-scroll").scrollWidth<=document.querySelector(".rank-scroll").clientWidth'),true,'手机完整显示评分列');
    await cdp.shot('phase4-hint-'+tag);
    await cdp.click('[data-action=close]');
    const dense=discardHistory(75);
    await mount(dense);
    assert.ok(await cdp.eval('!!document.querySelector(".hint-button")'));
    for(const selector of ['.r0','.r1','.r2','.r3'])assert.equal(await separate('.hint-button',selector),true,tag+' '+selector);
  }
  pass('七种视口玩法、算法、结算和提示，提示按钮不遮挡主要操作及牌桌信息');

  await metrics(1440,900);await mount(live);
  await cdp.until('!!document.querySelector(".recommended-tile")','等待提示完成后验证媒体');
  await cdp.click('[data-action=hint-open]');await cdp.click('[data-action=close]');
  const clip=JSON.stringify(SFX.CHOW);
  const media=await cdp.eval('(async()=>{const audio='+app+'.audioManager,voice=audio.voice;voice.clips={"吃":'+clip+'};'+app+'.preferences.voice=true;'+app+'.preferences.voiceVolume=.34;await audio.unlock('+app+'.preferences,"table",false);const accepted=audio.announce("吃，吃");const clip=voice.media;await new Promise((resolve,reject)=>{if(clip.readyState>=2)return resolve();clip.addEventListener("loadeddata",resolve,{once:true});setTimeout(()=>reject(Error("loadeddata timeout")),3500)});return {accepted,volume:clip.volume,playing:!clip.paused,duration:clip.duration,queued:voice.queue.length};})()');
  assert.equal(media.accepted,true);assert.equal(media.volume,.34);assert.equal(media.playing,true);assert.ok(media.duration>0);
  await cdp.click('[data-action=exit-round]');
  assert.equal(await cdp.eval(app+'.audioManager.voice.current===null&&'+app+'.audioManager.voice.queue.length===0&&'+app+'.audioManager.voice.media.paused'),true);
  pass('本地媒体传输夹具实际解码与播放、音量及退出清空队列；夹具为动作音效');
  await navigate('','#lobby-title');
  await cdp.eval('localStorage.setItem("yugan.web.game.v2",'+JSON.stringify(g.serialize(g.createGame({seed:'lesson-close'})))+');');
  await cdp.call('Page.reload');
  await cdp.until(app+'.saved?.sessionId&&!!document.querySelector("#lobby-title")','关闭介绍测试的已有存档');
  await cdp.click('[data-action=lobby-sound]');
  if(!await cdp.eval('document.querySelector("[data-preference=music]").checked'))await cdp.click('[data-preference=music]');
  await onchange('[data-preference=musicTrack]','auto');
  await cdp.click('[data-action=close]');
  const snapshot=await cdp.eval('JSON.stringify([localStorage.getItem("yugan.web.game.v2"),localStorage.getItem("yugan.web.preferences.v2")])');
  const music=app+'.audioManager.music';
  await cdp.until('!'+music+'.paused&&'+music+'.currentSrc.endsWith("/hall.wav")','关闭介绍前实际播放大厅音乐');
  await cdp.eval('window.lessonMusic='+music);
  for(const [route,trigger,section] of [['rules','lobby-rules','lesson-score'],['algorithm','lobby-algorithm','algorithm-difficulty']]) {
    await cdp.click('[data-action='+trigger+']');
    assert.equal(await cdp.eval('location.hash'),'#/'+route);
    assert.equal(await cdp.eval('document.querySelector(".lesson-hero button")===null'),true);
    for(const [width,height] of sizes) {
      await metrics(width,height);
      assert.equal(await separate('.lesson-close','.lobby-nav nav'),true,route+' '+width+'x'+height);
      assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true);
    }
    await metrics(route==='rules'?390:1440,route==='rules'?844:900);
    const location='(()=>{const b=document.querySelector(".lesson-close"),r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height,b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))]})()';
    const before=await cdp.eval(location);
    assert.deepEqual(before.slice(2),[44,44,true]);
    await shotAt('#'+section,'close-'+route);
    assert.ok(await cdp.eval('scrollY>300'));
    assert.deepEqual(await cdp.eval(location),before);
    if(route==='rules')await cdp.click('.lesson-close');
    else {
      await cdp.eval('document.querySelector(".lesson-close").focus({preventScroll:true})');
      await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:String.fromCharCode(13)});
      await cdp.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    }
    await cdp.until('location.hash===""&&!!document.querySelector("#lobby-title")&&!document.querySelector("#dialog").open','直接关闭介绍页');
    assert.equal(await cdp.eval('document.activeElement.id'),'lobby-title');
    assert.equal(await cdp.eval('JSON.stringify([localStorage.getItem("yugan.web.game.v2"),localStorage.getItem("yugan.web.preferences.v2")])'),snapshot);
    assert.equal(await cdp.eval('window.lessonMusic==='+music+'&&!'+music+'.paused&&'+music+'.currentSrc.endsWith("/hall.wav")'),true);
  }
  pass('玩法和算法页固定关闭按钮在七种视口避让导航，滚动后可直接关闭，保留存档、偏好及同一音乐实例');
}


async function checkDepth(port) {
  const g=require('../web/src/engine/game'),{fixture,act,discardHistory}=require('../tests/helpers');
  const {tile}=require('../web/src/engine/tiles');
  const {createScenario}=require('../web/src/scenarios');
  const base='http://127.0.0.1:'+port+'/?test=1';
  await cdp.call('Page.navigate',{url:base});
  await cdp.until('!!window.__mahjongTest','专项测试页面');
  await metrics(1920,1080);
  await cdp.eval(app+'.goHome()');
  await allImages();await cdp.shot('depth-restored-home');
  await cdp.eval(app+'.openAlgorithm()');
  await allImages();await cdp.shot('depth-restored-algorithm');
  for(const [width,height] of PHASE_TWO_VIEWS) {
    await metrics(width,height);
    for(const open of ['goHome','openSetup','openRules','openAlgorithm']) {
      await cdp.eval(app+'.'+open+'()');
      const geometry=await cdp.eval('(()=>{const l=document.querySelector(".lobby").getBoundingClientRect(),s=document.querySelector(".lesson-shell")?.getBoundingClientRect(),w=document.documentElement.clientWidth;return [l.left,l.right,w,s?.left,s?.right,s?.width]})()');
      assert.equal(geometry[0],0);assert.ok(Math.abs(geometry[1]-geometry[2])<1);
      if(geometry[5]) {
        assert.ok(Math.abs(geometry[3]-(geometry[2]-geometry[4]))<1);
        if(width===1920)assert.ok(geometry[5]/geometry[2]>=.85&&geometry[5]/geometry[2]<=.92);
      }
    }
  }
  await metrics(1440,900);
  const mount=async(state,fresh=false)=>{await cdp.eval(app+'.closeDialog(false);'+app+'.mount('+JSON.stringify(state)+',"test",'+fresh+');window.scrollTo(0,0)');await allImages();};
  const rolls=()=>cdp.eval('[...document.querySelectorAll(".die-cube")].map(n=>Number(n.dataset.die))');
  const begin=async (seed,animate)=>{
    await cdp.eval(app+'.preferences.animations='+animate);
    await mount(g.createGame({seed,sessionId:'depth-'+seed}),true);
  };
  await begin(930,true);
  await cdp.until('!!document.querySelector(".opening-dice.rolling")','定庄骰子进入滚动');
  await cdp.shot('depth-dice-rolling');
  const dealerState=await cdp.eval(app+'.state');
  assert.deepEqual(await rolls(),dealerState.dealerRoll.dice);
  assert.equal(g.replay(g.replayRecord(dealerState)).rng,dealerState.rng);
  await cdp.eval(app+'.render()');
  assert.equal(await cdp.eval('document.querySelector(".opening-dice").getAnimations({subtree:true}).length'),4);
  await cdp.until('!!document.querySelector(".opening-dice:not(.rolling)")&&'+app+'.state.phase==="OPEN_ROLL"','定庄点数停稳');
  assert.equal(await cdp.eval('document.querySelector(".dice-result b").textContent'),dealerState.dealerRoll.dice.join(' + ')+' = '+dealerState.dealerRoll.dice.reduce((a,b)=>a+b));
  await cdp.shot('depth-dice-result');
  await cdp.until(app+'.state.phase==="DEAL"&&!!document.querySelector(".opening-dice.rolling")','开墙第二次掷骰');
  const openState=await cdp.eval(app+'.state');assert.deepEqual(await rolls(),openState.openRoll.dice);
  assert.equal(g.replay(g.replayRecord(openState)).rng,openState.rng);
  await cdp.until('!!document.querySelector("[data-feedback-type=SHUFFLE]")','洗牌入场');await cdp.shot('depth-shuffle');
  await cdp.until('!!document.querySelector("[data-feedback-type=DEAL]")','发牌入场');await cdp.shot('depth-deal');
  assert.equal(await cdp.eval(app+'.state.actionLog.filter(x=>x.type==="ROLL_DEALER").length'),1);
  assert.equal(await cdp.eval(app+'.state.actionLog.filter(x=>x.type==="ROLL_OPEN").length'),1);
  await mount(g.restore(g.serialize(openState)));
  assert.deepEqual(await rolls(),openState.openRoll.dice);
  assert.equal(await cdp.eval('!!document.querySelector(".opening-dice.rolling")'),false);
  assert.equal(await cdp.eval(app+'.state.actionLog.filter(x=>x.type==="ROLL_OPEN").length'),1);
  await begin(931,true);
  await cdp.until('!!document.querySelector(".opening-dice.rolling")','跳过前骰子演出');
  await cdp.click('[data-action=skip-entrance]');
  await cdp.until(app+'.state.dealt','跳过后正常发牌');
  assert.ok(await cdp.eval('document.querySelector("#dice-layer").hidden'));
  await begin(932,false);
  await cdp.until('!!document.querySelector(".opening-dice")','关闭动效仍显示真实点数');
  assert.equal(await cdp.eval('!!document.querySelector(".opening-dice.rolling")'),false);
  await begin(933,true);
  await cdp.until('!!document.querySelector(".opening-dice.rolling")','退出前骰子演出');
  await cdp.click('[data-action=exit-round]');
  assert.ok(await cdp.eval('document.querySelector("#dice-layer").hidden&&'+app+'.cancelDice===null'));
  await cdp.click('[data-action=exit-save]');
  assert.ok(await cdp.eval('document.querySelector("#dice-layer").hidden&&'+app+'.session===null'));
  pass('两次开局骰子使用引擎结果、随机状态与重放一致，恢复、停止动效、跳过和退出可用');

  const hand=fixture({hands:[[0,1,2,3,4,5,6,7,8,9,10,11,12,13],[],[],[]],bao:7});
  let response=fixture({currentSeat:3,hands:[[2,3,4,4,4,11,12,13,19,20,22,27,33],[],[],[4]]});
  response=act(response,'DISCARD',3,{tileId:response.players[3].hand.find(id=>tile(id).type===4)});
  const dense=discardHistory(75);
  for(const [width,height] of PHASE_TWO_VIEWS) {
    await metrics(width,height);await mount(hand);await cdp.eval(app+'.session.cancel()');
    assert.equal(await cdp.eval('document.querySelectorAll("[data-tile]").length'),14);
    const rack=await cdp.eval('(()=>{const cards=[...document.querySelectorAll(".rack-tiles [data-tile]")],last=cards.at(-1);return {gap:innerHeight-Math.max(...cards.map(c=>c.getBoundingClientRect().bottom)),drawnLast:last.classList.contains("drawn"),drawnGap:last.getBoundingClientRect().left-cards.at(-2).getBoundingClientRect().right}})()');
    assert.ok(rack.gap>=4 && rack.gap<=10,JSON.stringify({width,height,...rack}));
    assert.equal(rack.drawnLast,true);
    if(width!==390)assert.ok(rack.drawnGap>=8);
    const hidden=await cdp.eval('[...document.querySelectorAll(".opponent-rack")].map(e=>({backs:e.querySelectorAll(".tile-back").length,visible:e.querySelectorAll(".opponent-hand img,.opponent-hand [data-hand-id]").length}))');
    assert.deepEqual(hidden,hand.players.slice(1).map(p=>({backs:p.hand.length,visible:0})));
    await cdp.until(app+'.advice.result!==null','提示计算后牌桌稳定');
    await cdp.click('[data-tile]');
    assert.notEqual(await cdp.eval('getComputedStyle(document.querySelector(".hand-tile.selected")).translate'),'none');
    assert.ok(await separate('.match-metrics','.hand'));
    await cdp.shot('depth-table-'+width);
    await mount(dense);await cdp.eval(app+'.session.cancel()');
    for(const river of ['.r0','.r1','.r2','.r3'])assert.ok(await separate('.match-metrics',river),width+' '+river);
    if(width===1440||width===844)await cdp.shot('depth-dense-'+width);
    if(width===1920) {
      await mount(response);await cdp.eval(app+'.session.cancel()');
      await cdp.shot('depth-actions');
      await mount(createScenario('review'));await cdp.eval('document.querySelector("#review").scrollIntoView()');
      await cdp.shot('depth-review');
    }
  }
  const bytes=await cdp.eval('(async()=>{const r=await fetch("./assets/effects/dice.wav");const ctx=new AudioContext();try{return (await ctx.decodeAudioData(await r.arrayBuffer())).length}finally{await ctx.close()}})()');
  assert.ok(bytes>0);
  pass('七种视口背景铺满、宽屏正文对称，14 张手牌贴底、三家暗手数量及隐藏信息、选牌抬升及骰子 WAV 解码');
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
  if(process.argv.includes('--depth-only')) {
    await checkDepth(port);assert.deepEqual(errors,[]);return;
  }
  if(process.argv.includes('--stage4-only')) {
    await checkStageFour(port);assert.deepEqual(errors,[]);return;
  }
  if(process.argv.includes('--exit-only')) {
    await checkExitRound();assert.deepEqual(errors,[]);return;
  }
  if(process.argv.includes('--phase3-only')) {
    await checkStageThree(port);assert.deepEqual(errors,[]);return;
  }
  if(process.argv.includes('--phase2-layout-only')) {
    await checkPhaseTwoLayouts();assert.deepEqual(errors,[]);return;
  }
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

  assert.equal(await cdp.eval(app+'.page'),'home');
  assert.equal(await cdp.eval(app+'.session===null&&'+app+'.state===null'),true);
  assert.equal(await cdp.eval('localStorage.getItem("yugan.web.game.v2")'),null);
  assert.equal(await cdp.eval('!!document.querySelector("[data-action=continue]")'),false);
  await cdp.shot('28-home-desktop');
  for(const [width,height] of [[390,844],[844,390]]) {
    await metrics(width,height);
    assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true);
    await cdp.shot('29-home-'+width+'x'+height);
  }
  await metrics(1536,900);
  await cdp.click('[data-action=lobby-rules]');
  assert.equal(await cdp.eval('location.hash==="#/rules"&&document.querySelector(".rules-page").textContent.includes("吃只限上家弃牌")'),true);
  await cdp.click('.lobby-brand');
  await cdp.click('[data-action=setup]');
  assert.equal(await cdp.eval(app+'.session===null&&'+app+'.state===null'),true);
  await cdp.shot('30-setup-desktop');
  await metrics(390,844);
  assert.equal(await cdp.eval('document.documentElement.scrollWidth<=innerWidth'),true);
  await cdp.shot('31-setup-phone');
  await cdp.click('.setup-back');
  await metrics(1536,900);
  assert.equal(await cdp.eval(app+'.page'),'home');
  assert.equal(await cdp.eval('localStorage.getItem("yugan.web.game.v2")'),null);
  pass('默认首页、玩法、手机横竖屏与取消开局设置，均不创建会话');

  await cdp.click('[data-action=lobby-sound]');
  await cdp.click('[data-preference=music]');
  const music=app+'.audioManager.music';
  await cdp.until(music+'.currentTime>0&&'+music+'.currentSrc.endsWith("/hall.wav")','大厅音乐真实播放');
  await cdp.click('[data-action=close]');
  await cdp.click('[data-action=setup]');
  await cdp.eval('document.querySelector("[name=speed]").value="fast";document.querySelector("[name=animations]").checked=false');
  await cdp.click('#setup-form [type=submit]');
  await cdp.until(app+'.state?.dealt','确认后发牌');await allImages();
  assert.equal(await cdp.eval(app+'.session.options.speed'),'fast');
  assert.equal(await cdp.eval(app+'.session.options.animations'),false);
  await cdp.until(music+'.currentTime>0&&'+music+'.currentSrc.endsWith("/table.wav")','牌桌音乐真实播放');
  pass('确认开局后才创建会话，开局设置生效，音乐随页面切换且真实播放');

  await cdp.eval(app+'.preferences.animations=false;'+app+'.persistPreferences()');
  await cdp.until(app+'.state.dealt','默认随机发牌');await allImages();
  assert.equal(await cdp.eval(app+'.mode'),'normal');
  assert.equal(await cdp.eval(app+'.preferences.difficulty'),'casual');
  assert.equal(await cdp.eval('document.querySelectorAll("[data-practice],.masthead,.bao-panel,.compass,.sort-button").length'),0);
  assert.equal(await cdp.eval('document.querySelectorAll(".center-bao .tile").length'),1);
  assert.equal(await cdp.eval('document.querySelector(".settings-button").getBoundingClientRect().left<90'),true);
  assert.equal(await cdp.eval('document.querySelectorAll(".concealed img").length'),0);
  await cdp.shot('01-random-table');pass('确认开局后随机发牌，中央只显示本局宝牌，左上角保留设置入口');

  await cdp.click('[data-action=settings]');await cdp.click('[data-settings-tab=sound]');
  await cdp.eval('(()=>{const select=document.querySelector("[data-preference=musicTrack]");select.value="hall";select.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await cdp.until(music+'.currentTime>0&&'+music+'.currentSrc.endsWith("/hall.wav")','牌桌手选大厅音乐');
  await cdp.shot('32-music-controls');
  await cdp.click('[data-settings-tab=game]');
  await cdp.click('[data-action=pause-hold]');
  assert.equal(await cdp.eval(app+'.state.paused'),true);
  await cdp.click('[data-action=pause]');
  assert.equal(await cdp.eval(app+'.state.paused'),false);
  await cdp.click('[data-action=settings]');await cdp.click('[data-settings-tab=game]');await cdp.click('[data-action=home]');
  const savedSeed=await cdp.eval(app+'.saved.seed'),savedRevision=await cdp.eval(app+'.saved.revision');
  assert.equal(await cdp.eval(app+'.session===null&&'+app+'.state===null&&'+app+'.saved.paused'),true);
  await cdp.click('[data-action=setup]');
  assert.equal(await cdp.eval('document.querySelector("[name=replace]").required'),true);
  await cdp.click('#setup-form [type=submit]');
  assert.equal(await cdp.eval(app+'.page'),'setup');
  assert.equal(await cdp.eval(app+'.saved.revision'),savedRevision);
  await cdp.click('.setup-back');
  await cdp.call('Page.reload');
  await cdp.until('!!window.__mahjongTest&&'+app+'.page==="home"','刷新回到首页');
  assert.equal(await cdp.eval(app+'.saved.seed'),savedSeed);
  assert.equal(await cdp.eval(app+'.saved.revision'),savedRevision);
  assert.equal(await cdp.eval(app+'.preferences.musicTrack'),'hall');
  assert.equal(await cdp.eval(music+'.paused'),true);
  await cdp.click('[data-action=continue]');
  assert.equal(await cdp.eval(app+'.state.seed'),savedSeed);
  assert.equal(await cdp.eval(app+'.state.paused'),false);
  await cdp.until(music+'.currentTime>0&&'+music+'.currentSrc.endsWith("/hall.wav")','刷新后手势恢复手选曲目');
  await cdp.click('[data-action=settings]');await cdp.click('[data-settings-tab=sound]');
  await cdp.click('[data-preference=music]');
  assert.equal(await cdp.eval(music+'.paused'),true);
  await cdp.click('[data-action=close]');
  pass('暂停、继续、保存返首页与刷新恢复使用同一局，未确认覆盖不会丢档，音乐偏好持久化');

  const sessionBefore=await cdp.eval(app+'.state.sessionId');
  await cdp.eval('history.back()');
  await cdp.until(app+'.page==="home"&&'+app+'.session===null','浏览器后退到首页并停止会话');
  await cdp.eval('history.forward()');
  await cdp.until(app+'.page==="table"&&location.hash==="#/table"','浏览器前进恢复牌桌');
  assert.equal(await cdp.eval(app+'.state.sessionId'),sessionBefore);
  await cdp.call('Page.reload');
  await cdp.until('!!window.__mahjongTest&&'+app+'.page==="table"','直达牌桌从存档恢复');
  assert.equal(await cdp.eval(app+'.state.sessionId'),sessionBefore);
  await cdp.eval('location.hash="#/setup"');
  await cdp.until(app+'.page==="setup"&&'+app+'.session===null','直接打开设置路由，不创建会话');
  await cdp.eval('location.hash="#/table"');
  await cdp.until(app+'.page==="table"','直达牌桌路由恢复');
  assert.equal(await cdp.eval(app+'.state.sessionId'),sessionBefore);
  pass('浏览器前进后退、直达散列路由和刷新恢复同一牌桌');

  const firstSeed=await cdp.eval(app+'.state.seed');
  await cdp.click('[data-action=settings]');assert.equal(await cdp.eval(app+'.state.paused'),true);
  await cdp.click('[data-settings-tab=rules]');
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

  await cdp.eval(app+'.mount('+app+'.state,"normal");'+app+'.goHome()');await cdp.call('Page.reload');
  await cdp.until('document.readyState==="complete"&&!!window.__mahjongTest?.app.saved?.settlement','首页读取已结算牌局');
  await cdp.click('[data-action=continue]');
  assert.ok(await cdp.eval(app+'.state.settlement'));
  assert.equal(await cdp.eval('JSON.stringify('+app+'.state.ledger)'),ledger);
  assert.equal(await cdp.eval(app+'.preferences.sound'),false);
  await cdp.click('.next-button');await cdp.until(app+'.state.round===2','手动下一局');
  assert.equal(await cdp.eval('JSON.stringify('+app+'.state.ledger)'),ledger);pass('刷新后从首页继续恢复牌局及音效偏好，下一局不重复计分');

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
  await metrics(768,1024);
  const tablet=require('../tests/helpers').fixture({melds:[0,1,2,3].flatMap(seat=>Array.from({length:4},(_,i)=>({seat,kind:'EXPOSED_KONG',types:Array(4).fill(seat*4+i)})))});
  await cdp.eval(app+'.mount('+JSON.stringify(tablet)+',"test");'+app+'.session.cancel()');await allImages();
  assert.equal(await separate('.p1','[data-rack-seat="1"]'),true);
  assert.equal(await separate('.p3','[data-rack-seat="3"]'),true);
  assert.equal(await separate('.table-info','[data-rack-seat="2"]'),true);
  await cdp.shot('33-tablet-dense');
  await metrics(844,390);
  const dense=require('../tests/helpers').discardHistory();
  await cdp.eval(app+'.mount('+JSON.stringify(dense)+',"test");'+app+'.session.cancel()');await allImages();
  assert.ok(await cdp.eval('document.querySelector(".r0").scrollTop')>0);
  await cdp.eval('document.querySelector(".r0").scrollTop=0;'+app+'.render()');
  assert.equal(await cdp.eval('document.querySelector(".r0").scrollTop'),0);
  await metrics(1536,900);
  pass('平板密集副露避开身份卡与局数，查看旧弃牌时普通重绘保持位置');

  await checkClassicStyle();
  await metrics(1920,1080);await cdp.eval(app+'.goHome()');await allImages();
  const size=selector=>cdp.eval('parseFloat(getComputedStyle(document.querySelector('+JSON.stringify(selector)+')).fontSize)');
  assert.ok(await size('#lobby-title')>=48&&await size('#lobby-title')<=64);
  assert.ok(await size('.lobby-tagline')>=20&&await size('.lobby-tagline')<=24);
  assert.ok(await size('.lobby-description')>=16);
  await cdp.click('[data-action=setup]');
  await metrics(844,390);
  assert.equal(await cdp.eval('(()=>{const b=document.querySelector("#setup-form [type=submit]").getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight})()'),true);
  await cdp.shot('34-readable-landscape-setup');
  await cdp.eval('window.__mahjongTest.loadScenario("review")');await metrics(390,844);
  assert.equal(await cdp.eval('Array.from(document.querySelectorAll(".reveal-hand")).every(r=>r.scrollWidth<=r.clientWidth)'),true);
  await cdp.click('[data-action=review-ledger]');
  assert.equal(await cdp.eval('document.activeElement.matches("#review-ledger summary")'),true);
  assert.ok(await size('.ledger li')>=15);
  await cdp.shot('35-readable-phone-ledger');
  pass('响应式字体、横屏确认首屏、手机亮牌换行及结算目录');
  await checkPhaseTwoLayouts();
  await checkPhaseTwoRoutes(port);
  await checkStageThree(port);
  await checkExitRound();
  await checkStageFour(port);
  await checkDepth(port);
  assert.deepEqual(errors,[]);pass('无浏览器脚本异常');
  console.log(JSON.stringify({checks:passed,screenshots:TEMP},null,2));
}

function gView(state){return require('../web/src/engine/game').getPlayerView(state,0);}
main().catch(error=>{console.error(error.stack);process.exitCode=1;}).finally(async()=>{try{if(cdp){await cdp.call('Browser.close');cdp.ws.close();}}catch{}if(browser&&browser.exitCode===null)browser.kill();if(server&&server.exitCode===null)server.kill();console.log('浏览器截图目录：'+TEMP);});
