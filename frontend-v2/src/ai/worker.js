import api from 'virtual:legacy-mahjong';
import { decideAction } from './runtime.js';
self.onmessage=({data})=>{
  try{const start=performance.now();const result=decideAction(api,data.view,data.options);self.postMessage({id:data.id,result:{...result,computeMs:performance.now()-start}});}
  catch(error){self.postMessage({id:data.id,error:error.message});}
};
