import api from 'virtual:legacy-mahjong';
import { analyze, benchmark } from './analysis.js';
import { buildVersion, playRound, scenario, settings, summarize } from './batch.js';

let job;
function report(status) {
  self.postMessage({ id: job.id, type: 'batch', status, config: job.config, version: buildVersion,
    rules: api.RULES, elapsedMs: job.runningMs, wallClockMs: performance.now() - job.startedAt, rows: job.rows,
    ...(status === 'running' ? {} : { summary: summarize(job.rows) }),
    environment: { runtime: self.navigator.userAgent, hardwareConcurrency: self.navigator.hardwareConcurrency } });
}
function next(active) {
  if (job !== active || active.status !== 'running') return;
  const setup = scenario(active.config, active.rows.length);
  const start = performance.now();
  try { active.rows.push(playRound(api, setup)); }
  catch (error) { active.rows.push({ ...setup, status: 'error', error: error.message }); }
  active.runningMs += performance.now() - start;
  if (active.rows.length === active.config.rounds) {
    active.status = 'finished';
    report(active.status);
    return;
  }
  if (performance.now() - active.lastUpdate >= 290) {
    active.lastUpdate = performance.now();
    report('running');
  }
  setTimeout(() => next(active), 0);
}
self.onmessage = ({ data: { id, type, config, draft, mode } }) => {
  try {
    if (type === 'analyze' || type === 'benchmark') {
      self.postMessage({ id, type, result: type === 'analyze' ? analyze(api, draft, mode) : benchmark(api) });
    } else if (type === 'start') {
      job = { id, config: settings(config), rows: [], status: 'running', lastUpdate: 0, runningMs: 0, startedAt: performance.now() };
      report('running');
      const active = job;
      setTimeout(() => next(active), 0);
    } else if (job?.id === id && (job.status === 'running' || job.status === 'paused')) {
      const previous = job.status;
      if (type === 'resume' && previous === 'paused') {
        const active = job;
        job.status = 'running'; report(job.status); setTimeout(() => next(active), 0);
      }
      if (type === 'pause' && previous === 'running') { job.status = 'paused'; report(job.status); }
      if (type === 'cancel') { job.status = 'cancelled'; report(job.status); }
    }
  } catch (error) { self.postMessage({ id, type: 'error', error: error.message }); }
};
