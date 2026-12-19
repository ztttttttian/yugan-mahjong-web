import {createRequire} from 'node:module';
import {project,presentationBatches} from '../src/adapters/engine-presentation.js';
import {roundReview} from '../src/adapters/round-review.js';
import {publicCard,faceOfType} from '../src/adapters/public-events.js';
const require=createRequire(import.meta.url);export const api=require('../src/adapters/legacy-entry.cjs');
const seatKeys=new Set(['seat','fromSeat','toSeat','ownerSeat','dealer','currentSeat','nextDealer','rollerSeat','targetSeat','discarder','from','to']);
const ordered=new Set(['players','initialNames','roundStartScores','delta']);
export function perspective(state,viewer){
 const relative=seat=>Number.isInteger(seat)&&seat>=0&&seat<4?(seat-viewer+4)%4:seat;
 function copy(value,key=''){
  if(['factors','rules','initialRules'].includes(key))return structuredClone(value);
  if(Array.isArray(value)){
   if(key==='winners'||key==='winBy')return value.map(relative);
   const source=ordered.has(key)&&value.length===4?Array.from({length:4},(_,seat)=>value[(seat+viewer)%4]):value;
   return source.map(item=>copy(item));
  }
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([field,item])=>[field,copy(item,field)]));
  return seatKeys.has(key)?relative(value):value;
 }
 return copy(state);
}
export function seatView(state,seat,sorted=true){const rotated=perspective(state,seat);return{state:rotated,view:api.buildView(rotated,sorted)};}
function feedback(previous,next,viewer){
 return api.publicFeedback(previous,next).map(event=>{
  const result={...event};
  if(['DRAW','DRAW_BAO'].includes(event.type)){
   delete result.tileId;
   if(event.seat===viewer&&next.lastDraw){result.tileId=next.lastDraw.tileId;result.type=api.tile(result.tileId).type===next.baoType?'DRAW_BAO':'DRAW';}
   else result.type='DRAW';
  }
  if(event.type==='CONCEALED_KONG'){
   delete result.meldId;delete result.fromSeat;delete result.claimedId;
   if(event.seat===viewer){const meld=next.players[viewer].melds.find(m=>m.kind==='CONCEALED_KONG'&&!previous.players[viewer].melds.some(old=>old.id===m.id));if(meld)Object.assign(result,{meldId:meld.id,fromSeat:meld.fromSeat,claimedId:meld.claimedId});}
  }
  for(const key of ['seat','fromSeat'])if(Number.isInteger(result[key]))result[key]=(result[key]-viewer+4)%4;
  return result;
 });
}
export function packet(state,seat,options,previous=null){
 const rotated=perspective(state,seat),view=api.buildView(rotated,options.sorted),winds=Array.from({length:4},(_,i)=>['东','南','西','北'][(i+seat)%4]),snapshot={...project(rotated,view),winds};
 const current={snapshot,handOrder:rotated.players[0].hand.slice(),revision:state.revision,phase:view.phase,status:view.status,paused:state.paused,
  waits:(view.waits??[]).map(wait=>({type:wait.type,face:faceOfType(wait.type),label:wait.type===33?'白板':wait.label,base:wait.candidates[0].base,patterns:[...new Set(wait.candidates.map(c=>c.label))]})),
  actions:[...view.groups].map(([type,items])=>({type,choices:items.map(({key,label,cards})=>({key,label,cards:cards.map(publicCard)}))})),
  review:roundReview(rotated,view),algorithm:options.algorithm,difficulty:options.difficulty,speed:options.speed,sorted:options.sorted};
 let batches=[];
 if(previous&&previous.roundId===state.roundId){const before=perspective(previous,seat),adapter={...api,publicFeedback:()=>feedback(previous,state,seat)};batches=presentationBatches(adapter,before,rotated,options).batches;}
 return{current,batches:batches.map(batch=>({...batch,snapshot:{...batch.snapshot,winds}})),reset:!previous||previous.roundId!==state.roundId};
}
