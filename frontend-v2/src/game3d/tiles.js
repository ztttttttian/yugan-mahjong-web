import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const digits = '一二三四五六七八九';
export const faces = [['Man', '万'], ['Pin', '筒'], ['Sou', '条']].flatMap(([suit, label]) =>
  Array.from(digits, (number, index) => [suit + (index + 1), number + label]))
  .concat([['Ton', '东'], ['Nan', '南'], ['Shaa', '西'], ['Pei', '北'],
    ['Chun', '中'], ['Hatsu', '发'], ['Haku', '白']]);
export const names = Object.fromEntries(faces);
const originalPngFaces = new Set(faces.filter(([key]) => !/^(Pin|Sou)/.test(key)).map(([key]) => key));
export const faceUrl = key => import.meta.env.BASE_URL + 'tiles/' + key + (originalPngFaces.has(key) ? '.png' : '.svg');

export const tileSize = { width: 0.94, height: 1.29, depth: 0.65 };
export const flatAngle = -Math.PI / 2;

export function createTileKit(scene, invalidate, anisotropy) {
  const { width, height, depth } = tileSize;
  const greenDepth = depth * 0.30;
  const bodyDepth = depth - greenDepth + 0.018;
  const ivory = new THREE.MeshPhysicalMaterial({
    color: 0xf9f9f2, roughness: 0.47, clearcoat: 0.19, clearcoatRoughness: 0.47,
  });
  const jade = new THREE.MeshPhysicalMaterial({
    color: 0x1a5834, roughness: 0.43, clearcoat: 0.24, clearcoatRoughness: 0.45,
  });
  const highlight = new THREE.MeshStandardMaterial({
    color: 0xffd477, emissive: 0x784100, emissiveIntensity: 0.48, roughness: 0.44,
  });
  const advice = new THREE.MeshStandardMaterial({ color: 0xffdf9e, roughness: 0.52 });
  const preview = new THREE.MeshStandardMaterial({ color: 0xa9e1d8, roughness: 0.52 });
  const body = new RoundedBoxGeometry(width, height, bodyDepth, 1, 0.052);
  const back = new RoundedBoxGeometry(width - 0.012, height - 0.012, greenDepth, 1, 0.042);
  const art = new THREE.PlaneGeometry(width * 0.91, height * 0.92);
  const pngArt = new THREE.PlaneGeometry(height * 0.92 * (512 / 768), height * 0.92);
  const badgeShape = new THREE.PlaneGeometry(0.185, 0.185);
  let badgeMaterial;
  const loader = new THREE.TextureLoader();
  const decals = new Map();
  let loaded = 0;
  function makeBadge() {
    if (!badgeMaterial) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 96;
      const pen = canvas.getContext('2d');
      pen.fillStyle = '#b47421';
      pen.beginPath();
      pen.roundRect(0,0,96,96,13);
      pen.fill();
      pen.fillStyle = '#fff1be';
      pen.beginPath();
      pen.roundRect(4,4,88,88,10);
      pen.fill();
      pen.fillStyle = '#62340c';
      pen.font = 'bold 59px system-ui, "Microsoft YaHei", sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('宝',48,49);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      badgeMaterial = new THREE.MeshBasicMaterial({ map, transparent:true, alphaTest:0.05, depthWrite:false, toneMapped:false });
    }
    const badge = new THREE.Mesh(badgeShape, badgeMaterial);
    badge.position.set(0.36,0.52,depth / 2 + 0.006);
    badge.renderOrder = 2;
    return badge;
  }

  function decal(key) {
    if (!decals.has(key)) {
      const map = loader.load(faceUrl(key), () => { loaded++; invalidate(); }, undefined, () => {
        scene.userData.failedTextures = (scene.userData.failedTextures || 0) + 1;
        invalidate();
      });
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = anisotropy;
      decals.set(key, new THREE.MeshBasicMaterial({
        map, transparent: true, alphaTest: 0.05, depthWrite: false, toneMapped: false,
      }));
    }
    return decals.get(key);
  }

  function create(key = null) {
    const root = new THREE.Group();
    const pivot = new THREE.Group();
    root.add(pivot);
    const faceBody = new THREE.Mesh(body, ivory);
    const backing = new THREE.Mesh(back, jade);
    faceBody.position.z = (depth - bodyDepth) / 2;
    backing.position.z = (greenDepth - depth) / 2;
    for (const layer of [faceBody, backing]) {
      layer.updateMatrix();
      layer.matrixAutoUpdate = false;
      layer.castShadow = true;
      layer.receiveShadow = true;
      pivot.add(layer);
    }
    if (key) {
      const print = new THREE.Mesh(originalPngFaces.has(key) ? pngArt : art, decal(key));
      print.position.z = depth / 2 + 0.002;
      print.updateMatrix();
      print.matrixAutoUpdate = false;
      pivot.add(print);
    }
    function pose(pitch = 0, scale = 1) {
      pivot.rotation.x = pitch;
      pivot.position.y = Math.abs(Math.cos(pitch)) * height / 2 + Math.abs(Math.sin(pitch)) * depth / 2;
      root.scale.setScalar(scale);
    }
    pose();
    scene.add(root);
    let badge;
    return { root, pivot, pose, markBao(value) {
      if (value && key && !badge) { badge = makeBadge(); pivot.add(badge); }
      if (badge) badge.visible = value;
    }, recommend(active, locating = false, live = false) {
      const recommended = live ? advice : highlight;
      faceBody.material = locating ? preview : active ? recommended : ivory;
    } };
  }
  function dispose() {
    for (const material of decals.values()) {
      material.map.dispose();
      material.dispose();
    }
    for (const resource of [body, back, art, pngArt, badgeShape, ivory, jade, highlight, advice, preview]) resource.dispose();
    badgeMaterial?.map.dispose();
    badgeMaterial?.dispose();
  }
  function createConcealedInstances(capacity) {
    const layers = [[body, ivory], [back, jade]].map(([shape, material]) => {
      const mesh = new THREE.InstancedMesh(shape, material, capacity);
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    });
    const cells = Array.from({ length: capacity }, () => ({}));
    return {
      update(entries) {
        let index = 0;
        let changed = false;
        for (const [id, tile] of entries) {
          if (!tile.instanced || !tile.root.visible) continue;
          const { position, quaternion, scale } = tile.root;
          const { y } = tile.pivot.position;
          const pitch = tile.pivot.rotation.x;
          const cell = cells[index];
          if (cell.id !== id || cell.x !== position.x || cell.y !== position.y || cell.z !== position.z ||
              cell.yaw !== quaternion.y || cell.w !== quaternion.w || cell.scale !== scale.x ||
              cell.pitch !== pitch || cell.pivot !== y) {
            Object.assign(cell, { id, x:position.x, y:position.y, z:position.z, yaw:quaternion.y,
              w:quaternion.w, scale:scale.x, pitch, pivot:y });
            tile.root.updateMatrixWorld(true);
            layers.forEach((layer, part) => layer.setMatrixAt(index, tile.pivot.children[part].matrixWorld));
            changed = true;
          }
          index++;
        }
        for (const layer of layers) {
          layer.count = index;
          if (changed) layer.instanceMatrix.needsUpdate = true;
        }
      },
      dispose() {
        for (const layer of layers) { scene.remove(layer); layer.dispose(); }
      },
    };
  }
  return {
    create, dispose, ivory, createConcealedInstances,
    get loaded() { return loaded; },
    get texturesReady() { return loaded === decals.size; },
  };
}
