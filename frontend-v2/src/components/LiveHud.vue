<script setup>
import { ref } from 'vue';
import { ClipboardList, List, LogOut, Settings } from '@lucide/vue';
import { seats } from '../adapters/demo.js';
import { names } from '../game3d/tiles.js';
import { usePreferences } from '../stores/preferences.js';
import SettingsDialog from './SettingsDialog.vue';
import TableMenuButton from './ui/TableMenuButton.vue';

const props=defineProps({
  current: Object, visual: Object, selected: String, adviceOpen: Boolean, canHint: Boolean, hintPending: Boolean,
  busy: Boolean, status: String, ready: Boolean, terminal: Object,
});
const emit = defineEmits(['action', 'modal', 'exit', 'pause', 'skip', 'hint', 'sort', 'review', 'ting']);
const menu = ref(false);
const settings = ref(null);
const preferences = usePreferences();
const base = import.meta.env.BASE_URL;
const windAt=index=>props.current?.snapshot?.winds?.[index]??seats[index].wind;
const labels = { CHOW: '吃', PONG: '碰', KONG: '杠', HU: '胡', PASS: '过', REVEAL_FOUR: '亮四宝' };
function avatar(seat, nickname) { return (seats.find(item => item.name === nickname) ?? seat).avatar; }
function actionLabel(action, phase) {
  if (action.type === 'HU' && phase !== 'RESPONSE') {
    return action.choices[0].label === '天胡' ? '天胡' : '自摸';
  }
  if (action.type === 'KONG' && action.choices.length === 1) return action.choices[0].label.split(' ')[0];
  return labels[action.type] || action.choices[0].label;
}
</script>

<template>
  <header class="table-header" @keydown.esc="menu = false">
    <TableMenuButton :expanded="menu" @click="menu = !menu" />
    <div class="header-actions">
      <button v-if="busy" class="icon-button" aria-label="跳过动画" @click="$emit('skip')">跳过</button>
      <button v-if="current && !current.review && current.canPause !== false" class="icon-button" :aria-label="current.paused ? '继续游戏' : '暂停游戏'"
        @click="$emit('pause')">{{ current.paused ? '继续' : '暂停' }}</button>
    </div>
    <section v-if="menu" class="table-panel game-menu" aria-label="对局菜单">
      <strong>临桌 · 余干麻将</strong>
      <button class="ui-icon-label" @click="settings.open($event.currentTarget)"><Settings :size="19" aria-hidden="true" />设置</button>
      <button v-if="current && !current.review" class="ui-icon-label" :disabled="busy || current.paused" @click="$emit('sort')"><List :size="19" aria-hidden="true" />{{ current.sorted ? '按摸牌顺序' : '理牌' }}</button>
      <button v-if="current?.review" class="ui-icon-label" @click="$emit('review', $event.currentTarget)"><ClipboardList :size="19" aria-hidden="true" />查看结算</button>
      <button v-if="current" class="ui-icon-label" @click="$emit('exit', $event.currentTarget)"><LogOut :size="19" aria-hidden="true" />退出牌桌</button>
    </section>
  </header>
  <div v-for="(seat, index) in seats" :key="index" class="player"
    :class="['player-' + index, { 'is-acting': visual?.turn === index }]">
    <div class="player-portrait">
      <img :src="base + 'avatars/' + avatar(seat, visual?.players?.[index]?.nickname) + '.svg'" alt=""><span class="wind">{{ windAt(index) }}</span>
    </div>
    <div class="player-copy">
      <div class="player-name"><strong>{{ visual?.players?.[index]?.nickname || seat.name }}</strong>
        <span v-if="visual?.dealer === index" class="dealer" aria-label="庄家">庄</span></div>
      <div class="player-score"><b>{{ visual?.players?.[index]?.score ?? 0 }}</b><span>分</span></div>
      <strong v-if="terminal?.players[index].delta" class="terminal-delta" :class="{ loss: terminal.players[index].delta < 0 }">
        {{ terminal.players[index].delta > 0 ? '+' : '' }}{{ terminal.players[index].delta }}
      </strong>
      <span v-if="visual?.turn === index && preferences.seatStatus" class="turn-label">行动中</span>
    </div>
  </div>
  <div v-if="visual" class="center-note">
    <strong>{{ visual.roundText }}</strong><span>余 {{ visual.remaining }} 张<span v-if="visual.bao"> · {{ names[visual.bao] }}宝牌</span>
    <span v-if="visual.turn !== null"> · {{ windAt(visual.turn) }}家行动</span></span>
  </div>
  <div v-if="current && !$slots.prompt" class="status-line live-status" data-live-status role="status"
    :class="{ 'has-ting': current.waits?.length && !current.review }">{{ current.paused ? '对局已暂停' : status || current.status }}</div>
  <section v-if="current" class="table-controls live-controls" aria-label="对局操作">
    <slot name="prompt" />
    <div class="action-row">
      <div v-if="current.actions.length" class="claim-actions" role="group" aria-label="合法动作">
        <button v-for="action in current.actions" :key="action.type" :data-live-action="action.type"
          class="claim-button" :class="{ 'claim-special': actionLabel(action, current.phase).length > 1 }"
          :disabled="!ready || busy || current.paused" @click="$emit('action', action)">{{ actionLabel(action, current.phase) }}</button>
      </div>
      <template v-if="current.snapshot.canDiscard">
        <button v-if="preferences.hints" class="hint-button" aria-label="智能提示" :disabled="!canHint || hintPending"
          :aria-pressed="adviceOpen" :aria-busy="hintPending" @click="$emit('hint', $event.currentTarget)">提示</button>
        <button class="commit-button" :disabled="!ready || busy || current.paused || !selected" @click="$emit('action', { type: 'DISCARD' })">确认出牌</button>
      </template>
    </div>
  </section>
  <button v-if="current?.waits?.length && !current.review" type="button" class="live-ting-button" data-ting-button :disabled="!ready || busy"
    aria-label="听牌，查看可以胡的牌" aria-haspopup="dialog" @click="$emit('ting', $event.currentTarget)">听</button>
  <SettingsDialog ref="settings" @open-change="$emit('modal', 'settings', $event)" />
