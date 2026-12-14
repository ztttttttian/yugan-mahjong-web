import model from './neural-model.js';
import { features, FEATURE_VERSION } from './features.js';
import { forward } from './network.js';
import { afterAction, canWin, casualChoice, copy, discard, discards } from './common.js';
import { random, publicSeed } from './random.js';
export function networkEvaluator(diagnostics) {
  if(model.featureVersion!==FEATURE_VERSION)throw Error('神经网络权重版本不匹配');
  const cache=new Map();
  return state=>{
    const key=[state.hand.join(''),state.unseen.join(''),state.bao,state.melds.map(m=>m.kind+':'+m.types.join('.')).join('/')].join('|');
    if(cache.has(key))return cache.get(key);
    diagnostics.networkEvaluations++;
    const value=forward(features(state),model);
    if(!Number.isFinite(value))throw Error('神经网络输出无效');
    cache.set(key,value);return value;
  };
}
export function readyValue(state,evaluate) {
  return state.stage==='discard'?Math.max(...discards(state).map(type=>evaluate(discard(state,type)))):evaluate(state);
}
export function actionValue(api,state,evaluate) {
  if(state.stage!=='supplement')return readyValue(state,evaluate);
  const total=state.unseen.reduce((a,b)=>a+b,0);
  if(!total||state.wall===0)return evaluate(state);
  let result=0;
  for(let type=0;type<34;type++)if(state.unseen[type]) {
    const next=copy(state);next.hand[type]++;next.unseen[type]--;next.stage='discard';
    result+=state.unseen[type]/total*(canWin(api,next)?1:readyValue(next,evaluate));
  }
  return result;
}
export function neuralDecision(api,view,state,actions,options,diagnostics) {
  diagnostics.model=model.id;
  const evaluate=networkEvaluator(diagnostics);
  const rows=actions.map(action=>({action,value:actionValue(api,afterAction(api,view,state,action),evaluate)}));
  const selected=options.difficulty==='casual'?casualChoice(rows,random(publicSeed(view,'neural'))):rows.reduce((a,b)=>b.value>a.value?b:a);
  diagnostics.candidates=rows.map(({action,value})=>({type:action.choice||action.type,tileId:action.tileId,value}));
  return selected.action;
}
export const modelInfo=Object.freeze({id:model.id,features:model.layers[0].inputSize,
  hidden:model.layers.slice(0,-1).map(l=>l.outputSize),training:model.training});
