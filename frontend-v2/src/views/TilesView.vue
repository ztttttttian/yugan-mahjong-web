<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ArrowUpRight, RotateCcw, X } from '@lucide/vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStage } from '../game3d/renderer.js';
import { createTileKit, faceUrl, faces, flatAngle, names } from '../game3d/tiles.js';

const host = ref(null);
const selected = ref('Man5');
const orientation = ref('front');
const error = ref('');
let stage, kit, controls, model, floor, floorMaterial;
const angles = {
  front: [1.03, 1.52, 3.25], back: [-1.16, 1.54, -3.15],
  side: [3.1, 1.1, 0.38], top: [0.02, 4.2, 0.04],
  flat: [1.2, 3.15, 1.95],
};
function adjust() {
  if (!stage) return;
  const flat = orientation.value === 'flat';
  model?.pose(flat ? flatAngle : 0);
  stage.camera.position.set(...angles[orientation.value]);
  controls.target.set(0, flat ? 0.28 : 0.66, 0);
  controls.update();
  stage.invalidate();
}
function changeTile() {
  if (!stage) return;
  if (model) stage.scene.remove(model.root);
  model = kit.create(selected.value);
  adjust();
}
onMounted(() => {
  try {
    stage = createStage(host.value, {
      resize(width, height) {
        stage.camera.zoom = Math.min(1, width / height * 1.35);
        stage.camera.updateProjectionMatrix();
      },
      error: value => { error.value = value; },
    });
    stage.scene.background.set('#163b3e');
    kit = createTileKit(stage.scene, stage.invalidate, 8);
    controls = new OrbitControls(stage.camera, stage.canvas);
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 8;
    controls.maxPolarAngle = Math.PI / 2 - 0.015;
    controls.addEventListener('change', stage.invalidate);
    floor = new THREE.PlaneGeometry(50, 50);
    floorMaterial = new THREE.MeshStandardMaterial({ color: 0x256966, roughness: 0.94 });
    const ground = new THREE.Mesh(floor, floorMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.004;
    ground.receiveShadow = true;
    stage.scene.add(ground);
    changeTile();
    if (import.meta.env.DEV) {
      host.value.inspect = () => ({ loaded: kit.loaded, failedTextures: stage.scene.userData.failedTextures || 0 });
    }
  } catch (failure) {
    console.warn(failure);
    error.value = '当前浏览器无法启动 WebGL 三维渲染。';
  }
});
watch(selected, changeTile);
watch(orientation, adjust);
onBeforeUnmount(() => {
  controls?.dispose();
  kit?.dispose();
  floor?.dispose();
  floorMaterial?.dispose();
  stage?.dispose();
});
</script>

<template>
  <main class="catalog">
    <header class="catalog-header">
      <div><span class="catalog-brand">临桌 · 余干麻将</span><h1>麻将模型图册</h1></div>
      <RouterLink class="icon-button" to="/home" aria-label="关闭图册"><X :size="22" /></RouterLink>
    </header>
    <div class="catalog-body">
      <section class="model-card" aria-label="三维麻将模型">
        <div ref="host" class="model-scene"></div>
        <div class="model-caption"><h2>{{ names[selected] }}</h2><span>拖动旋转 · 滚动缩放</span></div>
        <p v-if="error" class="scene-error" role="alert">{{ error }}</p>
        <div class="model-controls">
          <button v-for="[id, label] in [['front', '正面'], ['back', '背面'], ['side', '侧面'], ['top', '顶部'], ['flat', '平放']]" :key="id"
            :aria-pressed="orientation === id" @click="orientation = id; adjust()">{{ label }}</button>
          <button aria-label="恢复初始视角" @click="orientation = 'front'; adjust()"><RotateCcw :size="17" /></button>
        </div>
      </section>
      <section class="face-list" aria-label="34 种牌面">
        <div v-for="[start, end, label] in [[0, 9, '万子'], [9, 18, '筒子'], [18, 27, '条子'], [27, 34, '字牌']]" :key="label" class="face-group">
          <h2>{{ label }}</h2>
          <div class="faces">
            <button v-for="[key, name] in faces.slice(start, end)" :key="key" :aria-pressed="selected === key" @click="selected = key">
              <img :src="faceUrl(key)" alt=""><span>{{ name }}</span>
            </button>
          </div>
        </div>
        <RouterLink class="catalog-link" to="/prototype">查看三维牌桌 <ArrowUpRight :size="17" /></RouterLink>
      </section>
    </div>
  </main>
</template>
