const modes = ['casual', 'challenge', 'mixed', 'pairs'];
const pairs = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
export const buildVersion = '315e65d-engine/stage-seven-v1';
export const windNames = ['东', '南', '西', '北'];
export const strategyNames = { casual: '休闲', challenge: '挑战', mixed: '一挑战 · 三休闲', pairs: '两挑战 · 两休闲' };

export function settings({ name, seed, rounds, mode }) {
  if (!modes.includes(mode) || !Number.isInteger(rounds) || rounds < 1 || rounds > 500) throw Error('请选择有效策略和 1–500 局。');
  if (typeof seed !== 'string' || !seed.trim() || seed.length > 60) throw Error('种子长度须为 1–60 个字符。');
  return { name: String(name || strategyNames[mode]).trim().slice(0, 48) || strategyNames[mode], seed: seed.trim(), rounds, mode };
}

export function scenario(config, index) {
  const cycle = config.mode === 'mixed' ? 4 : config.mode === 'pairs' ? 6 : 1;
  const offset = index % cycle;
  const challenge = config.mode === 'mixed' ? [offset] : config.mode === 'pairs' ? pairs[offset] :
    config.mode === 'challenge' ? [0, 1, 2, 3] : [];
  return { index, seed: config.seed + ':' + Math.floor(index / cycle),
    strategies: windNames.map((_, seat) => challenge.includes(seat) ? 'challenge' : 'casual') };
}

export function playRound(api, scenario, limit = 1600) {
  const { game, SYSTEM, chooseAction, tile } = api;
  const { seed, strategies } = scenario;
  let state = game.createGame({ seed, sessionId: 'lab-' + seed });
  const decisions = [[], [], [], []];
  let steps = 0;
  while (!state.settlement && steps < limit) {
    const system = SYSTEM[state.phase];
    let seat = null;
    let option = { type: system };
    if (!system) {
      seat = state.phase === 'RESPONSE' ? [1, 2, 3].map(distance => (state.response.fromSeat + distance) % 4)
        .find(candidate => !state.response.answers.some(answer => answer.seat === candidate)) : state.currentSeat;
      const view = game.getPlayerView(state, seat);
      if (view.legal.length === 1 && view.legal[0].choice === 'PASS') option = view.legal[0];
      else {
        const start = performance.now();
        option = chooseAction(view, { difficulty: strategies[seat] });
        decisions[seat].push(Number((performance.now() - start).toFixed(4)));
      }
      if (!option) throw Error('AI 未返回合法动作');
    }
    const accepted = game.dispatch(state, game.makeAction(state, option.type, seat, option));
    if (!accepted.ok) throw Error(accepted.error);
    state = accepted.state;
    steps++;
  }
  const status = state.settlement?.kind ?? 'limit';
  const actions = { CHOW: 0, PONG: 0, EXPOSED_KONG: 0, CONCEALED_KONG: 0, ADDED_KONG: 0, FLY_BAO: 0, FOUR_BAO: 0, HU: 0 };
  for (const player of state.players) {
    for (const meld of player.melds) {
      actions[meld.kind]++;
      if (meld.kind === 'ADDED_KONG') actions.PONG++;
    }
    actions.FOUR_BAO += Number(player.fourBaoRevealed);
  }
  actions.FLY_BAO = state.discards.filter(discard => tile(discard.id).type === state.baoType).length;
  actions.HU = state.settlement?.winners.length ?? 0;
  return { ...scenario, status, steps, dealer: state.dealer, winners: state.settlement?.winners ?? [],
    scores: state.players.map(player => player.score), actions, decisions };
}

export function timing(values) {
  if (!values.length) return { n: 0, mean: null, median: null, p95: null };
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return { n: sorted.length, mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1] };
}

export function summarize(rows) {
  const by = Object.fromEntries(['casual', 'challenge'].map(mode => [mode, {
    games: 0, wonGames: 0, players: 0, wins: 0, score: 0, times: [], cumulative: [],
    seats: windNames.map(() => ({ n: 0, wins: 0, score: 0 })),
  }]));
  const actions = {};
  const lengths = [];
  let wins = 0, draws = 0, errors = 0;
  for (const row of rows) {
    if (row.status !== 'win' && row.status !== 'draw') { errors++; continue; }
    if (row.status === 'win') wins++; else draws++;
    lengths.push(row.steps);
    for (const [type, value] of Object.entries(row.actions)) actions[type] = (actions[type] ?? 0) + value;
    for (const mode of new Set(row.strategies)) {
      by[mode].games++;
      by[mode].wonGames += Number(row.winners.some(seat => row.strategies[seat] === mode));
    }
    row.strategies.forEach((mode, seat) => {
      const result = by[mode];
      const won = Number(row.winners.includes(seat));
      result.players++; result.wins += won; result.score += row.scores[seat];
      result.times.push(...row.decisions[seat]);
      result.seats[seat].n++; result.seats[seat].wins += won; result.seats[seat].score += row.scores[seat];
    });
    Object.values(by).forEach(result => result.cumulative.push(result.players ? result.score : null));
  }
  const strategies = Object.fromEntries(Object.entries(by).map(([key, { times, ...row }]) => [key, {
    ...row, timing: timing(times), winRate: row.players ? row.wins / row.players : null,
    gameRate: row.games ? row.wonGames / row.games : null, meanScore: row.players ? row.score / row.players : null,
  }]));
  return { wins, draws, errors, natural: wins + draws, lengths, actions, strategies,
    meanLength: lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : null };
}
