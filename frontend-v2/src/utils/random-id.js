// getRandomValues is available on HTTP LAN origins where randomUUID is not.
export function randomId(){
 const random=globalThis.crypto;
 if(random.randomUUID)return random.randomUUID();
 const bytes=random.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=[...bytes].map(value=>value.toString(16).padStart(2,'0'));return [hex.slice(0,4).join(''),hex.slice(4,6).join(''),hex.slice(6,8).join(''),hex.slice(8,10).join(''),hex.slice(10).join('')].join('-');
}
