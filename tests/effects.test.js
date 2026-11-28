'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {visualEvents}=require('../web/src/effects');
const {renderReview}=require('../web/src/review');
const {buildView}=require('../web/src/view-model');
const g=require('../web/src/engine/game');
const {tile}=require('../web/src/engine/tiles');
const {fixture,act,respondAll}=require('./helpers');

test('吃牌提示只在实际取得牌组后出现，响应意向与过牌不提前提示',()=>{
  let s=fixture({currentSeat:3,hands:[[3,5],[],[],[4]]});
  s=act(s,'DISCARD',3,{tileId:s.players[3].hand.find(id=>tile(id).type===4)});
  const pending=act(s,'RESPOND',0,g.legalActions(s,0).find(a=>a.choice==='CHOW'));
  assert.deepEqual(visualEvents(s,pending),[]);
  let next=pending;
  for(const seat of [1,2])next=act(next,'RESPOND',seat,g.legalActions(next,seat).find(a=>a.choice==='PASS'));
  const events=visualEvents(pending,next);
  assert.deepEqual(events.map(e=>[e.kind,e.seat,e.label]),[['CHOW',0,'吃']]);
  assert.deepEqual(visualEvents(next,JSON.parse(JSON.stringify(next))),[]);
});

test('四个座位的碰牌提示归属实际碰牌者',()=>{
  for(let seat=0;seat<4;seat++) {
    const from=(seat+2)%4,hands=[[],[],[],[]];hands[seat]=[27,27];hands[from]=[27];
    let s=fixture({currentSeat:from,hands});
    s=act(s,'DISCARD',from,{tileId:s.players[from].hand.find(id=>tile(id).type===27)});
    const next=respondAll(s,{[seat]:'PONG'});
    assert.deepEqual(visualEvents(s,next).map(e=>[e.kind,e.seat]),[['PONG',seat]]);
  }
});

test('暗杠和同ID补杠均有提示，不把已有碰牌误判为新碰',()=>{
  for(const kind of ['CONCEALED_KONG','ADDED_KONG']) {
    const s=fixture({bao:12,hands:[kind==='CONCEALED_KONG'?[27,27,27,27]:[27],[],[],[]],melds:kind==='ADDED_KONG'?[{seat:0,kind:'PONG',types:[27,27,27]}]:[]});
    const action=g.legalActions(s,0).find(a=>a.type==='KONG'&&a.kind===kind);
    const next=act(s,'KONG',0,action);
    assert.deepEqual(visualEvents(s,next).map(e=>[e.kind,e.seat]),[['KONG',0]]);
  }
});

test('直杠在认领后提示杠，不重复提示碰',()=>{
  let s=fixture({currentSeat:2,bao:12,hands:[[27,27,27],[],[27],[]]});
  s=act(s,'DISCARD',2,{tileId:s.players[2].hand.find(id=>tile(id).type===27)});
  const next=respondAll(s,{0:'KONG'});
  assert.deepEqual(visualEvents(s,next).map(e=>[e.kind,e.seat]),[['KONG',0]]);
});

test('仅本人真实摸入宝产生摸宝提示，不泄露电脑摸宝或把起手发牌算摸宝',()=>{
  for(const seat of [0,1]) {
    const hands=Array.from({length:4},(_,p)=>Array.from({length:13},(_,i)=>9+(p*13+i)%25));
    const s=fixture({currentSeat:seat,phase:'DRAW',bao:7,hands});
    const i=s.wall.findIndex(id=>tile(id).type===7);
    assert.ok(i>=0);[s.wall[0],s.wall[i]]=[s.wall[i],s.wall[0]];
    const next=act(s,'DRAW',null);
    assert.deepEqual(visualEvents(s,next).map(e=>[e.kind,e.seat]),seat===0?[['DRAW_BAO',0]]:[]);
    const dealt={...next,lastDraw:{...next.lastDraw,kind:'deal'}};
    assert.deepEqual(visualEvents(s,dealt),[]);
  }
});

test('胡牌提示仅触发一次，恢复已结算牌局或进入下一局不重播',()=>{
  const s=fixture({hands:[[0,1,2,3,4,5,6,7,8,27,27,27,28,28],[],[],[]]});
  const next=act(s,'HU',0);
  assert.deepEqual(visualEvents(s,next).map(e=>[e.kind,e.seat,e.label]),[['HU',0,'自摸']]);
  assert.deepEqual(visualEvents(next,g.restore(g.serialize(next))),[]);
  assert.deepEqual(visualEvents(next,act(next,'NEXT_ROUND',0)),[]);
  const html=renderReview.call({state:next,mode:'normal'},buildView(next));
  assert.ok(html.includes('result-victory'));assert.ok(html.includes('你胡牌了'));assert.ok(html.includes('review-score positive'));
});

test('结算以实际牌名及目标顺子双重展示宝替代，不改变实体或重复结算',()=>{
  let s=fixture({currentSeat:0,dealer:1,bao:12,hands:[[8],[],[6,7,12,13,13,23,25],[]],melds:[{seat:2,kind:'CHOW',types:[22,23,24],fromSeat:1},{seat:2,kind:'PONG',types:[14,14,14],fromSeat:0}]});
  s=act(s,'DISCARD',0,{tileId:s.players[0].hand.find(id=>tile(id).type===8)});s=respondAll(s,{2:'HU'});
  const saved=JSON.stringify(s),html=renderReview.call({state:s,mode:'normal'},buildView(s));
  assert.ok(html.includes('七条 · 八条 · 九条'));assert.ok(html.includes('六筒 · 七筒 · 八筒'));
  assert.ok(html.includes('代七筒'));assert.ok(html.includes('四万代七筒'));assert.equal((html.match(/data-revealed-seat=/g)||[]).length,4);
  assert.ok(html.includes('result-complete'));assert.ok(html.includes('review-score negative'));assert.equal(html.includes('你胡牌了'),false);
  assert.equal(JSON.stringify(s),saved);
});
