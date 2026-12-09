import { defineStore } from 'pinia';

export const useTableStore = defineStore('table', {
  state: () => ({
    selected: null,
    suggested: null,
    status: '点选手牌，可以体验出牌',
    busy: false,
    paused: false,
    suspended: false,
    canDiscard: true,
    turn: 0,
    remaining: 78,
    bao: 'Haku',
  }),
});
