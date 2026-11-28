'use strict';
const { RULES } = require('./config');

function flyCount(player) { return player.flyRecords.reduce((sum, r) => sum + r.count, 0); }
function flyReward(count) {
  if (!Number.isInteger(count) || count < 0 || count > 4) throw new Error('飞宝计数不合法');
  return RULES.flyRewards[count];
}
function scoreWins(context) {
  const { dealer, discarder, winners, selfDraw, kongWin, special } = context;
  const triple = winners.length === 3;
  const lines = [];
  const details = [];
  function pay(from, to, amount, reason, factors) {
    if (from === to || !Number.isInteger(amount) || amount <= 0) throw new Error('结算转账无效');
    lines.push({ from, to, amount, reason, factors: factors || null });
  }
  winners.forEach(w => {
    const payers = triple ? [discarder] : [0, 1, 2, 3].filter(s => s !== w.seat);
    const winnerDetail = { seat: w.seat, candidate: w.candidate, singleWait: w.singleWait, selfDraw, kongWin: !!kongWin && selfDraw, special: special || null, flyCount: w.flyCount, payments: [] };
    payers.forEach(payer => {
      let amount;
      let factors;
      if (special === 'heaven') amount = RULES.heavenPayment;
      else if (special === 'earth') amount = payer === discarder ? RULES.earthDealerPayment : RULES.earthOtherPayment;
      else {
        factors = { base: w.candidate.base, win: selfDraw || payer === discarder ? 2 : 1, dealer: w.seat === dealer || payer === dealer ? 2 : 1, kong: selfDraw && kongWin ? 2 : 1, single: w.singleWait ? 2 : 1 };
        amount = factors.base * factors.win * factors.dealer * factors.kong * factors.single;
      }
      pay(payer, w.seat, amount, special === 'heaven' ? '天胡固定分' : special === 'earth' ? '地胡固定分' : '胡牌分', factors);
      winnerDetail.payments.push({ from: payer, amount, factors: factors || null });
    });
    const reward = flyReward(w.flyCount);
    if (reward) {
      if (selfDraw) payers.forEach(payer => pay(payer, w.seat, reward / 3, '飞宝奖励'));
      else pay(discarder, w.seat, reward, '飞宝奖励');
    }
    if (triple) pay(discarder, w.seat, RULES.tripleHuBonus, '一炮三响追加');
    details.push(winnerDetail);
  });
  return { lines, details, triple };
}

module.exports = { flyCount, flyReward, scoreWins };
