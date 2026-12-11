<script setup>
import { defineAsyncComponent, ref } from 'vue';
import { useRoute } from 'vue-router';
import { Activity, ArrowDown, ArrowRight, ChartNoAxesCombined, Cpu, FlaskConical, GitBranch, Layers3 } from '@lucide/vue';
import CloseButton from '../components/ui/CloseButton.vue';
import './algorithm.css';

const HandLab = defineAsyncComponent(() => import('../components/lab/HandLab.vue'));
const BatchLab = defineAsyncComponent(() => import('../components/lab/BatchLab.vue'));
const PerformanceLab = defineAsyncComponent(() => import('../components/lab/PerformanceLab.vue'));
const modules = [
  ['overview','算法总览', GitBranch], ['hu','胡牌算法', Layers3], ['shape','向听与进张', Activity],
  ['discard','智能出牌', FlaskConical], ['batch','AI 策略对照', ChartNoAxesCombined], ['performance','算法性能', Cpu],
];
const labDraft = ref(null);
if (useRoute().query.from === 'review') {
  try {
    labDraft.value = JSON.parse(sessionStorage.getItem('lintable.v2.replay-lab'));
    sessionStorage.removeItem('lintable.v2.replay-lab');
  } catch { labDraft.value = null; }
}
const panel = ref(labDraft.value ? 'discard' : 'overview');
const activeNode = ref(0);
const flow = [
  { label:'读取当前席位', file:'game.js · getPlayerView', text:'输入为引擎状态和座位。返回自己的手牌、公开局况，以及该席位可提交的动作。' },
  { label:'生成合法动作', file:'game.js · legalActions / responseOptions', text:'检验阶段、吃碰杠条件及真实胡牌。只把当前合法动作交给后续策略。' },
  { label:'判定胡牌与四宝', file:'hu.js · evaluateHand / game.js · fourBaoAvailable', text:'胡牌递归分组或检查散牌约束。策略若可胡或可亮四宝，从对应合法动作提前返回。' },
  { label:'状态评价与排序', file:'ai.js · routeShanten / rankDiscards', text:'对候选弃牌分别计算三路估值和有效余张，加入实际启发因素。响应动作按其真实阈值评价。' },
  { label:'选择策略动作', file:'ai.js · chooseAction', text:'挑战优先最高分弃牌；休闲在合法且受限的候选内可重现抽样。正式执行时仍需引擎验证。' },
  { label:'执行与公开展示', file:'game.js · dispatch / public-feedback.js', text:'引擎提交动作并统一处理优先级、取牌和转账。正式对局将公开事件送入 Three.js；批量实验仅统计结果。' },
];
function open(key) { panel.value = key; window.scrollTo({ top: 0, behavior: 'instant' }); }
</script>

<template>
  <main class="lab-page">
    <CloseButton class="lab-close" to="/home" />
    <aside class="lab-nav">
      <div class="lab-brand"><FlaskConical :size="24" /><span>临桌<small>余干麻将 · 算法实验室</small></span></div>
      <nav aria-label="实验室模块">
        <button v-for="[key,label, Icon] in modules" :key="key" type="button" :aria-current="panel === key ? 'page' : undefined" :data-module="key" @click="open(key)">
          <component :is="Icon" :size="23" />{{ label }}<ArrowRight v-if="panel === key" :size="18" />
        </button>
      </nav>
      <label class="lab-mobile-nav">切换模块 <select :value="panel" @change="open($event.target.value)">
        <option v-for="[key,label] in modules" :key="key" :value="key">{{ label }}</option>
      </select></label>
    </aside>
    <article class="lab-content" data-enter-content>
      <section v-if="panel === 'overview'" class="lab-overview">
        <header class="lab-heading"><p><GitBranch :size="18" />真实引擎 · 交互实验</p>
          <h1 data-page-title tabindex="-1">博弈算法实验室</h1>
          <p>四人、不完全信息、随机摸牌。用同一个余干麻将引擎，从一手牌的取舍查到完整的策略对局。</p>
          <div class="lab-inline"><button type="button" class="lab-action primary" @click="open('discard')">分析一手牌 <ArrowRight :size="17" /></button>
            <button type="button" class="lab-action" @click="open('batch')">运行策略对照</button></div>
        </header>
        <section class="lab-flow" aria-labelledby="lab-flow-title">
          <h2 id="lab-flow-title">一次决策如何产生</h2>
          <ol>
            <li v-for="(node,i) in flow" :key="node.label">
              <button type="button" :aria-pressed="i === activeNode" @click="activeNode = i">{{ node.label }}</button>
              <ArrowDown v-if="i < flow.length - 1" :size="16" />
            </li>
          </ol>
          <div class="lab-node" role="status">
            <div><h3>{{ flow[activeNode].label }}</h3><p>{{ flow[activeNode].text }}</p></div>
            <code>{{ flow[activeNode].file }}</code>
          </div>
        </section>
        <div class="lab-editor"><p>上图按源码整理。引擎已有胡牌证明和候选排序，递归节点、缓存命中和逐项评分尚无追踪输出。</p>
          <p>核心规则和策略由成员 B 实现。成员 A 负责实验适配、交互图表与对照分析。</p></div>
      </section>
      <HandLab v-else-if="['hu','shape','discard'].includes(panel)" :key="panel" :mode="panel" :initial-draft="panel === 'discard' ? labDraft : null" />
      <BatchLab v-else-if="panel === 'batch'" />
      <PerformanceLab v-else />
    </article>
  </main>
</template>
