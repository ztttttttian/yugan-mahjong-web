import { publicInput } from './public-view.js';
import { actionKey, candidates, context } from './common.js';
import { mctsDecision } from './mcts.js';
import { neuralDecision } from './neural.js';
import { hybridDecision } from './hybrid.js';
export { algorithms } from './catalog.js';
const implementations={
  rules(api,view,state,actions,options,diagnostics){diagnostics.ruleEvaluations++;return api.chooseAction(view,options);},
  mcts:mctsDecision,neural:neuralDecision,hybrid:hybridDecision,
};
export function decideAction(api,view,options={}) {
  view=publicInput(view);
  const algorithm=options.algorithm??'rules';
  if(!Object.hasOwn(implementations,algorithm))throw Error('未知电脑算法：'+algorithm);
  const diagnostics={algorithm,ruleEvaluations:0,networkEvaluations:0,iterations:0,nodes:0,
    maxDepth:0,simulatedDraws:0,simulatedWins:0,forced:false};
  if(view.paused||!view.legal.length)return {action:null,diagnostics};
  const forced=view.legal.find(a=>a.type==='HU'||a.choice==='HU')||view.legal.find(a=>a.type==='REVEAL_FOUR');
  if(forced){diagnostics.forced=true;return {action:forced,diagnostics};}
  const actions=candidates(view,api);
  if(actions.length===1){diagnostics.forced=true;return {action:actions[0],diagnostics};}
  const action=implementations[algorithm](api,view,context(api,view),actions,options,diagnostics);
  const legal=view.legal.find(option=>actionKey(option)===actionKey(action));
  if(!legal)throw Error('电脑算法返回了非法行动：'+algorithm);
  return {action:legal,diagnostics};
}
