<<<<<<< Updated upstream
import {isAlgorithm} from '../ai/catalog.js';
=======
import { isAlgorithm } from '../ai/catalog.js';

>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
    algorithm:isAlgorithm(input.algorithm)?input.algorithm:'rules',
=======
    algorithm: isAlgorithm(input.algorithm) ? input.algorithm : 'rules',
>>>>>>> Stashed changes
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
