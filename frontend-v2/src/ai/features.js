export const FEATURE_SIZE = 162;
export const FEATURE_VERSION = 1;
// Raw counts + local shape features. No shanten/rule score is passed to the network.
export function features(state) {
  const { hand, unseen, bao, melds } = state;
  const input = [];
  for (let t = 0; t < 34; t++) input.push(hand[t] / 4, unseen[t] / 4);
  for (let t = 0; t < 34; t++) input.push(t === bao ? 1 : 0);
  const length = hand.reduce((a,b) => a+b, 0);
  input.push(melds.length / 4, length / 14, bao === null ? 0 : hand[bao] / 4, length % 3 / 2);
  input.push(hand.reduce((n,c) => n + Math.floor(c / 2), 0) / 7,
    hand.filter(c => c >= 3).length / 4, hand.filter(c => c === 1).length / 14,
    hand.filter(c => c === 4).length / 3);
  for (let suit = 0; suit < 3; suit++) for (let rank = 0; rank < 9; rank++) {
    const t = suit * 9 + rank;
    let support = 0;
    for (const d of [-2,-1,1,2]) if (rank+d >= 0 && rank+d < 9)
      support += hand[t+d] * (Math.abs(d) === 1 ? 1 : .5);
    input.push(hand[t] * support / 32);
  }
  for (let suit = 0; suit < 3; suit++) for (let rank = 0; rank < 7; rank++) {
    const t = suit*9+rank; input.push(Math.min(hand[t],hand[t+1],hand[t+2]) / 4);
  }
  for (let part = 0; part < 4; part++)
    input.push(hand.slice(part*9,part === 3 ? 34 : part*9+9).reduce((a,b) => a+b,0) / 14);
  if (input.length !== FEATURE_SIZE) throw Error('神经网络输入维度不匹配');
  return input;
}
