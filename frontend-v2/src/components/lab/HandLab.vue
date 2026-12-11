<script setup>
import { computed, ref, shallowRef, watch } from 'vue';
import { ArrowRight, FlaskConical, Play, RotateCcw } from '@lucide/vue';
import { examples, paths, proofNames } from '../../lab/analysis.js';
import { download } from '../../lab/export.js';
import { useLabWorker } from '../../lab/useWorker.js';
import { faceOfType } from '../../adapters/public-events.js';
import { faceUrl, names } from '../../game3d/tiles.js';
import TileStrip from '../TileStrip.vue';
import LabChart from './LabChart.vue';

const props = defineProps({ mode: String, initialDraft: Object });
const titles = { hu: '胡牌判定', shape: '向听数与有效进张', discard: '智能出牌实验' };
const faces = Array.from({ length: 34 }, (_, type) => ({ type, face: faceOfType(type) }));
const preset = ref(props.initialDraft ? -1 : 0);
const target = ref('hand');
const pending = ref(false);
const draft = ref({});
const result = shallowRef(null);
const previous = shallowRef(null);
const snapshot = shallowRef(null);
const chosen = ref(0);
const chosenKind = ref(0);
const selectedMetric = ref('shanten');
const selectedStrategy = ref('challenge');
const group = ref({ seat: 0, kind: 'CHOW', types: [] });
const validation = ref('');
const quantities = { CHOW: 3, PONG: 3, EXPOSED_KONG: 4, ADDED_KONG: 4, CONCEALED_KONG: 4 };
const meldNames = { CHOW: '吃', PONG: '碰', EXPOSED_KONG: '明杠', ADDED_KONG: '补杠', CONCEALED_KONG: '暗杠' };
const { start, stop, error } = useLabWorker(({ result: data }) => {
  pending.value = false;
  result.value = data;
  chosen.value = 0;
  chosenKind.value = 0;
});
watch(error, value => { if (value) pending.value = false; });
const metric = computed(() => ({
  shanten: ['弃牌后向听', '向听'],
  estimatedCopies: ['弃牌后有效余张', '张'],
  value: ['候选综合评分', '分'],
})[selectedMetric.value]);
const candidate = computed(() => result.value?.candidates?.[chosen.value]);
const kinds = computed(() => candidate.value?.kinds ?? result.value?.kinds ?? []);
const selectedKind = computed(() => kinds.value[chosenKind.value]);
const expectedSize = computed(() => (props.mode === 'shape' ? 13 : 14) -
  3 * draft.value.melds.filter(item => item.seat === 0).length);
const edited = computed(() => result.value && JSON.stringify(draft.value) !== JSON.stringify(snapshot.value));
const plain = value => JSON.parse(JSON.stringify(value));
const tileCards = types => types.map(type => ({ face: faceOfType(type) }));

function load() {
  stop();
  pending.value = false;
  error.value = '';
  validation.value = '';
  result.value = previous.value = null;
  const example = examples[preset.value];
  draft.value = example ? { hand: example.hand.slice(0, props.mode === 'shape' ? -1 : undefined),
    bao: example.bao, melds: plain(example.melds ?? []), discards: [...(example.discards ?? [])] } : plain(props.initialDraft);
  group.value.types = [];
}
load();
function add(type) {
  validation.value = '';
  if (target.value === 'meld') {
    if (group.value.types.length < quantities[group.value.kind]) group.value.types.push(type);
    else validation.value = '这组牌已满，可以移除其中一张或先添加副露。';
    return;
  }
  const list = draft.value[target.value];
  if (target.value === 'hand' && list.length >= 14 || target.value === 'discards' && list.length >= 83) {
    validation.value = '此区已达到张数上限。'; return;
  }
  const visible = draft.value.hand.concat(draft.value.discards, draft.value.melds.flatMap(item => item.types));
  if (visible.filter(face => face === type).length >= 4) { validation.value = '同种牌最多四张。'; return; }
  list.push(type);
}
function addMeld() {
  if (group.value.types.length !== quantities[group.value.kind]) {
    validation.value = '需选满 ' + quantities[group.value.kind] + ' 张才能添加副露。'; return;
  }
  draft.value.melds.push(plain(group.value));
  group.value.types = [];
  validation.value = '';
}
function run() {
  validation.value = '';
  if (draft.value.hand.length !== expectedSize.value) { validation.value = '请将手牌调整为 ' + expectedSize.value + ' 张。'; return; }
  if (result.value) previous.value = result.value;
  result.value = null;
  pending.value = true;
  snapshot.value = plain(draft.value);
  start('analyze', { draft: snapshot.value, mode: props.mode });
}
function selectCandidate(index) { chosen.value = index; chosenKind.value = 0; }
function save() { download('手牌算法实验.json', JSON.stringify({ mode: props.mode, input: snapshot.value, result: result.value }, null, 2)); }
</script>

