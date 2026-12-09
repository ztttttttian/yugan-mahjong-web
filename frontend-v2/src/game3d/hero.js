import * as THREE from 'three';
import { gsap } from 'gsap';
import { createStage } from './renderer.js';
import { createTileKit, flatAngle } from './tiles.js';
import { place } from './layout.js';

export function createHero(host, onError) {
  const stage = createStage(host, { transparent: true, resize, error: onError });
  const { scene, camera, lights, renderer, invalidate } = stage;
  lights.hemi.intensity = 2.25;
  lights.key.position.set(-3, 9, 6);
  lights.key.intensity = 2.15;
  lights.key.shadow.intensity = 0.49;
  lights.key.shadow.normalBias = 0.008;
  Object.assign(lights.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 24 });
  lights.key.shadow.camera.updateProjectionMatrix();
  lights.fill.position.set(4, 4, -5);
  lights.fill.intensity = 0.78;

  const objects = new THREE.Group();
  scene.add(objects);
  const materials = [];
  const geometries = [];
  function mesh(geometry, material, y) {
    const model = new THREE.Mesh(geometry, material);
    geometries.push(geometry);
    materials.push(material);
    model.position.y = y;
    model.receiveShadow = true;
    objects.add(model);
    return model;
  }
  mesh(new THREE.CylinderGeometry(2.94, 3.06, 0.24, 80),
    new THREE.MeshStandardMaterial({ color: 0x193b42, roughness: 0.56 }), -0.13);
  mesh(new THREE.CylinderGeometry(2.89, 2.91, 0.025, 80),
    new THREE.MeshStandardMaterial({ color: 0x2d6461, roughness: 0.92 }), -0.006);
  const ring = mesh(new THREE.TorusGeometry(2.63, 0.009, 5, 110),
    new THREE.MeshStandardMaterial({ color: 0x528580, roughness: 0.9 }), 0.012);
  ring.rotation.x = -Math.PI / 2;

  const kit = createTileKit(objects, invalidate, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  function tile(key, x, y, z, yaw, pitch, scale) {
    const model = kit.create(key);
    place(model, new THREE.Vector3(x, y, z), yaw, pitch, scale);
  }
  tile('Hatsu', -1.12, 0.008, -0.69, -0.04, -0.36, 1.44);
  tile('Chun', 0.56, 0.015, -0.26, 0.14, -0.27, 1.62);
  tile('Sou1', -1.05, 0.012, 0.99, 0.1, flatAngle, 1.21);
  tile('Pin5', 1.54, 0.012, 0.91, 0.58, flatAngle, 1.15);
  objects.rotation.y = -0.11;

  function resize(width, height) {
    camera.position.set(3.15, 5.3, 9.55);
    camera.lookAt(0, 0.47, 0);
    camera.zoom = Math.min(1.08, width / height * 0.98);
    camera.updateProjectionMatrix();
  }

  let lastFrame = 0;
  const movement = gsap.to(objects.rotation, {
    y: 0.11, duration: 10, ease: 'sine.inOut', repeat: -1, yoyo: true, paused: true,
    onUpdate() {
      const now = performance.now();
      if (now - lastFrame < 55) return;
      lastFrame = now;
      invalidate();
    },
  });
  let allowed = false;
  let visible = true;
  function sync() {
    movement.paused(!allowed || !visible || document.hidden);
    if (!allowed) {
      objects.rotation.y = -0.11;
      movement.pause(0);
      invalidate();
    }
  }
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  observer.observe(host);
  document.addEventListener('visibilitychange', sync);
  invalidate();

  return {
    setMotion(value) { allowed = value; sync(); },
    inspect: () => ({ ...stage.stats, ready: kit.texturesReady && stage.stats.frames > 0, active: !movement.paused() }),
    dispose() {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      movement.kill();
      kit.dispose();
      for (const resource of [...geometries, ...materials]) resource.dispose();
      stage.dispose();
    },
  };
}
