import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function feltTexture() {
  const width = 128;
  const pixels = new Uint8Array(width * width * 4);
  let seed = 82;
  for (let index = 0; index < width * width; index++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const grain = 246 + (seed >>> 30);
    pixels.set([grain, grain, grain, 255], index * 4);
  }
  const map = new THREE.DataTexture(pixels, width, width);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(19, 17);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function paintedTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function playfieldTexture() {
  return paintedTexture(1024, 768, (ctx, w, h) => {
    const light = ctx.createRadialGradient(w * 0.48, h * 0.38, 34, w / 2, h / 2, w * 0.58);
    light.addColorStop(0, '#377e7c');
    light.addColorStop(0.62, '#2b706f');
    light.addColorStop(1, '#286366');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    const grain = ctx.getImageData(0, 0, w, h);
    let noise = 73;
    for (let i = 0; i < grain.data.length; i += 4) {
      noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
      const weave = (noise >>> 30) - 1;
      for (let channel = 0; channel < 3; channel++) grain.data[i + channel] += weave;
    }
    ctx.putImageData(grain, 0, 0);
    for (const [offset, color] of [[10, '#123f4875'], [15, '#75b0ac55'], [23, '#19525b42']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(offset, offset, w - 2 * offset, h - 2 * offset, 18);
      ctx.stroke();
    }
    ctx.translate(w / 2, h / 2);
    for (const size of [112, 178]) {
      for (let side = 0; side < 4; side++) {
        ctx.rotate(Math.PI / 2);
        for (const [dy, color] of [[0, '#174e5854'], [3, '#83b4af36']]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-size * 0.58, -size * 0.75 + dy);
          ctx.lineTo(0, -size * 1.22 + dy);
          ctx.lineTo(size * 0.58, -size * 0.75 + dy);
          ctx.stroke();
        }
      }
    }
  });
}

function paintCompass(ctx, w, h, { round, remaining, turn }, seats) {
    ctx.clearRect(0, 0, w, h);
    const plate = (x, y, width, height, radius, fill, stroke) => {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    };
    plate(0, 0, w, h, 55, '#244953');
    plate(13, 13, 486, 486, 46, '#254b54', '#67928d');
    plate(116, 105, 280, 302, 41, '#0f2e37', '#3d666c');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#adc9c5';
    ctx.font = '600 45px "Microsoft YaHei", system-ui';
    ctx.fillText(round, 256, 157);
    ctx.fillStyle = '#f4f6e9';
    ctx.font = '700 139px system-ui';
    ctx.fillText(remaining, 256, 260);
    ctx.fillStyle = '#abcfc8';
    ctx.font = '600 38px "Microsoft YaHei", system-ui';
    ctx.fillText('余牌', 256, 358);
    const points = [[256, 453], [452, 256], [256, 57], [60, 256]];
    for (const [index, [x, y]] of points.entries()) {
      const active = index === turn;
      plate(x - 36, y - 32, 72, 64, 16, active ? '#eacc8c' : '#193d46');
      ctx.font = '700 48px "Microsoft YaHei", system-ui';
      ctx.fillStyle = active ? '#3a3324' : '#c5d9d1';
      ctx.fillText(seats[index].wind, x, y + 1);
    }
}

const pips = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]],
  [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]],
  [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
export const dieNormals = [null, [0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, -1], [0, -1, 0]];

export function createProps(scene, ivory, demo, seats) {
  const geometries = [];
  const materials = [];
  const geometry = shape => (geometries.push(shape), shape);
  const material = (color, options) => {
    const mat = new THREE.MeshStandardMaterial({ color, ...options });
    materials.push(mat);
    return mat;
  };
  function box(parent, shape, paint, x, y, z) {
    const mesh = new THREE.Mesh(shape, paint);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const cloth = feltTexture();
  const field = playfieldTexture();
  const display = paintedTexture(512, 512, (ctx, w, h) => paintCompass(ctx, w, h, demo, seats));
  let lastDisplay = demo.remaining + ':' + demo.turn;
  const rim = box(scene, geometry(new RoundedBoxGeometry(22.65, 0.66, 19.5, 3, 0.29)),
    material(0x172e38, { roughness: 0.58 }), 0, -0.38, 0);
  const trim = box(scene, geometry(new RoundedBoxGeometry(21.36, 0.13, 18.95, 2, 0.06)),
    material(0x527c7d, { roughness: 0.54, metalness: 0.11 }), 0, -0.108, 0);
  const surface = box(scene, geometry(new RoundedBoxGeometry(20.18, 0.16, 18.8, 2, 0.07)),
    material(0x28666d, { map: cloth, roughness: 0.96 }), 0, -0.08, 0);
  const railShape = geometry(new RoundedBoxGeometry(1.01, 0.18, 18.99, 2, 0.085));
  const railPaint = material(0x243c46, { roughness: 0.63 });
  const rails = [-1, 1].map(side => box(scene, railShape, railPaint, side * 10.55, -0.082, 0));
  const inlay = box(scene, geometry(new THREE.PlaneGeometry(15.34, 12.48)),
    material(0xffffff, { map: field, roughness: 0.95 }), 0, 0.004, 0.19);
  inlay.rotation.x = -Math.PI / 2;

  box(scene, geometry(new RoundedBoxGeometry(3.03, 0.24, 2.83, 3, 0.116)),
    material(0x183640, { roughness: 0.62 }), 0, 0.117, 0.02).castShadow = true;
  box(scene, geometry(new RoundedBoxGeometry(2.91, 0.075, 2.71, 3, 0.035)),
    material(0x698e8d, { roughness: 0.55 }), 0, 0.238, 0.02);
  const screenGeometry = geometry(new THREE.PlaneGeometry(2.82, 2.62));
  const screenMaterial = new THREE.MeshBasicMaterial({ map: display, toneMapped: false, transparent: true, alphaTest: 0.5 });
  materials.push(screenMaterial);
  const screen = box(scene, screenGeometry, screenMaterial, 0, 0.277, 0.02);
  screen.rotation.x = -Math.PI / 2;
  const baoDock = new THREE.Vector3(-2.24, 0.096, 0.03);
  box(scene, geometry(new RoundedBoxGeometry(1.05, 0.10, 1.67, 2, 0.047)),
    material(0x275760, { roughness: 0.73 }), baoDock.x, 0.046, baoDock.z + 0.15);
  const baoLabel = paintedTexture(320, 96, (ctx, w, h) => {
    ctx.fillStyle = '#244953';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f5e8';
    ctx.font = '650 63px "Microsoft YaHei", system-ui';
    ctx.fillText('本局宝牌', w / 2, h / 2);
  });
  const labelMaterial = new THREE.MeshBasicMaterial({ map: baoLabel, toneMapped: false });
  materials.push(labelMaterial);
  const label = box(scene, geometry(new THREE.PlaneGeometry(0.93, 0.26)), labelMaterial, baoDock.x, 0.098, 0.795);
  label.rotation.x = -Math.PI / 2;
  const dieShape = geometry(new RoundedBoxGeometry(0.86, 0.86, 0.86, 3, 0.085));
  const pipShape = geometry(new THREE.CircleGeometry(0.063, 16));
  const dark = material(0x233632, { roughness: 0.85 });
  const red = material(0x9b282b, { roughness: 0.85 });
  const forward = new THREE.Vector3(0, 0, 1);
  const dice = [0, 1].map(() => {
    const cube = new THREE.Group();
    scene.add(cube);
    cube.visible = false;
    box(cube, dieShape, ivory, 0, 0, 0).castShadow = true;
    for (let value = 1; value <= 6; value++) {
      const face = new THREE.Group();
      face.quaternion.setFromUnitVectors(forward, new THREE.Vector3(...dieNormals[value]));
      cube.add(face);
      for (const [x, y] of pips[value]) box(face, pipShape, value === 1 || value === 4 ? red : dark,
        x * 0.205, y * 0.205, 0.431);
    }
    return cube;
  });
  return { dice, baoDock, updateDisplay({ remaining, turn, roundText = demo.round, winds }) {
    const signature = remaining + ':' + turn + ':' + roundText + ':' + (winds?.join('')??'');
    if (signature === lastDisplay) return;
    lastDisplay = signature;
    const canvas = display.image;
    paintCompass(canvas.getContext('2d'), canvas.width, canvas.height, { round: roundText, remaining, turn }, winds?.length===4?seats.map((seat,index)=>({...seat,wind:winds[index]})):seats);
    display.needsUpdate = true;
  }, extend(extraDepth) {
    rim.position.z = trim.position.z = surface.position.z = extraDepth / 2;
    rim.scale.z = (19.5 + extraDepth) / 19.5;
    trim.scale.z = (18.95 + extraDepth) / 18.95;
    surface.scale.z = (18.8 + extraDepth) / 18.8;
    for (const rail of rails) {
      rail.position.z = extraDepth / 2;
      rail.scale.z = (18.99 + extraDepth) / 18.99;
    }
    inlay.scale.y = 1 + extraDepth / 13.7;
    inlay.position.z = 0.19 + extraDepth / 2.2;
    cloth.repeat.y = 17 * surface.scale.z;
  }, dispose() {
    for (const texture of [cloth, field, display, baoLabel]) texture.dispose();
    for (const resource of [...geometries, ...materials]) resource.dispose();
  } };
}
