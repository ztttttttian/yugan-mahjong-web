import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { decideAction } from '../src/ai/index.js';
import { algorithms } from '../src/ai/catalog.js';
import { actionKey, context, afterAction, draw, discard, materialize, discards } from '../src/ai/common.js';
import { random } from '../src/ai/random.js';
import { features, FEATURE_SIZE } from '../src/ai/features.js';
import { forward } from '../src/ai/network.js';
import model from '../src/ai/neural-model.js';
import { dataset } from '../scripts/train-ai-modular.mjs';
import { createAIClient } from '../src/ai/client.js';
import { createLiveSession } from '../src/adapters/live-session.js';
import { gameOptions,createGameStorage } from '../src/adapters/game-storage.js';
import { seal,validDecisions } from '../src/replay/archive.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs');
const {fixture}=require('../../tests/helpers.js');
const {game}=api;
function act(state, type, seat, payload) {
  const result = game.dispatch(state, game.makeAction(state, type, seat, payload));
  assert.equal(result.ok, true, result.error);
  return result.state;
}
const modes=algorithms.map(a=>a.value);
const searchOptions={difficulty:'challenge',iterations:64,horizon:3,budgetMs:Infinity};
function boot(seed='algorithm-smoke') {
  let s=game.createGame({seed,sessionId:seed});
  for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])s=act(s,type,null);
  return s;
}
function deepFreeze(value){if(value&&typeof value==='object'){Object.freeze(value);for(const item of Object.values(value))deepFreeze(item);}return value;}
const visible=()=>{const s=boot();return game.getPlayerView(s,s.currentSeat);};

