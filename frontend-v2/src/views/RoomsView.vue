<script setup>
import {computed,onMounted,onBeforeUnmount,reactive,ref} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import {account,ensureAccount,request,roomEvents} from '../online/client.js';
import {algorithms} from '../ai/catalog.js';
import {usePreferences} from '../stores/preferences.js';
import CloseButton from '../components/ui/CloseButton.vue';
import GameButton from '../components/ui/GameButton.vue';
import '../online/online.css';
const route=useRoute(),router=useRouter(),preferences=usePreferences(),room=ref(null),mine=ref([]),code=ref(String(route.query.join??'')),error=ref(''),pending=ref(false),copied=ref(false);
const draft=reactive({...preferences.setup,humans:2,name:'好友牌局'}),host=computed(()=>room.value?.host===account.user?.id),me=computed(()=>room.value?.slots.find(slot=>slot.userId===account.user?.id)),canStart=computed(()=>room.value&&room.value.slots.filter(slot=>slot.human).length===room.value.humans&&room.value.slots.filter(slot=>slot.human).every(slot=>slot.ready));let close,disposed=false;
async function task(run){if(pending.value)return;pending.value=true;error.value='';try{await run();}catch(problem){error.value=problem.message;}finally{pending.value=false;}}
function connect(value){if(disposed)return;room.value=value;close?.();close=roomEvents(value.code,{room:update=>{if(disposed)return;room.value=update;if(update.status==='playing')router.replace('/online/'+update.code);},connected:()=>{error.value='';},error:problem=>{error.value=problem.message;}});}
function join(){return task(async()=>{const value=code.value.trim().toUpperCase();if(!/^[2-9A-HJ-NP-Z]{6}$/.test(value))throw Error('请输入6位房间号');const data=await request('rooms/'+value+'/join',{method:'POST',body:{}});await router.replace('/rooms/'+data.room.code);});}
function create(){return task(async()=>{const data=await request('rooms',{method:'POST',body:{...draft}});await router.replace('/rooms/'+data.room.code);});}
function ready(){return task(async()=>{const data=await request('rooms/'+room.value.code+'/ready',{method:'POST',body:{ready:!me.value.ready}});room.value=data.room;});}
function start(){return task(async()=>{await request('rooms/'+room.value.code+'/start',{method:'POST',body:{}});await router.replace('/online/'+room.value.code);});}
function leave(){return task(async()=>{await request('rooms/'+room.value.code+'/leave',{method:'POST',body:{}});close?.();room.value=null;await router.replace('/rooms');mine.value=(await request('rooms')).rooms;});}
async function copy(){try{await navigator.clipboard.writeText(location.origin+location.pathname+'#/rooms/'+room.value.code);copied.value=true;}catch{copied.value=false;error.value='请把房间号 '+room.value.code+' 发给好友';}}
onMounted(async()=>{await ensureAccount();if(account.available===false){router.replace('/login');return;}if(!account.user){router.replace({path:'/login',query:{next:route.fullPath}});return;}await task(async()=>{mine.value=(await request('rooms')).rooms;if(route.params.code){const value=String(route.params.code).toUpperCase();let data;try{data=await request('rooms/'+value);}catch(problem){if(problem.status!==403)throw problem;data=await request('rooms/'+value+'/join',{method:'POST',body:{}});}connect(data.room);if(data.room.status==='playing')router.replace('/online/'+value);}});});
onBeforeUnmount(()=>{disposed=true;close?.();});
</script>
<template>
 <main class="online-page"><CloseButton class="online-close" to="/home"/>
  <section class="rooms-shell" data-enter-content>
   <header class="rooms-heading"><div><span class="site-label">临桌 · 余干麻将</span><h1 data-page-title tabindex="-1">{{room?'好友已入席':'联机牌局'}}</h1><p>{{account.user?.nickname}}，每桌始终四位，真人与人机可以搭配。</p></div><GameButton to="/login">我的账号</GameButton></header>
   <p v-if="error" class="online-error" role="alert">{{error}}</p>
   <section v-if="room" class="room-waiting" data-room-lobby>
    <div class="room-code"><div><span>{{room.name}}</span><strong data-room-code>{{room.code}}</strong><small>{{room.humans}} 位真人 · {{4-room.humans}} 位人机</small></div><GameButton @click="copy">{{copied?'邀请链接已复制':'邀请好友'}}</GameButton></div>
    <div class="room-seats"><article v-for="slot in room.slots" :key="slot.seat" :data-seat="slot.seat"><span>第 {{slot.seat+1}} 席</span><strong>{{slot.human?slot.nickname:slot.seat<room.humans?'等待好友':'人机'}}</strong><small>{{slot.human?(slot.ready?'已准备':'未准备'):slot.seat<room.humans?'等待加入':'自动配合牌局'}}</small><b v-if="slot.userId===room.host">房主</b></article></div>
    <div class="room-actions"><GameButton :disabled="pending" @click="leave">离开房间</GameButton><GameButton v-if="!host" variant="primary" :disabled="pending" @click="ready">{{me?.ready?'取消准备':'准备'}}</GameButton><GameButton v-else variant="primary" :disabled="pending||!canStart" @click="start">开始牌局</GameButton></div>
    <p class="ui-note">好友在各自设备登录后输入房间号，全部真人准备好后由房主开局。</p>
   </section>
   <div v-else class="rooms-forms">
    <form class="online-form" @submit.prevent="create"><h2>创建房间</h2><label>房间名称<input v-model.trim="draft.name" maxlength="30" required></label><label>真人席位<select v-model.number="draft.humans" name="humans"><option v-for="count in 4" :key="count" :value="count">{{count}} 位真人 + {{4-count}} 位人机</option></select></label><label v-if="draft.humans<4">电脑算法<select v-model="draft.algorithm" name="algorithm"><option v-for="algorithm in algorithms" :key="algorithm.value" :value="algorithm.value">{{algorithm.label}}</option></select></label><label v-if="draft.humans<4">电脑打法<select v-model="draft.difficulty"><option value="casual">休闲</option><option value="challenge">挑战</option></select></label><label>出牌节奏<select v-model="draft.speed" name="speed"><option value="fast">快</option><option value="normal">适中</option><option value="relaxed">慢</option></select></label><GameButton variant="primary" type="submit" :disabled="pending">创建房间</GameButton></form>
    <section class="online-form"><form @submit.prevent="join"><h2>加入好友</h2><label>房间号<input v-model="code" name="room-code" required minlength="6" maxlength="6" autocomplete="off" placeholder="输入6位房间号"></label><GameButton type="submit" :disabled="pending">加入房间</GameButton></form><section v-if="mine.length" class="my-rooms"><h3>我的牌局</h3><GameButton v-for="item in mine" :key="item.code" :to="item.status==='playing'?'/online/'+item.code:'/rooms/'+item.code">{{item.name}} · {{item.code}}</GameButton></section></section>
   </div>
  </section>
 </main>
</template>
