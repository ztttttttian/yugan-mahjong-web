import { onBeforeUnmount, shallowRef } from 'vue';

export function useLabWorker(receive) {
  let worker;
  let sequence = 0;
  const error = shallowRef('');
  function stop() { worker?.terminate(); worker = undefined; }
  function start(type, input = {}) {
    stop();
    error.value = '';
    const id = ++sequence;
    worker = new Worker(new URL('./lab.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.id !== sequence) return;
      if (data.type === 'error') error.value = data.error;
      else receive(data);
    };
    worker.onerror = () => { if (id === sequence) error.value = '计算进程异常，请重新运行。'; };
    worker.postMessage({ ...input, type, id });
  }
  function command(type) { worker?.postMessage({ type, id: sequence }); }
  onBeforeUnmount(() => { sequence++; stop(); });
  return { start, command, stop, error };
}
