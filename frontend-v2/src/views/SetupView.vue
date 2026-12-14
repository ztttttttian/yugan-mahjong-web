<script setup>
<<<<<<< Updated upstream
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { difficulties, speeds } from '../adapters/configuration.js';
import {algorithms} from '../ai/catalog.js';
=======
import { ArrowUpRight, Leaf, Target, ListChecks, GitBranch, Brain, Layers } from '@lucide/vue';
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { difficulties, speeds } from '../adapters/configuration.js';
import { algorithms } from '../ai/catalog.js';
>>>>>>> Stashed changes
import { usePreferences } from '../stores/preferences.js';
import CloseButton from '../components/ui/CloseButton.vue';
import GameButton from '../components/ui/GameButton.vue';
import GameSwitch from '../components/ui/GameSwitch.vue';
import OptionGroup from '../components/ui/OptionGroup.vue';
import GameDialog from '../components/ui/GameDialog.vue';
import { engine, storage } from '../adapters/browser-game.js';

const preferences = usePreferences();
const router = useRouter();
const draft = reactive({ ...preferences.setup });
<<<<<<< Updated upstream
const algorithmOptions = algorithms;
const styles = difficulties;
=======
const algorithmOptions = algorithms.map((option, index) => ({ ...option, icon: [ListChecks, GitBranch, Brain, Layers][index] }));
const styles = difficulties.map((option, index) => ({ ...option, icon: index === 0 ? Leaf : Target }));
>>>>>>> Stashed changes
const confirm = ref(null);
const error = ref('');
const starting = ref(false);
function create() {
  if (starting.value) return;
  starting.value = true;
  try {
    const state = engine.game.createGame({ names: ['我', '圆圆', '阿万', '小竹'] });
    storage.write(state, draft);
  } catch {
    error.value = '无法创建或保存新牌局，请检查浏览器存储。';
    starting.value = false;
    return;
  }
  preferences.confirmSetup({ ...draft });
  router.push('/game');
}
function start() {
  const saved = storage.read(draft);
  if ((saved.state && !saved.state.settlement) || saved.error) confirm.value.open();
  else create();
}
</script>

<template>
  <main class="setup-screen">
    <CloseButton class="setup-close" to="/home" />
    <section class="setup-shell" data-enter-content>
      <aside class="setup-heading">
        <span class="site-label">临桌 · 余干麻将</span>
        <h1 tabindex="-1" data-page-title>开局设置</h1>
        <div class="setup-notice"><strong>本地人机对局</strong><p>真人一席，三家电脑。开局设置和每次已确认的动作会保存到此浏览器。</p></div>
      </aside>
      <form class="setup-form" @submit.prevent="start">
        <OptionGroup v-model="draft.algorithm" name="algorithm" label="选择电脑算法" :options="algorithmOptions" class="setup-algorithms" />
        <OptionGroup v-model="draft.difficulty" name="difficulty" label="电脑打法" :options="styles" />
        <OptionGroup v-model="draft.speed" name="speed" label="出牌节奏" :options="speeds" compact />
        <div class="setup-toggles">
          <GameSwitch v-model="draft.sorted" label="自动理牌" />
          <GameSwitch v-model="draft.animations" label="牌桌动效" />
        </div>
        <footer class="setup-submit">
          <GameButton variant="primary" type="submit" :disabled="starting">开始对局 </GameButton>
        </footer>
        <p v-if="error" class="ui-note" role="alert">{{ error }}</p>
      </form>
    </section>
    <GameDialog ref="confirm" title="新建牌局？">
      <p class="ui-note">新牌局将替换当前新版进行中的存档。已完成的结算会保留。</p>
      <div class="dialog-actions"><GameButton @click="confirm.close()">取消</GameButton>
        <GameButton variant="primary" :disabled="starting" @click="create">确认新建</GameButton></div>
      <p v-if="error" class="ui-note" role="alert">{{ error }}</p>
    </GameDialog>
  </main>
</template>
