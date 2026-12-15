<script setup>
import { inject, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createTable } from '../game3d/table.js';
import { useTableStore } from '../stores/table.js';
import { demoSpeed } from '../adapters/demo-flow.js';
import { names } from '../game3d/tiles.js';
import GameHud from '../components/GameHud.vue';
import ActionFeedback from '../components/ActionFeedback.vue';
import { usePreferences } from '../stores/preferences.js';

const store = useTableStore();
const preferences = usePreferences();
const audio = inject('gameAudio');
const router = useRouter();
const route = useRoute();
const host = ref(null);
const error = ref('');
const ready = ref(false);
const cue = ref(null);
let table;
let openingFrame = 0;
const feedbackTypes = new Set(['CHOW', 'PONG', 'EXPOSED_KONG', 'CONCEALED_KONG', 'ADDED_KONG',
  'HU', 'DRAW_BAO', 'FOUR_BAO', 'FLY_BAO', 'DRAWN', 'SETTLE']);

onMounted(() => {
  store.$reset();
  try {
    table = createTable(host.value, {
      error: value => {
        error.value = value;
        ready.value = !value;
        if (value) audio.cancelClips();
      },
      snapshot: state => {
        store.canDiscard = state.canDiscard;
        store.turn = state.turn;
        store.remaining = state.remaining;
        store.bao = state.bao;
      },
      pick: card => {
        store.selected = card?.id ?? null;
        store.status = card ? '已选中 · ' + names[card.face] : '';
      },
      recommend: card => { store.suggested = card?.id ?? null; },
      playing: state => { store.busy = state.busy; store.paused = state.paused; store.suspended = state.suspended; },
      result: value => { store.status = value; },
      clearFeedback: () => { cue.value = null; audio.resetDemo(); },
      event(event, label) {
        audio.demoEvent(event);
        if (event.type === 'DICE') store.status = '演示骰点：' + event.dice.join('、') + (event.phase ? ' · ' + event.phase : '');
        else if (label) store.status = (event.seat === null ? '' : ['东', '南', '西', '北'][event.seat] + '家 · ') + label + ' · 演示';
        if (feedbackTypes.has(event.type)) cue.value = { ...event, label };
      },
    });
    table.setMotion(preferences.motion);
    table.setSpeed(demoSpeed(preferences.speed));
    ready.value = true;
    if (import.meta.env.DEV) {
      host.value.inspect = table.inspect;
      host.value.measure = table.measure;
      host.value.playDemo = table.play;
      host.value.acceptBatch = table.accept;
      host.value.freeze = value => table[value ? 'pause' : 'resume']('inspection');
    }
    if (route.query.from === 'setup') {
      store.status = '开局预设已保存 · 三维演示';
      openingFrame = requestAnimationFrame(() => {
        openingFrame = requestAnimationFrame(() => action('opening'));
      });
    }
  } catch (failure) {
    console.warn(failure);
    error.value = '当前浏览器无法启动 WebGL 三维渲染。';
  }
});
watch(() => preferences.motion, value => table?.setMotion(value));
watch(() => preferences.speed, value => table?.setSpeed(demoSpeed(value)));
onBeforeUnmount(() => { cancelAnimationFrame(openingFrame); table?.dispose(); audio.resetDemo(); });
function modal(source, opened) {
  if (opened) { table?.pause(source); audio.cancelClips(); }
  else table?.resume(source);
}
function action(key) {
  if (!table) return;
  if (key === 'pause') { audio.cancelClips(); return table.pause('manual'); }
  if (key === 'resume') return table.resume('manual');
  if (key === 'skip' || key === 'cancel') {
    table[key]();
    store.status = key === 'skip' ? '已跳过动画 · 演示' : '已取消动画，已恢复上一状态';
    return;
  }
  if (key === 'reset') return table.reset();
  if (key === 'pass') {
    store.status = '已跳过当前操作 · 演示';
    return;
  }
  if (!table.play(key, { sorted: preferences.sorted })) store.status = '当前演示无法执行该动作';
}
function hint() {
  const card = table.recommend();
  store.suggested = card?.id ?? null;
  store.status = card ? '推荐示意 · ' + names[card.face] : '';
}
</script>

<template>
  <main class="game" aria-label="余干麻将三维牌桌">
    <div ref="host" class="scene" data-table-canvas></div>
    <ActionFeedback :cue="cue" :paused="store.suspended" />
    <GameHud :ready="ready" @action="action" @hint="hint" @modal="modal" @leave="router.push('/home')" />
    <section v-if="error" class="scene-error" role="alert"><p>{{ error }}</p><RouterLink to="/home">返回首页</RouterLink></section>
  </main>
</template>
