import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {EventEmitter} from 'node:events';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename} from 'node:path';
import {createService} from '../server/app.mjs';
import {api,packet} from '../server/perspective.mjs';
import {validateBatch} from '../src/adapters/public-events.js';
import {seal} from '../src/replay/archive.js';
const system={DEALER_ROLL:'ROLL_DEALER',OPEN_ROLL:'ROLL_OPEN',DEAL:'DEAL',INITIAL:'BEGIN',DRAW:'DRAW',SUPPLEMENT:'SUPPLEMENT'};
function completed(){let state=api.game.createGame({seed:'online-import-fixture',sessionId:'online-import-fixture'});for(let n=0;!state.settlement&&n<1800;n++){
 let seat=null,action,type=system[state.phase];if(type)action={type};else{seat=state.phase==='RESPONSE'?[0,1,2,3].find(seat=>api.game.legalActions(state,seat).length):state.currentSeat;const legal=api.game.legalActions(state,seat);action=legal.find(a=>a.type==='HU'||a.choice==='HU')??legal.find(a=>a.type==='DISCARD')??legal.find(a=>a.choice==='PASS')??legal[0];}
 assert.ok(action);const result=api.game.dispatch(state,api.game.makeAction(state,action.type,seat,action));assert.ok(result.ok,result.error);state=result.state;
 }assert.ok(state.settlement);return seal(api,state);}
