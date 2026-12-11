import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { faces } from '../src/game3d/tiles.js';
import { createGameStorage, GAME_SAVE } from '../src/adapters/game-storage.js';

const require = createRequire(import.meta.url);
const { game } = require('../src/adapters/legacy-entry.cjs');
const { fixture } = require('../../tests/helpers.js');
const sizes = [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];
const pref = 'lintable.v2.preferences';

export async function verifyStageNine({ call, evaluate, inspect, select, until, dimensions, delay, shot, output }) {
  const query = selector => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))');
  const audio = () => evaluate("document.getElementById('app')?.inspectAudio?.()");
  const move = path => evaluate('location.hash=' + JSON.stringify(path));
  const start = await evaluate('performance.now()');
  await until(() => query('[data-home-canvas] canvas'), 25000);
  const homeReadyMs = await evaluate('performance.now()') - start;
  assert.equal((await audio()).unlocked, false);
  await select('.home-header button');
  await select('.settings-sections button:nth-child(2)');
  await until(() => query('.settings-body [role=switch]'));
  async function physical(selector) {
    const { x,y } = await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      element.scrollIntoView({block:'nearest'});
      const rect = element.getBoundingClientRect();
      return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    })()`);
    await call('Input.dispatchMouseEvent', { type:'mousePressed', x,y, button:'left', clickCount:1 });
    await call('Input.dispatchMouseEvent', { type:'mouseReleased', x,y, button:'left', clickCount:1 });
  }
  await physical('.settings-body [role=switch]');
  await until(async () => (await audio()).tracks.some(track => track.name === 'hall' && track.time > 0.12),20000);
  await physical('[aria-label="动作音效"]');
  await physical('[aria-label="中文语音"]');
  await shot('audio-settings');
  await move('/setup');
  await until(() => query('.setup-screen'));
  assert.equal((await audio()).tracks.length,1);
  assert.ok((await audio()).tracks[0].time > 0);
  const evidence = { homeReadyMs, viewports:[], cases:[] };
  const variants = [
    ['east-ordinary', 0, [0,1,2,9,10,11,18,19,20,27,27,27,28,28]],
    ['south-triplets',1,[0,0,0,9,9,9,18,18,18,27,27,27,28,28]],
    ['west-scattered',2,[0,3,6,10,13,16,20,23,26,27,28,29,30,31]],
    ['north-wild',3,[0,1,33,9,10,11,18,19,20,27,27,27,28,28]],
  ];
  await dimensions(1440,900);
  for (const [name, seat, cards] of variants) {
    await move('/home');
    await until(() => query('.home-screen'));
    const hands = Array.from({length:4}, (_, index) => index === seat ? cards : []);
    const state = fixture({ currentSeat:seat, hands, bao:33 });
    assert.ok(game.legalActions(state,seat).some(action => action.type === 'HU'), name);
    let saved;
    createGameStorage(game, { getItem: () => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
      .write(state,{speed:'fast'},true);
    await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
    await move('/game');
    await until(async () => (await inspect())?.texturesReady,25000);
    await until(async () => (await audio()).tracks.some(track => track.name === 'table' && !track.paused));
    await select('[aria-label="继续游戏"]');
    if (!seat) {
      await until(() => query('[data-live-action=HU]:enabled'));
      await physical('[data-live-action=HU]');
    }
    await until(() => query('[data-terminal-reveal]'),20000);
    assert.equal(await query('dialog[open] [data-live-result]'),false);
    const terminal = game.restore(JSON.parse(await evaluate(`localStorage.getItem(${JSON.stringify(GAME_SAVE)})`)).state);
    assert.deepEqual(terminal.settlement.winners,[seat]);
    const board = await inspect();
    assert.deepEqual(board.snapshot.players.map(player => player.score),terminal.players.map(player => player.score));
    assert.equal(board.winningTileRendered,terminal.settlement.winningId ? 1 : 0);
    assert.equal(board.unknownRackFaces,0);
    const delta = await evaluate("[...document.querySelectorAll('.terminal-delta')].map(el=>Number(el.textContent))");
    assert.deepEqual(delta,terminal.settlement.delta.filter(Boolean));
    evidence.cases.push({ name, seat, proof:terminal.settlement.details[0].candidate.label, delta,
      render: Object.fromEntries(['draws','triangles','textures','geometries','framesSampled','averageFrameMs','p95FrameMs'].map(key => [key,board[key]])) });
    await shot('terminal-' + name);
    await physical('[data-terminal-reveal] button');
    await until(() => query('dialog[open] [data-live-result]'));
    assert.equal((await inspect()).snapshot.engineRevision,terminal.revision);
    if (!seat) await shot('terminal-ledger');
  }
  const played = await until(async () => {
    const state = await audio();
    return state.samples.some(sample => sample.name === 'hu') && state.tracks.filter(track => !track.paused).length === 1 && state;
  });
  assert.ok(played.cached.some(path => path === 'voice/zh-CN/zimo.wav'));
  assert.ok(!played.samples.some(sample => sample.lane === 'voice'));
  evidence.playback = played;
  await move('/rules');
  await until(() => query('.catalogue img'));
  for (const [width,height] of sizes) {
    await dimensions(width,height);
    await delay(160);
    const result = await evaluate(`(() => {
      const nav = document.querySelector('.rules-nav');
      const rect = nav.getBoundingClientRect();
      return {overflow:document.documentElement.scrollWidth > innerWidth, left:rect.left,
        height:rect.height, width:rect.width, total:document.querySelectorAll('.catalogue img').length};
    })()`);
    assert.equal(result.overflow,false);
    assert.equal(result.total,34);
    if (width > 840 && height > 510) {
      assert.equal(result.left,0);
      assert.equal(result.height,height);
      assert.ok(result.width >= 280 && result.width <= 340);
    }
    evidence.viewports.push({ viewport:[width,height], navigation:result });
    await shot('teaching-' + width + 'x' + height);
  }
  await dimensions(1440,900);
  await move('/tiles');
  await until(() => query('.model-scene canvas'));
  await delay(260);
  await shot('three-dimensional-gallery');
  await move('/home');
  await until(() => query('[data-home-canvas] canvas'));
  await delay(350);
  await shot('home-after');
  const pairs = faces.map(([id,label]) => {
    const bytes = execFileSync('git',['show','HEAD:frontend-v2/public/tiles/' + id + '.svg']);
    return [id,label,bytes.toString('base64')];
  });
  await evaluate(`document.body.innerHTML = '<main style="padding:18px 25px;background:#edf1e8;color:#21403a;height:100vh"><h1 style="font-size:24px;margin:0 0 14px">34 种麻将牌面 · 修改前 / 修改后</h1><div id="comparison" style="display:grid;grid-template-columns:repeat(9,1fr);gap:7px"></div></main>';
    ${JSON.stringify(pairs)}.forEach(([id,label,old]) => {
      const cell = document.createElement('div');
      cell.style.cssText='text-align:center;border:1px solid #c6d3c5;background:#fafbf6;border-radius:6px;padding:5px';
      cell.textContent=label;
      const row=document.createElement('div');
      cell.append(row);
      for (const url of ['data:image/svg+xml;base64,'+old,'tiles/'+id+'.svg']) {
        const image=document.createElement('img');
        image.src=url;
        image.style.cssText='width:44px;height:61px;margin:2px;border-radius:3px;background:#fffdf7;box-shadow:0 2px #43734e';
        row.append(image);
      }
      document.getElementById('comparison').append(cell);
    })`);
  await evaluate("Promise.all([...document.querySelectorAll('#comparison img')].map(image=>image.decode())).then(()=>true)");
  await shot('34-tile-comparison');
  await writeFile(join(output,'results.json'),JSON.stringify(evidence,null,2));
  assert.equal(JSON.parse(await evaluate(`localStorage.getItem(${JSON.stringify(pref)})`)).music,true);
}

export async function verifyVoiceReplacement({ call, evaluate, inspect, select, until, dimensions, delay, shot, output }) {
  const audio = () => evaluate("document.getElementById('app')?.inspectAudio?.()");
  await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  await dimensions(390,844);
  await evaluate(`localStorage.setItem(${JSON.stringify(pref)}, JSON.stringify({
    voice:true, voiceVolume:24, sound:false, volume:17, music:false, musicVolume:28, animations:false
  }))`);
  const initial = fixture({ hands:[[0,1,2,9,10,11,18,19,20,27,27,27,28,28],[],[],[]] });
  let saved;
  createGameStorage(game, { getItem: () => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
    .write(initial,{speed:'fast'},true);
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
  await call('Page.addScriptToEvaluateOnNewDocument', { source:`(() => {
    const network = window.fetch;
    window.fetch = (input, options) => network(
      String(input).endsWith('/voice/zh-CN/zimo.wav') ? './audio/effects/hu.wav' : input, options);
  })()` });
  const time = await evaluate('performance.timeOrigin');
  await call('Page.reload');
  await until(async () => {
    try { return await evaluate('performance.timeOrigin') !== time; } catch { return false; }
  });
  await until(async () => (await audio())?.unlocked === false);
  await call('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:12,y:12 }] });
  await call('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await until(async () => (await audio()).context === 'running');
  await evaluate("location.hash='/game'");
  await until(() => evaluate("Boolean(document.querySelector('[aria-label=继续游戏]'))"));
  await select('[aria-label="继续游戏"]');
  await until(() => evaluate("Boolean(document.querySelector('[data-live-action=HU]:enabled'))"));
  await select('[data-live-action=HU]');
  const decoded = await until(async () => {
    const state = await audio();
    return state.samples.some(sample => sample.name === 'zimo') && state;
  });
  assert.deepEqual(decoded.samples.map(({lane,name}) => [lane,name]),[['voice','zimo']]);
  assert.equal(decoded.tracks.length,0);
  assert.equal(JSON.parse(await evaluate(`localStorage.getItem(${JSON.stringify(pref)})`)).voiceVolume,24);
  const board = await inspect();
  assert.equal(board.hand.length,14);
  assert.ok(board.hand.every(tile => tile.left >= 0 && tile.right <= board.width && tile.bottom <= board.height));
  await shot('mobile-terminal-no-motion');
  await evaluate("location.hash='/home'");
  await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  await delay(350);
  assert.deepEqual((await audio()).active,{ effects:0, voice:0 });
  await writeFile(join(output,'voice-transport.json'),JSON.stringify({
    source:'测试浏览器把 zimo.wav 请求映射到项目既有 HU 音效，验证传输和解码。样本没有中文台词。',
    decoded, afterLeave:await audio(),
  },null,2));
}
