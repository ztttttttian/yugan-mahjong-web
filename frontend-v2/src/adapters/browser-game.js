import engine from 'virtual:legacy-mahjong';
import { createSessionStorage } from './game-storage.js';

export { engine };
const store = createSessionStorage(engine.game, {
  get length() { return localStorage.length; },
  key: index => localStorage.key(index),
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
});

export const storage = {
  ...store,
  migrate(fallback) {
    const migrate = () => store.migrate(fallback);
    return navigator.locks ? navigator.locks.request('lintable:migrate', migrate) : migrate();
  },
  async claim(id) {
    if (!navigator.locks) return () => {};
    return new Promise((resolve, reject) => {
      navigator.locks.request('lintable:session:' + id, { ifAvailable: true }, lock => {
        if (!lock) { resolve(null); return; }
        return new Promise(release => resolve(release));
      }).catch(reject);
    });
  },
  async remove(id, fallback) {
    const release = await this.claim(id);
    if (!release) throw Error('此对局正在另一个标签页使用。');
    try {
      try { await this.migrate(fallback); }
      catch { /* The target checks whether its migration is complete. */ }
      store.open(id)?.remove();
    } finally { release(); }
  },
};
