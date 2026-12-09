'use strict';
const {TILES,tile,countsOf,isSequence}=require('./engine/tiles');
const {evaluateHand}=require('./engine/hu');
const {routeShanten,visibleCounts}=require('./engine/ai');
const {table,send,createScenario}=require('./scenarios');
const {visibleAdviceView,evaluateAdvice}=require('./advice');
const game=require('./engine/game');

const EXAMPLES=[
  {id:'normal',title:'普通牌型',types:[0,1,2,4,5,9,10,11,18,19,21,27,27,29],bao:33},
  {id:'ready',title:'弃牌后可听',types:[0,1,2,3,4,5,9,10,11,18,19,20,27,30],bao:33},
  {id:'bao',title:'持有宝牌',types:[0,1,2,3,4,5,9,10,11,18,19,19,27,33],bao:33}
];
const SEQUENCES=[[5,6,7],[5,6,8],[6,7,8],[0,10,20],[27,28,29],[27,27,27]];
function teachingExample(index) {
  const example=EXAMPLES[index];
  if(!example)return null;
  const state=table([example.types,[],[],[]],0,example.bao);
  const view=visibleAdviceView(state);
  return {...example,view,...evaluateAdvice(view)};
}
function ids(types) {
  const selected=new Set();
  return types.map(type=>{
    const entry=TILES.find(t=>t.type===type&&!selected.has(t.id));
    if(!entry)throw Error('超过四张同牌');
    selected.add(entry.id);
    return entry.id;
  });
}
function huExample(index) {
  const types=[0,1,2,3,4,index===2?33:index===1?7:5,9,10,11,18,19,20,27,27];
  const hand=ids(types);
  return {types,result:evaluateHand({hand,melds:[],baoType:33})[0]||null};
}
function responseExample() {
  const s=createScenario('chow');
  const start=game.legalActions(s,0).filter(a=>a.choice==='CHOW');
  let next=send(s,'RESPOND',0,start[0]);
  const interim=next.players[0].melds.length;
  const pass=game.legalActions(next,2).find(a=>a.choice==='PASS');
  if(pass)next=send(next,'RESPOND',2,pass);
  return {types:start[0].tileIds.concat(start[0].targetId).map(id=>tile(id).type),interim,
    final:next.players[0].melds.some(m=>m.kind==='CHOW')};
}
function effectiveExample({view,rows}) {
  const row=rows.find(x=>x.shanten===0);
  if(!row)return null;
  const hand=view.hand.map(c=>c.id).filter(id=>id!==row.tileId);
  const melds=view.players[view.seat].melds;
  const counts=visibleCounts(view);
  const held=new Set(hand.concat(melds.flatMap(m=>m.tiles)));
  const kinds=[];
  for(let type=0;type<34;type++) {
    const available=Math.max(0,4-counts[type]);
    const extra=TILES.find(t=>t.type===type&&!held.has(t.id));
    if(available&&extra&&evaluateHand({hand:hand.concat(extra.id),melds,baoType:view.baoType}).length)
      kinds.push({type,available});
  }
  return {row,kinds,total:kinds.reduce((sum,k)=>sum+k.available,0)};
}
function baoEstimate(example) {
  const held=example.view.hand.map(c=>c.id).filter(id=>id!==example.rows[0].tileId);
  const counts=countsOf(held);
  return [routeShanten(counts,[],example.bao).best,routeShanten(counts,[],null).best];
}
const baseScore=(shanten,effective)=>-100*shanten+.7*effective;
module.exports={EXAMPLES,SEQUENCES,isSequence,teachingExample,huExample,responseExample,effectiveExample,baoEstimate,baseScore};
