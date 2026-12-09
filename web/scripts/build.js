'use strict';
const fs=require('node:fs');
const path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
function copyDirectory(source,destination) {
  fs.mkdirSync(destination,{recursive:true});
  for(const entry of fs.readdirSync(source,{withFileTypes:true})) {
    const from=path.join(source,entry.name),to=path.join(destination,entry.name);
    if(entry.isDirectory())copyDirectory(from,to);
    else if(entry.isFile())fs.copyFileSync(from,to);
    else throw Error('素材目录不接受符号链接');
  }
}
function bundleEntry(file) {
  const modules=new Map();
  function collect(file) {
    const absolute=path.resolve(file), id=path.relative(ROOT,absolute).replace(/\\/g,'/');
    if(modules.has(id)) return id;
    if(!absolute.startsWith(ROOT+path.sep)) throw Error('禁止打包项目外代码');
    modules.set(id,'');
    const source=fs.readFileSync(absolute,'utf8').replace(/require\(['"]([^'"]+)['"]\)/g,(_,request)=>{
      if(!request.startsWith('.')) throw Error('浏览器不支持外部模块：'+request);
      const target=path.resolve(path.dirname(absolute),request.endsWith('.js')?request:request+'.js');
      return '__require('+JSON.stringify(collect(target))+')';
    });
    modules.set(id,source); return id;
  }
  const entry=collect(path.join(ROOT,file));
  const bundle="'use strict';\n(()=>{\nconst __modules={\n"+Array.from(modules,([id,source])=>JSON.stringify(id)+':function(module,exports,__require){\n'+source+'\n}').join(',\n')+'\n};\nconst __cache={};function __require(id){if(__cache[id])return __cache[id].exports;const m=__cache[id]={exports:{}};__modules[id](m,m.exports,__require);return m.exports;}\n__require('+JSON.stringify(entry)+');\n})();\n';
  return {bundle,modules:modules.size};
}
function build() {
  require('./generate-tiles').generateTiles();
  const {bundle,modules}=bundleEntry('src/app.js');
  const worker=bundleEntry('src/advice-worker.js');
  const out=path.join(ROOT,'dist'); fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'app.js'),bundle);
  fs.writeFileSync(path.join(out,'advice-worker.js'),worker.bundle);
  for(const name of ['index.html','styles.css']) fs.copyFileSync(path.join(ROOT,name),path.join(out,name));
  copyDirectory(path.join(ROOT,'public'),out);
  return {modules,bytes:Buffer.byteLength(bundle),workerBytes:Buffer.byteLength(worker.bundle),directory:out};
}
if(require.main===module) console.log(JSON.stringify(build()));
module.exports={build,ROOT};
