<script setup>
import { X } from '@lucide/vue';
import { RouterLink } from 'vue-router';

defineProps({
  to: String,
  label: { type: String, default: '关闭' },
  light: Boolean,
});
</script>

<template>
  <component :is="to ? RouterLink : 'button'" :to="to" :type="to ? undefined : 'button'"
    class="ui-close-button" :class="{ 'is-light': light }" :aria-label="label">
    <X :size="24" :stroke-width="2" aria-hidden="true" />
  </component>
</template>

<style scoped>
.ui-close-button {
  display:grid; place-items:center; flex:none; box-sizing:border-box;
  width:44px; height:44px; padding:0; border:1px solid #53696b; border-radius:10px;
  background:#1a333b; color:var(--dialog-title,#f6f1e3); cursor:pointer;
}
.ui-close-button:hover { background:#26464d; }
.ui-close-button.is-light { color:#21483d; background:#f5f6e9; border-color:#bdcdbf; }
.ui-close-button.is-light:hover { background:#e3ebdc; }
.ui-close-button > svg { display:block; stroke-width:2; }
</style>
