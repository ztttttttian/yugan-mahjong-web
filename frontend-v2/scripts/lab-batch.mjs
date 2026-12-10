import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { cpus } from 'node:os';
import { buildVersion, settings, scenario, playRound, summarize } from '../src/lab/batch.js';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const [mode = 'mixed', count = '100', seed = 'stage-seven-fixed', output = 'evidence/stage-seven/' + mode + '.json'] = process.argv.slice(2);
const config = settings({ name: '第七阶段策略对照', mode, rounds: Number(count), seed });
const start = performance.now();
const rows = [];
for (let i = 0; i < config.rounds; i++) {
  const setup = scenario(config, i);
  try { rows.push(playRound(api, setup)); }
  catch (error) { rows.push({ ...setup, status: 'error', error: error.message }); }
  if ((i + 1) % 10 === 0) console.log(mode, i + 1, '/', config.rounds);
}
const record = { id: ['node', config.mode, config.seed, config.rounds].join('-'), config,
  version: process.env.LAB_VERSION || buildVersion, status: 'finished',
  environment: { runtime: process.version, cpu: cpus()[0]?.model, platform: process.platform }, rules: api.RULES,
  elapsedMs: performance.now() - start, rows, summary: summarize(rows) };
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(record));
console.log(JSON.stringify({ mode, elapsedMs: record.elapsedMs, wins: record.summary.wins, draws: record.summary.draws, errors: record.summary.errors }));
