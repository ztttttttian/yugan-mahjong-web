import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createGameStorage, GAME_SAVE } from '../src/adapters/game-storage.js';

const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
const { act, fixture, discardHistory } = require('../../tests/helpers.js');
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [844, 390]];

export async function verifyGame(browser) {
  const { call, evaluate, select, shot, until, inspect, dimensions, delay, homeReady,
    tableReady, escape, encodeRecording, output, base } = browser;
  const log = { viewports: [], fixtures: [], rounds: [] };
  const stageFive = Boolean(process.env.STAGE_FIVE);
  const stageNine = Boolean(process.env.STAGE_NINE_LIVE);
  const pref = 'lintable.v2.preferences';
  const find = (text, selector = 'button') => evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].some(el => el.textContent.includes(${JSON.stringify(text)}))`);
  async function click(text, selector = 'button') {
    assert.ok(await evaluate(`(() => {
      const control = [...document.querySelectorAll(${JSON.stringify(selector)})].find(el => el.textContent.includes(${JSON.stringify(text)}));
      if (!control || control.disabled) return false;
      control.click(); return true;
    })()`), text);
  }
  const dialog = () => evaluate("Boolean(document.querySelector('dialog[open]'))");
  const status = () => evaluate("document.querySelector('.live-controls [role=status]')?.textContent");
  const actionSelector = type => `[data-live-action="${type}"]:enabled`;
  const present = selector => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))');
  const pause = value => select(`[aria-label="${value ? '暂停游戏' : '继续游戏'}"]`);
  const menu = () => select('[aria-label="游戏菜单"]');
  const rev = async () => (await inspect()).snapshot.engineRevision;
  const savedRaw = () => evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`);
  const savedState = async () => game.restore(JSON.parse(await savedRaw()).state);
  const savedRev = async () => (await savedState()).revision;
  const move = path => evaluate('location.hash = ' + JSON.stringify(path));
  async function requestAdvice() {
    await until(() => present('.hint-button:enabled'));
    await select('.hint-button');
    await until(() => present('.advice-quick'));
  }
  async function chooseTile(tile, touch = false) {
    if (touch) {
      await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tile.x, y: tile.y }] });
      await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: tile.x, y: tile.y, button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tile.x, y: tile.y, button: 'left', clickCount: 1 });
    }
  }
  async function reload() {
    const old = await evaluate('performance.timeOrigin');
    await call('Page.reload');
    await until(async () => {
      try { return await evaluate('performance.timeOrigin') !== old; } catch { return false; }
    });
  }
  async function openExit() {
    if (!(await present('.game-menu'))) await menu();
    await click('退出牌桌');
    await until(dialog);
  }
  async function start(difficulty, speed) {
    await homeReady();
    await select('.start-game');
    await until(() => present('.setup-screen'));
    await select(`input[value="${difficulty}"]`);
    await select(`input[value="${speed}"]`);
    await select('.setup-submit button');
    if (await dialog()) await click('确认新建', 'dialog[open] button');
    await until(() => evaluate("location.hash === '#/game'"));
  }
  async function mountCase(state, paused = false) {
    await move('/home');
    await homeReady();
    const entries = new Map();
    createGameStorage(game, { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) })
      .write(state, { speed: 'fast' }, paused);
    await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)}, ${JSON.stringify(entries.get(GAME_SAVE))})`);
    await move('/game');
    await until(tableReady);
  }
  async function playRound(difficulty) {
    if (stageNine) await evaluate(`(() => {
      window.terminalWasVisible = false;
      const observer = new MutationObserver(() => {
        if (!document.querySelector('[data-terminal-reveal]') || document.querySelector('dialog[open] [data-live-result]')) return;
        window.terminalWasVisible = true;
        observer.disconnect();
      });
      observer.observe(document.body,{childList:true,subtree:true});
    })()`);
    await start(difficulty, 'fast');
    await until(tableReady);
    const opened = await inspect();
    const tally = { difficulty, ownDiscards: 0, hints: 0, expectedOpening: opened.snapshot.roundId };
    await until(async () => {
      if (stageNine && !tally.terminal) {
        tally.terminal = await evaluate("document.querySelector('[data-terminal-reveal] h2')?.textContent");
      }
      if (stageNine && tally.terminal && !tally.terminalPhoto && !(await dialog())) {
        tally.terminalPhoto = true;
        await shot('natural-terminal-' + difficulty);
      }
      const result = await present('dialog[open] [data-live-result]');
      if (result) return true;
      if (await present(actionSelector('HU'))) await select(actionSelector('HU'));
      else if (await present(actionSelector('PASS'))) await select(actionSelector('PASS'));
      else if (await present('.commit-button') && !(await inspect()).busy) {
        if ((stageFive || stageNine) && tally.hints < 3 && await present('.hint-button:enabled')) {
          await requestAdvice();
          assert.equal((await inspect()).hand.filter(tile => tile.recommended).length, 1);
          tally.hints++;
        }
        const tile = (await inspect()).hand[0];
        if (tile?.visible) {
          await chooseTile(tile);
          if (await present('.commit-button:enabled')) {
            await select('.commit-button');
            tally.ownDiscards++;
          }
        }
      }
      return false;
    }, stageNine ? 180000 : 100000);
    assert.ok(tally.ownDiscards > 0);
    if (stageNine) assert.equal(await evaluate("window.terminalWasVisible"), true);
    if (stageFive) assert.ok(tally.hints >= 2);
    assert.ok(!(await present('.advice-quick')));
    const info = await inspect();
    assert.equal(info.snapshot.settled, true);
    assert.equal(info.snapshot.roundId, tally.expectedOpening);
    assert.equal(info.unknownRackFaces, 0);
    tally.revision = info.snapshot.engineRevision;
    tally.remaining = info.snapshot.remaining;
    tally.bao = info.snapshot.bao;
    tally.result = await evaluate("document.querySelector('dialog[open] h2').textContent");
    tally.scores = await evaluate("[...document.querySelectorAll('[data-live-result] tbody tr')].map(row => Number(row.lastElementChild.textContent))");
    const raw = await savedRaw();
    // Test-only comparison reads storage. All gameplay uses public UI.
    const authoritative = game.restore(JSON.parse(raw).state);
    tally.seed = authoritative.seed;
    assert.deepEqual(tally.scores, authoritative.players.map(player => player.score));
    assert.equal(authoritative.revision, tally.revision);
    assert.equal(JSON.parse(raw).options.difficulty, difficulty);
    log.rounds.push(tally);
    if (process.env.STAGE_EIGHT || process.env.STAGE_EIGHT_LIVE || stageNine) {
      const archive = await until(() => evaluate(`import('/src/replay/history-store.js')
        .then(({history}) => history.get(${JSON.stringify('local:' + info.snapshot.roundId)}))`));
      assert.ok(archive.decisions.length > 0);
      assert.equal(archive.final, game.serialize(authoritative));
      tally.replayActions = archive.replay.actions.length;
      tally.decisions = archive.decisions.length;
      await writeFile(join(output, difficulty + '-browser-round.json'), JSON.stringify(archive));
      await move('/history');
      await until(() => present('.history-row[data-source="local"]'));
      await shot('natural-history-' + difficulty);
      await evaluate(`[...document.querySelectorAll('.history-row[data-source="local"] a')].find(link =>
        new URLSearchParams(link.hash.split('?')[1]).get('id') === ${JSON.stringify(archive.id)}).click()`);
      await until(() => present('[data-replay-canvas] canvas'), 30000);
      const change = (selector, value, event = 'change') => evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)});
        element.value = ${JSON.stringify(value)};
        element.dispatchEvent(new Event(${JSON.stringify(event)}, {bubbles:true}));
      })()`);
      const replayStep = () => evaluate("document.querySelector('[data-replay-canvas]')?.inspect?.().snapshot.engineRevision");
      await change('.review-timeline input[type=range]', Math.floor(tally.replayActions / 2), 'input');
      await until(async () => await replayStep() === Math.floor(tally.replayActions / 2));
      await select('.review-markers button:nth-child(2)');
      const choice = archive.decisions.find(trace => archive.replay.actions[trace.revision].type === 'DISCARD');
      await change('.review-timeline input[type=range]', choice.revision + 1, 'input');
      await until(() => find('原始实际决策计时', '.review-decision p'));
      await shot('natural-original-ai-' + difficulty);
      await change('.review-analysis select', 'actions');
      await delay(350);
      const point = await until(() => evaluate(`(() => {
        const chart = document.querySelector('.review-analysis .lab-chart');
        if (!chart?.chartPoint) return;
        chart.scrollIntoView({block:'center'});
        return chart.chartPoint(0);
      })()`));
      await chooseTile(point);
      await until(async () => await replayStep() !== choice.revision + 1);
      await call('Browser.setDownloadBehavior', { behavior:'allow', downloadPath:output });
      await click('棋谱 JSON', '[aria-label="赛后棋谱导出"] button');
      await select('[aria-label="跳到终局"]');
      await until(async () => await evaluate("document.querySelector('[data-replay-canvas]')?.inspect?.().snapshot.settled"));
      assert.deepEqual(await evaluate("document.querySelector('[data-replay-canvas]').inspect().snapshot.players.map(player=>player.score)"), tally.scores);
      await shot('natural-replay-' + difficulty);
      await move('/game');
      await until(() => present('dialog[open] [data-live-result]'));
    }
    await evaluate("document.querySelectorAll('dialog[open] details').forEach(el => el.open = true)");
    await shot('natural-' + difficulty + '-result');
    await click('下一局', 'dialog[open] button');
    await until(async () => (await inspect())?.snapshot.roundId !== tally.expectedOpening);
    assert.ok((await inspect()).snapshot.players.every((player, seat) => player.score === tally.scores[seat]));
    await move('/home');
    await homeReady();
  }

  await homeReady();
  if (process.env.STAGE_EIGHT_LIVE || stageNine) {
    await evaluate(`localStorage.setItem(${JSON.stringify(pref)}, JSON.stringify({
      animations:${stageNine}, music:${stageNine}, sound:${stageNine}, voice:${stageNine}
    }))`);
    await reload();
    await homeReady();
    await evaluate(`(() => {
      const native = window.setTimeout.bind(window);
      window.setTimeout = (handler, ms, ...args) => native(handler, ms >= 85 && ms < 2100 ? 12 : ms, ...args);
    })()`);
    if (process.env.RECORD) await call('Page.startScreencast', { format:'jpeg', quality:83, maxWidth:1280, maxHeight:720, everyNthFrame:1 });
    if (stageNine) {
      await call('Input.dispatchKeyEvent', { type:'keyDown', key:'Shift', code:'ShiftLeft' });
      await call('Input.dispatchKeyEvent', { type:'keyUp', key:'Shift', code:'ShiftLeft' });
    }
    for (const difficulty of ['casual', 'challenge']) await playRound(difficulty);
    if (stageNine) await writeFile(join(output,'audio-playback.json'), JSON.stringify(await evaluate("document.querySelector('#app').inspectAudio()"), null,2));
    if (process.env.RECORD) await encodeRecording('natural-rounds-and-replay.mp4');
    await writeFile(join(output, 'natural-rounds-summary.json'), JSON.stringify(log.rounds, null, 2));
    return;
  }
  if (process.env.STATIC) {
    await start('casual', 'fast');
    await until(() => present('.live-game canvas'));
    await until(() => find('宝牌', '.center-note'), 35000);
    if (stageFive) {
      await until(async () => {
        if (await present(actionSelector('PASS'))) await select(actionSelector('PASS'));
        return present('.hint-button:enabled');
      }, 45000);
      await requestAdvice();
      await click('分析', '.advice-quick button');
      await click('展开全部', 'dialog[open] button');
      await until(() => present('dialog[open] .advice-time'));
      assert.ok(await evaluate("Promise.all([...document.querySelectorAll('dialog[open] img')].map(img => img.decode())).then(() => true)"));
      await shot('production-advice-subpath');
    }
    await shot('formal-production-subpath');
    await move('/tiles');
    await until(() => present('.model-scene canvas'));
    assert.equal(await evaluate('location.pathname'), new URL(base).pathname);
    if (process.env.STAGE_SIX_STATIC) {
      await move('/rules');
      await until(() => present('.rules-page .tile-strip img'));
      assert.ok(await evaluate("Promise.all([...document.querySelectorAll('.catalogue img')].map(img => img.decode())).then(() => true)"));
      await shot('production-rules-subpath');
    }
    return;
  }

  if (process.env.RECORD) await call('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1280, maxHeight: 720, everyNthFrame: 2 });
  await shot('01-home');
  await select('.start-game');
  await until(() => present('.setup-screen'));
  assert.equal(await evaluate("document.querySelector('[name=difficulty]:checked').value"), 'casual');
  await select('input[value="challenge"]');
  await select('input[value="fast"]');
  await delay(320);
  await shot('02-setup');
  await select('.setup-submit button');
  await until(tableReady);
  await until(async () => (await inspect()).feedback.some(event => event.type === 'DICE'), 25000);
  await shot('03-opening-dice');
  await until(async () => (await inspect()).feedback.some(event => event.type === 'REVEAL_BAO'), 40000);
  await shot('04-opening-reveal');
  await until(async () => {
    if (await present(actionSelector('PASS'))) await select(actionSelector('PASS'));
    return await present('.commit-button') && !(await inspect()).busy;
  }, 45000);
  assert.equal((await inspect()).snapshot.demo, false);
  assert.equal((await inspect()).unknownRackFaces, 0);
  if (stageFive) await shot('advice-entry');
  const beforeAdvice = await savedRaw();
  await requestAdvice();
  const first = await inspect();
  assert.ok(first.hand.some(tile => tile.recommended));
  assert.ok(first.hand.every(tile => !tile.selected));
  assert.equal(await savedRaw(), beforeAdvice);
  if (stageFive) {
    await shot('advice-quick-and-highlight');
    await delay(650);
    await click('分析', '.advice-quick button');
    await delay(300);
    await shot('advice-summary');
    await click('展开全部', 'dialog[open] button');
    await until(() => present('dialog[open] .advice-time'));
    log.timing = await evaluate(`({
      worker: document.querySelector('.advice-time').textContent,
      frontend: performance.getEntriesByType('measure').filter(x => x.name.startsWith('advice:')).map(({name, duration}) => ({name,duration}))
    })`);
    await shot('advice-full-comparison');
    await delay(650);
    await select('dialog[open] tbody tr:nth-child(2) button');
    await click('定位手牌', 'dialog[open] button');
    await until(async () => !(await dialog()));
    const located = (await inspect()).hand.find(tile => tile.previewed);
    assert.ok(located && !located.selected);
    assert.ok(!(await present('.commit-button:enabled')));
    await shot('advice-candidate-location');
    await delay(750);
    await select('[aria-label="关闭提示"]');
    assert.ok(!(await present('.advice-quick')));
    await requestAdvice();
    assert.equal((await inspect()).hand.find(tile => tile.recommended).id, first.hand.find(tile => tile.recommended).id);
    assert.equal(await savedRaw(), beforeAdvice);
    await pause(true);
    await until(async () => !(await present('.advice-quick')));
    assert.ok((await inspect()).hand.every(tile => !tile.recommended && !tile.previewed));
    await pause(false);
    assert.ok(!(await present('.advice-quick')));
    await requestAdvice();
  }
  for (const tile of [first.hand[0], first.hand[1], first.hand[1], first.hand[0]]) {
    await chooseTile(tile);
    await delay(100);
  }
  assert.ok((await inspect()).hand[0].selected);
  await shot('05-choose-discard');
  await select('.commit-button');
  assert.ok(!(await present('.advice-quick')));
  await until(async () => (await inspect()).feedback.some(event => event.type === 'DISCARD' && event.seat === 0));
  await delay(300);
  await shot('06-discard');
  await until(async () => {
    if (await present(actionSelector('PASS'))) await select(actionSelector('PASS'));
    return (await inspect()).feedback.some(event => event.type === 'DISCARD' && event.seat !== 0);
  }, 35000);
  await shot('07-ai-discard');
  await pause(true);
  await until(async () => await status() === '对局已暂停');
  const pausedAt = await rev();
  await delay(900);
  assert.equal(await rev(), pausedAt);
  await shot('08-paused');
  await pause(false);
  await pause(true);
  await openExit();
  const exitRev = await rev();
  const authorityRev = await savedRev();
  await escape();
  await until(async () => !(await dialog()));
  await delay(450);
  assert.equal(await rev(), exitRev);
  await openExit();
  await delay(260);
  await shot('09-save-exit');
  await click('保存并返回首页', 'dialog[open] button');
  await homeReady();
  await select('.resume-game');
  await until(tableReady);
  assert.equal(await rev(), authorityRev);
  await reload();
  await until(tableReady);
  assert.equal(await rev(), authorityRev);
  log.restore = { displayedAtExit: exitRev, restoredCommitted: authorityRev };
  await shot('10-resumed');
  if (process.env.RECORD) await encodeRecording('formal-game.mp4');

  assert.equal(await evaluate(`(() => {
    const gl = document.querySelector('.live-game canvas').getContext('webgl2');
    window.testContext = gl.getExtension('WEBGL_lose_context');
    window.testContext.loseContext();
    return gl.isContextLost();
  })()`), true);
  await delay(250);
  await evaluate('window.testContext.restoreContext()');
  await until(() => evaluate("!document.querySelector('.live-game canvas').getContext('webgl2').isContextLost()"));
  assert.equal(await rev(), authorityRev);
  log.contextRestored = true;
  const claimHands = [[2, 3, 5, 6], [10, 11, 12, 13, 14, 15, 16, 17, 18, 23, 27, 28, 30],
    [10, 11, 12, 13, 14, 15, 16, 17, 19, 24, 27, 29, 31], [4]];
  const claims = {
    CHOW: claimHands[0], PONG: [4, 4], KONG: [4, 4, 4],
  };
  for (const [type, own] of Object.entries(claims)) {
    const state = fixture({ currentSeat: 3, hands: [own, ...claimHands.slice(1)] });
    await mountCase(act(state, 'DISCARD', 3, { tileId: state.players[3].hand[0] }));
    await select(actionSelector(type));
    if (type === 'CHOW') {
      await until(dialog);
      assert.ok(await evaluate("document.querySelectorAll('dialog[open] .live-choice-list button').length > 1"));
      await shot('fixture-chow-options');
      for (const [width, height] of viewports) {
        await dimensions(width, height);
        assert.ok(await evaluate("document.querySelector('dialog[open]').getBoundingClientRect().width <= innerWidth"));
      }
      await select('dialog[open] .live-choice-list button');
    }
    const event = type === 'KONG' ? 'EXPOSED_KONG' : type;
    await until(async () => (await inspect()).feedback.some(item => item.type === event));
    await shot('fixture-' + event.toLowerCase());
    await until(async () => !(await inspect()).busy);
    assert.equal((await inspect()).snapshot.melds[0][0].cards.length, type === 'KONG' ? 4 : 3);
    log.fixtures.push(event);
  }
  const winning = fixture({ hands: [[0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 27, 28, 28], [], [], []] });
  await mountCase(winning);
  for (const [width, height] of viewports) {
    await dimensions(width, height);
    await delay(160);
    const info = await inspect();
    assert.deepEqual([info.width, info.height], [width, height]);
    assert.equal(await evaluate("document.documentElement.scrollWidth"), width);
    assert.equal(await evaluate("document.querySelectorAll('.live-game canvas').length"), 1);
    assert.ok(await present(actionSelector('HU')));
    for (const selector of ['.live-controls .commit-button', '.live-controls [data-live-action="HU"]']) {
      assert.ok(await evaluate(`(() => {
        const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
        return rect.x >= 0 && rect.y >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
      })()`));
    }
    if (width === 390) {
      await chooseTile(info.hand[0], true);
      await until(() => present('.commit-button:enabled'));
      await chooseTile((await inspect()).hand[0], true);
      await until(() => present('.commit-button:disabled'));
    }
    if (stageFive) {
      if (!(await present('.advice-quick'))) await requestAdvice();
      assert.ok(await evaluate(`(() => {
        const prompt = document.querySelector('.advice-quick').getBoundingClientRect();
        const controls = document.querySelector('.action-row').getBoundingClientRect();
        return prompt.left >= 0 && prompt.right <= innerWidth && prompt.top >= 0 && prompt.bottom <= controls.top;
      })()`));
      assert.ok(info.hand.every(tile => tile.bottom > 0));
      await shot('advice-' + width + 'x' + height);
      if (width === 390 || height === 390) {
        await click('分析', '.advice-quick button');
        await until(dialog);
        assert.ok(await evaluate("document.querySelector('dialog[open] .ui-dialog-surface').scrollWidth <= innerWidth"));
        await shot('advice-panel-' + width + 'x' + height);
        await escape();
        await until(async () => !(await dialog()));
      }
    }
    log.viewports.push({ width, height, ownTiles: info.hand.length, remaining: info.snapshot.remaining });
    await shot('formal-' + width + 'x' + height);
  }
  await select(actionSelector('HU'));
  try { await until(() => present('dialog[open] [data-live-result]')); }
  catch (error) {
    console.error({ status: await status(), action: (await savedState()).actionLog.at(-1),
      displayedRevision: await rev(), dialog: await evaluate("document.querySelector('dialog[open]')?.outerHTML.slice(0, 200)") });
    throw error;
  }
  for (const [width, height] of viewports) {
    await dimensions(width, height);
    assert.ok(await evaluate("document.querySelector('dialog[open]').getBoundingClientRect().width <= innerWidth"));
  }
  await shot('fixture-hu');
  log.fixtures.push('HU');
  await click('下一局', 'dialog[open] button');
  await until(() => present('[aria-label="跳过动画"]'));
  await select('[aria-label="跳过动画"]');
  await until(async () => {
    const scene = await inspect();
    return scene?.snapshot.bao && !scene.busy;
  }, 6000);
  const skipped = await inspect();
  const engineAfterSkip = await savedState();
  assert.equal(skipped.snapshot.remaining, engineAfterSkip.wall.length);
  assert.equal(skipped.snapshot.engineRevision, engineAfterSkip.revision);
  log.skipOpening = { round: engineAfterSkip.round, revision: engineAfterSkip.revision };
  const crowded = discardHistory();
  await mountCase(crowded, true);
  for (const item of log.viewports) {
    await dimensions(item.width, item.height);
    await until(async () => (await inspect()).width === item.width);
    const scene = await inspect();
    item.denseRiverTiles = scene.snapshot.rivers.reduce((total, cards) => total + cards.length, 0);
    assert.equal(item.denseRiverTiles, crowded.discards.length);
    assert.equal(scene.snapshot.remaining, crowded.wall.length);
  }
  await shot('formal-dense-844x390');
  await move('/home');
  await homeReady();
  await evaluate(`localStorage.setItem(${JSON.stringify(pref)}, JSON.stringify({ animations: false }))`);
  await reload();
  await homeReady();
  await evaluate(`(() => {
    const native = window.setTimeout.bind(window);
    window.setTimeout = (handler, ms, ...args) => native(handler, ms >= 85 ? 12 : ms, ...args);
  })()`);
  if (process.env.RECORD) await call('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
  for (const difficulty of ['casual', 'challenge']) {
    await move('/home');
    await homeReady();
    await playRound(difficulty);
  }
  if (process.env.RECORD) await encodeRecording('natural-rounds-test.mp4');
  await select('.resume-game');
  await until(tableReady);
  await openExit();
  await click('放弃本局', 'dialog[open] button');
  assert.ok(await find('确认放弃本局', 'dialog[open] h2'));
  await click('确认放弃', 'dialog[open] button');
  await homeReady();
  assert.ok(await present('.resume-game:disabled'));
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)}, '{corrupt')`);
  await reload();
  await homeReady();
  assert.ok(await present('.resume-game:disabled'));
  await move('/game');
  await until(() => present('.scene-error'));
  await move('/tiles');
  await until(() => evaluate("document.querySelector('.model-scene')?.inspect?.().loaded >= 1"), 30000);
  const faces = await evaluate("document.querySelectorAll('.faces button').length");
  assert.equal(faces, 34);
  for (let i = 0; i < faces; i++) await evaluate(`document.querySelectorAll('.faces button')[${i}].click()`);
  await until(() => evaluate("document.querySelector('.model-scene')?.inspect?.().loaded === 34"), 30000);
  log.gallery = 34;
  await move('/prototype');
  await until(tableReady);
  assert.equal((await inspect()).snapshot.demo, true);
  assert.equal(await evaluate("document.querySelectorAll('canvas').length"), 1);
  log.prototypeIsolated = true;
  await writeFile(join(output, 'browser-results.json'), JSON.stringify(log, null, 2));
  console.log(JSON.stringify(log));
}
