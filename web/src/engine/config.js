'use strict';

// 所有未定边界的首版取值集中在此。策略字段记录已实现约定，运行时不接受其他规则。
const RULES = Object.freeze({
  wallOrder: 'right-to-left-clockwise',
  normalDraw: 'head',
  supplementDraw: 'tail',
  reservedTiles: 0,
  // 136 - (14 + 13 * 3) - 1 = 82。需求中的83与实体总数相矛盾。
  remainingAfterDeal: 82,
  dealerPolicy: 'dealer-win-or-draw-stays-else-clockwise',
  robAddedKong: false,
  immediateRewardsSurviveDraw: true,
  fixedHeavenEarth: true,
  highestPayout: true,
  naturalFirstPerPattern: true,
  fourBaoSource: 'dealt-or-self-drawn-and-still-concealed',
  concealedBaoKongAutoReward: false,
  claimOrder: 'hu-pong-kong-chow',
  nonHuTie: 'nearest-clockwise',
  twoHuTie: 'nearest-counterclockwise',
  restrictPassedHu: false,
  revealFourChangesTurn: false,
  // 固定分仍可与独立奖励相加；七星十三烂也允许宝参与约束匹配。
  heavenPayment: 20,
  earthDealerPayment: 20,
  earthOtherPayment: 10,
  tripleHuBonus: 20,
  fourBaoPerPayer: 20,
  baoKongLiability: 40,
  exposedKongPerPayer: 1,
  concealedKongPerPayer: 2,
  flyRewards: Object.freeze([0, 15, 45, 135, 405]),
  bases: Object.freeze({ normalNatural: 2, normalWild: 1, tripletsNatural: 8, tripletsWild: 2, scattered: 4, sevenStars: 8 })
});

function validateRules(rules) {
  Object.keys(RULES).forEach(key => {
    if (JSON.stringify(rules[key]) !== JSON.stringify(RULES[key])) throw new Error('首版不支持的规则配置：' + key);
  });
  return rules;
}

module.exports = { RULES, validateRules };
