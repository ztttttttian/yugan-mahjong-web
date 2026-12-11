// Same timer ownership and seat priority as LocalSession.schedule. Only the
// invocation of the existing AI is wrapped, and accepted actions remain authoritative.
export function trackedSession(api, capture) {
  const { LocalSession, game, SYSTEM, decisionDelay, chooseAction } = api;
  return class extends LocalSession {
    schedule() {
      this.cancel();
      if (this.disposed || this.state.paused) return;
      const { phase, response, currentSeat, revision, roundId } = this.state;
      const system = SYSTEM[phase];
      let seat = null;
      if (!system) {
        if (phase === 'RESPONSE') {
          seat = [1, 2, 3].map(offset => (response.fromSeat + offset) % 4)
            .find(candidate => candidate !== 0 && !response.answers.some(answer => answer.seat === candidate)) ?? null;
        } else if (phase === 'DISCARD' && currentSeat !== 0) seat = currentSeat;
        if (seat === null) return;
      }
      const epoch = this.epoch;
      const delay = system ? (this.options.animations && ['ROLL_DEALER','ROLL_OPEN','DEAL','BEGIN'].includes(system) ? 700 : 90)
        : decisionDelay(game.getPlayerView(this.state, seat), this.options.speed);
      this.timer = this.setTimer(() => {
        this.timer = null;
        if (this.disposed || this.epoch !== epoch || this.state.revision !== revision ||
            this.state.roundId !== roundId || this.state.paused) return;
        if (system) {
          this.send(game.makeAction(this.state, system, null));
          return;
        }
        const view = game.getPlayerView(this.state, seat);
        const difficulty = this.options.difficulty;
        const start = performance.now();
        const option = chooseAction(view, { difficulty });
        const algorithmMs = performance.now() - start;
        if (!option) { this.options.onError('电脑未找到合法行动'); return; }
        const action = game.makeAction(this.state, option.type, seat, option);
        capture({ roundId, revision, actionId: action.actionId, seat, difficulty, algorithmMs });
        this.send(action);
        capture(null);
      }, delay);
    }
  };
}
