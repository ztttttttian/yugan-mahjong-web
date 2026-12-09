import engine from 'virtual:legacy-mahjong';
import { analyzeDiscards } from './discard-advice.js';

self.onmessage = ({ data: { id, input, queuedAt } }) => {
  const schedulingMs = Math.max(0, performance.timeOrigin + performance.now() - queuedAt);
  try {
    self.postMessage({ id, result: { ...analyzeDiscards(input, engine.rank), schedulingMs } });
  } catch {
    self.postMessage({ id, error: true });
  }
};
