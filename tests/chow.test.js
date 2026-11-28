'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isLegalChow, chowOptions } = require('../web/src/engine/chow');
const g = require('../web/src/engine/game');
const { tile } = require('../web/src/engine/tiles');
const { fixture, act } = require('./helpers');
const id = (t, c = 0) => 't' + String(t).padStart(2,'0') + '-' + c;

test('吃牌穷举：34种弃牌与全部两张组合，仅同花色数字连续三张成立', () => {
  for (let t = 0; t < 34; t++) for (let a = 0; a < 34; a++) for (let b = a; b < 34; b++) {
    const pair = [id(a), id(b, a === b ? 1 : 0)];
    const sorted = [t,a,b].sort((x,y)=>x-y);
    const expected = sorted[2] < 27 && Math.floor(sorted[0]/9) === Math.floor(sorted[2]/9) && sorted[1]-sorted[0] === 1 && sorted[2]-sorted[1] === 1;
    assert.equal(isLegalChow(pair, 3, 0, id(t,3), pair), expected, [t,a,b].join(','));
    assert.equal(isLegalChow(pair, 1, 0, id(t,3), pair), false);
  }
});
test('吃牌拒绝缺张、重复实体、字牌、跨花色、假牌及宝代缺张', () => {
  const hand = [id(3),id(5),id(33)]; const target = id(4,3);
  assert.equal(isLegalChow(hand,3,0,target,[id(3),id(5)]),true);
  for (const pair of [[id(3)], [id(3),id(3)], [id(2),id(3)], [id(3),id(33)], [id(3),id(5),id(6)], [id(3),'invalid']]) assert.equal(isLegalChow(hand,3,0,target,pair),false);
  assert.deepEqual(chowOptions([id(7),id(9)],3,0,id(8)),[]);
  assert.deepEqual(chowOptions([id(27),id(28)],3,0,id(29)),[]);
  assert.deepEqual(chowOptions([id(3),id(5)],2,0,target),[]);
});
test('执行入口拒绝伪造吃牌，原暗手与账本不变；真顺子直接进入出牌', () => {
  let s = fixture({ currentSeat:3, bao:14, hands:[[2,3,5,6,14,15,16,18,19,20,27,28,29],[4,4],[9,9,9,10,10,10,11,11,11,12,12,12,13],[4]] });
  const targetId = s.players[3].hand.find(x=>tile(x).type===4);
  s = act(s,'DISCARD',3,{tileId:targetId});
  const before=JSON.stringify(s), options = g.legalActions(s,0).filter(a=>a.choice==='CHOW');
  assert.equal(options.length,3);
  for (const tileIds of [s.players[0].hand.slice(-2),[options[0].tileIds[0],options[0].tileIds[0]],[options[0].tileIds[0],s.wall[0]]]) {
    const result=g.dispatch(s,g.makeAction(s,'RESPOND',0,{...options[0],tileIds}));
    assert.equal(result.ok,false); assert.equal(JSON.stringify(s),before);
  }
  s=act(s,'RESPOND',0,options[0]);
  for(const seat of [1,2]) s=act(s,'RESPOND',seat,g.legalActions(s,seat).find(a=>a.choice==='PASS'));
  assert.equal(s.phase,'DISCARD'); assert.equal(s.currentSeat,0); assert.equal(s.players[0].hand.length,11);
  assert.equal(s.players[0].melds[0].kind,'CHOW'); assert.equal(g.assertState(s),true);
});
