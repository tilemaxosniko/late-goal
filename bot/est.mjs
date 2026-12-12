// v181 📐 estimated Over odds (user, 2026-12-12): used by robots only when API-Football has no Over line for the match.
// est = {lam (expected goals for the rest of the match), src 'mk' (from the last real Over line of this match) | 'md' (model)}.
// Returned odd is "API-like" (5% bookmaker margin); robots apply their usual Sporttip factor (×0.93) on top.
export function estOdd(est,line,goals){if(!est||!(est.lam>0))return null;const n=Math.round(line-goals+0.5);if(n<1)return null;
  let p=Math.exp(-est.lam),c=p;for(let k=1;k<n;k++){p*=est.lam/k;c+=p}const P=1-c;if(!(P>0.02&&P<0.98))return null;return+(1/(P*1.05)).toFixed(3)}
