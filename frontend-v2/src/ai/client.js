import {decideAction} from './runtime.js';
export function createAIClient(api){
 let worker=null,pending=null,serial=0,disposed=false;
 function stop(message='算法计算已取消'){
  worker?.terminate();worker=null;
  if(pending){const p=pending;pending=null;const error=new Error(message);error.name='AbortError';p.reject(error);}
 }
 function ready(){
  if(worker)return worker;
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{
   if(!pending||data.id!==pending.id)return;const p=pending;pending=null;
   if(data.error)p.reject(new Error(data.error));else p.resolve(data.result);
  };
  worker.onerror=event=>{const message=event.message||'电脑算法执行失败';event.preventDefault?.();stop(message);};
  return worker;
 }
 return{
  decide(view,options){
   if(disposed)throw Error('电脑算法已关闭');
   if(typeof Worker==='undefined'){const start=performance.now();return {...decideAction(api,view,options),computeMs:performance.now()-start};}
   if(pending)stop();
   return new Promise((resolve,reject)=>{pending={id:++serial,resolve,reject};try{ready().postMessage({id:serial,view,options});}catch(error){pending=null;reject(error);}});
  },
  cancel(){serial++;if(pending)stop();},
  dispose(){disposed=true;serial++;stop();},
 };
}
