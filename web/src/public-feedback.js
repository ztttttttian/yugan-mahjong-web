'use strict';

const {dispatch}=require('./engine/game');
const {tile}=require('./engine/tiles');

const LABELS={OPEN:'开局',SHUFFLE:'洗牌',DEAL:'发牌',DRAW:'摸牌',DRAW_BAO:'摸到宝',DISCARD:'出牌',
  FLY_BAO:'飞宝',CHOW:'吃',PONG:'碰',EXPOSED_KONG:'明杠',CONCEALED_KONG:'暗杠',ADDED_KONG:'补杠',
  HU:'胡',FOUR_BAO:'亮四宝',DRAWN:'流局',SETTLE:'结算'};
const SPOKEN={CHOW:'吃',PONG:'碰',EXPOSED_KONG:'杠',CONCEALED_KONG:'杠',ADDED_KONG:'杠',
  HU:'胡了',FLY_BAO:'飞宝',FOUR_BAO:'四宝',DRAWN:'流局'};
function event(state,action,type,seat=null,extra={}) {
  return {eventId:action.actionId+':'+type+':'+seat,roundId:state.roundId,revision:state.revision,
    type,kind:type.endsWith('_KONG')?'KONG':type,seat,label:LABELS[type],voice:SPOKEN[type],...extra};
}
function openingEvent(state,action={actionId:state.roundId+':mount'}) {
  return event(state,action,'OPEN',state.dealer);
}
function confirmed(previous,next,action) {
  const batch=[];
  const add=(type,seat=null,extra)=>batch.push(event(next,action,type,seat,extra));
  if(action.type==='NEXT_ROUND')return [openingEvent(next,action)];
  if(action.type==='DEAL'&&!previous.dealt&&next.dealt) {
    add('SHUFFLE');
    add('DEAL',next.dealer);
  }
  if(['DRAW','SUPPLEMENT'].includes(action.type)&&next.lastDraw) {
    const draw=next.lastDraw;
    const own=draw.seat===0;
    add(own&&tile(draw.tileId).type===next.baoType?'DRAW_BAO':'DRAW',draw.seat,own?{tileId:draw.tileId}:undefined);
  }
  if(action.type==='DISCARD') {
    const discard=next.discards.at(-1);
    if(discard?.id===action.tileId&&discard.seat===action.seat) {
      const data={tileId:discard.id,discardId:discard.eventId};
      add('DISCARD',discard.seat,data);
      if(tile(discard.id).type===next.baoType)add('FLY_BAO',discard.seat,data);
    }
  }
  if(action.type==='RESPOND'||action.type==='KONG') {
    next.players.forEach((player,seat)=>{
      for(const meld of player.melds) {
        if(previous.players[seat].melds.some(old=>old.id===meld.id&&old.kind===meld.kind))continue;
        if(!Object.hasOwn(LABELS,meld.kind))continue;
        const data=meld.kind==='CONCEALED_KONG'&&seat!==0?{}:
          {meldId:meld.id,fromSeat:meld.fromSeat,claimedId:meld.claimedId};
        add(meld.kind,seat,data);
      }
    });
  }
  if(action.type==='REVEAL_FOUR'&&next.players[action.seat].fourBaoRevealed&&!previous.players[action.seat].fourBaoRevealed)
    add('FOUR_BAO',action.seat);
  if(!previous.settlement&&next.settlement) {
    if(next.settlement.kind==='win')next.settlement.winners.forEach(seat=>add('HU',seat,next.settlement.selfDraw?{label:'自摸',voice:'自摸'}:undefined));
    else add('DRAWN');
    add('SETTLE');
  }
  return batch;
}

// Reapply only the already accepted suffix through the existing deterministic engine.
// If the suffix cannot be verified, suppress feedback instead of guessing intermediate results.
function publicFeedback(previous,next) {
  if(!previous||next.revision<=previous.revision||next.revision-previous.revision>32)return [];
  const actions=next.actionLog.slice(previous.revision,next.revision);
  let cursor=previous;
  const batch=[];
  for(const action of actions) {
    const result=dispatch(cursor,action);
    if(!result.ok)return [];
    batch.push(...confirmed(cursor,result.state,action));
    cursor=result.state;
  }
  if(cursor.revision!==next.revision||JSON.stringify(cursor)!==JSON.stringify(next))return [];
  return batch;
}

class FeedbackConsumer {
  constructor(consume) {this.consume=consume;this.reset();}
  reset() {this.round=null;this.seen=new Set();this.revision=-1;}
  accept(events) {
    for(const event of events) {
      if(!event?.eventId||event.revision<this.revision)continue;
      if(event.roundId!==this.round) {
        this.seen.clear();
        this.round=event.roundId;
      }
      if(this.seen.has(event.eventId))continue;
      this.seen.add(event.eventId);
      this.revision=event.revision;
      if(this.seen.size>128)this.seen.delete(this.seen.values().next().value);
      this.consume(event);
    }
  }
}
module.exports={publicFeedback,openingEvent,FeedbackConsumer};