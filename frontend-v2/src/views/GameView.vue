<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { engine, storage } from '../adapters/browser-game.js';
import { createLiveSession } from '../adapters/live-session.js';
import { createAdviceClient } from '../adapters/advice-client.js';
import { advicePolicy } from '../adapters/discard-advice.js';
import { createTable } from '../game3d/table.js';
import { faceUrl, names } from '../game3d/tiles.js';
import { usePreferences } from '../stores/preferences.js';
import LiveHud from '../components/LiveHud.vue';
import ActionFeedback from '../components/ActionFeedback.vue';
import GameDialog from '../components/ui/GameDialog.vue';
import GameButton from '../components/ui/GameButton.vue';
import GameResult from '../components/GameResult.vue';
import { seal } from '../replay/archive.js';
import { history } from '../replay/history-store.js';
import { exportRound } from '../replay/export.js';
import DiscardAdvice from '../components/DiscardAdvice.vue';
import TerminalReveal from '../components/TerminalReveal.vue';

const router = useRouter();
const preferences = usePreferences();
const audio = inject('gameAudio');
const host = ref(null);
const exitDialog = ref(null);
const choiceDialog = ref(null);
const result = ref(null);
const selected = ref(null);
const advice = shallowRef(null);
const hintPending = ref(false);
const choice = shallowRef(null);
const discardPrompt = ref(false);
const current = shallowRef(null);
const visual = shallowRef(null);
const notice = ref('');
const failure = ref('');
const busy = ref(false);
const suspended = ref(false);
const skipOpening = ref(false);
const cue = shallowRef(null);
const terminal = shallowRef(null);
const opening = new Set(['DEALER_ROLL', 'OPEN_ROLL', 'DEAL', 'INITIAL']);
const feedbackTypes = new Set(['CHOW','PONG','EXPOSED_KONG','CONCEALED_KONG','ADDED_KONG','HU','DRAW_BAO','FOUR_BAO','FLY_BAO','DRAWN']);
let table;
let session;
let closed = false;
let shownResult = null;
let terminalTimer;
let restoredResult;
let cachedAdvice;
let hintTrigger;
const adviceKey = computed(() => {
  const data = current.value;
  if (!preferences.hints || busy.value || suspended.value || data?.paused || data?.phase !== 'DISCARD' || !data.snapshot.canDiscard) return null;
  if (visual.value?.roundId !== data.snapshot.roundId || visual.value.engineRevision !== data.revision) return null;
  return JSON.stringify([data.snapshot.roundId, data.revision, advicePolicy]);
});
const adviceClient = createAdviceClient(showAdvice, key => {
  if (key !== adviceKey.value) return;
  hintPending.value = false;
  notice.value = '暂时无法分析，请再次点击提示。';
});
watch(adviceKey, () => {
  cachedAdvice = undefined;
  dismissAdvice();
}, { flush: 'sync' });

