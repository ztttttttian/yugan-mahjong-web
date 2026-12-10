import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from './App.vue';
import { connectPreferences } from './stores/preferences.js';
import './style.css';
import './ui.css';
import './launch.css';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/home' },
    { path: '/home', component: () => import('./views/HomeView.vue') },
    { path: '/setup', component: () => import('./views/SetupView.vue') },
    { path: '/prototype', component: () => import('./views/TableView.vue') },
    { path: '/game', component: () => import('./views/GameView.vue') },
    { path: '/rules', component: () => import('./views/RulesView.vue') },
    { path: '/algorithm', component: () => import('./views/AlgorithmView.vue') },
    { path: '/tiles', component: () => import('./views/TilesView.vue') },
    { path: '/:rest(.*)', redirect: '/home' },
  ],
});
const pinia = createPinia();
const app = createApp(App).use(pinia).use(router);
app.onUnmount(connectPreferences(pinia));
app.mount('#app');
