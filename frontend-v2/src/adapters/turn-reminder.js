import {createSessionClock} from './session-clock.js';

// Count only the time during which this human discard turn is available.
export function createTurnReminder({notify,cancel=()=>{},timers,delay=10000}) {
 const clock=createSessionClock(timers);
 let key=null,ticket=null,blocked=true,disposed=false,fired=false;
 function update({roundId,revision,canDiscard,blocked:nextBlocked=false}) {
  if(disposed)return;
  const next=canDiscard?JSON.stringify([roundId,revision]):null;
  clock.hold('unavailable',true);
  if(next!==key){
   clock.clearTimer(ticket);ticket=null;cancel();key=next;fired=false;
   if(key){
    const expected=key;
    ticket=clock.setTimer(()=>{
     ticket=null;
     if(disposed||key!==expected||fired)return;
     fired=true;notify(roundId,revision);
    },delay);
   }
  }else if(nextBlocked&&!blocked)cancel();
  blocked=nextBlocked;
  clock.hold('unavailable',blocked);
 }
 return {update,dispose(){if(disposed)return;disposed=true;clock.dispose();ticket=null;key=null;cancel();},
  inspect:()=>({key,pending:Boolean(ticket),fired,blocked})};
}
