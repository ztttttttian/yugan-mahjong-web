<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ChevronLeft, ChevronRight, FastForward, Pause, Play, Rewind } from '@lucide/vue';
import { usePreferences } from '../stores/preferences.js';
import { createTable } from '../game3d/table.js';
import { names, faceUrl } from '../game3d/tiles.js';
import { seats } from '../adapters/demo.js';
import { history } from '../replay/history-store.js';
import { actionNames } from '../replay/index.js';
import { exportRound } from '../replay/export.js';
import { useReplayWorker } from '../replay/useReplayWorker.js';
import CloseButton from '../components/ui/CloseButton.vue';
import TileStrip from '../components/TileStrip.vue';
import './history.css';

const LabChart = defineAsyncComponent(() => import('../components/lab/LabChart.vue'));
const route = useRoute();
const router = useRouter();
const preferences = usePreferences();
const { request } = useReplayWorker();
const host = ref(null);
const data = shallowRef(null);
const visual = shallowRef(null);
const decision = shallowRef(null);
const shapes = shallowRef(null);
const error = ref('');
const info = ref('');
const step = ref(0);
const before = ref(false);
const perspective = ref(0);
const speed = ref(1);
const playing = ref(false);
const metric = ref('wall');
const actionFilter = ref('');
const seatFilter = ref('');
const pinned = ref(null);
const selected = ref(undefined);
const busy = ref(false);
const metrics = { wall:'牌墙剩余', scores:'累计积分', time:'原始 AI 耗时', actions:'关键动作分布', shape:'赛后向听估值' };
const max = computed(() => (data.value?.rows.length ?? 1) - 1);
const current = computed(() => data.value?.rows[step.value]);
const marks = computed(() => data.value?.landmarks.filter(row => (!actionFilter.value || row.type === actionFilter.value) &&
  (seatFilter.value === '' || row.seat === Number(seatFilter.value))) ?? []);
const markTypes = computed(() => [...new Set(data.value?.landmarks.map(row => row.type) ?? [])]);
const closeTo = computed(() => route.query.from === 'game' ? '/game' : '/history');
const base = import.meta.env.BASE_URL;
const seekMs = ref(null);
let table;
let timeout;
let generation = 0;
let graphGeneration = 0;
let destroyed = false;

