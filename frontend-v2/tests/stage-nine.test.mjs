import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import * as THREE from 'three';
import { project } from '../src/adapters/engine-presentation.js';
import { frameTable, seatAngle } from '../src/game3d/layout.js';
import { arrangement } from '../src/game3d/table-layout.js';
import { faces, flatAngle } from '../src/game3d/tiles.js';

const require = createRequire(import.meta.url);
const { game, buildView } = require('../src/adapters/legacy-entry.cjs');
const { act, fixture, respondAll, tripleFixture } = require('../../tests/helpers.js');

function layout(snapshot, width = 1440, height = 900) {
  const camera = new THREE.PerspectiveCamera(34,width / height,0.1,110);
  const portrait = frameTable(camera,width,height);
  return arrangement(snapshot,{ camera, portrait, inset:0, height, baoDock:new THREE.Vector3() });
}

test('34 independent vector faces have the correct suit counts and embedded artwork', async () => {
  assert.equal(new Set(faces.map(([face]) => face)).size,34);
  for (const [id] of faces) {
    const art = await readFile(new URL('../public/tiles/' + id + '.svg',import.meta.url),'utf8');
    assert.match(art,/viewBox="0 0 100 140"/);
    assert.doesNotMatch(art,/<text\b|<image\b|font-family|href=/);
    if (/^(Pin|Sou)/.test(id)) assert.equal(art.match(/data-pip=/g)?.length,Number(id.at(-1)),id);
  }
});

test('every winning seat keeps its orientation and real revealed tile IDs at desktop and mobile sizes', () => {
  const hand = [0,1,2,9,10,11,18,19,20,27,27,27,28,28];
  for (const seat of [0,1,2,3]) {
    const initial = fixture({ currentSeat:seat, hands:Array.from({length:4},(_, index) => seat === index ? hand : []) });
    const finished = act(initial,'HU',seat);
    const before = game.serialize(finished);
    const shot = project(finished,buildView(finished));
    for (const [width,height] of [[1440,900],[390,844],[844,390]]) {
      const objects = layout(shot,width,height);
      for (const id of finished.players[seat].hand) {
        const tile = objects.get(id);
        assert.equal(tile.seat,seat);
        assert.equal(tile.pitch,flatAngle);
        assert.equal(tile.yaw,seatAngle(seat));
        assert.ok(Number.isFinite(tile.point.z));
      }
    }
    assert.equal(game.serialize(finished),before);
  }
});

test('a single claimed discard can be referenced by three proofs and placed once on the table', () => {
  const opening = tripleFixture(false);
  const winningId = opening.players[0].hand[0];
  const action = act(opening,'DISCARD',0,{ tileId:winningId });
  const finished = respondAll(action,{ 1:'HU',2:'HU',3:'HU' });
  const shot = project(finished,buildView(finished));
  assert.deepEqual(shot.winningGroups.map(proof => proof.seat),[1,2,3]);
  assert.equal(shot.winningGroups.filter(proof => proof.groups.flat().includes(winningId)).length,3);
  assert.equal(shot.rivers[0].filter(card => card.id === winningId).length,1);
  const objects = layout(shot);
  assert.equal([...objects.values()].filter(tile => tile.id === winningId).length,1);
  assert.equal(objects.get(winningId).seat,1);
});
