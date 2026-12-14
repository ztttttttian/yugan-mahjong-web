'use strict';
const { dispatch, makeAction, getPlayerView } = require('./game');
const { chooseAction } = require('./ai');
const {decisionDelay}=require('../../../web/src/engine/pacing.js');

const SYSTEM = Object.freeze({ DEALER_ROLL: 'ROLL_DEALER', OPEN_ROLL: 'ROLL_OPEN', DEAL: 'DEAL', INITIAL: 'BEGIN', DRAW: 'DRAW', SUPPLEMENT: 'SUPPLEMENT' });

// 界面只持有会话；全部规则变更仍由 dispatch 执行。计时器同时校验代次和状态版本。
class LocalSession {
  constructor(state, options) {
    this.state = state;
    this.options = Object.assign({ speed: 'normal', difficulty:'casual', animations: true, onChange: () => {}, onError: () => {} }, options);
    this.timer = null; this.epoch = 0; this.disposed = false;
    const schedule = this.options.setTimer || setTimeout;
    const cancel = this.options.clearTimer || clearTimeout;
    // 原生计时器不能被 this.setTimer() 赋予会话对象作为接收者。
    this.setTimer = (callback, delay) => schedule(callback, delay);
    this.clearTimer = id => cancel(id);
    this.flushForcedPasses();
    this.options.onChange(this.state);
    this.schedule();
  }
  cancel() {
    this.epoch++;
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
  }
  send(action) {
    if (this.disposed) return { ok: false, error: '页面会话已退出' };
    const result = dispatch(this.state, action);
    if (!result.ok) { this.options.onError(result.error); return result; }
    this.cancel(); this.state = result.state;
    this.flushForcedPasses();
    this.options.onChange(this.state); this.schedule();
    return { ok: true, state: this.state };
  }
  flushForcedPasses() {
    // 只代办唯一合法动作“过”。仍逐家走 dispatch，保留事件ID、版本和完整动作日志。
    // 能吃/碰/杠/胡的玩家一律保留选择，不能因其他玩家先响应就提前裁决。
    for (let count = 0; count < 3 && !this.disposed && !this.state.paused && this.state.phase === 'RESPONSE'; count++) {
      const state = this.state; const response = state.response;
      let forced = null;
      for (let offset = 1; offset <= 3; offset++) {
        const seat = (response.fromSeat + offset) % 4;
        if (response.answers.some(a => a.seat === seat)) continue;
        const options = getPlayerView(state, seat).legal;
        if (options.length === 1 && options[0].choice === 'PASS') { forced = { seat, option: options[0] }; break; }
      }
      if (!forced) break;
      const result = dispatch(state, makeAction(state, 'RESPOND', forced.seat, Object.assign({}, forced.option, { automatic: true })));
      if (!result.ok) { this.options.onError(result.error); break; }
      this.state = result.state;
    }
  }
  control(type) { return this.send(makeAction(this.state, type, 0)); }
  configure(options) { Object.assign(this.options, options); this.schedule(); }
  schedule() {
    this.cancel();
    if (this.disposed || this.state.paused) return;
    const state = this.state;
    let seat = null;
    const system = SYSTEM[state.phase];
    if (!system) {
      if (state.phase === 'RESPONSE') {
        for (let offset = 1; offset <= 3; offset++) {
          const candidate = (state.response.fromSeat + offset) % 4;
          if (candidate !== 0 && !state.response.answers.some(a => a.seat === candidate)) { seat = candidate; break; }
        }
      } else if (state.phase === 'DISCARD' && state.currentSeat !== 0) seat = state.currentSeat;
      if (seat === null) return;
    }
    const epoch = this.epoch;
    const revision = state.revision;
    const roundId = state.roundId;
    const view=system?null:getPlayerView(state,seat);
    const delay = system ? (this.options.animations && ['ROLL_DEALER', 'ROLL_OPEN', 'DEAL', 'BEGIN'].includes(system) ? 700 : 90) : decisionDelay(view,this.options.speed);
    this.timer = this.setTimer(() => {
      this.timer = null;
      if (this.disposed || this.epoch !== epoch || this.state.revision !== revision || this.state.roundId !== roundId || this.state.paused) return;
      const option = system ? { type: system } : chooseAction(getPlayerView(this.state, seat),{difficulty:this.options.difficulty});
      if (!option) { this.options.onError('电脑未找到合法行动'); return; }
      this.send(makeAction(this.state, option.type, seat, option));
    }, delay);
  }
  dispose() { this.cancel(); this.disposed = true; }
}
module.exports = { LocalSession, SYSTEM };