</template>

<style scoped>
.live-status,.live-ting-button {--corner-right:max(24px,env(safe-area-inset-right));--corner-bottom:max(112px,17dvh,var(--hand-corner-bottom,0px));--ting-size:54px;position:absolute;right:var(--corner-right);bottom:var(--corner-bottom);}
.live-status {z-index:5;max-width:min(300px,calc(100% - 32px));margin:0;padding:8px 12px;border:1px solid #678b8b55;border-radius:8px;background:#173640dc;font-size:clamp(12px,1.05vw,16px);line-height:1.45;white-space:normal;text-align:right;overflow-wrap:anywhere;pointer-events:none;}
.live-status.has-ting {right:calc(var(--corner-right) + var(--ting-size) + 12px);bottom:calc(var(--corner-bottom) + 6px);max-width:min(300px,calc(100% - 112px));}
.live-ting-button {z-index:6;width:var(--ting-size);height:var(--ting-size);display:grid;place-items:center;padding:0;border:2px solid #f4d18e;border-radius:50%;background:#efc37a;color:#302d22;font-size:30px;font-weight:650;box-shadow:0 3px 0 #846535,0 5px 12px #071a2355;cursor:pointer;}
.live-ting-button:hover {background:#ffda95;}
.live-ting-button:focus-visible {outline:3px solid #fff4d4;outline-offset:4px;}
@media(max-width:600px),(max-height:550px){.live-status,.live-ting-button {--corner-right:max(14px,env(safe-area-inset-right));--corner-bottom:max(88px,16dvh,var(--hand-corner-bottom,0px));--ting-size:44px;}.live-status {padding:6px 9px;}.live-ting-button {font-size:25px;}}

.terminal-delta { position:absolute; right:4px; top:100%; z-index:2; color:#ffdb86; font-size:clamp(13px,2.15vw,28px);
  line-height:1.05; padding:2px 6px; background:#182e36ed; border-radius:5px; text-shadow:0 1px 2px #071b20;
  animation:score-enter .48s both; }
.terminal-delta.loss { color:#a8d9ff; }
@keyframes score-enter { from { opacity:0; transform:translateY(8px); } }
:global([data-reduced-motion]) .terminal-delta { animation:none; }
</style>
