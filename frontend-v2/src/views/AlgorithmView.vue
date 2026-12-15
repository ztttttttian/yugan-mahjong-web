<script setup>
import { defineAsyncComponent, ref } from 'vue';
import { useRoute } from 'vue-router';
import CloseButton from '../components/ui/CloseButton.vue';
import ComputerAlgorithms from '../components/lab/ComputerAlgorithms.vue';
import './algorithm.css';

const HandLab = defineAsyncComponent(() => import('../components/lab/HandLab.vue'));
const BatchLab = defineAsyncComponent(() => import('../components/lab/BatchLab.vue'));
const PerformanceLab = defineAsyncComponent(() => import('../components/lab/PerformanceLab.vue'));
const modules = [
  ['overview','算法总览'], ['hu','胡牌算法'], ['shape','向听与进张'],
  ['discard','智能出牌'], ['batch','AI 策略对照'], ['performance','算法性能'],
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
  { label:'观察牌局', text:'看自己的手牌、公开的弃牌和副露。未知牌需要根据可见信息估计。' },
  { label:'列出合法动作', text:'根据轮次和规则列出能打、吃、碰、杠或过的选择。可胡时优先胡，其次判断能否亮四宝。' },
  { label:'分析手牌', text:'看哪些牌已经成组、哪些还差一张，以及能往什么胡牌牌型发展。' },
  { label:'比较候选', text:'规则策略比较向听和进张，神经网络估计牌形潜力，搜索策略把接下来的模拟摸打也纳入比较。' },
  { label:'选择并行动', text:'按所选策略和打法挑出一个动作，通过规则核验后打出或响应。' },
];
function open(key) { panel.value = key; window.scrollTo({ top: 0, behavior: 'instant' }); }
</script>

<template>
  <main class="lab-page">
    <CloseButton class="lab-close" to="/home" light />
    <aside class="lab-nav">
      <div class="lab-brand"><span>临桌<small>余干麻将 · 算法实验室</small></span></div>
      <nav aria-label="实验室模块">
        <button v-for="[key,label] in modules" :key="key" type="button" :aria-current="panel === key ? 'page' : undefined" :data-module="key" @click="open(key)">
          {{ label }}
        </button>
      </nav>
      <label class="lab-mobile-nav">切换模块 <select :value="panel" @change="open($event.target.value)">
        <option v-for="[key,label] in modules" :key="key" :value="key">{{ label }}</option>
      </select></label>
    </aside>
    <article class="lab-content" data-enter-content>
      <section v-if="panel === 'overview'" class="lab-overview">
        <header class="lab-heading"><p>牌例与交互实验</p>
          <h1 data-page-title tabindex="-1">博弈算法实验室</h1>
          <p>看电脑怎样在摸牌未知的情况下做选择，再用同一手牌试试不同的出牌方案。</p>
          <div class="lab-inline"><button type="button" class="lab-action primary" @click="open('discard')">分析一手牌 </button>
            <button type="button" class="lab-action" @click="open('batch')">运行策略对照</button></div>
        </header>
        <section class="lab-flow" aria-labelledby="lab-flow-title">
          <h2 id="lab-flow-title">一次决策如何产生</h2>
          <ol>
            <li v-for="(node,i) in flow" :key="node.label">
              <button type="button" :aria-pressed="i === activeNode" @click="activeNode = i">{{ i + 1 }}. {{ node.label }}</button>

            </li>
          </ol>
          <div class="lab-node" role="status">
            <div><h3>{{ flow[activeNode].label }}</h3><p>{{ flow[activeNode].text }}</p></div>
          </div>
        </section>
      </section>
      <HandLab v-else-if="['hu','shape','discard'].includes(panel)" :key="panel" :mode="panel" :initial-draft="panel === 'discard' ? labDraft : null" />
      <template v-else-if="panel === 'batch'">
        <ComputerAlgorithms />
        <BatchLab />
      </template>
      <PerformanceLab v-else />
    </article>
  </main>
</template>
