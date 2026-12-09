<script setup>
import { usePreferences } from '../../stores/preferences.js';
import { gsap } from 'gsap';

defineProps({
  to: { type: [String, Object], default: null },
  variant: { type: String, default: 'secondary' },
  type: { type: String, default: 'button' },
});
const preferences = usePreferences();
function press(event) {
  if (!preferences.motion) return;
  gsap.fromTo(event.currentTarget, { scale: 0.97 }, { scale: 1, duration: 0.2, clearProps: 'transform', overwrite: true });
}
</script>

<template>
  <RouterLink v-if="to" :to="to" class="ui-button" :class="'ui-button--' + variant" @click="press"><slot /></RouterLink>
  <button v-else :type="type" class="ui-button" :class="'ui-button--' + variant" @click="press"><slot /></button>
</template>
