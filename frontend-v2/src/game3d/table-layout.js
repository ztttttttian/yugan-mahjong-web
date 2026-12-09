import * as THREE from 'three';
import { flatAngle, tileSize } from './tiles.js';
import { handPosition, onGround, riverPosition, seatAngle, seatPoint } from './layout.js';

export function wallSlot(index) {
  const stack = index % 10;
  const x = (stack % 5) * 0.83 + (stack < 5 ? 3.55 : -6.87);
  return new THREE.Vector3(x, Math.floor(index / 10) * tileSize.depth * 0.83, -5.92);
}
function shuffleSlot(index) {
  const slot = (index * 13) % 20;
  return new THREE.Vector3((slot % 5 - 2) * 0.86 + 0.06 * Math.sin(slot), 0,
    -4.04 + (Math.floor(slot / 5) - 1.5) * 1.04);
}
function crowdedRiver(seat, index, count) {
  const columns = count <= 18 ? 6 : count <= 32 ? 8 : 10;
  const scale = count <= 18 ? 0.68 : count <= 32 ? 0.60 : 0.50;
  const pitch = scale * 1.03;
  const rows = Math.ceil(count / columns);
  const inner = seat % 2 ? 4.96 : seat === 0 ? 2.76 : 2.89;
  const span = seat === 0 ? 2.14 : 2.56;
  return {
    point: seatPoint(seat, (index % columns - (columns - 1) / 2) * pitch,
      inner + Math.floor(index / columns) * Math.min(scale * 1.35, span / Math.max(1, rows - 1))),
    scale,
  };
}

export function arrangement(snapshot, { camera, portrait, inset, height, baoDock }) {
  const entries = new Map();
  const add = (id, face, area, seat, point, yaw = 0, pitch = 0, scale = 1) =>
    entries.set(id, { id, face, area, seat, point, yaw, pitch, scale });
  for (let i = 0; i < snapshot.wall; i++) {
    const scattered = snapshot.wallPose === 'shuffle';
    add('@wall-' + i, null, 'wall', null, scattered ? shuffleSlot(i) : wallSlot(i),
      scattered ? 0.32 * Math.sin(i * 2.4) : 0, -flatAngle, scattered ? 0.64 : 0.83);
  }
  snapshot.own.forEach(({ id, face }, index) => {
    const drawn = snapshot.drawnId === id && index === snapshot.own.length - 1;
    const slot = snapshot.demo && drawn ? 13 : index;
    const { point, pitch, scale } = handPosition(camera, portrait, slot, inset, drawn);
    add(id, face, 'hand', 0, point, 0, pitch, scale);
  });
  for (let seat = 1; seat < 4; seat++) {
    const shown = snapshot.revealed[seat];
    const count = shown.length || snapshot.counts[seat];
    const scale = seat === 2 ? 1 : 0.90;
    for (let slot = 0; slot < count; slot++) {
      const card = shown[slot];
      add(card?.id ?? '@rack-' + seat + '-' + slot, card?.face ?? null, card ? 'reveal' : 'rack', seat,
        seatPoint(seat, (slot - (count - 1) / 2) * 0.99 * scale, seat === 2 ? (card ? 7.91 : 7.35) : 7.85),
        seatAngle(seat), card ? flatAngle : 0, scale);
    }
  }
  snapshot.rivers.forEach((river, seat) => river.forEach(({ id, face }, index) => {
    const compact = !snapshot.demo && river.length > 6 ? crowdedRiver(seat, index, river.length) : null;
    const point = compact?.point ?? riverPosition(seat, index);
    if (seat === 0 && portrait) point.z += onGround(camera, 0, 0.04).z - riverPosition(0, 0).z;
    add(id, face, 'river', seat, point, seatAngle(seat), flatAngle, compact?.scale ?? 0.82);
  }));
  snapshot.melds.forEach((groups, seat) => groups.forEach((group, index) => {
    const cards = group.hidden
      ? Array.from({ length: group.count }, (_, i) => ({ id: '@kong-' + seat + '-' + index + '-' + i, face: null }))
      : group.cards;
    cards.forEach(({ id, face }, i) => {
      const side = seat % 2 === 1;
      let x = (side ? -0.8 + index * 3.3 : index === 0 ? 5.15 : -4.5 + (index - 1) * 3.32) + i * 0.82;
      let z = side ? 6.53 : 4.52;
      if (seat === 0 && portrait) {
        x = (index === 0 ? 2.6 : -5.6 + (index - 1) * 3.35) + i * 0.78;
        z = onGround(camera, 0, 0.04).z - 0.6;
      } else if (seat === 0 && height <= 510) z = 3.72;
      let scale = 0.82;
      if (!snapshot.demo && (groups.length > 1 || side)) {
        scale = 0.66;
        x = (index % 2 ? -6.3 : 4.02) + i * 0.68;
        if (seat === 0 && portrait) {
          x = (index % 2 ? -5.6 : 2.6) + i * 0.68;
          z += Math.floor(index / 2) * 1.0;
        } else z = (side ? 6.35 : 4.15) + Math.floor(index / 2) * 0.92;
      }
      add(id, face, 'meld', seat, seatPoint(seat, x, z), seatAngle(seat), face ? flatAngle : -flatAngle, scale);
    });
  }));
  if (snapshot.bao) add('@bao', snapshot.bao, 'bao', null, baoDock, 0, flatAngle, 0.82);
  return entries;
}
