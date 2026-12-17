import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { OBB } from 'three/addons/math/OBB.js';
import { demoSnapshot, makeDemoFlow } from '../src/adapters/demo-flow.js';
import { frameTable, place, screenPoint } from '../src/game3d/layout.js';
import { fourBaoDrop, fourBaoLayout, fourBaoScale } from '../src/game3d/demo-four-bao.js';
import { arrangement } from '../src/game3d/table-layout.js';
import { createTileKit, flatAngle, tileSize } from '../src/game3d/tiles.js';

const noOp = () => {};
const epsilon = 1e-7;
const sampleRate = 1920;

function screenBounds(root, camera, size) {
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root);
  const points = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) {
    for (const z of [box.min.z, box.max.z]) points.push(screenPoint(new Vector3(x, y, z), camera, size));
  }
  return {
    left: Math.min(...points.map(point => point.x)), right: Math.max(...points.map(point => point.x)),
    top: Math.min(...points.map(point => point.y)), bottom: Math.max(...points.map(point => point.y)),
  };
}

function addAxis(axes, vector) {
  if (vector.lengthSq() < epsilon ** 2) return;
  vector.normalize();
  if (!axes.some(axis => Math.abs(axis.dot(vector)) > 1 - 1e-9)) axes.push(vector);
}

function solid(mesh) {
  const positions = mesh.geometry.getAttribute('position');
  const points = [];
  for (let i = 0; i < positions.count; i++) {
    const vertex = new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrix);
    if (!points.some(point => point.distanceToSquared(vertex) < 1e-16)) points.push(vertex);
  }
  const normals = [];
  const edges = [];
  for (const face of new ConvexHull().setFromPoints(points).faces) {
    addAxis(normals, face.normal.clone());
    let edge = face.edge;
    do {
      if (Math.abs(face.normal.dot(edge.twin.face.normal)) < 1 - 1e-8) {
        addAxis(edges, edge.head().point.clone().sub(edge.tail().point));
      }
      edge = edge.next;
    } while (edge !== face.edge);
  }
  return { points, normals, edges };
}

function inWorld(solid, matrix) {
  return {
    points: solid.points.map(point => point.clone().applyMatrix4(matrix)),
    normals: solid.normals.map(axis => axis.clone().transformDirection(matrix)),
    edges: solid.edges.map(axis => axis.clone().transformDirection(matrix)),
  };
}

function projection(points, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const point of points) {
    const position = point.dot(axis);
    min = Math.min(min, position);
    max = Math.max(max, position);
  }
  return { min, max };
}

function penetration(first, second) {
  let depth = Infinity;
  function separates(axis) {
    const a = projection(first.points, axis);
    const b = projection(second.points, axis);
    depth = Math.min(depth, a.max - b.min, b.max - a.min);
    return depth <= epsilon;
  }
  if (first.normals.some(separates) || second.normals.some(separates)) return 0;
  const axis = new Vector3();
  for (const a of first.edges) {
    for (const b of second.edges) {
      axis.crossVectors(a, b);
      if (axis.lengthSq() > epsilon ** 2 && separates(axis.normalize())) return 0;
    }
  }
  return depth;
}

test('four bao stays clear of the board while all four original tiles are presented', () => {
  const reset = demoSnapshot('four-bao-standalone');
  const sequence = makeDemoFlow(demoSnapshot('four-bao-continuous', true));
  sequence.continuous(true);
  const index = sequence.batches.findIndex(batch => batch.events[0].type === 'FOUR_BAO');
  const before = sequence.batches[index - 1].snapshot;
  assert.ok(before.melds[0].length >= 2);
  const kit = createTileKit(new Scene(), noOp, 1);
  const shapes = kit.create().pivot.children.map(solid);
  const box = new OBB(new Vector3(), new Vector3(tileSize.width / 2, tileSize.height / 2, tileSize.depth / 2));
  const worldBox = tile => {
    tile.root.updateMatrixWorld(true);
    return box.clone().applyMatrix4(tile.pivot.matrixWorld);
  };
  const baoDock = new Vector3(-2.24, 0.096, 0.03);
  const shown = Array.from({ length: 4 }, () => kit.create());
  try {
    for (const snapshot of [reset, before]) {
      const demo = makeDemoFlow(snapshot);
      demo.fourBao();
      const cards = demo.batches[0].events[0].publicCards;
      assert.equal(cards.length, 4);
      assert.equal(new Set(cards.map(card => card.id)).size, 4);
      const replaced = new Set(cards.map(card => card.renderId).concat('@bao'));
      for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
        const size = { width, height };
        const camera = new PerspectiveCamera(34, width / height, 0.1, 110);
        const portrait = frameTable(camera, width, height);
        const entries = arrangement(snapshot, { camera, portrait, inset: 0, baoDock });
        const occupied = [...entries.values()].filter(entry => !replaced.has(entry.id)).map(entry => {
          const tile = kit.create();
          place(tile, entry.point, entry.yaw, entry.pitch, entry.scale);
          return tile;
        });
        const rectangles = occupied.map(tile => screenBounds(tile.root, camera, size));
        const layout = fourBaoLayout(camera, size, rectangles, baoDock);
        assert.ok(layout, `${snapshot.roundId} ${width}×${height}`);
        const stationary = occupied.map(tile => ({ tile, box: worldBox(tile) }));
        for (let frame = 0; frame <= Math.ceil(0.22 * sampleRate); frame++) {
          const elapsed = Math.min(1, frame / (0.22 * sampleRate));
          const height = fourBaoDrop * (1 - elapsed) ** 3;
          shown.forEach((tile, i) => {
            const point = layout.points[i].clone();
            point.y += height;
            place(tile, point, 0, flatAngle, fourBaoScale);
          });
          const moving = shown.map(tile => ({ tile, box: worldBox(tile) }));
          for (const [i, first] of moving.entries()) for (const second of [...moving.slice(i + 1), ...stationary]) {
            if (!first.box.intersectsOBB(second.box)) continue;
            for (const a of shapes) for (const b of shapes) {
              assert.equal(penetration(inWorld(a, first.tile.pivot.matrixWorld), inWorld(b, second.tile.pivot.matrixWorld)), 0);
            }
          }
        }
        for (const tile of shown) {
          const rect = screenBounds(tile.root, camera, size);
          assert.ok(rect.left >= 0 && rect.right <= width && rect.top > layout.caption.top && rect.bottom <= height);
          assert.ok(rectangles.every(other => rect.right <= other.left || rect.left >= other.right ||
            rect.bottom <= other.top || rect.top >= other.bottom));
        }
      }
    }
  } finally {
    kit.dispose();
  }
});

