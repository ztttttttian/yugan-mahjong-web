// Presentation options mirror web/src/lobby.js and engine/pacing.js.
// Keeping the values here lets setup run independently of the legacy session.
export const difficulties = [
  { value: 'casual', label: '休闲', description: '在得分接近的候选中保留出牌变化，较少主动吃碰。', audience: '适合熟悉牌路' },
  { value: 'challenge', label: '挑战', description: '优先采用评分最高的弃牌，副露选择更积极。', audience: '适合练习进攻与取舍' },
];
export const speeds = [
  { value: 'fast', label: '快', detail: '约 1.4 秒' },
  { value: 'normal', label: '适中', detail: '约 2.6 秒' },
  { value: 'relaxed', label: '慢', detail: '约 4 秒' },
];
