import engine from 'virtual:legacy-mahjong';
import { createGameStorage } from './game-storage.js';

export { engine };
export const storage = createGameStorage(engine.game, {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
}, { keepLegacyResults: false });
