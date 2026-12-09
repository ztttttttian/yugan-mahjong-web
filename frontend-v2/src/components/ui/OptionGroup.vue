<script setup>
import { gsap } from 'gsap';
import { usePreferences } from '../../stores/preferences.js';
defineProps({
  name: { type: String, required: true },
  label: { type: String, required: true },
  options: { type: Array, required: true },
  compact: Boolean,
});
const value = defineModel({ type: String, required: true });
const preferences = usePreferences();
function select(event) {
  if (preferences.motion) {
    gsap.fromTo(event.currentTarget.nextElementSibling, { opacity: 0.65 }, { opacity: 1, duration: 0.22, overwrite: true, clearProps: 'opacity' });
  }
}
</script>

<template>
  <fieldset class="ui-options">
    <legend>{{ label }}</legend>
    <div class="ui-option-list" :class="{ 'ui-option-list--compact': compact }">
      <label v-for="option in options" :key="option.value" class="ui-option">
        <input v-model="value" :name="name" :value="option.value" type="radio" @change="select">
        <span class="ui-option-body">
          <component :is="option.icon" v-if="option.icon" :size="23" :stroke-width="1.65" class="ui-option-icon" />
          <strong>{{ option.label }}</strong>
          <span v-if="option.description" class="ui-option-description">{{ option.description }}</span>
          <small v-if="option.detail || option.audience">{{ option.detail || option.audience }}</small>
          <i class="ui-option-indicator" aria-hidden="true"></i>
        </span>
      </label>
    </div>
  </fieldset>
</template>
