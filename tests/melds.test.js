'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../web/src/engine/game');
const {buildView}=require('../web/src/view-model');
const {meldsHTML}=require('../web/src/melds');
const {claimFixture,fixture}=require('./helpers');

for(const choice of ['CHOW','PONG'])test('四个座位实际'+(choice==='CHOW'?'吃':'碰')+'牌后，牌组只归操作玩家，弃牌区同步移除认领牌',()=>{
  for(let seat=0;seat<4;seat++) {
    const state=claimFixture(seat,choice),view=buildView(state),player=view.players[seat];
    assert.equal(state.currentSeat,seat);assert.equal(state.phase,'DISCARD');assert.equal(player.melds.length,1);
    const meld=player.melds[0];assert.equal(meld.ownerSeat,seat);assert.notEqual(meld.fromSeat,seat);
    assert.equal(state.players[seat].hand.length,11);assert.equal(meld.cards.length,3);
    assert.equal(meld.cards.filter(c=>c.id===meld.claimedId).length,1);
    assert.equal(view.rivers.flatMap(r=>r.cards).some(c=>c.id===meld.claimedId),false);
    for(const p of view.players) {
      if(p.seat!==seat){assert.equal(p.melds.length,0);assert.equal(meldsHTML(p,view.players,view.baoType),'');}
    }
    const html=meldsHTML(player,view.players,view.baoType,seat===0);
    assert.ok(html.includes('data-meld-seat="'+seat+'"'));
    assert.ok(html.includes('data-owner-seat="'+seat+'"'));assert.ok(html.includes('data-from-seat="'+meld.fromSeat+'"'));
    assert.equal((html.match(/data-meld-card=/g)||[]).length,3);
    assert.equal((html.match(/class="[^"<>]*claimed-tile/g)||[]).length,1);
    assert.ok(html.includes(player.nickname+'的'+meld.label+'牌'));
    assert.equal(g.assertState(state),true);
    assert.deepEqual(buildView(g.restore(g.serialize(state))).players[seat].melds,player.melds);
  }
});
test('四家同时有副露时，各组独立保留玩家、来源和实体牌',()=>{
  const state=fixture({melds:[{seat:0,kind:'CHOW',types:[0,1,2]},{seat:1,kind:'PONG',types:[27,27,27]},{seat:2,kind:'CHOW',types:[9,10,11]},{seat:3,kind:'PONG',types:[31,31,31]}]});
  const view=buildView(state);const ids=[];
  for(const p of view.players) {
    assert.equal(p.melds[0].ownerSeat,p.seat);
    ids.push(...p.melds[0].cards.map(c=>c.id));
    const html=meldsHTML(p,view.players,view.baoType,p.seat===0);
    assert.ok(html.includes('data-meld-seat="'+p.seat+'"'));assert.equal((html.match(/data-meld-card=/g)||[]).length,3);
  }
  assert.equal(new Set(ids).size,12);assert.equal(g.assertState(state),true);
});
