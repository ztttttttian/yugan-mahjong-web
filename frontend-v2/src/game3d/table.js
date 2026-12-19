import * as THREE from 'three';
import { createStage } from './renderer.js';
import { createTileKit, tileSize } from './tiles.js';
import { createProps, dieNormals } from './props.js';
import { demo, seats } from '../adapters/demo.js';
import { demoClaim, demoDice, demoSnapshot, makeDemoFlow } from '../adapters/demo-flow.js';
import { eventLabel } from '../adapters/public-events.js';
import { frameTable, handPosition, place, screenPoint } from './layout.js';
import { killSelection, selectionMotion, showDice } from './motion.js';
import { arrangement } from './table-layout.js';
import { animateBatch } from './table-animations.js';
import { createAnimationQueue } from './animation-queue.js';
import { wallSize } from './wall-layout.js';
import { bindHandInput } from './hand-input.js';
import { fourBaoLayout } from './demo-four-bao.js';

export function createTable(host, handlers, { live = false } = {}) {
  const stage = createStage(host, { resize, error: handlers.error, context: recoverContext,
    frame: () => { concealedInstances?.update(entries); } });
  const { scene, camera, renderer, canvas, invalidate } = stage;
  const tiles = createTileKit(scene, invalidate, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const props = createProps(scene, tiles.ivory, live ? { round: '', remaining: 0, turn: null } : demo, seats);
  const entries = new Map();
  const concealedInstances = tiles.createConcealedInstances(wallSize);
  const pool = new Map();
  const effects = [];
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let portrait = false;
  let inset = 0;
  let selected = null;
  let handInput;
  let inputSuspended = false;
  let suggested = null;
  let previewed = null;
  let motion = true;
  let fourBaoShowing = false;
  let roundSerial = 0;
  let lastProducedRevision = 0;
  let rendered = new Map();
  const history = [];
  const boxes = new THREE.Box3();
  const lift = () => portrait ? 0.45 : 0.34;
  const layout = snapshot => arrangement(snapshot, { camera, portrait, inset, baoDock: props.baoDock });
  const queue = createAnimationQueue({
    animate(before, batch, feedback, done) {
      killSelection([...entries.values()]);
      const event = batch.events[0];
      const showcase = event.demo && event.type === 'FOUR_BAO' && event.publicCards?.length === 4;
      fourBaoShowing = showcase;
      return animateBatch({
        before: layout(before), after: layout(batch.snapshot), batch, get, entries,
        temporary, dice: props.dice, invalidate, emit: feedback, done, portrait,
        wallProgress: remaining => props.updateDisplay({ ...before, remaining }),
        fourBao: showcase ? layoutFourBao(event.publicCards) : null,
      });
    },
    reconcile,
    state(status) {
      inputSuspended = status.suspended;
      if (status.busy || status.suspended) handInput?.reset();
      stage.setAnimationQuality(status.busy && !status.suspended);
      handlers.playing(status);
    },
    notify(event) {
      history.push({ id: event.eventId, type: event.type, seat: event.seat, time: performance.now() });
      if (history.length > 200) history.shift();
      handlers.event?.(event, eventLabel(event));
    },
    fail(error) { console.warn(error); handlers.result('动画已恢复到目标快照'); },
  });

  function acquire(face) {
    const tile = pool.get(face)?.pop() ?? tiles.create(face);
    scene.add(tile.root);
    tile.root.visible = true;
    tile.pivot.children.forEach(mesh => { mesh.visible = true; });
    tile.face = face;
    tile.markBao(false);
    tile.recommend(false);
    return tile;
  }
  function release(tile) {
    killSelection([tile]);
    scene.remove(tile.root);
    if (!pool.has(tile.face)) pool.set(tile.face, []);
    const spare = pool.get(tile.face);
    if (spare.length < (tile.face ? 4 : 74)) spare.push(tile);
  }
  function get(entry) {
    const existing = entries.get(entry.id);
    if (existing?.face === entry.face) return existing;
    if (existing) release(existing);
    const tile = acquire(entry.face);
    tile.instanced = Boolean(concealedInstances && !entry.face && (entry.area === 'wall' || entry.area === 'rack'));
    // The original nodes still carry animation and layout transforms for the batch.
    if (tile.instanced) tile.pivot.children.forEach(mesh => { mesh.visible = false; });
    entries.set(entry.id, tile);
    return tile;
  }
  function temporary(face, entityId = null) {
    const tile = acquire(face);
    tile.entityId = entityId;
    effects.push(tile);
    return tile;
  }
  function reconcile(snapshot) {
    fourBaoShowing = false;
    effects.splice(0).forEach(release);
    const next = layout(snapshot);
    for (const [id, tile] of entries) {
      if (!next.has(id)) {
        release(tile);
        entries.delete(id);
      }
    }
    if (selected && next.get(selected)?.area !== 'hand') {
      selected = null;
      handlers.pick(null);
    }
    if (suggested && next.get(suggested)?.area !== 'hand') {
      suggested = null;
      handlers.recommend?.(null);
    }
    if (previewed && next.get(previewed)?.area !== 'hand') previewed = null;
    for (const entry of next.values()) {
      const tile = get(entry);
      const raised = entry.id === selected;
      const position = raised ? entry.point.clone().addScaledVector(THREE.Object3D.DEFAULT_UP, lift()) : entry.point;
      tile.root.visible = true;
      if (!tile.root.position.equals(position) || tile.root.rotation.y !== entry.yaw ||
          tile.pivot.rotation.x !== entry.pitch || tile.root.scale.x !== entry.scale) {
        place(tile, position, entry.yaw, entry.pitch, entry.scale);
      }
      tile.markBao(entry.area !== 'bao' && Boolean(snapshot.bao && entry.face === snapshot.bao));
      tile.recommend(entry.id === suggested || entry.id === snapshot.winningId, entry.id === previewed, live);
    }
    rendered = next;
    if (live) placeControls();
    showDice(props.dice, snapshot.dice);
    props.updateDisplay(snapshot);
    handlers.snapshot?.(snapshot);
    invalidate();
  }
  function resize(width, height) {
    handInput?.reset();
    const safeBottom = parseFloat(getComputedStyle(host).getPropertyValue('--safe-bottom')) || 0;
    inset = 2 * safeBottom / height;
    portrait = frameTable(camera, width, height, safeBottom);
    props.extend(portrait ? Math.max(0, handPosition(camera, portrait, 13, inset).point.z - 7.8) : 0);
    if (queue.busy && !queue.activeOpening) skip();
    else queue.refresh();
    const center = screenPoint(new THREE.Vector3(0, 0, 1.46), camera, stage.size);
    const west = screenPoint(new THREE.Vector3(6.62, 1.3, -7.35), camera, stage.size);
    const sideEnd = screenPoint(new THREE.Vector3(7.85, 0, 5.8), camera, stage.size);
    host.parentElement.style.setProperty('--center-y', center.y + 'px');
    host.parentElement.style.setProperty('--west-y', west.y + 'px');
    host.parentElement.style.setProperty('--west-x', west.x + 'px');
    host.parentElement.style.setProperty('--side-end-y', sideEnd.y + 'px');
    positionOwnPlayer();
  }
  function bounds(tile) {
    boxes.setFromObject(tile.root);
    const points = [];
    for (const x of [boxes.min.x, boxes.max.x]) for (const y of [boxes.min.y, boxes.max.y]) {
      for (const z of [boxes.min.z, boxes.max.z]) points.push(screenPoint(new THREE.Vector3(x, y, z), camera, stage.size));
    }
    return {
      left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
      top: Math.min(...points.map(p => p.y)), bottom: Math.max(...points.map(p => p.y)),
    };
  }
  function layoutFourBao(cards) {
    const replaced = new Set(cards.map(card => card.renderId).concat('@bao'));
    const obstacles = [...entries].filter(([id, tile]) => tile.root.visible && !replaced.has(id))
      .map(([, tile]) => {
        tile.root.updateMatrixWorld(true);
        return bounds(tile);
      });
    const origin = host.getBoundingClientRect();
    for (const element of host.parentElement.querySelectorAll('.table-header, .player, .center-note, .table-controls')) {
      const rect = element.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      obstacles.push({ left: rect.left - origin.left, right: rect.right - origin.left,
        top: rect.top - origin.top, bottom: rect.bottom - origin.top });
    }
    return fourBaoLayout(camera, stage.size, obstacles, props.baoDock);
  }
  const rackEntries = () => [...rendered.values()].filter(tile => tile.area === 'rack');
  function placeControls() {
    const surface = host.parentElement;
    const { width, height } = stage.size;
    const hand = [...rendered.values()].filter(entry => entry.area === 'hand')
      .map(entry => bounds(entries.get(entry.id)));
    if (hand.length) surface.style.setProperty('--hand-corner-bottom', (height - Math.min(...hand.map(rect => rect.top)) + 14) + 'px');
    else surface.style.removeProperty('--hand-corner-bottom');
    const own = [...rendered.values()].filter(entry => entry.area === 'meld' && entry.seat === 0)
      .map(entry => bounds(entries.get(entry.id))).filter(rect => rect.left < width / 2 + 150 && rect.right > width / 2 - 150);
    if (!portrait && own.length) {
      surface.style.setProperty('--meld-control-bottom', (height - Math.min(...own.map(rect => rect.top)) + 8) + 'px');
    } else surface.style.removeProperty('--meld-control-bottom');
  }
  function positionOwnPlayer() {
    const parent = host.parentElement;
    parent.style.removeProperty('--east-x');
    parent.style.removeProperty('--east-y');
    if (portrait) return;
    const { width, height } = stage.size;
    const avatar = parent.querySelector('.player-0');
    const opponent = parent.querySelector('.player-3');
    if (!avatar || !opponent) return;
    const box = avatar.getBoundingClientRect();
    if (height <= 510) {
      parent.style.setProperty('--east-x', '10px');
      parent.style.setProperty('--east-y', (height * 0.64 - box.height / 2) + 'px');
      return;
    }
    const side = rackEntries().filter(entry => entry.seat === 3).map(entry => bounds(entries.get(entry.id)));
    const status = opponent.getBoundingClientRect();
    const gutter = width >= 1100 ? 22 : 10;
    const room = top => side.filter(rect => rect.top < top + box.height + 8 && rect.bottom > top - 8);
    const ideal = Math.max(status.bottom + 14, height * 0.74 - box.height);
    let top = ideal;
    let left = gutter;
    while (top > status.bottom + 16 && room(top).some(tile => tile.left < gutter + box.width + 8)) top -= 6;
    if (room(top).some(tile => tile.left < gutter + box.width + 8)) {
      top = ideal;
      left = Math.max(gutter, ...room(top).map(tile => tile.right + 11));
    }
    parent.style.setProperty('--east-x', left + 'px');
    parent.style.setProperty('--east-y', top + 'px');
  }
  function select(id) {
    if (queue.busy || !queue.current?.canDiscard || handlers.canPick?.() === false || rendered.get(id)?.area !== 'hand') return;
    updateSelection(selected === id ? null : id);
  }
  function updateSelection(id) {
    selected = id;
    for (const tile of queue.current.own) selectionMotion(entries.get(tile.id), tile.id === selected ? lift() : 0, motion, invalidate);
    const card = queue.current.own.find(tile => tile.id === selected);
    handlers.pick(card || null);
  }
  function recommend() {
    if (queue.busy || !queue.current.canDiscard) return null;
    if (live) return null;
    const choice = queue.current.own.find(tile => tile.face === 'Man5') || queue.current.own[0];
    suggested = suggested === choice?.id ? null : choice?.id ?? null;
    for (const tile of queue.current.own) entries.get(tile.id).recommend(tile.id === suggested);
    invalidate();
    return queue.current.own.find(tile => tile.id === suggested) || null;
  }
  function hitHand(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    const map = new Map(queue.current.own.map(({ id }) => [entries.get(id)?.root, id]).filter(([root]) => root?.visible));
    // A newly shuffled hand can reuse a model from another slot before the
    // next render. Pick against the transforms of the current hand.
    if (!live) for (const root of map.keys()) root.updateMatrixWorld(true);
    const hit = ray.intersectObjects([...map.keys()], true)[0];
    let node = hit?.object;
    while (node && !map.has(node)) node = node.parent;
    return node ? map.get(node) : null;
  }
  handInput = bindHandInput(canvas, {
    enabled: () => !queue.busy && !inputSuspended && Boolean(queue.current?.canDiscard) && handlers.canPick?.() !== false,
    version: () => JSON.stringify([queue.current?.roundId, queue.current?.engineRevision, queue.current?.revision]),
    hit: hitHand,
    select,
    discard: live ? id => {
      const snapshot = queue.current;
      const card = snapshot.own.find(item => item.id === id);
      if (card && rendered.get(id)?.area === 'hand') handlers.discard?.(card, snapshot);
    } : undefined,
  });
  function begin(snapshot) {
    handInput?.reset();
    selected = suggested = previewed = null;
    history.length = 0;
    lastProducedRevision = snapshot.revision;
    handlers.pick(null);
    handlers.recommend?.(null);
    handlers.clearFeedback?.();
    queue.begin(snapshot);
  }
  function reset() {
    begin(demoSnapshot('demo-' + ++roundSerial));
  }
  function skip() {
    const resumeFourBao = fourBaoShowing;
    queue.skip();
    if (resumeFourBao) queue.resume('manual');
    handlers.clearFeedback?.();
  }
  function cancel() { queue.cancel(); handlers.clearFeedback?.(); }
  function recoverContext(lost) {
    if (lost) queue.pause('context');
    else { skip(); queue.resume('context'); }
  }
  function play(key, options = {}) {
    if (live || queue.busy) return false;
    if (['opening', 'continuous', 'deal'].includes(key)) {
      begin(demoSnapshot('demo-' + ++roundSerial, true, null, key === 'deal'));
    }
    let flow = makeDemoFlow(queue.desired, lastProducedRevision);
    function prepareExample(scenario) {
      begin(demoSnapshot('demo-' + ++roundSerial, false, scenario, queue.current.dealLayout));
      flow = makeDemoFlow(queue.desired);
    }
    function claim(type, seat = 0) {
      const scenario = demoClaim(type, seat);
      if (flow.claim(scenario)) return;
      prepareExample(scenario);
      flow.claim(scenario);
    }
    switch (key) {
      case 'opening': flow.opening(options.sorted); break;
      case 'continuous': flow.continuous(options.sorted); break;
      case 'dice': flow.dice(options.dice); break;
      case 'wash': flow.wall(); break;
      case 'deal': flow.deal(false); break;
      case 'sort': flow.sort(true); break;
      case 'draw': flow.draw(0); break;
      case 'draw-east': flow.draw(0); break;
      case 'draw-south': flow.draw(1); break;
      case 'draw-west': flow.draw(2); break;
      case 'draw-north': flow.draw(3); break;
      case 'discard': flow.discard(selected); break;
      case 'chow': claim('CHOW'); break;
      case 'pong': claim('PONG'); break;
      case 'kong': claim('EXPOSED_KONG'); break;
      case 'concealed': claim('CONCEALED_KONG', 2); break;
      case 'added': claim('ADDED_KONG'); break;
      case 'hu': flow.finish('HU', 2); break;
      case 'self-draw': flow.finish('HU', 2, true); break;
      case 'four-bao': flow.fourBao(); break;
      case 'fly-bao': {
        if (!flow.flyBao()) {
          prepareExample({ flyBao: true });
          flow.flyBao();
        }
        break;
      }
      case 'drawn': flow.finish('DRAWN'); break;
      default: return false;
    }
    if (!flow.batches.length) return false;
    for (const batch of flow.batches) {
      if (queue.accept(batch)) lastProducedRevision = batch.snapshot.revision;
    }
    return true;
  }

  function inspect() {
    const { width, height } = stage.size;
    const point = new THREE.Vector3();
    return {
      ...stage.profile(), width, height, portrait, graphics: stage.graphics, texturesReady: tiles.texturesReady,
      snapshot: queue.current, goalRevision: queue.desired.revision, busy: queue.busy, animationType: queue.activeType,
      visibleModels: [...entries.values(), ...effects].filter(tile => tile.root.visible).length,
      unknownRackFaces: [...entries].filter(([id, tile]) => /^@(rack|wall|kong)-/.test(id) && tile.face !== null).length,
      ...(queue.current.demo ? {
        visibleFaces: [...entries, ...effects.map(tile => [tile.entityId, tile])]
          .filter(([, tile]) => tile.root.visible && tile.face)
          .map(([id, tile]) => ({ id, face: tile.face })),
      } : {}),
      wallTiles: [...rendered.values()].filter(entry => entry.area === 'wall').map(entry => ({
        x: entry.point.x, y: entry.point.y, z: entry.point.z, visible: entries.get(entry.id).root.visible,
      })),
      movingModels: effects.filter(tile => tile.root.visible).length,
      feedback: [...history],
      opposingRacks: rackEntries().map(entry => bounds(entries.get(entry.id))),
      failedTextures: scene.userData.failedTextures || 0,
      winningTileRendered: [...rendered.values()].filter(entry => entry.id === queue.current.winningId).length,
      hand: queue.current.own.map(({ id }) => {
        const tile = entries.get(id);
        let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        tile.pivot.children.slice(0, 2).forEach(mesh => {
          const positions = mesh.geometry.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
            const { x, y } = screenPoint(point, camera, stage.size);
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        });
        tile.pivot.localToWorld(point.set(0, 0, tileSize.depth / 2));
        return { ...screenPoint(point, camera, stage.size), id, recommended: id === suggested, previewed: id === previewed, selected: id === selected,
          lift: tile.root.position.y, visible: tile.root.visible, width: right - left, left, right, top, bottom };
      }),
      dice: props.dice.filter(cube => cube.visible).map(cube => {
        const up = new THREE.Vector3(0, 1, 0);
        return dieNormals.findIndex(normal => normal &&
          new THREE.Vector3(...normal).applyQuaternion(cube.quaternion).dot(up) > 0.999);
      }),
      expectedDice: demoDice,
    };
  }
  if (!live) reset();
  return {
    play, select, recommend, reset, skip, cancel, inspect,
    measure: () => ({ ...stage.stats, busy: queue.busy }),
    begin, accept: queue.accept,
    checkpoint(snapshot) {
      return queue.accept({ snapshot, events: [{
        eventId: snapshot.roundId + ':checkpoint:' + snapshot.revision,
        roundId: snapshot.roundId, revision: snapshot.revision, type: 'PREPARE', seat: null, demo: snapshot.demo,
      }] });
    },
    clearSelection() {
      handInput.reset();
      if (!selected) return;
      if (queue.busy) selected = null;
      else updateSelection(null);
    },
    highlight(id, previewId = null) {
      for (const tileId of new Set([suggested, previewed, id, previewId])) {
        if (!tileId || rendered.get(tileId)?.area !== 'hand') continue;
        entries.get(tileId)?.recommend(tileId === id, tileId === previewId, live);
      }
      suggested = id;
      previewed = previewId;
      invalidate();
    },
    synchronize(snapshot) {
      handInput.reset();
      const applied = queue.synchronize(snapshot);
      if (applied) handlers.clearFeedback?.();
      return applied;
    },
    pause: queue.pause, resume: queue.resume,
    setSpeed: queue.setSpeed,
    setMotion(value, options) {
      motion = value;
      queue.setMotion(value, options);
      if (!value) {
        queue.refresh();
        handlers.clearFeedback?.();
      }
    },
    dispose() {
      queue.dispose();
      killSelection([...entries.values()]);
      handInput.dispose();
      entries.clear();
      pool.clear();
      effects.length = 0;
      concealedInstances?.dispose();
      tiles.dispose();
      props.dispose();
      stage.dispose();
    },
  };
}
