import api from 'virtual:legacy-mahjong';
<<<<<<< Updated upstream
import {decideAction} from './runtime.js';
self.onmessage=({data})=>{try{const start=performance.now(),result=decideAction(api,data.view,data.options);self.postMessage({id:data.id,result:{...result,computeMs:performance.now()-start}});}catch(e){self.postMessage({id:data.id,error:e.message});}};
=======
import { decideAction } from './index.js';
self.onmessage=({data})=>{
  try{const start=performance.now();const result=decideAction(api,data.view,data.options);self.postMessage({id:data.id,result:{...result,computeMs:performance.now()-start}});}
  catch(error){self.postMessage({id:data.id,error:error.message});}
};
>>>>>>> Stashed changes
