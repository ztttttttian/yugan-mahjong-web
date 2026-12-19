import {createService} from './app.mjs';
export function multiplayerPlugin(){let service;return{name:'mahjong-accounts-and-rooms',configureServer(server){service=createService({dataDir:process.env.MAHJONG_DATA_DIR});server.middlewares.use((req,res,next)=>{service.handle(req,res,next).catch(next);});server.httpServer?.once('close',()=>service.close());},closeBundle(){service?.close();}};}
