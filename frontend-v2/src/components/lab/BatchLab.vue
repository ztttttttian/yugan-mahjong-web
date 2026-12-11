<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { FlaskConical, Pause, Play, Square, Upload } from '@lucide/vue';
import { buildVersion, settings, strategyNames, summarize, windNames } from '../../lab/batch.js';
import { download, localRecords, roundsCsv, storeRecords, summaryCsv } from '../../lab/export.js';
import { useLabWorker } from '../../lab/useWorker.js';
import LabChart from './LabChart.vue';

const form = ref({ name: '策略对照', seed: 'stage-seven-fixed', rounds: 20, mode: 'mixed' });
const record = shallowRef(null);
const saved = shallowRef(localRecords(localStorage));
const fault = ref('');
const plot = ref('rate');
const comparison = ref('');
const active = computed(() => ['running', 'paused'].includes(record.value?.status));
const stats = computed(() => record.value?.summary ?? null);
const visibleModes = computed(() => Object.keys(stats.value?.strategies ?? {}).filter(mode => stats.value.strategies[mode].players));
const { start, command, error } = useLabWorker(message => {
  if (message.type !== 'batch') return;
  record.value = { ...message, id: record.value.id };
  if (['finished', 'cancelled'].includes(message.status)) remember(record.value);
});
watch(error, value => {
  if (value && active.value) record.value = { ...record.value, status: 'error', summary: summarize(record.value.rows) };
});
const statusText = { running: '运行中', paused: '已暂停', cancelled: '已取消', finished: '已完成', error: '运行异常' };
const plotLabels = { rate: '个人胜率', net: '每人次净积分', cumulative: '累计积分', terminal: '终局分布',
  timing: '决策耗时', length: '局长分布', actions: '已裁决动作', seats: '座位胜率', paired: '两份记录对照' };
const actionLabels = { CHOW: '吃', PONG: '碰', EXPOSED_KONG: '明杠', CONCEALED_KONG: '暗杠',
  ADDED_KONG: '补杠', FLY_BAO: '弃宝', FOUR_BAO: '亮四宝', HU: '胡' };
