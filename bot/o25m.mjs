// v560 (user 2026-12-27): marks before kick-off the matches that suit Over 2.5: clear favourite (average win price up to 1.40) AND average Over 2.5 price 1.40-1.49.
// Archive test (football-data.co.uk, 40,222 matches 2021-26): 71% of 819 such matches ended Over 2.5; it pays only from 1.50 at the bookmaker (Bet365 at 1.50+: 74% of 173).
// Writes bot-data/o25m.json for the app and keeps a silent log of every marked match (judged at 50). Information only: no robot, percentage or base probability reads it.
import fs from 'node:fs';import path from 'node:path';
export const R25={fav:1.40,lo:1.40,hi:1.50,min:1.50,nb:3};
// v562 (user 2026-12-27: the same for Over 1.5): favourite up to 1.40 and average Over 2.5 price 1.30-1.49. Archive: 88% of 1,441 ended Over 1.5; it pays from 1.15 at the bookmaker (usual price only 1.09-1.12)
export const R15={fav:1.40,lo:1.30,hi:1.50,min:1.15,nb:3};
// v563 (user 2026-12-27): the underdog scores at least once: favourite up to 2.00 and goal expectation 2.9+ (sched.json). Archive: 63% of 6,767; the app shows a price limit by the favourite's strength
// v564 (user 2026-12-27: either the expectation or the Over 2.5 price): the Over 2.5 way in (average up to 1.70) counts only with a favourite from 1.60, where it holds 70% of 872; with stronger favourites it falls to 49-59%
export const RU={fav:2.00,e:2.9,nb:3,o:1.70,of:1.60};
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
export function read25(R){const H=[],A=[],O=[],T=[],F=[],GH=[],GA=[];
  for(const bm of (R&&R[0]&&R[0].bookmakers)||[]){let gh=0,ga=0;for(const b of bm.bets||[]){const g=n=>{const v=(b.values||[]).find(v=>String(v.value).trim().toLowerCase()===n),o=v?parseFloat(v.odd):0;return o>1?o:0};
    if(/^match winner$/i.test(b.name)){const h=g('home'),a=g('away');if(h&&a){H.push(h);A.push(a)}}
    else if(/^goals over\/under$/i.test(b.name)){const o=g('over 2.5'),t=g('over 3.5'),f=g('over 1.5');if(f)F.push(f);if(o)O.push(o);if(t)T.push(t)}
    else if(/^total - home$/i.test(b.name))gh=g('over 0.5')||gh;else if(/^total - away$/i.test(b.name))ga=g('over 0.5')||ga;else if(/^home team score a goal$/i.test(b.name))gh=gh||g('yes');else if(/^away team score a goal$/i.test(b.name))ga=ga||g('yes')}
    if(gh)GH.push(gh);if(ga)GA.push(ga)}
  if(!H.length||!O.length)return null;const r3=x=>+x.toFixed(3),h=avg(H),a=avg(A),U=h<=a?GA:GH;
  return{f:r3(Math.min(h,a)),s:h<=a?'h':'a',o:r3(avg(O)),mx:Math.max(...O),n:Math.min(O.length,H.length),t:T.length?r3(avg(T)):null,f1:F.length?r3(avg(F)):null,x1:F.length?Math.max(...F):null,u1:U.length?r3(avg(U)):null,ux:U.length?Math.max(...U):null}}