onMounted(() => {
  const saved = storage.read(preferences.setup);
  if (!saved.state) {
    failure.value = saved.error || '当前没有可继续的牌局。';
    return;
  }
  restoredResult = saved.state.settlement ? saved.state.roundId : null;
  try {
    table = createTable(host.value, {
      error(value) { notice.value = value; session?.hold('gpu', Boolean(value)); if (value) audio.cancelClips(); },
      playing(state) {
        busy.value = state.busy;
        suspended.value = state.suspended;
        session?.hold('animation', state.busy);
      },
      canPick: () => !suspended.value && !current.value?.paused && current.value?.snapshot.canDiscard,
      pick(card) {
        if (card?.id && card.id !== selected.value) audio.select();
        selected.value = card?.id ?? null;
        notice.value = card ? '已选中 · ' + names[card.face] : '';
      },
      snapshot(snapshot) { visual.value = snapshot; },
      clearFeedback() { cue.value = null; },
      event(event, label) {
        audio.event(event);
        if (event.type === 'DICE') notice.value = event.phase + ' · ' + event.dice.join('、');
        if (feedbackTypes.has(event.type)) cue.value = { ...event, label };
      },
      result(value) { notice.value = value; },
    }, { live: true });
    table.setMotion(preferences.motion);
    session = createLiveSession(engine, saved.state, {
      options: saved.options, paused: saved.paused,
      tracking: saved.tracking,
      complete: (state, options, tracking) => history.add(seal(engine, state, options, tracking)),
      save: storage.write, abandon: storage.abandon, error: value => { notice.value = value; },
      update(value) {
        const old = current.value;
        const ownMove = data => data?.snapshot.turn === 0 &&
          (data.snapshot.canDiscard || data.actions.length > 0) && !data.review;
        if (old && ownMove(value) && (!ownMove(old) || old.phase !== value.phase)) {
          audio.turn(value.snapshot.roundId, value.revision);
        }
        if (current.value && (current.value.revision !== value.revision || current.value.snapshot.roundId !== value.snapshot.roundId)) {
          notice.value = '';
          table.clearSelection();
          selected.value = null;
        }
        current.value = value;
      },
      present(type, payload, fresh) {
        if (type === 'begin') { audio.begin(payload.roundId, fresh); table.begin(payload); }
        else if (type === 'batch') {
          if (!table.accept(payload)) table.synchronize(payload.snapshot);
        } else if (type === 'silent') table.checkpoint(payload);
        else table.synchronize(payload);
      },
    });
    session.hold('animation', busy.value);
    document.addEventListener('visibilitychange', visibility);
    visibility();
    if (import.meta.env.DEV) {
      host.value.inspect = table.inspect;
      host.value.measure = table.measure;
    }
  } catch (error) {
    console.warn(error);
    failure.value = '无法打开当前牌桌。你的存档仍可从首页查看。';
  }
});
watch([() => preferences.motion, skipOpening], ([motion, skipping]) => table?.setMotion(motion && !skipping));
watch(() => current.value?.phase, phase => {
  if (!opening.has(phase)) skipOpening.value = false;
});
watch([current, busy], ([data, animating]) => {
  if (!data || animating || !data.review || closed || shownResult === data.snapshot.roundId) return;
  shownResult = data.snapshot.roundId;
  terminal.value = data.review;
  if (restoredResult !== shownResult) audio.settle(data.review);
  if (data.paused) pause();
  terminalTimer = setTimeout(() => openResult(), restoredResult === shownResult ? 0 : 2350);
});
onBeforeUnmount(() => {
  clearTimeout(terminalTimer);
  audio.cancelClips();
  document.removeEventListener('visibilitychange', visibility);
  adviceClient.dispose();
  if (!closed) session?.save();
  session?.dispose();
  table?.dispose();
});
function visibility() { modal('background', document.hidden); }
function modal(name, open) {
  session?.hold(name, open);
  if (open) {
    table?.pause(name);
    if (name !== 'result') audio.cancelClips();
  }
  else table?.resume(name);
}
function pause() {
  const value = !current.value.paused;
  session.pause(value);
  if (value) { table.pause('user'); audio.cancelClips(); }
  else table.resume('user');
}
function submit(action) {
  const outcome = session.submit(action);
  if (!outcome.ok) {
    dismissAdvice();
    notice.value = outcome.error;
  }
  else if (action.type !== 'DISCARD') notice.value = '';
}
function act(action) {
  if (busy.value || suspended.value || !current.value || current.value.paused || current.value.review) return;
  if (action.type === 'DISCARD') {
    submit({ type: 'DISCARD', id: selected.value, revision: current.value.revision });
    return;
  }
  if (action.choices.length === 1) {
    submit({ type: action.type, key: action.choices[0].key, revision: current.value.revision });
    return;
  }
  choice.value = { ...action, revision: current.value.revision };
  choiceDialog.value.open();
}
function submitChoice(key) {
  const { type, revision } = choice.value;
  choiceDialog.value.close();
  session.hold('choice', false);
  submit({ type, key, revision });
}
function measure(name, start) {
  performance.clearMeasures(name);
  performance.measure(name, { start, end: performance.now() });
}
function locateAdvice(id = null) {
  const start = performance.now();
  const recommended = advice.value?.candidates[0]?.id;
  table?.highlight(recommended ?? null, id === recommended ? null : id);
  measure('advice:3d-update', start);
}
function showAdvice(key, result) {
  if (key !== adviceKey.value || result.roundId !== current.value.snapshot.roundId ||
      result.revision !== current.value.revision || result.policy !== advicePolicy) return;
  hintPending.value = false;
  if (!result.candidates.length) {
    notice.value = '当前没有可分析的弃牌。';
    return;
  }
  cachedAdvice = { key, result };
  const start = performance.now();
  advice.value = result;
  locateAdvice();
  nextTick(() => {
    if (advice.value === result) measure('advice:quick-dom', start);
  });
}
function dismissAdvice(restoreFocus = false) {
  adviceClient.cancel();
  hintPending.value = false;
  if (!advice.value) return;
  advice.value = null;
  locateAdvice();
  if (restoreFocus) hintTrigger?.focus({ preventScroll: true });
}
function adviceModal(open) {
  if (open) {
    const start = performance.now();
    nextTick(() => measure('advice:panel-dom', start));
  }
}
function hint(trigger) {
  const key = adviceKey.value;
  if (!key || hintPending.value) return;
  if (advice.value) return dismissAdvice(true);
  hintTrigger = trigger;
  if (cachedAdvice?.key === key) return showAdvice(key, cachedAdvice.result);
  const input = session.advice(current.value.revision);
  if (!input) return;
  hintPending.value = true;
  adviceClient.request(key, input);
}
function skip() {
  audio.cancelClips();
  if (opening.has(current.value?.phase)) skipOpening.value = true;
  table?.skip();
}
function openExit(trigger) {
  discardPrompt.value = false;
  exitDialog.value.open(trigger);
}
function leave(abandon = false) {
  if (abandon) {
    try { session.abandon(); }
    catch { notice.value = '无法移除当前存档。'; return; }
  } else if (!session.save()) return;
  closed = true;
  session.dispose();
  router.push('/home');
}
function nextRound() {
  if (!current.value?.review) return;
  result.value.close();
  session.hold('result', false);
  notice.value = '';
  const outcome = session.nextRound();
  if (outcome.ok) terminal.value = null;
  else notice.value = outcome.error;
}
function openResult(trigger) {
  clearTimeout(terminalTimer);
  if (closed || !current.value?.review) return;
  nextTick(() => { if (!closed) result.value?.open(trigger); });
}
async function reviewRound(jump) {
  try {
    const saved = storage.read(preferences.setup);
    if (!saved.state?.settlement || saved.state.roundId !== current.value?.snapshot.roundId) return;
    const record = seal(engine, saved.state, saved.options, saved.tracking);
    await history.add(record);
    if (jump) router.push({ path:'/review', query:{ id:record.id, from:'game' } });
    else exportRound(record, 'json');
  } catch {
    notice.value = '无法访问本局棋谱。';
  }
}
</script>

