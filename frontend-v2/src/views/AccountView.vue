<script setup>
import {onMounted,reactive,ref} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import {account,ensureAccount,signIn,signOut} from '../online/client.js';
import CloseButton from '../components/ui/CloseButton.vue';
import GameButton from '../components/ui/GameButton.vue';
import '../online/online.css';
const route=useRoute(),router=useRouter(),mode=ref('login'),pending=ref(false),error=ref(''),form=reactive({username:'',nickname:'',password:''});
const target=()=>typeof route.query.next==='string'&&route.query.next.startsWith('/')&&!route.query.next.startsWith('//')?route.query.next:'/rooms';
onMounted(ensureAccount);
async function submit(){if(pending.value)return;pending.value=true;error.value='';try{await signIn(mode.value,{...form});form.password='';await router.replace(target());}catch(problem){error.value=problem.message;}finally{pending.value=false;}}
async function logout(){pending.value=true;try{await signOut();form.password='';}catch(problem){error.value=problem.message;}finally{pending.value=false;}}
</script>
<template>
 <main class="online-page account-page"><CloseButton class="online-close" to="/home"/>
  <section class="account-shell" data-enter-content>
   <aside class="online-intro"><span class="site-label">临桌 · 余干麻将</span><h1 data-page-title tabindex="-1">{{account.user?'我的账号':'登录 / 注册'}}</h1><p>用自己的账号入座，和好友共享一张牌桌。每桌四席，空位交给电脑。</p></aside>
   <section v-if="account.user" class="account-form" data-account-profile><h2>{{account.user.nickname}}</h2><p>账号 {{account.user.username}}</p><GameButton to="/rooms" variant="primary">进入联机牌局</GameButton><GameButton :disabled="pending" @click="logout">退出登录</GameButton></section>
   <section v-else-if="account.available===false" class="account-form" data-online-unavailable><h2>账号服务尚未接入</h2><p>此网址暂未连接账号和联机服务，注册和联机暂不可用。单机对局与本机棋谱仍可使用。</p><GameButton to="/home" variant="primary">返回首页</GameButton></section>
   <form v-else class="account-form" @submit.prevent="submit" data-account-form>
    <div class="online-tabs" role="group" aria-label="账号操作"><button type="button" :aria-pressed="mode==='login'" @click="mode='login';error=''">登录</button><button type="button" :aria-pressed="mode==='register'" @click="mode='register';error=''">注册</button></div>
    <label>账号<input v-model.trim="form.username" name="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]{3,24}" autocomplete="username" placeholder="3—24位字母、数字或下划线"></label>
    <label v-if="mode==='register'">牌桌昵称<input v-model.trim="form.nickname" name="nickname" required maxlength="16" autocomplete="nickname" placeholder="好友在牌桌上看到的名字"></label>
    <label>密码<input v-model="form.password" name="password" type="password" required minlength="8" maxlength="128" :autocomplete="mode==='register'?'new-password':'current-password'" placeholder="至少8位"></label>
    <GameButton variant="primary" type="submit" :disabled="pending">{{pending?'正在处理…':mode==='register'?'注册并登录':'登录'}}</GameButton>
   </form>
   <p v-if="error" class="online-error" role="alert">{{error}}</p>
  </section>
 </main>
</template>
