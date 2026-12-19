import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync,renameSync,unlinkSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createStore,publicUser} from './store.mjs';
import {RoomHub} from './rooms.mjs';
import {api} from './perspective.mjs';
import {seal,importEnvelope,maxBytes} from '../src/replay/archive.js';
import {createReplayIndex} from '../src/replay/index.js';
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
export function createService({dataDir=fileURLToPath(new URL('./data/',import.meta.url)),roomOptions={}}={}){
 const store=createStore(resolve(dataDir)),hub=new RoomHub(store,roomOptions),rates=new Map();
 const recordPath=(user,id)=>{const dir=join(dataDir,'records',user.id);mkdirSync(dir,{recursive:true});return join(dir,createHash('sha256').update(id).digest('hex')+'.json');};
 function saveRecord(user,record){
  const list=store.data.records[user.id]??=[];const existing=list.findIndex(row=>row.id===record.id);if(existing<0&&list.length>=200)fail('棋谱已达200份，请先删除不需要的记录',413);
  const path=recordPath(user,record.id);writeFileSync(path+'.tmp',JSON.stringify(record),{mode:0o600});renameSync(path+'.tmp',path);
  const {id,source,roundId,sessionId,algorithm,difficulty,startedAt,endedAt,result,viewerSeat}=record;
  const meta={id,source,roundId,sessionId,algorithm,difficulty,startedAt,endedAt,result,viewerSeat,actionCount:record.replay.actions.filter(action=>action.roundId===record.roundId).length,replay:{actions:[]}};
  if(existing<0)list.push(meta);else list[existing]=meta;store.save();return record;
 }
 const originalApply=hub.apply.bind(hub);
 hub.apply=(room,...args)=>{const had=room.state?.settlement;originalApply(room,...args);if(!had&&room.state.settlement){const record=seal(api,room.state,room.options);for(const [seat,id]of room.slots.entries())if(id)saveRecord(store.user(id),{...record,id:'online:'+room.state.roundId,source:'online',viewerSeat:seat,endedAt:Date.now()});}};
 function token(req){try{return decodeURIComponent((req.headers.cookie??'').split(';').map(part=>part.trim()).find(part=>part.startsWith('lintable_sid='))?.slice(13)??'');}catch{return '';}}
 function cookie(res,value,clear=false,secure=false){res.setHeader('Set-Cookie','lintable_sid='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(clear?0:604800)+(secure?'; Secure':''));}
 function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
 async function body(req){let bytes=0,text='';for await(const chunk of req){bytes+=chunk.length;if(bytes>maxBytes+65536)fail('文件太大，请选择4 MB以内的棋谱',413);text+=chunk;}try{return text?JSON.parse(text):{};}catch{fail('提交内容不是有效的JSON');}}
 function throttle(req){const key=req.socket.remoteAddress,now=Date.now();let rate=rates.get(key);if(!rate||now-rate.start>600000){rate={start:now,count:0};rates.set(key,rate);}if(++rate.count>60)fail('登录尝试过于频繁，请稍后再试',429);}
 async function handle(req,res,next){
  const url=new URL(req.url,'http://local');if(!url.pathname.startsWith('/api/'))return next?next():false;
  try{
   if(req.headers.origin){let origin;try{origin=new URL(req.headers.origin);}catch{fail('请求来源无效',403);}if(origin.host!==req.headers.host)fail('请求来源不匹配',403);}
   const path=url.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent),method=req.method,session=token(req);
   let user=store.authenticate(session);
   if(path[0]==='health'){json(res,200,{ok:true,seats:4,project:createHash('sha256').update(resolve(fileURLToPath(new URL('../',import.meta.url))).toLowerCase()).digest('hex').slice(0,16)});return true;}
   if(path[0]==='auth'){
    if(method==='GET'&&path[1]==='me'){json(res,200,{user:publicUser(user)});return true;}
    if(method==='POST'&&['register','login'].includes(path[1])){throttle(req);const input=await body(req);user=await store[path[1]](input);cookie(res,store.session(user),false,Boolean(req.socket.encrypted));json(res,200,{user:publicUser(user)});return true;}
    if(method==='POST'&&path[1]==='logout'){store.logout(session);if(user)for(const members of hub.streams.values())for(const response of members.get(user.id)??[])response.end();cookie(res,'',true);json(res,200,{ok:true});return true;}
    fail('账号接口不存在',404);
   }
   if(!user)fail('请先登录',401);
   if(path[0]==='rooms'){
    if(path.length===1){if(method==='GET'){json(res,200,{rooms:[...hub.rooms.values()].filter(room=>room.slots.includes(user.id)).map(room=>hub.summary(room,user))});return true;}
     if(method==='POST'){json(res,201,{room:hub.create(user,await body(req))});return true;}}
    const room=hub.room(path[1]);
    if(method==='GET'&&!path[2]){hub.member(room,user);json(res,200,{room:hub.summary(room,user)});return true;}
    if(method==='GET'&&path[2]==='events'){hub.subscribe(room,user,res);return true;}
    if(method==='GET'&&path[2]==='game'){hub.member(room,user);if(!room.state)fail('房间尚未开局',409);json(res,200,hub.frame(room,user));return true;}
    if(method==='GET'&&path[2]==='hint'){const seat=hub.member(room,user);if(!room.state)fail('牌局尚未开始',409);const view=api.game.getPlayerView(room.state,seat),legal=view.legal.filter(action=>action.type==='DISCARD');if(!legal.length)fail('请在自己出牌时使用提示',409);const action=api.chooseAction({...view,legal},{difficulty:'challenge'});json(res,200,{tileId:action.tileId,label:api.face(action.tileId).label});return true;}
    if(method==='POST'){
     const input=await body(req);let result;
     if(path[2]==='join')result={room:hub.join(room,user)};
     else if(path[2]==='ready')result={room:hub.ready(room,user,input.ready===true)};
     else if(path[2]==='start')result={room:hub.start(room,user)};
     else if(path[2]==='leave')result=hub.leave(room,user);
     else if(path[2]==='ack')result=hub.ack(room,user,input);
     else if(path[2]==='action')result=hub.action(room,user,input);
     else if(path[2]==='control')result=hub.control(room,user,input.type);
     else fail('房间操作不存在',404);
     json(res,200,result);return true;
    }fail('房间接口不存在',404);
   }
   if(path[0]==='records'){
    const list=store.data.records[user.id]??[];
    if(method==='GET'&&!path[1]){json(res,200,{records:list});return true;}
    if(method==='GET'&&path[1]){const meta=list.find(row=>row.id===path[1]);if(!meta)fail('棋谱不存在',404);json(res,200,{record:JSON.parse(readFileSync(recordPath(user,meta.id),'utf8'))});return true;}
    if(method==='POST'&&!path[1]){
     const input=await body(req),record=importEnvelope(input.record??input),index=createReplayIndex(api,record);
     record.result=index.result;record.id=input.source==='local'?'local:'+record.roundId:'import:'+randomUUID();record.source=input.source==='local'?'local':'import';
     record.viewerSeat=Number.isInteger(input.record?.viewerSeat)&&input.record.viewerSeat>=0&&input.record.viewerSeat<4?input.record.viewerSeat:0;
     json(res,201,{record:saveRecord(user,record)});return true;
    }
    if(method==='DELETE'){
     const selected=path[1]?list.filter(row=>row.id===path[1]):list;if(path[1]&&!selected.length)fail('棋谱不存在',404);
     for(const row of selected)try{unlinkSync(recordPath(user,row.id));}catch(error){if(error.code!=='ENOENT')throw error;}
     store.data.records[user.id]=list.filter(row=>!selected.includes(row));store.save();json(res,200,{ok:true});return true;
    }
   }
   fail('接口不存在',404);
  }catch(error){if(!res.headersSent)json(res,error.status??400,{error:error.status===500?'服务暂时不可用':error.message});else res.end();return true;}
 }
 return{handle,store,hub,close:()=>hub.close()};
}
