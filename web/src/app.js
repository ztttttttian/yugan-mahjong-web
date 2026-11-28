'use strict';
const g=require('./engine/game');
const {LocalSession}=require('./engine/session');
const {name}=require('./engine/tiles');
const {buildView}=require('./view-model');
const {tileHTML,escape:esc,faceOfType}=require('./tiles');
const {settingsHTML,TABS}=require('./settings');
const {renderReview}=require('./review');
const {meldsHTML}=require('./melds');
const {visualEvents}=require('./effects');
const SAVE='yugan.web.game.v2',PREFS='yugan.web.preferences.v2';
const icons={settings:'<path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>'};
const icon=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';
const signed=value=>(value>0?'+':'')+value;
const cardList=(cards,bao,size)=>cards.map(c=>tileHTML(c,{bao:c.type===bao,size})).join('');

class TableApp {
  constructor() {
    this.root=document.querySelector('#app');this.dialog=document.querySelector('#dialog');
    this.dialogContent=document.querySelector('#dialog-content');this.toastNode=document.querySelector('#toast');
    this.preferences={speed:'normal',difficulty:'casual',sound:false,volume:.45,animations:!matchMedia('(prefers-reduced-motion: reduce)').matches,sorted:true};
    this.selected=null;this.choiceGroup=null;this.mode='normal';this.state=null;this.session=null;
    this.modal=null;this.settingsTab='rules';this.confirmNew=false;this.resumeAfterModal=false;
    this.saved=null;this.storageFailed=false;this.lastClick=null;
    this.visualEffects=[];this.effectTimer=null;
    try {
      const p=JSON.parse(localStorage.getItem(PREFS)||'{}');
      if(p&&typeof p==='object') {
        for(const key of ['sound','animations','sorted'])if(typeof p[key]==='boolean')this.preferences[key]=p[key];
        if(['fast','normal','relaxed'].includes(p.speed))this.preferences.speed=p.speed;
        if(['casual','challenge'].includes(p.difficulty))this.preferences.difficulty=p.difficulty;
        if(typeof p.volume==='number'&&Number.isFinite(p.volume))this.preferences.volume=Math.max(0,Math.min(1,p.volume));
      }
    } catch {}
    try {const data=localStorage.getItem(SAVE);if(data)this.saved=g.restore(data);} catch {this.storageNotice='原存档无法读取，已重新随机开桌。';}
    this.audio=new Audio('./assets/tap.wav');this.audio.volume=this.preferences.volume;
    this.root.addEventListener('click',e=>this.onClick(e));
    this.root.addEventListener('keydown',e=>this.onKey(e));
    this.dialogContent.addEventListener('click',e=>this.onClick(e));
    this.dialogContent.addEventListener('keydown',e=>this.onDialogKey(e));
    this.dialogContent.addEventListener('change',e=>this.onPreference(e));
    this.dialogContent.addEventListener('pointerover',e=>this.highlightChoice(e));
    this.dialogContent.addEventListener('focusin',e=>this.highlightChoice(e));
    this.dialogContent.addEventListener('pointerout',e=>{if(!e.relatedTarget||!this.dialogContent.contains(e.relatedTarget))this.highlightOwned([]);});
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.closeDialog();});
    this.dialog.addEventListener('click',e=>{if(e.target!==this.dialog)return;const b=this.dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)this.closeDialog();});
    document.querySelector('#replay-file').addEventListener('change',e=>this.importReplay(e));
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.pauseForBackground();});
    window.addEventListener('pagehide',()=>this.pauseForBackground());
    this.mount(this.saved||g.createGame());
    if(this.storageNotice)this.toast(this.storageNotice);
  }
  toast(message) {
    clearTimeout(this.toastTimer);this.toastNode.textContent=message;this.toastNode.classList.add('show');
    this.toastTimer=setTimeout(()=>this.toastNode.classList.remove('show'),3600);
  }
  showEffects(events) {
    if(!events.length)return;
    clearTimeout(this.effectTimer);this.visualEffects=events;
    const roundId=this.state.roundId;
    this.effectTimer=setTimeout(()=>{if(this.state.roundId!==roundId)return;this.visualEffects=[];this.render();},1450);
  }
  sound() {
    if(!this.preferences.sound)return;
    this.audio.volume=this.preferences.volume;this.audio.currentTime=0;this.audio.play().catch(()=>{});
  }
  save() {
    if(!this.state||this.mode!=='normal')return;
    this.saved=this.state;
    try {localStorage.setItem(SAVE,g.serialize(this.state));}
    catch {if(!this.storageFailed){this.storageFailed=true;this.toast('浏览器未能保存对局，请保持此页面打开。');}}
  }
  mount(state,mode='normal') {
    clearTimeout(this.effectTimer);this.visualEffects=[];
    this.session?.dispose();this.mode=mode;this.state=state;this.selected=null;this.choiceGroup=null;this.lastClick=null;
    this.session=new LocalSession(state,{...this.preferences,...(mode==='replay'?{setTimer:()=>null,clearTimer:()=>{}}:{}),
      onChange:next=>{
        const previous=this.state,wasEnded=!!previous?.settlement;
        const discarded=previous&&previous.roundId===next.roundId&&next.discards.length>previous.discards.length;
        this.state=next;
        this.showEffects(visualEvents(previous,next));
        if(!next.players[0].hand.includes(this.selected))this.selected=null;
        this.save();this.render();
        if(discarded)this.sound();
        if(next.settlement&&!wasEnded)this.toast('四家已亮牌，核对手牌和结算后再开始下一局。');
      },onError:message=>this.toast(message)});
  }
  begin() {this.closeDialog(false);this.mount(g.createGame());window.scrollTo({top:0,behavior:'instant'});}
  back() {this.closeDialog(false);this.mount(this.saved||g.createGame());}
  pauseForBackground() {
    this.resumeAfterModal=false;
    if(this.session&&this.mode!=='replay'&&!this.state.paused&&!this.state.settlement)this.session.control('PAUSE');
  }
  send(action) {if(this.mode!=='replay')this.session.send(action);}
  onClick(event) {
    const button=event.target.closest('button');if(!button||button.disabled)return;
    if(button.dataset.tile) {
      if(!this.view.canDiscard||this.mode==='replay')return;
      const id=button.dataset.tile;
      if(this.selected===id&&this.lastClick?.id===id&&performance.now()-this.lastClick.time<380){this.discard();this.lastClick=null;return;}
      this.selected=id;this.lastClick={id,time:performance.now()};this.render();
      this.root.querySelector('[data-tile="'+id+'"]')?.focus({preventScroll:true});return;
    }
    if(button.dataset.settingsTab){this.switchTab(button.dataset.settingsTab);return;}
    if(button.dataset.group){this.openChoices(button.dataset.group);return;}
    if(button.dataset.choice!==undefined) {
      const entry=this.view.groups.get(this.choiceGroup)?.[Number(button.dataset.choice)];
      if(entry){this.closeDialog(false);this.send(entry.action);}return;
    }
    switch(button.dataset.action) {
      case 'settings':this.openDialog('settings');break;
      case 'close':this.closeDialog();break;
      case 'new':this.confirmNew=true;this.renderDialog();break;
      case 'cancel-new':this.confirmNew=false;this.renderDialog();break;
      case 'new-confirm':this.begin();break;
      case 'back':this.back();break;
      case 'pause':this.session.control(this.state.paused?'RESUME':'PAUSE');break;
      case 'discard':this.discard();break;
      case 'sound-preview':this.sound();break;
      case 'next':this.selected=null;this.send(g.makeAction(this.state,'NEXT_ROUND',0));window.scrollTo({top:0,behavior:'instant'});break;
      case 'review':document.querySelector('#review')?.scrollIntoView({behavior:this.preferences.animations?'smooth':'instant',block:'start'});break;
      case 'export':this.exportReplay();break;
      case 'import':document.querySelector('#replay-file').click();break;
    }
  }
  onKey(event) {
    if(!event.target.closest('.hand')||!this.view.canDiscard||this.mode==='replay')return;
    if(event.key==='Enter'&&this.selected){event.preventDefault();this.discard();return;}
    if(event.key==='Escape'){this.selected=null;this.render();return;}
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();const cards=this.view.hand;let index=cards.findIndex(c=>c.id===this.selected);
    index=index<0?0:(index+(event.key==='ArrowRight'?1:-1)+cards.length)%cards.length;
    this.selected=cards[index].id;this.render();this.root.querySelector('[data-tile="'+this.selected+'"]')?.focus({preventScroll:true});
  }
  onDialogKey(event) {
    if(!event.target.closest('[role=tab]')||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();let i=TABS.findIndex(([key])=>key===this.settingsTab);
    i=event.key==='Home'?0:event.key==='End'?TABS.length-1:(i+(event.key==='ArrowRight'?1:-1)+TABS.length)%TABS.length;
    this.switchTab(TABS[i][0]);
  }
  switchTab(tab) {
    if(!TABS.some(([key])=>key===tab))return;
    this.settingsTab=tab;this.confirmNew=false;this.renderDialog();
    this.dialogContent.querySelector('[data-settings-tab="'+tab+'"]')?.focus({preventScroll:true});
  }
  discard() {
    if(!this.view.canDiscard||!this.selected||this.mode==='replay')return;
    const id=this.selected;this.selected=null;this.send(g.makeAction(this.state,'DISCARD',0,{tileId:id}));
  }
  openChoices(group) {
    const entries=this.view.groups.get(group);if(!entries?.length)return;
    if(entries.length===1&&group!=='CHOW'&&group!=='KONG'){this.send(entries[0].action);return;}
    this.choiceGroup=group;this.openDialog('choices');
  }
  openDialog(kind) {
    this.modal=kind;this.resumeAfterModal=false;this.confirmNew=false;
    if(kind==='settings'&&!this.state.paused&&!this.state.settlement&&this.mode!=='replay') {
      this.resumeAfterModal=true;this.session.control('PAUSE');
    }
    this.renderDialog();if(!this.dialog.open)this.dialog.showModal();
  }
  closeDialog(resume=true) {
    const shouldResume=this.resumeAfterModal;this.modal=null;this.choiceGroup=null;this.resumeAfterModal=false;
    if(this.dialog.open)this.dialog.close();this.highlightOwned([]);
    if(resume&&shouldResume&&this.session&&this.state.paused&&!this.state.settlement&&this.mode!=='replay')this.session.control('RESUME');
    if(resume)this.root.querySelector('.settings-button')?.focus({preventScroll:true});
  }
  highlightOwned(ids) {this.root.querySelectorAll('[data-hand-id]').forEach(e=>e.classList.toggle('match',ids.includes(e.dataset.handId)));}
  highlightChoice(event) {
    const choice=event.target.closest('[data-choice]');
    if(choice)this.highlightOwned(this.view.groups.get(this.choiceGroup)?.[Number(choice.dataset.choice)]?.owned.map(c=>c.id)||[]);
  }
  persistPreferences() {
    try{localStorage.setItem(PREFS,JSON.stringify(this.preferences));}catch{}
    this.audio.volume=this.preferences.volume;
    if(!this.preferences.sound){this.audio.pause();this.audio.currentTime=0;}
    this.session?.configure(this.preferences);
  }
  onPreference(event) {
    const input=event.target,key=input.dataset.preference;if(!key)return;
    this.preferences[key]=input.type==='checkbox'?input.checked:key==='volume'?Number(input.value)/100:input.value;
    this.persistPreferences();this.render();this.renderDialog();
    this.dialogContent.querySelector('[data-preference="'+key+'"]')?.focus({preventScroll:true});
  }
  renderDialog() {
    if(!this.modal)return;
    let title='设置',content='';
    if(this.modal==='settings')content=settingsHTML(this);
    else {
      const entries=this.view.groups.get(this.choiceGroup);
      if(!entries?.length){this.closeDialog(false);return;}
      const chow=this.choiceGroup==='CHOW';title=chow?'选择一组顺子':'选择牌组';
      content='<p class="choice-hint">'+(chow?'用手中两张牌，与上家弃牌组成同花色连续三张。':'确认使用的手牌。')+'</p><div class="choice-list">'+entries.map((e,i)=>'<button class="choice" data-choice="'+i+'"><span class="choice-owned"><small>手中'+e.owned.length+'张</small><span class="card-row">'+cardList(e.owned,this.state.baoType,'choice-tile')+'</span></span>'+(e.target?'<b class="choice-plus">＋</b><span class="choice-target"><small>'+(chow?'上家弃牌':'目标弃牌')+'</small>'+tileHTML(e.target,{size:'choice-tile',bao:e.target.type===this.state.baoType})+'</span>':'')+'<span class="choice-result"><small>组成'+(chow?'顺子':'牌组')+'</small><strong>'+esc(e.cards.map(c=>c.label).join(' '))+'</strong></span></button>').join('')+'</div>';
    }
    this.dialog.classList.toggle('settings-dialog',this.modal==='settings');
    this.dialogContent.innerHTML='<header class="dialog-header"><h2 id="dialog-title">'+title+'</h2><button class="icon-button" aria-label="关闭窗口" data-action="close">'+icon('close')+'</button></header>'+content;
  }
  exportReplay() {
    if(this.mode!=='normal')return;
    const blob=new Blob([JSON.stringify(g.replayRecord(this.state),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download='余干麻将-第'+this.state.round+'局-复盘.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);this.toast('复盘文件已导出。');
  }
  async importReplay(event) {
    const file=event.target.files[0];event.target.value='';if(!file)return;
    try {
      if(file.size>5*1024*1024)throw Error('请选择5MB以内的复盘文件');
      const record=JSON.parse(await file.text());if(record.version!==1||!Array.isArray(record.actions)||record.actions.length>20000)throw Error('复盘文件格式不支持');
      const state=g.replay(record);this.closeDialog(false);this.mount(state,'replay');this.toast('复盘已载入，正在查看记录的最终状态。');
    } catch(error){this.toast('无法载入复盘：'+error.message);}
  }
  playerHTML(p) {
    return '<div class="player p'+p.seat+(p.active?' active':'')+'"><div class="avatar a'+p.seat+'" aria-hidden="true">'+esc(p.nickname.slice(0,1))+'</div><div class="player-copy"><span class="player-name">'+esc(p.nickname)+(p.dealer?'<i class="dealer">庄</i>':'')+'</span><span class="player-score">'+p.score+'<small>分</small></span>'+(p.active&&p.seat!==0?'<small class="thinking">思考中<span aria-hidden="true">…</span></small>':'')+(p.delta!==null?'<span class="delta '+(p.delta>0?'positive':'')+'">'+signed(p.delta)+'</span>':'')+'</div></div>';
  }
  render() {
    const focused=document.activeElement?.dataset?.tile;
    const v=buildView(this.state,this.preferences.sorted,this.selected);this.view=v;
    const bao=v.baoType;
    const opponents=v.players.slice(1).map(p=>'<div class="concealed opponent-rack seat'+p.seat+(v.ended?' revealed':'')+'" data-rack-seat="'+p.seat+'" role="group" aria-label="'+esc(p.nickname)+'的手牌与副露">'+meldsHTML(p,v.players,bao)+'<span class="opponent-hand" aria-label="'+(v.ended?'已亮牌':'暗手'+p.handCount+'张')+'">'+(v.ended?cardList(p.hand,bao,'opponent-tile'):Array.from({length:p.handCount},()=>'<i class="tile-back" aria-hidden="true"></i>').join(''))+'</span></div>').join('');
    const ownMelds=meldsHTML(v.players[0],v.players,bao,true);
    const rivers=v.rivers.filter(r=>r.cards.length).map(r=>'<div class="river r'+r.seat+'" data-river-seat="'+r.seat+'" role="group" aria-label="'+esc(v.players[r.seat].nickname)+'的弃牌"><small class="river-title">'+esc(r.seat===0?'我的弃牌':v.players[r.seat].nickname+'的弃牌')+'</small><div class="river-cards">'+r.cards.map(c=>tileHTML(c,{bao:c.type===bao,size:'river-tile',winning:c.won,latest:c.latest,discard:true})).join('')+'</div></div>').join('');
    let buttons='';
    if(v.ended)buttons='<button class="gold" data-action="review">核对手牌与结算</button>';
    else if(v.paused&&this.mode!=='replay')buttons='<button class="gold" data-action="pause">继续对局</button>';
    else if(this.mode!=='replay') {
      buttons=[...v.groups].map(([key,entries])=>'<button class="claim '+(key==='PASS'?'pass':'')+'" data-group="'+key+'"><span>'+({CHOW:'吃',PONG:'碰',KONG:'杠',HU:'胡',REVEAL_FOUR:'亮四宝',PASS:'过'}[key]||entries[0].label)+'</span></button>').join('');
      if(v.canDiscard&&this.selected)buttons+='<button class="gold discard-button" data-action="discard">确认出牌</button>';
    }
    const baoHTML=bao===null?'<span class="dealing-label">正在随机洗牌发牌</span>':'<div class="center-bao-copy"><span>本局宝牌</span><strong>'+esc(bao===33?'白板':name(bao))+'</strong></div>'+tileHTML(faceOfType(bao),{size:'center-bao-tile',bao:true});
    const effects=this.visualEffects.map(e=>'<div class="action-effect effect-'+e.kind.toLowerCase()+' fx'+e.seat+'" data-effect-kind="'+e.kind+'" data-effect-seat="'+e.seat+'" role="status" aria-live="polite"><strong>'+esc(e.label)+'</strong><small>'+esc(v.players[e.seat].nickname)+'</small></div>').join('');
    const tableInfo='<div class="table-info" aria-label="第'+v.round+'局，剩余'+v.wallRemaining+'张"><span class="wall-count"><b>'+v.wallRemaining+'</b><small>余牌</small></span><span class="round-number">第 '+v.round+' 局</span></div>';
    this.root.innerHTML='<main class="game-shell'+(!this.preferences.animations?' no-motion':'')+'"><section class="table'+(v.ended?' ended':'')+'" aria-label="余干麻将牌桌"><div class="table-inlay" aria-hidden="true"></div><button class="settings-button" data-action="settings" aria-label="设置" title="设置">'+icon('settings')+'</button>'+tableInfo+v.players.map(p=>this.playerHTML(p)).join('')+opponents+rivers+'<div class="center-bao" aria-label="本局宝牌'+(bao===null?'正在确定':esc(name(bao)))+'">'+baoHTML+'</div>'+effects+'<div class="turn-tools"><p class="turn-status" role="status" aria-live="polite">'+esc(v.status)+'</p><div class="turn-actions">'+buttons+'</div></div><div class="hand '+(v.canDiscard&&this.mode!=='replay'?'interactive':'')+'" data-rack-seat="0" role="group" aria-label="你的手牌与副露">'+ownMelds+v.hand.map(c=>tileHTML(c,{bao:c.isBao,selected:c.selected,drawn:c.drawn,fresh:c.fresh,size:'hand-tile',hand:true,button:v.canDiscard&&this.mode!=='replay'})).join('')+'</div></section>'+(v.ended?renderReview.call(this,v):'')+'</main>';
    this.root.querySelectorAll('.river').forEach(river=>{river.scrollTop=river.scrollHeight;river.scrollLeft=river.scrollWidth;});
    if(this.modal==='choices')this.renderDialog();
    if(focused)this.root.querySelector('[data-tile="'+focused+'"]')?.focus({preventScroll:true});
  }
}
const app=new TableApp();
// 固定场景仅供本机自动检查，正常页面始终使用随机牌局。
if(['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('test')==='1') {
  const {createScenario}=require('./scenarios');
  window.__mahjongTest={app,engine:g,loadScenario:kind=>{app.closeDialog(false);app.mount(createScenario(kind),'test');},scenario:createScenario};
}
