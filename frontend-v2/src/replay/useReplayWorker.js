import { onBeforeUnmount } from 'vue';

export function useReplayWorker() {
  let worker;
  let serial = 0;
  let activeStep;
  let queuedStep;
  const pending = new Map();
  function stop() {
    worker?.terminate();
    worker = undefined;
    for (const { reject } of pending.values()) reject(Error('复盘任务已结束。'));
    pending.clear();
    queuedStep?.reject(Error('复盘任务已结束。'));
    activeStep = queuedStep = undefined;
  }
  function send(task) {
    const { id, type } = task.message;
    if (type === 'step') activeStep = id;
    pending.set(id, task);
    worker.postMessage(task.message);
  }
  function request(type, input = {}) {
    if (!worker) {
      worker = new Worker(new URL('./replay.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        const task = pending.get(data.id);
        if (!task) return;
        pending.delete(data.id);
        if (data.id === activeStep) {
          activeStep = undefined;
          if (queuedStep) {
            const next = queuedStep;
            queuedStep = undefined;
            send(next);
          }
        }
        if (data.error) task.reject(Error(data.error));
        else task.resolve(data.result);
      };
      worker.onerror = stop;
    }
    const id = ++serial;
    return new Promise((resolve, reject) => {
      const task = { resolve, reject, message: { id, type, ...input } };
      if (type === 'step' && activeStep !== undefined) {
        queuedStep?.reject(Error('已有更新的复盘步骤。'));
        queuedStep = task;
      } else send(task);
    });
  }
  onBeforeUnmount(stop);
  return { request, stop };
}
