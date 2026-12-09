'use strict';
const {APPROVED_VOICE_CLIPS}=require('./local-voice');

class ChineseVoice {
  constructor(synth=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance,clips=APPROVED_VOICE_CLIPS,createAudio=()=>new Audio()) {
    this.synth=synth;this.Utterance=Utterance;this.clips=clips;this.createAudio=createAudio;
    this.queue=[];this.current=null;this.timer=null;
    this.refresh=()=>{
      this.voices=this.synth?.getVoices().filter(v=>v.localService===true&&/^zh(?:[-_]|$)/i.test(v.lang))||[];
      this.voice=this.voices[0];
    };
    this.synth?.addEventListener('voiceschanged',this.refresh);
    this.refresh();
  }
  get available() {return Object.keys(this.clips).length>0||!!(this.voice&&this.Utterance);}
  speak(text,volume,onFailure) {
    if(!text||volume<=0)return false;
    const parts=text.split('，');
    const phrases=parts.some(phrase=>this.clips[phrase])?parts:[text];
    if(this.queue.length+phrases.length>8||!phrases.some(phrase=>this.clips[phrase]||(this.voice&&this.Utterance)))return false;
    this.queue.push(...phrases.map(phrase=>({text:phrase,volume,onFailure,attempt:0,skipClip:false})));
    this.next();
    return true;
  }
  next() {
    if(this.current||!this.queue.length)return;
    const entry=this.queue.shift();
    const path=!entry.skipClip&&this.clips[entry.text];
    if(path) {this.playClip(path,entry);return;}
    this.playSystem(entry);
  }
  playClip(path,entry) {
    const fallback=()=>{this.queue.unshift({...entry,skipClip:true});this.next();};
    let audio;
    try {audio=this.media??=this.createAudio();} catch {fallback();return;}
    const token={audio};
    this.current=token;
    const finish=failed=>{
      if(this.current!==token)return;
      this.stopClip();
      if(failed)fallback();
      else this.next();
    };
    audio.onended=()=>finish(false);
    audio.onerror=()=>finish(true);
    this.timer=setTimeout(()=>finish(true),4000);
    try {
      audio.src=path;audio.preload='auto';audio.volume=entry.volume;
      Promise.resolve(audio.play()).catch(()=>finish(true));
    } catch {finish(true);}
  }
  stopClip() {
    this.current=null;clearTimeout(this.timer);
    const audio=this.media;
    audio.onended=null;audio.onerror=null;
    audio.pause();
  }
  playSystem(entry) {
    if(!this.voice||!this.Utterance) {entry.onFailure?.();this.next();return;}
    const {text,volume,attempt}=entry;
    const selected=this.voices[attempt]||this.voice;
    const utterance=new this.Utterance(text);
    utterance.voice=selected;utterance.lang=selected.lang;utterance.volume=volume;utterance.rate=.96;
    let started=false;
    utterance.onstart=()=>{started=true;};
    this.current=utterance;
    const done=(failed=false,timedOut=false)=>{
      if(this.current!==utterance)return;
      clearTimeout(this.timer);this.current=null;
      if(timedOut)this.synth.cancel();
      if(failed&&!started&&attempt+1<Math.min(this.voices.length,3)) {
        this.queue.unshift({...entry,attempt:attempt+1,skipClip:true});
      } else if(failed)entry.onFailure?.();
      this.next();
    };
    utterance.onend=()=>done();
    utterance.onerror=()=>done(true);
    this.timer=setTimeout(()=>done(true,true),4000);
    try{this.synth.speak(utterance);}catch{done(true);}
  }
  setVolume(volume) {
    this.queue.forEach(entry=>{entry.volume=volume;});
    if(this.current?.audio)this.current.audio.volume=volume;
  }
  clear() {
    this.queue.length=0;clearTimeout(this.timer);
    if(this.current?.audio)this.stopClip();
    else if(this.current){this.current=null;this.synth.cancel();}
  }
  dispose() {this.clear();this.synth?.removeEventListener('voiceschanged',this.refresh);}
}
module.exports={ChineseVoice};