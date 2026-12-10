<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { createTable } from '../game3d/table.js';
import { demoSnapshot } from '../adapters/demo-flow.js';

const host = ref(null);
const failure = ref('');
let table;
onMounted(() => {
  try {
    table = createTable(host.value, {
      error: value => { failure.value = value; },
      playing() {}, canPick: () => false, pick() {}, result() {},
    }, { live: true });
    const overview = demoSnapshot('rules-overview');
    table.begin({ ...overview, demo: false, wall: 82, wallHead: 54, canDiscard: false,
      remaining: 82, turn: 0, roundText: '教学示意' });
  } catch {
    failure.value = '当前无法显示三维示意，仍可查看分区说明。';
  }
});
onBeforeUnmount(() => table?.dispose());
</script>

<template>
  <section class="teaching-table" aria-label="三维教学牌桌">
    <div ref="host" class="scene"></div>
    <p v-if="failure" role="status">{{ failure }}</p>
    <span class="top">对家暗手</span>
    <span class="left">左家暗手</span>
    <span class="right">右家暗手</span>
    <span class="center">宝牌 · 指示盘</span>
    <span class="bottom">本家手牌</span>
  </section>
</template>

<style scoped>
.teaching-table { position:relative; height:clamp(275px, 48vw, 410px); overflow:hidden; border-radius:10px; background:#16383e; color:#f5efd9; }
.teaching-table span,.teaching-table p { position:absolute; z-index:1; background:#19343aeb; padding:3px 7px; border-radius:4px; font-size:13px; pointer-events:none; white-space:nowrap; }
.teaching-table .top { top:7px; left:50%; translate:-50% 0; }
.teaching-table .left { top:39%; left:6px; }
.teaching-table .right { top:39%; right:6px; }
.teaching-table .center { top:52%; left:50%; translate:-50% 0; }
.teaching-table .bottom { bottom:8px; left:50%; translate:-50% 0; }
</style>
