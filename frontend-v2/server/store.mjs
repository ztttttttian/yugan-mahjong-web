import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes,randomUUID,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt),digest=value=>createHash('sha256').update(value).digest('hex');
export const publicUser=user=>user?{id:user.id,username:user.username,nickname:user.nickname}:null;
export function createStore(directory){
 mkdirSync(directory,{recursive:true});const file=join(directory,'accounts.json');let data;
 try{data=JSON.parse(readFileSync(file,'utf8'));if(data.version!==1)throw Error('账号存储版本不支持');}catch(error){if(error.code!=='ENOENT')throw error;data={version:1,users:[],sessions:[],rooms:[],records:{}};}
 const save=()=>{const temp=file+'.tmp';writeFileSync(temp,JSON.stringify(data),{mode:0o600});renameSync(temp,file);};
 const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
 return{data,save,user:id=>data.users.find(user=>user.id===id),
  async register(input){
   const username=String(input.username??'').normalize('NFKC').trim().toLowerCase(),nickname=String(input.nickname??'').trim();
   if(!/^[a-z0-9_]{3,24}$/.test(username))fail('账号需为3至24位字母、数字或下划线');
   if(nickname.length<1||nickname.length>16||/[\u0000-\u001f]/.test(nickname))fail('昵称需为1至16个字符');
   if(typeof input.password!=='string'||input.password.length<8||input.password.length>128)fail('密码需为8至128个字符');
   if(data.users.some(user=>user.username===username))fail('这个账号已被注册',409);
   const salt=randomBytes(16).toString('hex'),hash=(await derive(input.password,salt,64)).toString('hex');
   if(data.users.some(user=>user.username===username))fail('这个账号已被注册',409);
   const user={id:randomUUID(),username,nickname,salt,hash,createdAt:Date.now()};data.users.push(user);save();return user;
  },
  async login(input){
   const username=String(input.username??'').normalize('NFKC').trim().toLowerCase(),password=typeof input.password==='string'?input.password:'';
   if(password.length>128)fail('账号或密码不正确',401);
   const user=data.users.find(entry=>entry.username===username),salt=user?.salt??'missing-user-salt';
   const hash=await derive(password,salt,64),expected=user?Buffer.from(user.hash,'hex'):Buffer.alloc(64);
   if(!user||!timingSafeEqual(hash,expected))fail('账号或密码不正确',401);return user;
  },
  session(user){const token=randomBytes(32).toString('base64url'),now=Date.now();data.sessions=data.sessions.filter(session=>session.expires>now);data.sessions.push({hash:digest(token),userId:user.id,expires:now+7*86400000});save();return token;},
  authenticate(token){if(typeof token!=='string'||token.length>160)return null;const session=data.sessions.find(entry=>entry.hash===digest(token)&&entry.expires>Date.now());return session?data.users.find(user=>user.id===session.userId):null;},
  logout(token){data.sessions=data.sessions.filter(session=>session.hash!==digest(token??''));save();},
 };
}
