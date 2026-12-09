'use strict';
const {evaluateAdvice}=require('./advice');
self.onmessage=({data})=>{
  try {self.postMessage({id:data.id,result:evaluateAdvice(data.view,data.difficulty)});}
  catch {self.postMessage({id:data.id,result:{error:true}});}
};
