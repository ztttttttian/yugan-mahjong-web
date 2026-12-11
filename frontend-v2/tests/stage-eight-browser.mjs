import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { GAME_SAVE } from '../src/adapters/game-storage.js';

const sizes = [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];

export async function verifyStageEight({ call, evaluate, select, until, dimensions, delay, shot, output, encodeRecording }) {
  const exists = selector => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))');
  const inspect = () => evaluate("document.querySelector('[data-replay-canvas]')?.inspect?.()");
  const move = path => evaluate('location.hash = ' + JSON.stringify(path));
  const valid = process.env.REPLAY_FILE || resolve(output, '..', 'casual-authority.json');
  const record = JSON.parse(await readFile(valid, 'utf8'));
  const last = record.replay.actions.length;
  async function upload(path) {
    const { root } = await call('DOM.getDocument');
    const { nodeId } = await call('DOM.querySelector', { nodeId:root.nodeId, selector:'input[type=file]' });
    await call('DOM.setFileInputFiles', { nodeId, files:[path] });
  }
  async function value(selector, value, event = 'change') {
    await evaluate(`(() => { const control = document.querySelector(${JSON.stringify(selector)}); control.value = ${JSON.stringify(value)};
      control.dispatchEvent(new Event(${JSON.stringify(event)}, {bubbles:true})); })()`);
  }
  async function step(n) {
    await value('.review-timeline input[type=range]', n, 'input');
    if (!process.env.STATIC) await until(async () => (await inspect())?.snapshot.engineRevision === n);
  }
  async function snap(name, selector) {
    if (selector) await evaluate('document.querySelector(' + JSON.stringify(selector) + ').scrollIntoView({block:"start"})');
    await delay(360);
    await shot(name);
  }
  const before = await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`);
  await dimensions(1440,900);
  await until(() => exists('.home-rules[href="#/history"]'));
  await select('.home-rules[href="#/history"]');
  await until(() => exists('.history-empty'));
  await shot('history-empty');
  await upload(valid);
  await until(() => exists('.history-row[data-source=import]'), 28000);
  await snap('history-imported');
  await value('.history-filters select:nth-of-type(1)', 'casual');
  await snap('history-filtered');
  if (process.env.RECORD) await call('Page.startScreencast', { format:'jpeg', quality:83, maxWidth:1280, maxHeight:720, everyNthFrame:1 });
  await select('.history-row a');
  await until(() => exists('[data-replay-canvas] canvas'), 28000);
  await until(() => exists('.review-wall'));
  if (process.env.STATIC) { await step(Math.floor(last / 2)); await shot('production-replay'); return; }
  await until(async () => (await inspect())?.snapshot.engineRevision === 0);
  if (process.env.PROFILE_REPLAY) {
    await dimensions(1920,1080);
    await until(() => evaluate('innerWidth === 1920 && innerHeight === 1080'));
    await delay(250);
    const targets = [0.23, 0.72, 0.34, 0.91, 0.51, 0.13].map(fraction => Math.floor(last * fraction));
    const samples = await evaluate(`(async targets => {
      const range = document.querySelector('.review-timeline input[type=range]');
      const host = document.querySelector('[data-replay-canvas]');
      const samples = [];
      for (const target of targets) {
        const initial = host.inspect();
        const start = performance.now();
        range.value = target;
        range.dispatchEvent(new Event('input', { bubbles: true }));
        for (;;) {
          await new Promise(requestAnimationFrame);
          const state = host.inspect();
          if (state.frames > initial.frames && state.snapshot.engineRevision === target && !state.busy) {
            samples.push({ target, ms: performance.now() - start, draws: state.draws,
              triangles: state.triangles, textures: state.textures, geometries: state.geometries,
              canvasWidth: state.width, canvasHeight: state.height, pixelRatio: state.pixelRatio, graphics: state.graphics });
            break;
          }
          if (performance.now() - start > 3000) throw new Error('Replay frame did not reach ' + target);
        }
      }
      return samples;
    })(${JSON.stringify(targets)})`);
    await shot('replay-jump');
    await writeFile(join(output, 'replay-profile.json'), JSON.stringify({ width:1920, height:1080,
      browser:await call('Browser.getVersion'), actions:last, samples }, null, 2));
    return;
  }
  await shot('replay-start');
  await step(3);
  await snap('replay-opening', '.review-board');
  await step(Math.floor(last / 2));
  await snap('replay-middle', '.review-board');
  await step(last - 2);
  await snap('replay-late', '.review-board');
  await select('[aria-label="跳到终局"]');
  await until(async () => (await inspect()).snapshot.settled);
  assert.deepEqual((await inspect()).snapshot.players.map(player => player.score),record.result.players.map(player => player.score));
  await snap('replay-settlement', '.review-board');
  const trace = record.decisions.find(row => record.replay.actions[row.revision].type === 'DISCARD');
  await step(trace.revision + 1);
  await until(() => exists('.review-decision'));
  assert.equal(await exists('.review-decision details'), false);
  await snap('original-ai', '.review-board');
  await value('.review-inspector select', trace.seat);
  await until(() => exists('.review-decision details'));
  await snap('seat-perspective', '.review-board');
  await evaluate("Array.from(document.querySelectorAll('.review-decision button')).find(el => el.textContent.includes('赛后分析')).click()");
  await until(() => exists('.review-candidates button'));
  await snap('recalculated-candidates', '.review-candidates');
  await select('.review-candidates button');
  await until(async () => (await inspect()).hand.some(tile => tile.recommended));
  await evaluate("Array.from(document.querySelectorAll('.review-analysis button')).find(el => el.textContent.includes('在算法实验室继续分析')).click()");
  await until(() => evaluate("document.querySelector('.hand-lab option:checked')?.value === '-1'"));
  await snap('lab-replay-draft', '.hand-lab');
  await move('/history');
  await until(() => exists('.history-row a'));
  await select('.history-row a');
  await until(() => exists('.review-wall'));
  await step(trace.revision + 1);
  await value('.review-inspector select', 'all');
  await until(async () => (await inspect()).snapshot.revealed.slice(1).every(hand => hand.length > 0));
  await snap('replay-all-perspectives', '.review-board');
  const viewports = [];
  for (const [width,height] of sizes) {
    await dimensions(width,height);
    await delay(130);
    assert.equal(await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'),0);
    assert.ok(await evaluate(`(() => {
      const players = [...document.querySelectorAll('.review-players > .player')].map(el => el.getBoundingClientRect());
      return players.length === 4 && players.every((box, i) => !i || players[i-1].right <= box.left);
    })()`));
    viewports.push({width,height, wall:(await inspect()).wallTiles.length, models:(await inspect()).visibleModels});
    await snap('viewport-' + width + 'x' + height, '.review-board');
  }
  await dimensions(1440,900);
  await value('.review-inspector select', '0');
  await value('.review-analysis select', 'scores');
  await until(() => exists('.review-analysis canvas'));
  await snap('score-timeline', '.review-section .lab-chart-wrap');
  await value('.review-analysis select', 'shape');
  await until(() => exists('.review-analysis canvas'));
  await snap('shape-timeline', '.review-section .lab-chart-wrap');
  await value('.review-analysis select', 'wall');
  await snap('wall-timeline', '.review-section .lab-chart-wrap');
  await evaluate("Array.from(document.querySelectorAll('.review-analysis button')).find(el => el.textContent.includes('设为对照点')).click()");
  await step(30);
  await until(() => evaluate("document.querySelector('.review-comparison').textContent.includes('当前 · 第 30 步')"));
  await snap('state-comparison', '.review-comparison');
  await select('.review-markers button:nth-child(2)');
  await select('[aria-label="回到开局"]');
  await until(async () => (await inspect()).snapshot.engineRevision === 0);
  for (const speed of ['0.5','2','4']) {
    await value('.review-timeline select', speed);
    await select('[aria-label="播放"]');
    await until(async () => (await inspect()).snapshot.engineRevision > 0, 12000);
    await select('[aria-label="暂停"]');
    await select('[aria-label="回到开局"]');
    await until(async () => (await inspect()).snapshot.engineRevision === 0);
  }
  await select('[aria-label="下一步"]');
  await until(async () => (await inspect()).snapshot.engineRevision === 1);
  await select('[aria-label="上一步"]');
  await until(async () => (await inspect()).snapshot.engineRevision === 0);
  const downloadPath = resolve(output,'downloads');
  await call('Browser.setDownloadBehavior', { behavior:'allow', downloadPath });
  await evaluate(`Array.from(document.querySelectorAll('[aria-label="赛后棋谱导出"] button')).forEach(button => button.click())`);
  await until(async () => { try { return (await readdir(downloadPath)).filter(file=>!file.endsWith('.crdownload')).length >= 4; } catch { return false; } });
  await snap('replay-export', '[aria-label="赛后棋谱导出"]');
  if (process.env.RECORD) await encodeRecording('three-replay.mp4');
  await select('.review-page .history-close');
  await until(() => exists('.history-row'));
  assert.equal(await exists('[data-replay-canvas] canvas'),false);
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`), before);
  await move('/history');
  await select('.history-row-actions button:last-child');
  await until(() => exists('dialog[open]'));
  await evaluate("Array.from(document.querySelectorAll('dialog[open] button')).find(el => el.textContent.includes('确认删除')).click()");
  await until(() => exists('.history-empty'));
  await writeFile(join(output,'browser-results.json'),JSON.stringify({ viewports, steps:last, traces:record.decisions.length,
    downloads:await readdir(downloadPath), source:'经真实引擎自然终局的固定种子棋谱' },null,2));
}
