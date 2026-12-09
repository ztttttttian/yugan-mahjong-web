'use strict';
const game=require('./engine/game');
const {rankDiscards,visibleCounts,chooseAction}=require('./engine/ai');

const MODES=[['off','关闭提示'],['simple','简洁提示'],['detail','详细提示']];
const ACTION_NAMES={HU:'胡',CHOW:'吃',PONG:'碰',KONG:'杠',PASS:'过',REVEAL_FOUR:'亮四宝'};
function visibleAdviceView(state,seat=0) {
  const view=game.getPlayerView(state,seat);
  const {roundId,revision,seat:viewSeat,paused,baoType,indicator,hand,legal,wallRemaining}=view;
  return {roundId,revision,seat:viewSeat,paused,baoType,indicator,hand,legal,wallRemaining,
    discards:view.discards.filter(d=>d.active).map(d=>({id:d.id,active:true})),players:view.players.map(p=>({
    seat:p.seat,flyCount:p.seat===seat?p.flyCount:0,
    melds:p.melds.map(m=>({kind:m.kind,tiles:p.seat!==seat&&m.kind==='CONCEALED_KONG'?[]:m.tiles}))
  }))};
}
function rank(view) {
  const allowed=new Set(view.legal.filter(x=>x.type==='DISCARD').map(x=>x.tileId));
  if(!allowed.size)return [];
  const ids=view.hand.map(c=>c.id);
  const representative=new Map(view.hand.filter(c=>allowed.has(c.id)).map(c=>[c.type,c.id]));
  return rankDiscards(ids,view.players[view.seat].melds,view,visibleCounts(view)).filter(x=>representative.has(x.type)).map(x=>allowed.has(x.tileId)?x:{...x,tileId:representative.get(x.type)});
}
function evaluateAdvice(view,difficulty='challenge') {
  const started=performance.now();
  const rows=rank(view);
  const action=(!rows.length||view.legal.some(a=>a.type==='KONG'||a.type==='HU'||a.type==='REVEAL_FOUR'))?chooseAction(view,{difficulty}):null;
  const response=action?.type==='DISCARD'?null:action;
  return {rows,suggestion:response?(response.choice||response.type):null,canHu:view.legal.some(a=>a.type==='HU'||a.choice==='HU'),elapsed:performance.now()-started};
}

class AdviceWorker {
  constructor(change,create=()=>new Worker('./advice-worker.js')) {
    this.change=change;this.create=create;this.key=null;this.result=null;this.id=0;this.busy=false;
  }
  request(key,prepare) {
    if(key===this.key)return;
    this.key=key;this.result=null;this.id++;
    this.pending=key?{id:this.id,...prepare()}:null;
    this.pump();
  }
  pump() {
    if(!this.pending||this.busy)return;
    const message=this.pending;
    this.pending=null;
    try {
      if(!this.worker) {
        const worker=this.create();
        this.worker=worker;
        worker.onmessage=event=>{
          if(this.worker!==worker)return;
          this.busy=false;
          if(event.data.id===this.id&&this.key){this.result=event.data.result||{error:true};this.change();}
          this.pump();
        };
        worker.onerror=()=>{
          if(this.worker!==worker)return;
          worker.terminate();this.worker=null;this.busy=false;
          if(this.key){this.pending=null;this.result={error:true};this.change();}
        };
      }
      this.busy=true;
      this.worker.postMessage(message);
    } catch {
      this.worker?.terminate();this.worker=null;this.busy=false;
      // Resolve out of render, which may be the caller of request.
      const id=message.id;
      queueMicrotask(()=>{if(this.id===id&&this.key){this.result={error:true};this.change();}});
    }
  }
  clear() {
    this.worker?.terminate();this.worker=null;this.busy=false;
    this.key=null;this.pending=null;this.result=null;this.id++;
  }
}
module.exports={MODES,ACTION_NAMES,visibleAdviceView,rank,evaluateAdvice,AdviceWorker};
