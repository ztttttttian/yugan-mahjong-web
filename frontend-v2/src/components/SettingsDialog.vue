<script setup>
import { ref } from 'vue';
import { AudioLines, Monitor } from '@lucide/vue';
import GameDialog from './ui/GameDialog.vue';
import GameSwitch from './ui/GameSwitch.vue';
import VolumeSlider from './ui/VolumeSlider.vue';
import { usePreferences } from '../stores/preferences.js';

const dialog = ref(null);
defineEmits(['open-change']);
const section = ref('display');
const preferences = usePreferences();
function open(trigger, initial = 'display') {
  section.value = initial;
  dialog.value.open(trigger);
}
defineExpose({ open });
</script>

<template>
  <GameDialog ref="dialog" title="设置" @open-change="$emit('open-change', $event)">
    <div class="settings-sections" role="group" aria-label="设置分类">
      <button :aria-pressed="section === 'display'" @click="section = 'display'"><Monitor :size="17" />游戏显示</button>
      <button :aria-pressed="section === 'audio'" @click="section = 'audio'"><AudioLines :size="18" />声音</button>
    </div>
    <div v-if="section === 'display'" class="settings-body">
      <GameSwitch v-model="preferences.animations" class="motion-option" label="播放三维动效" detail="应用于首页、界面与演示牌桌" />
      <GameSwitch v-model="preferences.seatStatus" label="显示座位行动文字" detail="在演示牌桌头像旁显示行动状态" />
      <GameSwitch v-model="preferences.hints" label="智能出牌提示" detail="出牌时点击提示查看建议" />
      <p v-if="preferences.systemReduced" class="ui-note" role="status">系统已启用减少动效。</p>
    </div>
    <div v-else class="settings-body">
      <p class="ui-note">声音偏好会保存，当前版本暂未接入实际播放。</p>
      <GameSwitch v-model="preferences.music" label="背景音乐" />
      <VolumeSlider v-model="preferences.musicVolume" label="音乐音量" />
      <GameSwitch v-model="preferences.sound" label="动作音效" />
      <VolumeSlider v-model="preferences.volume" label="音效音量" />
      <GameSwitch v-model="preferences.voice" label="中文语音" />
    </div>
  </GameDialog>
</template>
