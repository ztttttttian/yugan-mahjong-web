import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
export const api=require('../src/adapters/legacy-entry.cjs');
export const {fixture,ids}=require('../../tests/helpers.js');
export const game=api.game;
export const windHand=[0,1,2,5,5,5,11,11,28,29];
export const chowHand=[1,2,5,5,6,8,9,11,13,16,17,28,29];
export const act=(s,type,seat,p={})=>{const r=game.dispatch(s,game.makeAction(s,type,seat,p));assert.equal(r.ok,true,r.error);return r.state;};
export function response({owned=chowHand,incoming=27,bao=21,from=3,melds=[],profile='latest'}={}){
 const hands=[owned,[],[],[]];hands[from]=[incoming];
 let state=fixture({currentSeat:from,bao,hands,melds});
 if(profile==='dragon')state=act(state,'ADOPT_DRAGON_RULES',null);
 if(profile==='latest')state=game.adoptRules(state);
 state=act(state,'DISCARD',from,{tileId:state.players[from].hand.find(id=>api.tile(id).type===incoming)});
 for(const seat of [1,2,3].filter(seat=>seat!==from))state=act(state,'RESPOND',seat,game.legalActions(state,seat).find(a=>a.choice==='PASS'));
 return state;
}
export function windHu(profile='latest'){
 return response({owned:windHand,melds:[{seat:0,kind:'CHOW',types:[12,13,14],fromSeat:3}],profile});
}
