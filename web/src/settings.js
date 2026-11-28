'use strict';
const rules=require('./rules');
const {escape:esc}=require('./tiles');
const TABS=[['rules','游戏规则'],['sound','声音设置'],['game','牌局设置']];
function settingRow(label,control,note='') {
  return '<label class="setting-row"><span>'+label+(note?'<small>'+note+'</small>':'')+'</span>'+control+'</label>';
}
function checkbox(key,label,preferences,note='') {
  return settingRow(label,'<input type="checkbox" role="switch" data-preference="'+key+'" '+(preferences[key]?'checked':'')+'>',note);
}
function settingsHTML(app) {
  const p=app.preferences,tab=app.settingsTab;
  let content='';
  if(tab==='rules') content='<div class="rule-list">'+rules.map(r=>'<section><h3>'+esc(r.title)+'</h3><p>'+esc(r.text)+'</p></section>').join('')+'</div>';
  if(tab==='sound') content='<div class="settings-page-intro"><h3>游戏音效</h3><p>出牌时播放轻响，可随时关闭。</p></div>'+checkbox('sound','游戏音效',p)+
    settingRow('音量','<span class="volume-control"><input type="range" min="0" max="100" step="1" data-preference="volume" aria-label="音量" value="'+Math.round(p.volume*100)+'" '+(!p.sound?'disabled':'')+'><output>'+Math.round(p.volume*100)+'%</output></span>')+
    '<div class="settings-actions"><button class="outline" data-action="sound-preview" '+(!p.sound?'disabled':'')+'>试听音效</button></div>';
  if(tab==='game') {
    const speed='<select data-preference="speed" aria-label="电脑出牌速度">'+[['fast','快（约1.4秒）'],['normal','适中（约2.6秒）'],['relaxed','慢（约4秒）']].map(([v,t])=>'<option value="'+v+'" '+(p.speed===v?'selected':'')+'>'+t+'</option>').join('')+'</select>';
    const difficulty='<select data-preference="difficulty" aria-label="电脑打法">'+[['casual','休闲'],['challenge','挑战']].map(([v,t])=>'<option value="'+v+'" '+(p.difficulty===v?'selected':'')+'>'+t+'</option>').join('')+'</select>';
    content=settingRow('电脑出牌速度',speed)+settingRow('电脑打法',difficulty,'休闲打法更宽松，挑战打法更积极。')+checkbox('sorted','自动理牌',p)+checkbox('animations','开牌与宝牌动效',p)+
      '<section class="table-management"><h3>当前牌桌</h3><p>第'+app.state.round+'局'+(app.mode==='replay'?'，正在查看复盘':'，对局自动保存')+'。</p>'+
      (app.confirmNew?'<div class="new-confirmation"><p>重新洗牌并随机发牌，四人的积分从零开始。</p><div class="settings-actions"><button class="outline" data-action="cancel-new">保留当前牌局</button><button class="gold" data-action="new-confirm">确认随机发牌</button></div></div>':'<div class="settings-actions"><button class="outline" data-action="new">重新随机发牌</button>'+(app.mode==='replay'?'<button class="outline" data-action="back">回到正常牌局</button>':'')+'</div>')+'</section>'+
      '<section class="table-management"><h3>复盘</h3><div class="settings-actions"><button class="outline" data-action="import">导入复盘</button><button class="outline" data-action="export" '+(app.mode!=='normal'?'disabled':'')+'>导出本桌复盘</button></div></section>';
  }
  return '<div class="settings-tabs" role="tablist" aria-label="设置分类">'+TABS.map(([id,label])=>'<button role="tab" id="tab-'+id+'" data-settings-tab="'+id+'" aria-controls="settings-panel" aria-selected="'+(tab===id)+'" tabindex="'+(tab===id?'0':'-1')+'">'+label+'</button>').join('')+'</div><section class="settings-panel" id="settings-panel" role="tabpanel" aria-labelledby="tab-'+tab+'">'+content+'</section>';
}
module.exports={settingsHTML,TABS};
