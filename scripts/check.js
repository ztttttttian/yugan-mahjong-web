'use strict';
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const {execFileSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const files=['web/src','web/scripts','scripts','tests'].flatMap(p=>walk(path.join(ROOT,p))).filter(p=>p.endsWith('.js'));
for(const file of files)execFileSync(process.execPath,['--check',file],{stdio:'pipe'});
for(const name of ['启动网页.bat','启动网页.cmd']) {
  const content=fs.readFileSync(path.join(ROOT,name));
  assert.ok(content.every(byte=>byte<128),'批处理启动文件须保留 ASCII 编码：'+name);
  const text=content.toString('ascii');
  assert.ok(text.endsWith('\r\n')&&!/[\r\n]/.test(text.replace(/\r\n/g,'')),'批处理启动文件须保留 Windows CRLF 换行：'+name);
}
const {FILES}=require('../web/src/tiles');for(const file of FILES)assert.ok(fs.existsSync(path.join(ROOT,'web/public/assets/tiles',file+'.svg')),'缺少牌面：'+file);
const manifestPath=path.join(ROOT,'web/.openai/hosting.json');
if(fs.existsSync(manifestPath)){const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));assert.ok(manifest.project_id);assert.equal(manifest.static.directory,'dist');}
const build=require('../web/scripts/build').build();assert.ok(fs.existsSync(path.join(build.directory,'index.html')));assert.equal(fs.readFileSync(path.join(build.directory,'app.js'),'utf8').includes('wx.'),false,'网页仍依赖微信 API');
console.log('通过：'+files.length+'个JS语法、Windows启动文件格式、34种SVG牌面、网页独立打包（'+build.modules+'个模块）。');
