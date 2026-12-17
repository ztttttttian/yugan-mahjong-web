import { gsap } from 'gsap';
import * as THREE from 'three';
import { claimTypes } from '../adapters/public-events.js';
import { flatAngle, tileSize } from './tiles.js';
import { place, seatAngle, seatPoint } from './layout.js';
import { wallSlot, zones } from './table-layout.js';
import { moveTile, rollDice } from './motion.js';
import { moveDemoDealTile } from './demo-deal-motion.js';
import { fourBaoDrop, fourBaoScale } from './demo-four-bao.js';

const delays = { OPEN: 0.2, FOUR_BAO: 0.88, HU: 0.78, DRAWN: 0.72, SETTLE: 0.58, PREPARE: 0.01 };

function dealOffsets(after, dealer, sources) {
  const lines = Array.from({ length: 4 }, (_, seat) =>
    [...after.values()].filter(entry => (entry.area === 'hand' || entry.area === 'rack') && entry.seat === seat));
  const order = Array.from({ length: 4 }, (_, i) => (dealer + i) % 4);
  const group = [];
  for (let round = 0; round < 3; round++) for (const seat of order) group.push(lines[seat].slice(round * 4, round * 4 + 4));
  for (const [seat, slot] of [...order.map(seat => [seat, 12]), [dealer, 13]]) {
    if (lines[seat][slot]) group.push([lines[seat][slot]]);
  }
  let taken = 0;
  return new Map(group.flatMap((entries, pack) => entries.map((entry, i) => {
    const slot = sources[taken++];
    const batchTime = pack * 0.105;
    return [entry.id, { time: batchTime + i * 0.022, batchTime, slot, taken, pack, index: i, groupSize: entries.length,
      source: slot?.point ?? wallSlot(10 + (pack * 4 + i) % 10) }];
  })));
}

