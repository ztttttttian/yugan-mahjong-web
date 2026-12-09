'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { FILES } = require('../src/tiles');
const { name } = require('../src/engine/tiles');
const INK = '#142520', GREEN = '#075b38', RED = '#b11d29';
const font = "KaiTi,STKaiti,Kaiti SC,Noto Serif CJK SC,SimSun,serif";
const ranks = ['一','二','三','四','五','六','七','八','九'];
const text = (value, x, y, size, color) => '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="'+font+'" font-size="'+size+'" font-weight="600" fill="'+color+'">'+value+'</text>';

function bamboo(x,y,h=27,color=GREEN,simple=false) {
  return '<g transform="translate('+x+' '+y+') scale(1.65 1)" fill="'+color+'">' +
    '<path d="M-4 '+(-h/2)+'Q0 '+(-h/2-3)+' 4 '+(-h/2)+'L3 -3Q6 0 3 3L4 '+(h/2)+'Q0 '+(h/2+3)+' -4 '+(h/2)+'L-3 3Q-6 0-3-3Z"/>' +
    (simple?'':'<path d="M-1 '+(-h/2+4)+'V-5M-1 5V'+(h/2-4)+'" fill="none" stroke="#f4f4de" stroke-width="1.6" stroke-linecap="round"/>') +
    '<path d="M-4 0H4" fill="none" stroke="#e9e8cf" stroke-width="1.5"/></g>';
}
function bird() {
  return '<g stroke="'+GREEN+'" stroke-width="2.4" stroke-linejoin="round">' +
    '<path d="M39 91Q14 83 18 57Q20 37 36 40Q32 20 47 20Q59 23 61 42Q77 33 82 51Q91 77 61 99Z" fill="'+GREEN+'"/>' +
    [[29,53],[42,38],[56,48],[72,53],[25,69],[41,60],[60,64],[76,72]].map(([x,y])=>'<ellipse cx="'+x+'" cy="'+y+'" rx="3.2" ry="6" transform="rotate(-22 '+x+' '+y+')" fill="#e7edc8" stroke="none"/>').join('') +
    '<path d="M32 92Q35 72 49 70Q72 69 73 86Q70 103 49 103Z" fill="#fbf9ec"/>' +
    '<path d="M47 79Q59 72 71 81Q63 94 47 96Q55 87 61 83" fill="'+GREEN+'"/>' +
    '<path d="M42 82Q24 77 27 62Q29 53 37 54Q47 57 40 68L47 76" fill="#fbf9ec"/>' +
    '<path d="m29 60-12 4 12 3" fill="'+RED+'" stroke="'+RED+'"/>' +
    '<circle cx="32" cy="60" r="1.8" fill="'+INK+'" stroke="none"/>' +
    '<path d="m36 94-15 18 22-9m14-3 14 17-4-19" fill="'+GREEN+'"/>' +
    '<path d="m43 103-2 18-8 2m23-20 4 18 8 2" fill="none" stroke="'+RED+'" stroke-width="3"/>' +
    '<path d="m32 53-5-9m8 8 2-11" fill="none"/></g>';
}
function bambooLink(a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const angle=-Math.atan2(dx,dy)*180/Math.PI;
  return '<g transform="translate('+((a[0]+b[0])/2)+' '+((a[1]+b[1])/2)+') rotate('+angle+')">'+bamboo(0,0,Math.hypot(dx,dy),GREEN,true)+'</g>';
}
function bambooFace(rank) {
  if(rank===1) return bird();
  // 八条的八节竹子折成上下两组，沿用传统麻将的辨识轮廓。
  if(rank===8) {
    const rows=[[[20,25],[20,58],[50,35],[80,58],[80,25]],[[20,115],[20,82],[50,105],[80,82],[80,115]]];
    return '<g data-pattern="traditional-eight">'+rows.map(points=>points.slice(1).map((p,i)=>bambooLink(points[i],p)).join('')).join('')+'</g>';
  }
  const positions = {
    2:[[50,42],[50,96]], 3:[[50,36],[30,95],[70,95]],
    4:[[30,39],[70,39],[30,99],[70,99]],
    5:[[28,34],[72,34],[50,70],[28,106],[72,106]],
    6:[[24,40],[50,40],[76,40],[24,100],[50,100],[76,100]],
    7:[[50,25],[24,67],[50,67],[76,67],[24,108],[50,108],[76,108]],
    9:[[25,29],[50,29],[75,29],[25,70],[50,70],[75,70],[25,111],[50,111],[75,111]]
  };
  const stems=positions[rank].map(([x,y],i)=>{
    const red=(rank===5&&i===2)||(rank===7&&i===0)||(rank===9&&x===50);
    return bamboo(x,y,rank===6?43:rank===7&&i===0?32:rank<6?37:27,red?RED:GREEN,rank===6||rank===7);
  }).join('');
  return rank===6||rank===7?'<g data-pattern="bamboo-'+rank+'">'+stems+'</g>':stems;
}
function dot(x,y,r,color) {
  return '<g fill="none" stroke="'+color+'"><circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="4"/><circle cx="'+x+'" cy="'+y+'" r="'+(r-5)+'" stroke-width="2"/><circle cx="'+x+'" cy="'+y+'" r="2.3" fill="'+color+'" stroke-width="1"/></g>';
}
function dotFace(rank) {
  if(rank===1) return dot(50,70,30,GREEN)+'<circle cx="50" cy="70" r="17" fill="none" stroke="'+INK+'" stroke-width="2"/><circle cx="50" cy="70" r="8" fill="'+RED+'"/>';
  const positions = {
    2:[[50,38],[50,102]],3:[[29,31],[50,70],[71,109]],4:[[29,38],[71,38],[29,102],[71,102]],
    5:[[26,32],[74,32],[50,70],[26,108],[74,108]],
    6:[[29,27],[71,27],[29,73],[71,73],[29,113],[71,113]],
    7:[[26,22],[50,39],[74,56],[29,86],[71,86],[29,119],[71,119]],
    8:[[29,24],[71,24],[29,55],[71,55],[29,86],[71,86],[29,117],[71,117]],
    9:[[24,29],[50,29],[76,29],[24,70],[50,70],[76,70],[24,111],[50,111],[76,111]]
  };
  return positions[rank].map(([x,y],i)=>{
    let color=GREEN;
    if(rank===3)color=[GREEN,RED,INK][i];
    if(rank===5)color=i===2?RED:INK;
    if(rank===6)color=i<2?GREEN:RED;
    if(rank===7)color=i<3?GREEN:RED;
    if(rank===8)color=INK;
    if(rank===9)color=i<3?GREEN:i<6?RED:INK;
    return dot(x,y,rank===9?10:rank>=7?11.5:rank>=5?13:16,color);
  }).join('');
}
function faceSVG(type) {
  const rank=type%9+1;
  let drawing;
  if(type<9)drawing=bambooFace(rank);
  else if(type<18)drawing=text(ranks[rank-1],50,58,54,INK)+text('萬',50,123,59,RED);
  else if(type<27)drawing=dotFace(rank);
  else if(type===33)drawing='<rect x="25" y="29" width="50" height="81" rx="1" fill="none" stroke="#285980" stroke-width="4"/><rect x="30" y="34" width="40" height="71" rx="1" fill="none" stroke="#285980" stroke-width="1.2"/>';
  else drawing=text(['東','南','西','北','中','發'][type-27],50,type===31?107:103,type===31?92:86,type===31?RED:type===32?GREEN:INK);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="100" height="140" shape-rendering="geometricPrecision"><title>'+name(type)+'</title>'+drawing+'</svg>\n';
}
function generateTiles() {
  const directory=path.resolve(__dirname,'../public/assets/tiles');fs.mkdirSync(directory,{recursive:true});
  FILES.forEach((file,type)=>{
    const destination=path.join(directory,file+'.svg'),svg=faceSVG(type);
    if(!fs.existsSync(destination)||fs.readFileSync(destination,'utf8')!==svg)fs.writeFileSync(destination,svg,'utf8');
  });
  return FILES.length;
}
if(require.main===module)console.log('已生成'+generateTiles()+'种中式麻将牌面。');
module.exports={generateTiles,faceSVG};
