import { createSessionClock } from './session-clock.js';
import { gameOptions } from './game-storage.js';
import { project, presentationBatches } from './engine-presentation.js';
import { faceOfType, publicCard } from './public-events.js';
import { adviceInput } from './discard-advice.js';
import { roundReview } from './round-review.js';
import { trackedSession } from '../replay/tracked-session.js';

export function createLiveSession(api, initial, config) {
  const { game, buildView } = api;
  const clock = createSessionClock(config.timers);
  let options = gameOptions(config.options);
  let state = initial;
  let view;
  let session;
  let closed = false;
  let pendingTrace;
  let tracking = config.tracking?.roundId === initial.roundId && Array.isArray(config.tracking?.decisions)
    ? { ...config.tracking, decisions: [...config.tracking.decisions] } :
    { roundId: initial.roundId, startedAt: initial.revision === 0 ? Date.now() : null, decisions: [] };
  let archived;
  let manual = config.paused === true || initial.paused;
  const locks = new Set();
  if (manual) setHold('manual', true);

  function setHold(name, value) {
    if (value) locks.add(name);
    else locks.delete(name);
    clock.hold(name, value);
<<<<<<< Updated upstream
    if(locks.size)session?.cancelComputation?.();
=======
    if (locks.size) session?.cancelComputation?.();
>>>>>>> Stashed changes
  }
  function save() {
    try { config.save?.(state, options, manual, config.complete ? tracking : undefined); return true; }
    catch { config.error?.('无法保存牌局，请检查浏览器存储空间。'); return false; }
  }
  function publish() {
    const snapshot = project(state, view);
    const actions = [...view.groups].map(([type, items]) => ({ type, choices: items.map(({ key, label, cards }) =>
      ({ key, label, cards: cards.map(publicCard) })) }));
    const review = roundReview(state, view);
    config.update({ snapshot, revision: state.revision, phase: view.phase, status: view.status,
<<<<<<< Updated upstream
      waits:(view.waits||[]).map(w=>({type:w.type,face:faceOfType(w.type),label:w.type===33?'白板':w.label,base:w.candidates[0].base,patterns:[...new Set(w.candidates.map(c=>c.label))]})),
      paused: manual, actions, review, algorithm:options.algorithm, difficulty: options.difficulty, speed: options.speed, sorted: options.sorted });
=======
      paused: manual, actions, review, algorithm: options.algorithm, difficulty: options.difficulty, speed: options.speed, sorted: options.sorted });
>>>>>>> Stashed changes
  }
  function committed(next) {
    if (closed) return;
    const previous = state;
    state = next;
    if (previous.roundId !== next.roundId) tracking = { roundId: next.roundId, startedAt: Date.now(), decisions: [] };
<<<<<<< Updated upstream
    if (pendingTrace && next.actionLog[pendingTrace.revision]?.actionId === pendingTrace.actionId) { tracking.decisions.push(pendingTrace);config.decision?.(pendingTrace); }
=======
    if (pendingTrace && next.actionLog[pendingTrace.revision]?.actionId === pendingTrace.actionId) {
      tracking.decisions.push(pendingTrace); config.decision?.(pendingTrace);
    }
>>>>>>> Stashed changes
    if (next.settlement && config.complete && archived !== next.roundId) {
      archived = next.roundId;
      const endedAt = tracking.endedAt ?? (previous !== next && !previous.settlement ? Date.now() : null);
      tracking = { ...tracking, endedAt };
      try {
        Promise.resolve(config.complete(next, options, tracking)).catch(() => {
          archived = null;
          config.error?.('历史棋谱未能保存，请检查浏览器存储。');
        });
      } catch {
        archived = null;
        config.error?.('历史棋谱未能保存，请检查浏览器存储。');
      }
    }
    view = buildView(next, options.sorted);
    save();
    const final = project(next, view);
    if (!session || previous.roundId !== next.roundId) config.present('begin', final);
    else {
      // LocalSession may append forced passes after the user's action. Replay only
      // that accepted suffix into temporary states to recover real checkpoints.
      let cursor = previous;
      const frames = [];
      try {
        for (const action of next.actionLog.slice(previous.revision)) {
          const result = game.dispatch(cursor, action);
          if (!result.ok) throw Error(result.error);
          frames.push(presentationBatches(api, cursor, result.state, options));
          cursor = result.state;
        }
        if (cursor.revision !== next.revision || JSON.stringify(cursor) !== JSON.stringify(next)) throw Error('checkpoint');
        for (const [index, frame] of frames.entries()) {
          if (frame.batches.length) {
            for (const batch of frame.batches) config.present('batch', batch);
          } else if (frames.slice(index + 1).every(item => !item.batches.length)) {
            config.present('silent', frame.goal);
          }
        }
      } catch {
        config.present('sync', final);
      }
    }
    publish();
  }
<<<<<<< Updated upstream
  const Session = trackedSession(api, trace => { pendingTrace = trace; },config.aiClient?{client:config.aiClient}:{});
  session = new Session(initial, { algorithm:options.algorithm, difficulty: options.difficulty, speed: options.speed,
=======
  const Session = trackedSession(api, trace => { pendingTrace = trace; }, config.aiClient ? {client:config.aiClient} : {});
  session = new Session(initial, { algorithm: options.algorithm, difficulty: options.difficulty, speed: options.speed,
>>>>>>> Stashed changes
    animations: false, setTimer: clock.setTimer, clearTimer: clock.clearTimer, onChange: committed, onError: config.error });

  function reject(error) { return { ok: false, error }; }
  function receipt(result) { return result.ok ? { ok: true } : reject(result.error); }
  function available(revision) { return !closed && !manual && !locks.size && revision === state.revision; }
  function submit({ type, id, key, revision }) {
    if (!available(revision)) return reject('当前操作已失效，请使用最新牌局。');
    if (type === 'DISCARD') {
      const action = game.legalActions(state, 0).find(action => action.type === 'DISCARD' && action.tileId === id);
      return action ? receipt(session.send(game.makeAction(state, 'DISCARD', 0, action))) : reject('这张牌当前不可打出。');
    }
    const option = view.groups.get(type)?.find(item => item.key === key);
    return option ? receipt(session.send(option.action)) : reject('当前没有这个合法动作。');
  }
  function pause(value) {
    if (closed) return;
    manual = value;
    if (!manual && state.paused) session.control('RESUME');
    setHold('manual', manual);
    save();
    publish();
  }
  function sort(value) {
    if (closed || locks.size || manual) return;
    options = { ...options, sorted: value };
    view = buildView(state, options.sorted);
    save();
    const snapshot = project(state, view);
    // Same engine revision, no new game action. Use a plain visual checkpoint.
    config.present('sync', snapshot);
    publish();
  }
  return {
    submit, save, pause, sort, hold: setHold,
    nextRound() { if (!closed && view.ended && !manual && !locks.size) return receipt(session.control('NEXT_ROUND')); return reject('当前不能开下一局。'); },
    advice(revision) {
      if (!available(revision) || view.phase !== 'DISCARD' || !view.canDiscard) return null;
      return adviceInput(api.visibleAdviceView(state));
    },
    replayRecord() { return view.ended ? game.replayRecord(state) : null; },
    abandon() { if (!closed) config.abandon?.(state.roundId); },
    dispose() { closed = true; session.dispose(); clock.dispose(); },
  };
}
