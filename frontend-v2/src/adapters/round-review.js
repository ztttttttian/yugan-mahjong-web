import { faceOfType, publicCard } from './public-events.js';

export function roundReview(state, view) {
  if (!state.settlement || !view.review) return null;
  const { title, subtitle, kind, winners, selfDraw, discarder, winningCard } = view.review;
  return {
    roundId: state.roundId, round: state.round, title, subtitle, kind, winners: [...winners], selfDraw, discarder,
    nextDealer: state.settlement.nextDealer,
    winningCard: winningCard ? publicCard(winningCard) : null,
    players: view.review.players.map(({ seat, nickname, score, delta }) => ({ seat, nickname, score, delta })),
    groups: state.settlement.details.map(({ seat, candidate, flyCount, special }) => ({
      seat, label: candidate.label, base: candidate.base, flyCount, special,
      groups: candidate.groups.map(({ kind, cards }) => ({
        kind, cards: cards.map(card => ({ ...publicCard(card), asFace: faceOfType(card.asType), wild: card.wild })),
      })),
      open: view.review.details.find(detail => detail.seat === seat)?.open.map(({ label, cards }) =>
        ({ label, cards: cards.map(publicCard) })) ?? [],
      substitutions: candidate.substitutions.map(({ tileId, fromType, toType, group }) =>
        ({ tileId, from: faceOfType(fromType), to: faceOfType(toType), group })),
    })),
    entries: state.ledger.filter(line => line.roundId === state.roundId).map(({ id, from, to, amount, reason, factors }) => ({
      id, from, to, amount, reason, factors: factors && { base: factors.base, win: factors.win,
        dealer: factors.dealer, kong: factors.kong, single: factors.single },
    })),
  };
}
