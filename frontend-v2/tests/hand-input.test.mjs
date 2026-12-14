import test from 'node:test';
import assert from 'node:assert/strict';
import { bindHandInput } from '../src/game3d/hand-input.js';

function setup() {
  const canvas = new EventTarget(), selected = [], discarded = [];
  let active = true, revision = 1;
  const input = bindHandInput(canvas, {
    enabled: () => active, version: () => revision,
    hit: event => event.clientX < 0 ? null : event.clientX < 50 ? 'physical-a' : 'physical-b',
    select: id => selected.push(id), discard: id => discarded.push(id),
  });
  const send = (type, options = {}) => canvas.dispatchEvent(Object.assign(new Event(type), {
    button: 0, isPrimary: true, pointerId: 1, clientX: 20, clientY: 20, ...options,
  }));
  const tap = (options = {}) => { send('pointerdown', options); send('pointerup', options); };
  return { input, selected, discarded, send, tap, active: value => active = value, next: () => revision++ };
}

test('单击保留选牌；原生双击只能提交同一实体，且每次双击只提交一次', () => {
  const h = setup();
  h.tap(); assert.deepEqual(h.selected, ['physical-a']); assert.deepEqual(h.discarded, []);
  h.tap({clientX:70}); h.send('dblclick',{clientX:70}); assert.deepEqual(h.discarded, []);
  h.tap(); h.tap(); h.send('dblclick'); h.send('dblclick');
  assert.deepEqual(h.discarded, ['physical-a']);
  h.input.dispose();
});

test('暂停、过期回合、拖动、取消、多指与非主键不会误提交出牌', () => {
  for (const kind of ['blocked','revision','drag','cancel','multi','right','outside']) {
    const h = setup(); h.tap();
    if (kind === 'blocked') h.active(false);
    if (kind === 'revision') h.next();
    const options = kind === 'right' ? {button:2} : kind === 'outside' ? {clientX:-20} : {};
    h.send('pointerdown', options);
    if (kind === 'drag') h.send('pointermove', {clientX:40});
    if (kind === 'cancel') h.send('pointercancel');
    if (kind === 'multi') h.send('pointermove', {pointerId:2});
    h.send('pointerup', options); h.send('dblclick', options);
    assert.deepEqual(h.discarded, [], kind); h.input.dispose();
  }
});

test('同步快照或卸载后清除待双击事件，旧画布不能继续触发操作', () => {
  const h = setup(); h.tap(); h.input.reset(); h.tap(); h.send('dblclick');
  assert.deepEqual(h.discarded, []);
  h.input.dispose(); const before = h.selected.length;
  h.tap(); h.tap(); h.send('dblclick');
  assert.equal(h.selected.length, before); assert.deepEqual(h.discarded, []);
});
