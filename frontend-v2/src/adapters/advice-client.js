export function createAdviceClient(deliver, fail,
  create = () => new Worker(new URL('./discard-advice.worker.js', import.meta.url), { type: 'module' })) {
  let worker;
  let serial = 0;
  let pending = null;

  function dispose() {
    pending = null;
    worker?.terminate();
    worker = null;
  }
  function broken() {
    const key = pending?.key;
    dispose();
    if (key) fail(key);
  }
  function request(key, input) {
    const queuedAt = performance.timeOrigin + performance.now();
    const id = ++serial;
    pending = { key, id };
    try {
      if (!worker) {
        worker = create();
        worker.addEventListener('error', broken);
        worker.addEventListener('messageerror', broken);
        worker.addEventListener('message', ({ data }) => {
          if (data.id !== pending?.id) return;
          const key = pending.key;
          pending = null;
          if (data.error) fail(key);
          else deliver(key, data.result);
        });
      }
      worker.postMessage({ id, input, queuedAt });
    } catch {
      broken();
    }
  }
  return { request, cancel() { pending = null; }, dispose };
}
