<script setup>
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { ArrowLeft, ArrowRight, BookOpen, Check, RotateCcw } from '@lucide/vue';
import engine from 'virtual:legacy-mahjong';
import { lessons, lessonProgressKey, readProgress, tileCatalogue } from '../adapters/lessons.js';
import { wallSlots } from '../game3d/wall-layout.js';
import CloseButton from '../components/ui/CloseButton.vue';
import GameDialog from '../components/ui/GameDialog.vue';
import GameButton from '../components/ui/GameButton.vue';
import TileStrip from '../components/TileStrip.vue';

const progress = readProgress(localStorage);
const selected = ref(progress.selected);
const completed = ref(progress.completed);
const answered = ref(null);
const resetDialog = ref(null);
const drawn = ref(0);
const hasDrawn = ref(false);
const picked = ref(false);
const discards = ref([]);
const chapter = computed(() => lessons[selected.value]);
const practice = computed(() => chapter.value.practice(engine));
const example = computed(() => practice.value.example ?? chapter.value.example);
const groups = [
  ['条',0,9], ['万',9,18], ['筒',18,27], ['风牌',27,31], ['三元牌',31,34],
].map(([name, start, end]) => [name, tileCatalogue(engine).slice(start, end)]);
const wall = computed(() => wallSlots(17 - drawn.value, drawn.value));
const draws = ['Pin4', 'Sou2', 'Ton', 'Man5', 'Sou7', 'Haku'];
const drawnFace = computed(() => draws[(drawn.value - 1) % draws.length]);
const TeachingTable = defineAsyncComponent(() => import('../components/TeachingTable.vue'));

