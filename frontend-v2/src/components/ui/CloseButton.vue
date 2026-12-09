<script setup>
import { X } from '@lucide/vue';
import GameButton from './GameButton.vue';
defineProps({ to: { type: String, default: null } });
</script>

<template>
  <GameButton :to="to" variant="icon" aria-label="关闭"><X :size="23" :stroke-width="1.8" /></GameButton>
</template>
