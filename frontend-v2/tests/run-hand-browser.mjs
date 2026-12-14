import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
const env={...process.env,HAND_INPUT:'1'};
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
if(!env.EDGE_PATH&&existsSync(chrome))env.EDGE_PATH=chrome;
const child=spawn(process.execPath,['tests/browser.mjs','evidence/hand-input'],{env,windowsHide:true,stdio:'inherit'});
child.on('error',error=>{console.error(error);process.exitCode=1;});
child.on('exit',code=>process.exitCode=code??1);
