// v560 (user 2026-12-27): marks before kick-off the matches that suit Over 2.5: clear favourite (average win price up to 1.40) AND average Over 2.5 price 1.40-1.49.
// Archive test (football-data.co.uk, 40,222 matches 2021-26): 71% of 819 such matches ended Over 2.5; it pays only from 1.50 at the bookmaker (Bet365 at 1.50+: 74% of 173).
// Writes bot-data/o25m.json for the app and keeps a silent log of every marked match (judged at 50). Information only: no robot, percentage or base probability reads it.
import fs from 'node:fs';import path from 'node:path';
export const R25={fav:1.40,lo:1.40,hi:1.50,min:1.50,nb:3};
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
export function read25(R){const H=[],A=[],O=[],T=[];
  for(const bm of (R&&R[0]&&R[0].bookmakers)||[])for(const b of bm.bets||[]){const g=n=>{const v=(b.values||[]).find(v=>String(v.value).trim().toLowerCase()===n),o=v?parseFloat(v.odd):0;return o>1?o:0};
    if(/^match winner$/i.test(b.name)){const h=g('home'),a=g('away');if(h&&a){H.push(h);A.push(a)}}
    else if(/^goals over\/under$/i.test(b.name)){const o=g('over 2.5'),t=g('over 3.5');if(o)O.push(o);if(t)T.push(t)}}
  if(!H.length||!O.length)return null;const r3=x=>+x.toFixed(3),h=avg(H),a=avg(A);
  return{f:r3(Math.min(h,a)),s:h<=a?'h':'a',o:r3(avg(O)),mx:Math.max(...O),n:Math.min(O.length,H.length),t:T.length?r3(avg(T)):null}}
export const ok25=q=>!!q&&q.n>=R25.nb&&q.f<=R25.fav&&q.o>=R25.lo&&q.o<R25.hi;
const every=ms=>ms>12*36e5?6*36e5:ms>3*36e5?2*36e5:30*6e4;
export async function mark25({PM,DATA,KEY,now=Date.now(),get=null}){
  const api=get||(async p=>{const r=await fetch('https://v3.football.api-sports.io'+p,{headers:{'x-apisports-key':KEY},signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('HTTP '+r.status);return (await r.json()).response||[]});
  const F=path.join(DATA,'o25m.json');let J={};try{J=JSON.parse(fs.readFileSync(F,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  const M=J.M||{},LOG=J.LOG||[],before=JSON.stringify([M,LOG]);
  for(const q of PM||[]){if(q.length<8||q[1]<=now)continue;const c=M[q[0]]||(M[q[0]]={c:0});c.ko=q[1];c.h=q[5];c.a=q[6];c.lg=q[7]}
  const due=Object.entries(M).filter(([,c])=>c.ko>now&&now-c.c>=every(c.ko-now)).sort((x,y)=>x[1].ko-y[1].ko).slice(0,20);
  for(let i=0;i<due.length;i+=5)await Promise.all(due.slice(i,i+5).map(async([id,c])=>{try{const q=read25(await api('/odds?fixture='+id));c.c=now;if(q)c.q=q}catch(e){console.log('o25m odds',e.message)}}));
  // kick-off: a match that was still marked at its last price check goes to the log
  for(const [id,c] of Object.entries(M)){if(c.ko>now)continue;if(ok25(c.q)&&!LOG.some(x=>x.id===+id))LOG.push({id:+id,ko:c.ko,h:c.h,a:c.a,lg:c.lg,...c.q,g:null});delete M[id]}
  const pend=LOG.filter(x=>x.g==null&&!x.v&&now>x.ko+110*6e4&&now-(x.c||0)>10*6e4).slice(0,20);
  if(pend.length)try{const R=await api('/fixtures?ids='+pend.map(x=>x.id).join('-'));for(const x of pend){x.c=now;const f=R.find(r=>r.fixture.id===x.id),s=f&&f.fixture.status.short,ft=f&&f.score&&f.score.fulltime;
    if(['FT','AET','PEN'].includes(s)&&ft&&ft.home!=null){x.g=ft.home+ft.away;x.ft=[ft.home,ft.away];delete x.c}else if(['CANC','ABD','AWD','WO'].includes(s)||now>x.ko+3*864e5){x.v=1;delete x.c}}}catch(e){console.log('o25m results',e.message)}
  const D=LOG.filter(x=>x.g!=null),L=Object.entries(M).filter(([,c])=>ok25(c.q)).map(([id,c])=>[+id,c.ko,c.q.f,c.q.o,c.q.mx,c.q.s]).sort((a,b)=>a[1]-b[1]);
  if(JSON.stringify([M,LOG])===before&&J.t&&now-J.t<30*6e4)return J;/* rewritten at least every 30' so the app can tell a stopped robot (it hides marks older than 3 hours) */
  const out={t:now,n:D.length,w:D.filter(x=>x.g>2).length,seen:Object.values(M).filter(c=>c.q).length,all:Object.keys(M).length,L,M,LOG};
  const tmp=F+'.tmp';fs.writeFileSync(tmp,JSON.stringify(out));fs.renameSync(tmp,F);return out}
