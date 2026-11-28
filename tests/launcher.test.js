'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const windows={skip:process.platform!=='win32'};

function withProbe(run) {
  const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'yugan-launcher-test-'));
  const preload=path.join(temporary,'probe.cjs');
  fs.writeFileSync(preload,"console.log('YUGAN_LAUNCH_PROBE='+JSON.stringify({cwd:process.cwd(),argv:process.argv.slice(1)}));process.exit(0);\n");
  const environment={...process.env,NODE_OPTIONS:'--require "'+preload.replace(/\\/g,'/')+'"'};
  function launch(file,args=[],env=environment) {
    return spawnSync(process.env.ComSpec||'C:\\Windows\\System32\\cmd.exe',
      ['/d','/s','/c','""'+file+'" '+args.join(' ')+'"'],
      {cwd:temporary,env,windowsVerbatimArguments:true,windowsHide:true,input:'\r\n',timeout:8000,encoding:'utf8'});
  }
  try { run({temporary,environment,launch}); }
  finally {
    const resolved=path.resolve(temporary),base=path.resolve(os.tmpdir())+path.sep;
    assert.ok(resolved.startsWith(base)&&path.basename(resolved).startsWith('yugan-launcher-test-'));
    fs.rmSync(resolved,{recursive:true,force:true});
  }
}
function readProbe(result) {
  assert.ifError(result.error);
  assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
  assert.equal(result.stderr.trim(),'');
  const line=result.stdout.split(/\r?\n/).find(line=>line.startsWith('YUGAN_LAUNCH_PROBE='));
  assert.ok(line,'启动脚本未能执行 Node：'+result.stdout);
  return JSON.parse(line.slice('YUGAN_LAUNCH_PROBE='.length));
}
function assertPath(actual,expected) {
  assert.equal(path.resolve(actual).toLowerCase(),path.resolve(expected).toLowerCase());
}

test('Windows 的 bat/cmd 都从外部目录正确找到 Node，切回项目并透传端口参数',windows,()=>withProbe(({launch})=>{
  for(const extension of ['bat','cmd']) {
    const p=readProbe(launch(path.join(ROOT,'启动网页.'+extension),['--no-open','--port','19517']));
    assertPath(p.cwd,ROOT);
    assertPath(p.argv[0],path.join(ROOT,'web/scripts/serve.js'));
    assert.deepEqual(p.argv.slice(1),['--open','--no-open','--port','19517']);
  }
}));
test('中文且含空格的目录仍可通过 bat/cmd 启动',windows,()=>withProbe(({temporary,launch})=>{
  const directory=path.join(temporary,'含 空格的麻将目录');fs.mkdirSync(directory);
  fs.mkdirSync(path.join(directory,'web/scripts'),{recursive:true});
  fs.writeFileSync(path.join(directory,'web/scripts/serve.js'),"throw Error('probe was not loaded');\n");
  for(const extension of ['bat','cmd'])fs.copyFileSync(path.join(ROOT,'启动网页.'+extension),path.join(directory,'启动网页.'+extension));
  for(const extension of ['bat','cmd']) {
    const p=readProbe(launch(path.join(directory,'启动网页.'+extension)));
    assertPath(p.cwd,directory);assertPath(p.argv[0],path.join(directory,'web/scripts/serve.js'));
  }
}));
test('未安装 Node 时给出明确提示并返回失败，不执行残缺命令',windows,()=>withProbe(({environment,launch})=>{
  const env={...environment};const key=Object.keys(env).find(k=>k.toUpperCase()==='PATH')||'Path';
  env[key]=path.join(process.env.SystemRoot||'C:\\Windows','System32');
  const result=launch(path.join(ROOT,'启动网页.bat'),[],env);
  assert.ifError(result.error);assert.equal(result.status,1);
  assert.ok(result.stdout.includes('Node.js 18 or newer is required.'));
  assert.equal(result.stderr.trim(),'');assert.equal(result.stdout.includes('YUGAN_LAUNCH_PROBE='),false);
}));
