async function readTab(targetId, params, debugPort) {
  const pages = await (await fetch('http://127.0.0.1:' + debugPort + '/json/list')).json();
  const socket = new WebSocket(pages.find(page => page.id === targetId).webSocketDebuggerUrl);
  try {
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Second tab did not report an active session')), 20000);
      socket.addEventListener('message', ({ data }) => {
        clearTimeout(timer);
        const response = JSON.parse(data);
        resolve(response.result?.result.value);
      }, { once: true });
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }));
    });
  } finally { socket.close(); }
}

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { GAME_SAVE, SESSION_SAVE } from '../src/adapters/game-storage.js';
const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
const { boot } = require('../../tests/helpers.js');
const { chooseAction } = require('../../web/src/engine/ai.js');

export async function verifyMultiSave({ call, evaluate, select, shot, until, inspect, dimensions, delay, tableReady, homeReady, base, debugPort }) {
  const exists = selector => evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
  const click = (text, root = 'body') => evaluate(`[...document.querySelectorAll(${JSON.stringify(root + ' button')})]
    .find(button => button.textContent.includes(${JSON.stringify(text)}) && !button.disabled).click()`);
  const raw = id => evaluate(`localStorage.getItem(${JSON.stringify(SESSION_SAVE + id)})`);
  const state = async id => game.restore(JSON.parse(await raw(id)).state);
  const go = path => evaluate('location.hash = ' + JSON.stringify(path));
  const home = () => go('/home');
  async function reload() {
    const previous = await evaluate('performance.timeOrigin');
    await call('Page.reload');
    await until(async () => {
      try { return (await evaluate('performance.timeOrigin')) !== previous; }
      catch { return false; }
    });
    await homeReady();
  }
  const open = async count => {
    await until(() => exists('.resume-game button, button.resume-game:enabled'));
    await select('button.resume-game');
    await until(() => exists('dialog.save-picker[open]'));
    await until(async () => Number(await evaluate("document.querySelectorAll('.save-list li').length")) === count);
  };
  const currentId = () => evaluate("new URLSearchParams(location.hash.split('?')[1]).get('session')");
  const resume = async id => {
    await evaluate(`[...document.querySelectorAll('.save-list a')].find(a => a.href.includes(${JSON.stringify(id)})).click()`);
    await until(tableReady, 30000);
    assert.equal(await currentId(), id);
  };
  await homeReady();
  if (process.env.MULTI_SAVE_REOPEN) {
    await open(2);
    const id = await evaluate("new URL(document.querySelector('.save-list a').href).hash.split('session=')[1]");
    await resume(id);
    assert.ok((await state(id)).revision > 0);
    console.log('Browser restart recovered the two remaining games.');
    return;
  }
  await evaluate(`localStorage.setItem('lintable.v2.preferences', JSON.stringify({ animations:false, music:false }))`);
  await reload();
  const ids = [];
  for (const algorithm of ['rules', 'mcts', 'neural']) {
    await select('.start-game');
    await until(() => exists('.setup-submit button'));
    await select(`input[value="${algorithm}"]`);
    await select('input[value="fast"]');
    if (algorithm === 'neural') {
      await evaluate(`window.originalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          if (key.startsWith(${JSON.stringify(SESSION_SAVE)})) throw new DOMException('test quota', 'QuotaExceededError');
          return window.originalSetItem.call(this, key, value);
        };`);
      await select('.setup-submit button');
      await until(() => exists('.setup-form [role="alert"]'));
      await evaluate("Storage.prototype.setItem = window.originalSetItem");
      assert.equal(await evaluate(`Object.keys(localStorage).filter(key => key.startsWith(${JSON.stringify(SESSION_SAVE)})).length`), 2);
    }
    await evaluate("(() => { const submit = document.querySelector('.setup-submit button'); submit.click(); submit.click(); })()");
    await until(tableReady, 30000);
    const id = await currentId();
    ids.push(id);
    assert.equal(JSON.parse(await raw(id)).options.algorithm, algorithm);
    await until(async () => {
      if (await exists('[data-live-action="PASS"]:enabled')) await select('[data-live-action="PASS"]:enabled');
      const info = await inspect();
      return info?.snapshot.canDiscard && !info.busy && info.hand.find(tile => tile.x > 0 && tile.y > 0);
    }, 60000);
    const tile = (await inspect()).hand.find(tile => tile.x > 0 && tile.y > 0);
    const revision = (await state(id)).revision;
    for (const type of ['mousePressed', 'mouseReleased']) {
      await call('Input.dispatchMouseEvent', { type, x: tile.x, y: tile.y, button: 'left', clickCount: 1 });
    }
    await until(() => exists('.commit-button:enabled'));
    await select('.commit-button');
    await until(async () => (await state(id)).revision > revision);
    await select('.table-menu');
    await click('退出牌桌', '.game-menu');
    await click('保存并返回首页', 'dialog[open]');
    await until(() => exists('.start-game'));
  }
  assert.equal(new Set(ids).size, 3);
  console.log('Created and saved three independent games.');
  const snapshots = await Promise.all(ids.map(raw));
  await evaluate(`localStorage.setItem(${JSON.stringify(SESSION_SAVE + 'broken')}, '{corrupt')`);
  await reload();
  await until(() => evaluate("document.querySelector('.home-actions [role=status]')?.textContent.includes('无法读取')"));
  await evaluate(`localStorage.removeItem(${JSON.stringify(SESSION_SAVE + 'broken')})`);
  await reload();
  await shot('home-desktop');
  await open(3);
  for (const [name, width, height] of [['desktop',1440,900],['portrait',390,844],['landscape',844,390]]) {
    await dimensions(width,height);
    await delay(350);
    assert.ok(await evaluate(`(() => {
      const box = document.querySelector('dialog[open] .ui-dialog-surface').getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
    })()`));
    await shot('saves-' + name);
  }
  await dimensions(1440,900);
  for (const i of [0, 2, 1]) {
    const before = await state(ids[i]);
    const otherIds = ids.filter((_, index) => index !== i);
    const otherSaves = await Promise.all(otherIds.map(raw));
    await resume(ids[i]);
    const after = await state(ids[i]);
    assert.equal(after.seed, before.seed);
    assert.deepEqual(after.actionLog.slice(0, before.revision), before.actionLog);
    if (after.revision === before.revision) assert.deepEqual(after, before);
    if (i === 1) {
      assert.ok(await evaluate(`navigator.locks.query().then(({held}) => held.some(lock => lock.name === ${JSON.stringify('lintable:session:' + ids[i])}))`));
      const { targetId } = await call('Target.createTarget', { url: base + '#/game?session=' + ids[i] });
      try {
        const message = { id: 1, method: 'Runtime.evaluate', params: {
          expression: `new Promise(resolve => {
            const timer = setInterval(() => {
              const error = document.querySelector('.scene-error');
              if (error) { clearInterval(timer); resolve(error.textContent); }
            }, 100);
          })`, awaitPromise: true, returnByValue: true,
        } };
        // A second DevTools connection inspects the independent browser tab.
        const text = await readTab(targetId, message.params, debugPort);
        assert.match(text, /另一个标签页/);
      } finally { await call('Target.closeTarget', { targetId }); }
      await select('[aria-label="暂停游戏"]');
      await until(async () => JSON.parse(await raw(ids[i])).paused === true);
    }
    await home();
    await open(3);
    assert.deepEqual(await Promise.all(otherIds.map(raw)), otherSaves);
  }
  console.log('Restored A, C and B and verified the cross-tab lock.');
  const beforeDelete = await Promise.all(ids.map(raw));
  await evaluate(`[...document.querySelectorAll('.save-list li')].find(li => li.textContent.includes(${JSON.stringify(ids[1])})).querySelector('button').click()`);
  assert.ok(await raw(ids[1]));
  await click('确认删除', 'dialog.save-picker');
  await until(async () => (await raw(ids[1])) === null);
  assert.equal(await raw(ids[0]), beforeDelete[0]);
  assert.equal(await raw(ids[2]), beforeDelete[2]);
  assert.ok(snapshots.every(Boolean));
  // Produce a replayable settlement through the same engine transitions used on the table.
  let settled = boot('completed');
  while (!settled.settlement) {
    const seat = settled.phase === 'RESPONSE'
      ? [0,1,2,3].find(seat => seat !== settled.response.fromSeat && !settled.response.answers.some(a => a.seat === seat))
      : settled.currentSeat;
    const option = settled.phase === 'DRAW' ? { type: 'DRAW' } :
      settled.phase === 'SUPPLEMENT' ? { type: 'SUPPLEMENT' } :
      chooseAction(game.getPlayerView(settled, seat), { difficulty: 'casual' });
    const actor = ['DRAW', 'SUPPLEMENT'].includes(option.type) ? null : seat;
    const result = game.dispatch(settled, game.makeAction(settled, option.type, actor, option));
    assert.ok(result.ok, result.error);
    settled = result.state;
  }
  const envelope = JSON.stringify({ format:1, state:game.serialize(settled), options:{ algorithm:'rules' } });
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)}, ${JSON.stringify(envelope)})`);
  await reload();
  await until(() => exists('a.resume-game'));
  await select('a.resume-game');
  await until(() => exists('dialog[open] [data-live-result]'), 30000);
  await until(() => evaluate(`import('/src/replay/history-store.js').then(({history}) => history.get(${JSON.stringify('local:' + settled.roundId)}))`));
  console.log('Migrated and archived a settled game.');
  await click('下一局', 'dialog[open]');
  await until(async () => (await state(settled.sessionId)).round === 2);
  await home();
  await open(3);
  await evaluate(`[...document.querySelectorAll('.save-list li')].find(li => li.textContent.includes(${JSON.stringify(settled.sessionId)})).querySelector('button').click()`);
  await click('确认删除', 'dialog.save-picker');
  await until(async () => (await raw(settled.sessionId)) === null);
  assert.ok(await evaluate(`import('/src/replay/history-store.js').then(({history}) => history.get(${JSON.stringify('local:' + settled.roundId)}))`));
  console.log('Three games, reload, cross-tab ownership, deletion, migration, settlement, history and next round passed.');
}
