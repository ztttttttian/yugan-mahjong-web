import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
export const api=require('../src/adapters/legacy-entry.cjs');
export const {game}=api;
const {fixture,THREE_READY}=require('../../tests/helpers.js');
const complete=[0,1,2,9,10,11,18,19,20,27,27,27,28,28];
export function act(state,type,seat,payload={}){
 const result=game.dispatch(state,game.makeAction(state,type,seat,payload));
 assert.equal(result.ok,true,result.error);return result.state;
}
function prepare(state,profile){
 state=act(state,'ADOPT_DRAGON_RULES',null);
 state=act(state,'ADOPT_WIND_RULES',null);
 return profile==='wind'?state:game.adoptRules(state);
}
function answer(state,winners){
 const from=state.response.fromSeat;
 for(let offset=1;offset<4;offset++){
  const seat=(from+offset)%4,choice=winners.includes(seat)?'HU':'PASS';
  const option=game.legalActions(state,seat).find(action=>action.choice===choice);
  assert.ok(option,'Expected '+choice+' for seat '+seat);
  state=act(state,'RESPOND',seat,option);
 }
 return state;
}
export function selfDraw(dealer,winner,profile){
 const hands=[[],[],[],[]];hands[winner]=complete;
 return act(prepare(fixture({dealer,currentSeat:winner,hands,bao:33}),profile),'HU',winner);
}
export function discardWin(dealer,winner,from,profile){
 const hands=[[],[],[],[]];hands[winner]=complete.slice(0,-1);hands[from]=[28];
 let state=prepare(fixture({dealer,currentSeat:from,hands,bao:33}),profile);
 const tileId=state.players[from].hand.find(id=>api.tile(id).type===28);
 state=act(state,'DISCARD',from,{tileId});return answer(state,[winner]);
}
export function tripleWin(dealer,from,profile){
 const hands=[[],[],[],[]],winners=[0,1,2,3].filter(seat=>seat!==from);
 hands[from]=[30];winners.forEach((seat,index)=>hands[seat]=THREE_READY[index]);
 let state=prepare(fixture({dealer,currentSeat:from,hands,bao:33}),profile);
 const tileId=state.players[from].hand.find(id=>api.tile(id).type===30);
 state=act(state,'DISCARD',from,{tileId});return answer(state,winners);
}
export function drawn(dealer,kind='DRAW',profile){
 let state=prepare(fixture({dealer,currentSeat:(dealer+1)%4,phase:kind,bao:33}),profile);
 for(const id of state.wall.splice(0))state.discards.push({id,seat:0,active:true,eventId:'empty:'+ ++state.eventSequence,claimedBy:null,winBy:[]});
 return act(state,kind,null);
}
