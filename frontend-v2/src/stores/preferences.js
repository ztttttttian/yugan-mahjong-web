import { defineStore } from 'pinia';
import { difficulties, speeds } from '../adapters/configuration.js';
<<<<<<< Updated upstream
import {isAlgorithm} from '../ai/catalog.js';

const storageKey = 'lintable.v2.preferences';
const defaults = Object.freeze({
  algorithm:'rules', difficulty: 'casual', speed: 'normal', sorted: true, animations: true, seatStatus: true,
=======
import { isAlgorithm } from '../ai/catalog.js';

const storageKey = 'lintable.v2.preferences';
const defaults = Object.freeze({
  algorithm: 'rules', difficulty: 'casual', speed: 'normal', sorted: true, animations: true, seatStatus: true,
>>>>>>> Stashed changes
  hints: true, music: false, musicVolume: 35, sound: false, volume: 45, voice: false, voiceVolume: 65,
});

function read() {
  const result = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
    for (const [key, fallback] of Object.entries(defaults)) {
      if (typeof fallback === 'boolean' && typeof saved[key] === 'boolean') result[key] = saved[key];
      if (typeof fallback === 'number' && Number.isFinite(saved[key])) {
        result[key] = Math.round(Math.max(0, Math.min(100, saved[key])));
      }
    }
<<<<<<< Updated upstream
    if(isAlgorithm(saved.algorithm))result.algorithm=saved.algorithm;
=======
    if (isAlgorithm(saved.algorithm)) result.algorithm = saved.algorithm;
>>>>>>> Stashed changes
    if (difficulties.some(option => option.value === saved.difficulty)) result.difficulty = saved.difficulty;
    if (speeds.some(option => option.value === saved.speed)) result.speed = saved.speed;
  } catch {
    // Local preferences can be unavailable in private or restricted contexts.
  }
  return result;
}

export const usePreferences = defineStore('preferences', {
  state: () => ({
    ...read(),
    systemReduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }),
  getters: {
    motion: state => state.animations && !state.systemReduced,
<<<<<<< Updated upstream
    setup: ({ algorithm,difficulty, speed, sorted, animations }) => ({ algorithm,difficulty, speed, sorted, animations }),
=======
    setup: ({ algorithm, difficulty, speed, sorted, animations }) => ({ algorithm, difficulty, speed, sorted, animations }),
>>>>>>> Stashed changes
  },
  actions: {
    confirmSetup(draft) { this.$patch(draft); },
    restoreDefaults() { this.$patch(defaults); },
  },
});

export function connectPreferences(pinia) {
  const store = usePreferences(pinia);
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const sync = event => { store.systemReduced = event.matches; };
  const syncMotion = () => document.documentElement.toggleAttribute('data-reduced-motion', !store.motion);
  syncMotion();
  media.addEventListener('change', sync);
  const unsubscribe = store.$subscribe((_, state) => {
    syncMotion();
    try {
      const saved = Object.fromEntries(Object.keys(defaults).map(key => [key, state[key]]));
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      // The current session can still use its preferences.
    }
  }, { detached: true, flush: 'sync' });
  return () => {
    unsubscribe();
    media.removeEventListener('change', sync);
    document.documentElement.removeAttribute('data-reduced-motion');
  };
}