watch([selected, completed], () => {
  try { localStorage.setItem(lessonProgressKey, JSON.stringify({ selected: selected.value, completed: completed.value })); }
  catch { /* Progress remains available for this visit. */ }
});
function select(index) {
  selected.value = index;
  answered.value = null;
  resetDemo();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function answer(index) {
  answered.value = index;
  if (index === practice.value.correct && !completed.value.includes(selected.value)) completed.value = [...completed.value, selected.value];
}
function resetDemo() {
  drawn.value = 0;
  hasDrawn.value = false;
  picked.value = false;
  discards.value = [];
}
function take() {
  if (!hasDrawn.value && wall.value.length) {
    drawn.value++;
    hasDrawn.value = true;
  }
}
function discard() {
  if (picked.value) {
    discards.value = [...discards.value, { face: drawnFace.value }];
    hasDrawn.value = false;
    picked.value = false;
  }
}
</script>

<template>
  <main class="rules-page">
    <CloseButton class="rules-close" to="/home" />
    <aside class="rules-nav">
      <div class="rules-brand"><BookOpen :size="22" />临桌 · 余干麻将</div>
      <p class="rules-progress">已完成 {{ completed.length }} / {{ lessons.length }} 课</p>
      <progress :value="completed.length" :max="lessons.length" aria-label="学习进度"></progress>
      <nav aria-label="章节">
        <button v-for="(item, index) in lessons" :key="item.title" type="button"
          :aria-current="index === selected ? 'step' : undefined" @click="select(index)">
          <span>{{ index + 1 }}</span>{{ item.title }}<Check v-if="completed.includes(index)" :size="16" aria-label="已完成" />
        </button>
      </nav>
      <button type="button" class="rules-reset" @click="resetDialog.open($event.currentTarget)"><RotateCcw :size="16" />重置进度</button>
    </aside>
    <article class="rules-content" data-enter-content>
      <header class="chapter-header">
        <p>玩法教学 · 第 {{ selected + 1 }} 课</p>
        <h1 data-page-title tabindex="-1">{{ chapter.title }}</h1>
        <p>{{ chapter.note }}</p>
      </header>
      <label class="rules-select">选择章节
        <select :value="selected" @change="select(Number($event.target.value))">
          <option v-for="(item, index) in lessons" :key="item.title" :value="index">{{ index + 1 }} · {{ item.title }}</option>
        </select>
      </label>
      <div v-if="selected === 0" class="catalogue">
        <section v-for="[name, tiles] in groups" :key="name"><h2>{{ name }}</h2><TileStrip :cards="tiles" /></section>
      </div>
      <TeachingTable v-else-if="selected === 1" />
      <section v-else-if="selected === 3" class="wall-demo">
        <div class="demo-head"><strong>匿名练习牌墙</strong><span aria-live="polite">余 {{ wall.length }} 张</span></div>
        <div class="demo-stacks" aria-hidden="true">
          <TransitionGroup name="take">
            <span v-for="slot in wall" :key="slot.order" :class="'layer-' + slot.layer" :style="{ gridColumn: slot.column + 1 }"></span>
          </TransitionGroup>
        </div>
        <div class="demo-controls">
          <button type="button" :disabled="hasDrawn || !wall.length" @click="take">摸一张</button>
          <button type="button" :disabled="!picked" @click="discard">确认出牌</button>
          <button type="button" @click="resetDemo">重置示意</button>
          <button v-if="hasDrawn" type="button" class="drawn-demo" :aria-pressed="picked" aria-label="选中新摸牌" @click="picked = !picked">
            <TileStrip :cards="[{ face: drawnFace }]" />
          </button>
        </div>
        <div v-if="discards.length" class="demo-river"><span>弃牌区</span><TileStrip :cards="discards" /></div>
      </section>
      <TileStrip v-else-if="example.length" class="chapter-example" :cards="example" />
      <section class="rules-practice" aria-label="章节练习">
        <h2>动手试试</h2><p>{{ practice.prompt }}</p>
        <div class="practice-options">
          <button v-for="(option, index) in practice.options" :key="index" type="button"
            :class="{ correct: answered !== null && index === practice.correct, incorrect: answered === index && index !== practice.correct }"
            :disabled="answered !== null" @click="answer(index)">
            <TileStrip v-if="Array.isArray(option)" :cards="option" />
            <TileStrip v-else-if="typeof option === 'object'" :cards="[option]" />
            <template v-else>{{ option }}</template>
          </button>
        </div>
        <div v-if="answered !== null" class="practice-feedback" role="status">
          <strong>{{ answered === practice.correct ? '回答正确' : '再看一下规则' }}</strong><span>{{ practice.reason }}</span>
          <button type="button" @click="answered = null">重新尝试</button>
        </div>
      </section>
      <footer class="rules-foot">
        <button type="button" :disabled="selected === 0" @click="select(selected - 1)"><ArrowLeft :size="17" />上一课</button>
        <button type="button" :disabled="selected === lessons.length - 1" @click="select(selected + 1)">下一课<ArrowRight :size="17" /></button>
      </footer>
    </article>
    <GameDialog ref="resetDialog" title="重置学习进度？">
      <div class="dialog-actions">
        <GameButton @click="resetDialog.close()">取消</GameButton>
        <GameButton variant="primary" @click="completed = []; select(0); resetDialog.close()">确认重置</GameButton>
      </div>
    </GameDialog>
  </main>
</template>

<style scoped>
.rules-page { min-height:100dvh; display:grid; grid-template-columns:clamp(280px,22vw,334px) minmax(0,1fr); background:#f3f3e8; color:#21403a; color-scheme:light; font-size:clamp(17px,1.33vw,20px); }
.rules-close { position:fixed; z-index:3; top:max(12px,env(safe-area-inset-top)); right:max(12px,env(safe-area-inset-right)); }
.rules-nav { border-right:1px solid #cbd9c9; background:#e9eee2; padding:clamp(16px,2.05vw,32px);
  align-self:start; position:sticky; top:0; height:100dvh; overflow:auto; scrollbar-width:thin; }
.rules-brand { font-weight:800; display:flex; align-items:center; gap:8px; }
.rules-progress { margin:14px 0 2px; font-size:.9em; }
.rules-nav progress { width:100%; accent-color:#a56b25; height:9px; margin-bottom:12px; }
.rules-nav nav { display:grid; gap:1px; }
.rules-nav nav button { display:flex; align-items:center; gap:9px; min-height:46px; padding:5px 9px; text-align:left; border:0; border-radius:6px; color:inherit; background:transparent; cursor:pointer; font-size:clamp(18px,1.36vw,20px); }
.rules-nav nav button span { color:#617e72; min-width:17px; font-size:13px; }
.rules-nav nav button svg { margin-left:auto; }
.rules-nav nav button:hover,.rules-nav nav button[aria-current] { background:#deeadc; font-weight:700; }
.rules-reset { display:flex; align-items:center; gap:6px; border:0; color:#315e50; background:transparent; min-height:44px; cursor:pointer; }
.rules-content { min-width:0; padding:clamp(23px,4.1vw,68px) clamp(16px,4.5vw,82px) 25px; --strip-tile:clamp(28px, 4.4vw,65px); }
.chapter-header { margin-bottom:17px; }
.chapter-header p { margin:0; max-width:61ch; line-height:1.55; }
.chapter-header p:first-child { color:#51776a; font-weight:700; font-size:15px; }
.chapter-header h1 { font-size:clamp(39px,4.1vw,52px); margin:3px 0 8px; line-height:1.11; letter-spacing:-.02em; }
.rules-select { display:none; }
.catalogue { display:grid; gap:15px; }
.catalogue section { display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; border-bottom:1px solid #cbd9c9; padding-bottom:12px; }
.catalogue h2 { font-size:1em; min-width:58px; margin:0; }
.chapter-example { padding:10px 0; }
.rules-practice { margin-top:18px; padding:15px 0 5px; border-top:1px solid #b7cbbc; }
.rules-practice h2 { margin:0; font-size:clamp(24px,2.1vw,30px); }
.rules-practice p { margin:5px 0 12px; }
.practice-options,.rules-foot,.demo-controls { display:flex; flex-wrap:wrap; gap:9px; }
.practice-options button,.rules-foot button,.demo-controls button,.practice-feedback button { display:inline-flex; gap:7px; align-items:center; justify-content:center; min-height:43px; padding:6px 11px; border:1px solid #adc2b2; border-radius:7px; color:#163b31; background:#fdfdf4; cursor:pointer; }
.practice-options button:hover:enabled,.rules-foot button:hover:enabled,.demo-controls button:hover:enabled,.practice-feedback button:hover { background:#dcebdd; }
.practice-options .correct { background:#d5efdc; border-color:#599368; opacity:1; }
.practice-options .incorrect { background:#f4e4cf; border-color:#b58a54; opacity:1; }
.practice-feedback { display:grid; justify-items:start; gap:5px; margin:12px 0; padding:13px 16px; background:#e1ebdb; border-radius:7px; }
.rules-foot { justify-content:space-between; margin:15px 0; }
.wall-demo { background:#246d62; color:#fff7e1; border-radius:10px; padding:12px; }
.demo-head,.demo-river { display:flex; align-items:center; gap:8px; justify-content:space-between; }
.demo-river { justify-content:start; margin-top:10px; }
.demo-stacks { display:grid; grid-template-columns:repeat(9,minmax(0,37px)); grid-template-rows:repeat(2,18px); gap:0 4px; padding:14px 0; }
.demo-stacks span { background:#dedcc1; border:1px solid #183d31; border-top:5px solid #368860; border-radius:4px; }
.demo-stacks .layer-0 { grid-row:2; }
.demo-stacks .layer-1 { grid-row:1; }
.take-leave-active { transition:opacity .15s,transform .15s; }
.take-leave-to { opacity:0; transform:translateY(-6px); }
.drawn-demo { margin-left:12px; }
.demo-controls .drawn-demo { background:transparent; padding:2px; border-color:transparent; }
.demo-controls .drawn-demo[aria-pressed="true"] { transform:translateY(-4px); border-color:#f4cd80; }
@media (max-width:840px),(orientation:landscape) and (max-height:510px) {
  .rules-page { display:flex; flex-direction:column; gap:7px; padding:15px; }
  .rules-nav { position:static; height:auto; width:100%; padding:0 50px 0 0; border:0; background:none; }
  .rules-content { padding:0; }
  .chapter-header h1 { font-size:clamp(31px,8vw,40px); }
  .rules-nav nav { display:none; }
  .rules-progress { margin-top:5px; }
  .rules-reset { min-height:34px; }
  .rules-select { display:flex; align-items:center; gap:8px; margin-bottom:12px; font-size:15px; }
  .rules-select select { min-width:0; max-width:73%; background:#fffdf2; color:inherit; border:1px solid #adc2b2; border-radius:5px; min-height:37px; }
}
</style>