function actor(seat) { return seat == null ? '系统' : data.value?.result.players[seat]?.nickname || '座位 ' + seat; }
function openLab() {
  halt();
  try {
    sessionStorage.setItem('lintable.v2.replay-lab', JSON.stringify(decision.value.labDraft));
    router.push({ path: '/algorithm', query: { from: 'review' } });
  } catch { info.value = '浏览器无法保存实验草稿'; }
}
const chart = computed(() => {
  if (!data.value) return null;
  const rows = data.value.rows;
  const labels = rows.map(row => row.step);
  if (metric.value === 'actions') {
    const types = [...new Set(data.value.landmarks.map(row => row.type))];
    return { labels: types.map(type => actionNames[type]), unit:'次', series:[{ type:'bar', data:types.map(type =>
      data.value.landmarks.filter(row => row.type === type).length) }], jump: index => data.value.landmarks.find(row => row.type === types[index])?.step };
  }
  if (metric.value === 'time') return { labels, unit:'ms', series:[{ type:'bar', data:rows.map(row => row.trace?.algorithmMs ?? null) }] };
  if (metric.value === 'scores') return { labels, unit:'分', series:data.value.result.players.map(player =>
    ({ name:player.nickname, type:'line', step:'end', data:rows.map(row => row.scores[player.seat]) })) };
  if (metric.value === 'shape') return shapes.value && { labels, unit:'向听', series:['普通','碰碰胡','十三烂类'].map((name,i) =>
    ({ name, type:'line', data:shapes.value.map(value => value?.[i] ?? null) })) };
  return { labels, unit:'张', series:[{ type:'line', step:'end', data:rows.map(row => row.wall) }] };
});
function halt() {
  clearTimeout(timeout);
  playing.value = false;
}
function advance() {
  clearTimeout(timeout);
  if (!playing.value || busy.value) return;
  if (step.value >= max.value) return halt();
  timeout = setTimeout(() => seek(step.value + 1, true), Math.max(55, 205 / speed.value));
}
async function seek(target, animate = false, peek = before.value, analyze = false, highlight = null) {
  if (!table || destroyed) return;
  const token = ++generation;
  if (!animate) {
    halt(); table.cancel();
  }
  busy.value = true;
  const previous = step.value;
  step.value = Math.max(0, Math.min(max.value, Math.trunc(Number(target)) || 0));
  before.value = Boolean(peek && step.value > 0);
  if (!highlight) selected.value = undefined;
  decision.value = null;
  const sequential = animate && !before.value && preferences.motion && perspective.value === 0 && step.value === previous + 1;
  try {
    const frame = await request('step', { step: step.value - Number(before.value), focus: step.value,
      perspective: perspective.value, animate: sequential, analyze });
    if (token !== generation || destroyed) return;
    seekMs.value = frame.elapsed;
    if (frame.batches.length) {
      for (const batch of frame.batches) table.accept(batch);
    } else table.begin(frame.view);
    if (highlight) table.highlight(highlight);
    decision.value = frame.decision;
    busy.value = table.measure().busy;
    advance();
  } catch (failure) {
    if (token !== generation || destroyed) return;
    error.value = failure.message;
    busy.value = false;
    halt();
  }
}
function toggle() {
  if (playing.value) { halt(); table?.pause('replay-user'); return; }
  table?.resume('replay-user');
  if (step.value >= max.value) return;
  if (before.value) {
    seek(step.value, false, false).then(() => { playing.value = true; advance(); });
    return;
  }
  playing.value = true;
  advance();
}
function changeView() {
  table?.resume('replay-user');
  pinned.value = null;
  seek(step.value);
  loadShape();
}
function pinView() {
  if (visual.value) pinned.value = { step: step.value - Number(before.value), wall: visual.value.remaining,
    scores: visual.value.players.map(player => player.score), hand: visual.value.own };
}
function selectStep(target) {
  table?.resume('replay-user');
  seek(target, false, false);
}
function analyze() {
  table?.resume('replay-user');
  seek(step.value, false, true, true);
}
async function highlightCandidate(row, index) {
  selected.value = index;
  if (perspective.value !== decision.value.seat) {
    perspective.value = decision.value.seat;
    pinned.value = null;
    loadShape();
  }
  await seek(step.value, false, true, true, row.id);
}
async function loadShape() {
  const token = ++graphGeneration;
  shapes.value = null;
  if (metric.value !== 'shape' || !data.value || data.value.partial) return;
  try {
    const value = await request('shape', { seat: perspective.value === 'all' ? 0 : perspective.value });
    if (token === graphGeneration) shapes.value = value;
  } catch (failure) { if (!destroyed) error.value = failure.message; }
}
watch(metric, loadShape);
watch(speed, value => { table?.setSpeed(value); advance(); });
watch(() => preferences.motion, value => table?.setMotion(value));

onMounted(async () => {
  try {
    const item = await history.get(String(route.query.id || ''));
    if (!item) throw Error('找不到这份棋谱。');
    const opened = await request('open', { record: item });
    if (destroyed) return;
    data.value = opened;
    await nextTick();
    if (destroyed) return;
    table = createTable(host.value, { error(value) { info.value = value; }, canPick: () => false,
      playing(status) { busy.value = status.busy; if (!status.busy) advance(); },
      snapshot(value) { visual.value = value; }, pick() {}, result(value) { info.value = value; },
    }, { live: true });
    table.setMotion(preferences.motion);
    if (import.meta.env.DEV) host.value.inspect = table.inspect;
    await seek(0, false, false);
  } catch (failure) { if (!destroyed) error.value = failure.message; }
});
onBeforeUnmount(() => {
  destroyed = true;
  generation++;
  graphGeneration++;
  halt();
  table?.dispose();
});
</script>

