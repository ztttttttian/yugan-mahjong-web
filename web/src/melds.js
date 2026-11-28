'use strict';
const {tileHTML,escape:esc}=require('./tiles');

// 副露位置只取操作玩家的座位；fromSeat 仅说明弃牌来源。
function meldsHTML(player,players,baoType,own=false) {
  if(!player.melds.length)return '';
  const groups=player.melds.map(m=>{
    const source=m.claimedId&&players[m.fromSeat]?'，取自'+players[m.fromSeat].nickname+'的弃牌':'';
    const label=player.nickname+'的'+m.label+'牌'+source;
    return '<span class="table-meld" data-meld-id="'+esc(m.id)+'" data-owner-seat="'+player.seat+'" data-from-seat="'+m.fromSeat+'" role="group" aria-label="'+esc(label)+'" title="'+esc(label)+'"><small class="meld-caption" aria-hidden="true">'+esc(m.label)+'</small>'+m.cards.map(c=>tileHTML(c,{size:own?'own-meld-tile':'meld-tile',bao:c.type===baoType,meld:true,claimed:c.id===m.claimedId})).join('')+'</span>';
  }).join('');
  return '<span class="player-melds'+(own?' own-melds':'')+'" data-meld-seat="'+player.seat+'" role="group" aria-label="'+esc(player.nickname)+'的副露">'+groups+'</span>';
}
module.exports={meldsHTML};
