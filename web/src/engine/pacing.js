'use strict';
const {seedValue}=require('./random');
const SPEEDS=Object.freeze({fast:1200,normal:2400,relaxed:3800});

// 节奏独立于牌墙随机数，保存/回放不会因等待时间改变发牌结果。
function decisionDelay(view,speed='normal') {
  const base=SPEEDS[speed]||SPEEDS.normal;
  const jitter=seedValue([view.roundId,view.revision,view.seat,view.phase].join(':'))%401;
  return view.phase==='RESPONSE'?Math.max(950,Math.round(base*.7)+jitter%201):base+jitter;
}
module.exports={SPEEDS,decisionDelay};
