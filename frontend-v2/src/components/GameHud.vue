<script setup>
import { LogOut, Pause, Play, Settings, SkipForward, Volume2 } from '@lucide/vue';
import { ref } from 'vue';
import { seats, demo } from '../adapters/demo.js';
import { names } from '../game3d/tiles.js';
import { useTableStore } from '../stores/table.js';
import { usePreferences } from '../stores/preferences.js';
import SettingsDialog from './SettingsDialog.vue';
import CloseButton from './ui/CloseButton.vue';
import TableMenuButton from './ui/TableMenuButton.vue';

const store = useTableStore();
const preferences = usePreferences();
defineProps({ ready: Boolean });
const emit = defineEmits(['action', 'hint', 'leave', 'modal']);
const panel = ref(null);
const settings = ref(null);
const leaving = ref(null);
const base = import.meta.env.BASE_URL;
const claims = [['chow', '吃'], ['pong', '碰'], ['kong', '杠'], ['hu', '胡'], ['pass', '过']];
const otherDemos = [
  ['opening', '完整开局'], ['continuous', '连续演示'], ['wash', '洗牌及码牌'], ['sort', '理牌'],
  ['draw-south', '南家摸牌'], ['draw-west', '西家摸牌'], ['draw-north', '北家摸牌'],
  ['concealed', '暗杠'], ['added', '补杠'], ['self-draw', '自摸'], ['fly-bao', '飞宝'],
  ['four-bao', '四宝'], ['drawn', '流局'],
];
function toggle(name) {
  panel.value = panel.value === name ? null : name;
}
function demoAction(key) {
  panel.value = null;
  emit('action', key);
}
</script>

<template>
  <header class="table-header" @keydown.esc="panel = null">
    <TableMenuButton :expanded="panel === 'menu'" aria-controls="game-menu" @click="toggle('menu')" />
    <div class="header-actions">
      <button v-if="store.busy || store.paused" class="icon-button demo-playback-control"
        :aria-label="store.paused ? '恢复动画' : '暂停动画'" :title="store.paused ? '恢复动画' : '暂停动画'"
        @click="$emit('action', store.paused ? 'resume' : 'pause')">
        <component :is="store.paused ? Play : Pause" :size="16" :stroke-width="1.85" aria-hidden="true" /><span>{{ store.paused ? '继续' : '暂停' }}</span>
      </button>
      <button v-if="store.busy" class="icon-button demo-playback-control" title="跳过动画" aria-label="跳过动画" @click="$emit('action', 'skip')">
        <SkipForward :size="16" :stroke-width="1.85" aria-hidden="true" /><span>跳过</span>
      </button>
      <button class="tools-toggle icon-button" aria-label="演示工具" :aria-expanded="panel === 'tools'"
        aria-controls="game-tools" @click="toggle('tools')"><span>演示工具</span></button>
    </div>
    <section v-if="panel === 'menu'" id="game-menu" class="table-panel game-menu" aria-label="游戏菜单">
      <strong>临桌 · 余干麻将</strong>
      <p>当前为三维演示，牌局数据与动作均供体验。</p>
      <button class="ui-icon-label" aria-label="演示设置" @click="settings.open($event.currentTarget)"><Settings :size="17" aria-hidden="true" />设置</button>
      <button class="ui-icon-label" aria-label="声音设置" @click="settings.open($event.currentTarget, 'audio')"><Volume2 :size="17" aria-hidden="true" />音频</button>
      <button class="ui-icon-label" @click="panel = null; leaving.showModal(); $emit('modal', 'exit', true)"><LogOut :size="17" aria-hidden="true" />退出牌桌</button>
    </section>
    <section v-if="panel === 'tools'" id="game-tools" class="table-panel game-tools" aria-label="演示工具">
      <button aria-label="掷骰" :disabled="!ready || store.busy" @click="demoAction('dice')">掷骰</button>
      <button data-demo-action="deal" :disabled="!ready || store.busy" @click="demoAction('deal')">发牌</button>
      <button data-demo-action="draw" :disabled="!ready || store.busy" @click="demoAction('draw')">本家摸牌</button>
      <div class="demo-action-grid">
        <button v-for="[key, label] in otherDemos" :key="key" :data-demo-action="key" :disabled="!ready || store.busy"
          @click="demoAction(key)">{{ label }}</button>
      </div>
      <button v-if="store.busy" data-demo-action="cancel" @click="demoAction('cancel')">取消动画</button>
      <button aria-label="重置" :disabled="!ready" @click="demoAction('reset')">重置演示</button>
      <RouterLink to="/tiles">麻将模型图册 </RouterLink>
    </section>
  </header>

  <div v-for="(seat, i) in seats" :key="seat.wind" class="player"
    :class="['player-' + i, { 'is-acting': store.turn === i }]">
    <div class="player-portrait"><img :src="base + 'avatars/' + seat.avatar + '.svg'" alt="">
      <span class="wind">{{ seat.wind }}</span>
    </div>
    <div class="player-copy">
      <div class="player-name"><strong>{{ seat.name }}</strong><span v-if="seat.dealer" class="dealer" aria-label="庄家">庄</span></div>
      <div class="player-score"><b>{{ seat.score }}</b><span>分</span></div>
      <span v-if="store.turn === i && preferences.seatStatus" class="turn-label">行动中</span>
    </div>
  </div>
  <div class="center-note"><strong>{{ demo.round }}</strong><span>余 {{ store.remaining }} 张<span v-if="store.bao"> · {{ names[store.bao] }}宝牌</span><span v-if="store.turn !== null"> · {{ seats[store.turn].wind }}家行动</span></span></div>

  <section class="table-controls" aria-label="牌桌演示操作">
    <div class="status-line" role="status">{{ store.status }}</div>
    <div class="action-row">
      <div class="claim-actions" role="group" aria-label="演示动作">
        <button v-for="[key, label] in claims" :key="key" class="claim-button" :data-claim="key"
          :disabled="!ready || store.busy" @click="$emit('action', key)">{{ label }}</button>
      </div>
      <button class="hint-button" aria-label="智能提示" :aria-pressed="store.suggested !== null" :disabled="!ready || store.busy || !store.canDiscard" @click="$emit('hint')">提示</button>
      <button class="commit-button" :disabled="!ready || store.selected === null || store.busy || !store.canDiscard" @click="$emit('action', 'discard')">确认出牌</button>
    </div>
  </section>

  <SettingsDialog ref="settings" @open-change="$emit('modal', 'settings', $event)" />
  <dialog ref="leaving" class="dark-dialog" @close="$emit('modal', 'exit', false)">
    <CloseButton class="dialog-close" @click="leaving.close()" />
    <h2>离开牌桌？</h2>
    <p>重新进入时将从初始演示牌局开始。</p>
    <div class="dialog-actions"><button class="tool-button" @click="leaving.close()">继续体验</button><button class="commit-button" @click="$emit('leave')">退出牌桌</button></div>
  </dialog>
</template>

<style scoped>
.demo-playback-control { padding-inline:0; gap:4px; }
</style>
