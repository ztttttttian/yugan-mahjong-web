import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {createService} from '../server/app.mjs';
import {api} from '../server/perspective.mjs';
import {validateBatch} from '../src/adapters/public-events.js';
import {createReplayIndex} from '../src/replay/index.js';
import {reviewForSeat} from '../src/online/review-perspective.js';
const wait=()=>new Promise(resolve=>setTimeout(resolve,2));
for(const humans of [1,2,3,4])test(humans+' human seats synchronize through a real full round and next deal',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mahjong-lifecycle-')),service=createService({dataDir:dir,roomOptions:{systemDelay:1,botDelay:1,barrierMs:4000}}),hub=service.hub,users=[];t.after(()=>{hub.close();assert.equal(resolve(dirname(dir)),resolve(tmpdir()));assert.ok(basename(dir).startsWith('mahjong-'));rmSync(dir,{recursive:true,force:true});});
 for(let i=0;i<humans;i++)users.push(await service.store.register({username:'lifecycle_'+i,nickname:'牌友'+i,password:'password-123'}));
 const created=hub.create(users[0],{humans,algorithm:['rules','mcts','neural','hybrid'][humans-1]}),room=hub.room(created.code),frames=users.map(()=>[]),issues=[];
 users.slice(1).forEach(user=>{hub.join(room,user);hub.ready(room,user,true);});
 class Stream extends EventEmitter{destroyed=false;writableEnded=false;writeHead(){}write(text){if(text.startsWith('event: game')){try{const frame=JSON.parse(text.trim().split('\n')[1].slice(6));frames[this.seat].push(frame);assert.ok(frame.batches.every(validateBatch));queueMicrotask(()=>{if(!this.destroyed)hub.ack(room,users[this.seat],{roundId:frame.current.snapshot.roundId,revision:frame.current.revision});});}catch(error){issues.push(error);}}return true;}end(){if(this.destroyed)return;this.destroyed=true;this.writableEnded=true;this.emit('close');}}
 users.forEach((user,seat)=>{const res=new Stream();res.seat=seat;hub.subscribe(room,user,res);});hub.start(room,users[0]);
 let moves=0;const start=Date.now();while(!room.state.settlement||room.barrier){if(Date.now()-start>20000)throw Error('Round stalled at '+room.state.phase+' '+room.error);if(room.error)throw Error(room.error);if(!room.barrier){for(const [seat,user]of users.entries()){
  const frame=hub.frame(room,user),current=frame.current;let input;
  if(current.snapshot.canDiscard){const recommended=api.chooseAction(api.game.getPlayerView(room.state,seat),{difficulty:'challenge'});input={type:recommended.type,id:recommended.tileId};if(recommended.type!=='DISCARD'){const group=current.actions.find(item=>item.type===recommended.type);if(group)input={type:group.type,key:group.choices[0].key};}}
  else{const group=current.actions.find(item=>item.type==='HU')??current.actions.find(item=>item.type==='CHOW'||item.type==='PONG')??current.actions.find(item=>item.type==='PASS');if(group)input={type:group.type,key:group.choices[0].key};}
  if(input){hub.action(room,user,{...input,revision:current.revision,roundId:current.snapshot.roundId});moves++;break;}
 }}await wait();}
 assert.ok(moves>0);assert.deepEqual(issues,[]);assert.ok(room.state.settlement);const totals=room.state.players.map(player=>player.score);assert.equal(totals.reduce((a,b)=>a+b,0),0);
 const round=room.state.roundId;for(const [seat,user]of users.entries()){
  const list=service.store.data.records[user.id];assert.equal(list.length,1);assert.equal(list[0].source,'online');assert.equal(list[0].viewerSeat,seat);assert.equal(list[0].id,'online:'+round);
  assert.equal(frames[seat].at(-1).current.review.players[0].nickname,user.nickname);const same=reviewForSeat(list[0].result,seat);assert.deepEqual(JSON.parse(JSON.stringify(same)),frames[seat].at(-1).current.review);
 }
 const nextDealer=room.state.settlement.nextDealer;hub.control(room,users[0],'NEXT_ROUND');const nextStart=Date.now();while(room.state.phase!=='DISCARD'||room.barrier){if(Date.now()-nextStart>10000)throw Error('Next deal stalled '+room.state.phase+' '+room.error);await wait();}
 assert.equal(room.state.dealer,nextDealer);assert.equal(room.state.players[nextDealer].hand.length,14);assert.equal(room.state.players.length,4);assert.deepEqual(room.state.players.map(player=>player.score),totals);
 console.log(JSON.stringify({humans,bots:4-humans,moves,kind:service.store.data.records[users[0].id][0].result.kind,stages:[...new Set(frames[0].flatMap(frame=>frame.batches.flatMap(batch=>batch.events.map(event=>event.type))))]}));
});
