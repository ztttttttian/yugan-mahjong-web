import { isAlgorithm } from '../ai/catalog.js';

export const GAME_SAVE = 'lintable.v2.game';
export const LEGACY_SAVE = 'yugan.web.game.v2';
export const HISTORY = 'lintable.v2.result.';
const LEGACY_IMPORTED = 'lintable.v2.legacy-imported';
const difficulties = ['casual', 'challenge'];
const speeds = ['fast', 'normal', 'relaxed'];

function legacyVersion(serialized) {
  if (!serialized) return null;
  try {
    const { checksum } = JSON.parse(serialized);
    return Number.isInteger(checksum) ? String(checksum) : null;
  } catch {
    return null;
  }
}

export function gameOptions(input = {}) {
  return {
    algorithm: isAlgorithm(input.algorithm) ? input.algorithm : 'rules',
    difficulty: difficulties.includes(input.difficulty) ? input.difficulty : 'casual',
    speed: speeds.includes(input.speed) ? input.speed : 'normal',
    sorted: input.sorted !== false,
  };
}

export function createGameStorage(game, storage, { keepLegacyResults = true } = {}) {
  function read(fallback) {
    try {
      const native = storage.getItem(GAME_SAVE);
      if (native !== null) {
        const envelope = JSON.parse(native);
        if (envelope.format !== 1 || typeof envelope.state !== 'string') throw Error('存档格式不兼容');
        return { state: game.restore(envelope.state), options: gameOptions(envelope.options), paused: envelope.paused === true,
          tracking: envelope.tracking };
      }
      const legacy = storage.getItem(LEGACY_SAVE);
      if (!legacy) return {};
      const version = legacyVersion(legacy);
      if (version && storage.getItem(LEGACY_IMPORTED) === version) return {};
      return { state: game.restore(legacy), options: gameOptions(fallback), imported: true };
    } catch {
      return { error: '存档损坏或无法读取。你可以在开局设置中确认新建一局。' };
    }
  }
  function write(state, options, paused = false, tracking) {
    const serialized = game.serialize(state);
    if (state.settlement && keepLegacyResults) {
      const key = HISTORY + state.roundId;
      if (storage.getItem(key) === null) storage.setItem(key, serialized);
    }
    const version = legacyVersion(storage.getItem(LEGACY_SAVE));
    if (version && storage.getItem(LEGACY_IMPORTED) !== version) storage.setItem(LEGACY_IMPORTED, version);
    storage.setItem(GAME_SAVE, JSON.stringify({ format: 1, state: serialized, options: gameOptions(options), paused, tracking }));
  }
  function abandon(roundId) {
    const stored = storage.getItem(GAME_SAVE);
    if (!stored) return;
    const payload = JSON.parse(stored);
    if (game.restore(payload.state).roundId === roundId) storage.removeItem(GAME_SAVE);
  }
  return { read, write, abandon };
}

export const SESSION_SAVE = 'lintable.v2.session.';
const MIGRATED = 'lintable.v2.migrated.';

export function createSessionStorage(game, storage) {
  const legacy = createGameStorage(game, storage);
  const keyFor = id => SESSION_SAVE + id;

  function decode(id, raw) {
    const { format, state: serialized, createdAt, savedAt, options, paused, tracking } = JSON.parse(raw);
    if (format !== 2 || !Number.isFinite(createdAt) || !Number.isFinite(savedAt)) throw Error('Invalid save');
    const state = game.restore(serialized);
    if (state.sessionId !== id) throw Error('Invalid session ID');
    return { id, state, createdAt, savedAt, options: gameOptions(options), paused: paused === true, tracking };
  }

  function persist(state, options, paused, tracking, createdAt, savedAt = Date.now()) {
    storage.setItem(keyFor(state.sessionId), JSON.stringify({
      format: 2, createdAt, savedAt, state: game.serialize(state), options: gameOptions(options), paused, tracking,
    }));
  }

  function migrate(fallback) {
    const saved = legacy.read(fallback);
    if (saved.error) throw Error(saved.error);
    if (!saved.state) return;
    const id = saved.state.sessionId;
    const marker = MIGRATED + id;
    if (storage.getItem(marker) !== null) return;
    const now = Date.now();
    if (storage.getItem(keyFor(id)) === null) {
      persist(saved.state, saved.options, saved.paused, saved.tracking, now, now);
    }
    storage.setItem(marker, '1');
  }

  function list() {
    const saves = [];
    let invalid = 0;
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) {
      if (!key?.startsWith(SESSION_SAVE)) continue;
      try {
        const raw = storage.getItem(key);
        if (raw !== null) saves.push(decode(key.slice(SESSION_SAVE.length), raw));
      } catch { invalid++; }
    }
    saves.sort((a, b) => b.savedAt - a.savedAt || a.id.localeCompare(b.id));
    return { saves, invalid };
  }

  function open(id) {
    const key = keyFor(id);
    let expected = storage.getItem(key);
    if (expected === null) return null;
    const saved = decode(id, expected);
    function check() {
      if (storage.getItem(key) !== expected || expected === null) {
        throw Error('此存档已在其他标签页更新或删除。请返回首页重新选择。');
      }
    }
    return {
      saved,
      write(state, options, paused, tracking) {
        check();
        if (state.sessionId !== id) throw Error('Invalid session ID');
        persist(state, options, paused, tracking, saved.createdAt);
        expected = storage.getItem(key);
      },
      remove() {
        check();
        if (storage.getItem(MIGRATED + id) === null && legacy.read().state?.sessionId === id) {
          storage.setItem(MIGRATED + id, '1');
        }
        storage.removeItem(key);
        expected = null;
      },
      read() { return decode(id, expected); },
    };
  }

  return {
    list, migrate, open,
    create(state, options) {
      if (storage.getItem(keyFor(state.sessionId)) !== null) throw Error('Session already exists');
      persist(state, options, false, undefined, Date.now());
      return state.sessionId;
    },
  };
}
