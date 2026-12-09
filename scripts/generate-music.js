'use strict';
const fs=require('node:fs');
const path=require('node:path');

const rate=22050, beat=.65, noteCount=32;
const scores={
  hall:[62,64,69,null,67,64,62,null,57,62,64,67,69,null,74,null,72,69,67,null,64,67,69,null,62,null,57,60,62,64,62,null],
  table:[50,57,62,64,67,64,62,57,55,62,67,69,67,62,57,null,52,59,64,67,64,59,55,52,57,60,64,67,64,60,57,null]
};
function add(samples,pitch,when,duration,level,color) {
  const hz=440*2**((pitch-69)/12),start=Math.round(when*rate),count=Math.round(duration*rate);
  for(let i=0;i<count;i++) {
    const t=i/rate,phase=2*Math.PI*hz*t;
    const envelope=Math.min(1,t/.023,(count-i)/(.085*rate))*Math.exp(-2.9*t);
    const tone=Math.sin(phase)+color*.27*Math.sin(2*phase)+.09*Math.sin(3.003*phase);
    samples[(start+i)%samples.length]+=tone*envelope*level;
  }
}
function wav(samples) {
  const result=Buffer.alloc(44+samples.length*2);
  result.write('RIFF');result.writeUInt32LE(result.length-8,4);result.write('WAVEfmt ',8);
  result.writeUInt32LE(16,16);result.writeUInt16LE(1,20);result.writeUInt16LE(1,22);
  result.writeUInt32LE(rate,24);result.writeUInt32LE(rate*2,28);
  result.writeUInt16LE(2,32);result.writeUInt16LE(16,34);result.write('data',36);
  result.writeUInt32LE(samples.length*2,40);
  samples.forEach((sample,i)=>result.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sample))*32767),44+i*2));
  return result;
}
const destination=path.resolve(__dirname,'../web/public/assets/music');
fs.mkdirSync(destination,{recursive:true});
for(const [track,notes] of Object.entries(scores)) {
  const samples=new Float32Array(Math.round(rate*beat*noteCount));
  notes.forEach((pitch,i)=>{
    if(pitch===null)return;
    add(samples,pitch,i*beat,1.35,.28,track==='hall'?.7:.95);
    add(samples,pitch,i*beat+.24,1.04,.047,.5);
    if(i%4===0)add(samples,pitch-12,i*beat,1.9,.15,.2);
  });
  fs.writeFileSync(path.join(destination,track+'.wav'),wav(samples));
}
