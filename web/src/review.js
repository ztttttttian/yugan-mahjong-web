'use strict';
const {name}=require('./engine/tiles');
const {tileHTML,faceOfType,escape:esc}=require('./tiles');

const signed=n=>(n>0?'+':'')+n;
function namedTile(card,bao,size,options={}) {
  const ref=options.winning?' data-shared-ref="'+esc(card.id)+'"':' data-reveal-id="'+esc(card.id)+'"';
  return '<span class="named-tile"'+(options.reference?ref:'')+'>'+tileHTML(card,{bao:card.type===bao,size,proof:size==='proof-tile',...options})+
    '<small class="tile-name">'+esc(name(card.type))+'</small>'+
    (card.wild?'<small class="substitution">代'+esc(name(card.asType))+'</small>':'')+'</span>';
}
const cardList=(cards,bao,size,reference=false)=>cards.map(c=>namedTile(c,bao,size,{reference})).join('');
function proofGroup(label,cards,bao,seat,winningCard) {
  const idList=esc(cards.map(c=>c.id).join(' '));
  const winning=cards.some(c=>c.id===winningCard?.id);
  return '<button class="proof-group" data-proof-seat="'+seat+'" data-proof-ids="'+idList+'" aria-pressed="false"><small class="proof-kind">'+esc(label)+(winning?' · 含胡入牌':'')+'</small><span class="proof-row">'+cardList(cards,bao,'proof-tile')+
    '</span><span class="proof-target">'+cards.map(c=>esc(name(c.asType??c.type))).join(' · ')+'</span></button>';
}
function seatFilter(r,kind,label) {
  return '<label class="review-filter"><span>'+label+'</span><select data-review-filter="'+kind+'"><option value="">全部玩家</option>'+
    r.players.map(p=>'<option value="'+p.seat+'">'+esc(p.nickname)+'</option>').join('')+'</select></label>';
}
function renderReview(v) {
  const r=v.review;if(!r)return '';
  const mine=r.players[0],draw=r.kind==='draw',won=mine.winner;
  const mood=draw?'draw':won?'victory':'complete';
  const players=r.players.map(p=>{
    const incoming=p.incoming?'<span class="incoming"><small>胡入牌引用</small>'+namedTile(p.incoming,v.baoType,'review-tile',{winning:true,reference:true})+'</span>':'';
    const melds=p.melds.length?p.melds.map(m=>'<span class="review-meld"><small>'+esc(m.label)+'</small>'+cardList(m.cards,v.baoType,'tiny',true)+'</span>').join(''):'<small>无副露</small>';
    return '<article class="review-player '+(p.winner?'winner':'')+'" data-revealed-seat="'+p.seat+'"><header><h3>'+esc(p.nickname)+(p.dealer?'<i class="dealer">庄</i>':'')+'</h3>'+
      '<span class="review-role">'+(p.winner?'胡牌':p.discarder?'点炮':'亮牌')+'</span><strong class="delta '+(p.delta>0?'positive':'')+'">'+signed(p.delta)+'<small> 分</small></strong></header>'+
      '<div class="reveal-hand">'+cardList(p.hand,v.baoType,'review-tile',true)+incoming+'</div><div class="reveal-melds">'+melds+
      '<small class="hand-count">暗手'+p.hand.length+'张'+(p.incoming?' · 胡入牌来自'+esc(r.players[r.discarder].nickname):'')+'</small></div></article>';
  }).join('');
  const proofs=r.details.length?'<div id="review-proofs" class="proofs" tabindex="-1"><h3>胡牌组合</h3><p>选择一个组合或宝牌替代，查看它在亮牌区对应的牌。</p>'+r.details.map(d=>{
    const groups=d.open.map(m=>proofGroup(m.label,m.cards,v.baoType,d.seat,r.winningCard)).join('')+
      d.groups.map(group=>proofGroup({pair:'将',sequence:'顺子',triplet:'刻子',scattered:'散牌'}[group.kind]||'组合',group.cards,v.baoType,d.seat,r.winningCard)).join('');
    const uses=d.groups.flatMap(g=>g.cards.filter(c=>c.type===v.baoType&&!c.wild)).length+d.open.flatMap(m=>m.cards.filter(c=>c.type===v.baoType)).length;
    const wild=d.substitutions.map(x=>'<button class="outline wild-pair" data-proof-seat="'+d.seat+'" data-proof-ids="'+esc(x.tileId)+'" aria-pressed="false">'+
      tileHTML(faceOfType(x.fromType),{size:'lesson-tile',bao:true})+'<span aria-hidden="true">→</span>'+tileHTML(faceOfType(x.toType),{size:'lesson-tile'})+
      '<span>'+esc(x.from)+'代'+esc(x.to)+' · 暗手组合 '+(x.group+1)+'</span></button>').join('');
    return '<article class="proof" data-review-proof="'+d.seat+'"><div class="proof-title"><strong>'+esc(d.nickname)+' · '+esc(d.label)+'</strong><span>'+
      (d.special?'固定分按下方账本':'底分 '+d.base)+(d.usesWild?' / 带宝':' / 本牌成胡')+(d.singleWait?' / 单吊×2':'')+(d.kongWin?' / 杠开×2':'')+' / 飞宝 '+d.fly+' 次</span></div>'+
      '<div class="proof-groups">'+groups+'</div><div class="proof-note">'+(uses?'宝牌本用 '+uses+' 张。':'')+
      (wild||(!uses?'每张牌均按本牌使用。':''))+'</div></article>';
  }).join('')+'</div>':'';
  const ledger=r.lines.length?'<ol>'+r.lines.map(l=>'<li data-ledger-from="'+l.fromSeat+'" data-ledger-to="'+l.toSeat+'"><span class="transfer">'+esc(l.from)+' <span aria-hidden="true">→</span> '+esc(l.to)+'</span><span class="transfer-reason">'+esc(l.reason)+
    '<details class="transfer-detail"><summary>计分说明</summary><small>'+esc(l.formula||l.reason+'，固定金额 '+l.amount+' 分')+'</small></details></span><strong>'+l.amount+'<small> 分</small></strong></li>').join('')+'</ol><p class="muted" data-empty-ledger hidden>此玩家本局没有积分转移。</p>':'<p class="muted">本局没有积分转移。</p>';
  const scores='<ul class="review-totals" aria-label="四家净积分">'+r.players.map(p=>'<li>'+esc(p.nickname)+' <strong class="'+(p.delta>0?'positive':p.delta<0?'negative':'')+'">'+signed(p.delta)+'</strong></li>').join('')+'</ul>';
  return '<section id="review" class="review result-'+mood+'" aria-labelledby="review-title"><header class="review-heading"><span class="result-emblem" aria-hidden="true">'+(draw?'和':won?'胡':'终')+'</span>'+
    '<div class="result-copy"><span class="review-kicker">'+(draw?'牌墙已空':won?'你胡牌了':'本局已结算')+' · 四家亮牌</span><h2 id="review-title" tabindex="-1">'+esc(r.title)+'</h2><p>'+esc(r.subtitle)+'下一局由'+esc(r.nextDealer)+'坐庄。</p></div>'+
    '<div class="review-score '+(mine.delta>0?'positive':mine.delta<0?'negative':'')+'"><small>本局积分</small><strong>'+signed(mine.delta)+'<small> 分</small></strong></div>'+
    '<button class="gold next-button" data-action="next" '+(this.mode==='replay'?'disabled':'')+'>检查完毕，下一局</button></header>'+scores+
    '<nav class="review-jump" aria-label="结算目录">'+(proofs?'<button class="outline" data-action="review-proofs">胡牌组合</button>':'')+'<button class="outline" data-action="review-ledger">逐笔结算</button><button class="outline" data-action="home">返回首页</button></nav>'+
    seatFilter(r,'reveal','亮牌与组合')+'<p class="review-feedback" role="status" data-proof-status hidden></p><div class="review-grid">'+players+'</div>'+proofs+
    '<details id="review-ledger" class="ledger" open><summary>逐笔结算 <span>'+r.lines.length+'笔 / 本局合计 '+r.players.reduce((sum,p)=>sum+p.delta,0)+'分</span></summary>'+seatFilter(r,'ledger','账本玩家')+ledger+'</details>'+
    '<footer class="review-footer"><button class="outline" data-action="review">返回结算总览</button></footer></section>';
}
function wireReview(root,interaction) {
  const review=root.querySelector('#review');
  if(!review)return;
  const proofButtons=[...review.querySelectorAll('[data-proof-ids]')];
  const feedback=review.querySelector('[data-proof-status]');
  const reveal=review.querySelector('[data-review-filter="reveal"]'),ledger=review.querySelector('[data-review-filter="ledger"]');
  const cards=[...review.querySelectorAll('[data-reveal-id],[data-shared-ref]')];
  const payments=[...review.querySelectorAll('[data-ledger-from]')];
  function paint() {
    reveal.value=interaction.reveal;ledger.value=interaction.ledger;
    review.querySelectorAll('[data-revealed-seat],[data-review-proof]').forEach(e=>{
      e.hidden=!!reveal.value&&(e.dataset.revealedSeat??e.dataset.reviewProof)!==reveal.value;
    });
    let count=0;
    payments.forEach(e=>{
      e.hidden=!!ledger.value&&![e.dataset.ledgerFrom,e.dataset.ledgerTo].includes(ledger.value);
      if(!e.hidden)count++;
    });
    const empty=review.querySelector('[data-empty-ledger]');if(empty)empty.hidden=count>0;
    proofButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===interaction.proof)));
    const selected=proofButtons[interaction.proof];
    const ids=selected?.dataset.proofIds.split(' ')||[];
    const matches=cards.filter(card=>{
      const seat=card.closest('[data-revealed-seat]').dataset.revealedSeat;
      const match=seat===selected?.dataset.proofSeat&&ids.includes(card.dataset.revealId||card.dataset.sharedRef);
      card.classList.toggle('proof-linked',match);
      return match;
    });
    feedback.hidden=!selected;
    feedback.textContent=selected?'已高亮 '+matches.length+' 张对应牌'+(matches.some(c=>c.dataset.sharedRef)?'，含共享胡入牌引用':'')+'。':'';
    return matches[0];
  }
  reveal.onchange=()=>{interaction.reveal=reveal.value;interaction.proof=-1;paint();};
  ledger.onchange=()=>{interaction.ledger=ledger.value;paint();};
  proofButtons.forEach((b,i)=>b.onclick=()=>{
    interaction.proof=interaction.proof===i?-1:i;
    const match=paint();
    if(match)match.scrollIntoView({block:'nearest',inline:'nearest'});
  });
  paint();
}
module.exports={renderReview,wireReview};