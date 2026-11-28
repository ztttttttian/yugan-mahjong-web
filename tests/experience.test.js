'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../web/src/engine/game');
const {LocalSession}=require('../web/src/engine/session');
const {decisionDelay}=require('../web/src/engine/pacing');
const {chooseAction,rankDiscards,visibleCounts}=require('../web/src/engine/ai');
const {tile}=require('../web/src/engine/tiles');
const {buildView}=require('../web/src/view-model');
const {fixture,act,boot,discardHistory}=require('./helpers');
const {play}=require('../scripts/simulate');

test('电脑标准出牌思考2.4至2.8秒，快慢档和真实响应等待各有区别',()=>{
  const state=fixture({currentSeat:1,hands:[[],[0,0,2,3,6,8,9,11,15,18,22,27,28,31],[],[]]});
  const view=g.getPlayerView(state,1),copy=JSON.stringify(state);
  for(const speed of ['fast','normal','relaxed']) {
    const delay=decisionDelay(view,speed);
    const minimum={fast:1200,normal:2400,relaxed:3800}[speed];
    assert.ok(delay>=minimum&&delay<=minimum+400);
    assert.equal(decisionDelay(view,speed),delay);
  }
  const timers=[];const session=new LocalSession(state,{setTimer:(fn,delay)=>{timers.push({fn,delay});return timers.length;},clearTimer:()=>{}});
  assert.equal(session.options.difficulty,'casual');assert.ok(timers[0].delay>=2400);
  assert.equal(JSON.stringify(session.state),copy);
  const old=timers[0];session.configure({speed:'relaxed'});old.fn();
  assert.equal(session.state.discards.length,0);
  timers.at(-1).fn();assert.equal(session.state.discards.length,1);
  session.dispose();
  const response={...view,phase:'RESPONSE'};assert.ok(decisionDelay(response)<decisionDelay(view));
});
test('休闲打法有变化且只选合法手牌，进度损失最多一张，临近成牌不退步',()=>{
  let different=0,checked=0;
  for(let seed=0;seed<20;seed++) {
    const state=boot('casual-'+seed),view=g.getPlayerView(state,state.currentSeat),before=JSON.stringify(view);
    const strong=chooseAction(view,{difficulty:'challenge'}),casual=chooseAction(view,{difficulty:'casual'});
    assert.ok(view.legal.some(a=>JSON.stringify(a)===JSON.stringify(casual)));
    assert.deepEqual(chooseAction(view,{difficulty:'casual'}),casual);assert.equal(JSON.stringify(view),before);
    if(strong.type!=='DISCARD'||casual.type!=='DISCARD')continue;
    const ranks=rankDiscards(view.hand.map(t=>t.id),view.players[view.seat].melds,view,visibleCounts(view));
    const picked=ranks.find(r=>r.tileId===casual.tileId),best=ranks[0];
    assert.ok(picked.shanten<=best.shanten+(best.shanten>=2?1:0));
    if(casual.tileId!==strong.tileId)different++;
    checked++;
  }
  assert.ok(checked>5);assert.ok(different>0,'休闲打法仍与挑战模式完全一致');
});
test('休闲和挑战均严格选择合法胡牌，不靠跳过胡牌或降低胡牌要求拖长对局',()=>{
  let state=fixture({hands:[[0,1,2,9,10,11,18,19,20,27,27,27,28,28],[],[],[]]});
  for(const difficulty of ['casual','challenge'])assert.equal(chooseAction(g.getPlayerView(state,0),{difficulty}).type,'HU');
  state=fixture({currentSeat:3,hands:[[0,1,2,3,4,5,6,7,8,27,27,27,30],[],[],[30]]});
  state=act(state,'DISCARD',3,{tileId:state.players[3].hand.find(id=>tile(id).type===30)});
  for(const difficulty of ['casual','challenge'])assert.equal(chooseAction(g.getPlayerView(state,0),{difficulty}).choice,'HU');
});
test('四家弃牌归属准确，最新指示只有一张，完整弃牌记录可以重放',()=>{
  const state=discardHistory(),v=buildView(state);
  assert.equal(state.discards.length,64);assert.equal(v.rivers.length,4);
  for(const river of v.rivers) {
    assert.equal(river.cards.length,16);
    assert.deepEqual(river.cards.map(c=>c.id),state.discards.filter(d=>d.seat===river.seat&&d.active).map(d=>d.id));
  }
  assert.equal(v.rivers.flatMap(r=>r.cards).filter(c=>c.latest).length,1);
  assert.deepEqual(g.replay(g.replayRecord(state)),state);
});

function checkProof(state) {
  for(const detail of state.settlement.details) {
    const p=state.players[detail.seat],c=detail.candidate;
    const expected=p.hand.concat(state.settlement.selfDraw?[]:state.settlement.winningId);
    const cards=c.groups.flatMap(g=>g.cards);
    assert.deepEqual(cards.map(c=>c.id).sort(),expected.slice().sort());
    assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
    cards.forEach(c=>{assert.equal(c.type,tile(c.id).type);if(c.type!==c.asType)assert.equal(c.type,state.baoType);});
    if(c.type==='normal'||c.type==='triplets') {
      assert.equal(c.groups.filter(g=>g.kind==='pair').length,1);
      assert.equal(c.groups.length,5-p.melds.length);
      for(const group of c.groups) {
        const types=group.cards.map(c=>c.asType).sort((a,b)=>a-b);
        if(group.kind==='pair'){assert.equal(types.length,2);assert.equal(types[0],types[1]);}
        else if(group.kind==='triplet'){assert.equal(types.length,3);assert.equal(new Set(types).size,1);}
        else {assert.equal(group.kind,'sequence');assert.equal(types.length,3);assert.ok(types[2]<27);assert.equal(Math.floor(types[0]/9),Math.floor(types[2]/9));assert.equal(types[1],types[0]+1);assert.equal(types[2],types[1]+1);}
      }
    } else {
      assert.equal(cards.length,14);assert.equal(p.melds.length,0);
      const types=cards.map(c=>c.asType);assert.equal(new Set(types).size,14);
      assert.ok(types.filter(t=>t>=27).length>=(c.type==='sevenStars'?7:5));
      for(let suit=0;suit<3;suit++){const ranks=types.filter(t=>Math.floor(t/9)===suit).sort((a,b)=>a-b);for(let i=1;i<ranks.length;i++)assert.ok(ranks[i]-ranks[i-1]>=3);}
    }
  }
}
test('两种电脑打法连续完整对局：逐张独立核验胡牌证据、宝替代和积分守恒', {timeout:120000},()=>{
  for(const difficulty of ['casual','challenge'])for(let seed=0;seed<6;seed++) {
    const {state}=play('proof-audit-'+seed,1,{difficulty});
    assert.equal(g.assertState(state),true);assert.equal(state.players.reduce((a,p)=>a+p.score,0),0);checkProof(state);
  }
});