const decimal = (value, digits = 2) => value == null ? '—' : value.toFixed(digits);
const percent = value => value == null ? '—' : decimal(value * 100, 1) + '%';
const bar = (name, data) => ({ type: 'bar', name, data });
const plotted = computed(() => {
  if (!stats.value) return null;
  const data = stats.value;
  const modes = visibleModes.value;
  const labels = modes.map(mode => strategyNames[mode]);
  const read = fn => modes.map(mode => fn(data.strategies[mode]));
  if (plot.value === 'cumulative') return { unit: '分', labels: data.lengths.map((_, i) => i + 1),
    series: modes.map(mode => ({ type:'line', name:strategyNames[mode], data:data.strategies[mode].cumulative })) };
  if (plot.value === 'terminal') return { unit:'局', labels:['胡牌', '流局', '异常'], series:[bar('局数', [data.wins, data.draws, data.errors])] };
  if (plot.value === 'timing') return { unit:'ms', labels:['均值','中位数','P95'], series:modes.map(mode => {
    const { mean, median, p95 } = data.strategies[mode].timing; return bar(strategyNames[mode], [mean, median, p95]);
  }) };
  if (plot.value === 'length') {
    const bands = [[0,99],[100,199],[200,299],[300,399],[400,499],[500,1599]];
    return { unit:'局', labels:bands.map(([a,b]) => a + '–' + b), series:[bar('提交动作数区间', bands.map(([a,b]) => data.lengths.filter(n => a <= n && n <= b).length))] };
  }
  if (plot.value === 'actions') return { unit:'次', labels:Object.keys(actionLabels).map(key => actionLabels[key]),
    series:[bar('有效事件', Object.keys(actionLabels).map(key => data.actions[key] ?? 0))] };
  if (plot.value === 'seats') return { unit:'%', labels:windNames, series:modes.map(mode =>
    bar(strategyNames[mode], data.strategies[mode].seats.map(seat => seat.n ? 100 * seat.wins / seat.n : null))) };
  if (plot.value === 'net') return { unit:'分', labels, series:[bar('每人次净积分', read(row => row.meanScore))] };
  if (plot.value === 'paired') {
    const other = saved.value.find(row => row.id === comparison.value);
    if (!other) return null;
    const groups = [record.value, other];
    return { unit:'%', labels:groups.map(row => strategyNames[row.config.mode] + ' · ' + row.summary.natural + ' 局'),
      series:['casual','challenge'].map(mode => bar(strategyNames[mode], groups.map(row => row.summary.strategies[mode].players ?
        row.summary.strategies[mode].winRate * 100 : null))) };
  }
  return { unit:'%', labels, series:[bar('胡牌人次 / 参赛人次', read(row => row.winRate * 100))] };
});
function begin(input = form.value) {
  try {
    const config = settings(input);
    fault.value = '';
    comparison.value = '';
    record.value = { id: crypto.randomUUID(), status:'running', config, rows: [], version: buildVersion, elapsedMs: 0 };
    start('start', { config });
  } catch (error) { fault.value = error.message; }
}
function remember(item) {
  const list = [item, ...saved.value.filter(record => record.id !== item.id)];
  try { saved.value = storeRecords(localStorage, list); }
  catch { saved.value = list.slice(0, 6); fault.value = '本地存储已满，可导出 JSON 保留本次实验。'; }
}
onBeforeUnmount(() => {
  if (active.value && record.value.rows.length) {
    remember({ ...record.value, status:'cancelled', summary:summarize(record.value.rows) });
  }
});
function remove(item) {
  try {
    saved.value = storeRecords(localStorage, saved.value.filter(row => row.id !== item.id));
    if (record.value?.id === item.id) record.value = null;
  } catch { fault.value = '无法更新本地记录。'; }
}
async function importRecord(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 8_000_000) throw Error('请选择 8 MB 以内的实验 JSON。');
    const data = JSON.parse(await file.text());
    const config = settings(data.config);
    if (!Array.isArray(data.rows) || data.rows.length > config.rounds || !data.rows.every(row =>
      row.strategies?.length === 4 && row.strategies.every(mode => ['casual', 'challenge'].includes(mode)) &&
      ['win', 'draw', 'limit', 'error'].includes(row.status) &&
      (['limit', 'error'].includes(row.status) || row.scores?.length === 4 && row.decisions?.length === 4 &&
        row.winners?.every(seat => Number.isInteger(seat) && seat >= 0 && seat < 4)))) throw Error('逐局字段无效。');
    record.value = { ...data, config, id: crypto.randomUUID(), status: data.status === 'cancelled' ? 'cancelled' : 'finished',
      imported: true, summary: summarize(data.rows) };
    remember(record.value);
  } catch (error) { fault.value = '无法导入 · ' + error.message; }
}
function exportData(kind) {
  const data = record.value;
  const name = 'mahjong-lab-' + data.id.slice(0, 8);
  if (kind === 'json') download(name + '.json', JSON.stringify(data, null, 2));
  else download(name + '-' + kind + '.csv', kind === 'summary' ? summaryCsv(data) : roundsCsv(data), 'text/csv;charset=utf-8');
}
</script>

