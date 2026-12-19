<script setup>
import { computed, onMounted, ref, shallowRef } from 'vue';
import { engine } from '../adapters/browser-game.js';
import CloseButton from '../components/ui/CloseButton.vue';
import GameButton from '../components/ui/GameButton.vue';
import GameDialog from '../components/ui/GameDialog.vue';
import GameResult from '../components/GameResult.vue';
import { history, migrateResults } from '../replay/history-store.js';
import { importEnvelope, maxBytes } from '../replay/archive.js';
import { useReplayWorker } from '../replay/useReplayWorker.js';
import { exportRound } from '../replay/export.js';
import './history.css';
import {account} from '../online/client.js';
import {reviewForSeat} from '../online/review-perspective.js';

const list = shallowRef([]);
const visible = shallowRef(null);
const result = ref(null);
const confirm = ref(null);
const target = shallowRef(null);
const mode = ref('');
const outcome = ref('');
const ending = ref('');
const period = ref('');
const order = ref('newest');
const notice = ref('');
const loading = ref(true);
const importing = ref(false);
const capacity = ref('');
const { request, stop } = useReplayWorker();
const periodDays = { week: 7, month: 30 };
const time = timestamp => timestamp ? new Date(timestamp).toLocaleString('zh-CN', { hour12: false }) : '时间未记录';
const resultKind = item => item.result.kind === 'draw' ? 'draw' : item.result.winners.includes(item.viewerSeat??0) ? 'won' : 'lost';
const matches = computed(() => list.value.filter(item => (!mode.value || item.difficulty === mode.value) &&
  (!outcome.value || resultKind(item) === outcome.value) && (!ending.value || item.result.title === ending.value) &&
  (!period.value || item.endedAt && item.endedAt >= Date.now() - periodDays[period.value] * 86400000)).sort((a,b) =>
  order.value === 'oldest' ? (a.endedAt ?? 0) - (b.endedAt ?? 0) : (b.endedAt ?? 0) - (a.endedAt ?? 0)));
const endings = computed(() => [...new Set(list.value.map(item => item.result.title))]);
const stats = computed(() => {
  const total = { games: 0, won: 0, lost: 0, draw: 0, points: 0, scored: 0, imported: 0, examples: 0 };
  for (const item of list.value) {
    if (item.source === 'local' || item.source === 'online') {
      total.games++;
      total[resultKind(item)]++;
      const delta = item.result.players[item.viewerSeat??0].delta;
      if (Number.isFinite(delta)) { total.scored++; total.points += delta; }
    } else if (item.source === 'import') total.imported++;
    else total.examples++;
  }
  return total;
});
const winRate = computed(() => stats.value.games ? (stats.value.won / stats.value.games).toLocaleString('zh-CN', {
  style: 'percent', maximumFractionDigits: 1,
}) : '—');
async function exportItem(item){try{const record=await history.get(item.id);exportRound(record,'json');}catch(error){notice.value=error.message;}}
const labels = { casual: '休闲', challenge: '挑战' };
const outcomes = { won: '胜利', lost: '失败', draw: '流局' };
function sign(value) { return Number.isFinite(value) ? value > 0 ? '+' + value : value : '—'; }
async function refresh() {
  const rows = await history.list();
  list.value = rows.filter(row => row.result?.players?.length === 4 && Array.isArray(row.replay?.actions));
  try {
    const { usage, quota } = await navigator.storage.estimate();
    if (quota) capacity.value = (usage / 1048576).toFixed(2) + ' MB / ' + (quota / 1048576).toFixed(0) + ' MB';
  } catch { /* Storage estimates are optional. */ }
}
onMounted(async () => {
  try {
    const invalid = await migrateResults(engine);
    await refresh();
    if (invalid) notice.value = invalid + ' 条旧本机记录已损坏，未迁移。';
  } catch { notice.value = '无法读取历史存储。'; }
  finally { loading.value = false; }
});
async function loadFile(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  notice.value = '';
  importing.value = true;
  try {
    if (file.size > maxBytes) throw Error('请选择 4 MB 以内的棋谱。');
    const record = importEnvelope(JSON.parse(await file.text()));
    const verified = await request('open', { record });
    await history.add(verified.publicRecord);
    await refresh();
    notice.value = '棋谱已校验并导入，计入导入记录。';
  } catch (error) { notice.value = '导入失败 · ' + error.message; }
  finally { importing.value = false; stop(); }
}
function show(item, trigger) {
  visible.value = reviewForSeat(item.result,item.viewerSeat??0);
  result.value.open(trigger);
}
function ask(item, trigger) { target.value = item; confirm.value.open(trigger); }
async function remove() {
  try {
    if (target.value) await history.remove(target.value.id);
    else await history.clear();
    await refresh();
    confirm.value.close();
  } catch { notice.value = '无法修改历史存储。'; confirm.value.close(); }
}
</script>

