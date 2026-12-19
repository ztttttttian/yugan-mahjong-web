<script setup>
import { ArrowRight, BookOpen, ChevronRight, CirclePlay, FlaskConical, History, Settings, Trash2 } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import GameButton from '../components/ui/GameButton.vue';
import GameDialog from '../components/ui/GameDialog.vue';
import { SESSION_SAVE } from '../adapters/game-storage.js';
import { algorithms } from '../ai/catalog.js';
import HomeHero from '../components/HomeHero.vue';
import SettingsDialog from '../components/SettingsDialog.vue';
import { usePreferences } from '../stores/preferences.js';
import {account,ensureAccount} from '../online/client.js';

const settings = ref(null);
const saves = ref([]);
const picker = ref(null);
const pending = ref(null);
const deleting = ref(false);
const deleteError = ref('');
const latestResult = computed(() => saves.value.find(save => save.finished));
const formatTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'medium' });
let storage;
const storageNotice = ref('');
const preferences = usePreferences();
const links = [
  { to:'/rules', label:'玩法教学', icon:BookOpen },
  { to:'/algorithm', label:'算法实验室', icon:FlaskConical },
  { to:'/history', label:'棋谱导入与历史', icon:History },
];
function refresh() {
  try {
    const { saves: entries, invalid } = storage.list();
    saves.value = entries.map(({ id, state, savedAt, options }) => ({
      id, savedAt, finished: Boolean(state.settlement), round: state.round,
      remaining: state.wall.length, score: state.players[0].score,
      algorithm: algorithms.find(item => item.value === options.algorithm).label,
      mode: options.difficulty === 'challenge' ? '挑战' : '休闲',
    }));
    if (invalid) storageNotice.value = `有 ${invalid} 个存档无法读取。`;
  } catch {
    storageNotice.value = '暂时无法读取牌局。';
  }
}
function changed(event) {
  if (storage && (event.key === null || event.key.startsWith(SESSION_SAVE))) refresh();
}
function openPicker(event) {
  pending.value = null;
  deleteError.value = '';
  refresh();
  if (saves.value.length) picker.value.open(event.currentTarget);
}
function target(id) { return { path: '/game', query: { session: id } }; }
async function remove() {
  if (deleting.value || !pending.value) return;
  deleting.value = true;
  try {
    await storage.remove(pending.value, preferences.setup);
    pending.value = null;
    refresh();
    if (!saves.value.length) picker.value.close();
  } catch (error) {
    deleteError.value = error.message || '无法删除所选存档。';
  } finally { deleting.value = false; }
}
onMounted(async () => {
  void ensureAccount();
  window.addEventListener('storage', changed);
  try {
    ({ storage } = await import('../adapters/browser-game.js'));
    try { await storage.migrate(preferences.setup); }
    catch { storageNotice.value = '旧存档暂时无法导入，原始数据已保留。'; }
    refresh();
  } catch {
    storageNotice.value = '暂时无法读取牌局。';
  }
});
onBeforeUnmount(() => window.removeEventListener('storage', changed));
</script>

<template>
  <main class="home-screen">
    <header class="home-header">
      <GameButton to="/login" :variant="account.user ? 'secondary' : 'primary'" class="home-account" data-account-entry="header">{{account.user ? '我的账号' : '登录 / 注册'}}</GameButton>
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
          <GameButton to="/login" class="home-login-entry" data-account-entry="main"><span>{{account.user ? '我的账号' : '登录 / 注册'}}</span><small>{{account.user ? account.user.nickname : '保存棋谱 · 好友联机'}}</small></GameButton>
          <GameButton to="/rooms" class="online-room-entry">联机牌局 · 与好友同桌</GameButton>
          <GameButton to="/setup" variant="primary" class="start-game">开始游戏 <ArrowRight :size="23" aria-hidden="true" /></GameButton>
          <GameButton :disabled="!saves.length" class="resume-game" @click="openPicker">
            <CirclePlay :size="23" aria-hidden="true" />继续对局
            <small>{{ saves.length ? `${saves.length} 局未完成` : '暂无存档' }}</small>
          </GameButton>
          <GameButton v-if="latestResult" :to="target(latestResult.id)" class="resume-game">
            <History :size="23" aria-hidden="true" />查看上一局结算
            <small>第 {{ latestResult.round }} 局</small>
          </GameButton>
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
    <GameDialog ref="picker" class="save-picker" title="继续对局">
      <p v-if="!saves.length" class="ui-note">暂无存档</p>
      <ul class="save-list">
        <li v-for="save in saves" :key="save.id">
          <p class="save-id">对局编号 {{ save.id }}</p>
          <p class="ui-note">最近保存 {{ formatTime.format(save.savedAt) }}</p>
          <p>第 {{ save.round }} 局{{ save.finished ? ' · 已结算' : '' }} · {{ save.algorithm }} · {{ save.mode }}</p>
          <p>剩余 {{ save.remaining }} 张 · 累计积分 {{ save.score }}</p>
          <div v-if="pending === save.id" class="save-confirm">
            <p>确认删除此对局存档？</p>
            <div class="save-actions">
              <GameButton :disabled="deleting" @click="pending = null; deleteError = ''">取消</GameButton>
              <GameButton variant="primary" :disabled="deleting" @click="remove">确认删除</GameButton>
            </div>
            <p v-if="deleteError" role="alert">{{ deleteError }}</p>
          </div>
          <div v-else class="save-actions">
            <GameButton :to="target(save.id)" variant="primary">继续对局 <ArrowRight :size="19" aria-hidden="true" /></GameButton>
            <GameButton variant="quiet" :disabled="deleting" @click="pending = save.id; deleteError = ''">
              <Trash2 :size="18" aria-hidden="true" />删除
            </GameButton>
          </div>
        </li>
      </ul>
    </GameDialog>
    <SettingsDialog ref="settings" />
  </main>
</template>

<style scoped>
.home-rules { display:flex; align-items:center; width:100%; gap:10px; color:#edf4ed; font-weight:700; text-decoration:none; }
.home-rules svg:last-child { margin-inline-start:auto; }
.home-rules:hover { color:#f2cd84; }
.save-picker :deep(.ui-dialog-surface) { display:flex; flex-direction:column; overflow:hidden; }
.save-picker :deep(.ui-dialog-header) { flex:none; }
.save-picker :deep(.ui-dialog-header h2) { font-family:var(--font-display); }
.save-list { min-height:0; overflow:auto; list-style:none; margin:0; padding:0; }
.save-list li { border-top:1px solid var(--ui-line); padding:14px 0; }
.save-list li:last-child { padding-bottom:0; }
.save-list p { margin:0 0 5px; }
.save-id { overflow-wrap:anywhere; font-weight:700; }
.save-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
.save-confirm { margin-top:10px; }
</style>
