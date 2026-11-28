'use strict';
const {tile}=require('./engine/tiles');

// 只从已完成的状态变化产生提示；响应意向、过牌与重绘都不算吃碰成功。
function visualEvents(previous,next) {
  if(!previous||previous.roundId!==next.roundId)return [];
  const events=[];
  const add=(kind,seat,id,label)=>events.push({kind,seat,key:next.roundId+':'+id,label});
  next.players.forEach((player,seat)=>{
    const before=previous.players[seat];
    for(const meld of player.melds) {
      const old=before.melds.find(m=>m.id===meld.id);
      if(!old||old.kind!==meld.kind) {
        const kind=meld.kind==='CHOW'?'CHOW':meld.kind==='PONG'?'PONG':'KONG';
        add(kind,seat,meld.id+':'+meld.kind,{CHOW:'吃',PONG:'碰',KONG:'杠'}[kind]);
      }
    }
    if(player.fourBaoRevealed&&!before.fourBaoRevealed)add('FOUR_BAO',seat,'four-bao:'+seat,'亮四宝');
  });
  // 只有自己的新摸宝可以提示，不能公开电脑暗手信息；发牌和恢复也不冒充摸宝。
  const draw=next.lastDraw;
  if(draw&&draw.seat===0&&draw.kind!=='deal'&&draw.tileId!==previous.lastDraw?.tileId&&tile(draw.tileId).type===next.baoType)add('DRAW_BAO',0,'draw:'+draw.tileId,'摸到宝');
  if(!previous.settlement&&next.settlement) {
    const s=next.settlement;
    if(s.kind==='win')s.winners.forEach(seat=>add('HU',seat,'win:'+seat,s.selfDraw?'自摸':'胡'));
  }
  return events;
}
module.exports={visualEvents};
