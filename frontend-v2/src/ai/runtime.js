import model from './model.js';
import {isAlgorithm} from './catalog.js';
const clamp=x=>Math.max(0,Math.min(1,x));
export function publicInput(view){return {...view,players:view.players.map(p=>p.seat===view.seat?p:{...p,melds:p.melds.map(m=>m.kind==='CONCEALED_KONG'?{...m,tiles:[],claimedId:null}:m)})};}
function rngFor(view,tag){let x=2166136261;for(const c of [tag,view.roundId,view.revision,view.seat,view.hand.map(c=>c.id).sort()].join('/'))x=Math.imul(x^c.charCodeAt(0),16777619);return ()=>{x=(x+0x6d2b79f5)>>>0;let n=Math.imul(x^x>>>15,x|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296;};}
function rootState(api,v){return {hand:api.countsOf(v.hand.map(c=>c.id)),melds:v.players[v.seat].melds.map(m=>({id:m.id,kind:m.kind,types:m.tiles.map(id=>api.tile(id).type)})),unseen:api.visibleCounts(v).map(n=>Math.max(0,4-n)),bao:v.baoType,rules:v.rules||api.RULES,wall:v.wallRemaining,stage:'discard',drawCost:4,drawn:0};}
const clone=s=>({...s,hand:s.hand.slice(),unseen:s.unseen.slice(),melds:s.melds.map(m=>({...m,types:m.types.slice()}))});
const discardTypes=s=>s.hand.flatMap((n,t)=>n?[t]:[]);
function discard(s,t){const n=clone(s);n.hand[t]--;n.stage='draw';n.drawCost=4;return n;}
function after(api,v,s,a){const n=clone(s),kind=a.choice||a.type;
 if(kind==='DISCARD')return discard(n,api.tile(a.tileId).type);
 if(kind==='PASS'){n.stage='draw';n.drawCost=(v.seat-v.response.fromSeat+4)%4;return n;}
 for(const id of a.tileIds)n.hand[api.tile(id).type]--;
 if(a.kind==='ADDED_KONG'){const m=n.melds.find(m=>m.id===a.meldId);m.kind=a.kind;m.types.push(api.tile(a.tileIds[0]).type);}
 else n.melds.push({kind:kind==='KONG'?(a.kind||'EXPOSED_KONG'):kind,types:[...a.tileIds,...(a.targetId?[a.targetId]:[])].map(id=>api.tile(id).type)});
 n.stage=kind==='KONG'?'supplement':'discard';n.drawCost=kind==='KONG'?1:4;return n;
}
function draw(s,rng){if(s.wall<s.drawCost)return null;const total=s.unseen.reduce((a,b)=>a+b,0);if(!total)return null;let pick=rng()*total,t=0;for(;t<34;t++){pick-=s.unseen[t];if(pick<0)break;}const n=clone(s);n.hand[t]++;n.unseen[t]--;n.wall-=n.drawCost;n.drawn++;n.stage='discard';n.drawCost=4;return {type:t,state:n};}
function winning(api,s){if(s.hand.reduce((a,b)=>a+b,0)!==14-3*s.melds.length)return false;const copies=Array(34).fill(0),take=t=>'t'+String(t).padStart(2,'0')+'-'+copies[t]++;const melds=s.melds.map(m=>({kind:m.kind,tiles:m.types.map(take)}));const hand=s.hand.flatMap((n,t)=>Array.from({length:n},()=>take(t)));return api.evaluateHand({hand,melds,baoType:s.bao,rules:s.rules}).length>0;}
export function features(s){const {hand:h,unseen:u,bao:b,melds:m}=s,x=[];for(let t=0;t<34;t++)x.push(h[t]/4,u[t]/4);for(let t=0;t<34;t++)x.push(t===b?1:0);const length=h.reduce((a,b)=>a+b,0);x.push(m.length/4,length/14,b===null?0:h[b]/4,length%3/2);x.push(h.reduce((n,c)=>n+Math.floor(c/2),0)/7,h.filter(c=>c>=3).length/4,h.filter(c=>c===1).length/14,h.filter(c=>c===4).length/3);
 for(let suit=0;suit<3;suit++)for(let r=0;r<9;r++){const t=suit*9+r;let v=0;for(const d of [-2,-1,1,2])if(r+d>=0&&r+d<9)v+=h[t+d]*(Math.abs(d)===1?1:.5);x.push(h[t]*v/32);}
 for(let suit=0;suit<3;suit++)for(let r=0;r<7;r++){const t=suit*9+r;x.push(Math.min(h[t],h[t+1],h[t+2])/4);}
 for(let part=0;part<4;part++)x.push(h.slice(part*9,part===3?34:part*9+9).reduce((a,b)=>a+b,0)/14);return x;
}
export function forward(input,weights=model,keep=false){const layers=[input];for(let at=0;at<weights.layers.length;at++){const l=weights.layers[at],p=layers.at(-1),a=new Float64Array(l.outputSize);for(let j=0;j<a.length;j++){let v=l.biases[j];for(let i=0;i<l.inputSize;i++)v+=l.weights[j*l.inputSize+i]*p[i];a[j]=at===weights.layers.length-1?1/(1+Math.exp(-Math.max(-30,Math.min(30,v)))):Math.tanh(v);}layers.push(a);}return keep?layers:layers.at(-1)[0];}
function bestReady(s,evaluate){return s.stage==='discard'?Math.max(...discardTypes(s).map(t=>evaluate(discard(s,t)))):evaluate(s);}
function planValue(api,s,evaluate){if(s.stage!=='supplement')return bestReady(s,evaluate);const total=s.unseen.reduce((a,b)=>a+b,0);if(!total)return evaluate(s);let sum=0;for(let t=0;t<34;t++)if(s.unseen[t]){const n=clone(s);n.hand[t]++;n.unseen[t]--;n.stage='discard';sum+=s.unseen[t]/total*(winning(api,n)?1:bestReady(n,evaluate));}return sum;}
function rolloutDiscard(s,rng){let best,low=Infinity;for(const t of discardTypes(s)){let value=(s.hand[t]-1)*2.8;if(t<27)for(const d of [-2,-1,1,2])if(t+d>=0&&t+d<27&&Math.floor(t/9)===Math.floor((t+d)/9))value+=s.hand[t+d]*(Math.abs(d)===1?1:.55);if(t===s.bao)value+=8;value+=rng()*1.8;if(value<low){low=value;best=t;}}return best;}
const key=a=>JSON.stringify([a.type,a.choice,a.kind,a.tileId,a.tileIds,a.meldId,a.targetId]);
function chooseRows(rows,rng,casual){rows.sort((a,b)=>b.value-a.value);if(!casual)return rows[0];const near=rows.filter(r=>r.value>=rows[0].value-.025).slice(0,3),p=rng();return near[Math.min(near.length-1,p<.72?0:p<.93?1:2)];}
function search(api,v,state,actions,options,d,evaluate,priors){const rng=rngFor(v,options.algorithm),hybrid=!!priors,max=options.iterations??(options.difficulty==='challenge'?224:128),horizon=options.horizon??(options.difficulty==='challenge'?5:3),budget=options.budgetMs??(options.difficulty==='challenge'?160:100),deadline=performance.now()+budget;
 if(!Number.isInteger(max)||max<actions.length||max>4096||!Number.isInteger(horizon)||horizon<1||horizon>10||!(budget>0))throw Error('搜索预算无效');
 const node=(s,p=1,a=null)=>({state:s,prior:p,action:a,visits:0,total:0,children:null,outcomes:new Map()});
 const rootStates=actions.map(a=>after(api,v,state,a)),p=priors?priors(rootStates,actions):actions.map(()=>1/actions.length),root={visits:0,children:rootStates.map((s,i)=>node(s,p[i],actions[i]))};d.nodes=1+root.children.length;
 function select(children,visits){const empty=children.filter(c=>!c.visits);if(empty.length)return hybrid?empty.reduce((a,b)=>b.prior>a.prior?b:a):empty[Math.floor(rng()*empty.length)];let best,score=-Infinity;for(const c of children){const x=c.total/c.visits+(hybrid?1.35*c.prior*Math.sqrt(visits+1)/(c.visits+1):.62*Math.sqrt(Math.log(visits+1)/c.visits));if(x>score){best=c;score=x;}}return best;}
 function rollout(s){let c=s;while(c.drawn<horizon){if(c.stage==='discard')c=discard(c,rolloutDiscard(c,rng));const r=draw(c,rng);if(!r)break;c=r.state;d.simulatedDraws++;d.maxDepth=Math.max(d.maxDepth,c.drawn);if(winning(api,c)){d.simulatedWins++;return .99**c.drawn;}}if(c.stage==='discard')c=discard(c,rolloutDiscard(c,rng));return evaluate(c)*.94;}
 for(let i=0;i<max;i++){if(i>=Math.max(actions.length,16)&&i%8===0&&performance.now()>=deadline){d.budgetStopped=true;break;}const first=select(root.children,root.visits),path=[root,first];let c=first,value;
  for(let steps=0;steps<24;steps++){if(c.state.drawn>=horizon){value=rollout(c.state);break;}
   if(c.state.stage!=='discard'){const r=draw(c.state,rng);if(!r){value=evaluate(c.state)*.9;break;}d.simulatedDraws++;d.maxDepth=Math.max(d.maxDepth,r.state.drawn);if(winning(api,r.state)){d.simulatedWins++;value=.99**r.state.drawn;break;}let child=c.outcomes.get(r.type);if(!child){child=node(r.state);c.outcomes.set(r.type,child);d.nodes++;path.push(child);value=rollout(child.state);break;}c=child;path.push(c);
   }else{if(!c.children){const ss=discardTypes(c.state).map(t=>discard(c.state,t)),pp=priors?priors(ss,null):ss.map(()=>1/ss.length);c.children=ss.map((s,j)=>node(s,pp[j]));if(hybrid)c.children.sort((a,b)=>b.prior-a.prior);d.nodes+=ss.length;}const width=Math.min(c.children.length,2+Math.floor(Math.sqrt(c.visits))),next=select(c.children.slice(0,width),c.visits);path.push(next);if(!next.visits){value=rollout(next.state);break;}c=next;}
  }
  if(value===undefined)value=rollout(c.state);for(const n of path){n.visits++;n.total+=value;}d.iterations++;
 }
 const rows=root.children.map(c=>({action:c.action,visits:c.visits,value:c.visits?c.total/c.visits:0})).sort((a,b)=>b.visits-a.visits||b.value-a.value);
 d.candidates=rows.map(({action,...rest})=>({type:action.choice||action.type,tileId:action.tileId,...rest}));return options.difficulty==='casual'?chooseRows(rows.filter(r=>r.visits>=rows[0].visits*.5),rng,true).action:rows[0].action;
}
export function decideAction(api,input,options={}){const algorithm=options.algorithm??'rules';if(!isAlgorithm(algorithm))throw Error('未知电脑算法：'+algorithm);const view=publicInput(input),d={algorithm,ruleEvaluations:0,networkEvaluations:0,iterations:0,nodes:0,maxDepth:0,simulatedDraws:0,simulatedWins:0,forced:false};
 if(view.paused||!view.legal.length)return {action:null,diagnostics:d};
 const forced=view.legal.find(a=>a.type==='HU'||a.choice==='HU')||view.legal.find(a=>a.type==='REVEAL_FOUR');if(forced){d.forced=true;return {action:forced,diagnostics:d};}
 const seen=new Set(),actions=view.legal.filter(a=>{const k=[a.type,a.choice,a.kind,a.meldId,a.tileId?api.tile(a.tileId).type:'',(a.tileIds||[]).map(id=>api.tile(id).type).sort().join(',')].join('/');if(seen.has(k))return false;seen.add(k);return true;});
 if(actions.length===1){d.forced=true;return {action:actions[0],diagnostics:d};}
 const s=rootState(api,view),rng=rngFor(view,algorithm),cache=new Map();
 const rule=x=>{d.ruleEvaluations++;return clamp((7-Math.max(0,api.routeShanten(x.hand,x.melds,x.bao,x.rules?.dragonSequence===true,x.rules?.windSequence===true,x.rules?.sevenPairs===true).best))/8);};
 const net=x=>{const k=[x.hand.join(''),x.unseen.join(''),x.bao,x.melds.map(m=>m.kind+':'+m.types.join('.')).join('/')].join('|');if(cache.has(k))return cache.get(k);d.networkEvaluations++;const value=forward(features(x));cache.set(k,value);return value;};
 let action;
 if(algorithm==='rules'){d.ruleEvaluations++;action=api.chooseAction(view,options);}
 if(algorithm==='neural'){d.model=model.id;const rows=actions.map(a=>({action:a,value:planValue(api,after(api,view,s,a),net)}));action=chooseRows(rows,rng,options.difficulty==='casual').action;}
 if(algorithm==='mcts')action=search(api,view,s,actions,options,d,rule,null);
 if(algorithm==='hybrid'){d.model=model.id;const recommended=api.chooseAction(view,{difficulty:'challenge'});d.ruleEvaluations++;
  const priors=(states,root)=>{const values=states.map((x,i)=>.45*bestReady(x,rule)+.55*planValue(api,x,net)+(root&&key(root[i])===key(recommended) ? .08 : 0));const max=Math.max(...values),exp=values.map(v=>Math.exp((v-max)*10)),sum=exp.reduce((a,b)=>a+b,0);return exp.map(n=>n/sum);};
  action=search(api,view,s,actions,options,d,x=>.45*rule(x)+.55*net(x),priors);
 }
 const legal=view.legal.find(a=>key(a)===key(action));if(!legal)throw Error('电脑算法返回非法行动');return {action:legal,diagnostics:d};
}
export const modelInfo={id:model.id,training:model.training,layers:model.layers.map(l=>[l.inputSize,l.outputSize])};
