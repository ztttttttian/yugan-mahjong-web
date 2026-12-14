<<<<<<< Updated upstream
import {createAIClient} from '../ai/client.js';
export function trackedSession(api,capture,{client=createAIClient(api)}={}){
 const {LocalSession,game,SYSTEM,decisionDelay}=api;
 return class extends LocalSession {
  cancel(){super.cancel();client.cancel();this.computing=false;}
  cancelComputation(){if(this.computing){this.cancel();this.schedule();}}
  dispose(){super.dispose();client.dispose();}
  schedule(){
   this.cancel();if(this.disposed||this.state.paused)return;
   const {phase,response,currentSeat,revision,roundId}=this.state,system=SYSTEM[phase];let seat=null;
   if(!system){if(phase==='RESPONSE')seat=[1,2,3].map(d=>(response.fromSeat+d)%4).find(s=>s!==0&&!response.answers.some(a=>a.seat===s))??null;else if(phase==='DISCARD'&&currentSeat!==0)seat=currentSeat;if(seat===null)return;}
   const epoch=this.epoch,valid=()=>!this.disposed&&this.epoch===epoch&&this.state.revision===revision&&this.state.roundId===roundId&&!this.state.paused;
   const delay=system?(this.options.animations&&['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'].includes(system)?700:90):decisionDelay(game.getPlayerView(this.state,seat),this.options.speed);
   this.timer=this.setTimer(()=>{this.timer=null;if(!valid())return;if(system){this.send(game.makeAction(this.state,system,null));return;}
    const algorithm=this.options.algorithm??'rules',difficulty=this.options.difficulty,start=performance.now();
    const commit=result=>{if(!valid())return;this.computing=false;if(!result?.action){this.options.onError('电脑未找到合法行动');return;}
     const a=game.makeAction(this.state,result.action.type,seat,result.action);
     capture({roundId,revision,seat,difficulty,algorithm,actionId:a.actionId,algorithmMs:result.computeMs??performance.now()-start,diagnostics:result.diagnostics});
     try{this.send(a);}finally{capture(null);}
    };
    const failed=e=>{if(valid()){this.computing=false;this.options.onError('电脑算法计算失败：'+e.message);}};
    try{const result=client.decide(game.getPlayerView(this.state,seat),{algorithm,difficulty});if(result&&typeof result.then==='function'){this.computing=true;result.then(commit,failed);}else commit(result);}catch(e){failed(e);}
   },delay);
  }
 };
=======
import { createAIClient } from '../ai/client.js';
// Shares authoritative rules/timers with the original session. Only this v2
// subclass chooses the four policies; no old-page engine file is modified.
export function trackedSession(api,capture,{client=createAIClient(api)}={}) {
  const {LocalSession,game,SYSTEM,decisionDelay}=api;
  return class extends LocalSession {
    cancel(){super.cancel();client.cancel();this.computing=false;}
    cancelComputation(){if(this.computing){this.cancel();this.schedule();}}
    dispose(){super.dispose();client.dispose();}
    schedule() {
      this.cancel();
      if(this.disposed||this.state.paused)return;
      const {phase,response,currentSeat,revision,roundId}=this.state;
      const system=SYSTEM[phase];
      let seat=null;
      if(!system) {
        if(phase==='RESPONSE')seat=[1,2,3].map(offset=>(response.fromSeat+offset)%4)
          .find(candidate=>candidate!==0&&!response.answers.some(answer=>answer.seat===candidate))??null;
        else if(phase==='DISCARD'&&currentSeat!==0)seat=currentSeat;
        if(seat===null)return;
      }
      const epoch=this.epoch;
      const valid=()=>!this.disposed&&this.epoch===epoch&&this.state.revision===revision&&this.state.roundId===roundId&&!this.state.paused;
      const delay=system?(this.options.animations&&['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'].includes(system)?700:90):
        decisionDelay(game.getPlayerView(this.state,seat),this.options.speed);
      this.timer=this.setTimer(()=>{
        this.timer=null;
        if(!valid())return;
        if(system){this.send(game.makeAction(this.state,system,null));return;}
        const view=game.getPlayerView(this.state,seat);
        const difficulty=this.options.difficulty,algorithm=this.options.algorithm??'rules',start=performance.now();
        const commit=result=>{
          if(!valid())return;
          this.computing=false;
          if(!result?.action){this.options.onError('电脑未找到合法行动');return;}
          const action=game.makeAction(this.state,result.action.type,seat,result.action);
          capture({roundId,revision,actionId:action.actionId,seat,difficulty,algorithm,
            algorithmMs:result.computeMs??performance.now()-start,diagnostics:result.diagnostics});
          try{this.send(action);}finally{capture(null);}
        };
        const failed=error=>{if(valid()){this.computing=false;this.options.onError('电脑算法计算失败：'+error.message);}};
        try {
          const result=client.decide(view,{difficulty,algorithm});
          if(result&&typeof result.then==='function'){this.computing=true;result.then(commit,failed);}
          else commit(result);
        }catch(error){failed(error);}
      },delay);
    }
  };
>>>>>>> Stashed changes
}
