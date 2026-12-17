import * as THREE from 'three';
import { flatAngle, tileSize } from './tiles.js';
import { handPosition, onGround, seatAngle, seatPoint } from './layout.js';
import { stacksPerSide, wallSlots } from './wall-layout.js';

export function wallSlot(index, layer = 0) {
  const stack = Math.floor(index / 2);
  const x = (stack % 5) * 0.83 + (stack < 5 ? 3.55 : -6.87);
  return new THREE.Vector3(x, layer * tileSize.depth * 0.83, -5.92);
}
function shuffleSlot(index) {
  const slot = (index * 13) % 20;
  return new THREE.Vector3((slot % 5 - 2) * 0.86 + 0.06 * Math.sin(slot), 0,
    -4.04 + (Math.floor(slot / 5) - 1.5) * 1.04);
}
export const zones = {
  wall: { radius: 6.08, scale: 0.61, step: 0.625 },
  river: { width: 4.05, depth: 1.98, center: 3.55, sideCenter: 3.75 },
  meld: { radius: 5.17, sideRadius: 5.25, maxWidth: 9.60 },
};
function liveRiver(seat, index, count) {
  const zone = zones.river;
  const columns = count <= 12 ? 6 : count <= 24 ? 8 : 10;
  const rows = Math.ceil(count / columns);
  const scale = Math.min(0.73, zone.width / (columns * 0.99), zone.depth / (rows * 1.34));
  const radius = seat % 2 ? zone.sideCenter : zone.center;
  return {
    point: seatPoint(seat, (index % columns - (columns - 1) / 2) * scale * 0.99,
      radius + (Math.floor(index / columns) - (rows - 1) / 2) * scale * 1.34),
    scale,
  };
}

// Demo rivers share a central area inside the full wall. Reserve two rows
// even when the river is empty so the first discard has a stable position.
const demoRiverBands = [[1.68, 1.77], [2.93, 1.45], [2.05, 1.79], [2.93, 1.45]];
function demoRiver(seat, index, count, portraitNearRiver) {
  const columns = 9;
  const rows = Math.max(2, Math.ceil(count / columns));
  const near = seat === 0 && portraitNearRiver !== null;
  const [inner, depthAvailable] = near ? [portraitNearRiver, 1.85] : demoRiverBands[seat];
  const widthAvailable = near ? 5.65 : 4.25;
  const width = tileSize.width + 0.07;
  const depth = tileSize.height + 0.10;
  const scale = Math.min(widthAvailable / (columns * width), depthAvailable / (rows * depth));
  return {
    point: seatPoint(seat, (index % columns - (columns - 1) / 2) * width * scale,
      inner + (Math.floor(index / columns) + 0.5) * depth * scale),
    scale,
  };
}

function meldBand(groups, side, maxWidth = zones.meld.maxWidth) {
  const total = groups.reduce((sum, group) => sum + (group.hidden ? group.count : group.cards.length), 0);
  const spacing = 0.25;
  const scale = Math.min(side ? 0.64 : 0.72, (maxWidth - spacing * Math.max(0, groups.length - 1)) / (Math.max(1, total) * 0.99));
  let start = (total * scale * 0.99 + spacing * Math.max(0, groups.length - 1)) / 2;
  return groups.map(group => {
    start -= (group.hidden ? group.count : group.cards.length) * scale * 0.99;
    const x = start + scale * 0.495;
    start -= spacing;
    return { x, scale };
  });
}

