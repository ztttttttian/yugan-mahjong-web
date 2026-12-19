<script setup>
import {computed,inject,nextTick,onMounted,onBeforeUnmount,ref,shallowRef,watch} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import {account,ensureAccount,request,roomEvents} from '../online/client.js';
import {usePreferences} from '../stores/preferences.js';
import {createTable} from '../game3d/table.js';
import {createTurnReminder} from '../adapters/turn-reminder.js';
import {faceUrl} from '../game3d/tiles.js';
import LiveHud from '../components/LiveHud.vue';
import GameResult from '../components/GameResult.vue';
import GameDialog from '../components/ui/GameDialog.vue';
import GameButton from '../components/ui/GameButton.vue';
import {history} from '../replay/history-store.js';
import {exportRound} from '../replay/export.js';
import '../online/online.css';
const route=useRoute(),router=useRouter(),preferences=usePreferences(),audio=inject('gameAudio'),code=String(route.params.code).toUpperCase();
const host=ref(null),current=shallowRef(null),visual=shallowRef(null),room=ref(null),busy=ref(false),suspended=ref(false),ready=ref(false),pending=ref(false),selected=ref(null),notice=ref(''),failure=ref(''),choice=ref(null),choiceDialog=ref(null),ting=ref(null),result=ref(null),exit=ref(null),skipping=ref(false);
const isHost=computed(()=>room.value?.host===account.user?.id),canPick=()=>Boolean(current.value?.snapshot.canDiscard&&ready.value&&!busy.value&&!suspended.value&&!pending.value&&!current.value.paused&&visual.value?.engineRevision===current.value.revision);
let table,close,disposed=false,lastKey='',ackKey='',shownResult=null,serverCurrent=null;
const sorted=ref(preferences.setup.sorted!==false);
const reminder=createTurnReminder({notify(roundId,revision){if(canPick()&&current.value.snapshot.roundId===roundId&&current.value.revision===revision)audio.turn(roundId,revision);},cancel:()=>audio.cancelTurn()});
watch([current,visual,busy,suspended,ready,pending,()=>preferences.voice,()=>preferences.voiceVolume],()=>{const data=current.value;reminder.update({roundId:data?.snapshot.roundId,revision:data?.revision,canDiscard:Boolean(data?.snapshot.canDiscard&&!data.review&&!disposed),blocked:!canPick()||!preferences.voice||!preferences.voiceVolume});},{flush:'post'});
function orderSnapshot(snapshot,order=serverCurrent?.handOrder){if(sorted.value||!order)return snapshot;const positions=new Map(order.map((id,index)=>[id,index]));return {...snapshot,own:[...snapshot.own].sort((a,b)=>(positions.get(a.id)??999)-(positions.get(b.id)??999))};}
function sort(){if(busy.value||!serverCurrent)return;sorted.value=!sorted.value;selected.value=null;table.clearSelection();current.value={...current.value,sorted:sorted.value,snapshot:orderSnapshot(serverCurrent.snapshot)};table.synchronize(current.value.snapshot);}

