export const echoes = [
  { place:'waterfront', title:'Mooring post', gaps:[400,800,400], pitch:220 },
  { place:'bazaar', title:'Shutter latch', gaps:[600,300,600], pitch:390 },
  { place:'carpenter', title:'Five-foot-way footsteps', gaps:[320,320,720], pitch:290 },
];

/** Free first beat. Score the three intervals, allowing the player to choose when to answer. */
export function echoScore(gaps:number[], taps:number[]):number {
  if (taps.length!==gaps.length+1 || taps.some((t,i) => !Number.isFinite(t) || (i>0 && t<=taps[i-1]))) return 0;
  const errors = gaps.map((gap,i) => Math.min(1,Math.abs(taps[i+1]-taps[i]-gap)/(gap*.65)));
  return Math.round(100*(1-errors.reduce((a,b) => a+b,0)/gaps.length));
}
