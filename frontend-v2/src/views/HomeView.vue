<script setup>
import { ArrowRight, BookOpen, ChevronRight, CirclePlay, FlaskConical, History, Settings } from '@lucide/vue';
import { onMounted, ref } from 'vue';
import GameButton from '../components/ui/GameButton.vue';
import HomeHero from '../components/HomeHero.vue';
import SettingsDialog from '../components/SettingsDialog.vue';
import { usePreferences } from '../stores/preferences.js';

const settings = ref(null);
const resume = ref(null);
const storageNotice = ref('');
const preferences = usePreferences();
const links = [
  { to:'/rules', label:'玩法教学', icon:BookOpen },
  { to:'/algorithm', label:'算法实验室', icon:FlaskConical },
  { to:'/history', label:'历史记录', icon:History },
];
onMounted(async () => {
  try {
    const { storage } = await import('../adapters/browser-game.js');
    const saved = storage.read(preferences.setup);
    if (saved.state) resume.value = {
      round: saved.state.round, finished: Boolean(saved.state.settlement), imported: saved.imported,
    };
    storageNotice.value = saved.error || '';
  } catch {
    storageNotice.value = '暂时无法读取牌局。';
  }
});
</script>

<template>
  <main class="home-screen">
    <header class="home-header">
      <GameButton variant="quiet" aria-label="设置" @click="settings.open($event.currentTarget)"><Settings :size="21" aria-hidden="true" />设置</GameButton>
    </header>

    <section class="home-stage" aria-labelledby="home-title">
      <HomeHero />
      <div class="home-copy" data-enter-content>
        <div class="home-brand">
          <h1 id="home-title" data-page-title tabindex="-1">临桌</h1>
          <p>余干麻将</p>
        </div>
        <div class="home-actions">
          <GameButton to="/setup" variant="primary" class="start-game">开始游戏 <ArrowRight :size="23" aria-hidden="true" /></GameButton>
          <GameButton v-if="resume" to="/game" class="resume-game"><CirclePlay :size="23" aria-hidden="true" />{{ resume.finished ? '查看上一局结算' : '继续对局' }}
            <small>{{ resume.imported ? '旧版 · ' : '' }}第 {{ resume.round }} 局</small></GameButton>
          <GameButton v-else disabled class="resume-game"><CirclePlay :size="23" aria-hidden="true" />继续对局 <small>暂无存档</small></GameButton>
          <small v-if="storageNotice" class="ui-note" role="status">{{ storageNotice }}</small>
        </div>
        <ul class="home-upcoming" aria-label="游戏功能">
          <li v-for="{ to, label, icon } in links" :key="to">
            <RouterLink class="home-rules" :to="to"><component :is="icon" :size="23" aria-hidden="true" />{{ label }}<ChevronRight :size="19" aria-hidden="true" /></RouterLink>
          </li>
        </ul>
      </div>
    </section>

    <footer class="home-footer">
      <span>算法设计 · 计算机博弈</span>
      <details class="home-dev">
        <summary>开发工具 </summary>
        <div><RouterLink to="/prototype">三维牌桌演示 </RouterLink>
          <RouterLink to="/tiles">麻将模型图册 </RouterLink></div>
      </details>
    </footer>
    <SettingsDialog ref="settings" />
  </main>
</template>

<style scoped>
.home-rules { display:flex; align-items:center; width:100%; gap:10px; color:#edf4ed; font-weight:700; text-decoration:none; }
.home-rules svg:last-child { margin-inline-start:auto; }
.home-rules:hover { color:#f2cd84; }
</style>
