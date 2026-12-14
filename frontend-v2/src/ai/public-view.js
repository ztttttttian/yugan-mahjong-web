// Other players' concealed kongs reveal a group count, not the tile identities.
// Keep the original API read-only and redact before crossing the worker boundary.
export function publicInput(view) {
  return {...view,players:view.players.map(player=>player.seat===view.seat?player:
    {...player,melds:player.melds.map(meld=>meld.kind==='CONCEALED_KONG'?
      {...meld,tiles:[],claimedId:null}:meld)})};
}
