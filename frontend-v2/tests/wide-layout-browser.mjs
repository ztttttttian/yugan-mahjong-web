import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const viewports = [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[844,390]];

export async function verifyWideLayout({ call, evaluate, select, until, shot, dimensions, delay, output }) {
  const q = selector => evaluate('Boolean(document.querySelector(' + JSON.stringify(selector) + '))');
  const go = page => evaluate('location.hash=' + JSON.stringify(page));
  const change = (selector, value) => evaluate(`(() => {
    const control = document.querySelector(${JSON.stringify(selector)});
    control.value = ${JSON.stringify(value)};
    control.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  const overflow = () => evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  await go('/algorithm');
  await until(() => q('.lab-flow ol button'));
  await delay(250);
  await shot('algorithm-overview');
  await select('[data-module=hu]');
  await until(() => q('.lab-run'));
  await select('.lab-run');
  await until(() => q('.lab-proof'));
  await shot('algorithm-hu');
  await select('[data-module=shape]');
  await until(() => q('.lab-run'));
  await select('.lab-run');
  await until(() => q('.lab-effective canvas'));
  await shot('algorithm-shape');
  await select('[data-module=discard]');
  await until(() => q('.lab-run'));
  await select('.lab-run');
  await until(() => q('.lab-chart canvas'));
  await change('.lab-results select','value');
  const measurements = [];
  for (const [width,height] of viewports) {
    await dimensions(width,height);
    await until(() => evaluate(`[...document.querySelectorAll('.lab-chart')].every(el => {
      const canvas = el.querySelector('canvas');
      return canvas && Math.abs(canvas.getBoundingClientRect().width - el.getBoundingClientRect().width) < 2;
    })`));
    const box = await evaluate(`(() => {
      const nav = document.querySelector('.lab-nav').getBoundingClientRect();
      const editor = document.querySelector('.hand-lab > .lab-editor').getBoundingClientRect();
      const result = document.querySelector('.hand-lab > .lab-results').getBoundingClientRect();
      const close = document.querySelector('.lab-close');
      return { left:nav.left, sidebarWidth:nav.width, sidebarHeight:nav.height, inputTop:editor.top,
        outputTop:result.top, outputWidth:result.width, close:getComputedStyle(close).position };
    })()`);
    assert.equal(await overflow(),0);
    assert.equal(box.close,'fixed');
    if (width > 850 && height > 510) {
      assert.equal(box.left,0);
      assert.equal(box.sidebarHeight,height);
      assert.ok(box.sidebarWidth >= 280 && box.sidebarWidth <= 320);
    }
    if (width >= 1366) assert.ok(Math.abs(box.inputTop-box.outputTop) < 2);
    if (width < 850) assert.ok(box.outputTop > box.inputTop);
    measurements.push({ width,height,...box });
    await shot('algorithm-' + width + 'x' + height);
  }
  await dimensions(1440,900);
  await select('.lab-close');
  await until(() => q('.home-screen'));

  const localPaths = ['frontend-v2/evidence/stage-eight/casual-authority.json','frontend-v2/evidence/stage-eight/challenge-authority.json',
    'frontend-v2/evidence/stage-nine/natural/casual-browser-round.json','frontend-v2/evidence/stage-nine/natural/challenge-browser-round.json'];
  const local = await Promise.all(localPaths.map(async path => JSON.parse(await readFile(path,'utf8'))));
  await evaluate(`new Promise((resolve,reject) => {
    const request = indexedDB.open('lintable.v2.history',1);
    request.onupgradeneeded = () => request.result.createObjectStore('rounds',{ keyPath:'id' });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('rounds','readwrite');
      for (const record of ${JSON.stringify(local)}) tx.objectStore('rounds').add(record);
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  })`);
  await go('/history');
  await until(async () => await evaluate("document.querySelectorAll('.history-row[data-source=local]').length") === local.length);
  const { root } = await call('DOM.getDocument');
  const { nodeId } = await call('DOM.querySelector',{nodeId:root.nodeId,selector:'input[type=file]'});
  await call('DOM.setFileInputFiles',{nodeId,files:[resolve(localPaths[0])]});
  await until(() => q('.history-row[data-source=import]'),28000);
  const stats = await evaluate("Object.fromEntries([...document.querySelectorAll('[data-stat]')].map(el=>[el.dataset.stat,el.textContent]))");
  const won = local.filter(row => row.result.winners.includes(0)).length;
  const draw = local.filter(row => row.result.kind === 'draw').length;
  assert.deepEqual(stats,{ games:String(local.length), won:String(won), lost:String(local.length-won-draw), draw:String(draw),
    rate:(won/local.length).toLocaleString('zh-CN',{style:'percent',maximumFractionDigits:1}),
    points:String(local.reduce((sum,row)=>sum+row.result.players[0].delta,0)) });
  await delay(350);
  const { cssContentSize } = await call('Page.getLayoutMetrics');
  const { data:historyImage } = await call('Page.captureScreenshot',{ format:'png', captureBeyondViewport:true,
    clip:{ x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1 } });
  await writeFile(join(output,'history-full.png'),Buffer.from(historyImage,'base64'));
  for (const [width,height] of viewports) {
    await dimensions(width,height);
    await delay(140);
    assert.equal(await overflow(),0);
    await shot('history-' + width + 'x' + height);
    if (width === 390 || height === 390) {
      await evaluate("document.querySelector('.history-row').scrollIntoView({block:'center'})");
      await shot('history-list-' + width + 'x' + height);
      await evaluate("window.scrollTo({top:0,behavior:'instant'})");
    }
  }
  await dimensions(1440,900);
  await change('.history-filters label:first-child select','challenge');
  assert.equal(await evaluate("document.querySelectorAll('.history-row').length"),2);
  await change('.history-filters label:last-child select','oldest');
  assert.equal(await evaluate("new URLSearchParams(document.querySelector('.history-row a').hash.split('?')[1]).get('id')"),local[1].id);
  const clickText = (value, selector) => evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})]
    .find(el => el.textContent.includes(${JSON.stringify(value)})).click()`);
  await clickText('结算','.history-row button');
  await until(() => q('dialog[open] [data-live-result]'));
  await select('dialog[open] button[aria-label="关闭"]');
  await until(async () => !(await q('dialog[open]')));
  const downloads = resolve(output,'downloads');
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  await clickText('导出','.history-row button');
  await until(async () => { try { return (await readdir(downloads)).some(file => file.endsWith('.json')); } catch { return false; } });
  await select('.history-row a');
  await until(() => q('.review-page [data-replay-canvas] canvas'),22000);
  await select('.review-page .history-close');
  await until(() => q('.history-row[data-source=import]'));
  await select('.history-row[data-source=import] button:last-child');
  await clickText('确认删除','dialog[open] button');
  await until(async () => !(await q('.history-row[data-source=import]')));
  assert.equal(await evaluate("document.querySelector('[data-stat=games]').textContent"),String(local.length));
  await clickText('清空历史','.history-tools button');
  await until(() => q('dialog[open]'));
  assert.ok(await q('.history-row[data-source=local]'));
  await clickText('确认删除','dialog[open] button');
  await until(() => q('.history-empty'));
  assert.equal(await evaluate("document.querySelector('[data-stat=games]').textContent"),'0');
  await select('.history-page .history-close');
  await until(() => q('.home-screen'));
  await writeFile(join(output,'checks.json'),JSON.stringify({ measurements,stats,importedExcluded:true },null,2));
}
