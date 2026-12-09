'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {fixture,act,respondAll}=require('./helpers');
const g=require('../web/src/engine/game');
const {tile}=require('../web/src/engine/tiles');
const {publicFeedback,openingEvent,FeedbackConsumer}=require('../web/src/public-feedback');
const {AudioManager,AUDIO_DEFAULTS,SFX}=require('../web/src/audio');
const {ChineseVoice}=require('../web/src/voice');

test('已提交批次按次序报告开局、实际洗牌及发牌，不把恢复历史作为事件',()=>{
  const fresh=g.createGame({seed:'audio-fixture'});
  const dealer=act(fresh,'ROLL_DEALER',null);
  const roll=act(dealer,'ROLL_OPEN',null);
  const dealt=act(roll,'DEAL',null);
  assert.equal(openingEvent(fresh).type,'OPEN');
  const events=publicFeedback(fresh,dealt);
  assert.deepEqual(events.map(e=>e.type),['SHUFFLE','DEAL']);
  assert.ok(events.every(e=>e.revision===dealt.revision&&e.roundId===dealt.roundId&&!e.tileId));
  assert.deepEqual(publicFeedback(null,dealt),[]);
  assert.deepEqual(publicFeedback(dealt,dealt),[]);
  assert.deepEqual(publicFeedback(fresh,{...dealt,revision:33}),[]);
});

test('吃碰竞争仅在收齐响应后为成功的碰发事件，并保留公开来源',()=>{
  let s=fixture({currentSeat:3,hands:[[2,3],[4,4],[],[4]]});
  s=act(s,'DISCARD',3,{tileId:s.players[3].hand.find(id=>tile(id).type===4)});
  const choose=(state,seat,choice)=>act(state,'RESPOND',seat,g.legalActions(state,seat).find(a=>a.choice===choice));
  const chow=choose(s,0,'CHOW');
  const pong=choose(chow,1,'PONG');
  const final=choose(pong,2,'PASS');
  assert.deepEqual(publicFeedback(s,pong),[]);
  const events=publicFeedback(s,final);
  assert.equal(events.length,1);
  assert.equal(events[0].type,'PONG');
  assert.equal(events[0].seat,1);
  assert.equal(events[0].fromSeat,3);
  assert.equal(events[0].claimedId,s.response.tileId);
  assert.equal(events[0].revision,final.revision);
});

test('本人摸宝可播特殊提示，AI 摸同一牌种只发无牌种事件',()=>{
  for(const seat of [0,1,2,3]) {
    const s=fixture({currentSeat:seat,phase:'DRAW',bao:7,hands:Array.from({length:4},(_,p)=>Array.from({length:13},(_,i)=>9+(p*13+i)%25))});
    const index=s.wall.findIndex(id=>tile(id).type===7);
    assert.ok(index>=0);
    [s.wall[0],s.wall[index]]=[s.wall[index],s.wall[0]];
    const next=act(s,'DRAW',null);
    const [event]=publicFeedback(s,next);
    assert.equal(event.seat,seat);
    assert.equal(event.type,seat===0?'DRAW_BAO':'DRAW');
    assert.equal(Object.hasOwn(event,'tileId'),seat===0);
    if(seat)assert.equal(JSON.stringify(event).includes(next.lastDraw.tileId),false);
  }
});

test('飞宝及跨版本过牌、暗杠反馈只取已提交记录，不携带 AI 暗杠牌面',()=>{
  const s=fixture({bao:7,hands:[[7],[],[],[]]});
  const discarded=act(s,'DISCARD',0,{tileId:s.players[0].hand.find(id=>tile(id).type===7)});
  const resolved=respondAll(discarded,{});
  assert.deepEqual(publicFeedback(s,resolved).map(e=>e.type),['DISCARD','FLY_BAO']);
  const k=fixture({currentSeat:1,hands:[[],[27,27,27,27],[],[]]});
  const done=act(k,'KONG',1,g.legalActions(k,1).find(x=>x.kind==='CONCEALED_KONG'));
  const [event]=publicFeedback(k,done);
  assert.equal(event.type,'CONCEALED_KONG');
  assert.equal(event.seat,1);
  assert.equal(Object.hasOwn(event,'meldId'),false);
  assert.equal(Object.hasOwn(event,'claimedId'),false);
});

