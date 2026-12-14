import engine from 'virtual:legacy-mahjong';
import { createGameStorage } from './game-storage.js';

export { engine };
const rawStorage = createGameStorage(engine.game, {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
}, { keepLegacyResults: false });
export const storage={...rawStorage,read(fallback){
 const saved=rawStorage.read(fallback);
 if(saved.state){try{saved.state=engine.game.adoptRules(saved.state);}catch{return {error:'当前存档无法升级，请先保留存档后重试。'};}}
 return saved;
}};
