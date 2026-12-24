// v507 (user 2026-12-24 «έλεγχος του κυνηγού»): every settled bet is read once more from the official final score, five hours or more after it was placed.
// Until v506 a bet was written as won the moment a goal passed its line and stayed won when that goal was cancelled afterwards (78 bets in 23 matches until 23/12).
// The first run corrects the whole history, later runs catch a final score that the API changed after full time. A bet gets ok:1 once checked (ok:2 = the API no longer has the match).
// v508: a win called two minutes after the goal (ev:1) is compared with the final score as soon as the match can be over, and again tried until it is.
// Stakes stay as they were placed; only the result changes, so banks and hit rates are recomputed from it.
const DEAD=['PST','CANC','ABD','AWD','WO'],DONE=['FT','AET','PEN'];
export const HALF=new Set(['bets1','bets19','tip15']);// first-half lists whose bets carry no h1 flag
export const FIRST=new Set(['bets28','bets28x']);// first team to score
const goals=x=>x&&x.home!=null&&x.away!=null?x:null;
export function firstSide(f){const t=goals(f.score&&f.score.fulltime)||goals(f.goals);if(!t||t.home+t.away===0)return null;if(t.away===0)return'h';if(t.home===0)return'a';
  const at=e=>((e.time&&e.time.elapsed)||0)+((e.time&&e.time.extra)||0)/100,e=(f.events||[]).filter(x=>x.type==='Goal'&&!/missed/i.test(x.detail||'')).sort((x,y)=>at(x)-at(y))[0];
  return!e||!e.team?'x':e.team.id===f.teams.home.id?'h':'a'}// v509: an own goal already carries the team that got it
/* the result the official data give: [res, text], or null while the match is not over or the data are missing */
export function verdict(key,b,f){const sh=f.fixture.status.short;if(DEAD.includes(sh)){/* a first-half bet stands when the half was played before the match was abandoned */const ht=goals(f.score&&f.score.halftime);if(sh==='ABD'&&(b.h1||HALF.has(key))&&ht&&ht.home+ht.away>=String(b.sc||'0-0').split('-').reduce((x,y)=>x+(+y||0),0)&&ht.home+ht.away>0)return null;return['V',b.fs]}
  const half=b.line!=null&&(b.h1||HALF.has(key));if(!DONE.includes(sh)&&!(half&&['HT','2H','ET','BT','P'].includes(sh)))return null;const ft=goals(f.score&&f.score.fulltime)||goals(f.goals);
  if(FIRST.has(key)){const s=firstSide(f);return s==='x'?null:s?[s===b.sd?'W':'L','πρώτο γκολ '+(s==='h'?f.teams.home.name:f.teams.away.name)]:ft?['L','τελικό 0-0']:null}
  if(b.line==null)return null;const h=half,q=h?goals(f.score&&f.score.halftime):ft;return q?[q.home+q.away>b.line?'W':'L',q.home+'-'+q.away+(h?' ημίχρονο':'')]:null}
const due=(b,now,k)=>now-b.t>5*36e5||(b.ev&&!b.ok&&now-b.t>Math.max(5,(b.h1||HALF.has(k)?50:107)-(+b.min||0))*6e4);
const mine=k=>k==='tip15'||k==='tip63'||(/^bets\d*x?$/.test(k)&&k!=='bets3');
export async function recheck(store,get,now=Date.now(),max=60){const L={},ids=new Set();
  if(!store.ogFix){for(const k of FIRST){try{const A=JSON.parse(store[k]);for(const b of A)delete b.ok;store[k]=JSON.stringify(A)}catch(_){}}store.ogFix='1'}// v509: the first-goal bets are read once more after the own-goal fix
  for(const k of Object.keys(store)){if(!mine(k))continue;let A;try{A=JSON.parse(store[k])}catch(_){continue}if(!Array.isArray(A))continue;
    for(const b of A)if(b&&b.fid&&!b.ok&&(b.res==='W'||b.res==='L')&&due(b,now,k)){(L[k]=L[k]||A);ids.add(b.fid)}}
  const all=[...ids],F=new Map(),asked=new Set();
  for(let i=0;i<all.length&&i<max*20;i+=20){const c=all.slice(i,i+20);let R;try{R=await get(c)}catch(_){continue}if(!Array.isArray(R)||!R.length)continue;for(const f of R)F.set(f.fixture.id,f);c.forEach(x=>asked.add(x))}
  const log=[];let n=0;
  for(const k in L){let ch=false;for(const b of L[k]){if(!asked.has(b.fid)||b.ok||(b.res!=='W'&&b.res!=='L')||!due(b,now,k))continue;const f=F.get(b.fid),v=f?verdict(k,b,f):null;if(!v&&b.ev&&now-b.t<5*36e5)continue;ch=true;n++;b.ok=v?1:2;
      if(v&&v[0]!==b.res){log.push({k,t:b.t,h:b.h,a:b.a,was:b.res,fsw:b.fs||null,now:v[0],fs:v[1]||null,wk:b.wk||undefined,ev:b.ev});b.res=v[0];if(v[1])b.fs=v[1]}}
    if(ch)store[k]=JSON.stringify(L[k])}
  if(log.length){let o=[];try{o=JSON.parse(store.fixLog||'[]')}catch(_){}store.fixLog=JSON.stringify(o.concat(log.map(x=>Object.assign({at:now},x))).slice(-300))}
  return{n,asked:asked.size,left:all.length-asked.size,log}}
