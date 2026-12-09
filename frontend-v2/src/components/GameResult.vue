<script setup>
import { ref } from 'vue';
import GameDialog from './ui/GameDialog.vue';
import GameButton from './ui/GameButton.vue';
import { faceUrl } from '../game3d/tiles.js';

defineProps({ review: Object });
defineEmits(['leave', 'next', 'open-change']);
const dialog = ref(null);
defineExpose({ open: trigger => dialog.value.open(trigger), close: () => dialog.value.close() });
</script>

<template>
  <GameDialog ref="dialog" :title="review?.title || '本局结算'" @open-change="$emit('open-change', $event)">
    <div v-if="review" class="live-result" data-live-result>
      <p class="ui-note">{{ review.subtitle }}</p>
      <table><thead><tr><th>玩家</th><th>本局</th><th>总积分</th></tr></thead>
        <tbody><tr v-for="player in review.players" :key="player.seat">
          <th scope="row">{{ player.nickname }}<span v-if="review.winners.includes(player.seat)"> · 胡</span></th>
          <td>{{ player.delta > 0 ? '+' : '' }}{{ player.delta }}</td><td>{{ player.score }}</td>
        </tr></tbody>
      </table>
      <div class="dialog-actions"><GameButton @click="$emit('leave')">返回首页</GameButton>
        <GameButton variant="primary" @click="$emit('next')">下一局</GameButton></div>
      <details v-for="entry in review.groups" :key="entry.seat" class="live-proof">
        <summary>{{ review.players.find(player => player.seat === entry.seat)?.nickname }} · {{ entry.label }}</summary>
        <div v-for="(group, index) in entry.groups" :key="index" class="live-card-row">
          <img v-for="card in group.cards" :key="card.id" :src="faceUrl(card.face)" alt="">
        </div>
      </details>
    </div>
  </GameDialog>
</template>
