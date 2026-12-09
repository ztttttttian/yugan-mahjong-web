'use strict';
const {name}=require('./engine/tiles');
const {faceOfType,tileHTML}=require('./tiles');
const {MODES,ACTION_NAMES}=require('./advice');
const {rankTable}=require('./learning');
const modeOptions=mode=>MODES.map(([value,label])=>'<option value="'+value+'"'+(value===mode?' selected':'')+'>'+label+'</option>').join('');
function hintPanel(mode,result,view) {
  const settings='<label class="lesson-control"><span>提示模式</span><select data-preference="hintMode">'+modeOptions(mode)+'</select></label>';
  if(mode==='off')return settings+'<p>出牌推荐已关闭。</p>';
  if(!result)return settings+'<p role="status">正在评估当前合法操作…</p>';
  if(result.error)return settings+'<p role="status">暂时无法计算提示，仍可正常操作。</p>';
  const top=result.rows[0];
  const legalNames=[...view.groups.keys()].map(key=>ACTION_NAMES[key]).filter(Boolean);
  let body=result.canHu?'<p class="hint-callout"><strong>当前可以胡牌</strong>，可直接按牌桌上的「胡」。</p>':'';
  if(top) {
    body+='<p class="hint-callout">'+tileHTML(faceOfType(top.type),{size:'lesson-tile',bao:top.type===view.baoType})+'<strong>建议打 '+name(top.type)+'</strong><button class="gold" data-action="hint-select">选中推荐牌</button></p>';
    if(mode==='detail')body+='<p>该牌在合法候选中综合评分第一，弃牌后为 '+top.shanten+' 向听，预计有 '+top.effective+' 张有效进张。进张是实体牌张数，同种牌可有多张。</p>'+rankTable(result.rows,view.baoType)+'<p class="lesson-note">弃牌推荐选综合评分最高的一项。休闲电脑在合适的候选中按自身策略选牌。本次提示计算 '+result.elapsed.toFixed(1)+' 毫秒。</p>';
  }
  if(result.suggestion&&!result.canHu)body+='<p class="hint-callout"><strong>建议'+ACTION_NAMES[result.suggestion]+'</strong> · 使用当前难度的实际策略。</p>';
  if(legalNames.length)body+='<p>当前合法操作 · '+legalNames.join('、')+(top?'、出牌':'')+'。</p>';
  return settings+body;
}
module.exports={hintPanel,modeOptions};