<script setup>
import { faceUrl, names } from '../game3d/tiles.js';

defineProps({ cards: { type: Array, required: true }, interactive: Boolean, active: String });
defineEmits(['tile']);
</script>

<template>
  <div class="tile-strip">
    <component :is="interactive && card.wild ? 'button' : 'span'" v-for="(card, index) in cards"
      :key="card.id ?? index" class="strip-tile" :class="{ 'is-wild': card.wild, 'is-marked': active && active === card.id }"
      :type="interactive && card.wild ? 'button' : undefined"
      :aria-pressed="interactive && card.wild ? active === card.id : undefined"
      @click="interactive && card.wild && $emit('tile', card.id)">
      <img :src="faceUrl(card.face)" :alt="names[card.face]">
      <small v-if="card.wild">宝代{{ names[card.asFace] }}</small>
    </component>
  </div>
</template>

<style scoped>
.tile-strip { display:flex; flex-wrap:wrap; gap:5px; align-items:start; }
.strip-tile { display:grid; justify-items:center; gap:3px; width:var(--strip-tile, 37px); margin:0; padding:0; border:0; color:inherit; background:transparent; }
.strip-tile img { display:block; width:100%; padding:3px; aspect-ratio:5 / 7; border-radius:4px; background:#fcf4e0; border:1px solid #dfd3b7; box-shadow:0 2px #769283; }
.strip-tile small { font-size:11px; white-space:nowrap; }
button.strip-tile { cursor:pointer; }
.is-wild img { border-color:#cda44d; background:#ffe9a9; }
.is-marked img { outline:2px solid #ce9435; outline-offset:2px; }
</style>
