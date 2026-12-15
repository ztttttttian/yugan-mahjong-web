<script setup>
defineProps({ label: { type: String, required: true } });
const value = defineModel({ type: Number, required: true });
</script>

<template>
  <label class="ui-volume">
    <span :class="{ 'ui-icon-label': $slots.icon }"><slot name="icon" />{{ label }}</span>
    <input v-model.number="value" type="range" min="0" max="100" :aria-label="label">
    <output>{{ value }}%</output>
  </label>
</template>
