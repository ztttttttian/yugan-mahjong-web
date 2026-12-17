import { MathUtils, Vector3 } from 'three';
import { place } from './layout.js';

const { lerp, smoothstep } = MathUtils;
const transferDelay = 0.10;
const transferDuration = 0.08;
const landingDuration = 0.11;
const laneHeight = 0.88;

export function moveDemoDealTile(track, tile, target, deal, duration, last, portrait) {
  const from = tile.root.position.clone();
  const fromYaw = tile.root.rotation.y;
  const fromPitch = tile.pivot.rotation.x;
  const fromScale = tile.root.scale.x;
  const turn = Math.atan2(Math.sin(target.yaw - fromYaw), Math.cos(target.yaw - fromYaw));
  const point = new Vector3();
  const clock = { time: deal.time };
  const transferStart = deal.batchTime + transferDelay;
  const transferEnd = transferStart + transferDuration;
  const landAt = last ? deal.time + duration : transferEnd + landingDuration;
  // All tiles in a pack cross together in separate height lanes. The next
  // pack starts its horizontal transfer after this pack starts descending.
  const near = target.seat === 0;
  const far = target.seat === 2;
  const approachHeight = (far ? 1.24 : 1.65) - (deal.pack % 2) * 0.40;
  const lane = (deal.groupSize - 1 - deal.index) * laneHeight;
  const fan = (deal.index - (deal.groupSize - 1) / 2) * (near ? 0.40 : 0.85);
  const approachInset = near ? (portrait ? 0.24 : 0) : far ? 0.72 : 0.35;
  track.to(clock, {
    time: deal.time + duration,
    duration,
    ease: 'none',
    onUpdate() {
      const time = clock.time;
      const across = smoothstep(time, transferStart, transferEnd);
      const landing = smoothstep(time, transferEnd, landAt);
      const rotation = smoothstep(across, 0.10, 1);
      const spread = Math.sin(across * Math.PI) * fan;
      const inset = (across - landing) * approachInset;
      point.copy(from).lerp(target.point, across);
      point.x += Math.cos(target.yaw) * spread - Math.sin(target.yaw) * inset;
      point.z -= Math.sin(target.yaw) * spread + Math.cos(target.yaw) * inset;
      // Approach from inside the rack and converge after the paths fan apart,
      // so the upper lanes stay in view as the tiles descend.
      point.y = time < transferStart
        ? lerp(from.y, approachHeight + lane, smoothstep(time, deal.time, transferStart))
        : lerp(approachHeight, target.point.y, landing) + lane * (1 - smoothstep(across, 0.42, 0.85));
      place(tile, point, fromYaw + turn * rotation, lerp(fromPitch, target.pitch, rotation),
        lerp(fromScale, target.scale, rotation));
    },
  }, deal.time);
}
