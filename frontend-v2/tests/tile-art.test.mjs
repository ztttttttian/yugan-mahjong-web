import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { faces, names } from '../src/game3d/tiles.js';

const asset = id => readFile(new URL('../public/tiles/' + id + '.svg',import.meta.url),'utf8');
const colors = {
  Pin2:'green green', Pin3:'green red ink', Pin4:'green ink ink green',
  Pin5:'green ink red ink green', Pin6:'green green red red red red',
  Pin7:'green green green red red red red', Pin8:'ink ink ink ink ink ink ink ink',
  Pin9:'ink ink ink red red red green green green',
  Sou2:'green green', Sou3:'red green green', Sou4:'green green green green',
  Sou5:'green green red green green', Sou6:'green green green green green green',
  Sou7:'red green green green green green green', Sou8:'green green green green green green green green',
  Sou9:'green red green green red green green red green',
};

test('suited pips keep the reference colors in row order', async () => {
  for (const [id, sequence] of Object.entries(colors)) {
    const art = await asset(id);
    assert.deepEqual([...art.matchAll(/data-color="(\w+)"/g)].map(match => match[1]),sequence.split(' '),id);
  }
  assert.match(await asset('Sou8'),/scale\(1 -1\)/);
});

test('visible brush forms retain their original engine face keys', async () => {
  const keys = Object.fromEntries(faces);
  assert.equal(keys.Man5,'五万');
  for (const [id,glyph] of [['Man5','伍'],['Ton','東'],['Nan','南'],['Shaa','西'],['Pei','北'],['Chun','中'],['Hatsu','發']]) {
    assert.ok(Object.hasOwn(names,id));
    assert.ok((await asset(id)).includes('data-glyph="' + glyph + '"'),id);
  }
  for (const [id] of faces.slice(0,9)) assert.match(await asset(id),/data-glyph="萬"/,id);
});