<template>
  <section class="batch-lab">
    <header class="lab-heading"><p><FlaskConical :size="17" />真实规则对照</p><h1>AI 策略对照</h1>
      <p>每局重新开桌，给各座位分配实际策略。实验直接运行规则引擎，直到胡牌或流局。</p></header>
    <div class="lab-editor">
      <form class="lab-form" @submit.prevent="begin()">
        <label>实验名称 <input v-model="form.name" :disabled="active" maxlength="48"></label>
        <label>固定种子 <input v-model="form.seed" :disabled="active" maxlength="60" required></label>
        <label>策略组合 <select v-model="form.mode" :disabled="active">
          <option v-for="(label, mode) in strategyNames" :key="mode" :value="mode">{{ label }}</option>
        </select></label>
        <label>计划局数 <input v-model.number="form.rounds" :disabled="active" type="number" min="1" max="500" list="batch-sizes" required></label>
        <datalist id="batch-sizes"><option value="20"></option><option value="100"></option><option value="500"></option></datalist>
        <button class="lab-action primary" type="submit" :disabled="active"><Play :size="16" />启动实验</button>
      </form>
      <p>四家同策略用各自独立的种子序号。混合策略在同一种子内轮换挑战座位，双挑战遍历六种组合。完整轮次分别为 4 局、6 局。</p>
      <p>暂停与取消在当前局结束后生效。固定种子对应相同起手条件，后续摸打会随着策略分歧。</p>
      <p v-if="fault || error" role="alert">{{ fault || error }}</p>
    </div>
    <div v-if="record" class="lab-progress" aria-live="polite">
      <div class="lab-inline"><strong>{{ record.config.name }}</strong><span>{{ record.imported ? '已导入 · ' : '' }}{{ statusText[record.status] }}</span>
        <span>{{ record.rows.length }} / {{ record.config.rounds }} 局</span></div>
      <progress :value="record.rows.length" :max="record.config.rounds" aria-label="实验进度"></progress>
      <div v-if="active" class="lab-inline">
        <button type="button" class="lab-action" @click="command(record.status === 'paused' ? 'resume' : 'pause')"><Pause :size="16" />{{ record.status === 'paused' ? '继续' : '暂停' }}</button>
        <button type="button" class="lab-action" @click="command('cancel')"><Square :size="16" />取消</button>
      </div>
    </div>
    <section v-if="stats" class="lab-results">
      <h2>实验结果</h2>
      <dl class="lab-metrics">
        <div><dt>自然终局</dt><dd>{{ stats.natural }}</dd></div><div><dt>胡牌 / 流局 / 异常</dt><dd>{{ stats.wins }} / {{ stats.draws }} / {{ stats.errors }}</dd></div>
        <div><dt>平均动作数</dt><dd>{{ decimal(stats.meanLength, 1) }}</dd></div><div><dt>计算用时</dt><dd>{{ decimal(record.elapsedMs / 1000, 1) }}<small>秒 · {{ record.wallClockMs ? '经过 ' + decimal(record.wallClockMs / 1000, 1) + ' 秒' : '进程汇总' }}</small></dd></div>
      </dl>
      <div class="lab-result-control">
        <label>查看图表 <select v-model="plot"><option v-for="(label, kind) in plotLabels" :key="kind" :value="kind">{{ label }}</option></select></label>
        <label v-if="plot === 'paired'">另一份记录 <select v-model="comparison"><option value="">选择记录</option>
          <option v-for="item in saved.filter(row => row.id !== record.id)" :key="item.id" :value="item.id">{{ item.config.name }} · {{ strategyNames[item.config.mode] }} · {{ item.summary.natural }}局</option>
        </select></label>
      </div>
      <LabChart v-if="plotted" presentation :title="plotLabels[plot]" :subtitle="'真实对局 · ' + stats.natural + ' 局 · ' + strategyNames[record.config.mode]"
        :unit="plotted.unit" :labels="plotted.labels" :series="plotted.series" />
      <div class="lab-result-columns">
        <div v-for="mode in visibleModes" :key="mode" class="lab-score-line">
          <h3>{{ strategyNames[mode] }}</h3><p>{{ stats.strategies[mode].wins }} / {{ stats.strategies[mode].players }} 人次胡牌，个人胜率 {{ percent(stats.strategies[mode].winRate) }}。策略胜局 {{ stats.strategies[mode].wonGames }} / {{ stats.strategies[mode].games }} 局（{{ percent(stats.strategies[mode].gameRate) }}）。</p>
          <p>净积分 {{ stats.strategies[mode].score }} · 人次均值 {{ decimal(stats.strategies[mode].meanScore) }} 分 · {{ stats.strategies[mode].timing.n }} 次计时 · P95 {{ decimal(stats.strategies[mode].timing.p95, 3) }} ms。</p>
          <p v-if="plot === 'seats'">{{ stats.strategies[mode].seats.map((seat, i) => windNames[i] + ' ' + seat.wins + '/' + seat.n).join(' · ') }}</p>
        </div>
      </div>
      <p>一炮三响可以产生多个获胜人次。异常不计入自然终局。纯策略对照中的四家积分总和为零，可用混合场次比较策略人均变化。决策耗时仅测 chooseAction，自动过牌不计。</p>
      <div class="lab-inline">
        <button class="lab-action" type="button" @click="exportData('summary')">汇总 CSV</button>
        <button class="lab-action" type="button" @click="exportData('rounds')">逐局 CSV</button>
        <button class="lab-action" type="button" @click="exportData('json')">完整 JSON</button>
      </div>
    </section>
    <section class="lab-results">
      <h2>本机实验记录</h2>
      <label class="lab-file lab-action"><Upload :size="16" />导入实验 JSON<input type="file" accept=".json,application/json" :disabled="active" @change="importRecord"></label>
      <p v-if="!saved.length">完成或取消实验后，记录保存在此浏览器。</p>
      <div v-for="item in saved" :key="item.id" class="lab-record">
        <span><b>{{ item.config.name }}</b><small>{{ strategyNames[item.config.mode] }} · {{ item.summary.natural }} 局 · {{ item.config.seed }}</small></span>
        <button type="button" class="lab-action" :disabled="active" @click="record = item">查看</button>
        <button type="button" class="lab-action" :disabled="active" @click="begin(item.config)">重跑</button>
        <button type="button" class="lab-action" :disabled="active" @click="remove(item)">删除</button>
      </div>
    </section>
  </section>
</template>
