export function bindHandInput(canvas,{enabled,version,hit,select,discard}){
 let down=null,clicks=[],disposed=false;
 const primary=e=>e.button===0&&e.isPrimary!==false;
 const close=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)<=10;
 function reset(){down=null;clicks=[];}
 function start(e){if(disposed||!primary(e)||!enabled())return reset();const id=hit(e);if(!id)return reset();down={id,key:version(),pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY};}
 function move(e){if(down&&(e.pointerId!==down.pointerId||!close(down,e)))reset();}
 function end(e){const a=down;down=null;if(disposed||!a||!primary(e)||!enabled()||e.pointerId!==a.pointerId||!close(a,e)||a.key!==version())return reset();const id=hit(e);if(!id||id!==a.id)return reset();clicks=[...clicks.slice(-1),{...a,clientX:e.clientX,clientY:e.clientY}];select(id);}
 function double(e){const[a,b]=clicks,valid=!disposed&&e.button===0&&enabled()&&a&&b&&a.id===b.id&&a.key===b.key&&b.key===version()&&close(b,e);reset();if(valid)discard?.(b.id);}
 const listeners={pointerdown:start,pointermove:move,pointerup:end,pointercancel:reset,dblclick:double};
 for(const[type,fn]of Object.entries(listeners))canvas.addEventListener(type,fn);
 return{reset,dispose(){disposed=true;reset();for(const[type,fn]of Object.entries(listeners))canvas.removeEventListener(type,fn);}};
}
