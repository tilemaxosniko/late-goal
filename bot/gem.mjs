// ♊ Gemini Over 1.5 2nd half (user's own rules, 2026-12-12). Virtual €100. Check from half-time to 50' (user changed 48' → 45'-50') while the score is still the half-time score.
// Tier 1 only (user removed Tier 2): score 0-0/1-0/0-1/1-1, match xG ≥1.25, shots inside box ≥7, shots on target ≥4, corners ≥5 (both teams, up to now),
// ≥1 shot or corner between 45' and now (not required at half-time itself), 0 red cards for the attacking team (higher xG), Sporttip odd (API × 0.93) ≥1.60 (user changed 1.85 → 1.60) → stake 2% of bank.
// Near misses are kept as candidates (record only) to check later whether the thresholds are too strict.
import {lineOdd} from './pg2h.mjs';
const API='https://v3.football.api-sports.io';
const SPT_F=0.93,MIN_ODD=1.6,MAX_ODD=5,PCT=0.02,DAYS=14,TH={xg:1.25,box:7,sot:4,cor:5};
export function gemEval(x){// x = half-time list item from run.mjs (2H 46'-50', score = HT score)
  const g=x.g,sc=g.join('-'),okS=['0-0','1-0','0-1','1-1'].includes(sc),s=x.st,s1=x.s1;
  if(!s||!s.h||!s.a)return{nost:1};const v=k=>(s.h[k]==null&&s.a[k]==null)?null:(s.h[k]||0)+(s.a[k]||0);
  const m={xg:v('xg'),box:v('box'),sot:v('sot'),cor:v('cor')};if(m.sot==null&&m.cor==null)return{nost:1};
  const act=x.m>45&&s1&&s1.h&&s1.a?((s.h.sh||0)+(s.a.sh||0)+(s.h.cor||0)+(s.a.cor||0))-((s1.h.sh||0)+(s1.a.sh||0)+(s1.h.cor||0)+(s1.a.cor||0)):null;
  const red=sd=>(x.ev||[]).filter(e=>e[3]==='Card'&&/red|second/i.test(e[4]||'')&&e[2]===sd).length;
  const att=(s.h.xg||0)!==(s.a.xg||0)?((s.h.xg||0)>(s.a.xg||0)?0:1):((s.h.box||0)>=(s.a.box||0)?0:1);
  const pass={sc:okS,xg:m.xg!=null&&m.xg>=TH.xg,box:m.box!=null&&m.box>=TH.box,sot:m.sot!=null&&m.sot>=TH.sot,cor:m.cor!=null&&m.cor>=TH.cor,act:act==null?true:act>=1,red:red(att)===0};
  const nStat=['xg','box','sot','cor'].filter(k=>pass[k]).length;
  return{m,act,att,red:[red(0),red(1)],pass,nStat,t1:pass.sc&&nStat===4&&pass.act&&pass.red}}
