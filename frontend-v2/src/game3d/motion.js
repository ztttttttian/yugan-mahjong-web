import { gsap } from 'gsap';
import * as THREE from 'three';
import { place } from './layout.js';
import { dieNormals } from './props.js';

export function moveTile(timeline, tile, target, yaw, pitch, scale, at = 0, duration = 0.62, lift = 1.08, lane = 0, clearance = 0) {
  const from = tile.root.position.clone();
  const fromYaw = tile.root.rotation.y;
  const fromPitch = tile.pivot.rotation.x;
  const fromScale = tile.root.scale.x;
  const travel = { progress: 0 };
  const point = new THREE.Vector3();
  const turn = Math.atan2(Math.sin(yaw - fromYaw), Math.cos(yaw - fromYaw));
  const ramp = 0.22;
  timeline.to(travel, {
    progress: 1, duration, ease: 'power2.inOut',
    onUpdate() {
      const progress = travel.progress;
      // Keep the takeoff and landing within the same animation window.
      // Cross the wall only after the base of the tile has cleared the stacks.
      const t = clearance ? THREE.MathUtils.smoothstep(progress, ramp, 1 - ramp) : progress;
      point.copy(from).lerp(target, t);
      point.y += Math.max(Math.sin(t * Math.PI) * lift,
        clearance * Math.min(progress / ramp, 1, (1 - progress) / ramp));
      const spread = Math.sin(t * Math.PI) * lane;
      if (clearance) {
        point.x += Math.cos(yaw) * spread;
        point.z -= Math.sin(yaw) * spread;
      } else point.z += spread;
      place(tile, point, fromYaw + turn * t,
        THREE.MathUtils.lerp(fromPitch, pitch, t), THREE.MathUtils.lerp(fromScale, scale, t));
    },
  }, at);
}

export function showDice(dice, values) {
  const up = new THREE.Vector3(0, 1, 0);
  dice.forEach((cube, index) => {
    cube.visible = Boolean(values);
    if (!values) return;
    cube.position.set(index ? 2.3 : -2.3, 0.43, -1.45);
    cube.quaternion.setFromUnitVectors(new THREE.Vector3(...dieNormals[values[index]]), up);
  });
}

export function rollDice(timeline, dice, values) {
  showDice(dice, values);
  dice.forEach((cube, index) => {
    const end = cube.quaternion.clone();
    const start = new THREE.Vector3(index ? 1.54 : -1.54, 0.65, -1.57);
    const finish = new THREE.Vector3(index ? 2.3 : -2.3, 0.43, -1.45);
    const spin = new THREE.Quaternion();
    const rotation = new THREE.Matrix4();
    const axis = new THREE.Vector3(0.75, 0.35 + index * 0.2, 0.52).normalize();
    const roll = { progress: 0 };
    cube.position.copy(start);
    cube.visible = true;
    timeline.to(roll, {
      progress: 1, duration: 1.45, ease: 'power2.out',
      onUpdate() {
        const t = roll.progress;
        cube.position.copy(start).lerp(finish, t);
        spin.setFromAxisAngle(axis, t * Math.PI * (index ? 6 : 8));
        cube.quaternion.copy(spin).multiply(end);
        const m = rotation.makeRotationFromQuaternion(cube.quaternion).elements;
        cube.position.y = 0.43 * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])) +
          Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 0.82;
      },
    }, index * 0.08);
  });
  timeline.to({}, { duration: 1 });
}

export const selectionMotion = (tile, target, motion, invalidate) => {
  gsap.killTweensOf(tile.root.position);
  if (!motion) {
    tile.root.position.y = target;
    invalidate();
    return;
  }
  gsap.to(tile.root.position, { y: target, duration: 0.19, ease: 'power2.out', onUpdate: invalidate });
};
export const killSelection = tiles => tiles.forEach(tile => gsap.killTweensOf(tile.root.position));
