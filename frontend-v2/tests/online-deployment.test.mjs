import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('built website and account API run together in the production Node service',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'mahjong-deployment-')),probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
 const child=spawn(process.execPath,['server/index.mjs'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',MAHJONG_DATA_DIR:dir},windowsHide:true,stdio:'ignore'});let failed;child.once('error',error=>failed=error);
 t.after(async()=>{if(child.exitCode===null){const closed=new Promise(r=>child.once('exit',r));child.kill();await closed;}assert.equal(resolve(dirname(dir)),resolve(tmpdir()));assert.ok(basename(dir).startsWith('mahjong-deployment-'));rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+port;let healthy=false;for(let i=0;i<100;i++){if(failed)throw failed;try{healthy=(await(await fetch(base+'/api/health')).json()).ok;if(healthy)break;}catch{}await wait(80);}assert.ok(healthy,'production server must start');
 const home=await fetch(base+'/');assert.equal(home.status,200);assert.match(await home.text(),/assets\/index-/);
 const response=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'deployed_user',nickname:'生产验证',password:'production-test-123'})});assert.equal(response.status,200);const cookie=response.headers.get('set-cookie').split(';')[0];const me=await(await fetch(base+'/api/auth/me',{headers:{cookie}})).json();assert.equal(me.user.username,'deployed_user');
 const privateFile=await fetch(base+'/server/data/accounts.json');assert.match(privateFile.headers.get('content-type'),/text\/html/);assert.ok(!(await privateFile.text()).includes('"sessions"'));
});