<template>
  <main class="game live-game" aria-label="余干麻将正式对局">
    <div ref="host" class="scene" data-table-canvas></div>
    <ActionFeedback v-if="!terminal" :cue="cue" :paused="suspended" />
    <TerminalReveal v-if="terminal" :review="terminal" @details="openResult" />
    <LiveHud :current="current" :visual="visual" :selected="selected" :advice-open="!!advice" :busy="busy"
      :can-hint="!!adviceKey" :hint-pending="hintPending" :status="hintPending ? '正在分析出牌…' : notice"
      :ready="!failure && !suspended" @action="act" @modal="modal" @exit="openExit" @pause="pause"
      :terminal="terminal" @skip="skip" @hint="hint" @sort="session?.sort(!current.sorted)" @review="openResult">
      <template v-if="advice" #prompt>
        <DiscardAdvice :result="advice" @dismiss="dismissAdvice(true)" @locate="locateAdvice" @open-change="adviceModal" />
      </template>
    </LiveHud>
    <section v-if="failure" class="scene-error" role="alert"><p>{{ failure }}</p><RouterLink to="/home">返回首页</RouterLink></section>
    <GameDialog ref="exitDialog" :title="discardPrompt ? '确认放弃本局？' : '退出牌桌？'" @open-change="modal('exit', $event)">
      <p class="ui-note">{{ discardPrompt ? '本局进行中的存档将被移除，已完成的结算和个人设置会保留。' : '你可以保存当前牌局，稍后从首页继续。' }}</p>
      <div class="dialog-actions">
        <GameButton @click="discardPrompt ? discardPrompt = false : exitDialog.close()">{{ discardPrompt ? '返回' : '取消退出' }}</GameButton>
        <GameButton v-if="!discardPrompt" @click="discardPrompt = true">放弃本局</GameButton>
        <GameButton v-if="discardPrompt" variant="primary" @click="leave(true)">确认放弃</GameButton>
        <GameButton v-else variant="primary" @click="leave()">保存并返回首页</GameButton>
      </div>
    </GameDialog>
    <GameDialog ref="choiceDialog" title="请选择使用的牌组" @open-change="modal('choice', $event)">
      <div v-if="choice" class="live-choice-list">
        <button v-for="item in choice.choices" :key="item.key" type="button" class="ui-button" @click="submitChoice(item.key)">
          <span>{{ item.label }}</span>
          <span class="live-card-row"><img v-for="(card, i) in item.cards" :key="i" :src="faceUrl(card.face)" :alt="names[card.face]"></span>
        </button>
      </div>
      <div class="dialog-actions"><GameButton @click="choiceDialog.close()">取消</GameButton></div>
    </GameDialog>
    <GameResult ref="result" :review="current?.review" replay-tools @open-change="modal('result', $event)"
      @leave="leave()" @next="nextRound" @replay="reviewRound(true)" @export="reviewRound(false)" />
  </main>
</template>
