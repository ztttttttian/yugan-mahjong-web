import { publicCard } from './public-events.js';

export const advicePolicy = 'legacy-visible-rank-v1';

export function adviceInput(visible) {
  const { roundId, revision, seat, baoType, indicator, wallRemaining, hand, legal, players, discards,rules } = visible;
  return {
    roundId, revision, seat, baoType, indicator, wallRemaining,rules,
    hand: hand.map(({ id, type }) => ({ id, type })),
    legal: legal.filter(action => action.type === 'DISCARD').map(({ type, tileId }) => ({ type, tileId })),
    discards: discards.filter(discard => discard.active).map(({ id }) => ({ id, active: true })),
    players: players.map(({ seat: playerSeat, flyCount, melds }) => ({
      seat: playerSeat, flyCount: playerSeat === seat ? flyCount : 0,
      melds: melds.map(({ kind, tiles }) => ({
        kind, tiles: playerSeat !== seat && kind === 'CONCEALED_KONG' ? [] : [...tiles],
      })),
    })),
  };
}

export function analyzeDiscards(input, rank) {
  const started = performance.now();
  const rankings = rank(input);
  const algorithmMs = performance.now() - started;
  const legal = new Set(input.legal.map(action => action.tileId));
  let position = 0;
  const candidates = rankings.map(({ type, tileId, shanten, effective, routes, value }, index) => {
    if (!legal.has(tileId)) throw new Error('Discard ranking returned an illegal tile');
    if (value !== rankings[index - 1]?.value) position = index + 1;
    return {
      type, ...publicCard({ type, id: tileId }), rank: position, shanten, estimatedCopies: effective,
      value, routes: Object.fromEntries(['normal', 'triplets', 'scattered', ...(input.rules?.sevenPairs?['sevenPairs']:[])].map(route =>
        [route, Number.isFinite(routes[route]) ? routes[route] : null])),
      isBao: type === input.baoType,
    };
  });
  return { roundId: input.roundId, revision: input.revision, policy: advicePolicy, algorithmMs, candidates };
}
