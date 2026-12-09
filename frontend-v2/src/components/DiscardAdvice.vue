<script setup>
import { computed, ref } from 'vue';
import { Crosshair, List, X } from '@lucide/vue';
import GameDialog from './ui/GameDialog.vue';
import { faceUrl, names } from '../game3d/tiles.js';

const props = defineProps({ result: { type: Object, required: true } });
const emit = defineEmits(['dismiss', 'locate', 'open-change']);
const dialog = ref(null);
const detail = ref(false);
const focusId = ref(null);
const best = computed(() => props.result.candidates[0]);
const candidate = computed(() => props.result.candidates.find(row => row.id === focusId.value) ?? best.value);
const shown = computed(() => detail.value ? props.result.candidates : props.result.candidates.slice(0, 4));
const reason = computed(() => {
  const [first, second] = props.result.candidates;
  if (!second) return '当前只有一种合法弃牌';
  if (first.rank === second.rank) return '最高分并列，按引擎牌种顺序推荐';
  if (first.shanten < second.shanten) return '出牌后向听更低';
  if (first.shanten === second.shanten && first.estimatedCopies > second.estimatedCopies) return '同向听下，有效余张估计更多';
  return '算法综合评分最高';
});
const quickReason = computed(() => best.value.rank === props.result.candidates[1]?.rank ? '最高分并列' : reason.value);
const rankText = row => (props.result.candidates.some(other => other.id !== row.id && other.rank === row.rank) ? '并列 ' : '') + row.rank;
const score = value => value.toLocaleString('zh-CN', { maximumFractionDigits: 4 });
const route = value => value === null ? '不适用' : value;
function open(trigger) {
  detail.value = false;
  dialog.value.open(trigger);
}
function locate() {
  emit('locate', candidate.value.id);
  dialog.value.close();
}
</script>

<template>
  <div class="advice-quick" @keydown.esc.stop="$emit('dismiss')">
    <div class="advice-callout" role="status">
      <strong>建议打{{ names[best.face] }}</strong>
      <span>{{ quickReason }}</span>
    </div>
    <button type="button" class="advice-link" @click="open($event.currentTarget)"><List :size="16" />分析</button>
    <button type="button" class="advice-dismiss" aria-label="关闭提示" @click="$emit('dismiss')"><X :size="16" /></button>
  </div>
  <GameDialog ref="dialog" class="advice-dialog" :title="detail ? '候选出牌分析' : '出牌推荐'"
    @open-change="$emit('open-change', $event)">
    <section class="advice-intro">
      <img :src="faceUrl(best.face)" alt="">
      <div><strong>{{ names[best.face] }} · {{ rankText(best) === '1' ? '第 1 名' : '并列第 1 名' }}</strong>
        <p>{{ reason }}。出牌后 {{ best.shanten }} 向听，有效余张估计 {{ best.estimatedCopies }} 张。</p></div>
    </section>
    <div class="advice-candidate">
      <strong>{{ names[candidate.face] }}<span v-if="candidate.isBao"> · 本局宝牌</span></strong>
      <button type="button" class="advice-link" @click="locate"><Crosshair :size="17" />定位手牌</button>
      <p v-if="detail">分路径估值：普通 {{ route(candidate.routes.normal) }} · 碰碰胡 {{ route(candidate.routes.triplets) }} · 十三烂类 {{ route(candidate.routes.scattered) }}</p>
    </div>
    <div class="advice-table-scroll" :class="{ 'advice-table-full': detail }">
      <table class="advice-table" aria-label="候选出牌对比">
      <thead><tr><th>排名</th><th>弃牌</th><th>向听</th><th>估计余张</th><th v-if="detail">评分</th></tr></thead>
      <tbody>
        <tr v-for="row in shown" :key="row.id" :class="{ 'advice-current': row.id === candidate.id }">
          <td>{{ rankText(row) }}</td>
          <th scope="row">
            <button type="button" class="advice-row-button" :aria-pressed="row.id === candidate.id"
              @click="focusId = row.id; $emit('locate', row.id)">
              <img :src="faceUrl(row.face)" alt="">{{ names[row.face] }}
            </button>
          </th>
          <td>{{ row.shanten }}</td><td>{{ row.estimatedCopies }}</td><td v-if="detail">{{ score(row.value) }}</td>
        </tr>
      </tbody>
      </table>
    </div>
    <button type="button" class="advice-link advice-more" @click="detail = !detail">
      {{ detail ? '收起详细分析' : '展开全部 ' + result.candidates.length + ' 种候选' }}
    </button>
    <template v-if="detail">
      <details class="advice-glossary" open>
        <summary>向听、进张与评分口径</summary>
        <dl>
          <dt>向听</dt><dd>排序取普通、碰碰胡、十三烂类三种路径的最低估值。到达 0 向听时用实际胡牌判定检查可用进张。亮四宝由规则引擎单独判定。</dd>
          <dt>有效进张</dt><dd>能降低估值或在听牌时成胡的牌。余张按每种牌四张减去本人所见张数后汇总。当前接口只返回总张数估计，逐种牌与种数暂缺。</dd>
          <dt>宝牌与公开安全性</dt><dd>算法考虑宝牌替代、弃宝时的飞宝收益估值，以及对手至少三组副露时已出现牌的轻微加分。接口返回总分，独立评分项与胡牌、放铳概率暂缺。</dd>
          <dt>同分</dt><dd>按引擎牌种编号排序。两种对局模式的玩家提示共用同一排序。</dd>
        </dl>
      </details>
      <p class="advice-time">算法 {{ result.algorithmMs.toFixed(1) }} ms · 调度 {{ result.schedulingMs.toFixed(1) }} ms</p>
    </template>
  </GameDialog>
