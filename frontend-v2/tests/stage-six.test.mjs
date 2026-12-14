import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { frameTable } from '../src/game3d/layout.js';
import { arrangement } from '../src/game3d/table-layout.js';
import { tileSize } from '../src/game3d/tiles.js';
import { wallSize, wallSlots } from '../src/game3d/wall-layout.js';
import { project, presentationBatches } from '../src/adapters/engine-presentation.js';
import { lessonProgressKey, lessons, readProgress, tileCatalogue } from '../src/adapters/lessons.js';
import { roundReview } from '../src/adapters/round-review.js';

const require = createRequire(import.meta.url);
const api = require('../src/adapters/legacy-entry.cjs');
const { fixture, discardHistory } = require('../../tests/helpers.js');
const { game, buildView } = api;
const act=(state,type,seat,payload={})=>{
  const result=game.dispatch(state,game.makeAction(state,type,seat,payload));
  assert.equal(result.ok,true,result.error);return result.state;
};

test('every contiguous public wall count has unique slots and supported upper layers', () => {
  for (let head = 0; head <= wallSize; head++) for (let count = 0; count <= wallSize - head; count++) {
    const slots = wallSlots(count, head);
    assert.equal(slots.length, count);
    const locations = new Set(slots.map(slot => [slot.side, slot.column, slot.layer].join(':')));
    assert.equal(locations.size, count);
    for (const { side, column, layer } of slots) if (layer) assert.ok(locations.has([side, column, 0].join(':')));
  }
  const short = wallSlots(17);
  assert.equal(short.filter(slot => slot.layer === 0).length, 9);
  assert.equal(short.filter(slot => slot.layer === 1).length, 8);
});

test('real checkpoints preserve public count and separate the 53 dealt tiles from the indicator', () => {
  let state = game.createGame({ seed: 'stage-six-wall' });
  for (const type of ['ROLL_DEALER', 'ROLL_OPEN']) state = act(state, type, null);
  const dealt = act(state, 'DEAL', null);
  const { batches } = presentationBatches(api, state, dealt, { sorted: true });
  assert.deepEqual(batches.map(batch => batch.snapshot.wall), [136, 136, 83, 82, 82]);
  const end = discardHistory(20);
  const frame = project(end, buildView(end));
  assert.equal(frame.wall, end.wall.length);
  assert.equal(frame.wallHead + frame.wall, wallSize);
  const draw = fixture({ phase: 'DRAW' });
  const after = act(draw, 'DRAW', null);
  assert.equal(project(draw, buildView(draw)).wall - project(after, buildView(after)).wall, 1);
  const kong = fixture({ hands: [[4,4,4,4]] });
  const declared = act(kong, 'KONG', 0, game.legalActions(kong, 0).find(action => action.kind === 'CONCEALED_KONG'));
  const supplement = act(declared, 'SUPPLEMENT', null);
  const before = project(declared, buildView(declared));
  const next = project(supplement, buildView(supplement));
  assert.equal(before.wall - next.wall, 1);
  assert.equal(before.wallHead, next.wallHead);
});

function halfExtents({ pitch, yaw, scale }) {
  const localZ = (tileSize.height * Math.abs(Math.sin(pitch)) + tileSize.depth * Math.abs(Math.cos(pitch))) * scale / 2;
  const localX = tileSize.width * scale / 2;
  return [localX * Math.abs(Math.cos(yaw)) + localZ * Math.abs(Math.sin(yaw)),
    localX * Math.abs(Math.sin(yaw)) + localZ * Math.abs(Math.cos(yaw))];
}

test('valid four-seat maximum groups and dense real rivers do not enter adjoining zones', () => {
  const melds = Array.from({ length: 4 }, (_, seat) => Array.from({ length: 4 }, (_, index) =>
    ({ seat, kind: 'EXPOSED_KONG', types: Array(4).fill(seat * 5 + index) }))).flat();
  const camera = new PerspectiveCamera(34, 1440 / 900, 0.1, 100);
  frameTable(camera, 1440, 900);
  for (const state of [fixture({ melds }), discardHistory(64), fixture()]) {
    const snapshot = project(state, buildView(state));
    const boxes = [...arrangement(snapshot, { camera, portrait: false, inset: 0, height: 900, baoDock: new Vector3(-2.24, 0.096, 0.03) }).values()]
      .filter(tile => !['hand', 'rack'].includes(tile.area))
      .map(tile => ({ ...tile, half: halfExtents(tile) }));
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      if (a.area === 'wall' && b.area === 'wall' && a.point.y !== b.point.y) continue;
      const separated = Math.abs(a.point.x - b.point.x) >= a.half[0] + b.half[0] - 0.0001 ||
        Math.abs(a.point.z - b.point.z) >= a.half[1] + b.half[1] - 0.0001;
      assert.ok(separated, [a.area, a.seat, a.id, b.area, b.seat, b.id].join(' '));
    }
  }
});

test('teaching catalogue has all faces, all exercises give an answer and game storage is untouched', () => {
  assert.equal(new Set(tileCatalogue(api).map(tile => tile.face)).size, 34);
  for (const lesson of lessons) {
    const { correct, options, reason } = lesson.practice(api);
    assert.ok(correct >= 0 && correct < options.length, lesson.title);
    assert.ok(reason.length > 4);
  }
  const stored = new Map([[lessonProgressKey, '{"selected":3,"completed":[0,0,-1,90,3]}'], ['lintable.v2.game', 'keep']]);
  assert.deepEqual(readProgress({ getItem: key => stored.get(key) }), { selected: 3, completed: [0,3] });
  assert.equal(stored.get('lintable.v2.game'), 'keep');
});

test('real ordinary, wildcard, scattered and exhaustion results preserve ledger & proof', () => {
  const rounds = [
    act(fixture({ hands: [[0,1,2,3,4,33,9,10,11,18,19,20,27,27]] }), 'HU', 0),
    act(fixture({ hands: [[0,3,6,9,12,15,18,21,24,27,28,29,30,31]] }), 'HU', 0),
  ];
  const drawn = discardHistory(83);
  assert.equal(drawn.settlement.kind, 'draw');
  rounds.push(drawn);
  const proofs = rounds.map(state => {
    const result = roundReview(state, buildView(state));
    assert.equal(result.players.reduce((sum, player) => sum + player.delta, 0), 0);
    assert.deepEqual(result.players.map(player => player.delta), state.settlement.delta);
    const lines = state.ledger.filter(line => line.roundId === state.roundId);
    assert.deepEqual(result.entries.map(line => [line.from, line.to, line.amount]), lines.map(line => [line.from, line.to, line.amount]));
    return result.groups;
  });
  assert.equal(proofs[0][0].substitutions[0].from, 'Haku');
  assert.equal(proofs[1][0].groups[0].kind, 'scattered');
  assert.deepEqual(proofs[2], []);
});