<template>
  <main class="history-page">
    <CloseButton class="history-close" to="/home" light />
    <div class="history-content" data-enter-content>
      <header class="history-heading"><p>临桌 · 余干麻将</p><h1 data-page-title tabindex="-1">历史对局</h1>
        <p v-if="!loading">{{account.user?'账号战绩':'本机战绩'}}<span v-if="stats.imported"> · {{ stats.imported }} 份导入棋谱</span><span v-if="stats.examples"> · {{ stats.examples }} 份测试示例</span></p></header>
      <dl v-if="!loading" class="history-stats" aria-label="正式对局统计">
        <div><dt>总对局</dt><dd data-stat="games">{{ stats.games }}</dd></div>
        <div><dt>胜利</dt><dd data-stat="won">{{ stats.won }}</dd></div>
        <div><dt>失败</dt><dd data-stat="lost">{{ stats.lost }}</dd></div>
        <div><dt>流局</dt><dd data-stat="draw">{{ stats.draw }}</dd></div>
        <div><dt>胜率</dt><dd data-stat="rate">{{ winRate }}</dd><small>胜局占全部正式对局</small></div>
        <div><dt>累计净积分</dt><dd data-stat="points">{{ stats.scored ? sign(stats.points) : '—' }}</dd>
          <small v-if="stats.scored < stats.games">{{ stats.scored }} 局有积分记录</small></div>
      </dl>
      <div class="history-toolbar">
      <div class="history-filters" role="group" aria-label="战绩筛选">
        <label>模式 <select v-model="mode"><option value="">全部</option><option value="casual">休闲</option><option value="challenge">挑战</option></select></label>
        <label>结果 <select v-model="outcome"><option value="">全部</option><option value="won">胜利</option><option value="lost">失败</option><option value="draw">流局</option></select></label>
        <label>终局 <select v-model="ending"><option value="">全部</option><option v-for="name in endings" :key="name">{{ name }}</option></select></label>
        <label>时间 <select v-model="period"><option value="">不限</option><option value="week">近 7 天</option><option value="month">近 30 天</option></select></label>
        <label>排序 <select v-model="order"><option value="newest">时间倒序</option><option value="oldest">时间正序</option></select></label>
      </div>
      <div class="history-tools">
        <label class="history-action">{{ importing ? '正在校验' : '导入棋谱' }}<input type="file" accept=".json,application/json" :disabled="importing" @change="loadFile"></label>
        <button v-if="list.length" class="history-action quiet" type="button" @click="ask(null, $event.currentTarget)">清空历史</button>
      </div>
      </div>
      <p v-if="notice" role="status">{{ notice }}</p>
      <p v-if="loading">正在读取棋谱…</p>
      <div v-else-if="!matches.length" class="history-empty">
        <h2>{{ list.length ? '没有符合条件的对局' : '还没有历史对局' }}</h2>
        <p>{{ list.length ? '可以调整筛选条件。' : '完成正式对局后会自动保存，也可导入旧版已结束的 JSON 棋谱。' }}</p>
      </div>
      <div v-else class="history-rows">
        <section v-for="item in matches" :key="item.id" class="history-row" :data-source="item.source">
          <div class="history-row-summary"><span class="history-eyebrow">第 {{ item.result.round }} 局 · {{ labels[item.difficulty] || '模式未记录' }}<span v-if="!['local','online'].includes(item.source)"> · {{ item.source === 'import' ? '导入棋谱' : '测试示例' }}</span></span>
            <h2>{{ item.result.title }}</h2>
            <p>{{ item.result.winners.length ? item.result.winners.map(seat => item.result.players[seat].nickname).join('、') + ' 胡' : '流局' }}
              · {{ time(item.endedAt) }} · {{ item.actionCount ?? item.replay.actions.filter(action => action.roundId === item.roundId).length }} 个动作</p></div>
          <div class="history-score">
            <strong class="history-delta" :class="{ 'is-gain': item.result.players[item.viewerSeat??0].delta > 0, 'is-loss': item.result.players[item.viewerSeat??0].delta < 0 }">{{ sign(item.result.players[item.viewerSeat??0].delta) }}</strong>
            <span>{{ outcomes[resultKind(item)] }} · {{ Number.isFinite(item.result.players[item.viewerSeat??0].delta) ? '本局积分' : '积分未记录' }}</span>
          </div>
          <div class="history-row-actions">
            <RouterLink :to="{ path:'/review', query:{ id:item.id } }" class="history-action primary">复盘 </RouterLink>
            <button class="history-action" type="button" @click="show(item, $event.currentTarget)">结算</button>
            <button class="history-action quiet" type="button" @click="exportItem(item)">导出</button>
            <button class="history-action quiet" type="button" @click="ask(item, $event.currentTarget)">删除</button>
          </div>
        </section>
      </div>
      <p v-if="capacity" class="history-space">浏览器当前站点存储估计 {{ capacity }}</p>
    </div>
    <GameResult ref="result" :review="visible" readonly />
    <GameDialog ref="confirm" :title="target ? '删除这份棋谱？' : '清空历史记录？'">
      <div class="dialog-actions"><GameButton @click="confirm.close()">取消</GameButton><GameButton variant="primary" @click="remove">确认删除</GameButton></div>
    </GameDialog>
  </main>
</template>