test('空批次、同版本有序事件、去重及生命周期重置',()=>{
  const heard=[];
  const reader=new FeedbackConsumer(e=>heard.push(e.eventId));
  const at=(eventId,revision,roundId='r1')=>({eventId,revision,roundId});
  reader.accept([]);reader.accept([at('a',1),at('b',1),at('a',1),at('c',2)]);
  reader.accept([at('older',1),at('d',3,'r2')]);
  assert.deepEqual(heard,['a','b','c','d']);
  reader.reset();reader.accept([at('a',1)]);
  assert.deepEqual(heard,['a','b','c','d','a']);
});

test('17 类 WAV 均有实际样本且字节不同',()=>{
  const sums=new Set();
  for(const relative of Object.values(SFX)) {
    const data=fs.readFileSync(path.resolve(__dirname,'../web/public',relative));
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.toString('ascii',8,12),'WAVE');
    assert.equal(data.readUInt16LE(20),1);
    assert.equal(data.readUInt32LE(40),data.length-44);
    assert.ok(data.subarray(44).some(x=>x!==0));
    sums.add(crypto.createHash('sha256').update(data).digest('hex'));
  }
  assert.equal(sums.size,17);
});

test('系统语音只选已加载的本机中文包，有序播报及清除',()=>{
  let voices=[{lang:'zh-CN',localService:false}];
  let speak=[];let subscriptions={};let cancellations=0;
  const synth={getVoices:()=>voices,addEventListener:(name,cb)=>subscriptions[name]=cb,removeEventListener:name=>delete subscriptions[name],
    speak:utterance=>speak.push(utterance),cancel:()=>cancellations++};
  const v=new ChineseVoice(synth,class {constructor(text){this.text=text;}});
  assert.equal(v.available,false);
  assert.equal(v.speak('胡了',.4),false);
  voices=[...voices,{lang:'zh-TW',localService:true}];subscriptions.voiceschanged();
  assert.equal(v.available,true);
  v.speak('吃',.25);v.speak('杠',.6);
  assert.deepEqual(speak.map(x=>x.text),['吃']);
  speak[0].onend();
  assert.deepEqual(speak.map(x=>[x.text,x.volume]),[['吃',.25],['杠',.6]]);
  v.clear();speak[1].onend();assert.equal(cancellations,1);
  v.dispose();assert.deepEqual(subscriptions,{});
});

test('音轨、动作、界面偏好独立，有界媒体对象并捕获播放拒绝',async()=>{
  const instances=[];
  const createAudio=src=>{
    const media={src,paused:true,volume:1,calls:0,pause(){this.paused=true;},play(){this.calls++;return Promise.reject(new Error('blocked'));},
      getAttribute(){return this.src;},removeAttribute(){this.src='';},load(){}};
    instances.push(media);
    return media;
  };
  const played=[];const voice={speak:(x,n)=>played.push([x,n]),clear(){},dispose(){}};
  const manager=new AudioManager({createAudio,voice});
  const prefs={...AUDIO_DEFAULTS,sound:true,voice:true,voiceVolume:.61,volume:.38,uiSound:true,uiVolume:.22};
  manager.unlock(prefs,'table');
  manager.playEffect('DISCARD');manager.playEffect('PONG');manager.click();manager.announce('碰');
  await Promise.resolve();
  assert.equal(manager.effect.volume,.38);
  assert.equal(manager.interface.volume,.22);
  assert.equal(manager.effect.calls,1);
  assert.equal(manager.interface.calls,1);
  assert.deepEqual(played,[['碰',.61]]);
  manager.apply({...prefs,sound:false,voice:false,uiSound:false},'home');
  manager.playEffect('DISCARD');manager.click();manager.announce('碰');
  assert.equal(manager.effect.calls,1);assert.equal(manager.interface.calls,1);assert.equal(played.length,1);
  assert.equal(instances.length,6);
  manager.dispose();assert.ok(instances.every(media=>!media.src));
});