test('四种路径实际执行不同运算，选择合法行动且不修改公开视图',()=>{
  const view=deepFreeze(visible()),before=JSON.stringify(view),executions=[];
  for(const algorithm of modes) {
    const result=decideAction(api,view,{...searchOptions,algorithm}),d=result.diagnostics;
    assert.ok(view.legal.some(a=>actionKey(a)===actionKey(result.action)));assert.equal(d.algorithm,algorithm);assert.equal(d.forced,false);
    if(algorithm==='rules'){assert.equal(d.ruleEvaluations,1);assert.equal(d.iterations,0);assert.equal(d.networkEvaluations,0);}
    if(algorithm==='mcts'){assert.equal(d.iterations,64);assert.ok(d.nodes>view.legal.length);assert.equal(d.networkEvaluations,0);assert.ok(d.simulatedDraws>=64);assert.ok(d.maxDepth>=2);}
    if(algorithm==='neural'){assert.ok(d.networkEvaluations>=2);assert.equal(d.iterations,0);assert.equal(d.ruleEvaluations,0);assert.equal(d.model,model.id);}
    if(algorithm==='hybrid'){assert.ok(d.ruleEvaluations>1);assert.ok(d.networkEvaluations>1);assert.equal(d.iterations,64);assert.equal(d.model,model.id);}
    executions.push({algorithm,action:result.action.tileId,rules:d.ruleEvaluations,network:d.networkEvaluations,iterations:d.iterations});
  }
  assert.equal(JSON.stringify(view),before);console.log(JSON.stringify({executions}));
});
test('MCTS 和神经网络不调用规则决策包装；神经网络推理不调用向听评分',()=>{
  const view=visible(),withoutPolicy={...api,chooseAction:()=>{throw Error('不应调用规则模式');}};
  assert.ok(decideAction(withoutPolicy,view,{...searchOptions,algorithm:'mcts'}).action);
  assert.ok(decideAction({...withoutPolicy,routeShanten:()=>{throw Error('神经网络不应使用规则分值');}},view,{algorithm:'neural'}).action);
  assert.throws(()=>decideAction(withoutPolicy,view,{algorithm:'rules'}),/不应调用/);
  assert.throws(()=>decideAction(withoutPolicy,view,{algorithm:'hybrid'}),/不应调用/);
  assert.throws(()=>decideAction(api,view,{algorithm:'fake'}),/未知电脑算法/);
});
test('权重确由训练产生，输入和全连接层维度正确，重算独立验证误差优于常数基线',()=>{
  assert.equal(model.featureVersion,1);assert.ok(model.training.examples>=10000);assert.ok(model.training.validationExamples>=2000);
  assert.deepEqual(model.layers.map(l=>[l.inputSize,l.outputSize]),[[FEATURE_SIZE,32],[32,16],[16,1]]);
  for(const l of model.layers){assert.equal(l.weights.length,l.inputSize*l.outputSize);assert.equal(l.biases.length,l.outputSize);assert.ok(l.weights.every(Number.isFinite));}
  const rows=dataset(Math.max(100,Math.floor(model.training.hands/6)),model.training.seed+9173);
  const mse=rows.reduce((s,r)=>s+(forward(r.input,model)-r.target)**2,0)/rows.length;
  assert.ok(Math.abs(mse-model.training.validationMSE)<1e-6);assert.ok(mse<model.training.baselineMSE*.6);
  assert.notEqual(forward(rows[0].input,model),forward(rows.at(-1).input,model));
  console.log(JSON.stringify({model:model.id,examples:model.training.examples,validation:rows.length,mse,baseline:model.training.baselineMSE}));
});
test('未知牌抽样只取公开信息，改变对手暗手或牌墙不影响算法，固定预算可重现',()=>{
  const state=boot('privacy-four-ai'),seat=state.currentSeat,view=game.getPlayerView(state,seat);
  const changed=structuredClone(state);changed.wall.reverse();for(const p of changed.players)if(p.seat!==seat)p.hand.reverse();
  assert.deepEqual(game.getPlayerView(changed,seat),view);
  for(const algorithm of modes) {
    const first=decideAction(api,view,{...searchOptions,algorithm});
    const second=decideAction(api,game.getPlayerView(changed,seat),{...searchOptions,algorithm});
    assert.deepEqual(first,second);
  }
  const stateView=context(api,view);assert.equal(features(stateView).length,FEATURE_SIZE);
  assert.ok(stateView.unseen.every((n,t)=>n===Math.max(0,4-api.visibleCounts(view)[t])));
});
test('吃碰杠虚拟状态与真实牌数一致，抽样无第五张、不会回抽已丢弃的实体',()=>{
  const states=[
    fixture({currentSeat:0,hands:[[4],[3,5],[],[]]}),
    fixture({currentSeat:0,hands:[[4],[4,4],[],[]]}),
    fixture({currentSeat:0,hands:[[4],[4,4,4],[],[]]}),
    fixture({currentSeat:1,hands:[[],[27,27,27,27],[],[]]}),
    fixture({currentSeat:1,hands:[[],[4],[],[]],melds:[{seat:1,kind:'PONG',types:[4,4,4]}]}),
  ];
  for(let i=0;i<3;i++){const id=states[i].players[0].hand.find(id=>api.tile(id).type===4);states[i]=act(states[i],'DISCARD',0,{tileId:id});}
  const seen=new Set(),rng=random(17);
  for(const s of states) {
    const view=game.getPlayerView(s,1),base=context(api,view);
    for(const action of view.legal.filter(a=>['CHOW','PONG','KONG'].includes(a.choice||a.type))) {
      seen.add(action.kind||(action.choice==='KONG'?'EXPOSED_KONG':action.choice));let local=afterAction(api,view,base,action);
      for(let turn=0;turn<3;turn++) {
        const input=materialize(local),all=input.hand.concat(input.melds.flatMap(m=>m.tiles));
        assert.equal(new Set(all).size,all.length);assert.ok(api.countsOf(all).every(n=>n<=4));
        if(local.stage==='discard')local=discard(local,discards(local)[0]);
        const sampled=draw(local,rng);if(!sampled)break;local=sampled.state;
      }
    }
  }
  for(const name of ['CHOW','PONG','EXPOSED_KONG','CONCEALED_KONG','ADDED_KONG'])assert.ok(seen.has(name),name);
});
test('四种模式均优先合法胡牌及亮四宝，无合法行动不伪造操作',()=>{
  const win=fixture({currentSeat:1,hands:[[],[0,1,2,9,10,11,18,19,20,27,27,27,28,28],[],[]]});
  const four=fixture({currentSeat:1,bao:4,hands:[[],[4,4,4,4],[],[]]});
  for(const algorithm of modes) {
    assert.equal(decideAction(api,game.getPlayerView(win,1),{algorithm}).action.type,'HU');
    const view=game.getPlayerView(four,1);view.legal=view.legal.filter(a=>a.type!=='HU');
    assert.equal(decideAction(api,view,{algorithm}).action.type,'REVEAL_FOUR');
    assert.equal(decideAction(api,{...view,legal:[]},{algorithm}).action,null);
  }
});
test('各算法在新对局完整合法运行到终局，积分零和且动作日志可逐步复盘',{timeout:60000},()=>{
  for(const algorithm of modes)for(const difficulty of ['casual','challenge']) {
    let state=boot('full-'+algorithm+'-'+difficulty),steps=0,maxMs=0,searches=0,net=0;
    while(!state.settlement) {
      assert.ok(++steps<1000);
      if(api.SYSTEM[state.phase])state=act(state,api.SYSTEM[state.phase],null);
      else {
        const seat=state.phase==='RESPONSE'?[1,2,3].map(d=>(state.response.fromSeat+d)%4).find(s=>!state.response.answers.some(a=>a.seat===s)):state.currentSeat;
        const start=performance.now(),result=decideAction(api,game.getPlayerView(state,seat),
          {algorithm,difficulty,iterations:32,horizon:2,budgetMs:Infinity});
        maxMs=Math.max(maxMs,performance.now()-start);searches+=result.diagnostics.iterations;net+=result.diagnostics.networkEvaluations;
        assert.ok(result.action);state=act(state,result.action.type,seat,result.action);
      }
      assert.equal(game.assertState(state),true);assert.equal(state.players.reduce((sum,p)=>sum+p.score,0),0);
    }
    assert.equal(game.serialize(game.replay(game.replayRecord(state))),game.serialize(state));
    if(['mcts','hybrid'].includes(algorithm))assert.ok(searches>0);
    if(['neural','hybrid'].includes(algorithm))assert.ok(net>0);
    assert.ok(maxMs<2000);console.log(JSON.stringify({algorithm,difficulty,steps,kind:state.settlement.kind,maxMs,searches,net}));
  }
});
test('算法选择随新版存档持久化，旧存档及无效偏好回退规则，不影响难度与节奏',()=>{
  const memory=new Map(),storage=createGameStorage(game,{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)});
  for(const algorithm of modes){storage.write(boot(),{algorithm,difficulty:'challenge',speed:'relaxed',sorted:false});assert.deepEqual(storage.read().options,{algorithm,difficulty:'challenge',speed:'relaxed',sorted:false});}
  assert.equal(gameOptions().algorithm,'rules');assert.equal(gameOptions({algorithm:'broken'}).algorithm,'rules');
});
test('真实会话向电脑传递选中的算法，并保存可核对的计算记录',()=>{
  for(const algorithm of modes) {
    const callbacks=new Map(),traces=[],saved=[],state=fixture({currentSeat:1});
    let token=0,latest;
    const run=createLiveSession(api,state,{
      options:{algorithm,difficulty:'challenge'},timers:{setTimer(fn){callbacks.set(++token,fn);return token;},clearTimer(id){callbacks.delete(id);}},
      update:value=>latest=value,present(){},save:s=>saved.push(s),decision:t=>traces.push(t),error:assert.fail,
    });
    const [id,fn]=callbacks.entries().next().value;callbacks.delete(id);fn();
    assert.equal(traces.length,1);assert.equal(traces[0].algorithm,algorithm);assert.equal(latest.algorithm,algorithm);
    assert.equal(traces[0].diagnostics.algorithm,algorithm);assert.ok(saved.at(-1).revision>state.revision);run.dispose();
  }
});
test('工作线程收到的仅为本座公开视图；取消、旧回复与线程错误不会提交错误算法或旧行动',async()=>{
  const workers=[];
  const client=createAIClient(api,{workerFactory:()=>{const worker={messages:[],postMessage(m){this.messages.push(m);},terminate(){this.stopped=true;}};workers.push(worker);return worker;}});
  const view=visible(),first=client.decide(view,{algorithm:'mcts'}),sent=workers[0].messages[0];
  assert.deepEqual(sent.view,view);assert.equal(sent.options.algorithm,'mcts');assert.equal(sent.view.wall,undefined);assert.equal(sent.view.seed,undefined);
  client.cancel();assert.equal(await first,null);assert.equal(workers[0].stopped,true);
  const second=client.decide(view,{algorithm:'neural'}),worker=workers[1],message=worker.messages[0];
  workers[0].onmessage({data:{id:sent.id,result:{action:{type:'ILLEGAL'}}}});
  const actual=decideAction(api,view,{algorithm:'neural'});worker.onmessage({data:{id:message.id,result:actual}});assert.deepEqual(await second,actual);
  const failed=client.decide(view,{algorithm:'hybrid'});worker.onerror({message:'test error'});await assert.rejects(failed,/test error/);client.dispose();assert.throws(()=>client.decide(view,{algorithm:'rules'}),/已退出/);
});
test('异步计算在暂停、恢复和退出后不会把旧结果提交到新版牌局',async()=>{
  let pending,resolve,latest,state;const tasks=new Map();let serial=0,requests=0;
  const client={decide(view,options){requests++;pending={view,options};return new Promise(r=>resolve=r);},cancel(){if(resolve){resolve(null);resolve=null;}},dispose(){this.cancel();}};
  const run=createLiveSession(api,fixture({currentSeat:1}),{
    options:{algorithm:'mcts'},aiClient:client,
    timers:{setTimer(fn){tasks.set(++serial,fn);return serial;},clearTimer:id=>tasks.delete(id)},
    update:v=>latest=v,save:s=>state=s,present(){},error:assert.fail,
  });
  const fire=()=>{const [id,fn]=tasks.entries().next().value;tasks.delete(id);fn();};
  fire();assert.equal(requests,1);const before=game.serialize(state);
  run.pause(true);await Promise.resolve();assert.equal(game.serialize(state),before);assert.equal(latest.paused,true);
  run.pause(false);fire();assert.equal(requests,2);const decision=decideAction(api,pending.view,{algorithm:'mcts',iterations:32,horizon:2,budgetMs:Infinity});resolve(decision);await Promise.resolve();assert.ok(game.serialize(state)!==before);
  run.dispose();assert.equal(tasks.size,0);
});