<template>
  <section class="hand-lab">
    <header class="lab-heading"><p><FlaskConical :size="17" />手牌实验</p><h1>{{ titles[mode] }}</h1>
      <p>使用独立构造的手牌与公开牌。点击牌面添加，点击已选牌可移除。</p></header>
    <div class="lab-editor">
      <div class="lab-form">
        <label>预设 <select v-model="preset" @change="load"><option v-if="initialDraft" :value="-1">复盘动作前的实验草稿</option><option v-for="(item, i) in examples" :key="item.name" :value="i">{{ item.name }}</option></select></label>
        <p v-if="preset === -1">编辑和运行仅影响实验草稿，原棋谱保持原样。</p>
        <label>宝牌 <select v-model.number="draft.bao"><option v-for="item in faces" :key="item.type" :value="item.type">{{ names[item.face] }}</option></select></label>
        <button type="button" class="lab-action" @click="load"><RotateCcw :size="15" />重置预设</button>
      </div>
      <div class="lab-hand"><strong>手牌 {{ draft.hand.length }} / {{ expectedSize }}</strong>
        <div class="lab-tiles" aria-label="已选手牌"><button v-for="(type, i) in draft.hand" :key="i" type="button"
          :aria-label="'移除' + names[faceOfType(type)]" @click="draft.hand.splice(i, 1)"><img :src="faceUrl(faceOfType(type))" :alt="names[faceOfType(type)]"></button></div>
      </div>
      <div class="lab-tiles catalogue" aria-label="牌种选择">
        <button v-for="item in faces" :key="item.type" type="button" :aria-label="'添加' + names[item.face]" @click="add(item.type)">
          <img :src="faceUrl(item.face)" :alt="names[item.face]">
        </button>
      </div>
      <div class="lab-form">
        <label>添加到 <select v-model="target"><option value="hand">本人手牌</option><option value="discards">公开弃牌</option><option value="meld">待添加副露</option></select></label>
        <template v-if="target === 'meld'">
          <label>座位 <select v-model.number="group.seat"><option v-for="(seat, i) in ['本人','右家','对家','左家']" :key="seat" :value="i">{{ seat }}</option></select></label>
          <label>牌组 <select v-model="group.kind" @change="group.types = []"><option v-for="(label, code) in meldNames" :key="code" :value="code">{{ label }}</option></select></label>
          <button type="button" class="lab-action" @click="addMeld">添加副露 {{ group.types.length }} / {{ quantities[group.kind] }}</button>
          <div class="lab-tiles"><button v-for="(type,i) in group.types" :key="i" type="button" @click="group.types.splice(i,1)"><img :src="faceUrl(faceOfType(type))" :alt="'移除' + names[faceOfType(type)]"></button></div>
        </template>
      </div>
      <details v-if="draft.discards.length || draft.melds.length" open>
        <summary>编辑公开信息</summary>
        <div v-if="draft.discards.length" class="lab-tiles"><button v-for="(type, i) in draft.discards" :key="i" type="button"
          @click="draft.discards.splice(i, 1)"><img :src="faceUrl(faceOfType(type))" :alt="'移除公开弃牌' + names[faceOfType(type)]"></button></div>
        <div v-for="(item, i) in draft.melds" :key="i" class="lab-inline">
          <span>{{ ['本人','右家','对家','左家'][item.seat] }} · {{ meldNames[item.kind] }}</span><TileStrip :cards="tileCards(item.types)" />
          <button type="button" class="lab-action" @click="draft.melds.splice(i, 1)">移除此组</button>
        </div>
      </details>
      <div class="lab-inline">
        <button type="button" class="lab-action primary lab-run" :disabled="pending" @click="run"><Play :size="16" />{{ pending ? '正在计算' : '运行实验' }}</button>
        <button v-if="result" type="button" class="lab-action" @click="save">导出分析 JSON</button>
      </div>
      <p v-if="validation || error" role="alert">{{ validation || error }}</p>
      <p v-if="edited" role="status">输入有变动，以下为上次运行结果。</p>
    </div>
    <div v-if="result" class="lab-results" aria-live="polite">
      <p class="lab-time">实际计算 {{ result.elapsed.toFixed(3) }} ms<span v-if="mode === 'discard'">，其中原算法排序 {{ result.algorithmMs.toFixed(3) }} ms</span></p>
      <template v-if="mode === 'hu'">
        <h2>{{ result.proofs.length ? '判定：可胡' : '判定：未形成可胡牌型' }}</h2>
        <section v-for="proof in result.proofs" :key="proof.type" class="lab-proof">
          <h3>{{ proof.label }} · 底分 {{ proof.base }}</h3>
          <div class="lab-inline">
            <div v-for="(item,i) in proof.groups" :key="i"><strong>{{ proofNames[item.kind] }}</strong><TileStrip :cards="item.cards" /></div>
            <div v-for="(item,i) in proof.melds" :key="'open'+i"><strong>{{ meldNames[item.kind] }}</strong><TileStrip :cards="item.cards" /></div>
          </div>
        </section>
      </template>
      <template v-else-if="mode === 'shape'">
        <h2>分路径估值</h2>
        <dl class="lab-metrics"><div v-for="(value, path) in result.routes" :key="path"><dt>{{ paths[path] }}</dt>
          <dd>{{ value ?? '不适用' }}<small v-if="previous?.routes?.[path] != null">前次 {{ previous.routes[path] }}</small></dd></div></dl>
        <p>普通路径含宝近似值。三条路径有各自约束，综合最小值用于排序。</p>
      </template>
      <template v-else>
        <h2>候选比较</h2>
        <div class="lab-form">
          <label>图表指标 <select v-model="selectedMetric"><option value="shanten">向听</option><option value="estimatedCopies">有效余张</option><option value="value">综合评分</option></select></label>
          <label>查看策略 <select v-model="selectedStrategy"><option value="challenge">挑战</option><option value="casual">休闲</option></select></label>
        </div>
        <p v-for="decision in result.decisions.filter(item => item.difficulty === selectedStrategy)" :key="decision.difficulty">
          当前策略在仅允许弃牌的实验状态选择 <strong>{{ names[decision.face] }}</strong>。
        </p>
        <LabChart presentation :title="metric[0]" :subtitle="'真实 rankDiscards · ' + result.candidates.length + ' 个牌种'" :unit="metric[1]"
          :labels="result.candidates.map(row => names[row.face])" :series="[{ type:'bar', data:result.candidates.map(row => row[selectedMetric]) }]"
          :selected="chosen" @select="selectCandidate" />
        <div class="lab-candidates" aria-label="候选列表">
          <button v-for="(row,i) in result.candidates" :key="row.id" type="button" :aria-pressed="i === chosen" @click="selectCandidate(i)">
            <img :src="faceUrl(row.face)" :alt="names[row.face]"><b>第 {{ row.rank }}</b>
            <span>{{ row.shanten }} 向听 · 估 {{ row.estimatedCopies }} 张</span><small>{{ row.value.toFixed(3) }} 分</small>
          </button>
        </div>
        <p v-if="candidate"><b>{{ names[candidate.face] }}</b> · {{ candidate.isBao ? '本局宝牌' : '普通候选' }} · 本人暗手之外已知同种 {{ candidate.publicCopies }} 张。
          {{ result.candidates.filter(row => row.rank === candidate.rank).length > 1 ? '同分并列，按引擎牌种编号排序。' : '' }}</p>
        <details><summary>实际评分和策略口径</summary>
          <p>基础分 = −100 × 向听 + 0.7 × 有效余张。弃宝加飞宝奖励增量 × 向听权重（0 听 0.3、1 听 0.1、其余 0.015）× 0.15。</p>
          <p>再加 0.2 × 对手至少三组副露的人数 × 本人手牌外已见的同种张数。接口只返回总分，固定权重，分数属于排序指标。</p>
          <p>挑战优先排序首项，休闲在受限的前四个候选内作可重现抽样。正式引擎另会判断胡、亮四宝、杠和响应。</p>
        </details>
      </template>
      <section v-if="mode !== 'hu'" class="lab-effective">
        <h2>有效进张</h2>
        <p>{{ kinds.length }} 种 · 估计 {{ candidate?.estimatedCopies ?? result.estimated }} 张。根据可见牌扣除，包含可能在其他玩家手中的牌张。</p>
        <LabChart v-if="kinds.length" presentation title="逐牌种有效余张" :subtitle="'逐张调用真实判定 · ' + kinds.length + ' 种'" unit="张"
          :labels="kinds.map(row => names[row.face])" :series="[{ type:'bar', data:kinds.map(row => row.available) }]" :selected="chosenKind" @select="chosenKind = $event" />
        <div v-if="selectedKind" class="lab-inline"><TileStrip :cards="[selectedKind]" /><ArrowRight :size="17" />
          <span>估计 {{ selectedKind.available }} 张 · {{ selectedKind.win ? '此牌可形成引擎认可的胡牌' : selectedKind.before + ' → ' + selectedKind.after + ' 向听估值' }}</span></div>
        <p v-if="candidate?.kinds === null">源接口只返回总张数，本次逐种探测与总值未对齐。</p>
      </section>
    </div>
  </section>
</template>
