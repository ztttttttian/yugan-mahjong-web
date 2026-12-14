'use strict';
const {RULES:LEGACY_RULES}=require('../../../web/src/engine/config.js');
const RULES=Object.freeze({...LEGACY_RULES,dragonSequence:true,dragonChow:true});
function validateRules(rules){
 if(!rules||typeof rules!=='object')throw Error('规则配置无效');
 const expected=rules.dragonSequence===undefined&&rules.dragonChow===undefined?LEGACY_RULES:RULES;
 for(const key of Object.keys(expected))if(JSON.stringify(rules[key])!==JSON.stringify(expected[key]))throw Error('不支持的规则：'+key);
 if(rules.dragonSequence!==expected.dragonSequence||rules.dragonChow!==expected.dragonChow)throw Error('三元牌规则无效');
 return rules;
}
module.exports={RULES,LEGACY_RULES,validateRules};
