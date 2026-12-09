'use strict';
const g = require('./engine/game');
const { TILES, tile, nextBao } = require('./engine/tiles');

// 固定实体场景用于测试与独立教学，行动仍走同一规则入口。
function table(hands, currentSeat, bao) {
  let s = g.createGame({ seed:'practice', sessionId:'practice', names:['我','小竹','阿万','圆圆'] });
  for (const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN']) s = g.dispatch(s,g.makeAction(s,type,null)).state;
  const available=TILES.map(t=>t.id);
  function take(type) { const i=available.findIndex(id=>tile(id).type===type); if(i<0) throw Error('练习牌数错误'); return available.splice(i,1)[0]; }
  s.dealer=0; s.currentSeat=currentSeat; s.phase='DISCARD'; s.baoType=bao;
  s.indicator=take(Array.from({length:34},(_,i)=>i).find(t=>nextBao(t)===bao));
  s.players.forEach((p,i)=>{ p.hand=hands[i].map(take); p.melds=[]; p.flyRecords=[]; p.fourBaoRevealed=false; });
  s.players.forEach(p=>{ while(p.hand.length < (p.seat===currentSeat ? 14:13)) p.hand.push(available.splice(Math.min(9,available.length-1),1)[0]); p.selfDrawn=p.hand.slice(); });
  s.wall=available; s.discards=[]; s.response=null; s.discardCount=5; s.skyEligible=false;
  s.lastDraw={seat:currentSeat,tileId:s.players[currentSeat].hand.at(-1),kind:'normal',handSizeBefore:13};
  g.assertState(s); return s;
}
function send(s,type,seat,payload) { const r=g.dispatch(s,g.makeAction(s,type,seat,payload)); if(!r.ok) throw Error(r.error); return r.state; }
function createScenario(kind) {
  if(kind==='chow') {
    let s=table([[2,3,5,6,14,15,16,18,19,20,27,28,29],[4,4],[9,9,9,10,10,10,11,11,11,12,12,12,13],[4]],3,14);
    s=send(s,'DISCARD',3,{tileId:s.players[3].hand.find(id=>tile(id).type===4)});
    return send(s,'RESPOND',1,g.legalActions(s,1).find(a=>a.choice==='PASS'));
  }
  if(kind==='bao') return table([[5,0,1,2,9,10,11,18,19,20,27,27,28,5],[],[],[]],0,5);
  let s=table([[30], [0,1,2,3,4,5,6,7,8,27,27,27,30], [9,10,11,12,13,14,15,16,17,28,28,28,30], [18,19,20,21,22,23,24,25,26,29,29,29,30]],0,33);
  s=send(s,'DISCARD',0,{tileId:s.players[0].hand.find(id=>tile(id).type===30)});
  for(const seat of [1,2,3]) s=send(s,'RESPOND',seat,g.legalActions(s,seat).find(a=>a.choice==='HU'));
  return s;
}
module.exports={ createScenario, table, send };
