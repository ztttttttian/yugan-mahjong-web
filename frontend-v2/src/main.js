import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from './App.vue';
import { connectPreferences, usePreferences } from './stores/preferences.js';
import { connectAudio } from './audio.js';
import {onlineTarget} from './online/deployment.js';
import './style.css';
import './ui.css';
import './launch.css';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/home' },
    { path: '/home', component: () => import('./views/HomeView.vue') },
    { path: '/setup', component: () => import('./views/SetupView.vue') },
    { path: '/login', component: () => import('./views/AccountView.vue') },
    { path: '/rooms', component: () => import('./views/RoomsView.vue') },
    { path: '/rooms/:code', component: () => import('./views/RoomsView.vue') },
    { path: '/online/:code', component: () => import('./views/OnlineGameView.vue') },
    { path: '/prototype', component: () => import('./views/TableView.vue') },
    { path: '/game', component: () => import('./views/GameView.vue') },
    { path: '/rules', component: () => import('./views/RulesView.vue') },
    { path: '/algorithm', component: () => import('./views/AlgorithmView.vue') },
    { path: '/history', component: () => import('./views/HistoryView.vue') },
    { path: '/review', component: () => import('./views/ReviewView.vue') },
    { path: '/tiles', component: () => import('./views/TilesView.vue') },
    { path: '/:rest(.*)', redirect: '/home' },
  ],
});
router.beforeEach(to=>{const target=onlineTarget(to.fullPath);if(!target)return true;location.assign(target);return false;});
const pinia = createPinia();
const app = createApp(App).use(pinia).use(router);
app.onUnmount(connectPreferences(pinia));
const audio = connectAudio(usePreferences(pinia), router);
app.provide('gameAudio', audio);
app.onUnmount(audio.dispose);
if (import.meta.env.DEV) document.getElementById('app').inspectAudio = audio.inspect;
app.mount('#app');
