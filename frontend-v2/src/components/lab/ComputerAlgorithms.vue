<script setup>
import { ref } from 'vue';
import { lessons, searchSteps } from './computer-algorithms.js';

const step = ref(0);
const topics = ['核心思想','工作原理','决策过程','优势','局限性','适用场景'];
</script>

<template>
  <section>
    <header class="lab-heading"><h1>AI 策略对照</h1>
      <p>开局设置提供四种电脑算法。它们从同一组合法动作出发，用不同方法判断下一步怎么走。</p>
    </header>
    <div class="lab-teaching-grid">
      <section v-for="[title, english, points] in lessons" :key="english" class="lab-teaching-card">
        <h2>{{ title }} <small>{{ english }}</small></h2>
        <dl>
          <template v-for="(point, index) in points" :key="point">
            <dt>{{ topics[index] }}</dt><dd>{{ point }}</dd>
          </template>
        </dl>
      </section>
    </div>
    <details class="lab-results">
      <summary>试走一轮搜索树</summary>
      <p>点击各阶段，观察一次模拟怎样改变弃牌分支的统计。图中数字为教学示例。</p>
      <div class="lab-inline">
        <button v-for="([label], index) in searchSteps" :key="label" class="lab-action" type="button"
          :class="{ primary: step === index }" :aria-pressed="step === index" @click="step = index">{{ label }}</button>
      </div>
      <div class="lab-node" role="status">
        <div>
          <p>{{ searchSteps[step][1] }}</p>
          <p><strong>当前手牌</strong> → 弃三万（{{ step === 3 ? '5 次，平均 0.52' : '4 次，平均 0.50' }}）
            <span v-if="step > 0"> → 摸五万</span></p>
          <p>另一分支 · 弃九筒（6 次，平均 0.40）</p>
        </div>
      </div>
    </details>
    <section class="lab-results">
      <h2>休闲与挑战</h2>
      <p>两种打法可搭配任一算法。休闲会在少量表现接近的候选中抽样。挑战更偏向算法排在首位的动作，并为搜索策略提供更多试演机会。规则策略在挑战打法下更容易接受能改善牌效的吃碰。</p>
    </section>
  </section>
</template>