</template>

<style scoped>
.advice-quick { display:flex; align-items:center; gap:3px; min-width:0; padding:0 3px 0 10px; border-radius:8px; background:#163940; box-shadow:inset 0 0 0 1px #bca06391; }
.advice-callout { display:flex; gap:8px; align-items:baseline; white-space:nowrap; color:#dfede6; font-size:14px; }
.advice-callout strong { color:#f8d58d; font-size:15px; }
.advice-link,.advice-dismiss { display:inline-flex; align-items:center; justify-content:center; gap:5px; min-height:40px; padding:0 8px; color:#ffe0a4; border:0; border-radius:6px; background:transparent; white-space:nowrap; cursor:pointer; }
.advice-dismiss { min-width:40px; padding:0; }
.advice-link:hover,.advice-dismiss:hover { background:#fff2ca18; }
.advice-dialog :deep(.ui-dialog-surface) { width:min(640px, calc(100vw - 26px)); }
.advice-dialog :deep(.ui-dialog-header) { position:sticky; top:-24px; z-index:2; background:#19343b; }
.advice-intro { display:flex; gap:12px; align-items:center; padding-bottom:12px; border-bottom:1px solid #507071; }
.advice-intro img,.advice-row-button img { background:#f9efdc; border-radius:3px; padding:2px; }
.advice-intro img { width:36px; flex:none; }
.advice-intro strong { font-size:19px; color:#ffe0a4; }
.advice-intro p { margin:4px 0 0; line-height:1.5; }
.advice-table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }
.advice-table-full { max-height:clamp(145px, 38dvh, 390px); overflow:auto; }
.advice-table-full thead { position:sticky; top:0; background:#19343b; }
.advice-table :is(th,td) { padding:5px 6px; text-align:center; border-bottom:1px solid #416368; font-size:15px; }
.advice-table tbody th { text-align:left; padding-block:0; }
.advice-current { background:#a3c5bb23; }
.advice-row-button { display:flex; align-items:center; gap:6px; min-height:44px; width:100%; padding:0 3px; border:0; color:inherit; background:none; white-space:nowrap; text-align:left; cursor:pointer; }
.advice-row-button img { width:22px; }
.advice-row-button:hover { color:#ffe0a4; }
.advice-candidate { display:grid; grid-template-columns:1fr auto; align-items:center; gap:3px 10px; margin-top:8px; }
.advice-candidate p { grid-column:1/-1; margin:0 0 6px; }
.advice-glossary { border-top:1px solid #507071; padding-top:9px; font-size:15px; }
.advice-glossary summary { cursor:pointer; }
.advice-glossary dl { margin:8px 0; }
.advice-glossary dt { font-weight:700; color:#f2d397; }
.advice-glossary dd { margin:1px 0 7px; color:#cdded7; line-height:1.5; }
.advice-time { font-size:14px; margin:5px 0; font-variant-numeric:tabular-nums; }
.advice-more { padding-inline:0; font-weight:650; }
@media (max-width:500px) {
  .advice-callout { gap:5px; }
  .advice-quick { max-width:calc(100vw - 28px); }
  .advice-table :is(th,td) { padding-inline:3px; }
}
@media (orientation:landscape) and (max-height:510px) {
  .advice-link,.advice-dismiss { min-height:36px; }
}
</style>
