import * as THREE from 'three';
import { tileSize } from './tiles.js';

const { PI } = Math;
const xAxis = new THREE.Vector3(1, 0, 0);
const yAxis = new THREE.Vector3(0, 1, 0);
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const handPitch = -0.86;
const handDepth = 7.72;
const handStep = 0.955;
const drawnGap = 0.25;
export const seatAngle = seat => seat * PI / 2;
export const seatPoint = (seat, x, z, y = 0) => new THREE.Vector3(x, y, z).applyAxisAngle(yAxis, seatAngle(seat));

export function riverPosition(seat, index) {
  const side = seat % 2 === 1;
  const column = seat === 0 ? [-1, 0, 1, -2, 2, 3][index % 6] : (index % 6) - (side ? 1.5 : 2.5);
  return seatPoint(seat, column * 0.82,
    (side ? 4.96 : seat === 0 ? 3.03 : 2.89) + Math.floor(index / 6) * 1.01);
}

export function place(tile, point, yaw = 0, pitch = 0, scale = 1) {
  tile.root.position.copy(point);
  tile.root.rotation.y = yaw;
  tile.pose(pitch, scale);
}

export function frameTable(camera, width, height, safeBottom = 0) {
  const portrait = width < height;
  camera.position.set(0, portrait ? 10 : 15.8, portrait ? 29 : 18.95);
  camera.lookAt(0, 0, portrait ? 0.1 : 0.35);
  camera.updateMatrixWorld();
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  const project = (x, y, z) => new THREE.Vector3(x, y, z).project(camera);
  const top = project(0, 1.35, -7.35).y;
  const handEdgeX = 6.5 * handStep + drawnGap + tileSize.width / 2;
  let bottom = Infinity;
  let handEdge = 0;
  const corner = new THREE.Vector3();
  const halfLift = (Math.cos(handPitch) * tileSize.height - Math.sin(handPitch) * tileSize.depth) / 2;
  for (const y of [-tileSize.height / 2, tileSize.height / 2]) {
    for (const z of [-tileSize.depth / 2, tileSize.depth / 2]) {
      corner.set(handEdgeX, y, z).applyAxisAngle(xAxis, handPitch);
      corner.y += halfLift;
      corner.z += handDepth;
      corner.project(camera);
      bottom = Math.min(bottom, corner.y);
      handEdge = Math.max(handEdge, corner.x);
    }
  }
  camera.zoom = portrait
    ? 1.01 / Math.abs(project(10, 0, 5.9).x)
    : Math.min((width / height > 1.9 ? 1.86 : 1.81) / (top - bottom), 0.95 / handEdge);
  camera.updateProjectionMatrix();
  const offset = portrait ? 0.64 - top * camera.zoom
    : (-1 + (9 + 2 * safeBottom) / height) - bottom * camera.zoom;
  camera.projectionMatrix.elements[9] -= offset;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return portrait;
}

const ray = new THREE.Raycaster();
const uv = new THREE.Vector2();
const world = new THREE.Vector3();
export function onGround(camera, x, y) {
  ray.setFromCamera(uv.set(x, y), camera);
  return ray.ray.intersectPlane(ground, new THREE.Vector3());
}

export function handPosition(camera, portrait, index, bottomInset = 0, drawn = index === 13,
  { count = 14, hasDrawn = false } = {}) {
  const gap = count > 1 ? drawnGap : 0;
  if (!portrait) return {
    point: new THREE.Vector3((index - (count - 1) / 2) * handStep + (drawn ? gap : 0) - (hasDrawn ? gap / 2 : 0), 0, handDepth),
    scale: 1,
    pitch: handPitch,
  };
  const row = Math.floor(index / 7);
  const column = index % 7;
  const rowCount = Math.max(1, Math.min(7, count - row * 7));
  const rowGap = rowCount > 1 ? 0.028 : 0;
  const rowHasDrawn = hasDrawn && row === Math.floor((count - 1) / 7);
  const x = (column - (rowCount - 1) / 2) * 0.245 + (drawn ? rowGap : 0) - (rowHasDrawn ? rowGap / 2 : 0);
  const y = (index < 7 ? -0.64 : -0.893) + bottomInset;
  const point = onGround(camera, x, y);
  if (!point) return { point: new THREE.Vector3(0, 0, 8), scale: 1, pitch: 0 };
  const step = onGround(camera, x + 0.245, y);
  return { point, scale: point.distanceTo(step) / 1.035, pitch: -1.03 };
}

export function screenPoint(point, camera, size) {
  world.copy(point).project(camera);
  return { x: (world.x + 1) * size.width / 2, y: (1 - world.y) * size.height / 2 };
}
