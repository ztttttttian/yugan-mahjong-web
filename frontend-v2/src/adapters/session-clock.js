export function createSessionClock(timers = {}) {
  const schedule = timers.setTimer || setTimeout;
  const clear = timers.clearTimer || clearTimeout;
  const now = timers.now || (() => performance.now());
  const owners = new Set();
  let ticket = null;

  function pause(token) {
    if (token.id === null) return;
    clear(token.id);
    token.id = null;
    token.wait = Math.max(0, token.deadline - now());
    token.generation++;
  }
  function arm() {
    if (owners.size || !ticket || ticket.id !== null) return;
    const token = ticket;
    const generation = ++token.generation;
    token.deadline = now() + token.wait;
    token.id = schedule(() => {
      if (ticket !== token || generation !== token.generation || owners.size) return;
      ticket = null;
      token.id = null;
      token.run();
    }, token.wait);
  }
  function stop(token = ticket) {
    if (!token || token !== ticket) return;
    pause(token);
    ticket = null;
  }
  return {
    setTimer(run, delay) {
      stop();
      ticket = { run, wait: delay, id: null, generation: 0 };
      const handle = ticket;
      arm();
      return handle;
    },
    clearTimer: stop,
    hold(owner, active) {
      if (active) {
        owners.add(owner);
        if (ticket) pause(ticket);
      } else {
        owners.delete(owner);
        arm();
      }
    },
    blocked: () => owners.size > 0,
    dispose() { stop(); owners.clear(); },
  };
}
