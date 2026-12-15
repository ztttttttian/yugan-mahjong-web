<script setup>
import { gsap } from 'gsap';
import { nextTick } from 'vue';
import { usePreferences } from './stores/preferences.js';

const preferences = usePreferences();
function enter(element, done) {
  const title = element.querySelector('[data-page-title]');
  if (title) nextTick(() => title.focus({ preventScroll: true }));
  const content = element.querySelector('[data-enter-content]');
  if (!content || !preferences.motion) return done();
  gsap.fromTo(content, { opacity: 0, y: 13 },
    { opacity: 1, y: 0, duration: 0.36, ease: 'power2.out', clearProps: 'opacity,transform', onComplete: done });
}
function cancel(element) {
  const content = element.querySelector('[data-enter-content]');
  if (content) gsap.killTweensOf(content);
}
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <Transition :css="false" @enter="enter" @enter-cancelled="cancel" @leave="(element, done) => { cancel(element); done(); }">
      <component :is="Component" :key="route.path === '/game' ? route.fullPath : route.path" />
    </Transition>
  </RouterView>
</template>
