import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const output = resolve(process.argv[2] || 'evidence');
const base = process.env.V2_URL || 'http://127.0.0.1:5174/';
const edge = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const profile = (process.env.MULTI_SAVE_REOPEN && process.env.MULTI_SAVE_PROFILE) || await mkdtemp(join(tmpdir(), 'lintable-edge-'));
await mkdir(output, { recursive: true });
const browser = spawn(edge, ['--headless', '--no-sandbox', ...(process.env.HARDWARE ? [] : ['--disable-gpu']),
  '--disable-features=RendererCodeIntegrity', '--disable-extensions', '--disable-background-networking',
  '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
  '--enable-unsafe-swiftshader', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
const delay = ms => new Promise(res => setTimeout(res, ms));
async function until(fn, timeout = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const result = await fn();
    if (result) return result;
    await delay(100);
  }
  throw new Error('Browser check timed out: ' + fn);
}

let ws;
try {
  const { port, pages } = await until(async () => {
    try {
      const port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\r?\n/)[0];
      const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      return pages.some(page => page.type === 'page') && { port, pages };
    } catch { return null; }
  });
  ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let id = 0;
  const pending = new Map();
  const issues = [];
  const externals = new Set();
  const recording = [];
  ws.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { res, rej, timer } = pending.get(message.id) || {};
      clearTimeout(timer);
      pending.delete(message.id);
      if (message.error) rej?.(Error(message.error.message));
      else res?.(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      issues.push(details.exception?.description ?? details.text);
    }
    if (message.method === 'Page.screencastFrame') {
      recording.push({ data: message.params.data, time: message.params.metadata.timestamp });
      void call('Page.screencastFrameAck', { sessionId: message.params.sessionId });
    }
    if (message.method === 'Network.requestWillBeSent') {
      const url = message.params.request.url;
      if (/^https?:/.test(url) && new URL(base).origin !== new URL(url).origin) externals.add(url);
    }
  });
  function call(method, params = {}) {
    return new Promise((res, rej) => {
      const token = ++id;
      const timer = setTimeout(() => {
        pending.delete(token);
        rej(Error('DevTools timeout: ' + method));
      }, 20000);
      pending.set(token, { res, rej, timer });
      ws.send(JSON.stringify({ id: token, method, params }));
    });
  }
  async function evaluate(expression) {
    const reply = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text);
    return reply.result.value;
  }
  const inspect = () => evaluate("document.querySelector('[data-table-canvas]')?.inspect?.()");
  async function tableReady() {
    const info = await inspect();
    return info?.texturesReady && info.frames > 0;
  }
  const select = selector => evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const toolAction = async selector => {
    await select('[aria-label="演示工具"]');
    await select(selector);
  };
  const shot = async name => {
    const { data } = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, optimizeForSpeed: true });
    await writeFile(join(output, name + '.png'), Buffer.from(data, 'base64'));
  };
  const dimensions = (width, height) => call('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: width < 500,
  });
  const log = { viewports: [], repeatedMounts: [], gallery: 0 };
  const homeInfo = () => evaluate("document.querySelector('[data-home-canvas]')?.inspect?.()");
  const homeReady = () => until(async () => {
    if (process.env.STATIC) return evaluate("Boolean(document.querySelector('[data-home-canvas] canvas'))");
    return (await homeInfo())?.ready;
  });
  async function escape() {
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  }
  async function encodeRecording(name) {
    await call('Page.stopScreencast');
    const frames = recording.filter(frame => Number.isFinite(frame.time));
    assert.ok(frames.length > 15);
    const manifest = [];
    for (const [index, frame] of frames.entries()) {
      const file = 'frame-' + index + '.jpg';
      await writeFile(join(profile, file), Buffer.from(frame.data, 'base64'));
      manifest.push("file '" + file + "'", 'option framerate 120',
        'duration ' + Math.max(1 / 120, (frames[index + 1]?.time ?? frame.time + 1) - frame.time));
    }
    manifest.push("file 'frame-" + (frames.length - 1) + ".jpg'", 'option framerate 120');
    await writeFile(join(profile, 'frames.txt'), manifest.join('\n'));
    await new Promise((res, rej) => {
      const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
        '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', join(output, name)], { cwd: profile, stdio: 'inherit' });
      ffmpeg.once('error', rej);
      ffmpeg.once('exit', code => code === 0 ? res() : rej(Error('FFmpeg exited ' + code)));
    });
    console.log('Browser recording frames:', frames.length);
    recording.length = 0;
  }
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Network.enable');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await dimensions(1440, 900);
  const started = performance.now();
  const formal = process.env.MULTI_SAVE || process.env.DEALER_POLICY || process.env.AUDIO_POLICY || process.env.HAND_CENTER || process.env.WIND_RULES || process.env.WHITE_CHOW || process.env.AI_RECOVERY || process.env.NO_ICONS || process.env.HAND_INPUT || process.env.CHOW_TING || process.env.STAGE_FOUR || process.env.STAGE_FIVE || process.env.STAGE_EIGHT_LIVE || process.env.STAGE_NINE_LIVE;
  await call('Page.navigate', { url: process.env.WIDE_LAYOUT || process.env.TILE_ART || process.env.STAGE_TWO || formal || process.env.STAGE_SIX || process.env.STAGE_SEVEN || process.env.STAGE_EIGHT || process.env.STAGE_NINE || process.env.STAGE_NINE_AUDIO ? base : base + '#/prototype' });
  if (process.env.MULTI_SAVE) {
    const { verifyMultiSave } = await import('./multi-save-browser.mjs');
    await verifyMultiSave({ call, evaluate, select, shot, until, inspect, dimensions, delay, tableReady, homeReady, base, debugPort: port });
    assert.deepEqual(issues, []);
    if (!process.env.MULTI_SAVE_REOPEN) {
      const exited = new Promise(resolve => browser.once('exit', resolve));
      await call('Browser.close').catch(() => {});
      await exited;
      await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [process.argv[1], output], {
          env: { ...process.env, MULTI_SAVE_REOPEN: '1', MULTI_SAVE_PROFILE: profile },
          stdio: 'inherit', windowsHide: true,
        });
        child.once('error', reject);
        child.once('exit', code => code === 0 ? resolve() : reject(Error('Browser reopen failed: ' + code)));
      });
    }
  } else if (process.env.DEMO_AUDIO) {
    const { verifyDemoAudio } = await import('./demo-audio-browser.mjs');
    await verifyDemoAudio({ call, evaluate, select, until, delay, output });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.DEALER_POLICY) {
    const {verifyDealerPolicy}=await import('./dealer-policy-browser.mjs');
    await verifyDealerPolicy({call,evaluate,select,until,shot,dimensions,delay,inspect,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.AUDIO_POLICY) {
    const {verifyAudioPolicy}=await import('./audio-policy-browser.mjs');
    await verifyAudioPolicy({call,evaluate,select,until,shot,dimensions,delay,inspect,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.HAND_CENTER) {
    const {verifyHandCentering}=await import('./hand-centering-browser.mjs');
    await verifyHandCentering({call,evaluate,select,until,shot,dimensions,delay,inspect,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.WIND_RULES) {
    const {verifyWindRules}=await import('./wind-rules-browser.mjs');
    await verifyWindRules({call,evaluate,select,until,shot,dimensions,delay,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.WHITE_CHOW) {
    const {verifyWhiteChow}=await import('./white-chow-browser.mjs');
    await verifyWhiteChow({call,evaluate,select,until,shot,dimensions,delay,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.AI_RECOVERY) {
    const {verifyAlgorithms}=await import('./algorithms-browser.mjs');
    await verifyAlgorithms({call,evaluate,select,until,shot,dimensions,delay,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.NO_ICONS) {
    const {verifyNoIcons}=await import('./no-icons-browser.mjs');
    await verifyNoIcons({call,evaluate,select,until,shot,dimensions,delay,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.HAND_INPUT) {
    const {verifyHandInteraction}=await import('./hand-interaction-browser.mjs');
    await verifyHandInteraction({call,evaluate,select,until,shot,dimensions,delay,inspect,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.CHOW_TING) {
    const {verifyChowTing}=await import('./chow-ting-browser.mjs');
    await verifyChowTing({call,evaluate,select,until,shot,dimensions,delay,output});
    assert.deepEqual(issues,[]);assert.deepEqual([...externals],[]);
  } else if (process.env.WIDE_LAYOUT) {
    const { verifyWideLayout } = await import('./wide-layout-browser.mjs');
    await verifyWideLayout({ call, evaluate, select, until, shot, dimensions, delay, output });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.TILE_ART) {
    const { verifyTileArt } = await import('./tile-art-browser.mjs');
    await verifyTileArt({ call, evaluate, until, shot, dimensions, delay, output });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STAGE_NINE_AUDIO) {
    const { verifyVoiceReplacement } = await import('./stage-nine-browser.mjs');
    await verifyVoiceReplacement({ call, evaluate, inspect, select, until, dimensions, delay, shot, output });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STAGE_NINE) {
    const { verifyStageNine } = await import('./stage-nine-browser.mjs');
    await verifyStageNine({ call, evaluate, inspect, select, until, dimensions, delay, shot, output, encodeRecording });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STAGE_EIGHT && !formal) {
    const { verifyStageEight } = await import('./stage-eight-browser.mjs');
    await verifyStageEight({ call, evaluate, select, until, dimensions, delay, shot, output, encodeRecording });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STAGE_SEVEN) {
    const { verifyStageSeven } = await import('./stage-seven-browser.mjs');
    await verifyStageSeven({ call, evaluate, select, until, dimensions, delay, shot, output, encodeRecording });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STAGE_SIX) {
    const { verifyStageSix } = await import('./stage-six-browser.mjs');
    await verifyStageSix({ call, evaluate, inspect, select, shot, dimensions, until, tableReady, delay, output, encodeRecording });
    assert.deepEqual(issues, []);
  } else if (formal) {
    const { verifyGame } = await import('./live-browser.mjs');
    await verifyGame({ base, output, call, evaluate, until, inspect, tableReady, homeReady, dimensions, select,
      delay, escape, shot, encodeRecording });
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.HOME_BASELINE) {
    await evaluate("location.hash = '/home'");
    await until(() => evaluate("Boolean(document.querySelector('.lobby'))"));
    await shot('home-original-1440x900');
  } else if (process.env.STAGE_THREE) {
    await until(tableReady);
    if (process.env.PROFILE) {
      const rendererName = await evaluate(`(() => {
        const gl = document.querySelector('[data-table-canvas] canvas').getContext('webgl2');
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      })()`);
      const profile = await evaluate(`new Promise(resolve => {
        const table = document.querySelector('[data-table-canvas]');
        const first = table.measure();
        const start = performance.now();
        let last = first.frames;
        let previous = start;
        const frameTimes = [];
        const calls = [];
        let frameInfo;
        table.playDemo('deal');
        function sample() {
          const info = table.measure();
          if (info.frames !== last) {
            const now = performance.now();
            frameTimes.push((now - previous) / (info.frames - last));
            calls.push(info.draws);
            previous = now;
            last = info.frames;
            frameInfo = info;
          }
          if (info.busy) requestAnimationFrame(sample);
          else resolve({ ms: performance.now() - start, frames: info.frames - first.frames,
            drawCalls: Math.max(...calls), triangles: frameInfo?.triangles,
            geometricResources: info.geometries, textures: info.textures,
            averageFrameMs: frameTimes.reduce((sum, value) => sum + value, 0) / frameTimes.length });
        }
        requestAnimationFrame(sample);
      })`);
      const result = { rendererName, ...profile, fps: profile.frames / (profile.ms / 1000) };
      await writeFile(join(output, process.env.HARDWARE ? 'hardware-probe.json' : 'software-profile.json'), JSON.stringify(result, null, 2));
      console.log(JSON.stringify(result));
    } else if (process.env.RECORD) {
      await dimensions(1100, 690);
      await call('Page.startScreencast', { format: 'jpeg', quality: 87, maxWidth: 960, maxHeight: 604, everyNthFrame: 2 });
      await delay(500);
      await toolAction('[data-demo-action="continuous"]');
      await until(async () => (await inspect()).snapshot.settled, 42000);
      await delay(1150);
      await toolAction('[data-demo-action="drawn"]');
      await until(async () => !(await inspect()).busy);
      await delay(900);
      await encodeRecording('stage-three.mp4');
    } else {
      const results = {};
      const action = selector => toolAction('[data-demo-action="' + selector + '"]');
      const idle = () => until(async () => !(await inspect()).busy, 42000);
      const mark = type => until(async () => (await inspect()).feedback.some(event => event.type === type), 42000);
      async function frozenShot(name) {
        await evaluate("document.querySelector('[data-table-canvas]').freeze(true)");
        try { await shot(name); }
        finally { await evaluate("document.querySelector('[data-table-canvas]').freeze(false)"); }
      }
      await action('opening');
      await mark('OPEN');
      await shot('opening');
      await mark('DICE');
      await shot('dice');
      await mark('SHUFFLE');
      await shot('shuffle');
      await mark('STACK');
      await delay(280);
      await shot('wall-stack');
      const beforeDeal = await inspect();
      const startDeal = performance.now();
      await mark('DEAL');
      await delay(260);
      await frozenShot('deal');
      await mark('REVEAL_BAO');
      const endDeal = await inspect();
      results.dealSample = {
        ms: performance.now() - startDeal, rendered: endDeal.frames - beforeDeal.frames,
        draws: endDeal.draws, triangles: endDeal.triangles, textures: endDeal.textures,
        geometries: endDeal.geometries,
      };
      await mark('SORT');
      await frozenShot('sort');
      await idle();
      await shot('opening-ready');
      let info = await inspect();
      assert.deepEqual(info.snapshot.counts, [0, 13, 13, 13]);
      assert.equal(info.hand.length, 14);
      assert.equal(info.unknownRackFaces, 0);
      assert.equal(info.hand.at(-1).id, info.snapshot.drawnId);
      assert.equal(info.visibleModels, 14 + 39 + info.snapshot.wall + 1);
      assert.equal(info.snapshot.indicator.face, 'Hatsu');
      assert.equal(info.snapshot.bao, 'Haku');
      results.opening = info.feedback;
      await action('draw-south');
      await mark('DRAW');
      await shot('draw');
      await idle();
      info = await inspect();
      assert.equal(info.snapshot.counts[1], 14);
      assert.equal(info.snapshot.canDiscard, false);
      assert.equal(info.unknownRackFaces, 0);
      await toolAction('[aria-label="重置"]');
      await action('continuous');
      await mark('DICE');
      await select('[aria-label="暂停动画"]');
      await delay(300);
      const paused = await inspect();
      await delay(390);
      assert.equal((await inspect()).snapshot.revision, paused.snapshot.revision);
      await select('[aria-label="恢复动画"]');
      await until(async () => (await inspect()).snapshot.revision > paused.snapshot.revision);
      await select('[aria-label="游戏菜单"]');
      await select('[aria-label="演示设置"]');
      const suspended = await inspect();
      await delay(420);
      assert.equal((await inspect()).snapshot.revision, suspended.snapshot.revision);
      await escape();
      await until(() => evaluate("!document.querySelector('dialog[open]')"));
      await select('[aria-label="跳过动画"]');
      await idle();
      assert.ok((await inspect()).snapshot.settled);
      assert.equal(await evaluate("document.querySelector('.action-row .commit-button').disabled"), true);
      await toolAction('[aria-label="重置"]');
      await action('continuous');
      for (const [type, file] of [
        ['DISCARD', 'discard'], ['FLY_BAO', 'fly-bao'], ['CHOW', 'chow'], ['PONG', 'pong'], ['EXPOSED_KONG', 'exposed-kong'],
        ['CONCEALED_KONG', 'concealed-kong'], ['ADDED_KONG', 'added-kong'], ['FOUR_BAO', 'four-bao'], ['HU', 'self-draw'],
      ]) {
        await mark(type);
        await delay(115);
        await frozenShot(file);
      }
      await idle();
      info = await inspect();
      results.continuous = info.feedback;
      assert.ok(info.snapshot.settled);
      assert.equal(info.unknownRackFaces, 0);
      assert.equal(new Set(info.feedback.map(event => event.id)).size, info.feedback.length);
      assert.ok(info.feedback.some(event => event.type === 'FLY_BAO'));
      await shot('settlement');
      await action('drawn');
      await delay(330);
      await shot('drawn');
      await idle();
      await toolAction('[aria-label="重置"]');
      const beforeCancel = await inspect();
      await select('.hint-button');
      const choice = (await inspect()).hand[1];
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: choice.x, y: choice.y, button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: choice.x, y: choice.y, button: 'left', clickCount: 1 });
      await until(async () => (await inspect()).hand.some(card => card.id === choice.id && card.selected));
      const recommended = (await inspect()).hand.find(card => card.recommended).id;
      await action('sort');
      await idle();
      assert.ok((await inspect()).hand.some(card => card.id === choice.id && card.selected));
      assert.ok((await inspect()).hand.some(card => card.id === recommended && card.recommended));
      await toolAction('[aria-label="掷骰"]');
      await mark('DICE');
      await action('cancel');
      await idle();
      assert.equal((await inspect()).snapshot.revision, beforeCancel.snapshot.revision + 2);
      await toolAction('[aria-label="掷骰"]');
      await idle();
      assert.deepEqual((await inspect()).dice, [3, 5]);
      await toolAction('[aria-label="重置"]');
      await action('continuous');
      await mark('DICE');
      await dimensions(390, 844);
      await idle();
      assert.ok((await inspect()).snapshot.settled);
      assert.equal((await inspect()).unknownRackFaces, 0);
      await dimensions(1440, 900);
      await until(async () => (await inspect()).width === 1440);
      await toolAction('[aria-label="重置"]');
      await action('continuous');
      await mark('DICE');
      const lost = await evaluate(`(() => {
        const gl = document.querySelector('[data-table-canvas] canvas').getContext('webgl2');
        window.recovery = gl.getExtension('WEBGL_lose_context');
        if (!window.recovery) return false;
        window.recovery.loseContext();
        return true;
      })()`);
      if (lost) {
        await until(() => evaluate("Boolean(document.querySelector('.scene-error'))"));
        await delay(180);
        await evaluate('window.recovery.restoreContext()');
        await until(() => evaluate("!document.querySelector('.scene-error')"));
        await idle();
        assert.ok((await inspect()).snapshot.settled);
      } else await select('[aria-label="跳过动画"]');
      results.contextRecovery = lost;
      await toolAction('[aria-label="重置"]');
      await select('[aria-label="游戏菜单"]');
      await select('[aria-label="演示设置"]');
      await select('.motion-option input');
      await escape();
      await until(() => evaluate("!document.querySelector('dialog[open]')"));
      results.dicePairs = await evaluate(`(() => {
        const table = document.querySelector('[data-table-canvas]');
        for (let first = 1; first <= 6; first++) for (let second = 1; second <= 6; second++) {
          if (!table.playDemo('dice', { dice: [first, second] }) || table.inspect().dice.join() !== [first, second].join()) return false;
        }
        return 36;
      })()`);
      assert.equal(results.dicePairs, 36);
      results.rendererName = await evaluate(`(() => {
        const gl = document.querySelector('[data-table-canvas] canvas').getContext('webgl2');
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      })()`);
      await writeFile(join(output, 'animation-results.json'), JSON.stringify(results, null, 2));
      console.log(JSON.stringify({ ...results, opening: results.opening.map(event => event.type), continuous: results.continuous.map(event => event.type) }));
    }
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STAGE_TWO) {
    await homeReady();
    assert.equal(await evaluate("location.hash"), '#/home');
    log.homeReadyMs = Math.round(performance.now() - started);
    const visitSetup = async () => {
      await select('.start-game');
      await until(() => evaluate("Boolean(document.querySelector('.setup-form'))"));
      await delay(370);
      assert.equal(await evaluate("document.querySelectorAll('canvas').length"), 0);
    };
    const returnHome = async () => {
      await select('.setup-close');
      await homeReady();
      await delay(250);
      assert.equal(await evaluate("document.querySelectorAll('canvas').length"), 1);
    };
    if (process.env.STATIC) {
      await visitSetup();
      await select('.setup-submit button');
      await until(() => evaluate("Boolean(document.querySelector('[data-table-canvas] canvas'))"));
      await evaluate("location.hash = '/tiles'");
      await until(() => evaluate("document.images.length === 34 && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)"));
      console.log('Production subpath passed:', base);
    } else if (process.env.RECORD) {
      await dimensions(1280, 800);
      await call('Page.startScreencast', { format: 'jpeg', quality: 87, maxWidth: 960, maxHeight: 620 });
      await delay(1400);
      await visitSetup();
      await select('input[value=challenge]');
      await delay(800);
      await select('.setup-submit button');
      await until(tableReady);
      await delay(900);
      await toolAction('[aria-label="掷骰"]');
      await delay(2100);
      await evaluate("location.hash = '/home'");
      await homeReady();
      await delay(420);
      await select('[aria-label="设置"]');
      await delay(850);
      await select('.settings-sections button:nth-child(2)');
      await delay(1200);
      await encodeRecording('stage-two.mp4');
    } else {
      const first = process.env.ROUND_ONE;
      const viewports = first ? [[1440, 900], [390, 844], [844, 390]]
        : [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [844, 390]];
      for (const [width, height] of viewports) {
        await dimensions(width, height);
        await delay(330);
        await evaluate('document.activeElement.blur()');
        assert.ok(await evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'));
        assert.ok(await evaluate("document.querySelector('.start-game').getBoundingClientRect().bottom <= innerHeight"));
        await shot('home-' + width + 'x' + height);
        if (width === 390) {
          const { x, y } = await evaluate(`(() => {
            const box = document.querySelector('.start-game').getBoundingClientRect();
            return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          })()`);
          await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await until(() => evaluate("Boolean(document.querySelector('.setup-form'))"));
          await delay(390);
        } else await visitSetup();
        assert.ok(await evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'));
        assert.ok(await evaluate("document.querySelector('.setup-submit button').getBoundingClientRect().bottom <= innerHeight"));
        assert.deepEqual(await evaluate(`['difficulty','speed'].map(key => document.querySelector('[name='+key+']:checked').value)`), ['casual', 'normal']);
        assert.ok(await evaluate("[...document.querySelectorAll('.setup-toggles input')].every(input => input.checked)"));
        await shot('setup-' + width + 'x' + height);
        await returnHome();
        await select('[aria-label="设置"]');
        await delay(250);
        assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"), true);
        assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'), '关闭');
        await shot('settings-' + width + 'x' + height);
        await escape();
        await until(() => evaluate("!document.querySelector('dialog[open]')"));
        assert.equal(await evaluate('document.activeElement.getAttribute("aria-label")'), '设置');
        log.viewports.push({ width, height });
      }
      if (!first) {
        await dimensions(1440, 900);
        const moving = await homeInfo();
        await delay(300);
        assert.ok((await homeInfo()).frames > moving.frames);
        await select('[aria-label="设置"]');
        await select('.settings-sections button:nth-child(2)');
        assert.equal(await evaluate(`document.querySelector('[aria-label="背景音乐"]').checked`), true);
        await select('[aria-label="背景音乐"]');
        await select('[aria-label="背景音乐"]');
        await evaluate(`(() => {
          const slider = document.querySelector('[aria-label="音乐音量"]');
          slider.value = 62;
          slider.dispatchEvent(new Event('input', { bubbles: true }));
        })()`);
        await shot('settings-audio');
        await select('.settings-sections button:first-child');
        await select('.motion-option input');
        await escape();
        await until(() => evaluate("!document.querySelector('dialog[open]')"));
        assert.equal((await homeInfo()).active, false);
        await evaluate("window.previousHomeGL = document.querySelector('[data-home-canvas] canvas').getContext('webgl2')");
        await visitSetup();
        await until(() => evaluate('previousHomeGL.isContextLost()'));
        await select('input[value=challenge]');
        await select('input[value=relaxed]');
        await select('[aria-label="自动理牌"]');
        await select('.setup-submit button');
        await until(tableReady);
        await until(async () => Boolean((await inspect()).snapshot.bao), 45000);
        assert.equal(await evaluate("location.hash"), '#/game');
        assert.ok((await inspect()).feedback.some(event => event.type === 'DEAL'));
        await evaluate("location.hash = '/home'");
        await homeReady();
        const timeOrigin = await evaluate('performance.timeOrigin');
        await call('Page.reload');
        await until(async () => {
          try { return (await evaluate('performance.timeOrigin')) !== timeOrigin; }
          catch { return false; }
        });
        await homeReady();
        await select('[aria-label="设置"]');
        await select('.settings-sections button:nth-child(2)');
        assert.deepEqual(await evaluate(`[document.querySelector('[aria-label="背景音乐"]').checked,
          Number(document.querySelector('[aria-label="音乐音量"]').value)]`), [true, 62]);
        await escape();
        await until(() => evaluate("!document.querySelector('dialog[open]')"));
        await visitSetup();
        assert.deepEqual(await evaluate(`['difficulty','speed'].map(key => document.querySelector('[name='+key+']:checked').value)`), ['challenge', 'relaxed']);
        assert.ok(await evaluate("[...document.querySelectorAll('.setup-toggles input')].every(input => !input.checked)"));
        await returnHome();
        for (let step = 0; step < 10; step++) {
          await evaluate("location.hash = '/prototype'");
          await until(tableReady);
          assert.equal(await evaluate("document.querySelectorAll('canvas').length"), 1);
          await evaluate("location.hash = '/home'");
          await homeReady();
          await delay(270);
          assert.equal(await evaluate("document.querySelectorAll('canvas').length"), 1);
          const { textures, geometries, frames } = await homeInfo();
          log.repeatedMounts.push({ textures, geometries, frames });
        }
        assert.equal(new Set(log.repeatedMounts.map(({ textures, geometries }) => textures + ':' + geometries)).size, 1);
        await select('[aria-label="设置"]');
        await select('.motion-option input');
        await escape();
        await until(() => evaluate("!document.querySelector('dialog[open]')"));
        await until(async () => (await homeInfo())?.active === true);
        await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
        await until(async () => !(await homeInfo()).active);
      }
      await writeFile(join(output, 'launch-results.json'), JSON.stringify(log, null, 2));
      console.log(JSON.stringify(log));
    }
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
  } else if (process.env.STATIC) {
    await until(() => evaluate("document.querySelector('canvas')?.width > 10 && performance.getEntriesByType('resource').filter(r => r.name.includes('/tiles/') && /\\.(svg|png)$/.test(r.name)).length >= 24"));
    await delay(350);
    await shot('production-subpath');
    await evaluate("location.hash = '/tiles'");
    await until(() => evaluate("document.images.length === 34 && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)"));
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
    console.log('Production subpath passed:', base);
    process.exitCode = 0;
  } else {
  await until(tableReady);
  log.firstTexturedTableMs = Math.round(performance.now() - started);
  await delay(220);
  if (process.env.RECORD) {
    await dimensions(1080, 640);
    await call('Page.startScreencast', { format: 'jpeg', quality: 84, maxWidth: 960, maxHeight: 580 });
    async function pointer(type, x, y) {
      await call('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left',
        buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    }
    await evaluate("location.hash = '/tiles'");
    const center = await until(() => evaluate(`(() => {
      const canvas = document.querySelector('.model-scene canvas');
      if (!canvas) return null;
      const bounds = canvas.getBoundingClientRect();
      return [bounds.x + bounds.width / 2, bounds.y + bounds.height / 2];
    })()`));
    await delay(550);
    await pointer('mousePressed', ...center);
    for (let offset = 0; offset < 200; offset += 10) {
      await pointer('mouseMoved', center[0] + offset, center[1] + offset / 6);
      await delay(32);
    }
    await pointer('mouseReleased', center[0] + 200, center[1] + 33);
    await delay(450);
    await evaluate("location.hash = '/prototype'");
    await until(tableReady);
    await delay(600);
    const { x, y } = (await inspect()).hand[5];
    await pointer('mousePressed', x, y);
    await pointer('mouseReleased', x, y);
    await delay(600);
    await select('.table-controls .commit-button');
    await delay(850);
    await toolAction('[aria-label="掷骰"]');
    await delay(1950);
    await toolAction('[data-demo-action="deal"]');
    await delay(2100);
    await encodeRecording('webgl-demo.mp4');
  } else if (process.env.ROUND_ONE) {
    await shot('round-one-1440x900');
  } else {
    for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844], [844, 390]]) {
      await dimensions(width, height);
      await until(async () => (await inspect())?.width === width);
      await delay(190);
      await shot('table-' + width + 'x' + height);
      const info = await inspect();
      assert.equal(info.failedTextures, 0);
      assert.ok(info.hand.every(tile => tile.visible && tile.bottom <= height + 1 &&
        tile.left >= -1 && tile.right <= width + 1), JSON.stringify({ width, height, hand: info.hand }));
      if (width === 390) assert.ok(info.hand.every(tile => tile.width >= 38));
      assert.equal(await evaluate('document.documentElement.scrollWidth'), width);
      const collisions = await evaluate(`(() => {
        const info = document.querySelector('[data-table-canvas]').inspect();
        const actions = document.querySelector('.action-row').getBoundingClientRect();
        const racks = [...info.opposingRacks, actions];
        return [...document.querySelectorAll('.player')].flatMap((seat, index) => {
          const bounds = seat.getBoundingClientRect();
          return racks.filter(tile => tile.left < bounds.right && tile.right > bounds.left &&
            tile.top < bounds.bottom && tile.bottom > bounds.top).map(() => index);
        });
      })()`);
      assert.deepEqual(collisions, [], width + 'x' + height + ' avatar covering an opponent rack');
      assert.ok(await evaluate(`[...document.querySelectorAll('.player, .action-row')].every(element => {
        const {left, right, top, bottom} = element.getBoundingClientRect();
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
      })`));
      log.viewports.push({ width, height, draws: info.draws, triangles: info.triangles, geometries: info.geometries,
        textures: info.textures, renderMs: +info.renderMs.toFixed(1),
        bottomGap: +(height - Math.max(...info.hand.map(tile => tile.bottom))).toFixed(1),
        minTileWidth: +Math.min(...info.hand.map(tile => tile.width)).toFixed(1) });
      if (width === 390 || width === 844) {
        const tile = info.hand[13];
        await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tile.x, y: tile.y }] });
        await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await until(async () => (await inspect()).hand[13].lift > (width === 390 ? 0.4 : 0.31));
        await toolAction('[aria-label="重置"]');
      }
    }
    await dimensions(1440, 900);
    await until(async () => (await inspect())?.width === 1440);
    await select('.hint-button');
    const { x, y, id: selectedId } = (await inspect()).hand[6];
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await until(async () => (await inspect()).hand[6].lift > 0.31);
    await shot('selected-and-hint');
    await select('.table-controls .commit-button');
    await shot('discard-animation');
    await until(async () => !(await inspect()).hand.some(card => card.id === selectedId));
    await toolAction('[aria-label="掷骰"]');
    await delay(210);
    await shot('dice-in-motion');
    await until(async () => (await inspect()).dice.join() === '3,5');
    await shot('dice-result');
    log.animation = await evaluate(`new Promise(resolve => {
      const stage = document.querySelector('[data-table-canvas]');
      const start = stage.inspect().frames;
      const now = performance.now();
      document.querySelector('[aria-label="演示工具"]').click();
      requestAnimationFrame(() => {
        document.querySelector('[data-demo-action="deal"]').click();
        setTimeout(() => {
          const seconds = (performance.now() - now) / 1000;
          resolve({ seconds, rendered: stage.inspect().frames - start });
        }, 1100);
      });
    })`);
    await shot('dealing');
    await until(() => evaluate("!document.querySelector('[aria-label=跳过动画]')"));
    await toolAction('[data-demo-action="draw"]');
    await until(() => evaluate("Boolean(document.querySelector('[aria-label=跳过动画]'))"));
    await select('[aria-label="跳过动画"]');
    for (const [key, name] of [['chow', '吃'], ['pong', '碰'], ['kong', '杠']]) {
      await select('[data-claim="' + key + '"]');
      await until(() => evaluate("Boolean(document.querySelector('[aria-label=跳过动画]'))"));
      await until(() => evaluate("!document.querySelector('[aria-label=跳过动画]')"));
      assert.ok((await evaluate("document.querySelector('[role=status]').textContent")).includes(name));
    }
    await shot('meld');
    await select('[data-claim="hu"]');
    await until(async () => (await inspect()).feedback.some(event => event.type === 'HU'));
    await until(async () => !(await inspect()).busy);
    await select('[data-claim="pass"]');
    assert.match(await evaluate("document.querySelector('[role=status]').textContent"), /已跳过/);
    await select('[aria-label="游戏菜单"]');
    await select('[aria-label="演示设置"]');
    await select('.motion-option input');
    await escape();
    await until(() => evaluate("!document.querySelector('dialog[open]')"));
    await toolAction('[aria-label="掷骰"]');
    assert.deepEqual((await inspect()).dice, [3, 5]);
    await evaluate("location.hash = '/tiles'");
    await until(() => evaluate("document.images.length === 34 && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)"));
    await until(() => evaluate("Boolean(document.querySelector('.model-scene canvas'))"));
    assert.deepEqual(await evaluate(`Promise.all([...document.querySelectorAll('.faces button')].map(async tile => {
      const image = tile.querySelector('img');
      if (image.src.endsWith('.png')) {
        return image.naturalWidth === 512 && image.naturalHeight === 768 ? null : image.src;
      }
      const markup = await (await fetch(image.src)).text();
      const document = new DOMParser().parseFromString(markup, 'image/svg+xml');
      const rank = image.src.match(/(?:Pin|Sou)([1-9])\\.svg$/)?.[1];
      const matches = document.querySelector('title')?.textContent === tile.textContent.trim()
        && (!rank || document.querySelectorAll('[data-pip]').length === Number(rank));
      return matches ? null : image.src;
    })).then(results => results.filter(Boolean))`), []);
    await delay(420);
    log.gallery = 34;
    await shot('gallery-front');
    await select('.model-controls button:nth-child(2)');
    await delay(130);
    await shot('gallery-back');
    await select('.model-controls button:nth-child(3)');
    await delay(130);
    await shot('gallery-side');
    await select('.model-controls button:nth-child(5)');
    await delay(130);
    await shot('gallery-flat');
    for (const index of Array.from({ length: 34 }, (_, i) => i).filter(i => i !== 4)) {
      await evaluate("document.querySelectorAll('.faces button')[" + index + "].click()");
      await until(() => evaluate("document.querySelector('.model-scene').inspect().loaded >= " + (index < 4 ? index + 2 : index + 1)));
    }
    assert.equal(await evaluate("document.querySelector('.model-scene').inspect().loaded"), 34);
    assert.equal(await evaluate("document.querySelector('.model-scene').inspect().failedTextures"), 0);
    await select('.model-controls button:nth-child(1)');
    await select('.face-group:nth-child(3) .faces button:first-child');
    await delay(170);
    await shot('gallery-bird');
    for (let count = 0; count < 4; count++) {
      await evaluate("location.hash = '/prototype'");
      await until(tableReady);
      await delay(300);
      const info = await inspect();
      log.repeatedMounts.push({ textures: info.textures, geometries: info.geometries });
      if (count === 3) {
        await select('[aria-label="游戏菜单"]');
        await select('[aria-label="声音设置"]');
        assert.deepEqual(await evaluate("[...document.querySelectorAll('.settings-body [role=switch]')].map(control => control.getAttribute('aria-label'))"),
          ['背景音乐', '动作音效', '中文语音']);
        await escape();
        await until(() => evaluate("!document.querySelector('dialog[open]')"));
        await select('#game-menu button:last-child');
        assert.equal(await evaluate("Boolean(document.querySelector('dialog[open]'))"), true);
        await select('dialog[open] .commit-button');
      } else {
        await evaluate("location.hash = '/home'");
      }
      await until(() => evaluate("!document.querySelector('[data-table-canvas]')"));
    }
    assert.equal(new Set(log.repeatedMounts.map(item => JSON.stringify(item))).size, 1);
    assert.deepEqual(issues, []);
    assert.deepEqual([...externals], []);
    console.log(JSON.stringify(log, null, 2));
    await writeFile(join(output, 'browser-results.json'), JSON.stringify(log, null, 2));
  }
  }
} finally {
  ws?.close();
  browser.kill();
  await delay(500);
  if (!process.env.MULTI_SAVE_REOPEN) await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}
