import { decideAction, publicInput } from './runtime.js';
// One reusable dedicated worker per live table; only the player's public view is sent.
export function createAIClient(api,{workerFactory}={}) {
  const factory=workerFactory||(typeof Worker==='undefined'?null:()=>new Worker(new URL('./worker.js',import.meta.url),{type:'module'}));
  let worker=null,pending=null,serial=0,disposed=false;
  function cancel() {
    if(!pending)return;
    const request=pending;pending=null;clearTimeout(request.timer);
    worker?.terminate();worker=null;request.resolve(null);
  }
  function dispose(){cancel();worker?.terminate();worker=null;disposed=true;}
  function decide(view,options) {
    if(disposed)throw Error('电脑决策会话已退出');
    view=publicInput(view);
    if(!factory)return decideAction(api,view,options);
    cancel();
    if(!worker) {
      worker=factory();
      worker.onmessage=({data})=>{
        if(!pending||data.id!==pending.id)return;
        const request=pending;pending=null;clearTimeout(request.timer);
        if(data.error)request.reject(Error(data.error));else request.resolve(data.result);
      };
      worker.onerror=event=>{
        if(!pending)return;
        const request=pending;pending=null;clearTimeout(request.timer);
        worker?.terminate();worker=null;request.reject(Error(event.message||'电脑算法线程执行失败'));
      };
    }
    return new Promise((resolve,reject)=>{
      const id=++serial;
      const timer=setTimeout(()=>{if(pending?.id!==id)return;pending=null;worker?.terminate();worker=null;reject(Error('电脑算法计算超时，请暂停后重试'));},20000);
      pending={id,resolve,reject,timer};worker.postMessage({id,view,options});
    });
  }
  return {decide,cancel,dispose};
}
