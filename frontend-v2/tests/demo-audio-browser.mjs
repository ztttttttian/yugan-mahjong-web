import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function verifyDemoAudio({ call, evaluate, select, until, delay, output }) {
  const audio = () => evaluate("document.querySelector('#app').inspectAudio()");
  const visible = selector => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))');
  const preference = values => evaluate(
    "document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('preferences').$patch(" +
    JSON.stringify(values) + ')');
  const ready = () => evaluate("document.querySelector('[data-table-canvas]')?.inspect?.()?.texturesReady");
  await until(ready, 30000);
  await preference({ animations: false, music: false, sound: true, voice: true, volume: 17, voiceVolume: 24 });
  await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: 5, y: 5, button: 'left', clickCount: 1 });
  await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 5, y: 5, button: 'left', clickCount: 1 });
  await until(async () => (await audio()).context === 'running');
  const report = [];
  const tool = async selector => {
    await select('.tools-toggle');
    await until(() => visible(selector + ':enabled'));
    await select(selector);
  };
  const action = name => tool(`[data-demo-action="${name}"]`);
  const reset = () => tool('[aria-label="重置"]');
  const snapshot = async since => {
    const state = await audio();
    const samples = state.samples.slice(since);
    return {
      active: state.active,
      effects: samples.filter(sample => sample.lane === 'effects' && sample.name !== 'ui').map(sample => sample.name),
      voice: samples.filter(sample => sample.lane === 'voice').map(sample => sample.name),
    };
  };
  async function verify(label, run, effects, voice = []) {
    const since = (await audio()).samples.length;
    await run();
    const actual = await until(async () => {
      const state = await snapshot(since);
      assert.ok(state.active.voice <= 1, label);
      return state.effects.length >= effects.length && state.voice.length >= voice.length && state;
    }, 45000).catch(async error => {
      throw new Error(label + ': ' + JSON.stringify(await snapshot(since)), { cause: error });
    });
    assert.deepEqual(actual.effects, effects, label);
    assert.deepEqual(actual.voice, voice, label);
    await until(async () => Object.values((await audio()).active).every(count => count === 0));
    const end = await snapshot(since);
    assert.deepEqual(end.effects, effects, label);
    assert.deepEqual(end.voice, voice, label);
    report.push({ label, effects, voice });
  }

  await verify('掷骰', () => tool('[aria-label="掷骰"]'), ['dice']);
  await verify('发牌', () => action('deal'), ['shuffle', 'deal']);
  await verify('洗牌及码牌', () => action('wash'), ['shuffle', 'open']);
  for (const key of ['draw-south', 'draw-west', 'draw-north']) {
    await verify(key, () => action(key), ['draw']);
  }
  await reset();
  await verify('本家先自动出牌再摸牌', () => action('draw'), ['discard', 'draw'], ['tiles/tong_4']);
  const tile = await evaluate(`(() => {
    const board = document.querySelector('[data-table-canvas]').inspect();
    const card = board.snapshot.own.find(item => item.face === 'Man1');
    return board.hand.find(item => item.id === card.id && item.visible);
  })()`);
  assert.ok(tile);
  async function selectTile() {
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: tile.x, y: tile.y, button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tile.x, y: tile.y, button: 'left', clickCount: 1 });
    await until(() => visible('.table-controls .commit-button:enabled'));
  }
  await verify('选牌无播报', selectTile, []);
  await verify('确认出牌', () => select('.table-controls .commit-button'), ['discard'], ['tiles/wan_1']);
  await verify('本家单独摸牌', () => action('draw'), ['draw']);
  await verify('理牌无专用音频', () => action('sort'), []);
  for (const [key, effect, voice] of [
    ['concealed', 'concealed-kong', 'system/angang'], ['added', 'added-kong', 'system/bugang'],
    ['four-bao', 'four-bao', 'actions/sibao'], ['self-draw', 'hu', 'actions/zimo'], ['drawn', 'drawn', 'actions/liuju'],
  ]) {
    await reset();
    await verify(key, () => action(key), [effect], [voice]);
  }
  await reset();
  await verify('飞宝', () => action('fly-bao'), ['discard', 'draw-bao', 'discard', 'fly-bao'],
    ['tiles/tong_4', 'tiles/white', 'actions/feibao']);
  await preference({ animations: true, speed: 'fast' });
  await verify('完整开局（有动画）', () => action('opening'), ['dice', 'dice', 'shuffle', 'open', 'deal'], ['system/game_start']);
  await until(() => evaluate("!document.querySelector('[data-table-canvas]').inspect().busy"));
  await preference({ animations: false });
  await verify('连续演示（无动画）', () => action('continuous'), [
    'dice', 'dice', 'shuffle', 'open', 'deal', 'discard', 'draw', 'draw', 'draw', 'draw-bao', 'discard', 'fly-bao',
    'discard', 'chow', 'discard', 'pong', 'discard', 'exposed-kong', 'concealed-kong', 'added-kong', 'four-bao', 'hu',
  ], ['system/game_start', 'tiles/tong_4', 'tiles/white', 'actions/feibao', 'actions/chi', 'tiles/tong_7',
    'actions/peng', 'system/minggang', 'system/angang', 'system/bugang', 'actions/sibao', 'actions/zimo']);

  await preference({ sound: false });
  await verify('关闭音效，保留语音', () => action('four-bao'), [], ['actions/sibao']);
  await preference({ sound: true, voice: false });
  await verify('关闭语音，保留音效', () => action('four-bao'), ['four-bao']);
  await preference({ voice: true });
  await action('continuous');
  await until(async () => (await audio()).active.voice === 1);
  await preference({ voice: false });
  assert.equal((await audio()).active.voice, 0);
  await reset();
  await delay(300);
  assert.deepEqual((await audio()).active, { effects: 0, voice: 0 });
  await preference({ voice: true });
  await verify('重置后再次播放', () => action('four-bao'), ['four-bao'], ['actions/sibao']);
  await action('continuous');
  await until(async () => (await audio()).active.voice === 1);
  await evaluate("location.hash = '/home'");
  await until(() => visible('.home-screen'));
  assert.deepEqual((await audio()).active, { effects: 0, voice: 0 });
  report.push({ label: '关闭语音立即停止，重置及离开场景清理两条音轨' });
  await writeFile(join(output, 'demo-audio-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
