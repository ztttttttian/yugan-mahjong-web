export const staticPages=import.meta.env?.VITE_PAGES_SITE==='true';
export function onlineTarget(route,{baseUrl=import.meta.env?.VITE_ONLINE_APP_URL??'',currentOrigin=globalThis.location?.origin}={}){
 if(!/^\/(login|rooms|online)(\/|$)/.test(route.split('?')[0])||!baseUrl)return null;
 try{const url=new URL(baseUrl);if(url.protocol!=='https:'||url.username||url.password||url.origin===currentOrigin)return null;url.search='';url.hash=route;return url.href;}catch{return null;}
}