async function acknowledge(){await nextTick();if(disposed||busy.value||!current.value||current.value.paused)return;const data=current.value,key=data.snapshot.roundId+':'+data.revision;if(key===ackKey)return;ackKey=key;try{await request('rooms/'+code+'/ack',{method:'POST',body:{roundId:data.snapshot.roundId,revision:data.revision}});}catch(problem){ackKey='';notice.value=problem.message;}}
function update(data){
 if(disposed)return;room.value=data.room;ready.value=data.ready;const next=data.current,key=next.snapshot.roundId+':'+next.revision;
 serverCurrent=next;current.value={...next,sorted:sorted.value,snapshot:orderSnapshot(next.snapshot),canPause:data.room.host===account.user?.id};
 if(key===lastKey)return;const oldRound=lastKey.split(':').slice(0,-1).join(':');lastKey=key;selected.value=null;notice.value='';table.clearSelection();
 if(data.reset||oldRound!==next.snapshot.roundId){skipping.value=false;table.setMotion(preferences.motion,{playOpening:true});audio.begin(next.snapshot.roundId,next.revision===0||Boolean(oldRound));table.begin(current.value.snapshot);}
 else if(data.batches.length){for(const raw of data.batches){const batch={...raw,snapshot:orderSnapshot(raw.snapshot,next.handOrder)};if(!table.accept(batch))table.synchronize(batch.snapshot);}}
 else table.checkpoint(current.value.snapshot);
 if(next.paused)table.pause('remote');else table.resume('remote');
 if(!['DEALER_ROLL','OPEN_ROLL','DEAL','INITIAL'].includes(next.phase))skipping.value=false;
 void acknowledge();
}
watch([()=>preferences.motion,skipping],([motion,skip])=>table?.setMotion(motion&&!skip,{playOpening:!skip}));
function playing(status){busy.value=status.busy;suspended.value=status.suspended;if(!status.busy){void acknowledge();if(current.value?.review&&shownResult!==current.value.snapshot.roundId){shownResult=current.value.snapshot.roundId;audio.settle(current.value.review);nextTick(()=>{if(!disposed)result.value?.open();});}}}
async function send(action){if(pending.value||!current.value)return;pending.value=true;notice.value='';try{await request('rooms/'+code+'/action',{method:'POST',body:{...action,roundId:current.value.snapshot.roundId,revision:current.value.revision}});}catch(problem){notice.value=problem.message;}finally{pending.value=false;}}
function act(action){if(action.type==='DISCARD'){if(selected.value)void send({type:'DISCARD',id:selected.value});return;}if(action.choices?.length===1)void send({type:action.type,key:action.choices[0].key});else{choice.value=action;choiceDialog.value.open();}}
function selectChoice(item){const type=choice.value.type;choiceDialog.value.close();void send({type,key:item.key});}
async function control(type){if(!isHost.value)return;try{await request('rooms/'+code+'/control',{method:'POST',body:{type}});if(type==='NEXT_ROUND')result.value.close();}catch(problem){notice.value=problem.message;}}
function skip(){audio.cancelClips();skipping.value=true;table.setMotion(false,{playOpening:false});table.skip();void acknowledge();}
async function hint(){try{const data=await request('rooms/'+code+'/hint');table.highlight(data.tileId);notice.value='建议打 '+data.label;}catch(problem){notice.value=problem.message;}}
async function leave(){try{await request('rooms/'+code+'/leave',{method:'POST',body:{}});await router.replace('/rooms');}catch(problem){notice.value=problem.message;}}
async function exportReplay(){try{const record=await history.get('online:'+current.value.snapshot.roundId);if(!record)throw Error('棋谱正在保存，请稍后重试');exportRound(record,'json');}catch(problem){notice.value=problem.message;}}
function modal(name,open){if(open)table?.pause(name);else table?.resume(name);}
onMounted(async()=>{await ensureAccount();if(!account.user){router.replace({path:'/login',query:{next:route.fullPath}});return;}try{
 const initial=await request('rooms/'+code+'/game');if(disposed)return;
 table=createTable(host.value,{error:value=>{notice.value=value;},playing,canPick:canPick,discard:(card,snapshot)=>{if(canPick()&&snapshot.engineRevision===current.value.revision)void send({type:'DISCARD',id:card.id});},pick:card=>{selected.value=card?.id??null;},snapshot:value=>{visual.value=value;},clearFeedback(){},event:event=>audio.event(event),result:value=>{notice.value=value;}},{live:true});
 table.setMotion(preferences.motion,{playOpening:true});update(initial);
 if(import.meta.env.DEV)host.value.inspect=()=>current.value?table.inspect():null;
 close=roomEvents(code,{game:update,room:value=>{if(disposed)return;room.value=value;ready.value=value.readyToPlay;if(value.error)notice.value=value.error;},connected:()=>{notice.value='';},error:problem=>{notice.value=problem.message;}});
 }catch(problem){failure.value=problem.message;}});
onBeforeUnmount(()=>{disposed=true;reminder.dispose();close?.();table?.dispose();audio.cancelClips();});
</script>
<template>
 <main class="game online-game" aria-label="联机麻将牌桌">
  <div ref="host" class="scene" data-table-canvas></div>
  <div class="online-game-banner"><span>房间 {{code}} · {{room?.slots.filter(slot=>slot.human).length??0}} 位真人</span><button type="button" @click="exit.open()">离开牌局</button></div>
  <LiveHud v-if="current" :current="current" :visual="visual" :selected="selected" :busy="busy||pending" :ready="ready&&!suspended" :status="notice||(!ready?'等待其他牌桌完成当前动作':current.status)" :canHint="canPick()" :terminal="current.review" @action="act" @modal="modal" @skip="skip" @hint="hint" @pause="control(current.paused?'RESUME':'PAUSE')" @exit="exit.open()" @ting="ting.open()" @review="result.open()" @sort="sort"/>
  <div v-if="failure" class="scene-error" role="alert"><p>{{failure}}</p><RouterLink to="/rooms">返回联机牌局</RouterLink></div>
  <GameDialog ref="choiceDialog" title="选择组合" @open-change="modal('choice',$event)"><div class="online-choices"><button v-for="item in choice?.choices" :key="item.key" @click="selectChoice(item)"><span>{{item.label}}</span><img v-for="card in item.cards" :key="card.id" :src="faceUrl(card.face)" alt="麻将牌"></button></div></GameDialog>
  <GameDialog ref="ting" title="可以胡的牌" @open-change="modal('ting',$event)"><div class="network-ting"><figure v-for="card in current?.waits" :key="card.type"><img :src="faceUrl(card.face)" :alt="card.label"><figcaption>{{card.label}} · {{card.base}}分</figcaption></figure></div></GameDialog>
  <GameResult ref="result" :review="current?.review" :readonly="!isHost" replay-tools @open-change="modal('result',$event)" @next="control('NEXT_ROUND')" @leave="exit.open()" @export="exportReplay" @replay="router.push('/history')"/>
  <GameDialog ref="exit" title="离开联机牌局？" @open-change="modal('exit',$event)"><p>离开后，你的席位将由人机接管。已结束的牌局会保存在账号棋谱中。</p><div class="dialog-actions"><GameButton @click="exit.close()">继续玩</GameButton><GameButton variant="primary" @click="leave">确认离开</GameButton></div></GameDialog>
 </main>
</template>
