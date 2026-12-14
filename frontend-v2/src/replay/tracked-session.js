import {createAIClient} from '../ai/client.js';
// Each accepted AI action retains the chosen algorithm and its real computation diagnostics.
export function trackedSession(api,capture,{client=createAIClient(api)}={}){
 const {LocalSession,game,SYSTEM,decisionDelay}=api;
 return class extends LocalSession {
  cancel(){super.cancel();client.cancel();this.computing=false;}
  cancelComputation(){if(this.computing){this.cancel();this.schedule();}}
  dispose(){super.dispose();client.dispose();}
  schedule(){
   this.cancel();if(this.disposed||this.state.paused)return;
   const {phase,response,currentSeat,revision,roundId}=this.state,system=SYSTEM[phase];let seat=null;
   if(!system){
    if(phase==='RESPONSE')seat=[1,2,3].map(d=>(response.fromSeat+d)%4).find(s=>s!==0&&!response.answers.some(a=>a.seat===s))??null;
    else if(phase==='DISCARD'&&currentSeat!==0)seat=currentSeat;
    if(seat===null)return;
   }
   const epoch=this.epoch,valid=()=>!this.disposed&&this.epoch===epoch&&this.state.revision===revision&&this.state.roundId===roundId&&!this.state.paused;
   const delay=system?(this.options.animations&&['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'].includes(system)?700:90):decisionDelay(game.getPlayerView(this.state,seat),this.options.speed);
   this.timer=this.setTimer(()=>{
    this.timer=null;if(!valid())return;
    if(system){this.send(game.makeAction(this.state,system,null));return;}
    const algorithm=this.options.algorithm??'rules',difficulty=this.options.difficulty,start=performance.now();
    const commit=result=>{
     if(!valid())return;this.computing=false;
     if(!result?.action){this.options.onError('电脑未找到合法行动');return;}
     const a=game.makeAction(this.state,result.action.type,seat,result.action);
     capture({roundId,revision,seat,difficulty,algorithm,actionId:a.actionId,algorithmMs:result.computeMs??performance.now()-start,diagnostics:result.diagnostics});
     try{this.send(a);}finally{capture(null);}
    };
    const failed=error=>{if(valid()){this.computing=false;this.options.onError('电脑算法计算失败：'+error.message);}};
    try{
     const result=client.decide(game.getPlayerView(this.state,seat),{algorithm,difficulty});
     if(result&&typeof result.then==='function'){this.computing=true;result.then(commit,failed);}else commit(result);
    }catch(error){failed(error);}
   },delay);
  }
 };
}
