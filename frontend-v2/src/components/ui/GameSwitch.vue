<script setup>
defineProps({ label: { type: String, required: true }, detail: String });
const value = defineModel({ type: Boolean, required: true });
</script>

<template>
  <label class="ui-switch-row">
    <span :class="{ 'ui-icon-label': $slots.icon }">
      <slot name="icon" />
      <span><strong>{{ label }}</strong><small v-if="detail">{{ detail }}</small></span>
    </span>
    <span class="ui-switch"><input v-model="value" type="checkbox" role="switch" :aria-label="label"><i></i></span>
  </label>
</template>
