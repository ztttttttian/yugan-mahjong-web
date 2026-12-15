import { validateBatch } from '../adapters/public-events.js';

// Each accepted batch is a checkpoint. GSAP execution never owns game state.
export function createAnimationQueue({ animate, reconcile, state, notify, fail = console.error }) {
  let current = null;
  let desired = null;
  let active = null;
  let epoch = 0;
  let acceptedRevision = -1;
  let motion = true;
  let playOpening = true;
  let speed = 1;
  let disposed = false;
  const pending = [];
  const seen = new Set();
  const pauses = new Set();

  function isOpening(batch) { return batch?.opening === true || (batch?.events.some(event => event.type === 'DICE') ?? false); }
  function publish() {
    state({ busy: Boolean(active || pending.length), paused: pauses.has('manual'), suspended: Boolean(pauses.size), revision: current?.revision,
      queued: pending.length });
  }
  function finish(task) {
    if (task !== active || task.epoch !== epoch) return;
    active = null;
    current = task.batch.snapshot;
    reconcile(current);
    pump();
  }
  function pump() {
    if (active || pauses.size || disposed) return publish();
    while (!active && pending.length) {
      const batch = pending.shift();
      const immediate = batch.events.every(event => event.type === 'PREPARE');
      // Keep the entire opening presentation together, including dealing and revealing bao.
      if (immediate || !(isOpening(batch) ? playOpening : motion)) {
        current = batch.snapshot;
        reconcile(current);
        for (const event of batch.events) notify(event);
        continue;
      }
      const task = { batch, epoch, track: null };
      active = task;
      try {
        task.track = animate(current, batch, event => {
          if (active === task && task.epoch === epoch) notify(event);
        }, () => finish(task));
        task.track.timeScale(speed).play();
      } catch (error) {
        active = null;
        current = batch.snapshot;
        reconcile(current);
        fail(error);
      }
    }
    publish();
  }
  function interrupt() {
    epoch++;
    active?.track?.kill();
    active = null;
    pending.length = 0;
  }
  function begin(snapshot) {
    if (disposed) return;
    interrupt();
    seen.clear();
    current = desired = snapshot;
    acceptedRevision = snapshot.revision - 1;
    pauses.delete('manual');
    reconcile(snapshot);
    publish();
  }
  function accept(batch) {
    if (disposed || !desired || !batch || !validateBatch(batch) ||
        batch.snapshot.roundId !== desired.roundId ||
        batch.snapshot.revision < desired.revision || batch.snapshot.revision <= acceptedRevision) return false;
    const events = batch.events.filter(event => {
      if (seen.has(event.eventId)) return false;
      seen.add(event.eventId);
      return true;
    });
    if (!events.length) return false;
    desired = batch.snapshot;
    acceptedRevision = desired.revision;
    pending.push({ events, snapshot: desired, opening: batch.opening === true });
    pump();
    return true;
  }
  function skip() {
    if (!desired || disposed) return;
    interrupt();
    current = desired;
    reconcile(current);
    publish();
  }
  function cancel() {
    if (!current || disposed) return;
    // Retain the accepted IDs so aborted feedback can never play again.
    interrupt();
    desired = current;
    reconcile(current);
    publish();
  }
  function synchronize(snapshot) {
    if (disposed || snapshot.roundId !== desired?.roundId || snapshot.revision < acceptedRevision) return false;
    interrupt();
    current = desired = snapshot;
    acceptedRevision = snapshot.revision;
    reconcile(snapshot);
    publish();
    return true;
  }
  function pause(reason) {
    pauses.add(reason);
    active?.track?.pause();
    publish();
  }
  function resume(reason) {
    pauses.delete(reason);
    if (!pauses.size) {
      active?.track?.resume();
      pump();
    }
    publish();
  }
  return {
    begin, accept, skip, cancel, pause, resume, synchronize,
    get current() { return current; },
    get desired() { return desired; },
    get busy() { return Boolean(active || pending.length); },
    get activeType() { return active?.batch.events[0]?.type ?? null; },
    get activeOpening() { return Boolean(active && isOpening(active.batch)); },
    setMotion(value, options = {}) {
      motion = value;
      playOpening = options.playOpening !== false;
      const openingWaiting = playOpening && (isOpening(active?.batch) || pending.some(isOpening));
      if ((active || pending.length) && ((!value && !openingWaiting) || (!playOpening && isOpening(active?.batch)))) skip();
    },
    setSpeed(value) { speed = value; active?.track?.timeScale(value); },
    refresh() { if (!active && current) reconcile(current); },
    dispose() { disposed = true; interrupt(); seen.clear(); pauses.clear(); },
  };
}
