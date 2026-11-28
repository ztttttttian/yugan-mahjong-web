'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {build,ROOT}=require('./build');
const out=path.join(ROOT,'dist');
const portIndex=process.argv.indexOf('--port');
const port=Number(portIndex>=0?process.argv[portIndex+1]:process.env.PORT||5173);
if(!Number.isInteger(port)||port<1||port>65535) throw Error('端口无效');
build();
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.wav':'audio/wav','.md':'text/plain; charset=utf-8'};
const server=http.createServer((req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    let pathname; try { pathname=decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
    const file=path.resolve(out,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(out+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()) { res.writeHead(404).end('未找到页面'); return; }
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(500).end('页面暂时无法读取'); }
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'端口被占用，请用 npm run dev -- --port 5174 更换端口。':error.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{
  const url='http://localhost:'+port;
  console.log('余干麻将已启动：'+url);
  if(process.argv.includes('--open')&&!process.argv.includes('--no-open')) {
    const command=process.platform==='win32'?'rundll32.exe':process.platform==='darwin'?'open':'xdg-open';
    const args=process.platform==='win32'?['url.dll,FileProtocolHandler',url]:[url];
    const browser=spawn(command,args,{windowsHide:true,stdio:'ignore'});
    browser.on('error',()=>console.log('请在浏览器中打开上面的地址。'));
  }
});
let timer;
const watchers=['src','public','index.html','styles.css'].map(name=>fs.watch(path.join(ROOT,name),{recursive:fs.statSync(path.join(ROOT,name)).isDirectory()},()=>{clearTimeout(timer);timer=setTimeout(()=>{try{build();console.log('已更新，刷新浏览器即可。');}catch(error){console.error(error.message);}},120);}));
function close(){clearTimeout(timer);watchers.forEach(w=>w.close());server.close(()=>process.exit(0));}
process.on('SIGINT',close);process.on('SIGTERM',close);
