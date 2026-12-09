'use strict';
const {name}=require('./engine/tiles');
const {tileHTML,faceOfType,escape:esc}=require('./tiles');
const rules=require('./rules');
const {EXAMPLES,SEQUENCES,isSequence,teachingExample,huExample,responseExample,effectiveExample,baoEstimate,baseScore}=require('./teaching');

const images=(types,bao=null)=>'<div class="lesson-tiles">'+types.map(type=>tileHTML(faceOfType(type),{bao:type===bao,size:'lesson-tile'})).join('')+'</div>';
const chapter=(id,title,body)=>'<section class="lesson-card" id="'+id+'"><h2 tabindex="-1">'+title+'</h2>'+body+'</section>';
const textBlock=(...indices)=>'<div class="lesson-columns">'+indices.map(i=>'<div><h3>'+esc(rules[i].title)+'</h3><p>'+esc(rules[i].text)+'</p></div>').join('')+'</div>';
function layout(header,id,title,intro,chapters) {
  return '<main class="lobby lesson-page">'+header+'<button type="button" class="lesson-close" data-action="home" aria-label="关闭介绍并返回首页"><span aria-hidden="true">×</span></button><div class="lesson-shell'+(id==='rules-title'?' rules-page':'')+'"><div class="lesson-hero"><h1 id="'+id+'" tabindex="-1">'+title+'</h1><p>'+intro+'</p></div><nav class="lesson-nav" aria-label="章节">'+chapters.map(([key,label])=>'<button class="outline" data-lesson-anchor="'+key+'">'+label+'</button>').join('')+'</nav>'+chapters.map(([key,label,body])=>chapter(key,label,body)).join('')+'</div></main>';
}
const select=(id,label,options)=>'<label class="lesson-control"><span>'+label+'</span><select id="'+id+'">'+options.map((value,i)=>'<option value="'+i+'">'+esc(value)+'</option>').join('')+'</select></label>';
function rulesLesson(header) {
  return layout(header,'rules-title','余干麻将玩法教学','从认牌、摸打到胡牌结算。各教学案例独立运行。',[
    ['lesson-tiles','34 种牌面',[['万',9,9],['筒',18,9],['条',0,9],['字牌',27,7]].map(([label,start,count])=>'<div class="lesson-suit"><h3>'+label+'</h3><div>'+Array.from({length:count},(_,i)=>'<figure data-lesson-face="'+(start+i)+'">'+tileHTML(faceOfType(start+i),{size:'lesson-tile'})+'<figcaption>'+name(start+i)+'</figcaption></figure>').join('')+'</div></div>').join('')],
    ['lesson-round','座位与开局','<div class="seat-diagram" aria-label="四人座位"><span>左家</span><span>对家</span><span>右家</span><strong>自己</strong></div>'+textBlock(0,1)+'<ol class="lesson-flow"><li>掷骰定庄</li><li>开牌与定宝</li><li>摸牌并出牌</li><li>响应或轮到下一家</li><li>胡牌或流局</li></ol>'],
    ['lesson-actions','吃碰杠胡',textBlock(8,3,7)+'<div class="lesson-columns"><div><h3>检验顺子</h3>'+select('sequence-choice','选择三张牌',SEQUENCES.map(k=>k.map(name).join('、')))+'<div id="sequence-demo" aria-live="polite"></div>'+images([27,27,27])+'<p>三张东组成刻子。</p></div><div><h3>检验胡牌</h3>'+select('hu-choice','选择手牌',['完整组合','缺少一张六条','白板替代缺张'])+'<div id="hu-demo" aria-live="polite"></div></div></div><div class="lesson-experiment"><h3>响应裁决</h3><div id="response-demo" aria-live="polite"></div><button class="outline" data-response-next>提交吃牌意向</button></div>'],
    ['lesson-bao','宝牌与飞宝',textBlock(1,6)+images([33],33)+'<p>例题中白板是宝牌。胡牌例题可查看引擎给出的实际替代目标。</p><button class="outline" data-hu-bao>查看白板替代示例</button>'],
    ['lesson-score','底分、倍率与下一局',textBlock(4,5,9,10)]
  ]);
}
const routeValue=value=>Number.isFinite(value)?value:'不适用';
function rankTable(rows,bao) {
  if(!rows.length)return '';
  const low=Math.min(...rows.map(x=>x.value)),high=rows[0].value;
  return '<div class="rank-scroll" tabindex="0" aria-label="候选弃牌评分"><table class="rank-table"><thead><tr><th scope="col">排名</th><th scope="col">候选弃牌</th><th scope="col">向听</th><th scope="col">进张数</th><th scope="col">路线向听估值</th><th scope="col">综合评分</th></tr></thead><tbody>'+rows.map((row,i)=>'<tr data-rank-type="'+row.type+'" data-rank-score="'+row.value+'"><td>'+(i+1)+'</td><th scope="row">'+tileHTML(faceOfType(row.type),{size:'lesson-tile',bao:row.type===bao})+'<span>'+name(row.type)+'</span></th><td>'+row.shanten+'</td><td>'+row.effective+' 张</td><td class="rank-routes">普通 '+routeValue(row.routes.normal)+'<br>碰碰 '+routeValue(row.routes.triplets)+'<br>十三烂 '+routeValue(row.routes.scattered)+'</td><td><strong>'+row.value.toFixed(2)+'</strong><span class="rank-bar" aria-hidden="true" style="--score-fill:'+(high===low?100:Math.round(100*(row.value-low)/(high-low)))+'%"></span></td></tr>').join('')+'</tbody></table></div><p class="lesson-note">条长按本组最高、最低综合分归一化。路线向听为估值，综合分按实际返回值排序。</p>';
}
function algorithmLesson(header) {
  return layout(header,'algorithm-title','博弈算法实验室','用独立牌局重算候选弃牌。所有排名来自游戏正在使用的弃牌评估函数。',[
    ['algorithm-flow','AI 决策流程','<ol class="lesson-flow"><li>读取本座视图与合法动作</li><li>先检查胡牌和亮四宝</li><li>弃牌按牌种枚举</li><li>估算路线向听与进张</li><li>加入飞宝和公开牌偏好</li><li>判断自身杠牌，再按难度选择</li><li>交由引擎提交合法动作</li></ol><p>面对他家弃牌时，算法先比较过牌基线，再评估吃、碰、杠。所有成功动作由引擎裁决。</p>'],
    ['algorithm-shanten','向听数与胡牌','<div class="lesson-columns"><div><h3>普通路线</h3><p>递归枚举同花色的面子、两张搭子和将，保存局部结果并与字牌组合。</p></div><div><h3>特殊路线</h3><p>碰碰胡用动态规划比较各牌种作刻子或将时的代价。十三烂枚举花色间隔组合及字牌数。整手路线估值也缓存。</p></div></div><p>向听数越小越接近成牌。算法估计为 0 时，用完整胡牌判定逐个验证进张；合法胡牌以规则引擎的证据为准。</p><div id="shanten-demo"></div>'],
    ['algorithm-waits','有效进张','<p>按每种牌四张扣减本人手牌、指示牌、公开副露和有效弃牌。计算不会查看他家暗手或剩余牌墙。较远牌型根据向听估值的变化筛选进张。</p><div id="wait-demo"></div>'],
    ['algorithm-formula','评分公式实验','<p class="score-equation">V<sub>base</sub> = −100 × S + 0.7 × E</p><div class="formula-controls"><label>向听数 S <output id="formula-s-value">1</output><input id="formula-s" type="range" min="0" max="6" value="1"></label><label>有效进张张数 E <output id="formula-e-value">8</output><input id="formula-e" type="range" min="0" max="60" value="8"></label></div><p>基础分 <strong id="formula-result" aria-live="polite">−94.40</strong></p><p>完整评估还为打出宝牌增加预期飞宝奖励差额，按向听档对应的权重折算。对有至少三组副露的对手，公开已见同种牌越多，该弃牌可获得少量加分。此处滑块只计算基础分。</p>'],
    ['algorithm-rank','真实候选评估',select('experiment-choice','教学场景',EXAMPLES.map(x=>x.title))+'<div id="experiment-result" aria-live="polite"></div>'],
    ['algorithm-difficulty','休闲与挑战','<div class="lesson-columns"><div><h3>挑战模式</h3><p>优先采用评分最高的弃牌。吃碰杠需超过过牌基线 1.5 分。</p></div><div><h3>休闲模式</h3><p>最多在前四个合适候选中按 50%、27%、17%、6% 的区间选择。最优候选至少两向听时允许落后一个向听；宝牌只在排名第一时入选。响应需超过过牌基线 7 分。</p></div></div><p>两种模式均优先合法胡牌和亮四宝。休闲模式用可见状态生成独立随机值，不消耗牌局的随机序列。</p>']
  ]);
}
function wireLearning(root,page) {
  const get=id=>root.querySelector('#'+id);
  function jump(id) {
    const section=get(id);
    section?.scrollIntoView({block:'start'});
    section?.querySelector('h2')?.focus({preventScroll:true});
  }
  root.querySelectorAll('[data-lesson-anchor]').forEach(button=>button.onclick=()=>jump(button.dataset.lessonAnchor));
  if(page==='rules') {
    const sequence=get('sequence-choice'),hu=get('hu-choice');
    sequence.onchange=()=>{
      const types=SEQUENCES[Number(sequence.value)];
      get('sequence-demo').innerHTML=images(types)+'<p><strong>'+(isSequence(types)?'可以组成顺子':'不能组成顺子')+'</strong></p>';
    };
    hu.onchange=()=>{
      const {types,result}=huExample(Number(hu.value));
      get('hu-demo').innerHTML=images(types,33)+'<p><strong>'+(result?esc(result.label):'当前手牌无法胡牌')+'</strong></p>'+
        (result?.substitutions.length?result.substitutions.map(x=>'<div class="wild-pair">'+images([x.fromType],33)+'<span>→</span>'+images([x.toType])+'<span>'+name(x.fromType)+'替代'+name(x.toType)+'</span></div>').join(''):'');
    };
    sequence.onchange();hu.onchange();
    root.querySelector('[data-hu-bao]').onclick=()=>{hu.value='2';hu.onchange();get('hu-demo').scrollIntoView({block:'center'});hu.focus({preventScroll:true});};
    const response=root.querySelector('[data-response-next]');
    let step=0;
    const scene=responseExample();
    const statuses=['上家弃牌后，引擎给出合法吃牌选项。','真人提交吃牌意向后，副露为 '+scene.interim+' 组，继续等待其他玩家。','另一位玩家过牌后，引擎'+(scene.final?'裁决吃牌，公开区增加 1 组顺子。':'尚未裁决为吃牌。')];
    const paint=()=>{
      get('response-demo').innerHTML=images(scene.types)+'<p>'+statuses[step]+'</p>';
      response.textContent=['提交吃牌意向','提交另一家过牌','重置案例'][step];
    };
    response.onclick=()=>{step=(step+1)%statuses.length;paint();};paint();
  }
  if(page==='algorithm') {
    const ready=teachingExample(1),wait=effectiveExample(ready);
    const bao=teachingExample(2),estimates=baoEstimate(bao);
    get('shanten-demo').innerHTML='<p>听牌例中打出 '+name(wait.row.type)+' 后为 0 向听。持宝例评分第一的弃牌后，启用宝牌估值为 '+estimates[0]+'，按本牌估值为 '+estimates[1]+'。</p>';
    get('wait-demo').innerHTML='<p>同一听牌例由胡牌判定验证出 <strong>'+wait.kinds.length+' 种</strong>，按公开信息估算还有 <strong>'+wait.total+' 张</strong>。</p><div class="wait-tiles">'+wait.kinds.map(x=>'<figure>'+tileHTML(faceOfType(x.type),{size:'lesson-tile'})+'<figcaption>'+name(x.type)+' · '+x.available+' 张</figcaption></figure>').join('')+'</div>';
    const s=get('formula-s'),e=get('formula-e');
    s.oninput=e.oninput=()=>{get('formula-s-value').textContent=s.value;get('formula-e-value').textContent=e.value;get('formula-result').textContent=baseScore(Number(s.value),Number(e.value)).toFixed(2);};s.oninput();
    const example=get('experiment-choice');
    example.onchange=()=>{
      const data=teachingExample(Number(example.value));
      get('experiment-result').innerHTML='<p>教学手牌 · 宝牌为 '+name(data.bao)+'</p>'+images(data.types,data.bao)+rankTable(data.rows,data.bao)+'<p class="lesson-note">本次课程案例计算 '+data.elapsed.toFixed(1)+' 毫秒。</p>';
    };example.onchange();
  }
}
module.exports={rulesLesson,algorithmLesson,wireLearning,rankTable};