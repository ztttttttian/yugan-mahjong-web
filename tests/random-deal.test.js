'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const g=require('../web/src/engine/game');
function open(state) {
  for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN']) {
    const result=g.dispatch(state,g.makeAction(state,type,null));assert.equal(result.ok,true,result.error);state=result.state;
  }
  return state;
}
test('正常开桌即使在同一毫秒内也生成不同随机种子',()=>{
  const original=Date.now;Date.now=()=>123456;
  try {
    const seeds=new Set(Array.from({length:64},()=>g.createGame().seed));
    assert.equal(seeds.size,64);assert.ok([...seeds].every(s=>s.startsWith('random-')));
  } finally {Date.now=original;}
});
test('真实随机发牌每局重新洗牌，四家13/14张且136张实体无重无漏',()=>{
  const signatures=new Set();
  for(let i=0;i<16;i++) {
    const state=open(g.createGame());assert.equal(state.wall.length,82);assert.equal(g.assertState(state),true);
    state.players.forEach(p=>assert.equal(p.hand.length,p.seat===state.dealer?14:13));
    signatures.add(JSON.stringify(state.players.map(p=>p.hand.slice().sort())));
    assert.equal(new Set(state.players.flatMap(p=>p.hand).concat(state.wall,state.indicator)).size,136);
  }
  assert.ok(signatures.size>1,'正常开桌仍使用固定牌型');
});
test('随机对局可以精确重放，明确指定种子时仍支持确定性测试',()=>{
  const state=open(g.createGame());assert.deepEqual(g.replay(g.replayRecord(state)),state);
  const a=open(g.createGame({seed:0})),b=open(g.createGame({seed:0}));
  assert.deepEqual(a.players.map(p=>p.hand),b.players.map(p=>p.hand));assert.deepEqual(a.wall,b.wall);
});
