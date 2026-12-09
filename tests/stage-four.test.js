'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('../web/src/engine/game');
const {rankDiscards,visibleCounts,chooseAction}=require('../web/src/engine/ai');
const {buildView}=require('../web/src/view-model');
const {renderReview}=require('../web/src/review');
const {table,send,createScenario}=require('../web/src/scenarios');
const {visibleAdviceView,evaluateAdvice,AdviceWorker}=require('../web/src/advice');
const {EXAMPLES,SEQUENCES,isSequence,teachingExample,effectiveExample,huExample,responseExample,baseScore}=require('../web/src/teaching');
const {ChineseVoice}=require('../web/src/voice');
const {fixture,act,claimFixture}=require('./helpers');

function assertRanking(state) {
  const before=JSON.stringify(state),view=visibleAdviceView(state);
  const result=evaluateAdvice(view);
  const directly=rankDiscards(view.hand.map(c=>c.id),view.players[0].melds,view,visibleCounts(view));
  assert.deepEqual(result.rows,directly);
  assert.ok(result.rows.every(candidate=>view.legal.some(a=>a.type==='DISCARD'&&a.tileId===candidate.tileId)));
  assert.equal(JSON.stringify(state),before);
  return result;
}
test('三种教学场景合法并与直接评分一致；进张按牌种和张数分别计数',()=>{
  assert.deepEqual(EXAMPLES.map((x,i)=>{
    const state=table([x.types,[],[],[]],0,x.bao);
    game.assertState(state);
    const actual=assertRanking(state);
    const data=teachingExample(i);
    assert.deepEqual(data.rows,actual.rows);
    return [actual.rows[0].type,actual.rows[0].shanten,actual.rows[0].effective];
  }),[[18,1,16],[27,0,7],[27,0,12]]);
  const waits=effectiveExample(teachingExample(1));
  assert.equal(waits.kinds.length,2);assert.equal(waits.total,7);assert.equal(waits.row.effective,waits.total);
  assert.equal(baseScore(2,10),-193);
});
test('教学案例使用规则函数处理有效顺子、胡牌证据和已裁决的吃牌',()=>{
  assert.deepEqual(SEQUENCES.map(isSequence),[true,false,true,false,false,false]);
  assert.ok(huExample(0).result);
  assert.equal(huExample(1).result,null);
  assert.deepEqual(huExample(2).result.substitutions.map(({fromType,toType})=>[fromType,toType]),[[33,2]]);
  assert.equal(responseExample().interim,0);
  assert.equal(responseExample().final,true);
});
test('牌桌提示输入只含自己的手牌和公开牌，对手暗杠无牌种和实体',()=>{
  const state=fixture({melds:[{seat:1,kind:'CONCEALED_KONG',types:[3,3,3,3]}]});
  const view=visibleAdviceView(state);
  assert.deepEqual(view.players[1].melds,[{kind:'CONCEALED_KONG',tiles:[]}]);
  assert.equal(visibleCounts(view)[3],0);
  assert.ok(!Object.hasOwn(view,'wall')&&!Object.hasOwn(view,'rng')&&!Object.hasOwn(view,'lastDraw'));
  const encoded=JSON.stringify(view);
  assert.ok(state.players.slice(1).every(p=>p.hand.every(id=>!encoded.includes(id))));
  assert.ok(state.wall.every(id=>!encoded.includes(id)));
  assertRanking(state);
});
test('摸入、吃、碰、补牌后重新评分；响应采用真实策略且不推进牌局',()=>{
  const response=createScenario('chow'),view=visibleAdviceView(response),before=JSON.stringify(response);
  assert.equal(evaluateAdvice(view).suggestion,chooseAction(view,{difficulty:'challenge'}).choice);
  assert.equal(JSON.stringify(response),before);
  let state=fixture({phase:'DRAW'});
  assert.equal(evaluateAdvice(visibleAdviceView(state)).rows.length,0);
  state=act(state,'DRAW',null);
  assert.ok(assertRanking(state).rows.length>0);
  for(const action of ['CHOW','PONG'])assert.ok(assertRanking(claimFixture(0,action)).rows.length>0);
  state=fixture({hands:[[6,6,6,6],[],[],[]]});
  const kong=game.legalActions(state,0).find(a=>a.type==='KONG');
  state=act(state,'KONG',0,kong);
  assert.equal(evaluateAdvice(visibleAdviceView(state)).rows.length,0);
  state=act(state,'SUPPLEMENT',null);
  assert.ok(assertRanking(state).rows.length>0);
});
test('同版本不重复提交，过期 Worker 结果无效且清理时销毁实例',()=>{
  const workers=[];let prepares=0,changes=0;
  const advice=new AdviceWorker(()=>changes++,()=>{
    const worker={messages:[],postMessage(message){this.messages.push(message);},terminate(){this.terminated=true;}};
    workers.push(worker);return worker;
  });
  const request=key=>advice.request(key,()=>{prepares++;return {key};});
  request('round:1');request('round:1');request('round:2');request('round:3');
  assert.equal(prepares,3);const first=workers[0];
  first.onmessage({data:{id:first.messages[0].id,result:{rows:['old']}}});
  assert.equal(changes,0);assert.equal(first.messages[1].key,'round:3');
  first.onmessage({data:{id:first.messages[1].id,result:{rows:['current']}}});
  assert.equal(changes,1);assert.deepEqual(advice.result.rows,['current']);
  advice.clear();assert.equal(first.terminated,true);
  request('round:4');first.onmessage({data:{id:advice.id,result:{rows:['stale']}}});
  assert.equal(advice.result,null);advice.clear();
});
test('结算共享胡入牌仅作引用，宝牌映射及账本交易指向实有实体和座位',()=>{
  const triple=createScenario('review');
  const {review}=buildView(triple);
  const shared=review.winningCard.id;
  const html=renderReview.call({mode:'replay'},buildView(triple));
  assert.equal((html.match(new RegExp('data-shared-ref="'+shared+'"','g'))||[]).length,3);
  assert.ok(!html.includes('data-reveal-id="'+shared+'"'));
  assert.ok(html.includes('data-action="next" disabled'));
  const net=review.players.map(p=>review.lines.reduce((sum,l)=>sum+(l.toSeat===p.seat?l.amount:0)-(l.fromSeat===p.seat?l.amount:0),0));
  assert.deepEqual(net,triple.settlement.delta);
  const scene=huExample(2);
  const state=send(table([scene.types,[],[],[]],0,33),'HU',0);
  const wild=buildView(state).review.details[0].substitutions[0];
  const proof=renderReview.call({mode:'normal'},buildView(state));
  assert.ok(proof.includes('data-reveal-id="'+wild.tileId+'"'));
  assert.ok(proof.includes('data-proof-ids="'+wild.tileId+'"'));
});
test('本地语音先于系统音色播放、失败时降级、清理后旧回调失效',async()=>{
  const media={played:0,paused:0,play(){this.played++;return Promise.resolve();},pause(){this.paused++;}};
  const synth={getVoices:()=>[{lang:'zh-CN',localService:true}],addEventListener(){},speak(u){this.last=u;},cancel(){this.cancelled=true;}};
  const voice=new ChineseVoice(synth,class{constructor(text){this.text=text;}},{'吃':'clip.wav'},()=>media);
  assert.equal(voice.speak('吃',0),false);
  assert.equal(voice.speak('吃，杠',.37),true);
  assert.equal(media.volume,.37);assert.equal(media.played,1);assert.equal(synth.last,undefined);
  media.onerror();assert.equal(synth.last.text,'吃');synth.last.onend();assert.equal(synth.last.text,'杠');
  voice.clear();assert.equal(synth.cancelled,true);assert.equal(voice.queue.length,0);
  voice.speak('吃',.6);const stale=media.onended;voice.clear();stale();
  assert.equal(voice.current,null);
});

test('同一实体可同时呈现推荐、宝牌、摸入和选牌状态',()=>{
  const {tileHTML,faceOfType}=require('../web/src/tiles');
  const html=tileHTML(faceOfType(33),{bao:true,drawn:true,selected:true,recommended:true,hand:true,button:true});
  for(const value of ['recommended-tile','bao-seal','drawn','aria-pressed="true"','advice-seal'])assert.ok(html.includes(value));
});
