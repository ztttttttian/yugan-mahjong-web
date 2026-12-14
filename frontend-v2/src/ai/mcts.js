import { afterAction, canWin, casualChoice, discard, discards, draw, heuristicValue, rolloutDiscard } from './common.js';
import { random, publicSeed } from './random.js';
const now=()=>typeof performance==='undefined'?Date.now():performance.now();
function node(state,prior=1,action=null){return {state,prior,action,visits:0,total:0,children:null,outcomes:new Map()};}
function select(children,parentVisits,rng,hybrid) {
  const unvisited=children.filter(child=>!child.visits);
  if(unvisited.length)return hybrid?unvisited.reduce((a,b)=>b.prior>a.prior?b:a):unvisited[Math.floor(rng()*unvisited.length)];
  let best,score=-Infinity;
  for(const child of children) {
    const q=child.total/child.visits;
    const exploration=hybrid?1.35*child.prior*Math.sqrt(parentVisits+1)/(child.visits+1)
      :.62*Math.sqrt(Math.log(parentVisits+1)/child.visits);
    const value=q+exploration;
    if(value>score){best=child;score=value;}
  }
  return best;
}
export function search(api,view,state,actions,options,diagnostics,hooks={}) {
  const hybrid=Boolean(hooks.evaluate),rng=random(publicSeed(view,hybrid?'hybrid':'mcts'));
  const iterations=options.iterations??(options.difficulty==='challenge'?224:128);
  const horizon=options.horizon??(options.difficulty==='challenge'?5:3);
  const budgetMs=options.budgetMs??(options.difficulty==='challenge'?160:100);
  if(!Number.isInteger(iterations)||iterations<actions.length||iterations>4096||!Number.isInteger(horizon)||horizon<1||horizon>10||
    !(budgetMs>0))throw Error('MCTS 搜索预算无效');
  const deadline=now()+budgetMs;
  const evaluate=hooks.evaluate||((s)=>{diagnostics.ruleEvaluations++;return heuristicValue(api,s);});
  const rootStates=actions.map(action=>afterAction(api,view,state,action));
  const priors=hooks.priors?hooks.priors(rootStates,actions):actions.map(()=>1/actions.length);
  const root={visits:0,children:rootStates.map((s,i)=>node(s,priors[i],actions[i]))};
  diagnostics.nodes=root.children.length+1;
  diagnostics.maxDepth=0;
  function rollout(current) {
    let cursor=current;
    while(cursor.drawn<horizon) {
      if(cursor.stage==='discard')cursor=discard(cursor,rolloutDiscard(cursor,rng));
      const sampled=draw(cursor,rng);
      if(!sampled)break;
      cursor=sampled.state;diagnostics.simulatedDraws++;
      diagnostics.maxDepth=Math.max(diagnostics.maxDepth,cursor.drawn);
      if(canWin(api,cursor)){diagnostics.simulatedWins++;return Math.pow(.99,cursor.drawn);}
    }
    if(cursor.stage==='discard')cursor=discard(cursor,rolloutDiscard(cursor,rng));
    return evaluate(cursor)*.94;
  }
  for(let it=0;it<iterations;it++) {
    if(it>=Math.max(actions.length,16)&&it%8===0&&now()>=deadline){diagnostics.budgetStopped=true;break;}
    const chosen=select(root.children,root.visits,rng,hybrid),path=[root,chosen];
    let cursor=chosen,value;
    for(let steps=0;steps<24;steps++) {
      diagnostics.maxDepth=Math.max(diagnostics.maxDepth,cursor.state.drawn);
      if(cursor.state.drawn>=horizon){value=rollout(cursor.state);break;}
      if(cursor.state.stage!=='discard') {
        const sampled=draw(cursor.state,rng);
        if(!sampled){value=evaluate(cursor.state)*.9;break;}
        diagnostics.simulatedDraws++;
        diagnostics.maxDepth=Math.max(diagnostics.maxDepth,sampled.state.drawn);
        if(canWin(api,sampled.state)){diagnostics.simulatedWins++;value=Math.pow(.99,sampled.state.drawn);break;}
        let outcome=cursor.outcomes.get(sampled.type);
        if(!outcome) {
          outcome=node(sampled.state);cursor.outcomes.set(sampled.type,outcome);diagnostics.nodes++;
          path.push(outcome);value=rollout(sampled.state);break;
        }
        cursor=outcome;path.push(cursor);
      } else {
        if(!cursor.children) {
          const types=discards(cursor.state),states=types.map(type=>discard(cursor.state,type));
          const p=hooks.priors?hooks.priors(states,null):types.map(()=>1/types.length);
          cursor.children=states.map((s,i)=>node(s,p[i]));
          if(hybrid)cursor.children.sort((a,b)=>b.prior-a.prior);
          else cursor.children.sort((a,b)=>heuristicValue(api,b.state)-heuristicValue(api,a.state));
          diagnostics.nodes+=cursor.children.length;
        }
        // Progressive widening explores a few promising continuations first,
        // then exposes more discards as this actual tree position is visited.
        const width=Math.min(cursor.children.length,2+Math.floor(Math.sqrt(cursor.visits)));
        const next=select(cursor.children.slice(0,width),cursor.visits,rng,hybrid);path.push(next);
        if(!next.visits){value=rollout(next.state);break;}
        cursor=next;
      }
    }
    if(value===undefined)value=rollout(cursor.state);
    for(const entry of path){entry.visits++;entry.total+=value;}
    diagnostics.iterations++;
  }
  const rows=root.children.map(child=>({action:child.action,visits:child.visits,
    value:child.visits?child.total/child.visits:0,prior:child.prior}));
  rows.sort((a,b)=>b.visits-a.visits||b.value-a.value);
  const selected=options.difficulty==='casual'?casualChoice(rows.filter(r=>r.visits>=rows[0].visits*.5),rng,.018):rows[0];
  diagnostics.candidates=rows.map(({action,...stats})=>({type:action.choice||action.type,tileId:action.tileId,...stats}));
  return selected.action;
}
export function mctsDecision(...args){return search(...args);}
