'use strict';
const {musicSettings,rulesContent}=require('./lobby');
const {modeOptions}=require('./hint-panel');
const TABS=[['rules','游戏规则'],['sound','声音设置'],['game','牌局设置']];
function settingRow(label,control,note='') {
  return '<label class="setting-row"><span>'+label+(note?'<small>'+note+'</small>':'')+'</span>'+control+'</label>';
}
function checkbox(key,label,preferences,note='') {
  return settingRow(label,'<input type="checkbox" role="switch" data-preference="'+key+'" '+(preferences[key]?'checked':'')+'>',note);
}
function volumeRow(label,key,toggle,p) {
  const percent=Math.round(p[key]*100);
  return settingRow(label,'<span class="volume-control"><input type="range" min="0" max="100" step="1" data-preference="'+key+
    '" aria-label="'+label+'" value="'+percent+'" '+(!p[toggle]?'disabled':'')+'><output>'+percent+'%</output></span>');
}
function preview(action,label,enabled) {
  return '<div class="settings-actions"><button class="outline" data-action="'+action+'" '+(!enabled?'disabled':'')+'>'+label+'</button></div>';
}
function settingsHTML(app) {
  const p=app.preferences,tab=app.settingsTab;
  let content='';
  if(tab==='rules') content=rulesContent();
  if(tab==='sound') content='<div class="settings-page-intro"><h3>游戏音效</h3><p>只为已生效的动作播放反馈。</p></div>'+checkbox('sound','游戏音效',p)+
    volumeRow('音效音量','volume','sound',p)+preview('sound-preview','试听音效',p.sound)+musicSettings(p)+preview('music-preview','试听／启用音乐',p.music)+
    '<div class="settings-page-intro"><h3>中文语音</h3><p>优先使用已收录的本地语音，其次尝试系统中文语音。不可用时仍可使用音效和视觉提示。</p></div>'+
    checkbox('voice','中文语音',p)+volumeRow('语音音量','voiceVolume','voice',p)+preview('voice-preview','试听中文语音',p.voice)+
    '<div class="settings-page-intro"><h3>界面反馈</h3></div>'+checkbox('uiSound','按钮点击音',p)+volumeRow('点击音量','uiVolume','uiSound',p)+
    '<div class="settings-actions"><button class="outline" data-action="audio-defaults">恢复声音默认设置</button></div>';
  if(tab==='game') {
    const speed='<select data-preference="speed" aria-label="电脑出牌速度">'+[['fast','快（约1.4秒）'],['normal','适中（约2.6秒）'],['relaxed','慢（约4秒）']].map(([v,t])=>'<option value="'+v+'" '+(p.speed===v?'selected':'')+'>'+t+'</option>').join('')+'</select>';
    const difficulty='<select data-preference="difficulty" aria-label="电脑打法">'+[['casual','休闲'],['challenge','挑战']].map(([v,t])=>'<option value="'+v+'" '+(p.difficulty===v?'selected':'')+'>'+t+'</option>').join('')+'</select>';
    content=settingRow('电脑出牌速度',speed)+settingRow('电脑打法',difficulty,'休闲打法更宽松，挑战打法更积极。')+settingRow('智能提示','<select data-preference="hintMode" aria-label="智能提示模式">'+modeOptions(p.hintMode)+'</select>')+checkbox('sorted','自动理牌',p)+checkbox('animations','开牌与宝牌动效',p)+(app.page==='table'?(
      '<section class="table-management"><h3>当前牌桌</h3><p>第'+app.state.round+'局'+(app.mode==='replay'?'，正在查看复盘':'，对局自动保存')+'。</p>'+
      (app.confirmNew?'<div class="new-confirmation"><p>重新洗牌并随机发牌，四人的积分从零开始。</p><div class="settings-actions"><button class="outline" data-action="cancel-new">保留当前牌局</button><button class="gold" data-action="new-confirm">确认随机发牌</button></div></div>':'<div class="settings-actions"><button class="outline" data-action="new">重新随机发牌</button>'+(app.mode==='replay'?'<button class="outline" data-action="back">回到正常牌局</button>':'')+'</div>')+'<div class="settings-actions">'+(app.mode==='normal'&&!app.state.settlement?'<button class="outline" data-action="'+(app.resumeAfterModal?'pause-hold':'resume-from-settings')+'">'+(app.resumeAfterModal?'保持暂停':'继续对局')+'</button>':'')+'<button class="outline" data-action="home">'+(app.mode==='replay'?'返回首页':'保存并返回首页')+'</button></div></section>'):'')+
      '<section class="table-management"><h3>复盘</h3><div class="settings-actions"><button class="outline" data-action="import">导入复盘</button><button class="outline" data-action="export" '+(app.mode!=='normal'||app.page!=='table'?'disabled':'')+'>导出本桌复盘</button></div></section>';
  }
  return '<div class="settings-tabs" role="tablist" aria-label="设置分类">'+TABS.map(([id,label])=>'<button role="tab" id="tab-'+id+'" data-settings-tab="'+id+'" aria-controls="settings-panel" aria-selected="'+(tab===id)+'" tabindex="'+(tab===id?'0':'-1')+'">'+label+'</button>').join('')+'</div><section class="settings-panel" id="settings-panel" role="tabpanel" aria-labelledby="tab-'+tab+'">'+content+'</section>';
}
module.exports={settingsHTML,TABS};
