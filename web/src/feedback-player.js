'use strict';

const {escape:esc}=require('./tiles');
const INTROS=new Set(['OPEN','SHUFFLE','DEAL']);
const SHORT=new Set(['DRAW','DISCARD']);
const DURATIONS={OPEN:540,SHUFFLE:420,DEAL:560,DRAW:300,DISCARD:330,DRAW_BAO:1450,HU:1080,SETTLE:0};
const angle=[0,90,180,-90];

function rect(node,table) {
  if(!node||!table)return null;
  const r=node.getBoundingClientRect(),t=table.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  return {x:r.left-t.left+r.width/2,y:r.top-t.top+r.height/2,w:r.width,h:r.height};
}
const seatRack=seat=>'[data-rack-seat="'+seat+'"]';
function publicNode(table,key,id) {
  return id?table?.querySelector('[data-'+key+'="'+CSS.escape(id)+'"]'):null;
}
function captureSources(events,table) {
  return events.map(event=>{
    const {seat,type,tileId,fromSeat,claimedId}=event;
    let source=null;
    if(type==='DISCARD')source=seat===0?publicNode(table,'hand-id',tileId):null;
    if(claimedId&&fromSeat!==undefined)source=publicNode(table,'discard-id',claimedId);
    return {event,source:rect(source||table?.querySelector(seatRack(fromSeat??seat)),table)};
  });
}

class FeedbackPlayer {
  constructor(layer,onStart) {
    this.layer=layer;this.onStart=onStart;
    this.queue=[];this.current=null;this.timer=null;
    this.motion=true;this.skipped=false;
  }
  get events() {return this.current?[this.current.event]:[];}
  attach(table) {
    this.table=table;
    if(!table){this.layer.hidden=true;return;}
    const r=table.getBoundingClientRect();
    const style=this.layer.style;
    style.left=r.left+'px';style.top=r.top+'px';style.width=r.width+'px';style.height=r.height+'px';
    this.layer.hidden=false;
  }
  setMotion(enabled) {
    if(this.motion===enabled)return;
    this.motion=enabled;
    this.layer.classList.toggle('no-motion',!enabled);
    if(!enabled)this.layer.querySelectorAll('.fx-flight').forEach(node=>node.remove());
  }
  enqueue(item) {
    if(!this.table||this.skipped&&INTROS.has(item.event.type))return;
    if(this.queue.length>=12) {
      const expendable=this.queue.findIndex(x=>SHORT.has(x.event.type));
      if(expendable>=0)this.queue.splice(expendable,1);
      else this.queue.shift();
    }
    this.queue.push(item);this.advance();
  }
  advance() {
    if(this.current||!this.queue.length)return;
    const item=this.queue.shift();
    this.current=item;
    const {event}=item;
    const {type,kind,seat,label}=event;
    this.onStart(event);
    const actor=seat===null?'':this.table.querySelector('.p'+seat+' .player-name')?.textContent;
    const position=INTROS.has(type)||seat===null?'fx-center':'fx'+seat;
    const notice=SHORT.has(type)?' fx-short':'';
    this.layer.innerHTML=type==='SETTLE'?'':'<div class="action-effect effect-'+kind.toLowerCase()+' '+position+notice+'" data-effect-kind="'+kind+
      '" data-feedback-type="'+type+'" data-effect-seat="'+(seat??'')+'" role="status"><strong>'+esc(label)+
      '</strong>'+(actor?'<small>'+esc(actor)+'</small>':'')+'</div>';
    if(this.motion&&type!=='SETTLE')this.animate(item);
    this.timer=setTimeout(()=>{
      if(this.current!==item)return;
      this.current=null;this.layer.replaceChildren();this.advance();
    },DURATIONS[type]??740);
  }
  animate({event,source}) {
    const {type,seat,tileId,meldId,claimedId,fromSeat}=event;
    const table=this.table;
    const center=rect(table.querySelector('.center-bao'),table);
    const bank=center?{...center,y:center.y-74}:null;
    if(type==='DEAL') {
      for(let i=0;i<4;i++) {
        const end=rect(table.querySelector(seatRack(i)),table);
        if(end)this.fly(null,bank,end,angle[i],i*55);
      }
    } else if(type==='DRAW'||type==='DRAW_BAO') {
      const target=seat===0?publicNode(table,'hand-id',tileId):table.querySelector(seatRack(seat)+' .tile-back:last-child');
      const end=rect(target||table.querySelector(seatRack(seat)),table);
      if(end)this.fly(seat===0?target:null,bank,end,angle[seat]);
    } else if(type==='DISCARD') {
      const target=publicNode(table,'discard-id',tileId);
      if(target)this.fly(target,source,rect(target,table),angle[seat]);
    } else if(meldId) {
      const meld=publicNode(table,'meld-id',meldId);
      const claimed=publicNode(meld,'meld-card',claimedId);
      if(claimed)this.fly(claimed,source,rect(claimed,table),angle[seat],0,angle[fromSeat]);
      if(meld) {
        const r=rect(meld,table);
        this.fly(null,r,r,angle[seat],55,angle[seat],true);
      }
    }
  }
  fly(face,from,to,rotation,delay=0,startRotation=0,group=false) {
    if(!from||!to)return;
    const ghost=document.createElement('div');
    ghost.className='fx-flight'+(group?' fx-group':'')+(face?.dataset.discardId?' fx-flat':'');
    ghost.setAttribute('aria-hidden','true');
    if(face) {
      const img=face.querySelector('img');
      if(img){const copy=img.cloneNode();copy.removeAttribute('title');ghost.append(copy);}
    } else if(!group)ghost.classList.add('fx-back');
    const sideways=!group&&Math.abs(rotation)===90;
    ghost.style.width=(group?to.w:Math.min(66,sideways?to.h:to.w))+'px';
    ghost.style.height=(group?to.h:Math.min(86,sideways?to.w:to.h))+'px';
    ghost.style.left=to.x+'px';ghost.style.top=to.y+'px';
    this.layer.append(ghost);
    const transform=(x,y,r,s,tilt=0)=>'translate(calc(-50% + '+x+'px),calc(-50% + '+y+'px)) rotate('+r+'deg) perspective(180px) rotateX('+tilt+'deg) scale('+s+')';
    ghost.animate([
      {transform:transform(from.x-to.x,from.y-to.y,group?0:startRotation,group?.65:.78),opacity:.85},
      ...(ghost.classList.contains('fx-flat')?[{transform:transform((from.x-to.x)*.35,(from.y-to.y)*.35-12,rotation,.92,24),opacity:1,offset:.51}]:[]),
      {transform:transform(0,0,group?0:rotation,1),opacity:1,offset:.77},
      {transform:transform(0,0,group?0:rotation,1),opacity:0}
    ],{duration:300,delay,easing:'cubic-bezier(.18,.72,.22,1)',fill:'both'});
  }
  skipOpening() {
    this.skipped=true;this.queue=this.queue.filter(item=>!INTROS.has(item.event.type));
    if(this.current&&INTROS.has(this.current.event.type)) {
      clearTimeout(this.timer);this.current=null;this.layer.replaceChildren();this.advance();
    }
  }
  clear() {
    clearTimeout(this.timer);this.current=null;this.queue.length=0;
    this.layer.replaceChildren();
  }
  reset() {this.clear();this.skipped=false;}
}
module.exports={FeedbackPlayer,captureSources};