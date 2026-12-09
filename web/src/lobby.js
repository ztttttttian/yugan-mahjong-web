'use strict';

const {tileHTML,faceOfType,escape:esc}=require('./tiles');
const rules=require('./rules');
const {rulesLesson,algorithmLesson}=require('./learning');
const {TRACK_CHOICES}=require('./audio');

const SPEEDS=[['fast','快 · 约 1.4 秒'],['normal','适中 · 约 2.6 秒'],['relaxed','慢 · 约 4 秒']];
const DIFFICULTIES=[['casual','休闲'],['challenge','挑战']];

function optionsHTML(choices,selected) {
  return choices.map(([value,label])=>'<option value="'+value+'"'+(value===selected?' selected':'')+'>'+label+'</option>').join('');
}

function lobbyHeader() {
  return '<header class="lobby-nav"><button class="lobby-brand" data-action="home" aria-label="临桌首页"><span aria-hidden="true">临</span>临桌</button>'+
    '<nav aria-label="大厅导航"><button data-action="lobby-rules">玩法教学</button><button data-action="lobby-algorithm">算法实验室</button><button data-action="lobby-settings">设置</button><button data-action="lobby-sound">声音</button></nav></header>';
}

function tileArtwork() {
  return '<div class="lobby-art" aria-hidden="true"><div class="art-disc"><div class="art-ring"></div><div class="art-tiles">'+
    [5,31,13].map((type,i)=>tileHTML(faceOfType(type),{size:'hero-tile hero-tile-'+i})).join('')+
    '</div></div></div>';
}

function homeHTML(saved) {
  const resume=saved?'<button class="outline lobby-continue" data-action="continue">'+(saved.settlement?'查看上一局结算':'继续已有对局')+'</button>':'';
  return '<main class="lobby lobby-home">'+lobbyHeader()+
    '<section class="lobby-hero" aria-labelledby="lobby-title">'+tileArtwork()+
    '<div class="lobby-copy"><p class="lobby-kicker">余干麻将 <span></span> 本地人机</p>'+
    '<h1 id="lobby-title" tabindex="-1">临桌<span>。</span></h1>'+
    '<p class="lobby-tagline">一人入座，三位电脑牌友。</p><p class="lobby-description">从摸到一张宝，到细看一局输赢。</p>'+
    '<div class="lobby-actions"><button class="gold lobby-primary" data-action="setup">开始游戏 <span aria-hidden="true">↗</span></button>'+resume+'</div>'+
    (saved?'<p class="lobby-save">已保存 · 第 '+saved.round+' 局</p>':'')+
    '<div class="lobby-learn"><button class="outline" data-action="lobby-rules">学习余干麻将</button><button class="outline" data-action="lobby-algorithm">探索博弈算法</button></div>'+
    '</div></section><footer class="lobby-footer"><span>四人牌桌 · 本地积分</span><span>按余干自定义规则开桌</span></footer></main>';
}

function setupHTML(draft,hasSave) {
  return '<main class="lobby lobby-setup">'+lobbyHeader()+'<section class="setup-content" aria-labelledby="setup-title">'+
    '<div class="setup-intro"><button class="setup-back" data-action="home">← 返回首页</button>'+
    '<h1 id="setup-title" tabindex="-1">开局设置</h1><p>选好打法和节奏，四席即开。</p></div>'+
    '<form id="setup-form" class="setup-form"><fieldset><legend>电脑打法</legend><div class="difficulty-options">'+
    DIFFICULTIES.map(([value,label])=>'<label><input type="radio" name="difficulty" value="'+value+'"'+(draft.difficulty===value?' checked':'')+'><span><strong>'+label+'</strong><small>'+
      (value==='casual'?'出牌变化更多，适合练习':'优先选择成牌效率较高的出牌')+'</small></span></label>').join('')+
    '</div></fieldset><label class="setup-row"><span>出牌节奏</span><select name="speed">'+optionsHTML(SPEEDS,draft.speed)+'</select></label>'+
    '<label class="setup-row"><span>自动理牌</span><input type="checkbox" name="sorted" role="switch"'+(draft.sorted?' checked':'')+'></label>'+
    '<label class="setup-row"><span>牌桌动效</span><input type="checkbox" name="animations" role="switch"'+(draft.animations?' checked':'')+'></label>'+
    (hasSave?'<label class="setup-replace"><input type="checkbox" name="replace" required> 我确认用新对局覆盖当前存档。</label>':'')+
    '<button class="gold lobby-primary" type="submit">确认开局 <span aria-hidden="true">↗</span></button></form></section></main>';
}

function musicSettings(preferences) {
  return '<div class="settings-page-intro"><h3>背景音乐</h3><p>自动模式随大厅和牌桌切换。开启或选择曲目后可立即播放。</p></div>'+
    '<label class="setting-row"><span>背景音乐</span><input type="checkbox" role="switch" data-preference="music"'+(preferences.music?' checked':'')+'></label>'+
    '<label class="setting-row"><span>曲目</span><select data-preference="musicTrack">'+optionsHTML(TRACK_CHOICES,preferences.musicTrack)+'</select></label>'+
    '<label class="setting-row"><span>音乐音量</span><span class="volume-control"><input type="range" min="0" max="100" step="1" data-preference="musicVolume" value="'+
    Math.round(preferences.musicVolume*100)+'"><output>'+Math.round(preferences.musicVolume*100)+'%</output></span></label>';
}

function rulesContent() {
  return '<div class="rule-list">'+rules.map(rule=>'<section><h3>'+esc(rule.title)+'</h3><p>'+esc(rule.text)+'</p></section>').join('')+'</div>';
}
function rulesPageHTML() {
  return rulesLesson(lobbyHeader());
}
module.exports={homeHTML,setupHTML,musicSettings,rulesContent,rulesPageHTML,algorithmPageHTML:()=>algorithmLesson(lobbyHeader())};
