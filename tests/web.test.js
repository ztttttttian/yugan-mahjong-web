'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {buildView,reviewView}=require('../web/src/view-model');
const {createScenario}=require('../web/src/scenarios');
const {FILES,tileHTML,faceOfType}=require('../web/src/tiles');
const {LocalSession}=require('../web/src/engine/session');
const g=require('../web/src/engine/game');
const {tile}=require('../web/src/engine/tiles');
const {fixture,act}=require('./helpers');

test('对局中界面没有三位电脑的暗手实体；结束前无亮牌数据',()=>{
  const s=fixture(),v=buildView(s),data=JSON.stringify(v);
  for(const p of s.players.slice(1)){assert.deepEqual(v.players[p.seat].hand,[]);for(const id of p.hand)assert.equal(data.includes(id),false);}
  assert.equal(reviewView(s),null);assert.equal(v.ended,false);
});
test('吃牌面板只列真实暗手组合，三种顺子各有两张手牌与一张目标弃牌',()=>{
  const s=createScenario('chow'),v=buildView(s),entries=v.groups.get('CHOW');assert.equal(entries.length,3);
  assert.deepEqual(entries.map(e=>e.cards.map(c=>c.type)),[[2,3,4],[3,4,5],[4,5,6]]);
  for(const e of entries){assert.equal(e.owned.length,2);assert.equal(e.target.type,4);assert.ok(e.owned.every(c=>s.players[0].hand.includes(c.id)));assert.equal(e.action.eventId,s.response.eventId);assert.equal(e.action.revision,s.revision);}
});
test('不能组成顺子时，吃牌按钮与候选组合同时消失',()=>{
  let s=fixture({currentSeat:3,hands:[[27,27,27,28,28,28,29,29,29,31,31,31,33],[],[],[5]]});
  s=act(s,'DISCARD',3,{tileId:s.players[3].hand.find(id=>tile(id).type===5)});assert.equal(buildView(s).groups.has('CHOW'),false);
});
test('宝牌全部高亮，仅新摸入的宝额外提示；初始发牌不冒充新摸宝',()=>{
  const s=createScenario('bao');let v=buildView(s);assert.equal(v.hand.filter(c=>c.isBao).length,2);assert.equal(v.hand.filter(c=>c.fresh).length,1);
  s.lastDraw.kind='deal';v=buildView(s);assert.equal(v.hand.filter(c=>c.fresh).length,0);assert.ok(tileHTML(v.hand.find(c=>c.isBao),{bao:true}).includes('宝牌'));
});
test('点炮后四家全部亮牌；三响以同一来源引用胡入牌，不重复移动实体',()=>{
  const s=createScenario('review'),before=JSON.stringify(s),v=buildView(s),r=v.review;assert.equal(v.ended,true);assert.equal(r.players.length,4);assert.equal(r.title,'一炮三响');
  assert.deepEqual(r.players.map(p=>p.delta),[-84,28,28,28]);
  for(const p of r.players){assert.deepEqual(p.hand.map(c=>c.id).sort(),s.players[p.seat].hand.slice().sort());assert.equal(v.players[p.seat].hand.length,13);if(p.winner){assert.equal(p.incoming.id,s.settlement.winningId);assert.equal(p.hand.some(c=>c.id===p.incoming.id),false);}}
  assert.ok(r.players[0].discarder);assert.equal(r.lines.reduce((sum,l)=>sum+l.amount,0),84);assert.equal(JSON.stringify(s),before);assert.equal(g.assertState(s),true);
});
test('自摸亮牌不额外展示点炮来源，副露一并公开',()=>{
  let s=fixture({hands:[[9,10,11,18,19,20,27,27,27,28,28],[],[],[]],melds:[{seat:0,kind:'CHOW',types:[0,1,2]}]});s=act(s,'HU',0);const r=reviewView(s);
  assert.equal(r.selfDraw,true);assert.equal(r.players[0].hand.length,11);assert.equal(r.players[0].incoming,null);assert.equal(r.players[0].melds[0].cards.length,3);assert.equal(r.details[0].open[0].label,'吃');
});
test('结算后不自动开下一局；保存、恢复与重建界面都不重复收付',()=>{
  const s=createScenario('review'),ledger=JSON.stringify(s.ledger),scores=s.players.map(p=>p.score),timers=[];
  const session=new LocalSession(g.restore(g.serialize(s)),{setTimer:fn=>{timers.push(fn);return timers.length;},clearTimer:()=>{}});
  for(let i=0;i<4;i++){buildView(session.state);session.schedule();}assert.equal(timers.length,0);assert.equal(session.state.round,1);assert.equal(session.state.phase,'SETTLED');assert.equal(JSON.stringify(session.state.ledger),ledger);assert.deepEqual(session.state.players.map(p=>p.score),scores);
  const next=session.control('NEXT_ROUND');assert.equal(next.ok,true);assert.equal(session.state.round,2);assert.equal(JSON.stringify(session.state.ledger),ledger);assert.deepEqual(session.state.players.map(p=>p.score),scores);session.dispose();
});
test('流局也亮出四家手牌并保留账本',()=>{
  let s=fixture({phase:'DRAW'});s.wall.splice(0).forEach((id,i)=>s.discards.push({id,seat:i%4,eventId:'empty-'+i,active:true,claimedBy:null,winBy:[]}));s=act(s,'DRAW',null);const r=reviewView(s);
  assert.equal(r.kind,'draw');assert.equal(r.players.length,4);assert.ok(r.players.every(p=>p.hand.length===13));assert.equal(g.assertState(s),true);
});
test('胡牌证明保留所有实体及宝的替代用途，积分明细按本局筛选',()=>{
  let s=fixture({bao:14,hands:[[19,20,14,0,1,2,9,10,11,27,27,27,28,28],[],[],[]]});s=act(s,'HU',0);const r=reviewView(s);
  assert.equal(r.details[0].usesWild,true);assert.ok(r.details[0].substitutions.length);assert.equal(new Set(r.details[0].groups.flatMap(g=>g.cards.map(c=>c.id))).size,14);assert.ok(r.lines.every(l=>l.formula));
});
test('34张牌面映射覆盖三花色、四风、三元，不使用红五等外来规则牌',()=>{
  assert.equal(FILES.length,34);assert.equal(new Set(FILES).size,34);assert.deepEqual([FILES[0],FILES[8],FILES[9],FILES[18],...FILES.slice(27)],['Sou1','Sou9','Man1','Pin1','Ton','Nan','Shaa','Pei','Chun','Hatsu','Haku']);
  for(let type=0;type<34;type++){const h=tileHTML(faceOfType(type));assert.ok(h.includes('./assets/tiles/'+FILES[type]+'.svg'));assert.ok(h.includes('aria-label='));assert.equal(h.includes('-Dora'),false);}
});
