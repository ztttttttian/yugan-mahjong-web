<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { gsap } from 'gsap';
import { usePreferences } from '../stores/preferences.js';

const props = defineProps({ cue: Object, paused: Boolean });
const node = ref(null);
const visible = ref(false);
const preferences = usePreferences();
let track;
watch(() => props.cue, cue => {
  track?.kill();
  visible.value = Boolean(cue);
  if (!cue || !node.value) return;
  track = gsap.timeline({ onComplete: () => { visible.value = false; } });
  if (preferences.motion) {
    track.fromTo(node.value, { opacity: 0, scale: 0.93, y: 6 }, { opacity: 1, scale: 1, y: 0, duration: 0.18 });
    track.to(node.value, { opacity: 0, y: -5, duration: 0.19 }, 0.68);
  } else {
    gsap.set(node.value, { clearProps: 'opacity,transform' });
    track.to({}, { duration: 0.78 });
  }
  if (props.paused) track.pause();
}, { flush: 'post' });
watch(() => props.paused, value => track?.paused(value));
onBeforeUnmount(() => track?.kill());
</script>

<template>
  <div v-show="visible" class="table-cue" :data-seat="cue?.seat ?? 'center'" aria-hidden="true"
    :style="cue?.caption ? { left: cue.caption.left + 'px', top: cue.caption.top + 'px', translate: '-50% -100%' } : undefined">
    <strong ref="node">{{ cue?.label }}</strong>
  </div>
</template>
