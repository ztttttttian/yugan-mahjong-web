<script setup>
import { nextTick, onBeforeUnmount, ref, useId } from 'vue';
import { gsap } from 'gsap';
import CloseButton from './CloseButton.vue';
import { usePreferences } from '../../stores/preferences.js';

defineProps({ title: { type: String, required: true } });
const emit = defineEmits(['open-change']);
const dialog = ref(null);
const surface = ref(null);
const heading = useId();
const preferences = usePreferences();
let invoker;
let animation;
let closing = false;

function open(trigger) {
  if (dialog.value.open) return;
  invoker = trigger || document.activeElement;
  invoker?.focus({ preventScroll: true });
  dialog.value.showModal();
  emit('open-change', true);
  if (preferences.motion) {
    animation = gsap.fromTo(surface.value, { opacity: 0, y: 10, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: 'power2.out', clearProps: 'transform,opacity' });
  }
}
function close() {
  if (!dialog.value.open || closing) return;
  closing = true;
  animation?.kill();
  const finish = () => {
    dialog.value.close();
    gsap.set(surface.value, { clearProps: 'transform,opacity' });
    closing = false;
    emit('open-change', false);
    const target = invoker;
    nextTick(() => { if (target?.isConnected) target.focus({ preventScroll: true }); });
  };
  if (preferences.motion) animation = gsap.to(surface.value, { opacity: 0, y: 7, duration: 0.16, onComplete: finish });
  else finish();
}
onBeforeUnmount(() => animation?.kill());
defineExpose({ open, close });
</script>

<template>
  <dialog ref="dialog" class="ui-dialog dark-dialog" :aria-labelledby="heading" @cancel.prevent="close" @click.self="close">
    <section ref="surface" class="ui-dialog-surface">
      <header class="ui-dialog-header">
        <h2 :id="heading" :class="{ 'ui-icon-label': $slots['title-icon'] }"><slot name="title-icon" />{{ title }}</h2>
        <CloseButton autofocus @click="close" />
      </header>
      <slot />
    </section>
  </dialog>
</template>
