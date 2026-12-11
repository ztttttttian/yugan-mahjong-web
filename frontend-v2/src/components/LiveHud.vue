<script setup>
import { ref } from 'vue';
import { Menu, Settings2, LogOut, Pause, Play, SkipForward, Lightbulb, ListOrdered } from '@lucide/vue';
import { seats } from '../adapters/demo.js';
import { names } from '../game3d/tiles.js';
import { usePreferences } from '../stores/preferences.js';
import SettingsDialog from './SettingsDialog.vue';

defineProps({
  current: Object, visual: Object, selected: String, adviceOpen: Boolean, canHint: Boolean, hintPending: Boolean,
  busy: Boolean, status: String, ready: Boolean, terminal: Object,
});
const emit = defineEmits(['action', 'modal', 'exit', 'pause', 'skip', 'hint', 'sort', 'review']);
const menu = ref(false);
const settings = ref(null);
const preferences = usePreferences();
const base = import.meta.env.BASE_URL;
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
    <button class="table-menu icon-button" type="button" :aria-expanded="menu" aria-label="游戏菜单" @click="menu = !menu"><Menu :size="22" />菜单</button>
    <div class="header-actions">
      <button v-if="busy" class="icon-button" aria-label="跳过动画" @click="$emit('skip')"><SkipForward :size="19" /></button>
      <button v-if="current && !current.review" class="icon-button" :aria-label="current.paused ? '继续游戏' : '暂停游戏'"
        @click="$emit('pause')"><Play v-if="current.paused" :size="18" /><Pause v-else :size="18" /></button>
    </div>
    <section v-if="menu" class="table-panel game-menu" aria-label="对局菜单">
      <strong>临桌 · 余干麻将</strong>
      <button @click="settings.open($event.currentTarget)"><Settings2 :size="17" />设置</button>
      <button v-if="current && !current.review" :disabled="busy || current.paused" @click="$emit('sort')"><ListOrdered :size="17" />{{ current.sorted ? '按摸牌顺序' : '理牌' }}</button>
      <button v-if="current?.review" @click="$emit('review', $event.currentTarget)">查看结算</button>
      <button v-if="current" @click="$emit('exit', $event.currentTarget)"><LogOut :size="17" />退出牌桌</button>
    </section>
  </header>
  <div v-for="(seat, index) in seats" :key="index" class="player"
    :class="['player-' + index, { 'is-acting': visual?.turn === index }]">
    <div class="player-portrait">
      <img :src="base + 'avatars/' + avatar(seat, visual?.players?.[index]?.nickname) + '.svg'" alt=""><span class="wind">{{ seat.wind }}</span>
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
    <span v-if="visual.turn !== null"> · {{ seats[visual.turn].wind }}家行动</span></span>
  </div>
  <section v-if="current" class="table-controls live-controls" aria-label="对局操作">
    <slot name="prompt">
      <div class="status-line" role="status">{{ current.paused ? '对局已暂停' : status || current.status }}</div>
    </slot>
    <div class="action-row">
      <div v-if="current.actions.length" class="claim-actions" role="group" aria-label="合法动作">
        <button v-for="action in current.actions" :key="action.type" :data-live-action="action.type"
          class="claim-button" :class="{ 'claim-special': actionLabel(action, current.phase).length > 1 }"
          :disabled="!ready || busy || current.paused" @click="$emit('action', action)">{{ actionLabel(action, current.phase) }}</button>
      </div>
      <template v-if="current.snapshot.canDiscard">
        <button v-if="preferences.hints" class="hint-button" aria-label="智能提示" :disabled="!canHint || hintPending"
          :aria-pressed="adviceOpen" :aria-busy="hintPending" @click="$emit('hint', $event.currentTarget)"><Lightbulb :size="18" />提示</button>
        <button class="commit-button" :disabled="!ready || busy || current.paused || !selected" @click="$emit('action', { type: 'DISCARD' })">确认出牌</button>
      </template>
    </div>
  </section>
  <SettingsDialog ref="settings" @open-change="$emit('modal', 'settings', $event)" />
</template>

<style scoped>
.terminal-delta { position:absolute; right:4px; top:100%; z-index:2; color:#ffdb86; font-size:clamp(13px,2.15vw,28px);
  line-height:1.05; padding:2px 6px; background:#182e36ed; border-radius:5px; text-shadow:0 1px 2px #071b20;
  animation:score-enter .48s both; }
.terminal-delta.loss { color:#a8d9ff; }
@keyframes score-enter { from { opacity:0; transform:translateY(8px); } }
:global([data-reduced-motion]) .terminal-delta { animation:none; }
</style>