test('demo deal clears the rounded tile bodies and backs at 1920 samples per second', async () => {
  // Bundle this entry the same way as the browser so the test drives the real
  // GSAP timeline and exercises the demo-only branch of animateBatch.
  const entry = fileURLToPath(new URL('../src/game3d/table-animations.js', import.meta.url));
  const bundle = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
  const { animateBatch } = await import('data:text/javascript;base64,' +
    Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const kit = createTileKit(new Scene(), noOp, 1);
  const shapes = kit.create().pivot.children.map(solid);
  const bounds = new OBB(new Vector3(), new Vector3(tileSize.width / 2, tileSize.height / 2, tileSize.depth / 2));
  const flow = makeDemoFlow(demoSnapshot('flight-test', true));
  flow.opening(false);
  const stacked = flow.batches.find(batch => batch.events[0].type === 'STACK').snapshot;
  const deal = flow.batches.find(batch => batch.events[0].type === 'DEAL');

  try {
    for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
      const camera = new PerspectiveCamera(34, width / height, 0.1, 110);
      const options = { camera, portrait: frameTable(camera, width, height), inset: 0 };
      const before = arrangement(stacked, options);
      const after = arrangement(deal.snapshot, options);
      const entries = new Map();
      function get(entry) {
        if (!entries.has(entry.id)) entries.set(entry.id, kit.create());
        return entries.get(entry.id);
      }
      for (const entry of before.values()) place(get(entry), entry.point, entry.yaw, entry.pitch, entry.scale);
      const track = animateBatch({ before, after, batch: deal, get, entries, dice: [],
        invalidate: noOp, emit: noOp, done: noOp, wallProgress: noOp, portrait: options.portrait });
      const targets = [...after.values()].filter(entry => entry.area !== 'wall');
      const walls = [...before.keys()];
      assert.equal(targets.length, 53);
      assert.equal(track.duration(), 2.14);
      function sample(id, target) {
        const { root, pivot } = entries.get(id);
        if (!root.visible) return null;
        root.updateMatrixWorld(true);
        const matrix = pivot.matrixWorld;
        const box = bounds.clone().applyMatrix4(matrix);
        return { id, matrix, box, radius: box.halfSize.length(),
          airborne: target && root.position.distanceToSquared(target.point) > 1e-14, solids: null };
      }
      try {
        for (let frame = 0; frame <= Math.ceil(track.duration() * sampleRate); frame++) {
          const time = Math.min(track.duration(), frame / sampleRate);
          track.time(time, false);
          const wall = walls.map(id => sample(id)).filter(Boolean);
          const dealt = targets.map(entry => sample(entry.id, entry)).filter(Boolean);
          for (const [index, a] of dealt.entries()) {
            const peers = dealt.slice(index + 1);
            if (a.airborne) peers.push(...wall);
            for (const b of peers) {
              if ((!a.airborne && !b.airborne) ||
                  a.box.center.distanceToSquared(b.box.center) > (a.radius + b.radius) ** 2 ||
                  !a.box.intersectsOBB(b.box)) continue;
              a.solids ??= shapes.map(shape => inWorld(shape, a.matrix));
              b.solids ??= shapes.map(shape => inWorld(shape, b.matrix));
              for (const first of a.solids) for (const second of b.solids) {
                const depth = penetration(first, second);
                assert.equal(depth, 0, width + '×' + height + ' ' + time.toFixed(4) + 's: ' +
                  a.id + ' / ' + b.id + ' penetration ' + depth);
              }
            }
          }
        }
        for (const target of targets) {
          const { root, pivot } = entries.get(target.id);
          assert.ok(root.position.distanceToSquared(target.point) < 1e-14);
          assert.ok(Math.abs(Math.sin((root.rotation.y - target.yaw) / 2)) < epsilon);
          assert.ok(Math.abs(pivot.rotation.x - target.pitch) < epsilon);
          assert.ok(Math.abs(root.scale.x - target.scale) < epsilon);
        }
      } finally {
        track.kill();
      }
    }
  } finally {
    kit.dispose();
  }
});
