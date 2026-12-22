<script setup>
import { computed, ref, watch } from 'vue';
import GameDialog from './ui/GameDialog.vue';
import GameButton from './ui/GameButton.vue';
import TileStrip from './TileStrip.vue';
import { names } from '../game3d/tiles.js';

const props = defineProps({ status: String, review: Object, replayTools: Boolean, readonly: Boolean });
const emit = defineEmits(['leave', 'next', 'open-change', 'replay', 'export']);
const dialog = ref(null);
const focusSeat = ref(null);
const marked = ref(null);
const me = computed(() => props.review?.players[0]);
const result = computed(() => props.review?.kind === 'draw' ? 'draw' : props.review?.winners.includes(0) ? 'won' : 'lost');
const entries = computed(() => props.review.entries.filter(line => focusSeat.value === null || line.from === focusSeat.value || line.to === focusSeat.value));
const groupName = { sequence: '顺子', triplet: '刻子', pair: '对子（将牌）', scattered: '散牌结构' };
const signed = number => number > 0 ? '+' + number : String(number);
watch(() => props.review?.roundId, () => { focusSeat.value = null; marked.value = null; });
defineExpose({ open: trigger => dialog.value.open(trigger), close: () => dialog.value.close() });
</script>

<template>
  <GameDialog ref="dialog" class="round-dialog" :class="{ 'live-round-dialog': !readonly }"
    :title="review?.title || '本局结算'" @open-change="$emit('open-change', $event)">
    <div v-if="review" class="round-result" :data-outcome="result" data-live-result>
      <section class="result-lead">
        <div><span>第 {{ review.round }} 局 · {{ { won:'你赢了', lost:'本局已结束', draw:'流局' }[result] }}</span>
          <p>{{ review.subtitle }} 下局庄家 {{ review.players[review.nextDealer].nickname }}。</p></div>
        <strong><b :data-score-sign="Math.sign(me.delta)">{{ signed(me.delta) }}</b><small>本局积分</small></strong>
      </section>
      <table class="round-scores"><thead><tr><th>玩家</th><th>本局</th><th>总积分</th></tr></thead>
        <tbody><tr v-for="player in review.players" :key="player.seat">
          <th scope="row">{{ player.nickname }} <span v-if="review.winners.includes(player.seat)">胡</span></th>
          <td :data-score-sign="Math.sign(player.delta)">{{ signed(player.delta) }}</td>
          <td :data-score-sign="Math.sign(player.score)">{{ player.score }}</td>
        </tr></tbody>
      </table>
      <p v-if="status" role="alert">{{ status }}</p>
      <div v-if="!readonly" class="result-actions">
        <GameButton v-if="replayTools" @click="emit('replay')">本局复盘</GameButton>
        <GameButton v-if="replayTools" @click="emit('export')">导出棋谱</GameButton>
        <GameButton @click="emit('leave')">返回首页</GameButton>
        <GameButton variant="primary" @click="emit('next')">下一局 </GameButton>
      </div>
      <section v-if="review.groups.length" class="round-section" aria-label="胡牌证据">
        <h3>胡牌证据</h3>
        <p v-if="review.winningCard">胡入牌 {{ names[review.winningCard.face] }} · {{ review.selfDraw ? '自摸' : review.players[review.discarder]?.nickname + '打出' }}</p>
        <details v-for="proof in review.groups" :key="proof.seat" class="result-proof" open>
          <summary>{{ review.players[proof.seat].nickname }} · {{ proof.label }} </summary>
          <div class="proof-groups">
            <div v-for="(group, index) in proof.groups" :key="index">
              <span>{{ groupName[group.kind] }}</span>
              <TileStrip :cards="group.cards" interactive :active="marked" @tile="marked = $event" />
            </div>
            <div v-for="(group, index) in proof.open" :key="'open' + index">
              <span>{{ group.label }}</span><TileStrip :cards="group.cards" />
            </div>
          </div>
          <div v-if="proof.substitutions.length" class="result-bao">
            <strong>宝牌替代</strong>
            <button v-for="sub in proof.substitutions" :key="sub.tileId" type="button" :aria-pressed="marked === sub.tileId"
              @click="marked = sub.tileId">
              <TileStrip :cards="[{ face:sub.from }]" /><span>代作</span><TileStrip :cards="[{ face:sub.to }]" />
              <span>{{ groupName[proof.groups[sub.group].kind] }} · {{ names[sub.from] }}代{{ names[sub.to] }}</span>
            </button>
          </div>
        </details>
      </section>
      <section class="round-section result-ledger" aria-label="计分账本">
        <h3>计分账本</h3>
        <label>查看玩家
          <select v-model="focusSeat">
            <option :value="null">全部玩家</option>
            <option v-for="player in review.players" :key="player.seat" :value="player.seat">{{ player.nickname }}</option>
          </select>
        </label>
        <p v-if="!entries.length">本范围无积分转移。</p>
        <details v-for="line in entries" :key="line.id" class="ledger-line">
          <summary>
            <span>{{ review.players[line.from].nickname }} 支付给 {{ review.players[line.to].nickname }}</span>
            <span>{{ line.reason }}</span><strong>{{ line.amount }} 分</strong>
          </summary>
          <p v-if="line.factors">底分 {{ line.factors.base }} × 胡 {{ line.factors.win }} × 庄 {{ line.factors.dealer }} × 杠开 {{ line.factors.kong }} × 单吊 {{ line.factors.single }}</p>
          <p v-else>{{ line.reason }}按真实牌局独立入账。</p>
        </details>
      </section>
    </div>
  </GameDialog>
