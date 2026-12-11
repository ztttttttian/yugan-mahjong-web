<script setup>
import { computed } from 'vue';
import { ArrowRight } from '@lucide/vue';

const { review } = defineProps({ review: { type:Object, required:true } });
defineEmits(['details']);
const labels = computed(() => review.winners.map(seat => {
  const proof = review.groups.find(item => item.seat === seat);
  const name = review.players[seat].nickname;
  return proof?.groups.length && !proof.special ? name + ' · ' + proof.label : name;
}));
</script>

<template>
  <section class="terminal-reveal" aria-label="三维终局" data-terminal-reveal>
    <h2 role="status">{{ review.title }}</h2>
    <p v-if="labels.length">{{ labels.join(' ／ ') }}</p>
    <button type="button" @click="$emit('details', $event.currentTarget)">查看结算 <ArrowRight :size="17" /></button>
  </section>
</template>

<style scoped>
.terminal-reveal { position:absolute; z-index:6; inset:54% auto auto 50%; translate:-50% 0; text-align:center;
  max-width:min(68%,500px); padding:8px 18px 10px; color:#fff6d9; background:#172f33ef; border:1px solid #b3a479;
  border-radius:10px; box-shadow:0 6px 22px #071a2780; animation: terminal-enter .32s ease-out both; }
.terminal-reveal h2 { font-size:clamp(25px,4.1vw,56px); font-weight:900; line-height:1.07; margin:0; color:#ffe0a5;
  letter-spacing:.04em; text-shadow:0 2px #633a1f; }
.terminal-reveal p { margin:4px 0; font-weight:700; font-size:clamp(14px,1.5vw,21px); }
.terminal-reveal button { min-height:36px; display:inline-flex; align-items:center; gap:6px; margin-top:5px;
  padding:3px 10px; background:#f6e7bc; color:#28372b; border:0; border-radius:5px; font-weight:760; cursor:pointer; }
@media (max-width:520px) { .terminal-reveal { inset:46% auto auto 50%; width:max-content; } }
@media (orientation:landscape) and (max-height:510px) {
  .terminal-reveal { inset:50% auto auto 50%; padding:5px 10px; }
  .terminal-reveal h2 { font-size:24px; }
  .terminal-reveal p { margin:2px 0; }
  .terminal-reveal button { min-height:30px; margin:2px 0; }
}
@keyframes terminal-enter { from { opacity:0; transform:translateY(-9px) scale(.94); } }
:global([data-reduced-motion]) .terminal-reveal { animation:none; }
</style>