class Stream extends EventEmitter{destroyed=false;writableEnded=false;messages=[];writeHead(){}write(text){if(text.startsWith('event: ')){const [event,data]=text.trim().split('\n');this.messages.push({event:event.slice(7),data:JSON.parse(data.slice(6))});}return true;}end(){if(this.writableEnded)return;this.writableEnded=true;this.destroyed=true;this.emit('close');}}
test('real account API, four seats, private views, legal actions, replay import and persistence',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mahjong-online-'));let service=createService({dataDir:dir,roomOptions:{systemDelay:2,botDelay:2,barrierMs:4000}});
 const server=createServer((req,res)=>{void service.handle(req,res,()=>{res.writeHead(404);res.end();});});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/api/';
 t.after(async()=>{service.close();server.closeAllConnections();await new Promise(r=>server.close(r));assert.equal(resolve(dirname(dir)),resolve(tmpdir()));assert.ok(basename(dir).startsWith('mahjong-'));rmSync(dir,{recursive:true,force:true});});
 async function request(path,{method='GET',body,cookie}={}){const response=await fetch(base+path,{method,headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});return{status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0],setCookie:response.headers.get('set-cookie')};}
 const users=[],cookies=[];
 for(let i=0;i<5;i++){const result=await request('auth/register',{method:'POST',body:{username:'tester_'+i,nickname:'牌友'+i,password:'test-password-123'}});assert.equal(result.status,200);assert.match(result.setCookie,/HttpOnly/);assert.match(result.setCookie,/SameSite=Lax/);assert.deepEqual(Object.keys(result.data.user).sort(),['id','nickname','username']);users.push(result.data.user);cookies.push(result.cookie);}
 assert.equal((await request('auth/login',{method:'POST',body:{username:'tester_0',password:'incorrect'}})).status,401);
 assert.equal((await request('auth/me',{cookie:cookies[0]})).data.user.id,users[0].id);
 assert.equal((await request('rooms')).status,401);
 assert.equal((await request('auth/register',{method:'POST',body:{username:'tester_0',nickname:'重复',password:'test-password-123'}})).status,409);
 assert.equal((await request('rooms',{method:'POST',cookie:cookies[0],body:{humans:5}})).status,400);
 const created=await request('rooms',{method:'POST',cookie:cookies[0],body:{humans:4,algorithm:'hybrid',speed:'fast'}});assert.equal(created.status,201);const code=created.data.room.code,hub=service.hub,room=hub.room(code);
 for(let i=1;i<4;i++){assert.equal((await request('rooms/'+code+'/join',{method:'POST',cookie:cookies[i],body:{}})).status,200);assert.equal((await request('rooms/'+code+'/ready',{method:'POST',cookie:cookies[i],body:{ready:true}})).status,200);}
 assert.equal((await request('rooms/'+code+'/join',{method:'POST',cookie:cookies[4],body:{}})).status,409);
 assert.equal((await request('rooms/'+code+'/start',{method:'POST',cookie:cookies[1],body:{}})).status,403);
 assert.equal((await request('rooms/'+code+'/start',{method:'POST',cookie:cookies[0],body:{}})).status,200);
 const clearBarrier=()=>{clearTimeout(room.timer);room.timer=null;room.barrier=null;};
 for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN']){clearBarrier();hub.apply(room,type,null);}
 clearBarrier();assert.equal(room.slots.length,4);assert.equal(room.state.phase,'DISCARD');
 for(let viewer=0;viewer<4;viewer++){
  const frame=(await request('rooms/'+code+'/game',{cookie:cookies[viewer]})).data;assert.equal(frame.current.snapshot.players[0].nickname,users[viewer].nickname);
  assert.deepEqual(new Set(frame.current.snapshot.own.map(c=>c.id)),new Set(room.state.players[viewer].hand));assert.equal(frame.current.snapshot.players.length,4);
  const otherIds=room.state.players.flatMap((p,index)=>index===viewer?[]:p.hand);const wire=JSON.stringify(frame);for(const id of otherIds)assert.ok(!wire.includes('"'+id+'"'),'opponent tile leaked');
  assert.ok(!wire.includes('actionLog'));assert.ok(!wire.includes('rng'));
 }
 const actor=room.state.currentSeat,revision=room.state.revision,roundId=room.state.roundId,tile=room.state.players[actor].hand[0];
 const actionPath='rooms/'+code+'/action';
 assert.equal((await request(actionPath,{method:'POST',cookie:cookies[(actor+1)%4],body:{type:'DISCARD',id:tile,revision,roundId}})).status,409);
 assert.equal((await request(actionPath,{method:'POST',cookie:cookies[actor],body:{type:'DISCARD',id:tile,revision:revision-1,roundId}})).status,409);
 const streams=users.slice(0,4).map(user=>{const res=new Stream();hub.subscribe(room,user,res);return res;});
 assert.equal((await request(actionPath,{method:'POST',cookie:cookies[actor],body:{type:'DISCARD',id:tile,revision,roundId}})).status,200);
 assert.equal(room.state.revision,revision+1);assert.equal(room.state.discards.at(-1).id,tile);for(const res of streams){const frame=res.messages.filter(m=>m.event==='game').at(-1).data;assert.equal(frame.current.revision,revision+1);assert.ok(frame.batches.every(validateBatch));}
 assert.equal((await request(actionPath,{method:'POST',cookie:cookies[actor],body:{type:'DISCARD',id:tile,revision,roundId}})).status,409);
 streams.forEach(res=>res.end());clearBarrier();
 assert.equal((await request('rooms/'+code+'/control',{method:'POST',cookie:cookies[1],body:{type:'PAUSE'}})).status,403);
 assert.equal((await request('rooms/'+code+'/control',{method:'POST',cookie:cookies[0],body:{type:'PAUSE'}})).status,200);assert.equal(room.state.paused,true);
 assert.equal((await request('rooms/'+code+'/control',{method:'POST',cookie:cookies[0],body:{type:'RESUME'}})).status,200);assert.equal(room.state.paused,false);
 clearBarrier();
 // A disconnected account can rejoin its own seat, but cannot steal another seat.
 assert.equal((await request('rooms/'+code+'/join',{method:'POST',cookie:cookies[2],body:{}})).data.room.selfSeat,2);
 const source=completed();const imported=await request('records',{method:'POST',cookie:cookies[0],body:{record:{...source,viewerSeat:2}}});assert.equal(imported.status,201,imported.data.error);const recordId=imported.data.record.id;assert.equal(imported.data.record.viewerSeat,2);
 assert.equal((await request('records',{cookie:cookies[0]})).data.records.length,1);assert.equal((await request('records',{cookie:cookies[1]})).data.records.length,0);
 assert.equal((await request('records/'+encodeURIComponent(recordId),{cookie:cookies[1]})).status,404);
 const broken=structuredClone(source);broken.replay.actions[0].revision=100;assert.equal((await request('records',{method:'POST',cookie:cookies[0],body:{record:broken}})).status,400);
 assert.equal((await request('records',{method:'POST',cookie:cookies[0],body:{record:{...source,format:'wrong'}}})).status,400);
 const disk=readFileSync(join(dir,'accounts.json'),'utf8');assert.ok(!disk.includes('test-password-123'));assert.ok(!disk.includes(cookies[0].split('=')[1]));
 service.close();service=createService({dataDir:dir});assert.equal((await request('auth/me',{cookie:cookies[0]})).data.user.id,users[0].id);assert.equal((await request('records',{cookie:cookies[0]})).data.records.length,1);assert.equal((await request('rooms/'+code,{cookie:cookies[2]})).data.room.slots.length,4);
 assert.equal((await request('records/'+encodeURIComponent(recordId),{method:'DELETE',cookie:cookies[0]})).status,200);
 await request('auth/logout',{method:'POST',cookie:cookies[0],body:{}});assert.equal((await request('rooms',{cookie:cookies[0]})).status,401);
});
test('room creation supports all human counts and uses four distinct actual algorithms',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mahjong-room-'));const service=createService({dataDir:dir,roomOptions:{systemDelay:2,botDelay:2,barrierMs:10}});t.after(()=>{service.close();assert.equal(resolve(dirname(dir)),resolve(tmpdir()));assert.ok(basename(dir).startsWith('mahjong-'));rmSync(dir,{recursive:true,force:true});});
 for(let count=1;count<=4;count++){
  const user=await service.store.register({username:'count_'+count,nickname:'测试'+count,password:'pass-12345'});const summary=service.hub.create(user,{humans:count});assert.equal(summary.slots.length,4);assert.equal(summary.humans,count);
 }
 const {decideAction}=await import('../src/ai/runtime.js');let state=api.game.createGame({seed:'online-policies'});for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'])state=api.game.dispatch(state,api.game.makeAction(state,type,null)).state;
 const view=api.game.getPlayerView(state,state.currentSeat),stats={};for(const algorithm of ['rules','mcts','neural','hybrid']){const result=decideAction(api,view,{algorithm,iterations:48,horizon:2,budgetMs:60,difficulty:'challenge'});assert.ok(result.action);stats[algorithm]=result.diagnostics;}
 assert.ok(stats.rules.ruleEvaluations>0);assert.equal(stats.rules.networkEvaluations,0);assert.ok(stats.mcts.iterations>0);assert.ok(stats.neural.networkEvaluations>0);assert.ok(stats.hybrid.networkEvaluations>0);assert.ok(stats.hybrid.iterations>0);
});
test('public opening batches preserve every stage in each seat perspective',()=>{
 let state=api.game.createGame({seed:'online-opening'});for(const type of ['ROLL_DEALER','ROLL_OPEN','DEAL']){const before=state;state=api.game.dispatch(state,api.game.makeAction(state,type,null)).state;for(let seat=0;seat<4;seat++){const frame=packet(state,seat,{sorted:true},before);assert.ok(frame.batches.every(batch=>batch.opening&&validateBatch(batch)));assert.deepEqual(frame.batches.flatMap(b=>b.events.map(e=>e.type)),type==='DEAL'?['SHUFFLE','STACK','DEAL','REVEAL_BAO','SORT']:['DICE']);}}
});
