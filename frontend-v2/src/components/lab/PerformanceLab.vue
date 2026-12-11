<script setup>
import { shallowRef, ref, watch } from 'vue';
import { Cpu, Play } from '@lucide/vue';
import { useLabWorker } from '../../lab/useWorker.js';
import { download } from '../../lab/export.js';
import LabChart from './LabChart.vue';

const pending = ref(false);
const results = shallowRef(null);
const { start, error } = useLabWorker(({ result }) => { pending.value = false; results.value = result; });
watch(error, value => { if (value) pending.value = false; });
const names = ['普通样本', '特殊样本', '向听', '进张', '排序', '动作'];
const formulas = [
  ['胡牌递归与证据', 'splitGroups 根据首张余牌尝试刻子或相邻顺子，消去三张后递归。深度受剩余面子数限制，宝牌增加分支。按牌计数、宝数、组数和模式记忆化，成本由访问的唯一状态与有限分支决定。十三烂将数牌和字牌拆开，按预枚举间隔组合与字牌缺口约束搜索。'],
  ['三路向听', '普通路径枚举每花色可保留的面子、搭子和对子，再合并去劣。全刻路径对 34 类牌按剩余组数和将数作动态规划，限制了候选数量。散牌路径复用花色合法组合；总缓存以计数、宝牌和副露类型为键。'],
  ['进张与候选', '设牌种数 T、可弃种数 D，排序评估最多 D × T 次假设摸牌，再做 D 个候选排序。每次评估的成本来自三路估值或完整胡牌判断，受手牌分布、宝牌及缓存状态影响。候选行存储与 D 成正比。'],
  ['最终动作选择', '仅遍历引擎给出的合法动作。可胡和亮四宝时提前返回；弃牌时评分排序，响应时对去重的组合比较基线，再用策略阈值选择。'],
];
function run() { pending.value = true; start('benchmark'); }
</script>

<template>
  <section>
    <header class="lab-heading"><p><Cpu :size="18" />测量与复杂度</p><h1>算法性能</h1>
      <p>在新建 Worker 中测第一次运行，再对同一样本重复 25 次。各项按页面顺序执行，后续项目可能继承前项的缓存。</p></header>
    <button class="lab-action primary" type="button" :disabled="pending" @click="run"><Play :size="16" />{{ pending ? '测量中' : '运行性能测量' }}</button>
    <p v-if="error" role="alert">{{ error }}</p>
    <section v-if="results" class="lab-results">
      <h2>浏览器实测</h2>
      <LabChart presentation title="算法初次与重复运行" subtitle="独立 Worker · 每项 25 次重复" unit="ms" :labels="names"
        :series="[{name:'首次',type:'bar',data:results.map(row=>row.initialMs)}, {name:'重复中位数',type:'bar',data:results.map(row=>row.median)}]" />
      <div class="lab-result-columns">
        <div v-for="row in results" :key="row.label" class="lab-score-line">
          <h3>{{ row.label }}</h3><p>首次 {{ row.initialMs.toFixed(3) }} ms · 重复均值 {{ row.mean.toFixed(3) }} ms · 中位数 {{ row.median.toFixed(3) }} ms · P95 {{ row.p95.toFixed(3) }} ms。</p>
        </div>
      </div>
      <div class="lab-inline"><button class="lab-action" type="button" @click="download('mahjong-performance.json', JSON.stringify({ browser:navigator.userAgent, results }, null, 2))">导出性能 JSON</button></div>
    </section>
    <section class="lab-results">
      <h2>实际搜索空间</h2>
      <p>正式规则的牌种、张数和组数上限固定。以下按牌种数、候选规模与有效搜索状态参数化。</p>
      <div class="lab-result-columns">
        <details v-for="[label,text] in formulas" :key="label" class="lab-complexity" open><summary>{{ label }}</summary><p>{{ text }}</p></details>
      </div>
      <p>首次与重复包含 JS 热身和算法缓存的共同影响。引擎未提供命中计数、清空或关闭缓存接口。测量不包括前端渲染、动画和出牌延迟。</p>
    </section>
  </section>
</template>