export async function zone7({KEY,store,meta,ht}){const now=Date.now(),get=k=>{try{return JSON.parse(store[k]||'null')}catch(_){return null}};let calls=0;
  const api=async p=>{calls++;const r=await fetch(API+p,{headers:{'x-apisports-key':KEY}});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();return j.response||[]};
  if(!meta.start7)meta.start7=now;const end7=meta.start7+DAYS*864e5,open7=now<end7;
  const B=get('bets7')||[],C=get('cand7')||{},placed=[];
  const bankOf=()=>{let s=100;for(const b of B){if(b.res==='W')s+=b.stake*(b.odd-1);else if(b.res==='L'||!b.res)s-=b.stake}return s};
  for(const x of ht||[]){if(!x.m||x.m<45||x.m>50)continue;const c=C[x.id]||(C[x.id]={ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,n:0});if(c.done||c.n>=24)continue;c.n++;
    const e=gemEval(x);c.sc=x.g.join('-');c.min=x.m;if(e.nost){c.nost=1;c.done=1;continue}Object.assign(c,{st:e.m,act:e.act,pass:e.pass,nStat:e.nStat,t1:e.t1});
    const line=x.g[0]+x.g[1]+1.5,lo=lineOdd(x.ov,line);if(!lo||!x.ok)continue;c.done=1;c.line=line;c.api=lo.odd;c.der=lo.der;const so=+(lo.odd*SPT_F).toFixed(2);c.odd=so;
    if(e.t1&&open7&&so>=MIN_ODD&&so<=MAX_ODD&&!B.some(b=>b.fid===x.id)){const bank=bankOf();if(bank>0){let st=Math.max(0.5,Math.round(bank*PCT*2)/2);st=Math.min(st,bank);
      const b={id:now+placed.length+1800,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,sc:c.sc,line,odd:so,api:lo.odd,der:lo.der||0,stake:st,min:x.m,st:e.m,act:e.act,tier:1,res:null};B.push(b);placed.push(b)}}}
  // settle: early win as soon as goals pass the line, else after full time (regular time)
  const early=B.filter(b=>!b.res&&now>b.ko+60*6e4&&now<=b.ko+115*6e4&&now-(b.chk||0)>2*6e4);for(const b of early)b.chk=now;
  const need=[...new Set(B.filter(b=>!b.res&&now>b.ko+115*6e4).map(b=>b.fid).concat(early.map(b=>b.fid)).concat(Object.entries(C).filter(([k,c])=>c.odd&&c.res==null&&now>c.ko+115*6e4&&now-(c.chk||0)>20*6e4).map(([k])=>+k)))].slice(0,20);
  if(need.length)try{for(const f of await api('/fixtures?ids='+need.join('-'))){const st=f.fixture.status.short,h=f.score&&f.score.halftime,ft=f.score&&f.score.fulltime;let r=null,g2=null;
      if(['FT','AET','PEN'].includes(st)&&h&&ft&&h.home!=null&&ft.home!=null){g2=(ft.home+ft.away)-(h.home+h.away);r=g2>=2?'W':'L'}else if(['PST','CANC','ABD','AWD','WO'].includes(st))r='V';
      const c=C[f.fixture.id];if(c&&r){c.chk=now;c.res=r;c.g2=g2}else if(c)c.chk=now;
      for(const b of B)if(b.fid===f.fixture.id&&!b.res&&r){b.res=r;b.g2=g2;b.fs=ft&&ft.home!=null?`${h.home}-${h.away} / ${ft.home}-${ft.away}`:null}
      const gl=f.goals;if(!r&&gl&&gl.home!=null)for(const b of B)if(b.fid===f.fixture.id&&!b.res&&gl.home+gl.away>b.line){const h0=b.sc.split('-').map(Number);b.res='W';b.early=1;b.g2=gl.home+gl.away-h0[0]-h0[1];b.fs=`${b.sc} / ${gl.home}-${gl.away} (${f.fixture.status.elapsed||''}')`}}}catch(e){console.log('z7 settle',e.message)}
  for(const k in C)if(C[k].ko&&now-C[k].ko>30*864e5)delete C[k];
  store.bets7=JSON.stringify(B);store.cand7=JSON.stringify(C);
  console.log(`z7 calls=${calls} placed=${placed.length} bank=${bankOf().toFixed(2)} cand=${Object.keys(C).length}`);
  return{bets:B,cand:C,placed,bank:bankOf(),open:open7,end:end7}}
export function summary7(z,meta){const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0);
  const C=Object.values(z.cand).filter(c=>c.odd&&(c.res==='W'||c.res==='L'));
  const fl=A=>{const w=A.filter(c=>c.res==='W').length,p=A.reduce((s,c)=>s+(c.res==='W'?c.odd-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),bank:+(100+p).toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  const okO=c=>c.odd>=MIN_ODD&&c.odd<=MAX_ODD,base=c=>c.pass&&c.pass.sc&&c.pass.act&&c.pass.red;
  const strats=[Object.assign({name:'Κύρια',desc:'Tier 1 · 2% του ταμείου · απόδοση Sporttip ≥1.60'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),bank:+z.bank.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Tier 1 €1',desc:'ίδια κριτήρια, σταθερό €1'},fl(C.filter(c=>c.t1&&okO(c)))),
    Object.assign({name:'Tier 1 χωρίς όριο απόδοσης €1',desc:'ίδια κριτήρια, κάθε απόδοση'},fl(C.filter(c=>c.t1))),
    Object.assign({name:'Σχεδόν: 3 από 4 €1',desc:'σκορ, δράση και κόκκινες εντάξει, 3 από τα 4 (xG, σουτ στην περιοχή, στην εστία, κόρνερ), απόδοση ≥1.60'},fl(C.filter(c=>base(c)&&c.nStat===3&&okO(c)))),
    Object.assign({name:'Όλα με σωστό σκορ €1',desc:'κάθε 0-0/1-0/0-1/1-1 στο 45′-50′ με απόδοση ≥1.60, τυφλά'},fl(C.filter(c=>c.pass&&c.pass.sc&&okO(c))))];
  const all=Object.values(z.cand),nst=all.filter(c=>c.nost).length,ev=all.filter(c=>c.pass);
  const pr=k=>ev.length?+(ev.filter(c=>c.pass[k]).length/ev.length).toFixed(2):null;
  return{start:meta.start7,end:z.end,open:z.open,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,staked:+st.toFixed(2),bets:B.slice(-200),strats,
    gem:{seen:all.length,nostats:nst,checked:ev.length,t1:ev.filter(c=>c.t1).length,passRate:{sc:pr('sc'),xg:pr('xg'),box:pr('box'),sot:pr('sot'),cor:pr('cor'),act:pr('act'),red:pr('red')}}}}
