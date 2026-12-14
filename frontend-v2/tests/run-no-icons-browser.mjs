import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
const env={...process.env,NO_ICONS:'1'};
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
if(!env.EDGE_PATH&&existsSync(chrome))env.EDGE_PATH=chrome;
const child=spawn(process.execPath,['tests/browser.mjs','evidence/no-icons'],{env,windowsHide:true,stdio:'inherit'});
child.on('error',e=>{console.error(e);process.exitCode=1;});child.on('exit',code=>process.exitCode=code??1);
