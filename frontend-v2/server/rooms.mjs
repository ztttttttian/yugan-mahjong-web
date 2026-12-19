import {randomInt,randomUUID} from 'node:crypto';
import {api,packet,seatView} from './perspective.mjs';
import {gameOptions} from '../src/adapters/game-storage.js';
import {decideAction} from '../src/ai/runtime.js';
const {game}=api,system={DEALER_ROLL:'ROLL_DEALER',OPEN_ROLL:'ROLL_OPEN',DEAL:'DEAL',INITIAL:'BEGIN',DRAW:'DRAW',SUPPLEMENT:'SUPPLEMENT'};
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
export class RoomHub{
 constructor(store,{barrierMs=18000,systemDelay=90,botDelay=null}={}){
  this.store=store;this.barrierMs=barrierMs;this.systemDelay=systemDelay;this.botDelay=botDelay;this.rooms=new Map();this.streams=new Map();
  for(const saved of store.data.rooms??[])try{const room={...saved,state:saved.state?game.restore(saved.state):null,timer:null,barrier:null,acks:new Set()};this.rooms.set(room.code,room);}catch{/* Unreadable rooms do not affect accounts or replay files. */}
 }
 persist(){this.store.data.rooms=[...this.rooms.values()].map(({timer,barrier,acks,...room})=>({...room,state:room.state?game.serialize(room.state):null}));this.store.save();}
 room(code){const room=this.rooms.get(String(code).toUpperCase());if(!room)fail('房间不存在或已关闭',404);return room;}
 member(room,user){const seat=room.slots.indexOf(user.id);if(seat<0)fail('请先加入这个房间',403);return seat;}
 connected(room,id){return (this.streams.get(room.code)?.get(id)?.size??0)>0;}
 summary(room,user){return{code:room.code,name:room.name,host:room.host,humans:room.humans,status:room.state?'playing':'lobby',selfSeat:room.slots.indexOf(user.id),options:room.options,readyToPlay:!room.barrier,
  slots:room.slots.map((id,seat)=>({seat,userId:id,nickname:id?this.store.user(id)?.nickname??'玩家':['电脑·圆圆','电脑·小竹','电脑·阿万','电脑·圆圆'][seat],human:Boolean(id),ready:Boolean(id&&room.ready.includes(id)),connected:Boolean(id&&this.connected(room,id))})),error:room.error??null};}
 send(res,event,value){if(!res.destroyed&&!res.writableEnded)res.write('event: '+event+'\ndata: '+JSON.stringify(value)+'\n\n');}
 status(room){for(const [id,responses]of this.streams.get(room.code)??[]){const user=this.store.user(id);if(user)for(const res of responses)this.send(res,'room',this.summary(room,user));}}
 frame(room,user,previous=null){const seat=this.member(room,user);return{...packet(room.state,seat,{...room.options,sorted:true},previous),room:this.summary(room,user),ready:!room.barrier};}
 broadcast(room,previous=null){for(const [id,responses]of this.streams.get(room.code)??[]){const user=this.store.user(id);if(user&&room.slots.includes(id)){const data=this.frame(room,user,previous);for(const res of responses)this.send(res,'game',data);}}}
 create(user,input){
  if(this.rooms.size>=64)fail('房间数量已满，请稍后再试',429);if([...this.rooms.values()].some(room=>room.slots.includes(user.id)))fail('请先离开当前房间',409);
  const humans=Number(input.humans??2);if(!Number.isInteger(humans)||humans<1||humans>4)fail('真人席位只能选择1至4位');
  let code;do{code=Array.from({length:6},()=> '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[randomInt(32)]).join('');}while(this.rooms.has(code));
  const room={code,name:String(input.name??'好友牌局').trim().slice(0,30)||'好友牌局',host:user.id,humans,slots:[user.id,null,null,null],ready:[user.id],options:gameOptions(input),state:null,timer:null,barrier:null,acks:new Set(),createdAt:Date.now(),error:null};
  this.rooms.set(code,room);this.persist();return this.summary(room,user);
 }
 join(room,user){
  if(room.slots.includes(user.id))return this.summary(room,user);if(room.state)fail('本局已开始，只能由原玩家重新进入',409);
  if([...this.rooms.values()].some(other=>other!==room&&other.slots.includes(user.id)))fail('请先离开当前房间',409);
  const seat=room.slots.findIndex((id,index)=>index<room.humans&&!id);if(seat<0)fail('真人席位已满，牌局总人数固定为4位',409);
  room.slots[seat]=user.id;this.persist();this.status(room);return this.summary(room,user);
 }
 ready(room,user,value){this.member(room,user);if(room.state)fail('牌局已经开始',409);room.ready=room.ready.filter(id=>id!==user.id);if(value)room.ready.push(user.id);this.persist();this.status(room);return this.summary(room,user);}
 start(room,user){
  this.member(room,user);if(room.host!==user.id)fail('只有房主可以开始牌局',403);if(room.state)fail('牌局已经开始',409);
  const people=room.slots.filter(Boolean);if(people.length!==room.humans||people.some(id=>!room.ready.includes(id)))fail('请等所有真人玩家入座并准备',409);
  room.state=game.createGame({sessionId:'online-'+randomUUID(),names:room.slots.map((id,seat)=>id?this.store.user(id).nickname:['电脑·阿万','电脑·圆圆','电脑·小竹','电脑·阿万'][seat])});
  this.barrier(room);this.persist();this.status(room);this.broadcast(room);this.schedule(room);return this.summary(room,user);
 }
 barrier(room){room.acks.clear();room.barrier={roundId:room.state.roundId,revision:room.state.revision,expires:Date.now()+this.barrierMs};}
 ack(room,user,input){this.member(room,user);const barrier=room.barrier;if(barrier&&input.roundId===barrier.roundId&&input.revision===barrier.revision){room.acks.add(user.id);this.schedule(room);}return{ok:true};}
 apply(room,type,seat,payload={}){
  const before=room.state,result=game.dispatch(before,game.makeAction(before,type,seat,payload));if(!result.ok)fail(result.error,409);
  room.state=result.state;room.error=null;this.barrier(room);this.persist();this.broadcast(room,before);this.status(room);this.schedule(room);
 }
 action(room,user,input){
  const seat=this.member(room,user);if(!room.state)fail('牌局尚未开始',409);if(room.barrier)fail('请等待所有牌桌完成当前动作',409);
  if(input.revision!==room.state.revision||input.roundId!==room.state.roundId)fail('牌局已更新，请按当前手牌操作',409);
  let action;
  if(input.type==='DISCARD')action=game.legalActions(room.state,seat).find(item=>item.type==='DISCARD'&&item.tileId===input.id);
  else{const current=seatView(room.state,seat,room.options.sorted);action=current.view.groups.get(input.type)?.find(item=>item.key===input.key)?.action;}
  if(!action)fail('当前不能执行这个动作',409);this.apply(room,action.type,seat,action);return{ok:true};
 }
 control(room,user,type){this.member(room,user);if(room.host!==user.id)fail('这项操作需要房主执行',403);if(!room.state)fail('牌局尚未开始',409);
  if(!['NEXT_ROUND','PAUSE','RESUME'].includes(type))fail('操作无效');if(type==='NEXT_ROUND'&&room.barrier)fail('请等所有玩家查看结算',409);
  this.apply(room,type,0);return{ok:true};
 }
 leave(room,user){
  const seat=this.member(room,user);room.slots[seat]=null;room.ready=room.ready.filter(id=>id!==user.id);
  if(!room.slots.some(Boolean)){clearTimeout(room.timer);this.rooms.delete(room.code);for(const responses of this.streams.get(room.code)?.values()??[])for(const res of responses)res.end();this.streams.delete(room.code);this.persist();return{ok:true};}
  if(room.host===user.id)room.host=room.slots.find(Boolean);this.persist();this.status(room);this.schedule(room);return{ok:true};
 }
 subscribe(room,user,res){
  this.member(room,user);let members=this.streams.get(room.code);if(!members)this.streams.set(room.code,members=new Map());let responses=members.get(user.id);if(!responses)members.set(user.id,responses=new Set());responses.add(res);
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.write(': connected\n\n');
  const heartbeat=setInterval(()=>{if(!res.destroyed)res.write(': heartbeat\n\n');},15000);heartbeat.unref();
  this.status(room);if(room.state)this.send(res,'game',this.frame(room,user));this.schedule(room);
  res.on('close',()=>{clearInterval(heartbeat);responses.delete(res);if(!responses.size)members.delete(user.id);this.status(room);this.schedule(room);});
 }
 schedule(room){
  clearTimeout(room.timer);room.timer=null;if(!room.state||room.state.paused||!room.slots.some(id=>id&&this.connected(room,id)))return;
  if(room.barrier){
   const waiting=room.slots.filter(id=>id&&this.connected(room,id)&&!room.acks.has(id));
   if(waiting.length&&Date.now()<room.barrier.expires){room.timer=setTimeout(()=>this.schedule(room),Math.max(1,room.barrier.expires-Date.now()));room.timer.unref();return;}
   room.barrier=null;this.status(room);
  }
  if(room.state.settlement)return;
  const state=room.state,type=system[state.phase];let seat=null,forced=null;
  if(!type&&state.phase==='RESPONSE')for(let offset=1;offset<=3;offset++){
   const candidate=(state.response.fromSeat+offset)%4;if(state.response.answers.some(answer=>answer.seat===candidate))continue;
   const legal=game.legalActions(state,candidate);if(legal.length===1&&legal[0].choice==='PASS'){seat=candidate;forced=legal[0];break;}
   if(!room.slots[candidate]){seat=candidate;break;}
  }
  if(!type&&state.phase==='DISCARD'&&!room.slots[state.currentSeat])seat=state.currentSeat;
  if(!type&&seat===null)return;
  const revision=state.revision,roundId=state.roundId,delay=type||forced?this.systemDelay:this.botDelay??({fast:1400,normal:2600,relaxed:4000}[room.options.speed]);
  room.timer=setTimeout(()=>{
   if(!this.rooms.has(room.code)||room.state.revision!==revision||room.state.roundId!==roundId||room.state.paused)return;
   try{
    if(type)this.apply(room,type,null);
    else{const result=forced?{action:forced}:decideAction(api,game.getPlayerView(room.state,seat),{...room.options,iterations:64,horizon:2,budgetMs:80});if(!result.action)throw Error('电脑没有可执行的动作');this.apply(room,result.action.type,seat,result.action);}
   }catch(error){room.error=error.message;this.status(room);}
  },delay);room.timer.unref();
 }
 close(){for(const room of this.rooms.values())clearTimeout(room.timer);for(const members of this.streams.values())for(const responses of members.values())for(const res of responses)res.end();this.streams.clear();}
}
