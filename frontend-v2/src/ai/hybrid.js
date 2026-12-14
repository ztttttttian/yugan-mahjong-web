import { actionKey, heuristicValue } from './common.js';
import { actionValue, networkEvaluator, readyValue, modelInfo } from './neural.js';
import { search } from './mcts.js';
export function hybridDecision(api,view,state,actions,options,diagnostics) {
  const neural=networkEvaluator(diagnostics);
  const rule=s=>{diagnostics.ruleEvaluations++;return heuristicValue(api,s);};
  const recommended=api.chooseAction(view,{difficulty:'challenge'});
  diagnostics.ruleEvaluations++;diagnostics.model=modelInfo.id;
  const value=s=>.55*neural(s)+.45*rule(s);
  function priors(states,rootActions) {
    const scores=states.map((s,i)=>{
      const ruleValue=readyValue(s,rule), neuralValue=actionValue(api,s,neural);
      const bonus=rootActions&&actionKey(rootActions[i])===actionKey(recommended) ? .08 : 0;
      return .45*ruleValue+.55*neuralValue+bonus;
    });
    const maximum=Math.max(...scores),weights=scores.map(v=>Math.exp((v-maximum)*10)),total=weights.reduce((a,b)=>a+b,0);
    return weights.map(w=>w/total);
  }
  return search(api,view,state,actions,options,diagnostics,{evaluate:value,priors});
}
