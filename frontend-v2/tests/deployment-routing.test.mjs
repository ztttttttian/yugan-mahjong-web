import test from 'node:test';
import assert from 'node:assert/strict';
import {onlineTarget} from '../src/online/deployment.js';
test('Pages online entries retain route and invite code on a configured HTTPS app',()=>{
 assert.equal(onlineTarget('/rooms/ABC234',{baseUrl:'https://game.example/',currentOrigin:'https://owner.github.io'}),'https://game.example/#/rooms/ABC234');
 assert.equal(onlineTarget('/login?next=/rooms/ABC234',{baseUrl:'https://game.example/',currentOrigin:'https://owner.github.io'}),'https://game.example/#/login?next=/rooms/ABC234');
 for(const route of ['/home','/game','/history','/algorithm'])assert.equal(onlineTarget(route,{baseUrl:'https://game.example/'}),null);
 for(const baseUrl of ['', 'invalid','javascript:alert(1)','http://game.example/','https://user:pass@game.example/'])assert.equal(onlineTarget('/login',{baseUrl}),null);
 assert.equal(onlineTarget('/login',{baseUrl:'https://game.example/',currentOrigin:'https://game.example'}),null);
});
