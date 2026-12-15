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
  assert.ok((await until(async () => (await audio()).samples.some(sample =>
    sample.lane === 'voice' && sample.name === 'actions/zimo'))));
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
    return state.samples.some(sample => sample.name === 'system/game_over') && state;
  }).catch(async error => {
    console.error('Voice state at timeout:', await audio());
    throw error;
  });
  assert.deepEqual(decoded.samples.map(({lane,name}) => [lane,name]),[
    ['voice','actions/zimo'], ['voice','system/victory'], ['voice','system/game_over'],
  ]);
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
  const claims = [];
  const otherHands = [
    [10,11,12,13,14,15,16,17,18,23,27,28,30],
    [10,11,12,13,14,15,16,17,19,24,27,29,31], [4],
  ];
  const { act, tripleFixture } = require('../../tests/helpers.js');
  const tileSamples = async () => (await audio()).samples
    .filter(sample => sample.lane === 'voice' && sample.name.startsWith('tiles/'))
    .map(sample => sample.name);
  const drawState = fixture({ phase:'DRAW', hands:[[9,31], ...otherHands] });
  createGameStorage(game, { getItem:() => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
    .write(drawState,{speed:'fast'},false);
  const beforeTiles = await tileSamples();
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
  await evaluate("location.hash='/game'");
  const ownDraw = table => table?.feedback.some(event =>
    event.seat === 0 && ['DRAW', 'DRAW_BAO'].includes(event.type));
  await until(async () => ownDraw(await inspect()));
  await delay(2000);
  assert.deepEqual(await tileSamples(), beforeTiles);
  for (const [face, expected] of [['Man1','tiles/wan_1'], ['Chun','tiles/red']]) {
    const tile = await until(async () => {
      const table = await inspect();
      if (!table || table.busy) return false;
      if (!table.snapshot.canDiscard) {
        if (await evaluate("Boolean(document.querySelector('[data-live-action=PASS]:enabled'))")) {
          await select('[data-live-action=PASS]');
        }
        return false;
      }
      const id = table.snapshot.own.find(card => card.face === face)?.id;
      return table.hand.find(card => card.id === id && card.visible);
    }, 45000);
    const beforeRevision=(await inspect()).snapshot.engineRevision;
    const beforeCount=(await tileSamples()).filter(name=>name===expected).length;
    await call('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:tile.x, y:tile.y }] });
    await call('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    await until(() => evaluate("Boolean(document.querySelector('.commit-button:enabled'))"));
    assert.equal((await inspect()).snapshot.engineRevision,beforeRevision,'选牌不提交出牌');
    await select('.commit-button');
    await until(async () => (await tileSamples()).filter(name=>name===expected).length > beforeCount);
  }
  // Opponents now announce their public discards too; all clips must be tile names.
  await delay(2000);
  assert.ok((await tileSamples()).every(name=>/^tiles\/(tiao_[1-9]|wan_[1-9]|tong_[1-9]|east|south|west|north|red|green|white)$/.test(name)));
  await evaluate("location.hash='/home'");
  await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  const cases = [
    ['CHOW', [3,5], 'actions/chi'], ['PONG', [4,4], 'actions/peng'],
    ['KONG', [4,4,4], 'system/minggang'],
  ].map(([type, hand, file]) => {
    const start = fixture({ currentSeat:3, hands:[hand,...otherHands] });
    const response = act(start, 'DISCARD', 3, { tileId:start.players[3].hand[0] });
    return [type, response, file];
  });
  cases.push(
    ['KONG', fixture({ hands:[[4,4,4,4],[],[],[]] }), 'system/angang'],
    ['KONG', fixture({ melds:[{ seat:0, kind:'PONG', types:[6,6,6] }], hands:[[6],[],[],[]] }), 'system/bugang'],
    ['REVEAL_FOUR', fixture({ bao:4, hands:[[4,4,4,4],[],[],[]] }), 'actions/sibao'],
  );
  for (const [type, state, file] of cases) {
    createGameStorage(game, { getItem:() => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
      .write(state,{speed:'fast'},false);
    await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
    await evaluate("location.hash='/game'");
    const selector = `[data-live-action=${type}]:enabled`;
    await until(() => evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`));
    const before = (await audio()).samples.length;
    const tilesBeforeClaim = await tileSamples();
    await select(selector);
    if (await evaluate("Boolean(document.querySelector('dialog[open] .live-choice-list button'))")) {
      const label = file === 'system/bugang' ? '补杠' : '';
      await evaluate(`[...document.querySelectorAll('dialog[open] .live-choice-list button')]
        .find(button => button.textContent.includes(${JSON.stringify(label)})).click()`);
    }
    await until(async () => (await audio()).samples.slice(before).some(sample => sample.name === file));
    if (file === 'system/angang') {
      await until(async () => ownDraw(await inspect()));
      await delay(2000);
      assert.deepEqual(await tileSamples(), tilesBeforeClaim);
    }
    await shot('voice-' + file.split('/').at(-1));
    claims.push({ type, file });
    await evaluate("location.hash='/home'");
    await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  }
  const empty = fixture({ phase:'DRAW' });
  empty.wall.splice(0).forEach((id, index) => empty.discards.push({
    id, seat:index % 4, eventId:'voice-used-' + index, active:true, claimedBy:null, winBy:[],
  }));
  createGameStorage(game, { getItem:() => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
    .write(empty,{speed:'fast'},false);
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
  const beforeDraw = (await audio()).samples.length;
  await evaluate("location.hash='/game'");
  const draw = await until(async () => {
    const clips = (await audio()).samples.slice(beforeDraw).map(sample => sample.name);
    return clips.includes('system/game_over') && clips;
  });
  assert.deepEqual(draw,['actions/liuju','system/game_over']);
  await shot('voice-drawn');
  await evaluate("location.hash='/home'");
  await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  const ready = tripleFixture(false);
  const pending = act(ready, 'DISCARD', 0, { tileId:ready.players[0].hand[0] });
  createGameStorage(game, { getItem:() => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
    .write(pending,{speed:'fast'},false);
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
  const beforeTriple = (await audio()).samples.length;
  await evaluate("location.hash='/game'");
  const triple = await until(async () => {
    const clips = (await audio()).samples.slice(beforeTriple).map(sample => sample.name);
    return clips.includes('system/game_over') && clips;
  });
  assert.deepEqual(triple,['system/triple_hu','system/game_over']);
  assert.equal((await audio()).active.voice, 1);
  await evaluate(`document.querySelector('#app').__vue_app__.config.globalProperties.$pinia.state.value.preferences.voice = false`);
  assert.equal((await audio()).active.voice, 0);
  await shot('voice-triple-hu');
  await evaluate("location.hash='/home'");
  await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  async function voiceSettings() {
    await select('.home-header button');
    await select('.settings-sections button:nth-child(2)');
  }
  await voiceSettings();
  await shot('voice-disabled');
  const muted = await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(pref)}))`);
  assert.deepEqual([muted.voice, muted.voiceVolume, muted.volume, muted.musicVolume], [false,24,17,28]);
  const beforeReload = await evaluate('performance.timeOrigin');
  await call('Page.reload');
  await until(async () => await evaluate('performance.timeOrigin') !== beforeReload && (await audio())?.unlocked === false);
  await until(() => evaluate("Boolean(document.querySelector('.home-screen'))"));
  await voiceSettings();
  assert.equal(await evaluate(`document.querySelector('[aria-label="中文语音"]').checked`), false);
  await select('[aria-label="中文语音"]');
  await shot('voice-reenabled');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(pref)})).voice`), true);
  await call('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:12,y:12 }] });
  await call('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  await until(async () => (await audio()).context === 'running');
  createGameStorage(game, { getItem:() => null, setItem(key,value) { if (key === GAME_SAVE) saved = value; } })
    .write(initial,{speed:'fast'},false);
  await evaluate(`localStorage.setItem(${JSON.stringify(GAME_SAVE)},${JSON.stringify(saved)})`);
  await evaluate("location.hash='/game'");
  await until(() => evaluate("Boolean(document.querySelector('[data-live-action=HU]:enabled'))"));
  await select('[data-live-action=HU]');
  await until(async () => (await audio()).samples.some(sample => sample.name === 'actions/zimo'));
  await writeFile(join(output,'voice-transport.json'),JSON.stringify({
    source:'实际女声 MP3，经正式对局的确认事件播放。',
    decoded, discardVoice:beforeTiles, claims, draw, triple, muted, afterReenable:await audio(),
  },null,2));
}
