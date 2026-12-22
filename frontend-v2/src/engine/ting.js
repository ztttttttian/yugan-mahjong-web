'use strict';
const {TILES,countsOf,name}=require('./tiles'),{RULES}=require('./config');
const {evaluateHand,validateMelds}=require('./hu');
const cache=new Map();
function waitingTiles(input){
 const {hand}=input,melds=input.melds||[],rules=input.rules||RULES;
 if(!Array.isArray(hand)||hand.length!==13-3*melds.length||!validateMelds(melds,rules))return [];
 const all=hand.concat(melds.flatMap(m=>m.tiles)),used=new Set(all);
 if(used.size!==all.length||countsOf(all).some(n=>n>4))return [];
 const key=JSON.stringify([hand.slice().sort(),melds.map(m=>[m.kind,m.tiles.slice().sort()]),input.baoType,rules.dragonChow,rules.dragonSequence,rules.windChow,rules.windSequence,rules.sevenPairs]);
 if(cache.has(key))return cache.get(key);
 const result=[];
 for(let type=0;type<34;type++){const extra=TILES.find(t=>t.type===type&&!used.has(t.id));if(!extra)continue;const candidates=evaluateHand({...input,hand:hand.concat(extra.id),melds,rules});if(candidates.length)result.push({type,label:name(type),candidates});}
 if(cache.size>=256)cache.clear();cache.set(key,result);return result;
}
module.exports={waitingTiles};
