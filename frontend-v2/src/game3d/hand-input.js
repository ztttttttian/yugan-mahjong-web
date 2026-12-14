// Keep native double-click recognition, but require two hits on the same hand entity.
export function bindHandInput(canvas, { enabled, version, hit, select, discard }) {
  let down = null;
  let clicks = [];
  let disposed = false;
  const primary = event => event.button === 0 && event.isPrimary !== false;
  const samePoint = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) <= 10;
  function reset() { down = null; clicks = []; }
  function pointerDown(event) {
    if (disposed || !primary(event) || !enabled()) return reset();
    const id = hit(event);
    if (!id) return reset();
    down = { id, key: version(), pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
  }
  function pointerMove(event) {
    if (down && (event.pointerId !== down.pointerId || !samePoint(down, event))) reset();
  }
  function pointerUp(event) {
    const start = down;
    down = null;
    if (disposed || !start || !primary(event) || !enabled() || event.pointerId !== start.pointerId ||
        !samePoint(start, event) || start.key !== version()) return reset();
    const id = hit(event);
    if (!id || id !== start.id) return reset();
    clicks = [...clicks.slice(-1), { ...start, clientX: event.clientX, clientY: event.clientY }];
    select(id);
  }
  function doubleClick(event) {
    const [first, second] = clicks;
    const valid = !disposed && event.button === 0 && enabled() && first && second &&
      first.id === second.id && first.key === second.key && second.key === version() && samePoint(second, event);
    reset();
    if (valid) discard?.(second.id);
  }
  const listeners = { pointerdown: pointerDown, pointermove: pointerMove, pointerup: pointerUp,
    pointercancel: reset, dblclick: doubleClick };
  for (const [type, handler] of Object.entries(listeners)) canvas.addEventListener(type, handler);
  return {
    reset,
    dispose() {
      disposed = true;
      reset();
      for (const [type, handler] of Object.entries(listeners)) canvas.removeEventListener(type, handler);
    },
  };
}
