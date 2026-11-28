'use strict';
const {name}=require('./engine/tiles');
const {tileHTML,escape:esc}=require('./tiles');
const signed=n=>(n>0?'+':'')+n;
function namedTile(card,bao,size,options={}) {
  return '<span class="named-tile">'+tileHTML(card,{bao:card.type===bao,size,...options})+
    '<small class="tile-name">'+esc(name(card.type))+'</small>'+
    (card.wild?'<small class="substitution">代'+esc(name(card.asType))+'</small>':'')+'</span>';
}
const cardList=(cards,bao,size)=>cards.map(c=>namedTile(c,bao,size)).join('');
function proofGroup(label,cards,bao) {
  return '<span class="proof-group"><small class="proof-kind">'+esc(label)+'</small><span class="proof-row">'+cardList(cards,bao,'proof-tile')+
    '</span><span class="proof-target">'+cards.map(c=>esc(name(c.asType??c.type))).join(' · ')+'</span></span>';
}
function renderReview(v) {
  const r=v.review;if(!r)return '';
  const mine=r.players[0],draw=r.kind==='draw',won=mine.winner;
  const mood=draw?'draw':won?'victory':'complete';
  const players=r.players.map(p=>{
    const incoming=p.incoming?'<span class="incoming"><small>胡入牌</small>'+namedTile(p.incoming,v.baoType,'review-tile',{winning:true})+'</span>':'';
    const melds=p.melds.length?p.melds.map(m=>'<span class="review-meld"><small>'+esc(m.label)+'</small>'+cardList(m.cards,v.baoType,'tiny')+'</span>').join(''):'<small>无副露</small>';
    return '<article class="review-player '+(p.winner?'winner':'')+'" data-revealed-seat="'+p.seat+'"><header><h3>'+esc(p.nickname)+(p.dealer?'<i class="dealer">庄</i>':'')+'</h3>'+
      '<span class="review-role">'+(p.winner?'胡牌':p.discarder?'点炮':'亮牌')+'</span><strong class="delta '+(p.delta>0?'positive':'')+'">'+signed(p.delta)+'<small> 分</small></strong></header>'+
      '<div class="reveal-hand">'+cardList(p.hand,v.baoType,'review-tile')+incoming+'</div><div class="reveal-melds">'+melds+
      '<small class="hand-count">暗手'+p.hand.length+'张'+(p.incoming?'；胡入牌来自'+esc(this.state.players[r.discarder].nickname):'')+'</small></div></article>';
  }).join('');
  const proofs=r.details.length?'<div class="proofs"><h3>胡牌组合</h3>'+r.details.map(d=>{
    const groups=d.open.map(m=>proofGroup(m.label,m.cards,v.baoType)).join('')+d.groups.map(group=>proofGroup({pair:'将',sequence:'顺子',triplet:'刻子',scattered:'散牌'}[group.kind]||'组合',group.cards,v.baoType)).join('');
    return '<article class="proof"><div class="proof-title"><strong>'+esc(d.nickname)+' · '+esc(d.label)+'</strong><span>底分'+d.base+' / '+(d.usesWild?'带宝':'本牌成胡')+(d.singleWait?' / 单吊×2':'')+(d.kongWin?' / 杠开×2':'')+' / 飞宝'+d.fly+'</span></div><div class="proof-groups">'+groups+'</div><p class="proof-note">'+
      (d.substitutions.length?'宝的替代用途：'+d.substitutions.map(s=>esc(s.from)+'代'+esc(s.to)).join('，'):'每张牌均按本牌使用。')+'</p></article>';
  }).join('')+'</div>':'';
  const ledger=r.lines.length?'<ol>'+r.lines.map(l=>'<li><span class="transfer">'+esc(l.from)+' <span aria-hidden="true">→</span> '+esc(l.to)+'</span><span class="transfer-reason">'+esc(l.reason)+(l.formula?'<small>'+esc(l.formula)+'</small>':'')+'</span><strong>'+l.amount+'<small> 分</small></strong></li>').join('')+'</ol>':'<p class="muted">本局没有积分转移。</p>';
  return '<section id="review" class="review result-'+mood+'" aria-labelledby="review-title"><header class="review-heading"><span class="result-emblem" aria-hidden="true">'+(draw?'和':won?'胡':'终')+'</span>'+
    '<div class="result-copy"><span class="review-kicker">'+(draw?'牌墙已空':won?'你胡牌了':'本局已结算')+' · 四家亮牌</span><h2 id="review-title" tabindex="-1">'+esc(r.title)+'</h2><p>'+esc(r.subtitle)+'手牌与收付明细保留在这里，确认后再开下一局。</p></div>'+
    '<div class="review-score '+(mine.delta>0?'positive':mine.delta<0?'negative':'')+'"><small>本局积分</small><strong>'+signed(mine.delta)+'<small> 分</small></strong></div>'+
    '<button class="gold next-button" data-action="next" '+(this.mode==='replay'?'disabled':'')+'>检查完毕，下一局</button></header><div class="review-grid">'+players+'</div>'+proofs+
    '<details class="ledger" open><summary>逐笔结算 <span>'+r.lines.length+'笔 / 本局合计 '+r.players.reduce((sum,p)=>sum+p.delta,0)+'分</span></summary>'+ledger+'</details>'+
    '<footer class="review-footer"><p>下一局由'+esc(r.nextDealer)+'坐庄。四家手牌与本局分数已保存，刷新页面仍可检查。</p></footer></section>';
}
module.exports={renderReview};
