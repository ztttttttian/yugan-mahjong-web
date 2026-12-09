'use strict';
const {escape:esc}=require('./tiles');
const DICE_TIME=1450;
const PIPS=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
const POSE=['','rotateY(90deg)','rotateX(-90deg)','rotateX(90deg)','rotateY(-90deg)','rotateY(180deg)'];
const faces=PIPS.map((dots,i)=>'<span class="die-face face-'+(i+1)+(i===0||i===3?' red-pips':'')+'">'+
  dots.map(n=>'<i style="grid-area:'+(Math.floor(n/3)+1)+' / '+(n%3+1)+'"></i>').join('')+'</span>').join('');
function openingRoll(state) {
  const open=state.phase==='DEAL';
  const record=open?state.openRoll:state.phase==='OPEN_ROLL'?state.dealerRoll:null;
  if(!record)return null;
  return {key:state.roundId+':'+(open?'wall':'dealer'),dice:record.dice,
    title:open?'庄家掷骰开墙':'掷骰定庄',detail:open?
      '从'+state.players[record.targetSeat].nickname+'一侧开墙，跳过 '+record.skippedStacks+' 墩':
      state.players[record.rollerSeat].nickname+'掷骰 · '+state.players[record.targetSeat].nickname+'坐庄'};
}
function diceHTML(roll) {
  const points=roll.dice.reduce((sum,value)=>sum+value,0);
  return '<section class="opening-dice" aria-label="'+esc(roll.title)+'"><strong>'+esc(roll.title)+'</strong><div class="dice-pair" aria-hidden="true">'+
    roll.dice.map(n=>'<span class="die-flight"><span class="die-cube" data-die="'+n+'" style="--die-pose:rotateX(-15deg) rotateY(-21deg) '+POSE[n-1]+'">'+faces+'</span></span>').join('')+
    '</div><div class="dice-result" aria-live="polite"><b>'+roll.dice.join(' + ')+' = '+points+'</b><span>'+esc(roll.detail)+'</span></div></section>';
}
function animateDice(panel,playImpact) {
  panel.classList.add('rolling');
  const motions=[];
  for(const [index,flight] of [...panel.querySelectorAll('.die-flight')].entries()) {
    const side=index===0?-1:1;
    const die=flight.firstElementChild,pose=die.style.getPropertyValue('--die-pose');
    motions.push(flight.animate([
      {transform:'translate('+side*94+'px,-60px) scale(.42)',opacity:0},
      {transform:'translate('+side*60+'px,-29px) scale(.82)',opacity:1,offset:.2},
      {transform:'translate('+side*18+'px,5px)',offset:.55},
      {transform:'translate('+side*8+'px,-9px)',offset:.68},
      {transform:'translate(0,0)',offset:.92},
      {transform:'translate(0,0)'}
    ],{duration:1170,delay:index*85,easing:'cubic-bezier(.2,.6,.33,1)'}));
    motions.push(die.animate([
      {transform:'rotateX(10deg) rotateY(30deg) rotateZ(8deg)'},
      {transform:'rotateX('+side*415+'deg) rotateY('+-side*305+'deg) rotateZ(100deg)',offset:.49},
      {transform:'rotateX('+side*680+'deg) rotateY('+side*720+'deg) rotateZ(350deg)',offset:.77},
      {transform:'rotateX('+side*720+'deg) rotateY('+side*720+'deg) rotateZ(360deg) '+pose}
    ],{duration:1170,delay:index*85,easing:'cubic-bezier(.26,.65,.44,1)'}));
  }
  const hit=setTimeout(playImpact,460);
  Promise.allSettled(motions.map(animation=>animation.finished)).then(()=>panel.classList.remove('rolling'));
  return ()=>{clearTimeout(hit);motions.forEach(animation=>animation.cancel());panel.classList.remove('rolling');};
}
module.exports={DICE_TIME,openingRoll,diceHTML,animateDice};