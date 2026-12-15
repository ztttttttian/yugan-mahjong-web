import assert from 'node:assert/strict';
import { writeFile, readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { GAME_SAVE } from '../src/adapters/game-storage.js';
import { recordKey } from '../src/lab/export.js';

const sizes = [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];
const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
export async function verifyStageSeven(browser) {
  const { call, evaluate, select, until, dimensions, delay, shot, output, encodeRecording } = browser;
  const exists = selector => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))');
  async function value(selector, next) {
    await evaluate(`(() => { const node = document.querySelector(${JSON.stringify(selector)});
      node.value = ${JSON.stringify(next)}; node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', {bubbles:true})); })()`);
  }
  async function module(name, target) {
    const selector = '[data-module="' + name + '"]';
    await until(() => exists(selector));
    await select(selector);
    await until(() => exists(target));
  }
  async function snap(name, selector) {
    if (selector) await evaluate('document.querySelector(' + JSON.stringify(selector) + ').scrollIntoView({block:"start"})');
    await delay(380);
    await shot(name);
  }
  await dimensions(1440, 900);
  const initial = JSON.stringify({ format:1, state:game.serialize(game.createGame({ seed:'lab-storage-isolation' })), options:{}, paused:true });
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)}, ${JSON.stringify(initial)})`);
  const before = await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`);
  await until(() => exists('.home-rules[href="#/algorithm"]'));
  if (process.env.RECORD) await call('Page.startScreencast', { format:'jpeg', quality:82, maxWidth:1280, maxHeight:720, everyNthFrame:1 });
  await select('.home-rules[href="#/algorithm"]');
  await until(() => exists('.lab-overview'));
  await shot('overview');
  if (process.env.STAGE_SEVEN_STATIC) {
    await module('discard', '.lab-run');
    await select('.lab-run');
    await until(() => exists('.lab-chart canvas'), 35000);
    assert.match(await evaluate('location.pathname'), /\/yugan-mahjong-web\//);
    await snap('static-discard', '.lab-results');
    return;
  }
  await select('.lab-flow li:nth-child(4) button');
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.lab-flow button[aria-pressed=true]')).map(node=>node.textContent.trim())"), ['4. 比较候选']);
  assert.match(await evaluate("document.querySelector('.lab-node').textContent"), /向听和进张/);
  assert.equal(await exists('.lab-node code'), false);
  await snap('algorithm-flow', '.lab-flow');
  await module('hu', '.lab-run');
  await select('.lab-run');
  await until(() => exists('.lab-proof'));
  await snap('hu-ordinary', '.lab-results');
  await value('.lab-form select', 2);
  await select('.lab-run');
  await until(() => exists('.lab-proof'));
  assert.match(await evaluate("document.querySelector('.lab-proof').textContent"), /七星十三烂/);
  await snap('hu-special', '.lab-results');
  await module('shape', '.lab-run');
  await select('.lab-run');
  await until(() => exists('.lab-effective canvas'));
  await snap('effective-tiles', '.lab-results');
  await module('discard', '.lab-run');
  await value('.lab-form select', 3);
  await select('.lab-hand button');
  await select('.lab-run');
  assert.ok(await exists('[role=alert]'));
  await select('button[aria-label="添加一条"]');
  await shot('hand-editor');
  await select('.lab-run');
  await until(() => exists('.lab-candidates button'));
  await select('.lab-candidates button:nth-child(2)');
  assert.equal(await evaluate("document.querySelector('.lab-candidates button:nth-child(2)').getAttribute('aria-pressed')"), 'true');
  await value('.lab-results select', 'value');
  await until(() => exists('.lab-results canvas'));
  await snap('discard-ranking', '.lab-results');
  const point = await evaluate("document.querySelector('.lab-chart').chartPoint(2)");
  await call('Input.dispatchMouseEvent', { type:'mouseMoved', ...point });
  await call('Input.dispatchMouseEvent', { type:'mousePressed', button:'left', clickCount:1, ...point });
  await call('Input.dispatchMouseEvent', { type:'mouseReleased', button:'left', clickCount:1, ...point });
  await until(() => evaluate("document.querySelector('.lab-candidates button:nth-child(3)').getAttribute('aria-pressed') === 'true'"));
  await evaluate("document.querySelector('.lab-results details').open = true");
  await snap('real-scoring', '.lab-results details');
  const viewports = [];
  for (const [width, height] of sizes) {
    await dimensions(width, height);
    await delay(130);
    const metrics = await evaluate(`({ horizontal: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      charts: document.querySelectorAll('.lab-chart canvas').length, close: getComputedStyle(document.querySelector('.lab-close')).position })`);
    assert.equal(metrics.horizontal, 0);
    assert.ok(metrics.charts >= 1);
    assert.equal(metrics.close, 'fixed');
    viewports.push({ width, height, ...metrics });
    await snap('viewport-' + width + 'x' + height, '.lab-heading');
  }
  await dimensions(1440, 900);
  await module('batch', '.batch-lab form');
  await until(() => evaluate("!document.querySelector('.lab-chart canvas')"));
  await shot('batch-parameters');
  await select('.batch-lab button[type=submit]');
  await until(() => exists('.lab-progress button'));
  await snap('batch-running', '.lab-progress');
  await select('.lab-progress button');
  await until(() => evaluate("document.querySelector('.lab-progress').textContent.includes('已暂停')"));
  const paused = await evaluate("document.querySelector('.lab-progress progress').value");
  await delay(300);
  assert.equal(await evaluate("document.querySelector('.lab-progress progress').value"), paused);
  await select('.lab-progress button');
  await until(() => evaluate("document.querySelector('.lab-progress progress').value > " + paused));
  await select('.lab-progress button:nth-child(2)');
  await until(() => evaluate("document.querySelector('.lab-progress').textContent.includes('已取消')"));
  assert.ok(await exists('.lab-results'));
  await value('.batch-lab input[type=number]', 4);
  await select('.batch-lab button[type=submit]');
  await until(() => evaluate("document.querySelector('.lab-progress').textContent.includes('已完成')"), 45000);
  const record = await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(recordKey)}))[0]`);
  assert.equal(record.summary.natural, 4);
  assert.equal(record.rows.length, 4);
  assert.equal(record.summary.strategies.challenge.players, 4);
  const downloadPath = resolve(output, 'downloads');
  await call('Browser.setDownloadBehavior', { behavior:'allow', downloadPath });
  await snap('batch-win-rates', '.lab-results');
  await value('.lab-result-control select', 'cumulative');
  await snap('batch-points', '.lab-chart-wrap');
  await select('.lab-chart-save');
  await value('.lab-result-control select', 'timing');
  await snap('batch-timing', '.lab-chart-wrap');
  const buttons = await evaluate(`(() => { const actions = [...document.querySelectorAll('.batch-lab .lab-results button')];
    for (const label of ['汇总 CSV','逐局 CSV','完整 JSON']) actions.find(node => node.textContent === label).click();
    return true; })()`);
  assert.ok(buttons);
  await until(async () => {
    try { return (await readdir(downloadPath)).filter(file=>!file.endsWith('.crdownload')).length >= 4; }
    catch { return false; }
  });
  const exported = (await readdir(downloadPath)).find(file=>file.endsWith('.json'));
  assert.deepEqual(JSON.parse(await readFile(join(downloadPath, exported), 'utf8')).summary, record.summary);
  await snap('data-export', '.lab-score-line');
  if (process.env.RECORD) await encodeRecording('algorithm-experiment.mp4');
  const archive = fileURLToPath(new URL('../evidence/stage-seven/mixed.json', import.meta.url));
  const { root } = await call('DOM.getDocument');
  const { nodeId } = await call('DOM.querySelector', { nodeId:root.nodeId, selector:'.lab-file input' });
  await call('DOM.setFileInputFiles', { nodeId, files:[archive] });
  await until(() => evaluate("document.querySelector('.lab-progress').textContent.includes('100 / 100')"));
  await value('.lab-result-control select', 'rate');
  await snap('mixed-100-rates', '.lab-results');
  await value('.lab-result-control select', 'cumulative');
  await snap('mixed-100-points', '.lab-chart-wrap');
  await select('.lab-chart-save');
  await module('performance', '.lab-content button.primary');
  assert.match(await evaluate("document.querySelector('.lab-content').innerText"), /同一牌局的四种决策/);
  await select('.lab-content button.primary');
  await until(() => evaluate("document.querySelectorAll('.lab-chart canvas').length >= 2"));
  await snap('performance', '.lab-results:has(.lab-result-columns)');
  await snap('performance-context', '.lab-teaching-grid');
  await select('.lab-close');
  await until(() => exists('.home-screen'));
  assert.equal(await evaluate("document.querySelectorAll('.lab-chart canvas').length"), 0);
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`), before);
  const imported = await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(recordKey)}))[0]`);
  assert.equal(imported.summary.natural, 100);
  await writeFile(join(output, 'browser-results.json'), JSON.stringify({ viewports, batch:record.summary, paused, imported:imported.summary.natural, downloads:await readdir(downloadPath) }, null, 2));
}