export function animateBatch({ before, after, batch, get, entries, temporary, dice, invalidate, emit, done, wallProgress, portrait = false, fourBao }) {
  const first = batch.events[0];
  const type = first.type;
  const track = gsap.timeline({ paused: true, onComplete: done, onUpdate: invalidate });
  const removals = [...before.values()].filter(entry => !after.has(entry.id));
  const wallSources = removals.filter(entry => entry.area === 'wall');
  const movingDeal = type === 'DEAL' ? dealOffsets(after, first.seat ?? 0, wallSources) : null;
  const claims = claimTypes.includes(type);
  const rackSources = Array.from({ length: 4 }, (_, seat) =>
    removals.filter(entry => entry.area === 'rack' && entry.seat === seat));
  const drawSource = wallSources[0];
  const demoWall = batch.snapshot.demo && batch.snapshot.dealLayout;
  const clearance = demoWall ? 2 * tileSize.depth * zones.wall.scale + 0.12 : 0;
  const outsideWall = point => Math.max(Math.abs(point.x), Math.abs(point.z)) > zones.wall.radius;
  const typesWithTravel = type !== 'PREPARE' && type !== 'DICE';
  for (const entry of removals) {
    const prior = entries.get(entry.id);
    if (prior && !(movingDeal && entry.area === 'wall')) prior.root.visible = false;
  }

  if (type === 'DICE') rollDice(track, dice, first.dice);
  else if (!batch.snapshot.dice) dice.forEach(cube => { cube.visible = false; });
  let sourceIndex = 0;
  let groupIndex = 0;
  for (const target of after.values()) {
    const prior = before.get(target.id);
    const tile = get(target);
    const deal = movingDeal?.get(target.id);
    if (deal) {
      place(tile, deal.source, deal.slot?.yaw ?? target.yaw, -flatAngle, deal.slot?.scale ?? 0.83);
      tile.root.visible = false;
      if (deal.slot) {
        track.set(entries.get(deal.slot.id).root, { visible: false }, deal.time);
        track.call(wallProgress, [batch.snapshot.wall + wallSources.length - deal.taken], deal.time);
      }
      track.set(tile.root, { visible: true }, deal.time);
      if (demoWall) moveDemoDealTile(track, tile, target, deal, 0.46, deal.taken === movingDeal.size, portrait);
      else moveTile(track, tile, target.point, target.yaw, target.pitch, target.scale, deal.time, 0.46, 0.73);
      continue;
    }
    if (!typesWithTravel) continue;
    if (prior && prior.point.distanceToSquared(target.point) < 0.0001 && prior.area === target.area &&
        prior.face === target.face && prior.pitch === target.pitch && prior.yaw === target.yaw && prior.scale === target.scale) continue;
    if (!prior) {
      const removed = ['river', 'meld', 'reveal'].includes(target.area) ? rackSources[target.seat]?.shift() : null;
      let source = drawSource?.point ?? wallSlot(10 + sourceIndex % 10);
      let pitch = -flatAngle;
      if (removed && ['river', 'meld', 'reveal'].includes(target.area)) {
        source = removed.point;
        pitch = removed.pitch;
      } else if (target.area === 'wall') {
        const index = Number(target.id.slice(6));
        source = batch.snapshot.demo && !batch.snapshot.dealLayout
          ? new THREE.Vector3((index % 5 - 2) * 0.81, Math.floor(index / 10) * 0.53, -5.65 + (index % 2) * 0.96)
          : target.point.clone().multiply(new THREE.Vector3(0.72, 1, 0.72));
      }
      place(tile, source, drawSource?.yaw ?? target.yaw, pitch, drawSource?.scale ?? target.scale);
      sourceIndex++;
    }
    const isClaim = claims && target.area === 'meld' && (!prior || prior.area !== 'meld');
    const lift = type === 'SORT' ? 0.2 : target.area === 'wall' ? 0.21 : isClaim ? 0.56 :
      prior?.area === target.area ? 0.06 : 0.84;
    const lane = type === 'SORT' ? (target.point.x > tile.root.position.x ? -0.68 : -0.08) : 0;
    const time = isClaim ? groupIndex++ * 0.065 : target.area === 'wall' ? (groupIndex++ % 10) * 0.023 : 0;
    const crossesWall = target.area !== 'wall' &&
      ((!prior && drawSource) || outsideWall(tile.root.position) !== outsideWall(target.point));
    moveTile(track, tile, target.point, target.yaw, target.pitch, target.scale, time,
      type === 'SORT' ? 0.36 : target.area === 'wall' ? 0.52 : 0.58, lift, lane, crossesWall ? clearance : 0);
  }

  if (type === 'REVEAL_BAO' && batch.snapshot.indicator) {
    const target = after.get('@bao');
    if (target) {
      const bao = entries.get(target.id);
      bao.root.visible = false;
      const indicator = temporary(batch.snapshot.indicator.face, first.demo ? batch.snapshot.indicator.id : null);
      const start = drawSource?.point ?? wallSlot(13);
      place(indicator, start, 0, -flatAngle, 0.82);
      const display = target.point.clone();
      moveTile(track, indicator, display, 0, flatAngle, 0.82, 0, 0.67, 0.8, 0, clearance);
      track.set(indicator.root, { visible: false }, 0.86);
      track.set(bao.root, { visible: true }, 0.86);
    }
  }
  if (type === 'FOUR_BAO' && (!first.demo || fourBao)) {
    const reference = first.demo && entries.get('@bao');
    // Show the four physical tiles alone during the demonstration.
    if (reference && first.publicCards?.length === 4) reference.root.visible = false;
    (first.publicCards || []).forEach(({ id, face, renderId }, i) => {
      const original = first.demo && entries.get(renderId);
      const showingOriginal = original?.face === face;
      if (original && !showingOriginal) original.root.visible = false;
      const shown = showingOriginal ? original : temporary(face, first.demo ? id : null);
      if (first.demo) {
        shown.markBao(false);
        const position = fourBao.points[i];
        const start = position.clone();
        start.y += fourBaoDrop;
        place(shown, start, 0, flatAngle, fourBaoScale);
        track.to(shown.root.position, { y: position.y, duration: 0.22, ease: 'power2.out' }, 0);
      } else {
        const position = seatPoint(first.seat, (i - 1.5) * 0.72, first.seat ? 6 : 4.53);
        place(shown, position, seatAngle(first.seat), flatAngle, 0.7);
      }
    });
  }

  let length = Math.max(track.duration(), delays[type] ?? 0.12);
  for (const [index, event] of batch.events.entries()) {
    const time = index === 0 ? 0 : Math.min(length, index * 0.31);
    track.call(emit, [event.type === 'FOUR_BAO' && fourBao ? { ...event, caption: fourBao.caption } : event], time);
    if (event.type === 'FLY_BAO') length = Math.max(length, time + 0.49);
  }
  track.to({}, { duration: 0 }, length);
  return track;
}
