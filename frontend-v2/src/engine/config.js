'use strict';
const {RULES:LEGACY_RULES}=require('../../../web/src/engine/config.js');
// Keep historical profiles stable so previously recorded games replay unchanged.
const DRAGON_RULES=Object.freeze({...LEGACY_RULES,dragonSequence:true,dragonChow:true});
const WIND_RULES=Object.freeze({...DRAGON_RULES,windSequence:true,windChow:true});
const RULES=Object.freeze({...WIND_RULES,dealerPolicy:'winner-or-triple-discarder'});
function validateRules(rules){
 if(!rules||typeof rules!=='object')throw Error('规则配置无效');
 const expected=rules.dealerPolicy===RULES.dealerPolicy?RULES:
  rules.windSequence!==undefined||rules.windChow!==undefined?WIND_RULES:
  rules.dragonSequence===undefined&&rules.dragonChow===undefined?LEGACY_RULES:DRAGON_RULES;
 for(const key of Object.keys(expected))if(JSON.stringify(rules[key])!==JSON.stringify(expected[key]))throw Error('不支持的规则：'+key);
 for(const key of ['dragonSequence','dragonChow','windSequence','windChow'])
  if(rules[key]!==expected[key])throw Error('字牌规则无效：'+key);
 return rules;
}
module.exports={RULES,WIND_RULES,DRAGON_RULES,LEGACY_RULES,validateRules};
