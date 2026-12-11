import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { faces } from '../src/game3d/tiles.js';
import { createGameStorage, GAME_SAVE } from '../src/adapters/game-storage.js';

const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
const { fixture } = require('../../tests/helpers.js');

const labels = Object.fromEntries(faces);
const suits = [
  faces.slice(0,9).map(([key]) => key),
  faces.slice(9,18).map(([key]) => key),
  faces.slice(18,27).map(([key]) => key),
  ['Pei','Haku','Nan','Chun','Hatsu','Ton','Shaa'],
];
const focus = ['Man1','Man5','Pin1','Pin3','Pin7','Sou1','Sou5','Sou7','Sou8','Sou9','Ton','Hatsu','Haku'];

export async function verifyTileArt({ call, evaluate, until, shot, dimensions, delay, output }) {
  const go = path => evaluate('location.hash=' + JSON.stringify(path));
  const exists = query => evaluate('Boolean(document.querySelector(' + JSON.stringify(query) + '))');
  const receipts = {};
  await go('/home');
  await until(() => exists('[data-home-canvas] canvas'),22000);
  await delay(450);
  await shot('home');
  await go('/rules');
  await until(() => exists('.catalogue img'));
  receipts.teaching = await evaluate("Promise.all([...document.querySelectorAll('.catalogue img')].map(img=>img.decode())).then(()=>document.querySelectorAll('.catalogue img').length)");
  assert.equal(receipts.teaching,34);
  await shot('teaching');
  if (process.env.STAGE_TEN_FEEDBACK) {
    const idle = await evaluate(`(() => {
      const current = document.querySelector('.rules-nav button[aria-current]');
      const style = getComputedStyle(current);
      return [style.borderLeftWidth, style.boxShadow, style.backgroundColor];
    })()`);
    assert.deepEqual(idle.slice(0, 2), ['0px', 'none']);
    assert.notEqual(idle[2], 'rgba(0, 0, 0, 0)');
    await call('Input.dispatchKeyEvent', { type:'keyDown', key:'Tab', code:'Tab', windowsVirtualKeyCode:9 });
    await call('Input.dispatchKeyEvent', { type:'keyUp', key:'Tab', code:'Tab', windowsVirtualKeyCode:9 });
    assert.ok(await evaluate(`(() => {
      const active = document.activeElement;
      const style = getComputedStyle(active);
      return active.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
    })()`));
    await evaluate("document.querySelector('.rules-nav nav button:nth-child(2)').click()");
    for (const [index,label] of [[1,'wrong'],[2,'correct']]) {
      await evaluate(`document.querySelector('.practice-options button:nth-child(${index})').click()`);
      await until(() => exists('.practice-feedback'));
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.practice-feedback')).borderLeftWidth"),'0px');
      await evaluate("document.querySelector('.practice-feedback').scrollIntoView({block:'center'})");
      await delay(180);
      await shot('feedback-' + label);
      await evaluate("document.querySelector('.practice-feedback button').click()");
    }
    await go('/algorithm');
    await until(() => exists('.lab-node'));
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.lab-node')).borderLeftWidth"),'0px');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.lab-nav button[aria-current]')).boxShadow"),'none');
    await shot('algorithm-feedback');
  }
  await go('/algorithm');
  await until(() => exists('[data-module=discard]'));
  await evaluate("document.querySelector('[data-module=discard]').click()");
  await until(() => exists('.hand-lab img'));
  await evaluate("Promise.all([...document.querySelectorAll('.hand-lab img')].map(img=>img.decode())).then(()=>true)");
  await shot('algorithm');
  const state = fixture({ hands:[[0,1,2,9,10,11,18,19,20,27,27,27,28,28],[],[],[]], bao:8 });
  let saved;
  createGameStorage(game,{ getItem:() => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
    .write(state,{ speed:'fast' },true);
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
  await go('/game');
  await until(() => exists('[data-table-canvas] canvas'),22000);
  await until(() => exists('[aria-label="继续游戏"]'));
  if (!process.env.STATIC) await until(() => evaluate("document.querySelector('[data-table-canvas]')?.inspect?.().texturesReady"));
  await delay(300);
  await shot('formal-table');
  const { data:closeup } = await call('Page.captureScreenshot',{ format:'png', clip:{ x:40,y:700,width:1360,height:200,scale:1 } });
  await writeFile(join(output,'hand-closeup.png'),Buffer.from(closeup,'base64'));
  await evaluate("document.querySelector('[aria-label=继续游戏]').click()");
  await until(() => exists('[data-live-action=HU]:enabled'));
  await evaluate("document.querySelector('.hint-button').click()");
  await until(() => exists('.advice-callout'));
  await evaluate("document.querySelector('.advice-callout').parentElement.querySelector('.advice-link').click()");
  await until(() => exists('dialog[open] .advice-intro img'));
  await evaluate("Promise.all([...document.querySelectorAll('dialog[open] .advice-table img')].map(img=>img.decode())).then(()=>true)");
  await delay(300);
  await shot('discard-advice');
  await call('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
  await call('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
  await until(() => evaluate("!document.querySelector('dialog[open] .advice-intro')"));
  await evaluate("document.querySelector('[data-live-action=HU]').click()");
  await until(() => exists('[data-terminal-reveal]'));
  await delay(350);
  await shot('terminal-reveal');
  await evaluate("document.querySelector('[data-terminal-reveal] button').click()");
  await until(() => exists('dialog[open] .result-proof img'));
  const proofSources = await evaluate(`Promise.all([...document.querySelectorAll('dialog[open] .result-proof img')].map(async img => {
    await img.decode();
    return new URL(img.src).pathname.split('/').pop();
  }))`);
  assert.ok(proofSources.includes('Man1.png') && proofSources.includes('Ton.png'));
  assert.ok(proofSources.includes('Sou1.svg') && proofSources.includes('Pin1.svg'));
  await delay(300);
  await shot('winning-groups');
  await go('/tiles');
  await until(() => exists('.model-scene canvas'),22000);
  receipts.gallery = await evaluate(`Promise.all([...document.querySelectorAll('.face-list img')].map(async img => {
    await img.decode();
    return [new URL(img.src).pathname.split('/').pop(),img.naturalWidth,img.naturalHeight];
  }))`);
  assert.equal(new Set(receipts.gallery.map(row => row[0])).size,34);
  const expected = new Set([...suits[0], ...suits[3]].map(key => key + '.png'));
  assert.equal(receipts.gallery.filter(([file]) => file.endsWith('.png')).length, 16);
  for (const [file, width, height] of receipts.gallery) {
    assert.deepEqual([width, height], expected.has(file) ? [512, 768] : [320, 448], file);
  }
  const sources = Object.fromEntries(await evaluate("[...document.querySelectorAll('.face-list img')].map(img=>[new URL(img.src).pathname.split('/').pop().split('.')[0],img.src])"));
  await shot('gallery');
  for (const id of ['Sou1','Sou8','Haku']) {
    await evaluate(`document.querySelector('img[src$="/${id}.${id === 'Haku' ? 'png' : 'svg'}"]').closest('button').click()`);
    await delay(350);
    await shot('3d-' + id);
  }
  await evaluate("document.querySelector('.model-controls button:nth-child(2)').click()");
  await delay(200);
  await shot('gallery-back');

  const dir = resolve(process.env.TILE_BASELINE || 'artifacts/tile-art-final-backup/tiles');
  const old = Object.fromEntries(await Promise.all(faces.map(async ([id]) => [id,
    'data:image/svg+xml;base64,' + (await readFile(join(dir,id+'.svg'))).toString('base64')])));
  const browser = `(config) => {
    document.body.innerHTML = '<main id="proof"></main>';
    const root = document.querySelector('#proof');
    root.style.cssText = 'height:100vh;overflow:hidden;background:#ecf1e7;color:#172a27;padding:25px 32px;font-family:system-ui,sans-serif';
    const title = document.createElement('h1');
    title.textContent = config.title;
    title.style.cssText='margin:0 0 18px;font-size:26px;font-weight:790';
    root.append(title);
    for (const group of config.rows) {
      const row = document.createElement('div');
      row.style.cssText='display:flex;justify-content:center;gap:8px;margin:0 0 10px';
      root.append(row);
      for (const id of group) {
        const cell = document.createElement('div');
        cell.style.cssText='display:grid;justify-items:center;gap:4px;color:#25473e;font-size:14px';
        const tiles = document.createElement('div');
        tiles.style.cssText='display:flex;gap:5px';
        cell.append(tiles,config.labels[id]);
        row.append(cell);
        const list = config.compare ? [config.old[id],config.sources[id]] : [config.sources[id]];
        for (const source of list) {
          const img=document.createElement('img');
          img.src=source;
          img.style.cssText='display:block;width:'+config.width+'px;aspect-ratio:5/7;object-fit:contain;padding:2px;background:#fffef7;border:1px solid #c4c7bb;border-radius:5px;box-shadow:0 3px #295039';
          tiles.append(img);
        }
      }
    }
    return Promise.all([...root.querySelectorAll('img')].map(img=>img.decode())).then(()=>true);
  }`;
  async function sheet(name,title,rows,width,compare = false) {
    await evaluate('(' + browser + ')(' + JSON.stringify({ title,rows,width,compare,labels,old,sources }) + ')');
    await shot(name);
  }
  await dimensions(1440,900);
  await sheet('reference-order','34 种麻将牌面 · 按参考图牌序',suits,99);
  await sheet('before-after','34 种麻将牌面 · 左为修改前，右为修改后',suits,66,true);
  for (const [i,kind] of ['man','pin','sou','honors'].entries()) {
    await sheet('detail-' + kind,['万字牌','筒子牌','条子牌','字牌'][i],[suits[i]],135);
  }
  await sheet('detail-focus','重点牌面',[focus.slice(0,7),focus.slice(7)],122);
  await sheet('nine-before-after','九种校正牌面 · 左为修改前，右为修改后',
    [['Man4','Man7'],['Ton','Nan','Shaa','Pei'],['Chun','Hatsu','Haku']],88,true);
  await writeFile(join(output,'tile-resources.json'),JSON.stringify(receipts,null,2));
}