</template>

<style scoped>
.round-dialog :deep(.ui-dialog-surface) { width:min(760px, calc(100vw - 22px)); padding:clamp(13px,3vw,27px); }
.round-dialog :deep(.ui-dialog-header) { position:sticky; top:-8px; z-index:2; margin-bottom:9px; background:#19343b; }
.round-result { --strip-tile:38px; }
.result-lead { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:8px 0 14px; border-bottom:1px solid #47686b; color:#b8d8d1; }
.result-lead p { margin:6px 0 0; }
.result-lead strong { display:grid; justify-items:end; white-space:nowrap; }
.result-lead b { font-size:clamp(34px,6vw,54px); line-height:1; color:#e0ece9; }
[data-outcome="won"] .result-lead b { color:#f4cd80; }
[data-outcome="draw"] .result-lead b { color:#aad6cf; }
.round-scores { border-collapse:collapse; width:100%; text-align:left; }
.round-scores :is(th,td) { padding:8px; border-bottom:1px solid #466267; }
.round-scores :is(th,td):not(:first-child) { text-align:right; font-variant-numeric:tabular-nums; }
.round-scores span { color:#f4cd80; }
.result-actions { display:flex; justify-content:end; flex-wrap:wrap; gap:8px; padding:14px 0; }
.round-section { padding:14px 0 0; margin-top:6px; border-top:1px solid #47686b; }
.round-section h3 { display:flex; gap:7px; align-items:center; margin:0 0 10px; }
.round-section p { margin:5px 0 9px; }
.result-proof summary { display:flex; justify-content:space-between; gap:10px; color:#f4cd80; cursor:pointer; }
.result-proof summary::after { content:"展开"; font-size:12px; align-self:center; color:#bad7ce; }
.result-proof[open] summary::after { content:"收起"; }
.proof-groups { display:flex; flex-wrap:wrap; gap:12px 16px; margin:7px 0 10px; }
.proof-groups span { display:block; margin:0 0 6px; font-size:14px; color:#bad7ce; }
.result-bao { display:grid; justify-items:start; gap:4px; margin-bottom:12px; }
.result-bao button { display:flex; align-items:center; gap:7px; padding:6px; border:1px solid #557375; border-radius:5px; color:inherit; background:transparent; cursor:pointer; }
.result-bao button[aria-pressed="true"] { border-color:#f4cd80; }
.result-ledger select { margin:0 0 10px 6px; padding:5px 12px; color:inherit; background:#143339; border:1px solid #557375; border-radius:5px; }
.ledger-line { padding:9px 0; border-bottom:1px solid #466267; }
.ledger-line summary { display:grid; grid-template-columns: 1.1fr 1fr auto; align-items:center; gap:4px; cursor:pointer; }
.ledger-line summary span:first-child { display:flex; align-items:center; gap:3px; }
.ledger-line summary strong { color:#f4cd80; white-space:nowrap; }
.live-round-dialog {
  --result-positive:#8fd6aa;
  --result-negative:#f0a5a5;
}
.live-round-dialog .result-lead { color:inherit; }
.live-round-dialog [data-outcome="won"] .result-lead > div > span { color:#f4cd80; }
.live-round-dialog :is(
  .result-lead p, .result-lead small, .round-section p, .proof-groups span,
  .result-bao button span, .result-ledger label, .ledger-line summary span:nth-child(2)
) { color:var(--ui-muted); }
.live-round-dialog .result-proof summary::after,
.live-round-dialog .proof-groups :deep(.strip-tile small) { color:var(--ui-muted); }
.live-round-dialog .result-ledger select { color:var(--ui-ink); }
.live-round-dialog .round-result [data-score-sign="1"] { color:var(--result-positive); }
.live-round-dialog .round-result [data-score-sign="-1"] { color:var(--result-negative); }
.live-round-dialog .round-result [data-score-sign="0"] { color:var(--ui-muted); }
@media (max-width:430px) { .round-result { --strip-tile:33px; } .proof-groups { gap:9px; } }
</style>
