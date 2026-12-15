<script setup>
import { Menu } from '@lucide/vue';

defineProps({ expanded: Boolean });
</script>

<template>
  <button class="table-menu icon-button" type="button" :aria-expanded="expanded" aria-label="游戏菜单">
    <Menu :size="18" aria-hidden="true" />
    <span>菜单</span>
  </button>
</template>

<style scoped>
.table-menu { gap:8px; }
</style>
