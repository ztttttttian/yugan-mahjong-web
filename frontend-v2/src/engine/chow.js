'use strict';
const { tile, isSequence } = require('./tiles');
const {RULES}=require('./config');

// 吃牌必须使用暗手中真实存在的两张牌；宝只按本牌参与吃牌。
function isLegalChow(hand, fromSeat, seat, targetId, ownedIds,rules=RULES) {
  if (!Number.isInteger(fromSeat) || !Number.isInteger(seat) || fromSeat < 0 || fromSeat > 3 || seat < 0 || seat > 3 || (fromSeat + 1) % 4 !== seat) return false;
  if (!Array.isArray(ownedIds) || ownedIds.length !== 2 || new Set(ownedIds).size !== 2 || ownedIds.includes(targetId) || !ownedIds.every(id => hand.includes(id))) return false;
  try { return isSequence(ownedIds.concat(targetId).map(id => tile(id).type),rules); } catch { return false; }
}

function chowOptions(hand, fromSeat, seat, targetId,rules=RULES) {
  if ((fromSeat + 1) % 4 !== seat) return [];
  const options = [];
  for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) {
    const owned = [hand[i], hand[j]];
    if (isLegalChow(hand, fromSeat, seat, targetId, owned,rules)) options.push(owned);
  }
  return options;
}
module.exports = { isLegalChow, chowOptions };
