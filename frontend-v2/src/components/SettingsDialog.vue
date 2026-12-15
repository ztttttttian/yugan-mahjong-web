<script setup>
import { ref } from 'vue';
import { AudioLines, Box, Lightbulb, MessageSquare, Mic, Monitor, Music, RotateCcw, Settings, Volume2 } from '@lucide/vue';
import GameDialog from './ui/GameDialog.vue';
import GameSwitch from './ui/GameSwitch.vue';
import VolumeSlider from './ui/VolumeSlider.vue';
import GameButton from './ui/GameButton.vue';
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
  <GameDialog ref="dialog" title="设置" class="settings-dialog" @open-change="$emit('open-change', $event)">
    <template #title-icon><Settings :size="27" aria-hidden="true" /></template>
    <div class="settings-sections" role="group" aria-label="设置分类">
      <button :aria-pressed="section === 'display'" @click="section = 'display'"><Monitor :size="20" aria-hidden="true" />游戏显示</button>
      <button :aria-pressed="section === 'audio'" @click="section = 'audio'"><Volume2 :size="20" aria-hidden="true" />声音</button>
    </div>
    <div v-if="section === 'display'" class="settings-body">
      <GameSwitch v-model="preferences.animations" class="motion-option" label="播放三维动效" detail="应用于首页、正式牌桌和复盘">
        <template #icon><Box :size="21" aria-hidden="true" /></template>
      </GameSwitch>
      <GameSwitch v-model="preferences.seatStatus" label="显示座位行动文字" detail="在演示牌桌头像旁显示行动状态">
        <template #icon><MessageSquare :size="21" aria-hidden="true" /></template>
      </GameSwitch>
      <GameSwitch v-model="preferences.hints" label="智能出牌提示" detail="出牌时点击提示查看建议">
        <template #icon><Lightbulb :size="21" aria-hidden="true" /></template>
      </GameSwitch>
      <p v-if="preferences.systemReduced" class="ui-note" role="status">系统已启用减少动效。</p>
    </div>
    <div v-else class="settings-body">
      <GameSwitch v-model="preferences.music" label="背景音乐"><template #icon><Music :size="21" aria-hidden="true" /></template></GameSwitch>
      <VolumeSlider v-model="preferences.musicVolume" label="音乐音量"><template #icon><Volume2 :size="21" aria-hidden="true" /></template></VolumeSlider>
      <GameSwitch v-model="preferences.sound" label="动作音效"><template #icon><AudioLines :size="21" aria-hidden="true" /></template></GameSwitch>
      <VolumeSlider v-model="preferences.volume" label="音效音量"><template #icon><Volume2 :size="21" aria-hidden="true" /></template></VolumeSlider>
      <GameSwitch v-model="preferences.voice" label="中文语音"><template #icon><Mic :size="21" aria-hidden="true" /></template></GameSwitch>
      <VolumeSlider v-model="preferences.voiceVolume" label="语音音量"><template #icon><Volume2 :size="21" aria-hidden="true" /></template></VolumeSlider>
      <p class="ui-note">自然配音使用本机录音文件。缺少对应录音时会跳过该句。</p>
    </div>
    <div class="dialog-actions"><GameButton @click="preferences.restoreDefaults()"><RotateCcw :size="20" aria-hidden="true" />恢复默认设置</GameButton></div>
  </GameDialog>
</template>
