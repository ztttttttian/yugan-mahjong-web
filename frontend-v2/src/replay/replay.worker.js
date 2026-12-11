import api from 'virtual:legacy-mahjong';
import { createReplayIndex, decisionAt, replaySnapshot, shapeSeries, stepPresentation } from './index.js';
import { roundReview } from '../adapters/round-review.js';
import { validDecisions } from './archive.js';

let index;
let record;
self.onmessage = ({ data }) => {
  const { id, type } = data;
  try {
    if (type === 'open') {
      record = data.record;
      let partial = false;
      try { index = createReplayIndex(api, record); }
      catch (error) {
        // An existing local save can prove its endpoint with its own checksum
        // even if earlier actions are unavailable. Imported files must replay fully.
        if (record.source !== 'local' || !record.final) throw error;
        const state = api.game.restore(record.final);
        if (!state.settlement || state.roundId !== record.roundId) throw error;
        const result = roundReview(state, api.buildView(state));
        partial = true;
        index = { rows: [{ step:0, revision: state.revision, wall: state.wall.length,
          scores: state.players.map(player => player.score), type:'SETTLE', events: [] }], landmarks: [],
          result, partial, stateAt: () => state, metrics: { checkpoints: 1, steps: 0 } };
      }
      self.postMessage({ id, result: { rows: index.rows, landmarks: index.landmarks, result: index.result,
        metrics: index.metrics, partial, publicRecord: { ...record, decisions: [...validDecisions(record).values()], result: index.result } } });
    } else if (type === 'step') {
      const started = performance.now();
      const view = replaySnapshot(api, index.stateAt(data.step), data.perspective);
      const animate = data.animate && data.perspective === 0 && data.step > 0;
      self.postMessage({ id, result: { view, elapsed: performance.now() - started,
        batches: animate ? stepPresentation(api, index, data.step) : [],
        decision: decisionAt(api, index, data.focus, !index.partial &&
          (data.perspective === 'all' || data.perspective === index.rows[data.focus]?.seat), data.analyze) } });
    } else if (type === 'shape') {
      self.postMessage({ id, result: shapeSeries(api, index, data.seat) });
    }
  } catch (error) { self.postMessage({ id, error: error.message }); }
};
