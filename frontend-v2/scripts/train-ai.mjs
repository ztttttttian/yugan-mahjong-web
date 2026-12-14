<<<<<<< Updated upstream
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {features,forward} from '../src/ai/runtime.js';
const require=createRequire(import.meta.url),api=require('../src/adapters/legacy-entry.cjs');
function random(seed){let value=seed>>>0;return ()=>{value=(value+0x6d2b79f5)>>>0;let n=Math.imul(value^value>>>15,value|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296;};}
const counts=types=>types.reduce((a,t)=>{a[t]++;return a;},Array(34).fill(0));
function pick(c,rng){let p=rng()*c.reduce((a,b)=>a+b,0);for(let t=0;t<34;t++){p-=c[t];if(p<0)return t;}return null;}
function generated(rng){for(;;){const groups=[];for(let j=0;j<4;j++){const suited=rng()<.72,start=suited?Math.floor(rng()*3)*9+Math.floor(rng()*7):Math.floor(rng()*34);groups.push({kind:suited?'CHOW':'PONG',types:suited?[start,start+1,start+2]:[start,start,start]});}
 const pair=Math.floor(rng()*34),all=groups.flatMap(g=>g.types).concat(pair,pair);if(counts(all).some(n=>n>4))continue;
 const open=rng()<.7?0:1+Math.floor(rng()*3),melds=groups.slice(0,open),hand=groups.slice(open).flatMap(g=>g.types).concat(pair,pair);
 if(!open&&rng()<.2)hand.splice(0,hand.length,...[0,3,6,9,12,15,18,21,27,28,29,30,31,32]);
 const changes=Math.floor(rng()*Math.min(11,hand.length));for(let i=0;i<changes;i++){const at=Math.floor(rng()*hand.length),used=counts(hand.concat(melds.flatMap(m=>m.types)));used[hand[at]]--;hand[at]=pick(used.map(n=>4-n),rng);}
 const used=counts(hand.concat(melds.flatMap(m=>m.types))),unseen=used.map(n=>4-n);
 for(let n=0,limit=Math.floor(rng()*35);n<limit;n++){const t=pick(unseen,rng);if(t!==null)unseen[t]--;}
 const bao=rng()<.15?null:rng()<.5?hand[Math.floor(rng()*hand.length)]:Math.floor(rng()*34);return {hand:counts(hand),melds,unseen,bao};
}}
export function dataset(hands,seed){const rng=random(seed),rows=[];for(let n=0;n<hands;n++){const state=generated(rng);for(let t=0;t<34;t++)if(state.hand[t]){const hand=state.hand.slice();hand[t]--;const shanten=api.routeShanten(hand,state.melds,state.bao).best;rows.push({input:features({...state,hand}),target:Math.max(.02,Math.min(.98,.95-Math.max(0,shanten)*.13))});}}return rows;}
function mse(rows,model){return rows.reduce((s,r)=>s+(forward(r.input,model)-r.target)**2,0)/rows.length;}
export function train({hands=1300,epochs=36,seed=20261213}={}){
 const training=dataset(hands,seed),validation=dataset(Math.max(100,Math.floor(hands/6)),seed+9173),rng=random(seed+1),sizes=[162,32,16,1];
 const model={featureVersion:1,layers:sizes.slice(1).map((outputSize,i)=>{const inputSize=sizes[i],scale=Math.sqrt(6/(inputSize+outputSize));return {inputSize,outputSize,weights:Array.from({length:inputSize*outputSize},()=>(rng()*2-1)*scale),biases:Array(outputSize).fill(0)};})};
 const mean=training.reduce((s,r)=>s+r.target,0)/training.length,baselineMSE=validation.reduce((s,r)=>s+(r.target-mean)**2,0)/validation.length;
 const buffers=model.layers.map(l=>({gw:new Float64Array(l.weights.length),gb:new Float64Array(l.biases.length),mw:new Float64Array(l.weights.length),vw:new Float64Array(l.weights.length),mb:new Float64Array(l.biases.length),vb:new Float64Array(l.biases.length)})),shuffle=random(seed+2);let step=0;
 for(let epoch=0;epoch<epochs;epoch++){
  for(let i=training.length-1;i>0;i--){const j=Math.floor(shuffle()*(i+1));[training[i],training[j]]=[training[j],training[i]];}
  for(let start=0;start<training.length;start+=64){const end=Math.min(start+64,training.length);for(const b of buffers){b.gw.fill(0);b.gb.fill(0);}
   for(let at=start;at<end;at++){const row=training[at],a=forward(row.input,model,true),y=a.at(-1)[0];let delta=Float64Array.of(2*(y-row.target)*y*(1-y));
    for(let i=model.layers.length-1;i>=0;i--){const l=model.layers[i],b=buffers[i],previous=a[i],prior=new Float64Array(l.inputSize);
     for(let j=0;j<l.outputSize;j++){b.gb[j]+=delta[j];for(let k=0;k<l.inputSize;k++){const p=j*l.inputSize+k;b.gw[p]+=delta[j]*previous[k];prior[k]+=l.weights[p]*delta[j];}}
     if(i>0)for(let k=0;k<prior.length;k++)prior[k]*=1-previous[k]*previous[k];delta=prior;
    }
   }
   step++;const lr=.0025*(.4+.6*(1-epoch/epochs));
   for(let i=0;i<model.layers.length;i++)for(const [p,g,m,v]of[['weights','gw','mw','vw'],['biases','gb','mb','vb']]){const l=model.layers[i],b=buffers[i];for(let k=0;k<l[p].length;k++){const grad=b[g][k]/(end-start);b[m][k]=.9*b[m][k]+.1*grad;b[v][k]=.999*b[v][k]+.001*grad*grad;l[p][k]-=lr*(b[m][k]/(1-.9**step))/(Math.sqrt(b[v][k]/(1-.999**step))+1e-8);}}
  }
  if((epoch+1)%6===0)console.log(JSON.stringify({epoch:epoch+1,validationMSE:mse(validation,model)}));
 }
 model.id='lintable-value-mlp-v2-dragon';model.training={method:'supervised state-value distillation with v2 dragon group rules',seed,hands,examples:training.length,validationExamples:validation.length,epochs,baselineMSE,validationMSE:mse(validation,model)};return model;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const model=train();if(!(model.training.validationMSE<model.training.baselineMSE*.6))throw Error('模型验证误差未优于基线');for(const l of model.layers){l.weights=l.weights.map(n=>Number(n.toFixed(7)));l.biases=l.biases.map(n=>Number(n.toFixed(7)));}writeFileSync(new URL('../src/ai/model.js',import.meta.url),'// Generated by npm run train:ai.\nexport default '+JSON.stringify(model)+';\n');console.log(JSON.stringify(model.training));}
=======
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { random, weightedType } from '../src/ai/random.js';
import { FEATURE_SIZE, FEATURE_VERSION, features } from '../src/ai/features.js';
import { forward } from '../src/ai/network.js';
const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const counts = types => types.reduce((a,t) => { a[t]++; return a; }, Array(34).fill(0));
function generated(rng) {
  for (;;) {
    const groups = [];
    for (let j=0;j<4;j++) {
      const suited = rng() < .72, start = suited ? Math.floor(rng()*3)*9+Math.floor(rng()*7) : Math.floor(rng()*34);
      groups.push({ kind:suited?'CHOW':'PONG', types:suited?[start,start+1,start+2]:[start,start,start] });
    }
    const pair = Math.floor(rng()*34), all = groups.flatMap(g=>g.types).concat(pair,pair);
    if (counts(all).some(n=>n>4)) continue;
    const open = rng()<.7?0:1+Math.floor(rng()*3);
    const melds = groups.slice(0,open), hand = groups.slice(open).flatMap(g=>g.types).concat(pair,pair);
    if (!open && rng()<.2) hand.splice(0,hand.length,...[0,3,6,9,12,15,18,21,27,28,29,30,31,32]);
    const changes = Math.floor(rng()*Math.min(11,hand.length));
    for(let i=0;i<changes;i++) {
      const at = Math.floor(rng()*hand.length), used = counts(hand.concat(melds.flatMap(m=>m.types)));
      used[hand[at]]--;
      const t = weightedType(used.map(n=>4-n),rng); hand[at] = t;
    }
    const h = counts(hand), used = counts(hand.concat(melds.flatMap(m=>m.types))), unseen = used.map(n=>4-n);
    for(let n=0,limit=Math.floor(rng()*35);n<limit;n++){const t=weightedType(unseen,rng);if(t!==null)unseen[t]--;}
    const bao = rng()<.15?null:rng()<.5?hand[Math.floor(rng()*hand.length)]:Math.floor(rng()*34);
    return {hand:h,unseen,bao,melds};
  }
}
export function dataset(hands, seed) {
  const rng=random(seed), rows=[];
  for(let n=0;n<hands;n++) {
    const state=generated(rng);
    for(let type=0;type<34;type++) if(state.hand[type]) {
      const h=state.hand.slice();h[type]--;
      const s={...state,hand:h};
      const route=api.routeShanten(h,state.melds,state.bao).best;
      const target=Math.max(.02,Math.min(.98,.95-Math.max(0,route)*.13));
      rows.push({input:features(s),target});
    }
  }
  return rows;
}
function initial(seed) {
  const rng=random(seed), sizes=[FEATURE_SIZE,32,16,1];
  return { featureVersion:FEATURE_VERSION, layers:sizes.slice(1).map((outputSize,at)=>{
    const inputSize=sizes[at], scale=Math.sqrt(6/(inputSize+outputSize));
    return {inputSize,outputSize,weights:Array.from({length:inputSize*outputSize},()=> (rng()*2-1)*scale),biases:Array(outputSize).fill(0)};
  })};
}
function mse(rows,model){return rows.reduce((sum,r)=>sum+(forward(r.input,model)-r.target)**2,0)/rows.length;}
export function train({hands=1300,epochs=36,seed=20261213}={}) {
  const train=dataset(hands,seed), validation=dataset(Math.max(100,Math.floor(hands/6)),seed+9173);
  const model=initial(seed+1), rng=random(seed+2);
  const mean=train.reduce((s,r)=>s+r.target,0)/train.length;
  const baselineMSE=validation.reduce((s,r)=>s+(r.target-mean)**2,0)/validation.length;
  const buffers=model.layers.map(l=>({gw:new Float64Array(l.weights.length),gb:new Float64Array(l.biases.length),
    mw:new Float64Array(l.weights.length),vw:new Float64Array(l.weights.length),
    mb:new Float64Array(l.biases.length),vb:new Float64Array(l.biases.length)}));
  let step=0;
  for(let epoch=0;epoch<epochs;epoch++) {
    for(let i=train.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[train[i],train[j]]=[train[j],train[i]];}
    for(let start=0;start<train.length;start+=64) {
      const end=Math.min(start+64,train.length);
      for(const b of buffers){b.gw.fill(0);b.gb.fill(0);}
      for(let at=start;at<end;at++) {
        const row=train[at], activations=forward(row.input,model,true);
        const prediction=activations.at(-1)[0];
        let delta=Float64Array.of(2*(prediction-row.target)*prediction*(1-prediction));
        for(let l=model.layers.length-1;l>=0;l--) {
          const layer=model.layers[l],b=buffers[l],previous=activations[l],prior=new Float64Array(layer.inputSize);
          for(let j=0;j<layer.outputSize;j++) {
            b.gb[j]+=delta[j];
            for(let i=0;i<layer.inputSize;i++){const k=j*layer.inputSize+i;b.gw[k]+=delta[j]*previous[i];prior[i]+=layer.weights[k]*delta[j];}
          }
          if(l>0)for(let i=0;i<prior.length;i++)prior[i]*=1-previous[i]*previous[i];
          delta=prior;
        }
      }
      step++;
      const lr=.0025*(.4+.6*(1-epoch/epochs));
      for(let l=0;l<model.layers.length;l++)for(const [parameter,gradient,momentum,variance] of [
        ['weights','gw','mw','vw'],['biases','gb','mb','vb']]) {
        const values=model.layers[l][parameter],b=buffers[l];
        for(let k=0;k<values.length;k++) {
          const g=b[gradient][k]/(end-start);
          b[momentum][k]=.9*b[momentum][k]+.1*g;b[variance][k]=.999*b[variance][k]+.001*g*g;
          values[k]-=lr*(b[momentum][k]/(1-.9**step))/(Math.sqrt(b[variance][k]/(1-.999**step))+1e-8);
        }
      }
    }
    if((epoch+1)%6===0)console.log(JSON.stringify({epoch:epoch+1,validationMSE:mse(validation,model)}));
  }
  model.id='lintable-value-mlp-v1';
  model.training={method:'supervised state-value distillation of rule shanten on synthetic legal hands',
    seed,hands,examples:train.length,validationExamples:validation.length,epochs,baselineMSE,validationMSE:mse(validation,model)};
  return model;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const model=train();
  if(!(model.training.validationMSE<model.training.baselineMSE*.6))throw Error('模型验证误差未优于常数基线，不发布权重');
  for(const layer of model.layers){layer.weights=layer.weights.map(n=>Number(n.toFixed(7)));layer.biases=layer.biases.map(n=>Number(n.toFixed(7)));}
  writeFileSync(new URL('../src/ai/neural-model.js',import.meta.url),
    '// Generated by npm run train:ai. Real trained MLP weights; do not hand-edit.\nexport default '+JSON.stringify(model)+';\n');
  console.log(JSON.stringify(model.training,null,2));
}
>>>>>>> Stashed changes
