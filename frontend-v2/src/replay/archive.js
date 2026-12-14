<<<<<<< Updated upstream
import {isAlgorithm} from '../ai/catalog.js';
=======
import { isAlgorithm } from '../ai/catalog.js';
>>>>>>> Stashed changes
import { roundReview } from '../adapters/round-review.js';

export const format = 'lintable-mahjong-history';
export const version = 1;
export const engineVersion = 'v2-dragon-chow-ting-20261213';
export const maxBytes = 4 * 1024 * 1024;
const maxActions = 4200;
const knownActions = new Set(['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN','DRAW','SUPPLEMENT','DISCARD','RESPOND','HU','KONG',
  'REVEAL_FOUR','PAUSE','RESUME','NEXT_ROUND','ADOPT_DRAGON_RULES']);

export function seal(api, state, options = {}, tracking = {}) {
  if (!state.settlement) throw Error('本局尚未终局。');
  return {
    format, version, engineVersion, id: 'local:' + state.roundId, source: 'local',
<<<<<<< Updated upstream
    roundId: state.roundId, sessionId: state.sessionId, algorithm:options.algorithm??'rules', difficulty: options.difficulty ?? null,
=======
    roundId: state.roundId, sessionId: state.sessionId, algorithm: options.algorithm ?? 'rules', difficulty: options.difficulty ?? null,
>>>>>>> Stashed changes
    startedAt: tracking.startedAt ?? null, endedAt: tracking.endedAt ?? null,
    replay: api.game.replayRecord(state), final: api.game.serialize(state),
    result: roundReview(state, api.buildView(state)),
    decisions: (tracking.decisions ?? []).filter(trace => trace.roundId === state.roundId),
  };
}

export function checkReplay(record, terminalOnly = false) {
  if (record?.version !== 1 || typeof record.seed !== 'string' || !record.seed || record.seed.length > 160 ||
      typeof record.sessionId !== 'string' || !record.sessionId || record.sessionId.length > 180 ||
      !Array.isArray(record.names) || record.names.length !== 4 ||
      record.names.some(name => typeof name !== 'string' || name.length > 100) ||
      !Array.isArray(record.actions) || record.actions.length < 1 || record.actions.length > maxActions)
    throw Error('棋谱版本、座位或动作数量无效。');
  if (!terminalOnly && record.actions.some((action, revision) => !action || !knownActions.has(action.type) ||
    action.revision !== revision || typeof action.roundId !== 'string' ||
    (action.seat !== null && (!Number.isInteger(action.seat) || action.seat < 0 || action.seat > 3)) ||
    action.actionId !== action.roundId + ':a:' + revision + ':' + action.seat + ':' + action.type)) throw Error('动作类型、顺序或版本无效。');
  return record;
}

export function importEnvelope(input) {
  if (input?.format && (input.format !== format || input.version !== version)) throw Error('棋谱格式版本不支持。');
  const replay = checkReplay(input?.format === format ? input.replay : input);
  return {
    format, version, engineVersion: input?.engineVersion ?? null, id: 'import:' + crypto.randomUUID(),
    source: 'import', roundId: input?.format === format ? input.roundId : replay.actions.at(-1).roundId,
<<<<<<< Updated upstream
    sessionId: replay.sessionId, algorithm:isAlgorithm(input?.algorithm)?input.algorithm:'rules', difficulty: ['casual','challenge'].includes(input?.difficulty) ? input.difficulty : null,
=======
    sessionId: replay.sessionId, algorithm: isAlgorithm(input?.algorithm) ? input.algorithm : 'rules', difficulty: ['casual','challenge'].includes(input?.difficulty) ? input.difficulty : null,
>>>>>>> Stashed changes
    startedAt: Number.isFinite(input?.startedAt) ? input.startedAt : null, endedAt: Number.isFinite(input?.endedAt) ? input.endedAt : null,
    replay, final: typeof input?.final === 'string' ? input.final : null,
    decisions: input?.format === format && Array.isArray(input.decisions) ? input.decisions : [],
  };
}

export function validDecisions(record) {
  const selected = new Map();
  for (const trace of record.decisions ?? []) {
    if (!trace || !Number.isInteger(trace.revision) || !Number.isFinite(trace.algorithmMs) || trace.algorithmMs < 0 ||
        !['casual','challenge'].includes(trace.difficulty) || trace.roundId !== record.roundId || ![1,2,3].includes(trace.seat)) continue;
    const action = record.replay.actions[trace.revision];
    if (action?.actionId === trace.actionId && action.roundId === trace.roundId && action.seat === trace.seat && !action.automatic) {
      const { roundId, revision, actionId, seat, difficulty, algorithmMs } = trace;
<<<<<<< Updated upstream
      selected.set(revision, { roundId, revision, actionId, seat, difficulty, algorithmMs,...(isAlgorithm(trace.algorithm)?{algorithm:trace.algorithm,diagnostics:trace.diagnostics}: {}) });
=======
      const policy = isAlgorithm(trace.algorithm) ? { algorithm: trace.algorithm } : {};
      if (trace.diagnostics && policy.algorithm) {
        policy.diagnostics = Object.fromEntries(['ruleEvaluations','networkEvaluations','iterations','nodes','maxDepth','simulatedDraws','simulatedWins']
          .filter(key => Number.isSafeInteger(trace.diagnostics[key]) && trace.diagnostics[key] >= 0)
          .map(key => [key, trace.diagnostics[key]]));
      }
      selected.set(revision, { roundId, revision, actionId, seat, difficulty, algorithmMs, ...policy });
>>>>>>> Stashed changes
    }
  }
  return selected;
}
