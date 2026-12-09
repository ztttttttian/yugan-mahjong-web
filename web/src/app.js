'use strict';
const g=require('./engine/game');
const {LocalSession}=require('./engine/session');
const {name}=require('./engine/tiles');
const {buildView}=require('./view-model');
const {tileHTML,escape:esc,faceOfType}=require('./tiles');
const {settingsHTML,TABS}=require('./settings');
const {renderReview,wireReview}=require('./review');
const {meldsHTML}=require('./melds');
const {publicFeedback,openingEvent,FeedbackConsumer}=require('./public-feedback');
const {FeedbackPlayer,captureSources}=require('./feedback-player');
const {AudioManager,TRACK_CHOICES,AUDIO_DEFAULTS}=require('./audio');
const {homeHTML,setupHTML,rulesPageHTML,algorithmPageHTML}=require('./lobby');
const {DICE_TIME,openingRoll,diceHTML,animateDice}=require('./dice');
const {wireLearning}=require('./learning');
const {AdviceWorker,MODES,visibleAdviceView}=require('./advice');
const {hintPanel}=require('./hint-panel');
const SAVE='yugan.web.game.v2',PREFS='yugan.web.preferences.v2';
const ROUTE_HASH={home:'',setup:'#/setup',table:'#/table',rules:'#/rules',algorithm:'#/algorithm',replay:'#/replay'};
function readRoute() {
  const page=location.hash.replace(/^#\/?/,'');
  if(page==='game')return 'table';
  if(page==='review')return 'replay';
  return Object.hasOwn(ROUTE_HASH,page)?page:'home';
}
function writeRoute(route,replace=false) {
  const url=new URL(location.href);
  url.hash=ROUTE_HASH[route];
  if(url.href!==location.href)history[replace?'replaceState':'pushState'](null,'',url);
}
const icons={bulb:'<path d="M9 18h6m-5 3h4m-5-6a6 6 0 1 1 6 0v1H9z"/>',settings:'<path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',sound:'<path d="M4 9h4l5-4v14l-5-4H4zM16 9l4 6m0-6-4 6"/>',exit:'<path d="M11 5H5v14h6m4-11 4 4-4 4m4-4H9"/>',music:'<path d="M4 9h4l5-4v14l-5-4H4zM16 9c2 1 2 5 0 6m2-8c4 2 4 8 0 10"/>'};
const icon=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';
const signed=value=>(value>0?'+':'')+value;
const cardList=(cards,bao,size)=>cards.map(c=>tileHTML(c,{bao:c.type===bao,size})).join('');

class TableApp {
  constructor() {
    this.root=document.querySelector('#app');this.dialog=document.querySelector('#dialog');
    this.dialogContent=document.querySelector('#dialog-content');this.toastNode=document.querySelector('#toast');
    this.preferences={speed:'normal',difficulty:'casual',hintMode:'simple',...AUDIO_DEFAULTS,animations:!matchMedia('(prefers-reduced-motion: reduce)').matches,sorted:true};
    this.selected=null;this.choiceGroup=null;this.mode='normal';this.state=null;this.session=null;
    this.page='home';this.setupDraft=null;this.navigationVersion=0;this.replayState=null;
    this.modal=null;this.settingsTab='rules';this.confirmNew=false;this.resumeAfterModal=false;
    this.saved=null;this.storageFailed=false;this.lastClick=null;
    this.feedback=new FeedbackPlayer(document.querySelector('#feedback-layer'),event=>{
      this.audioManager.playEffect(event.type);
      if(event.voice)this.audioManager.announce(event.voice);
    });
    this.advice=new AdviceWorker(()=>this.paintAdvice());
    this.feedbackConsumer=new FeedbackConsumer(event=>this.consumeFeedback(event));
    this.motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
    this.diceLayer=document.querySelector('#dice-layer');
    this.motionQuery.addEventListener('change',()=>{this.syncMotion();if(this.motionQuery.matches)this.finishDice();});
    try {
      const p=JSON.parse(localStorage.getItem(PREFS)||'{}');
      if(p&&typeof p==='object') {
        for(const key of ['sound','music','voice','uiSound','animations','sorted'])if(typeof p[key]==='boolean')this.preferences[key]=p[key];
        if(['fast','normal','relaxed'].includes(p.speed))this.preferences.speed=p.speed;
        if(['casual','challenge'].includes(p.difficulty))this.preferences.difficulty=p.difficulty;
        for(const key of ['volume','musicVolume','voiceVolume','uiVolume']) {
          if(typeof p[key]==='number'&&Number.isFinite(p[key]))this.preferences[key]=Math.max(0,Math.min(1,p[key]));
        }
        if(MODES.some(([mode])=>mode===p.hintMode))this.preferences.hintMode=p.hintMode;
        if(TRACK_CHOICES.some(([key])=>key===p.musicTrack))this.preferences.musicTrack=p.musicTrack;
      }
    } catch {}
    try {const data=localStorage.getItem(SAVE);if(data)this.saved=g.restore(data);} catch {this.storageNotice='原存档无法读取，可以从首页开始新对局。';}
    this.audioManager=new AudioManager();
    this.audio=this.audioManager.effect;
    this.syncAudio();
    this.root.addEventListener('click',e=>this.onClick(e));
    this.root.addEventListener('keydown',e=>this.onKey(e));
    this.root.addEventListener('submit',e=>this.confirmSetup(e));
    document.addEventListener('click',()=>this.audioManager.unlock(this.preferences,this.page,document.hidden),{capture:true,once:true});
    this.dialogContent.addEventListener('click',e=>this.onClick(e));
    this.dialogContent.addEventListener('keydown',e=>this.onDialogKey(e));
    this.dialogContent.addEventListener('change',e=>this.onPreference(e));
    this.dialogContent.addEventListener('pointerover',e=>this.highlightChoice(e));
    this.dialogContent.addEventListener('focusin',e=>this.highlightChoice(e));
    this.dialogContent.addEventListener('pointerout',e=>{if(!e.relatedTarget||!this.dialogContent.contains(e.relatedTarget))this.highlightOwned([]);});
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.closeDialog();});
    this.dialog.addEventListener('click',e=>{if(e.target!==this.dialog)return;const b=this.dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)this.closeDialog();});
    document.querySelector('#replay-file').addEventListener('change',e=>this.importReplay(e));
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)this.pauseForBackground();
      this.syncAudio();
    });
    window.addEventListener('pagehide',event=>{
      this.pauseForBackground();this.advice.clear();this.audioManager.apply(this.preferences,this.page,true);
      if(!event.persisted)this.audioManager.dispose();
    });
    window.addEventListener('pageshow',event=>{this.syncAudio();if(event.persisted&&this.state)this.render();});
    window.addEventListener('scroll',()=>this.attachTableLayers(),{passive:true});
    window.addEventListener('resize',()=>this.attachTableLayers());
    window.addEventListener('popstate',()=>this.restoreRoute());
    window.addEventListener('hashchange',()=>this.restoreRoute());
    this.restoreRoute(true);
    if(this.storageNotice)this.toast(this.storageNotice);
  }
  clearToast() {clearTimeout(this.toastTimer);this.toastNode.classList.remove('show');}
  toast(message) {
    clearTimeout(this.toastTimer);this.toastNode.textContent=message;this.toastNode.classList.add('show');
    this.toastTimer=setTimeout(()=>this.toastNode.classList.remove('show'),3600);
  }
  get visualEffects() {return this.feedback.events;}
  syncMotion() {this.feedback.setMotion(this.preferences.animations&&!this.motionQuery.matches);}
  consumeFeedback(event) {this.feedback.enqueue({event,source:event.source});}
  attachTableLayers() {
    const table=this.root.querySelector('.table');
    this.feedback.attach(table);
    if(!table||this.diceLayer.hidden)return;
    const rect=table.getBoundingClientRect();
    this.diceLayer.style.left=(rect.left+rect.width/2)+'px';
    this.diceLayer.style.top=(rect.top+rect.height/2)+'px';
  }
  finishDice() {
    this.cancelDice?.();this.cancelDice=null;
  }
  syncDice(roll) {
    const panel=this.diceLayer;
    if(!roll||this.state.paused||this.mode==='replay') {
      this.finishDice();panel.hidden=true;panel.replaceChildren();
      return;
    }
    if(panel.dataset.roll!==roll.key||panel.hidden) {
      this.finishDice();panel.innerHTML=diceHTML(roll);
      panel.dataset.roll=roll.key;panel.hidden=false;
    }
    if(this.lastDiceKey===roll.key)return;
    this.lastDiceKey=roll.key;
    if(this.openingRound===this.state.roundId&&this.preferences.animations&&!this.motionQuery.matches)
      this.cancelDice=animateDice(panel.firstElementChild,()=>this.audioManager.playDice());
  }
  resetFeedback() {
    this.finishDice();this.diceLayer.hidden=true;this.diceLayer.replaceChildren();this.lastDiceKey=null;
    this.feedback.reset();
    this.feedbackConsumer.reset();
    this.audioManager.clearTable();
  }
  previewVoice() {
    if(!this.audioManager.voice.available){this.toast('此浏览器暂无可用的本机中文语音。');return;}
    const accepted=this.audioManager.announce('吃，碰，杠，胡了',()=>this.toast('本机语音未能播放，游戏音效和动画仍可使用。'));
    if(!accepted)this.toast('请开启中文语音并调高语音音量后试听。');
  }
  save() {
    if(!this.state||this.mode!=='normal')return false;
    this.saved=this.state;
    try {localStorage.setItem(SAVE,g.serialize(this.state));return true;}
    catch {if(!this.storageFailed){this.storageFailed=true;this.toast('浏览器未能保存对局，请保持此页面打开。');}return false;}
  }
  mount(state,mode='normal',fresh=false) {
    this.clearToast();
    this.advice.clear();
    this.reviewUI={reveal:'',ledger:'',proof:-1};
    this.resetFeedback();
    this.openingRound=fresh?state.roundId:null;
    this.root.replaceChildren();
    this.session?.dispose();this.session=null;this.mode=mode;this.state=state;
    this.page='table';this.navigationVersion++;this.selected=null;this.choiceGroup=null;this.lastClick=null;
    this.syncAudio();
    if(mode==='replay'){this.render();return;}
    let observing=false;
    this.session=new LocalSession(state,{...this.preferences,
      setTimer:(callback,delay)=>setTimeout(callback,this.diceLayer.querySelector('.rolling')?Math.max(DICE_TIME,delay):!this.diceLayer.hidden&&this.openingRound?Math.max(650,delay):delay),
      onChange:next=>{
        const previous=this.state,wasEnded=!!previous?.settlement;
        if(previous.roundId!==next.roundId) {
          this.clearToast();this.resetFeedback();
          this.openingRound=next.roundId;
          this.reviewUI={reveal:'',ledger:'',proof:-1};
        }
        if(next.paused&&!previous.paused) {
          this.feedback.clear();
          this.audioManager.clearTable();
        }
        const batch=observing&&!next.paused?captureSources(publicFeedback(previous,next),this.feedback.table):[];
        this.state=next;
        if(!next.players[0].hand.includes(this.selected))this.selected=null;
        this.save();this.render();
        this.feedbackConsumer.accept(batch.map(({event,source})=>({...event,source})));
        if(next.settlement&&!wasEnded)this.toast('四家已亮牌，核对手牌和结算后再开始下一局。');
      },onError:message=>this.toast(message)});
    observing=true;
    if(fresh)this.feedbackConsumer.accept([openingEvent(this.state)]);
  }
  begin() {
    this.closeDialog(false);
    writeRoute('table');
    this.mount(g.createGame(),'normal',true);
    window.scrollTo({top:0,behavior:'instant'});
  }
  back() {
    if(this.saved)this.continueGame();
    else this.goHome();
  }
  syncAudio() {this.audioManager.apply(this.preferences,this.page,document.hidden);}
  focusPage(selector) {
    window.scrollTo({top:0,behavior:'instant'});
    this.root.querySelector(selector)?.focus({preventScroll:true});
  }
  leaveTable(saveCurrent=true) {
    this.closeDialog(false);
    this.advice.clear();
    if(saveCurrent&&this.session&&this.mode==='normal') {
      this.pauseForBackground();
      this.save();
    }
    this.session?.dispose();
    this.session=null;
    this.state=null;
    this.view=null;
    this.mode='normal';
    this.navigationVersion++;
    this.clearToast();this.resetFeedback();
    this.openingRound=null;
    this.feedback.attach(null);
  }
  showLobby(page,focus=true,saveCurrent=true) {
    this.leaveTable(saveCurrent);
    this.page=page;
    if(page==='setup')this.setupDraft??={...this.preferences};
    if(page==='home')this.setupDraft=null;
    this.syncAudio();
    this.render();
    if(focus)this.focusPage({setup:'#setup-title',rules:'#rules-title',algorithm:'#algorithm-title',home:'#lobby-title'}[page]);
  }
  goHome(saveCurrent=true) {
    writeRoute('home');
    this.showLobby('home',true,saveCurrent);
  }
  canAbandon() {
    return this.page==='table'&&this.mode==='normal'&&!!this.session&&!this.state.settlement;
  }
  saveAndExit() {
    if(this.modal!=='exit'||this.confirmAbandon)return;
    if(this.mode==='normal'&&!this.save()) {
      this.exitNotice='浏览器未能保存对局，当前牌局仍保留。';
      this.renderDialog();
      return;
    }
    this.goHome(false);
  }
  abandonRound() {
    if(this.modal!=='exit'||!this.confirmAbandon||!this.canAbandon())return;
    try {
      const current=this.state;
      const raw=localStorage.getItem(SAVE);
      const stored=raw?g.restore(raw):null;
      // Protect a different table/round if another tab has already saved it.
      if(stored&&(stored.sessionId!==current.sessionId||stored.roundId!==current.roundId)) {
        this.saved=stored;
      } else {
        const record=g.replayRecord(current);
        const lastRound=record.actions.findLastIndex(action=>action.type==='NEXT_ROUND');
        const completed=lastRound<0?null:g.replay({...record,actions:record.actions.slice(0,lastRound)});
        if(completed&&!completed.settlement)throw Error('缺少上一局结算');
        if(completed)localStorage.setItem(SAVE,g.serialize(completed));
        else localStorage.removeItem(SAVE);
        this.saved=completed;
      }
      this.goHome(false);
    } catch {
      this.exitNotice='无法安全更新存档，当前牌局已保留。';
      this.renderDialog();
    }
  }
  openSetup() {
    writeRoute('setup');
    this.showLobby('setup');
  }
  openRules() {
    writeRoute('rules');
    this.showLobby('rules');
  }
  openAlgorithm() {
    writeRoute('algorithm');
    this.showLobby('algorithm');
  }
  restoreRoute(initial=false) {
    if(this.page==='setup')this.rememberSetup();
    let route=readRoute();
    if(route==='table'&&!this.saved)route='setup';
    if(route==='replay'&&!this.replayState)route='home';
    writeRoute(route,true);
    const current=this.mode==='replay'?'replay':this.page;
    if(!initial&&route===current)return;
    if(route==='table'){this.continueGame();return;}
    if(route==='replay'){this.showReplay(this.replayState);return;}
    this.showLobby(route,!initial);
  }
  rememberSetup() {
    const form=this.root.querySelector('#setup-form');
    if(!form)return;
    const data=new FormData(form);
    this.setupDraft={difficulty:data.get('difficulty'),speed:data.get('speed'),sorted:data.has('sorted'),animations:data.has('animations')};
  }
  confirmSetup(event) {
    if(this.page!=='setup'||event.target.id!=='setup-form')return;
    event.preventDefault();
    const data=new FormData(event.target);
    if(this.saved&&!data.has('replace'))return;
    const difficulty=data.get('difficulty'),speed=data.get('speed');
    if(!['casual','challenge'].includes(difficulty)||!['fast','normal','relaxed'].includes(speed))return;
    Object.assign(this.preferences,{difficulty,speed,sorted:data.has('sorted'),animations:data.has('animations')});
    this.setupDraft=null;
    this.persistPreferences();
    this.begin();
    this.focusPage('.settings-button');
  }
  continueGame() {
    if(!this.saved)return;
    this.closeDialog(false);
    writeRoute('table');
    this.mount(this.saved);
    if(this.state.paused&&!this.state.settlement)this.session.control('RESUME');
    this.focusPage('.settings-button');
  }
  pauseForBackground() {
    this.resumeAfterModal=false;
    if(this.session&&this.mode!=='replay'&&!this.state.paused&&!this.state.settlement)this.session.control('PAUSE');
    if(document.hidden){this.feedback.clear();this.audioManager.clearTable();}
  }
  send(action) {if(this.mode!=='replay')this.session.send(action);}
  onClick(event) {
    const button=event.target.closest('button');if(!button||button.disabled)return;
    if(!button.dataset.tile)this.audioManager.click();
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
      case 'home':this.goHome();break;
      case 'exit-round':this.openDialog('exit',button);break;
      case 'exit-save':this.saveAndExit();break;
      case 'exit-abandon':if(this.modal==='exit'&&this.canAbandon()){this.confirmAbandon=true;this.renderDialog();}break;
      case 'exit-abandon-back':this.confirmAbandon=false;this.exitNotice='';this.renderDialog();break;
      case 'exit-abandon-confirm':this.abandonRound();break;
      case 'exit-continue':this.closeDialog();break;
      case 'setup':this.openSetup();break;
      case 'continue':this.continueGame();break;
      case 'lobby-rules':if(this.page==='setup')this.rememberSetup();this.openRules();break;
      case 'lobby-algorithm':if(this.page==='setup')this.rememberSetup();this.openAlgorithm();break;
      case 'lobby-settings':this.settingsTab='game';this.openDialog('settings',button);break;
      case 'hint-open':if(this.hintAvailable)this.openDialog('hint',button);break;
      case 'hint-select':this.selectHint();break;
      case 'lobby-sound':case 'table-sound':this.settingsTab='sound';this.openDialog('settings',button);break;
      case 'settings':this.openDialog('settings',button);break;
      case 'pause-hold':this.closeDialog(false);this.root.querySelector('[data-action="pause"]')?.focus();break;
      case 'resume-from-settings':this.closeDialog(false);this.session?.control('RESUME');this.root.querySelector('.settings-button')?.focus();break;
      case 'close':this.closeDialog();break;
      case 'new':this.confirmNew=true;this.renderDialog();break;
      case 'cancel-new':this.confirmNew=false;this.renderDialog();break;
      case 'new-confirm':this.begin();break;
      case 'back':this.back();break;
      case 'pause':this.session.control(this.state.paused?'RESUME':'PAUSE');break;
      case 'discard':this.discard();break;
      case 'sound-preview':this.audioManager.playEffect('CHOW');break;
      case 'music-preview':
        this.audioManager.unlock(this.preferences,this.page,document.hidden);
        if(this.audioManager.music.currentTime>0)this.audioManager.music.currentTime=0;
        break;
      case 'voice-preview':this.previewVoice();break;
      case 'audio-defaults':
        Object.assign(this.preferences,AUDIO_DEFAULTS);
        this.persistPreferences();this.render();this.renderDialog();
        this.dialogContent.querySelector('[data-action="audio-defaults"]')?.focus({preventScroll:true});
        break;
      case 'skip-entrance':this.feedback.skipOpening();this.finishDice();this.audioManager.clearTable();this.openingRound=null;this.session?.schedule();this.render();break;
      case 'next':this.selected=null;this.send(g.makeAction(this.state,'NEXT_ROUND',0));window.scrollTo({top:0,behavior:'instant'});break;
      case 'review':this.scrollToReview('review','review-title');break;
      case 'review-proofs':this.scrollToReview('review-proofs','review-proofs');break;
      case 'review-ledger':this.scrollToReview('review-ledger','review-ledger');break;
      case 'export':this.exportReplay();break;
      case 'import':document.querySelector('#replay-file').click();break;
    }
  }
  scrollToReview(id,focusId) {
    const target=document.getElementById(id);
    if(!target)return;
    if(target.tagName==='DETAILS')target.open=true;
    const focus=document.getElementById(focusId);
    (focus?.querySelector('summary')||focus)?.focus({preventScroll:true});
    target.scrollIntoView({behavior:this.preferences.animations?'smooth':'instant',block:'start'});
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
    const id=this.selected;this.selected=null;this.lastClick=null;this.send(g.makeAction(this.state,'DISCARD',0,{tileId:id}));
  }
  openChoices(group) {
    const entries=this.view.groups.get(group);if(!entries?.length)return;
    if(entries.length===1&&group!=='CHOW'&&group!=='KONG'){this.send(entries[0].action);return;}
    this.choiceGroup=group;this.openDialog('choices',this.root.querySelector('[data-group="'+group+'"]'));
  }
  openDialog(kind,trigger) {
    this.dialogTrigger=trigger?.dataset.group?['group',trigger.dataset.group]:trigger?.dataset.action?['action',trigger.dataset.action]:null;
    this.modal=kind;this.resumeAfterModal=false;this.confirmNew=false;this.confirmAbandon=false;this.exitNotice='';
    if((kind==='settings'||kind==='exit')&&this.session&&!this.state.paused&&!this.state.settlement&&this.mode!=='replay') {
      this.resumeAfterModal=true;this.session.control('PAUSE');
    }
    this.renderDialog();if(!this.dialog.open)this.dialog.showModal();
    if(kind==='exit')this.dialogContent.querySelector('[data-exit-safe]')?.focus();
  }
  closeDialog(resume=true) {
    const shouldResume=this.resumeAfterModal;this.modal=null;this.choiceGroup=null;this.resumeAfterModal=false;
    if(this.dialog.open)this.dialog.close();this.highlightOwned([]);
    if(resume&&shouldResume&&this.session&&this.state.paused&&!this.state.settlement&&this.mode!=='replay')this.session.control('RESUME');
    const trigger=this.dialogTrigger;this.dialogTrigger=null;
    if(resume&&trigger)this.root.querySelector('[data-'+trigger[0]+'="'+CSS.escape(trigger[1])+'"]')?.focus({preventScroll:true});
  }
  highlightOwned(ids) {this.root.querySelectorAll('[data-hand-id]').forEach(e=>e.classList.toggle('match',ids.includes(e.dataset.handId)));}
  highlightChoice(event) {
    const choice=event.target.closest('[data-choice]');
    if(choice)this.highlightOwned(this.view.groups.get(this.choiceGroup)?.[Number(choice.dataset.choice)]?.owned.map(c=>c.id)||[]);
  }
  persistPreferences() {
    try{localStorage.setItem(PREFS,JSON.stringify(this.preferences));}catch{}
    this.syncAudio();
    this.session?.configure(this.preferences);
  }
  onPreference(event) {
    const input=event.target,key=input.dataset.preference;if(!key)return;
    if(key==='hintMode'&&!MODES.some(([mode])=>mode===input.value))return;
    this.preferences[key]=input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value)/100:input.value;
    if(['music','musicTrack','sound','voice','uiSound'].includes(key))this.audioManager.unlock(this.preferences,this.page,document.hidden);
    if(key==='animations'&&!this.preferences.animations)this.finishDice();
    this.persistPreferences();
    if(this.page==='table')this.render();
    this.keepSettingsScroll=true;
    this.renderDialog();
    this.keepSettingsScroll=false;
    this.dialogContent.querySelector('[data-preference="'+key+'"]')?.focus({preventScroll:true});
  }
  renderDialog() {
    if(!this.modal)return;
    let title='设置',content='';
    if(this.modal==='settings')content=settingsHTML(this);
    else if(this.modal==='hint') {
      title='智能提示';content='<section class="hint-panel">'+hintPanel(this.preferences.hintMode,this.advice.result,this.view)+'</section>';
    } else if(this.modal==='exit') {
      const replay=this.mode==='replay';
      title=replay?'退出复盘？':this.confirmAbandon?'确认放弃本局？':'退出本局？';
      if(this.confirmAbandon) {
        content='<p class="exit-copy">退出后将清除本局未完成的进度。已完成的结算和声音设置会保留。</p>'+
          (this.exitNotice?'<p class="exit-notice" role="alert">'+esc(this.exitNotice)+'</p>':'')+
          '<div class="exit-actions"><button class="outline" data-action="exit-abandon-back" data-exit-safe>返回上一步</button>'+
          '<button class="exit-danger" data-action="exit-abandon-confirm">确认放弃并退出</button></div>';
      } else {
        content='<p class="exit-copy">'+(replay?'离开复盘不会更改正常牌局存档。':this.state.settlement?
          '本局已结算，保存后可以从首页再次查看。':'当前牌局已暂停。保存后可以从首页继续。')+'</p>'+
          (this.exitNotice?'<p class="exit-notice" role="alert">'+esc(this.exitNotice)+'</p>':'')+
          '<div class="exit-actions"><button class="gold" data-action="exit-save">'+(replay?'返回首页':'保存并返回首页')+'</button>'+
          '<button class="outline" data-action="exit-continue" data-exit-safe>'+(replay?'继续查看':'继续游戏')+'</button>'+
          (this.canAbandon()?'<button class="exit-danger" data-action="exit-abandon">放弃本局并退出</button>':'')+'</div>';
      }
    } else {
      const entries=this.view.groups.get(this.choiceGroup);
      if(!entries?.length){this.closeDialog(false);return;}
      const chow=this.choiceGroup==='CHOW';title=chow?'选择一组顺子':'选择牌组';
      content='<p class="choice-hint">'+(chow?'用手中两张牌，与上家弃牌组成同花色连续三张。':'确认使用的手牌。')+'</p><div class="choice-list">'+entries.map((e,i)=>'<button class="choice" data-choice="'+i+'" data-choice-key="'+esc(e.key)+'"><span class="choice-owned"><small>手中'+e.owned.length+'张</small><span class="card-row">'+cardList(e.owned,this.state.baoType,'choice-tile')+'</span></span>'+(e.target?'<b class="choice-plus">＋</b><span class="choice-target"><small>'+(chow?'上家弃牌':'目标弃牌')+'</small>'+tileHTML(e.target,{size:'choice-tile',bao:e.target.type===this.state.baoType})+'</span>':'')+'<span class="choice-result"><small>组成'+(chow?'顺子':'牌组')+'</small><strong>'+esc(e.cards.map(c=>c.label).join(' '))+'</strong></span></button>').join('')+'</div>';
    }
    this.dialog.classList.toggle('settings-dialog',this.modal==='settings');
    this.dialog.classList.toggle('hint-dialog',this.modal==='hint');
    this.dialog.classList.toggle('exit-dialog',this.modal==='exit');
    const scroll=this.dialogContent.querySelector('.settings-panel')?.scrollTop;
    const markup='<header class="dialog-header"><h2 id="dialog-title">'+title+'</h2><button class="icon-button" aria-label="关闭窗口" data-action="close">'+icon('close')+'</button></header>'+content;
    if(this.dialogMarkup===markup)return;
    this.dialogMarkup=markup;
    const inDialog=this.dialogContent.contains(document.activeElement);
    const focused=inDialog?document.activeElement.dataset.choiceKey:null;
    const hintFocus=inDialog&&this.modal==='hint'&&document.activeElement.dataset.preference==='hintMode';
    this.dialogContent.innerHTML=markup;
    if(this.modal==='exit'&&this.dialog.open)this.dialogContent.querySelector('[data-exit-safe]')?.focus();
    if(hintFocus)this.dialogContent.querySelector('[data-preference="hintMode"]')?.focus({preventScroll:true});
    if(focused)this.dialogContent.querySelector('[data-choice-key="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
    if(scroll&&this.keepSettingsScroll)this.dialogContent.querySelector('.settings-panel').scrollTop=scroll;
  }
  exportReplay() {
    if(this.mode!=='normal'||!this.state)return;
    const blob=new Blob([JSON.stringify(g.replayRecord(this.state),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download='余干麻将-第'+this.state.round+'局-复盘.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);this.toast('复盘文件已导出。');
  }
  showReplay(state) {
    this.closeDialog(false);
    if(this.session&&this.mode==='normal')this.pauseForBackground();
    this.replayState=state;
    writeRoute('replay');
    this.mount(state,'replay');
    this.focusPage('.settings-button');
  }
  async importReplay(event) {
    const file=event.target.files[0];event.target.value='';if(!file)return;
    const navigation=this.navigationVersion;
    try {
      if(file.size>5*1024*1024)throw Error('请选择5MB以内的复盘文件');
      const record=JSON.parse(await file.text());if(record.version!==1||!Array.isArray(record.actions)||record.actions.length>20000)throw Error('复盘文件格式不支持');
      if(navigation!==this.navigationVersion)return;
      const state=g.replay(record);this.showReplay(state);this.toast('复盘已载入，正在查看记录的最终状态。');
    } catch(error){this.toast('无法载入复盘：'+error.message);}
  }
  playerHTML(p,v) {
    const waiting=p.active&&v.phase==='RESPONSE'&&v.response?.waiting.includes(p.seat);
    const thinking=p.active&&p.seat!==0&&v.phase==='DISCARD';
    const status=waiting?'待响应':thinking?'思考中':p.active&&p.seat===0&&v.canDiscard?'行动中':'';
    const tag=status?'<small class="seat-status'+(thinking?' thinking':'')+'">'+status+'</small>':'';
    const delta=p.delta!==null?'<span class="delta '+(p.delta>0?'positive':'')+'">'+signed(p.delta)+'</span>':'';
    return '<div class="player p'+p.seat+(p.active?' active':'')+'" data-seat-status="'+(waiting?'waiting':thinking?'thinking':p.active?'active':'idle')+'">'+
      '<div class="avatar a'+p.seat+'" aria-hidden="true">'+esc(p.nickname.slice(0,1))+'</div><div class="player-copy"><span class="player-name">'+esc(p.nickname)+
      (p.dealer?'<i class="dealer">庄</i>':'')+'</span><span class="player-score">'+p.score+'<small>分</small></span>'+tag+delta+'</div></div>';
  }
  paintAdvice() {
    const hint=this.root.querySelector('.table-hint');
    if(!hint)return;
    const recommended=this.advice.result?.rows?.[0];
    for(const tile of this.root.querySelectorAll('.hand [data-tile]')) {
      const active=tile.dataset.tile===recommended?.tileId;
      tile.classList.toggle('recommended-tile',active);
      const current=tile.querySelector('.advice-seal');
      if(active&&!current)tile.insertAdjacentHTML('beforeend','<i class="advice-seal" aria-hidden="true">推荐</i>');
      if(!active&&current)current.remove();
    }
    hint.querySelector('small')?.remove();
    if(recommended)hint.insertAdjacentHTML('beforeend','<small>推荐 '+esc(name(recommended.type))+'</small>');
    if(this.modal==='hint')this.renderDialog();
  }
  syncHint(view) {
    this.hintAvailable=this.mode!=='replay'&&!view.paused&&!view.ended&&(view.canDiscard||view.groups.size>0);
    if(!this.hintAvailable||this.preferences.hintMode==='off') {
      if(this.advice.key)this.advice.clear();
      if(!this.hintAvailable&&this.modal==='hint')this.closeDialog(false);
      return;
    }
    const {roundId,revision}=this.state;
    const {difficulty}=this.preferences;
    this.advice.request(roundId+':'+revision+':'+difficulty,()=>({view:visibleAdviceView(this.state),difficulty}));
  }
  selectHint() {
    const id=this.advice.result?.rows?.[0]?.tileId;
    if(this.modal!=='hint'||!this.hintAvailable||!id||!g.legalActions(this.state,0).some(a=>a.type==='DISCARD'&&a.tileId===id))return;
    this.selected=id;this.lastClick=null;
    this.closeDialog(false);this.render();
    this.root.querySelector('[data-tile="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
  }
  render() {
    if(this.page!=='table') {
      this.feedback.attach(null);
      this.root.innerHTML=this.page==='rules'?rulesPageHTML():this.page==='algorithm'?algorithmPageHTML():this.page==='setup'?setupHTML(this.setupDraft,!!this.saved):homeHTML(this.saved);
      wireLearning(this.root,this.page);
      return;
    }
    const active=this.root.contains(document.activeElement)?document.activeElement.dataset:{};
    const riverPositions=new Map([...this.root.querySelectorAll('.river')].map(river=>[river.dataset.riverSeat,{
      top:river.scrollTop,left:river.scrollLeft,
      atEndY:river.scrollHeight-river.clientHeight-river.scrollTop<2,
      atEndX:river.scrollWidth-river.clientWidth-river.scrollLeft<2
    }]));
    const v=buildView(this.state,this.preferences.sorted,this.selected);this.view=v;
    const bao=v.baoType;
    this.syncHint(v);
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
    const matchStatus=v.ended?'已结算':v.paused?'已暂停':v.response?'等待响应':(v.players.find(p=>p.active)?.nickname||'')+(v.players.some(p=>p.active)?' · 行动':'');
    const matchInfo=bao===null?'':'<div class="match-metrics"><strong>第 '+v.round+' 局</strong><span>余 '+v.wallRemaining+' 张</span>'+(matchStatus?'<span>'+esc(matchStatus)+'</span>':'')+'</div>';
    const skip=this.openingRound===this.state.roundId&&!this.state.dealt&&this.preferences.animations&&!this.motionQuery.matches?'<button class="outline skip-entrance" data-action="skip-entrance">跳过演出</button>':'';
    const audioOn=this.preferences.music||this.preferences.sound;
    const shortcuts='<div class="table-shortcuts"><button class="settings-button" data-action="settings" aria-label="设置" title="设置">'+icon('settings')+'</button>'+
      '<button class="table-sound" data-action="table-sound" aria-label="声音设置" title="声音设置">'+icon(audioOn?'music':'sound')+'</button></div>';
    const exitButton='<button type="button" class="table-exit" data-action="exit-round" aria-haspopup="dialog">'+icon('exit')+'<span>'+(this.mode==='replay'?'退出复盘':'退出本局')+'</span></button>';
    const rack='<div class="hand '+(v.canDiscard&&this.mode!=='replay'?'interactive':'')+'" data-rack-seat="0" role="group" aria-label="你的手牌与副露">'+
      ownMelds+'<div class="rack-tiles">'+v.hand.map(c=>tileHTML(c,{bao:c.isBao,selected:c.selected,drawn:c.drawn,fresh:c.fresh,size:'hand-tile',hand:true,button:v.canDiscard&&this.mode!=='replay'})).join('')+'</div></div>';
    const hint=this.hintAvailable?'<div class="table-hint"><button class="hint-button" data-action="hint-open" aria-haspopup="dialog">'+icon('bulb')+'<span>智能提示</span></button>'+'</div>':'';
    const tableInfo='<div class="table-info" aria-label="第'+v.round+'局，剩余'+v.wallRemaining+'张"><span class="wall-count"><b>'+v.wallRemaining+'</b><small>余牌</small></span><span class="round-number">第 '+v.round+' 局</span></div>';
    this.root.innerHTML='<main class="game-shell'+(!this.preferences.animations?' no-motion':'')+'"><section class="table'+(v.ended?' ended':'')+(v.paused?' paused-table':'')+'" aria-label="余干麻将牌桌"><div class="table-inlay" aria-hidden="true"></div>'+shortcuts+exitButton+tableInfo+v.players.map(p=>this.playerHTML(p,v)).join('')+opponents+rivers+'<div class="center-bao" aria-label="本局宝牌'+(bao===null?'正在确定':esc(name(bao)))+'">'+baoHTML+matchInfo+'</div>'+skip+hint+'<div class="turn-tools"><p class="turn-status" role="status" aria-live="polite">'+esc(v.status)+'</p><div class="turn-actions">'+buttons+'</div></div>'+rack+'</section>'+(v.ended?renderReview.call(this,v):'')+'</main>';
    if(v.ended)wireReview(this.root,this.reviewUI);
    this.syncDice(openingRoll(this.state));
    this.attachTableLayers();
    this.syncMotion();
    this.root.querySelectorAll('.river').forEach(river=>{
      const prior=riverPositions.get(river.dataset.riverSeat);
      river.scrollTop=prior&&!prior.atEndY?prior.top:river.scrollHeight;
      river.scrollLeft=prior&&!prior.atEndX?prior.left:river.scrollWidth;
    });
    this.paintAdvice();
    if(this.modal==='choices')this.renderDialog();
    const focusKey=active.tile?'tile':active.action?'action':active.group?'group':null;
    if(focusKey)this.root.querySelector('[data-'+focusKey+'="'+active[focusKey]+'"]')?.focus({preventScroll:true});
  }
}
const app=new TableApp();
// 固定场景仅供本机自动检查，正常页面始终使用随机牌局。
if(['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('test')==='1') {
  const {createScenario}=require('./scenarios');
  window.__mahjongTest={app,engine:g,loadScenario:kind=>{app.closeDialog(false);app.mount(createScenario(kind),'test');},scenario:createScenario};
}
