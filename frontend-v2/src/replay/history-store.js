import { HISTORY } from '../adapters/game-storage.js';
import { seal } from './archive.js';

const dbName = 'lintable.v2.history';
const collection = 'rounds';
let connection;

function database() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(collection, { keyPath: 'id' });
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); connection = undefined; };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => { connection = undefined; throw error; });
  return connection;
}

async function transaction(mode, run) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(collection, mode);
    const pending = run(tx.objectStore(collection));
    tx.oncomplete = () => resolve(pending?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const history = {
  list: async () => (await transaction('readonly', store => store.getAll())).filter(row => !row.deleted),
  get: async id => {
    const value = await transaction('readonly', store => store.get(id));
    return value?.deleted ? null : value;
  },
  add: record => transaction('readwrite', store => {
    const read = store.get(record.id);
    read.onsuccess = () => { if (!read.result) store.add(record); };
  }),
  remove: id => transaction('readwrite', store => store.put({ id, deleted: true })),
  clear: () => transaction('readwrite', store => {
    const cursor = store.openCursor();
    cursor.onsuccess = () => {
      const current = cursor.result;
      if (!current) return;
      if (!current.value.deleted) current.update({ id: current.key, deleted: true });
      current.continue();
    };
  }),
};

export async function migrateResults(api, storage = localStorage) {
  let invalid = 0;
  const saved = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter(key => key?.startsWith(HISTORY));
  for (const key of saved) {
    let state;
    try { state = api.game.restore(storage.getItem(key)); if (!state.settlement) throw Error('unfinished'); }
    catch { invalid++; continue; }
    await history.add(seal(api, state));
  }
  return invalid;
}