export function arrangement(snapshot, { camera, portrait, inset, baoDock }) {
  const entries = new Map();
  const add = (id, face, area, seat, point, yaw = 0, pitch = 0, scale = 1) =>
    entries.set(id, { id, face, area, seat, point, yaw, pitch, scale });
  const displayLayout = snapshot.demo && !snapshot.dealLayout;
  const portraitNearRiver = snapshot.demo && portrait ? onGround(camera, 0, 0.20).z : null;
  for (const slot of wallSlots(snapshot.wall, displayLayout ? 0 : snapshot.wallHead)) {
    const { order, side, column, layer } = slot;
    const scattered = snapshot.wallPose === 'shuffle';
    const { radius, scale, step } = zones.wall;
    const point = displayLayout ? (scattered ? shuffleSlot(order) : wallSlot(order, layer))
      : seatPoint(side, (column - (stacksPerSide - 1) / 2) * step, radius, layer * tileSize.depth * scale);
    // Live shuffle shows the anonymous stacks entering the perimeter from the center.
    if (!displayLayout && scattered) { point.x *= 0.85; point.z *= 0.85; }
    add('@wall-' + order, null, 'wall', null, point,
      displayLayout ? (scattered ? 0.32 * Math.sin(order * 2.4) : 0) : seatAngle(side),
      -flatAngle, displayLayout ? (scattered ? 0.64 : 0.83) : scale);
  }
  // Center the remaining concealed hand, independently of its exposed melds.
  const handLayout = displayLayout ? undefined : {
    count: snapshot.own.length,
    hasDrawn: Boolean(snapshot.drawnId && snapshot.own.at(-1)?.id === snapshot.drawnId),
  };
  snapshot.own.forEach(({ id, face }, index) => {
    const drawn = snapshot.drawnId === id && index === snapshot.own.length - 1;
    const slot = displayLayout && drawn ? 13 : index;
    const { point, pitch, scale } = handPosition(camera, portrait, slot, inset, drawn, handLayout);
    add(id, face, 'hand', 0, point, 0, pitch, scale);
  });
  for (let seat = 1; seat < 4; seat++) {
    const shown = snapshot.revealed[seat];
    const count = shown.length || snapshot.counts[seat];
    const scale = seat === 2 ? 1 : 0.90;
    for (let slot = 0; slot < count; slot++) {
      const card = shown[slot];
      add(card?.id ?? '@rack-' + seat + '-' + slot, card?.face ?? null, card ? 'reveal' : 'rack', seat,
        seatPoint(seat, (slot - (count - 1) / 2) * 0.99 * scale,
          seat === 2 ? (card ? 7.91 : 7.35) : (card && !snapshot.demo ? 8.12 : 7.85)),
        seatAngle(seat), card ? flatAngle : 0, scale);
    }
  }
  snapshot.rivers.forEach((river, seat) => river.forEach(({ id, face }, index) => {
    const { point, scale } = snapshot.demo ? demoRiver(seat, index, river.length, portraitNearRiver)
      : liveRiver(seat, index, river.length);
    add(id, face, 'river', seat, point, seatAngle(seat), flatAngle, scale);
  }));
  snapshot.melds.forEach((groups, seat) => {
    const side = seat % 2 === 1;
    const band = meldBand(groups, side, snapshot.demo ? 7.55 : undefined);
    // In portrait the near river and melds sit between the status display and the hand.
    const radius = snapshot.demo ? (seat === 0 && portrait ? onGround(camera, 0, 0.015).z : [4.12, 4.97, 4.72, 4.97][seat])
      : side ? zones.meld.sideRadius : zones.meld.radius;
    groups.forEach((group, index) => {
      const cards = group.hidden
        ? Array.from({ length: group.count }, (_, i) => ({ id: '@kong-' + seat + '-' + index + '-' + i, face: null }))
        : group.cards;
      const { x, scale } = band[index];
      cards.forEach(({ id, face }, i) => {
        add(id, face, 'meld', seat, seatPoint(seat, x + i * scale * 0.99, radius),
          seatAngle(seat), face ? flatAngle : -flatAngle, scale);
      });
    });
  });
  if (snapshot.winningGroups?.length) {
    const shared = entries.get(snapshot.winningId);
    for (const [winnerIndex, proof] of snapshot.winningGroups.entries()) {
      const { seat, groups } = proof;
      const original = seat === 0 ? snapshot.own : snapshot.revealed[seat];
      const hand = new Map(original.map(card => [card.id, card]));
      // A discard can be shared by multiple proofs. The physical tile moves
      // once. Every winner's proof still refers to that tile in the result.
      if (winnerIndex === 0 && shared?.area === 'river') {
        hand.set(shared.id, { id: shared.id, face: shared.face });
      }
      const rows = groups.map(group => group.flatMap(id => {
        const card = hand.get(id);
        hand.delete(id);
        return card ? [card] : [];
      })).filter(group => group.length);
      if (hand.size) rows.push([...hand.values()]);
      const count = rows.reduce((sum, group) => sum + group.length, 0);
      if (!count) continue;
      if (seat === 0 && portrait) {
        const cards = rows.flat();
        const starts = new Set(rows.map(group => group[0]?.id));
        for (const [line, subset] of [cards.slice(0,7),cards.slice(7)].entries()) {
          const gaps = subset.slice(1).filter(card => starts.has(card.id)).length;
          const step = 0.231;
          const space = 0.026;
          const y = (line ? -0.848 : -0.647) + inset;
          let x = -((subset.length - 1) * step + gaps * space) / 2;
          for (const [index,{id,face}] of subset.entries()) {
            if (index && starts.has(id)) x += space;
            const point = onGround(camera,x,y);
            const adjacent = onGround(camera,x+step,y);
            if (point && adjacent) add(id,face,'hand',seat,point,0,flatAngle,point.distanceTo(adjacent) / 1.09);
            x += step;
          }
        }
        continue;
      }
      const gap = 0.17;
      const scale = Math.min(0.82, (8.35 - gap * (rows.length - 1)) / (count * 0.99));
      const radius = seat === 0 ? 7.28 : seat % 2 ? 8.12 : 7.91;
      let x = -(count * scale * 0.99 + gap * (rows.length - 1)) / 2 + scale * 0.495;
      for (const group of rows) {
        for (const {id,face} of group) {
          add(id, face, seat === 0 ? 'hand' : 'reveal', seat, seatPoint(seat,x,radius), seatAngle(seat), flatAngle, scale);
          x += scale * 0.99;
        }
        x += gap;
      }
    }
  }
  // This labeled position displays the active bao, separate from the wall indicator.
  if (snapshot.bao) add('@bao', snapshot.bao, 'bao', null, baoDock, 0, flatAngle, 0.82);
  return entries;
}
