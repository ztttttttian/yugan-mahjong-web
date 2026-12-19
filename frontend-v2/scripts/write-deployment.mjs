import {writeFileSync} from 'node:fs';
const pages=process.env.VITE_PAGES_SITE==='true';
writeFileSync('dist/deployment.json',JSON.stringify({commit:process.env.GITHUB_SHA??'local',branch:process.env.GITHUB_REF_NAME??'local',builtAt:new Date().toISOString(),hosting:pages?'github-pages':'node',onlineAppUrl:process.env.VITE_ONLINE_APP_URL||null,accountService:pages?(process.env.VITE_ONLINE_APP_URL?'external-app':'requires-backend'):'built-in'},null,2));
