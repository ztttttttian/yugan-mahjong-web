import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createGameStorage, GAME_SAVE } from '../src/adapters/game-storage.js';

const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
const { act, fixture, discardHistory } = require('../../tests/helpers.js');
const dimensionsList = [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];
const melds = Array.from({ length: 4 }, (_, seat) => Array.from({ length: 3 }, (_, index) => {
  const type = seat * 5 + index;
  return { seat, kind: index === 2 ? 'EXPOSED_KONG' : 'PONG', types: Array(index === 2 ? 4 : 3).fill(type) };
})).flat();

export async function verifyStageSix(browser) {
  const { call, evaluate, inspect, select, shot, dimensions, until, tableReady, delay, output, encodeRecording } = browser;
  const move = path => evaluate('location.hash = ' + JSON.stringify(path));
  async function mount(state, paused = true) {
    await move('/home');
    await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
    let saved;
    createGameStorage(game, { getItem: () => null, setItem(key, value) {
      if (key === GAME_SAVE) saved = value;
    } }).write(state, { speed: 'fast' }, paused);
    await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)}, ${JSON.stringify(saved)})`);
    await move('/game');
    await until(tableReady, 25000);
    await until(async () => !(await inspect()).busy);
  }
  const dense = fixture({ melds });
  await mount(dense);
  if (process.env.BEFORE_WALL) {
    await shot('layout-before');
    const info = await inspect();
    await writeFile(join(output, 'layout-before.json'), JSON.stringify({ remaining: info.snapshot.remaining, displayed: info.snapshot.wall }));
    return;
  }
  const checks = [];
  for (const [width, height] of dimensionsList) {
    await dimensions(width, height);
    await until(async () => (await inspect()).width === width);
    const info = await inspect();
    checkWall(info);
    assert.equal(info.movingModels, 0);
    assert.equal(await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0);
    checks.push({ width, height, frames: info.frames, models: info.visibleModels, wall: info.wallTiles.length,
      draws: info.draws, triangles: info.triangles, renderMs: info.renderMs, textures: info.textures, geometries: info.geometries,
      handBottom: height - Math.max(...info.hand.map(tile => tile.bottom)) });
    await shot('layout-' + width + 'x' + height);
  }
  for (const remaining of [64, 17, 3]) {
    const state = discardHistory(82 - remaining);
    assert.equal(state.wall.length, remaining);
    await mount(state);
    checkWall(await inspect());
    await shot('wall-' + remaining);
  }
  await dimensions(1440, 900);
  const initial = game.createGame({ seed: 'stage-six-opening' });
  const opened = act(act(initial, 'ROLL_DEALER', null), 'ROLL_OPEN', null);
  await mount(opened, true);
  const startedAt = performance.now();
  await select('[aria-label="继续游戏"]');
  await until(async () => {
    const info = await inspect();
    return info?.busy && info.feedback.some(event => event.type === 'STACK');
  }, 22000);
  await shot('wall-opening');
  const firstFrame = await inspect();
  const sampleStarted = performance.now();
  const dealSamples = [];
  await until(async () => {
    const info = await inspect();
    dealSamples.push(info.wallTiles.filter(tile => tile.visible).length);
    return info.snapshot.bao && !info.busy;
  }, 22000);
  const lastFrame = await inspect();
  const sampleMs = performance.now() - sampleStarted;
  const opening = { graphics: lastFrame.graphics, renderMs: lastFrame.renderMs, frames: lastFrame.frames - firstFrame.frames,
    elapsedMs: sampleMs, fps: (lastFrame.frames - firstFrame.frames) * 1000 / sampleMs,
    readyMs: performance.now() - startedAt, visibleDuringDeal: [...new Set(dealSamples)],
    ...Object.fromEntries(['draws','triangles','textures','geometries','visibleModels','framesSampled','averageFrameMs','medianFrameMs','p95FrameMs','pixelRatio'].map(key => [key,lastFrame[key]])),
    jsHeapBytes: await evaluate('performance.memory?.usedJSHeapSize') };
  checkWall(lastFrame);
  await writeFile(join(output, 'wall-performance.json'), JSON.stringify(opening, null, 2));
  if (process.env.STAGE_NINE_PROFILE) return;
  if (process.env.RECORD) await call('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
  await mount(fixture({ phase: 'DRAW', currentSeat: 0 }), true);
  await select('[aria-label="继续游戏"]');
  await until(async () => (await inspect()).wallTiles.length === 82 && !(await inspect()).busy);
  checkWall(await inspect());
  await shot('wall-after-draw');
  await delay(450);
  for (const remaining of [81, 80, 79]) {
    await until(async () => {
      const info = await inspect();
      if (info.wallTiles.length === remaining && !info.busy) return true;
      if (!info.busy && info.snapshot.canDiscard) {
        const tile = info.hand[0];
        await call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x: tile.x, y: tile.y });
        await call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x: tile.x, y: tile.y });
        await select('.commit-button');
      } else if (await evaluate("Boolean(document.querySelector('[data-live-action=PASS]:enabled'))")) {
        await select('[data-live-action=PASS]:enabled');
      }
      return false;
    }, 25000);
    checkWall(await inspect());
  }
  if (process.env.RECORD) await encodeRecording('wall-draws.mp4');
  await select('[aria-label="暂停游戏"]');
  const gameBefore = await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`);
  await move('/rules');
  await until(() => evaluate("Boolean(document.querySelector('.rules-page'))"));
  for (const [width, height] of dimensionsList) {
    await dimensions(width, height);
    await delay(80);
    assert.equal(await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0);
    await shot('rules-' + width + 'x' + height);
  }
  await dimensions(1440, 900);
  await select('.practice-options button:first-child');
  await shot('rules-wrong');
  await select('.practice-feedback button');
  await select('.practice-options button:last-child');
  await shot('rules-correct');
  for (const [index, name] of [[2,'table'],[3,'opening'],[4,'draw'],[5,'chow'],[6,'pong'],[7,'kong'],[8,'win'],[9,'special'],[10,'bao'],[11,'four-bao'],[13,'score'],[14,'advice']]) {
    await select('.rules-nav nav button:nth-child(' + index + ')');
    if (index === 4) {
      await select('.demo-controls button:first-child');
      await select('[aria-label="选中新摸牌"]');
      assert.equal(await evaluate("document.querySelector('.demo-head span').textContent"), '余 16 张');
    }
    if (index === 2) await until(() => evaluate("Boolean(document.querySelector('.teaching-table canvas'))"));
    await shot('rules-lesson-' + name);
  }
  await call('Page.reload');
  await until(() => evaluate("Boolean(document.querySelector('.rules-page'))"));
  assert.equal(await evaluate("document.querySelector('.rules-nav nav button[aria-current]').textContent.trim()"), '14使用智能出牌助手');
  assert.ok(await evaluate("document.querySelector('.rules-nav progress').value === 1"));
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`), gameBefore);
  const winning = fixture({ hands: [[0,1,2,3,4,33,9,10,11,18,19,20,27,27]] });
  await mount(act(winning, 'HU', 0), false);
  await until(() => evaluate("Boolean(document.querySelector('dialog[open] [data-live-result]'))"));
  for (const [width, height] of dimensionsList) {
    await dimensions(width, height);
    await delay(80);
    assert.equal(await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'), 0);
    await shot('result-' + width + 'x' + height);
  }
  await dimensions(1440, 900);
  await select('.result-bao button');
  await select('.ledger-line summary');
  await evaluate("document.querySelector('.result-ledger').scrollIntoView()");
  await shot('result-ledger');
  const settled = await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`);
  await call('Page.reload');
  await until(() => evaluate("Boolean(document.querySelector('dialog[open] [data-live-result]'))"));
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`), settled);
  await evaluate("(() => { const next = [...document.querySelectorAll('dialog[open] button')].find(button => button.textContent.includes('下一局')); next.click(); next.click(); })()");
  await until(async () => (await inspect())?.snapshot.roundText === '第 2 局');
  assert.equal((await inspect()).snapshot.players[0].score, 12);
  await shot('result-next-round');
  const scattered = fixture({ hands: [[0,3,6,9,12,15,18,21,24,27,28,29,30,31]] });
  await mount(act(scattered, 'HU', 0), false);
  await until(() => evaluate("Boolean(document.querySelector('dialog[open] .result-proof'))"));
  await shot('result-scattered');
  const empty = discardHistory(83);
  await mount(empty, false);
  await until(() => evaluate("Boolean(document.querySelector('dialog[open] [data-outcome=draw]'))"));
  await shot('result-drawn');
  await writeFile(join(output, 'stage-six-browser.json'), JSON.stringify(checks, null, 2));
}

function checkWall(info) {
  assert.equal(info.wallTiles.length, info.snapshot.remaining);
  assert.equal(info.wallTiles.filter(tile => tile.visible).length, info.snapshot.remaining);
  assert.equal(info.unknownRackFaces, 0);
  for (const upper of info.wallTiles.filter(tile => tile.y > 0)) {
    assert.ok(info.wallTiles.some(tile => tile.y === 0 && tile.x === upper.x && tile.z === upper.z));
  }
}