const fits=(q,r)=>!!q&&q.n>=r.nb&&q.f<=r.fav&&q.o>=r.lo&&q.o<r.hi;
export const ok25=q=>fits(q,R25),ok15=q=>fits(q,R15),okU=(q,e)=>!!q&&q.n>=RU.nb&&q.f<=RU.fav&&(e>=RU.e||(q.f>=RU.of&&q.o<=RU.o));
const every=ms=>ms>12*36e5?6*36e5:ms>3*36e5?2*36e5:30*6e4;
export async function mark25({PM,DATA,KEY,now=Date.now(),get=null}){
  const api=get||(async p=>{const r=await fetch('https://v3.football.api-sports.io'+p,{headers:{'x-apisports-key':KEY},signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('HTTP '+r.status);return (await r.json()).response||[]});
  const F=path.join(DATA,'o25m.json');let J={};try{J=JSON.parse(fs.readFileSync(F,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  const M=J.M||{},LOG=J.LOG||[],LOG15=J.LOG15||[],LOGU=J.LOGU||[],U0=J.U0||[0,0],before=JSON.stringify([M,LOG,LOG15,LOGU]);let E={};try{for(const x of JSON.parse(fs.readFileSync(path.join(DATA,'sched.json'),'utf8')).L||[])E[x[6]]=x[4]}catch(e){if(e.code!=='ENOENT')console.log('o25m sched',e.message)}
  for(const q of PM||[]){if(q.length<8||q[1]<=now)continue;const c=M[q[0]]||(M[q[0]]={c:0});c.ko=q[1];c.h=q[5];c.a=q[6];c.lg=q[7];if(E[q[0]]>0)c.e=E[q[0]]}
  const due=Object.entries(M).filter(([,c])=>c.ko>now&&now-c.c>=every(c.ko-now)).sort((x,y)=>x[1].ko-y[1].ko).slice(0,20);
  for(let i=0;i<due.length;i+=5)await Promise.all(due.slice(i,i+5).map(async([id,c])=>{try{const q=read25(await api('/odds?fixture='+id));c.c=now;if(q)c.q=q}catch(e){console.log('o25m odds',e.message)}}));
  // kick-off: a match that was still marked at its last price check goes to the log
  for(const [id,c] of Object.entries(M)){if(c.ko>now)continue;for(const [G,ok] of [[LOG,ok25],[LOG15,ok15]])if(ok(c.q)&&!G.some(x=>x.id===+id))G.push({id:+id,ko:c.ko,h:c.h,a:c.a,lg:c.lg,...c.q,g:null});
    if(okU(c.q,c.e)&&!LOGU.some(x=>x.id===+id))LOGU.push({id:+id,ko:c.ko,h:c.h,a:c.a,f:c.q.f,s:c.q.s,o:c.q.o,u1:c.q.u1??null,ux:c.q.ux??null,e:c.e,g:null});delete M[id]}
  const pend=LOG.concat(LOG15,LOGU).filter(x=>x.g==null&&!x.v&&now>x.ko+110*6e4&&now-(x.c||0)>10*6e4).slice(0,20);
  if(pend.length)try{const R=await api('/fixtures?ids='+[...new Set(pend.map(x=>x.id))].join('-'));for(const x of pend){x.c=now;const f=R.find(r=>r.fixture.id===x.id),s=f&&f.fixture.status.short,ft=f&&f.score&&f.score.fulltime;
    if(['FT','AET','PEN'].includes(s)&&ft&&ft.home!=null){x.g=ft.home+ft.away;x.ft=[ft.home,ft.away];delete x.c}else if(['CANC','ABD','AWD','WO'].includes(s)||now>x.ko+3*864e5){x.v=1;delete x.c}}}catch(e){console.log('o25m results',e.message)}
  const uw=x=>x.ft[x.s==='h'?1:0]>0;while(LOGU.length>200&&(LOGU[0].v||LOGU[0].g!=null)){const x=LOGU.shift();if(!x.v){U0[0]++;if(uw(x))U0[1]++;if(x.u1){U0[2]=+((U0[2]||0)+(uw(x)?x.u1-1:-1)).toFixed(3);U0[3]=(U0[3]||0)+1}}}/* the file stays small; older results live on in the tally U0 = [matches, wins, profit with 1 each, matches with a price] */
  const DU=LOGU.filter(x=>x.g!=null),D=LOG.filter(x=>x.g!=null),D15=LOG15.filter(x=>x.g!=null),list=(ok,o,m)=>Object.entries(M).filter(([,c])=>ok(c.q,c.e)).map(([id,c])=>[+id,c.ko,c.q.f,c.q[o]??null,c.q[m]??null,c.q.s,c.e??null,c.q.o]).sort((a,b)=>a[1]-b[1]),L=list(ok25,'o','mx'),L15=list(ok15,'f1','x1'),LU=list(okU,'u1','ux');
  if(JSON.stringify([M,LOG,LOG15,LOGU])===before&&J.LU&&J.t&&now-J.t<30*6e4)return J;/* rewritten at least every 30' so the app can tell a stopped robot (it hides marks older than 3 hours) */
  const out={t:now,n:D.length,w:D.filter(x=>x.g>2).length,seen:Object.values(M).filter(c=>c.q).length,all:Object.keys(M).length,n15:D15.length,w15:D15.filter(x=>x.g>1).length,nU:U0[0]+DU.length,wU:U0[1]+DU.filter(uw).length,U0,L,L15,LU,M,LOG,LOG15,LOGU};
  const tmp=F+'.tmp';fs.writeFileSync(tmp,JSON.stringify(out));fs.renameSync(tmp,F);return out}
