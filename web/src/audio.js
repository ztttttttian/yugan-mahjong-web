'use strict';

const {ChineseVoice}=require('./voice');
const TRACKS={hall:'./assets/music/hall.wav',table:'./assets/music/table.wav'};
const TRACK_CHOICES=[['auto','随页面自动切换'],['hall','松间 · 大厅'],['table','听泉 · 牌桌']];
const SFX_NAMES=['ui','open','shuffle','deal','draw','discard','chow','pong','exposed-kong','concealed-kong',
  'added-kong','hu','fly-bao','four-bao','draw-bao','drawn','settle'];
const SFX=Object.fromEntries(SFX_NAMES.map(name=>[name.toUpperCase().replaceAll('-','_'),'./assets/effects/'+name+'.wav']));
const AUDIO_DEFAULTS=Object.freeze({sound:false,volume:.45,music:false,musicTrack:'auto',musicVolume:.35,
  voice:false,voiceVolume:.65,uiSound:false,uiVolume:.28});

function stop(media) {
  media.pause();
  try{media.currentTime=0;}catch{}
}
class AudioManager {
  constructor({createAudio=source=>new Audio(source),voice=new ChineseVoice()}={}) {
    this.voice=voice;
    this.effect=createAudio(SFX.DISCARD);
    this.interface=createAudio(SFX.UI);
    this.pool=[SFX.DRAW,SFX.PONG,SFX.HU].map(createAudio);
    this.music=createAudio();
    this.music.loop=true;this.music.preload='none';
    this.track=null;this.target=null;this.frame=null;this.poolCursor=0;
    this.unlocked=false;this.blocked=false;this.transition=null;
  }
  apply(preferences,page,hidden=false) {
    this.preferences=preferences;this.page=page;this.hidden=hidden;
    this.effect.volume=preferences.volume;
    this.pool.forEach(media=>{media.volume=preferences.volume;});
    this.interface.volume=preferences.uiVolume;
    if(hidden||!preferences.sound)this.stopEffects();
    if(hidden||!preferences.uiSound)stop(this.interface);
    if(hidden||!preferences.voice||!preferences.voiceVolume)this.voice.clear();
    else this.voice.setVolume?.(preferences.voiceVolume);
    const track=preferences.musicTrack==='auto'?(page==='table'?'table':'hall'):preferences.musicTrack;
    const target=preferences.music&&!hidden&&this.unlocked?track:null;
    this.setTarget(target);
  }
  unlock(preferences,page,hidden=false) {
    this.unlocked=true;this.blocked=false;
    for(const media of [this.effect,this.interface,...this.pool])media.preload='auto';
    this.apply(preferences,page,hidden);
    if(this.target&&this.music.paused&&this.track===this.target)this.startMusic(this.track);
  }
  cancelFrame() {
    if(this.frame!==null)cancelAnimationFrame(this.frame);
    this.frame=null;this.transition=null;
  }
  setTarget(track) {
    if(track===this.target&&this.transition)return;
    this.target=track;
    this.cancelFrame();
    if(!track){this.music.pause();return;}
    if(this.track===track&&!this.music.paused) {
      this.fade('in',this.music.volume,220);
      return;
    }
    if(this.blocked&&this.track===track)return;
    if(this.track&&this.track!==track&&!this.music.paused&&this.music.volume>0) {
      this.fade('out',this.music.volume,440);
    } else this.startMusic(track);
  }
  startMusic(track) {
    if(track!==this.target)return;
    if(this.track!==track) {
      this.music.pause();
      this.music.src=TRACKS[track];this.track=track;
    }
    this.music.volume=0;
    const failed=()=>{if(track===this.target&&this.music.paused)this.blocked=true;};
    try{Promise.resolve(this.music.play()).catch(failed);}catch{failed();}
    this.fade('in',0,560);
  }
  fade(direction,from,ms) {
    this.transition=direction;
    const started=performance.now();
    const step=now=>{
      const fraction=Math.min(1,Math.max(0,(now-started)/ms));
      const to=direction==='out'?0:this.preferences.musicVolume;
      this.music.volume=from+(to-from)*fraction;
      if(fraction<1){this.frame=requestAnimationFrame(step);return;}
      this.frame=null;this.transition=null;
      if(direction==='out'&&this.target)this.startMusic(this.target);
    };
    this.frame=requestAnimationFrame(step);
  }
  play(media,url) {
    if(url&&media.getAttribute('src')!==url)media.src=url;
    try{media.currentTime=0;Promise.resolve(media.play()).catch(()=>{});}catch{}
  }
  playDice() {
    if(this.preferences?.sound&&this.preferences.volume&&!this.hidden&&this.unlocked) {
      const media=this.pool.find(item=>item.paused)||this.pool[this.poolCursor++%this.pool.length];
      this.play(media,'./assets/effects/dice.wav');
    }
  }
  playEffect(type) {
    if(!this.preferences?.sound||!this.preferences.volume||this.hidden||!this.unlocked||!SFX[type])return;
    if(type==='DISCARD'){this.play(this.effect);return;}
    const media=this.pool.find(item=>item.paused&&item.getAttribute('src')===SFX[type])||
      this.pool.find(item=>item.paused)||this.pool[this.poolCursor++%this.pool.length];
    this.play(media,SFX[type]);
  }
  click() {
    if(this.preferences?.uiSound&&this.preferences.uiVolume&&!this.hidden&&this.unlocked)this.play(this.interface);
  }
  announce(text,onFailure) {
    if(this.preferences?.voice&&!this.hidden&&this.unlocked)return this.voice.speak(text,this.preferences.voiceVolume,onFailure);
    return false;
  }
  stopEffects() {[this.effect,...this.pool].forEach(stop);}
  clearTable() {this.stopEffects();this.voice.clear();}
  dispose() {
    this.cancelFrame();
    this.voice.dispose();
    for(const media of [this.music,this.interface,this.effect,...this.pool]) {
      stop(media);media.removeAttribute('src');media.load();
    }
  }
}

module.exports={AudioManager,TRACK_CHOICES,AUDIO_DEFAULTS,SFX};