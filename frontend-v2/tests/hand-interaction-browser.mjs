import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const { fixture } = require('../../tests/helpers.js');
const game = api.game;
const plain = [0,0,3,7,9,13,16,19,21,24,27,28,30,31];
const ready = [1,3,8,8,30,30,33];
const melds = [{seat:0,kind:'PONG',types:[21,21,21]}, {seat:0,kind:'CHOW',types:[22,23,24],fromSeat:3}];

export async function verifyHandInteraction({ call, evaluate, select, until, shot, dimensions, delay, inspect, output }) {
  const base = process.env.V2_URL || 'http://127.0.0.1:5174/';
  const report = { checks: [], viewports: [] };
  let serial = 0;
  const read = async () => game.restore(await evaluate('JSON.parse(localStorage.getItem("lintable.v2.game")).state'));
  const selfDiscards = state => state.actionLog.filter(a => a.type === 'DISCARD' && a.seat === 0);
  async function mount(state, {paused=false, animations=false} = {}) {
    await call('Page.navigate', {url:base+'?hand-prepare='+ ++serial+'#/setup'});
    await until(() => evaluate('!!document.querySelector(".setup-form")'));
    const preferences = {algorithm:'rules',difficulty:'casual',speed:'relaxed',sorted:true,animations,hints:true,music:false,sound:false};
    const save = {format:1,state:game.serialize(state),options:preferences,paused,tracking:{roundId:state.roundId,startedAt:null,decisions:[]}};
    await evaluate('localStorage.setItem("lintable.v2.preferences",'+JSON.stringify(JSON.stringify(preferences))+');localStorage.setItem("lintable.v2.game",'+JSON.stringify(JSON.stringify(save))+')');
    await call('Page.navigate', {url:base+'?hand-live='+serial+'#/game'});
    await until(async () => { const info=await inspect(); return info?.texturesReady && info.frames>0 && !info.busy; },25000);
  }
  async function click(point, count=1) {
    await call('Input.dispatchMouseEvent', {type:'mousePressed',x:point.x,y:point.y,button:'left',clickCount:count});
    await call('Input.dispatchMouseEvent', {type:'mouseReleased',x:point.x,y:point.y,button:'left',clickCount:count});
  }
  async function double(point) { await click(point); await click(point,2); }
  const ownState = () => game.adoptRules(fixture({currentSeat:0,bao:33,hands:[plain,[],[],[]]}));
  await dimensions(1536,960);
  await mount(ownState());
  const before = await read(), hand = (await inspect()).hand;
  const first = hand.find(card => api.tile(card.id).type === 0);
  const twin = hand.find(card => card.id !== first.id && api.tile(card.id).type === 0);
  await click(first);
  await until(async () => (await inspect()).hand.some(card => card.id === first.id && card.selected));
  assert.equal((await read()).revision,before.revision);
  await click(twin,2);
  assert.equal((await read()).revision,before.revision,'同牌种不同实体连击不能出牌');
  assert.equal((await inspect()).hand.find(card=>card.id===twin.id).selected,true);
  report.checks.push('单击只选牌；快速点击两张同图案、不同实体的牌不出牌');

  const target = (await inspect()).hand.find(card => api.tile(card.id).type === 7);
  await double(target);
  await until(async () => selfDiscards(await read()).length===1);
  let after = await read();
  assert.equal(selfDiscards(after)[0].tileId,target.id);
  assert.equal(after.players[0].hand.includes(target.id),false);
  assert.equal(after.players[0].hand.length,13);
  assert.equal(game.assertState(after),true);
  await click(target,3); await click(target,4);
  assert.equal(selfDiscards(await read()).length,1);
  await shot('01-double-click-discard');
  report.checks.push('真实画布双击同一张手牌只提交一次合法弃牌，后续连击不会重复提交');

  await mount(ownState());
  const confirm = (await inspect()).hand[3];
  await click(confirm);
  await until(() => evaluate('!!document.querySelector(".live-controls .commit-button:enabled")'));
  await select('.live-controls .commit-button:enabled');
  await until(async () => selfDiscards(await read()).length===1);
  assert.equal(selfDiscards(await read())[0].tileId,confirm.id);
  report.checks.push('原有单击选牌加确认出牌仍可使用');

  await mount(ownState());
  await select('[aria-label="暂停游戏"]');
  const paused = await read(), point = (await inspect()).hand[3];
  await double(point);
  assert.deepEqual(await read(),paused);
  await select('[aria-label="继续游戏"]');
  await select('[aria-label="游戏菜单"]');
  await select('.game-menu button');
  await until(() => evaluate('!!document.querySelector("dialog[open]")'));
  const modal = await read();
  await double(point);
  assert.deepEqual(await read(),modal);
  if(await evaluate('!!document.querySelector("dialog[open]")')) await select('dialog[open] [aria-label="关闭"]');
  await mount(game.adoptRules(fixture({currentSeat:2,bao:33,hands:[plain.slice(0,13),[],[],[]]})));
  const otherTurn = await read();
  await double((await inspect()).hand[3]);
  assert.deepEqual(await read(),otherTurn);
  await until(() => evaluate('document.querySelector("[data-live-status]")?.textContent.includes("正在思考")'));
  await shot('02-thinking-status-bottom-right');
  report.checks.push('暂停、设置弹窗和电脑回合不能通过双击出牌，思考提示已独立放到右下角');

  const waits = game.adoptRules(fixture({currentSeat:2,bao:33,hands:[ready,[],[],[]],melds}));
  for (const [width,height] of [[2560,1440],[2048,1232],[1536,960],[1280,720],[1000,580],[390,844],[844,390],[320,700]]) {
    await dimensions(width,height);
    await mount(waits,{paused:true});
    const layout = await evaluate(`(() => {
      const status=document.querySelector('[data-live-status]'),ting=document.querySelector('[data-ting-button]');
      const box=element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      const a=box(status),b=box(ting),hit=document.elementFromPoint((a.left+a.right)/2,(a.top+a.bottom)/2);
      return {status:a,ting:b,text:status.textContent,detached:!status.closest('.live-controls'),transparent:!hit?.closest('[data-live-status]'),overflow:document.documentElement.scrollWidth>innerWidth};
    })()`);
    const {status:a,ting:b}=layout;
    const handTop=Math.min(...(await inspect()).hand.map(card=>card.top));
    assert.ok(a.bottom+8<=handTop && b.bottom+8<=handTop,'右下提示和听按钮必须位于手牌上方');
    assert.ok((a.left+a.right)/2>width/2 && a.top>height/2,JSON.stringify(layout));
    assert.ok(a.left>=0 && a.right<=width && a.top>=0 && a.bottom<=height,JSON.stringify(layout));
    assert.ok(a.right+8<=b.left || a.bottom+8<=b.top || b.bottom+8<=a.top,'状态与听按钮不能相互覆盖');
    assert.equal(layout.detached,true); assert.equal(layout.transparent,true); assert.equal(layout.overflow,false);
    report.viewports.push({width,height,status:a,ting:b});
    if(width===2048 || width===390 || width===844) await shot('03-status-and-ting-'+width+'x'+height);
  }
  report.checks.push('八种尺寸下提示处于右下、与听按钮错开，不接管画布点击且页面无横向溢出');

  await dimensions(1536,960);
  await mount(ownState(),{animations:true});
  const animated = (await inspect()).hand[4];
  await double(animated);
  await until(async () => selfDiscards(await read()).length===1);
  await double(animated);
  await delay(350);
  assert.equal(selfDiscards(await read()).length,1);
  report.checks.push('开启三维动画时双击仍可出牌，动画及后续回合拒绝重复出牌');
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({checks:report.checks,viewports:report.viewports.length},null,2));
}
