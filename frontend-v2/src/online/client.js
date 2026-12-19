import {reactive} from 'vue';
import {staticPages} from './deployment.js';
export const account=reactive({user:null,ready:false,available:null});let pending;
export async function request(path,{method='GET',body}={}){
 let response;try{response=await fetch('/api/'+path,{method,credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}catch{throw Error('暂时无法连接，请检查网络后重试');}
 let data;try{data=await response.json();}catch{throw Error('服务未就绪，请用新版启动入口重新打开网页');}
 if(!response.ok){if(response.status===401)account.user=null;throw Object.assign(Error(data.error??'操作未完成，请重试'),{status:response.status});}return data;
}
export function ensureAccount(){if(staticPages){account.user=null;account.available=false;account.ready=true;return Promise.resolve();}if(!pending)pending=request('auth/me').then(data=>{account.user=data.user;account.available=true;}).catch(()=>{account.user=null;account.available=false;}).finally(()=>{account.ready=true;});return pending;}
export async function signIn(mode,body){const data=await request('auth/'+mode,{method:'POST',body});account.user=data.user;account.ready=true;pending=Promise.resolve();return data.user;}
export async function signOut(){await request('auth/logout',{method:'POST'});account.user=null;account.ready=true;pending=Promise.resolve();}
export function roomEvents(code,handlers){const stream=new EventSource('/api/rooms/'+encodeURIComponent(code)+'/events');for(const type of ['room','game'])stream.addEventListener(type,event=>{try{handlers[type]?.(JSON.parse(event.data));}catch(error){handlers.error?.(error);}});stream.onopen=()=>handlers.connected?.();stream.onerror=()=>handlers.error?.(Error('连接已中断，正在重新连接…'));return()=>stream.close();}
