<script setup>
import GameButton from './GameButton.vue';
defineProps({ to: { type: String, default: null } });
</script>

<template>
  <GameButton :to="to" variant="quiet" class="ui-close-button" aria-label="关闭">关闭</GameButton>
</template>

<style scoped>
.ui-close-button { min-width:48px; min-height:40px; padding:6px 9px; font-size:14px; }
</style>
