<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { usePreferences } from '../stores/preferences.js';

const host = ref(null);
const unavailable = ref(false);
const loading = ref(true);
const preferences = usePreferences();
let hero;
let removed = false;
onMounted(async () => {
  try {
    const { createHero } = await import('../game3d/hero.js');
    if (removed) return;
    hero = createHero(host.value, message => { unavailable.value = Boolean(message); });
    hero.setMotion(preferences.motion);
    if (import.meta.env.DEV) host.value.inspect = hero.inspect;
  } catch {
    if (!removed) unavailable.value = true;
  } finally {
    if (!removed) loading.value = false;
  }
});
watch(() => preferences.motion, value => hero?.setMotion(value));
onBeforeUnmount(() => { removed = true; hero?.dispose(); });
</script>

<template>
  <figure class="home-art" aria-label="红中、发财、一条与五筒的三维展示">
    <div ref="host" class="home-canvas" data-home-canvas></div>
    <p v-if="loading" class="hero-state" role="status">正在加载三维牌面…</p>
    <p v-else-if="unavailable" class="hero-state" role="status">三维展示暂不可用</p>
  </figure>
</template>
