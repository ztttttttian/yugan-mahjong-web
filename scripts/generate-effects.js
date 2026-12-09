'use strict';
const fs=require('node:fs');
const path=require('node:path');
const rate=22050;
const specs={
  ui:[.08,0,[660],.16],open:[.55,.025,[330,440,660],.27],
  shuffle:[.40,.25,[],0],deal:[.36,.22,[185,260,320],.055],
  draw:[.13,.14,[320],.09],discard:[.17,.42,[160],.15],
  chow:[.24,.13,[310,460],.18],pong:[.27,.24,[196,370],.21],
  'exposed-kong':[.34,.35,[139,208,282],.18],
  'concealed-kong':[.28,.32,[104,156],.13],'added-kong':[.32,.25,[187,250,370],.16],
  hu:[.7,.03,[330,494,587,784],.25],'fly-bao':[.43,.041,[494,700,880],.22],
  'four-bao':[.6,.035,[392,523,659,880],.20],'draw-bao':[.27,.02,[570,740],.22],
  drawn:[.51,.02,[440,350,265],.17],settle:[.42,.018,[330,440],.13],
  dice:[.34,.58,[172,241,193],.065]
};
function make([duration,noise,notes,gain],seed,name) {
  const length=Math.round(rate*duration);
  const wave=Buffer.alloc(44+length*2);
  wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);
  wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
  wave.writeUInt32LE(rate,24);wave.writeUInt32LE(rate*2,28);
  wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write('data',36);
  wave.writeUInt32LE(length*2,40);
  let filtered=0;
  for(let i=0;i<length;i++) {
    const t=i/rate;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const raw=seed/4294967296*2-1;
    filtered+=.23*(raw-filtered);
    const repeated=name==='shuffle'||name==='deal'||name==='dice';
    const impact=repeated?Math.exp(-48*(t%.078))*(1-t/duration):Math.exp(-34*t);
    let sample=(raw*.58+filtered)*noise*impact;
    notes.forEach((hz,n)=>{
      const dt=t-n*Math.min(.11,duration/(notes.length+1));
      if(dt>=0)sample+=gain*Math.min(1,dt*250)*Math.exp(-dt*(duration<.35?22:8))*
        (Math.sin(dt*hz*2*Math.PI)+.21*Math.sin(dt*hz*4*Math.PI));
    });
    const taper=Math.min(1,i/40,(length-1-i)/600);
    wave.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sample*taper))*32767),44+2*i);
  }
  return wave;
}
const target=path.resolve(__dirname,'../web/public/assets/effects');
fs.mkdirSync(target,{recursive:true});
Object.entries(specs).forEach(([name,spec],index)=>fs.writeFileSync(path.join(target,name+'.wav'),make(spec,index+263,name)));