<template>
  <main class="review-page">
    <CloseButton class="history-close" :to="closeTo" />
    <header class="review-heading"><h1 data-page-title tabindex="-1">对局复盘</h1>
      <span v-if="data">第 {{ data.result.round }} 局 · {{ data.result.title }} · {{ data.publicRecord.source === 'import' ? '导入棋谱' : '真实本机对局' }}</span></header>
    <p v-if="error" class="review-message" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="review-message">正在校验已提交动作…</p>
    <template v-if="data">
      <p v-if="data.partial" class="review-message">历史动作缺失，仅可查看本机已校验的终局快照。</p>
      <div class="review-main">
        <section class="review-board game live-game" aria-label="复盘牌桌">
          <div ref="host" class="scene" data-replay-canvas></div>
          <p v-if="info" class="scene-error" role="status">{{ info }}</p>
          <div v-if="visual" class="review-players" aria-label="四席积分">
          <div v-for="(player, index) in visual.players" :key="player.seat" class="player"
            :class="{ 'is-acting': visual.turn === index }">
            <div class="player-portrait"><img :src="base + 'avatars/' + seats[player.seat].avatar + '.svg'" alt=""><span class="wind">{{ seats[player.seat].wind }}</span></div>
            <div class="player-copy"><div class="player-name"><strong>{{ player.nickname }}</strong><span v-if="visual.dealer === index" class="dealer">庄</span></div>
              <div class="player-score"><b>{{ player.score }}</b><span>分</span></div></div>
          </div>
          </div>
          <span v-if="visual" class="review-wall">余 {{ visual.remaining }} 张<span v-if="visual.bao"> · {{ names[visual.bao] }}宝</span></span>
        </section>
        <aside class="review-inspector">
          <label>当前视角 <select v-model="perspective" :disabled="data.partial" @change="changeView">
            <option :value="0">本家 · 实时可见</option>
            <option v-for="seat in [1,2,3]" :key="seat" :value="seat">{{ actor(seat) }} · 赛后席位</option>
            <option value="all">赛后全局</option>
          </select></label>
          <h2>{{ actionNames[current?.choice || current?.type] ?? current?.type }}</h2>
          <p>步骤 {{ step }} / {{ max }} · 版本 {{ current?.revision }}{{ before ? ' · 显示动作前' : '' }}</p>
          <p v-if="current?.events.length">{{ current.events.map(event => actor(event.seat) + ' ' + (actionNames[event.type] || event.type)).join(' · ') }}</p>
          <p v-if="perspective !== 0">显示已结束棋谱中可恢复的手牌。赛后数据和 AI 当时视图分别处理。</p>
          <details v-if="decision" class="review-decision" open>
            <summary>AI 决策详情</summary>
            <h3>{{ actor(decision.seat) }} · {{ actionNames[decision.type] || decision.type }}</h3>
            <TileStrip v-if="decision.card" :cards="[decision.card]" />
            <p v-if="decision.trace">{{ decision.trace.difficulty === 'casual' ? '休闲' : '挑战' }} · {{ data.publicRecord.source === 'import' ? '导入的原始时间字段' : '原始实际决策计时' }} {{ decision.trace.algorithmMs.toFixed(3) }} ms</p>
            <p v-else>{{ decision.automatic ? '规则自动过牌' : '该动作没有保存原始计算耗时' }}</p>
            <p>版本 {{ decision.before.revision }} → {{ decision.after.revision }} · 余牌 {{ decision.before.remaining }} → {{ decision.after.remaining }}</p>
            <button type="button" class="history-action" @click="seek(step, false, !before)">{{ before ? '查看动作后' : '查看动作前' }}</button>
            <details v-if="decision.hand">
              <summary>决策前手牌及实际合法动作</summary><TileStrip :cards="decision.hand" />
              <p>{{ decision.legal.map(option => option.label || actionNames[option.type]).join('、') }}</p>
            </details>
            <div v-if="decision.hand && decision.type === 'DISCARD'">
              <button type="button" class="history-action" @click="analyze">赛后分析候选</button>
            </div>
          </details>
          <p v-if="seekMs !== null" class="history-space">最近一次状态恢复 {{ seekMs.toFixed(2) }} ms</p>
        </aside>
      </div>
      <nav class="review-timeline" aria-label="复盘控制">
        <div class="review-buttons">
          <button type="button" aria-label="回到开局" @click="selectStep(0)"><Rewind :size="19" /></button>
          <button type="button" aria-label="上一步" :disabled="step === 0" @click="selectStep(step - 1)"><ChevronLeft :size="21" /></button>
          <button type="button" :aria-label="playing ? '暂停' : '播放'" :disabled="step >= max && !playing" @click="toggle"><Pause v-if="playing" :size="20" /><Play v-else :size="20" /></button>
          <button type="button" aria-label="下一步" :disabled="step >= max" @click="selectStep(step + 1)"><ChevronRight :size="21" /></button>
          <button type="button" aria-label="跳到终局" @click="selectStep(max)"><FastForward :size="19" /></button>
          <select v-model.number="speed" aria-label="播放倍速"><option v-for="value in [.5,1,2,4]" :key="value" :value="value">{{ value }}×</option></select>
        </div>
        <input aria-label="复盘时间轴" type="range" min="0" :max="max" :value="step" @input="selectStep($event.target.value)">
        <label>步骤 <input type="number" min="0" :max="max" :value="step" @change="selectStep($event.target.value)"></label>
      </nav>
      <div class="review-analysis">
        <section v-if="decision?.analysis" class="review-section">
          <h2>赛后候选评分</h2><p>用当前版本对该席位当时的可见牌重新排序。原始动作是 {{ names[decision.card?.face] }}，原始候选评分未保存。</p>
          <button type="button" class="history-action" @click="openLab">在算法实验室继续分析</button>
          <LabChart title="赛后候选综合评分" subtitle="使用动作前公开视图 · 分数为排序指标" unit="分"
            :labels="decision.analysis.candidates.map(row => names[row.face])"
            :series="[{type:'bar',data:decision.analysis.candidates.map(row => row.value)}]" :selected="selected"
            @select="index => highlightCandidate(decision.analysis.candidates[index], index)" />
          <div class="review-candidates">
            <button v-for="(row,index) in decision.analysis.candidates" :key="row.id" type="button"
              :aria-pressed="selected === index" class="history-action" @click="highlightCandidate(row, index)">
              <img :src="faceUrl(row.face)" :alt="names[row.face]"><span>第 {{ row.rank }} · {{ row.shanten }} 向听 · 估 {{ row.estimatedCopies }} 张<br>{{ row.value.toFixed(2) }} 分</span>
            </button>
          </div>
        </section>
        <section class="review-section">
          <h2>对局时序</h2>
          <label>数据 <select v-model="metric"><option v-for="(label,key) in metrics" :key="key" :value="key">{{ label }}</option></select></label>
          <p v-if="metric === 'time'">仅原始记录的 chooseAction 计时，空白处没有测量。等待和动画单独运行。</p>
          <p v-if="metric === 'shape'">按当前观察座位的实际弃牌后手牌重算，分三条路径。数据属于赛后估值。</p>
          <LabChart v-if="chart" :title="metrics[metric]" subtitle="真实棋谱 · 横轴为已提交动作步骤，关键动作分布除外"
            :unit="chart.unit" :labels="chart.labels" :series="chart.series" interactive
            :selected="metric === 'actions' ? undefined : step" @select="index => selectStep(chart.jump ? chart.jump(index) : index)" />
          <div class="history-tools">
            <button class="history-action" type="button" :disabled="busy || !visual" @click="pinView">设为对照点</button>
          </div>
          <div v-if="pinned && visual" class="review-comparison">
            <div><b>对照 · 第 {{ pinned.step }} 步</b><p>余 {{ pinned.wall }} 张／{{ pinned.scores.join('、') }} 分</p>
              <TileStrip :cards="pinned.hand" />
              <p v-if="shapes?.[pinned.step]">三路向听 {{ shapes[pinned.step].map(value => value ?? '—').join('／') }}</p>
            </div>
            <div><b>当前 · 第 {{ step - Number(before) }} 步</b><p>余 {{ visual.remaining }} 张／{{ visual.players.map(player => player.score).join('、') }} 分</p>
              <TileStrip :cards="visual.own" />
              <p v-if="shapes?.[step - Number(before)]">三路向听 {{ shapes[step - Number(before)].map(value => value ?? '—').join('／') }}</p>
            </div>
          </div>
        </section>
        <section class="review-section">
          <h2>关键动作</h2>
          <div class="history-filters">
            <label>动作 <select v-model="actionFilter"><option value="">全部</option><option v-for="type in markTypes" :key="type" :value="type">{{ actionNames[type] }}</option></select></label>
            <label>玩家 <select v-model="seatFilter"><option value="">全部</option><option v-for="player in data.result.players" :key="player.seat" :value="player.seat">{{ player.nickname }}</option></select></label>
          </div>
          <div class="review-markers"><button v-for="(row,i) in marks" :key="i" class="history-action" :aria-pressed="row.step === step" type="button" @click="selectStep(row.step)">
            {{ row.step }} · {{ actor(row.seat) }} · {{ actionNames[row.type] }}
          </button></div>
        </section>
        <div class="history-tools" aria-label="赛后棋谱导出">
          <button v-for="[kind,label] in [['json','完整棋谱 JSON'],['actions','动作 CSV'],['decisions','AI 记录 CSV'],['scores','积分 CSV']]" :key="kind"
            class="history-action" type="button" @click="exportRound(data.publicRecord, kind, data.rows)">{{ label }}</button>
        </div>
      </div>
    </template>
  </main>
</template>
