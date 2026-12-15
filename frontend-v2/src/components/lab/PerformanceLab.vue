<script setup>
import { shallowRef, ref, watch } from 'vue';
import { useLabWorker } from '../../lab/useWorker.js';
import { download } from '../../lab/export.js';
import LabChart from './LabChart.vue';
import { algorithms } from '../../ai/catalog.js';
import browserReport from '../../../evidence/ai-algorithms/report-development.json';
import { modelInfo } from '../../ai/runtime.js';

const pending = ref(false);
const results = shallowRef(null);
const { start, error } = useLabWorker(({ result }) => { pending.value = false; results.value = result; });
watch(error, value => { if (value) pending.value = false; });
const names = ['普通样本', '特殊样本', '向听', '进张', '排序', '动作'];
const samples = browserReport.modes.map(sample => ({
  ...sample, label: algorithms.find(item => item.value === sample.algorithm).label,
}));
const { training } = modelInfo;
function run() { pending.value = true; start('benchmark'); }
</script>

<template>
  <section>
    <header class="lab-heading"><h1>算法性能</h1>
      <p>先看同一牌局里四种算法的决策用时，再亲手测量胡牌、向听和出牌分析。</p></header>
    <section class="lab-results">
      <h2>同一牌局的四种决策</h2>
      <p>四种算法各自从同一固定牌局开始，记录挑战打法下第一次有多个选择时的计算用时。</p>
      <LabChart presentation title="四种算法的单次决策用时" subtitle="同一固定牌局 · 挑战打法" unit="ms"
        :labels="samples.map(row => row.label)" :series="[{ type:'bar', data:samples.map(row => row.algorithmMs) }]" />
      <div class="lab-teaching-grid">
        <section class="lab-teaching-card"><h3>各自做了多少计算</h3>
          <p v-for="row in samples" :key="row.algorithm"><strong>{{ row.label }}</strong> · {{ row.algorithmMs.toFixed(1) }} 毫秒<span v-if="row.iterations"> · {{ row.iterations }} 次搜索</span><span v-if="row.networkEvaluations"> · {{ row.networkEvaluations }} 次网络评估</span></p>
        </section>
        <section class="lab-teaching-card"><h3>怎样比较决策质量</h3>
          <p>更多试演可以看到更多摸打可能，同时增加用时。判断打法是否有效，需要在相同起手条件下轮换座位，并结合多局胜率和净积分。一次计算耗时只说明这次选择用了多久。</p>
          <p>网络在 {{ training.validationExamples }} 个独立验证样本上的平均平方误差为 {{ training.validationMSE.toFixed(5) }}，用同一个常数估计时为 {{ training.baselineMSE.toFixed(5) }}。这项测量反映模型对向听标签的拟合程度。</p>
        </section>
      </div>
    </section>
    <section class="lab-results">
      <h2>测量手牌分析用时</h2>
      <p>每项先测一次，再对同一个样本重复 25 次。重复计算能利用先前的结果，实际用时随手牌和设备变化。</p>
    <button class="lab-action primary" type="button" :disabled="pending" @click="run">{{ pending ? '测量中' : '运行性能测量' }}</button>
    <p v-if="error" role="alert">{{ error }}</p>
    </section>
    <section v-if="results" class="lab-results">
      <h2>浏览器实测</h2>
      <LabChart presentation title="手牌分析的首次与重复用时" subtitle="每项 25 次重复 · 只计计算时间" unit="ms" :labels="names"
        :series="[{name:'首次',type:'bar',data:results.map(row=>row.initialMs)}, {name:'重复中位数',type:'bar',data:results.map(row=>row.median)}]" />
      <div class="lab-result-columns">
        <div v-for="row in results" :key="row.label" class="lab-score-line">
          <h3>{{ row.label }}</h3><p>首次 {{ row.initialMs.toFixed(3) }} ms · 重复均值 {{ row.mean.toFixed(3) }} ms · 中位数 {{ row.median.toFixed(3) }} ms · 第 95 百分位 {{ row.p95.toFixed(3) }} ms。</p>
        </div>
      </div>
      <div class="lab-inline"><button class="lab-action" type="button" @click="download('mahjong-performance.json', JSON.stringify({ browser:navigator.userAgent, results }, null, 2))">导出性能 JSON</button></div>
    </section>
  </section>
</template>
