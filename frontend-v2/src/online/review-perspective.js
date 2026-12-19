export function reviewForSeat(review,viewer=0){
 if(!viewer||!review)return review;
 const relative=seat=>seat==null?seat:(seat-viewer+4)%4;
 return {...review,nextDealer:relative(review.nextDealer),discarder:relative(review.discarder),winners:review.winners.map(relative),
  players:Array.from({length:4},(_,i)=>({...review.players[(viewer+i)%4],seat:i})),
  groups:review.groups.map(proof=>({...proof,seat:relative(proof.seat)})),entries:review.entries.map(entry=>({...entry,from:relative(entry.from),to:relative(entry.to)}))};
}
