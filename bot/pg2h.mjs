// 🌗 Pre-game robot: Over 1.5 goals in the 2nd half (user, 2026-12-11). Virtual €100, decides ~10'-65' before kick-off.
// Model: logistic on league 2H rate + teams' 2H goals for/against (home/away, shrunk) + 2H O1.5 rate + total goals + form,
// trained on the 70k archive (bot/pg2h-model.json, analysis/o15-2h-pregame-test.py). Team table rebuilt weekly from bot-data/hist.
import {estOdd} from './est.mjs';import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {retrain,learn,learnP} from './pg2h-train.mjs';import {retrain15,learn15,learnP15} from './o15f-train.mjs';import {summary11,summary12} from './o25f.mjs';export {summary11,summary12};
const API='https://v3.football.api-sports.io';
const PRE_BET=false,HT_ALL=true,HT_MIN=1.01,HT_PCT=0.02,SPT_F=1/* v291 (user): no Sporttip −7% any more, bets are recorded at the API odd; older bets keep their −7% odd */,EDGE=0.05,KF=0.25,CAP=0.05,MINO=1.01,MAXO=4,DAYS6=14,F15={EDGE:0.05,MIN:1.2,MAX:2.5,KF:0.25,CAP:0.05,PMIN:0.80,ALL:true,PCT:0.02},F25={PMIN:0.62,PCT:0.02},F35={PMIN:0.42,PCT:0.02};
const sh=(s,n,p,k)=>(s+p*k)/(n+k);
export function build(DATA){const HD=path.join(DATA,'hist');if(!fs.existsSync(HD))return null;const rows=[];
  for(const f of fs.readdirSync(HD))if(f.endsWith('.jsonl.gz')){let txt;try{txt=zlib.gunzipSync(fs.readFileSync(path.join(HD,f))).toString()}catch(_){continue}
    for(const l of txt.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l)}catch(_){continue}
      if(m.st!=='FT'||!m.ht||!m.ft||[...m.ht,...m.ft].some(x=>x==null))continue;rows.push([m.t,m.lg,m.h,m.a,m.ht,m.ft])}}
  rows.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);const T={},L={},G={n:0,g2:0,o2:0,g:0,o15:0,o25:0,o35:0};
  const tm=id=>T[id]||(T[id]={n:0,f2:0,a2:0,o2:0,f:0,a:0,hn:0,hf2:0,ha2:0,an:0,af2:0,aa2:0,last:[],hF:0,hA:0,aF:0,aA:0,o15:0,o25:0,o35:0,lf:[]});
  for(const [t,lg,h,a,ht,ft] of rows){const gh2=ft[0]-ht[0],ga2=ft[1]-ht[1],g=gh2+ga2,o=g>=2?1:0;
    for(const [id,fo,ag,home,tf,ta] of [[h,gh2,ga2,1,ft[0],ft[1]],[a,ga2,gh2,0,ft[1],ft[0]]]){const d=tm(id);d.n++;d.f2+=fo;d.a2+=ag;d.o2+=o;d.f+=tf;d.a+=ta;d.last.push(g);if(d.last.length>6)d.last.shift();const gf=ft[0]+ft[1];d.o15+=gf>=2?1:0;d.o25+=gf>=3?1:0;d.o35+=gf>=4?1:0;d.lf.push(gf);if(d.lf.length>6)d.lf.shift();
      if(home){d.hn++;d.hf2+=fo;d.ha2+=ag;d.hF+=tf;d.hA+=ta}else{d.an++;d.af2+=fo;d.aa2+=ag;d.aF+=tf;d.aA+=ta}}
    const l=L[lg]||(L[lg]={n:0,g2:0,o2:0,g:0,o15:0,o25:0,o35:0});l.n++;l.g2+=g;l.o2+=o;l.g+=ft[0]+ft[1];const o15=ft[0]+ft[1]>=2?1:0;l.o15+=o15;const o25=ft[0]+ft[1]>=3?1:0;l.o25+=o25;const o35=ft[0]+ft[1]>=4?1:0;l.o35+=o35;G.o35+=o35;G.n++;G.g2+=g;G.o2+=o;G.g+=ft[0]+ft[1];G.o15+=o15;G.o25+=o25}
  // 🌗 top-300 list (v170): teams with most 2H Over 1.5, last 2 years, n>=20, seen in last 200 days, shrunk (k=15) to their current league's rate
  const nowS=Date.now()/1000,cut=nowS-2*365*864e2,rec=nowS-200*864e2,R={};
  for(const [t,lg,h,a,ht,ft] of rows){if(t<cut)continue;const o=(ft[0]+ft[1]-ht[0]-ht[1])>=2?1:0;for(const id of [h,a]){const d=R[id]||(R[id]={n:0,o:0,last:0,lg:0});d.n++;d.o+=o;if(t>=d.last){d.last=t;d.lg=lg}}}
  const top=Object.entries(R).filter(([k,d])=>d.n>=20&&d.last>=rec&&L[d.lg]).map(([k,d])=>{const lr=L[d.lg].o2/L[d.lg].n;return{id:+k,sh:(d.o+lr*15)/(d.n+15),n:d.n,o:+(d.o/d.n).toFixed(3)}}).sort((x,y)=>y.sh-x.sh).slice(0,300).map((x,i)=>({id:x.id,r:i+1,sh:+x.sh.toFixed(3),n:x.n,o:x.o}));
  // ⚽ top-300 list (v184): teams with most full-match Over 1.5, same rules (last 2 years, n>=20, seen in last 200 days, shrink k=15 to their league's rate)
  const R2={},L2={};for(const [t,lg,h,a,ht,ft] of rows){if(t<cut)continue;const o=(ft[0]+ft[1])>=2?1:0;const l=L2[lg]||(L2[lg]={n:0,o:0});l.n++;l.o+=o;for(const id of [h,a]){const d=R2[id]||(R2[id]={n:0,o:0,last:0,lg:0});d.n++;d.o+=o;if(t>=d.last){d.last=t;d.lg=lg}}}
  const top15=Object.entries(R2).filter(([k,d])=>d.n>=20&&d.last>=rec&&L2[d.lg]).map(([k,d])=>{const lr=L2[d.lg].o/L2[d.lg].n;return{id:+k,sh:(d.o+lr*15)/(d.n+15),n:d.n,o:+(d.o/d.n).toFixed(3)}}).sort((x,y)=>y.sh-x.sh).slice(0,300).map((x,i)=>({id:x.id,r:i+1,sh:+x.sh.toFixed(3),n:x.n,o:x.o}));
  // ⚽ top-300 list Over 2.5 (v186), same rules
  const R3={},L3={};for(const [t,lg,h,a,ht,ft] of rows){if(t<cut)continue;const o=(ft[0]+ft[1])>=3?1:0;const l=L3[lg]||(L3[lg]={n:0,o:0});l.n++;l.o+=o;for(const id of [h,a]){const d=R3[id]||(R3[id]={n:0,o:0,last:0,lg:0});d.n++;d.o+=o;if(t>=d.last){d.last=t;d.lg=lg}}}
  const top25=Object.entries(R3).filter(([k,d])=>d.n>=20&&d.last>=rec&&L3[d.lg]).map(([k,d])=>{const lr=L3[d.lg].o/L3[d.lg].n;return{id:+k,sh:(d.o+lr*15)/(d.n+15),n:d.n,o:+(d.o/d.n).toFixed(3)}}).sort((x,y)=>y.sh-x.sh).slice(0,300).map((x,i)=>({id:x.id,r:i+1,sh:+x.sh.toFixed(3),n:x.n,o:x.o}));
  const R4={},L4={};for(const [t,lg,h,a,ht,ft] of rows){if(t<cut)continue;const o=(ft[0]+ft[1])>=4?1:0;const l=L4[lg]||(L4[lg]={n:0,o:0});l.n++;l.o+=o;for(const id of [h,a]){const d=R4[id]||(R4[id]={n:0,o:0,last:0,lg:0});d.n++;d.o+=o;if(t>=d.last){d.last=t;d.lg=lg}}}
  const top35=Object.entries(R4).filter(([k,d])=>d.n>=20&&d.last>=rec&&L4[d.lg]).map(([k,d])=>{const lr=L4[d.lg].o/L4[d.lg].n;return{id:+k,sh:(d.o+lr*15)/(d.n+15),n:d.n,o:+(d.o/d.n).toFixed(3)}}).sort((x,y)=>y.sh-x.sh).slice(0,300).map((x,i)=>({id:x.id,r:i+1,sh:+x.sh.toFixed(3),n:x.n,o:x.o}));
  return{v:5,made:Date.now(),n:rows.length,G,L,T,top2h:top,top15,top25,top35}}
export function prob(M,tab,lg,h,a){const l=tab.L[lg],G=tab.G,H=tab.T[h],A=tab.T[a];if(!l||l.n<30||!H||!A||H.n<5||A.n<5)return null;
  const base2=sh(l.g2,l.n,G.g2/G.n,50),baseo=sh(l.o2,l.n,G.o2/G.n,50),hb=base2/2,lgg=l.g/l.n,avg=x=>x.reduce((s,v)=>s+v,0)/x.length;
  const f=[base2,baseo,sh(H.f2,H.n,hb,8),sh(H.a2,H.n,hb,8),sh(A.f2,A.n,hb,8),sh(A.a2,A.n,hb,8),sh(H.hf2,H.hn,hb,6),sh(H.ha2,H.hn,hb,6),sh(A.af2,A.an,hb,6),sh(A.aa2,A.an,hb,6),
    sh(H.o2,H.n,baseo,8),sh(A.o2,A.n,baseo,8),sh(H.f+H.a,H.n,lgg,8),sh(A.f+A.a,A.n,lgg,8),avg(H.last),avg(A.last)];
  const lam=(f[6]+f[9])+(f[8]+f[7]);f.push(Math.log(lam));if(M===null)return{f,lam};let z=M.b+(M.off||0);f.forEach((x,i)=>z+=M.coef[i]*x);return{p:1/(1+Math.exp(-z)),lam}}
// v182 ⚽ Over 1.5 πριν τη σέντρα: full-match Over 1.5 pre-game model (logit on 70k archive, bot/o15f-model.json)
export function lr15(tab,lg){const l=tab.L[lg],G=tab.G;return l&&G.o15?+sh(l.o15,l.n,G.o15/G.n,50).toFixed(4):null}
export function prob15(M,tab,lg,h,a){const l=tab.L[lg],G=tab.G,H=tab.T[h],A=tab.T[a];if(!M||!G.o15||!l||l.n<30||l.o15==null||!H||!A||H.n<5||A.n<5||!H.lf||!A.lf||!H.lf.length||!A.lf.length)return null;
  const bg=sh(l.g,l.n,G.g/G.n,50),bo=sh(l.o15,l.n,G.o15/G.n,50),hb=bg/2,avg=x=>x.reduce((s,v)=>s+v,0)/x.length;
  const f=[bg,bo,sh(H.f,H.n,hb,8),sh(H.a,H.n,hb,8),sh(A.f,A.n,hb,8),sh(A.a,A.n,hb,8),sh(H.hF,H.hn,hb,6),sh(H.hA,H.hn,hb,6),sh(A.aF,A.an,hb,6),sh(A.aA,A.an,hb,6),sh(H.o15,H.n,bo,8),sh(A.o15,A.n,bo,8),avg(H.lf),avg(A.lf)];
  const lam=f[6]+f[9]+f[8]+f[7];f.push(Math.log(lam));f.push(1-Math.exp(-lam)*(1+lam));let z=M.b+(M.off||0);f.forEach((x,i)=>z+=M.coef[i]*x);return{p:1/(1+Math.exp(-z)),lam}}
// v186 ⚽ Over 2.5 πριν τη σέντρα: same 16 features with Over 2.5 rates, last = Poisson P(≥3) (bot/o25f-model.json)
export function lr25(tab,lg){const l=tab.L[lg],G=tab.G;return l&&G.o25&&l.o25!=null?+sh(l.o25,l.n,G.o25/G.n,50).toFixed(4):null}
export function prob25(M,tab,lg,h,a){const l=tab.L[lg],G=tab.G,H=tab.T[h],A=tab.T[a];if(!M||!G.o25||!l||l.n<30||l.o25==null||!H||!A||H.n<5||A.n<5||H.o25==null||A.o25==null||!H.lf||!A.lf||!H.lf.length||!A.lf.length)return null;
  const bg=sh(l.g,l.n,G.g/G.n,50),bo=sh(l.o25,l.n,G.o25/G.n,50),hb=bg/2,avg=x=>x.reduce((s,v)=>s+v,0)/x.length;
  const f=[bg,bo,sh(H.f,H.n,hb,8),sh(H.a,H.n,hb,8),sh(A.f,A.n,hb,8),sh(A.a,A.n,hb,8),sh(H.hF,H.hn,hb,6),sh(H.hA,H.hn,hb,6),sh(A.aF,A.an,hb,6),sh(A.aA,A.an,hb,6),sh(H.o25,H.n,bo,8),sh(A.o25,A.n,bo,8),avg(H.lf),avg(A.lf)];
  const lam=f[6]+f[9]+f[8]+f[7];f.push(Math.log(lam));f.push(1-Math.exp(-lam)*(1+lam+lam*lam/2));let z=M.b+(M.off||0);f.forEach((x,i)=>z+=M.coef[i]*x);return{p:1/(1+Math.exp(-z)),lam}}
// v187 ⚽ Over 3.5: same features with Over 3.5 rates, last = Poisson P(≥4) (bot/o35f-model.json)
export function lr35(tab,lg){const l=tab.L[lg],G=tab.G;return l&&G.o35&&l.o35!=null?+sh(l.o35,l.n,G.o35/G.n,50).toFixed(4):null}
export function prob35(M,tab,lg,h,a){const l=tab.L[lg],G=tab.G,H=tab.T[h],A=tab.T[a];if(!M||!G.o35||!l||l.n<30||l.o35==null||!H||!A||H.n<5||A.n<5||H.o35==null||A.o35==null||!H.lf||!A.lf||!H.lf.length||!A.lf.length)return null;
  const bg=sh(l.g,l.n,G.g/G.n,50),bo=sh(l.o35,l.n,G.o35/G.n,50),hb=bg/2,avg=x=>x.reduce((s,v)=>s+v,0)/x.length;
  const f=[bg,bo,sh(H.f,H.n,hb,8),sh(H.a,H.n,hb,8),sh(A.f,A.n,hb,8),sh(A.a,A.n,hb,8),sh(H.hF,H.hn,hb,6),sh(H.hA,H.hn,hb,6),sh(A.aF,A.an,hb,6),sh(A.aA,A.an,hb,6),sh(H.o35,H.n,bo,8),sh(A.o35,A.n,bo,8),avg(H.lf),avg(A.lf)];
  const lam=f[6]+f[9]+f[8]+f[7];f.push(Math.log(lam));f.push(1-Math.exp(-lam)*(1+lam+lam*lam/2+lam**3/6));let z=M.b+(M.off||0);f.forEach((x,i)=>z+=M.coef[i]*x);return{p:1/(1+Math.exp(-z)),lam}}
function o15full(R,L='1.5'){const odds=[];for(const bm of (R&&R[0]&&R[0].bookmakers)||[])for(const bt of bm.bets||[]){const nm=String(bt.name||'').trim();if(!/^goals over\/under$/i.test(nm))continue;for(const v of bt.values||[])if(String(v.value).trim().toLowerCase()==='over '+L){const o=parseFloat(v.odd);if(o>1)odds.push(o)}}
  return{odd:odds.length?odds.reduce((s,v)=>s+v,0)/odds.length:null,best:odds.length?Math.max(...odds):null,nb:odds.length}}
// derive Over L odd when the exact line is missing, from Asian neighbours (L+0.25 & L+0.5, or L-0.25 & L-0.5)
export function lineOdd(ov,L){const g=x=>{const v=(ov||[]).find(q=>Math.abs(q[0]-x)<0.01);return v?v[1]:null};const ex=g(L);if(ex)return{odd:ex,der:0};
  const a=g(L+0.25),b=g(L+0.5);if(a&&b&&b>a){const r=a/b,P3=(1-r)/((a+1)/2-r),P4=(1-P3)/b,P=P3+P4;if(P3>0&&P3<1&&P>0.2&&P<0.97)return{odd:+(1/P).toFixed(3),der:1}}
  const c=g(L-0.25),d=g(L-0.5);if(c&&d&&c>d){const P=0.5/(c-0.5*d);if(P>0.2&&P<0.97&&1-P*d>=0)return{odd:+(1/P).toFixed(3),der:2}}return null}
// half-time model (user, 2026-12-11): pre-game features + 1st-half state from events (bot/pg2h-ht.json)
export function htFeat(g,ev){const e1=(ev||[]).filter(e=>e[0]!=null&&e[0]<=45),tot=g[0]+g[1],red=sd=>e1.filter(e=>e[3]==='Card'&&/red|second/i.test(e[4]||'')&&e[2]===sd).length;
  return[tot,Math.abs(g[0]-g[1]),g[0]-g[1],Math.min(tot,4)**2,tot===0?1:0,red(0),red(1),e1.filter(e=>e[3]==='Card'&&/yellow/i.test(e[4]||'')).length,e1.filter(e=>e[3]==='subst').length,e1.filter(e=>e[3]==='Goal'&&!/missed/i.test(e[4]||'')&&e[0]>=40).length]}
// favourite by goal difference per game (archive table): ≥0.6 apart
export function favOf(tab,h,a){const H=tab.T[h],A=tab.T[a];if(!H||!A||H.n<8||A.n<8)return null;const d=(H.f-H.a)/H.n-(A.f-A.a)/A.n;return d>=0.6?'h':d<=-0.6?'a':null}
export function probHT(MH,tab,lg,h,a,g,ev){const q=prob(null,tab,lg,h,a);if(!q)return null;const x=[...q.f,...htFeat(g,ev)];let z=MH.b+(MH.off||0);x.forEach((v,i)=>z+=MH.coef[i]*v);return{p:1/(1+Math.exp(-z)),x}}
function o15(R){// average pre-match odd of Over 1.5 in a 2nd-half O/U market over all bookmakers
  const odds=[],names=new Set();for(const bm of (R&&R[0]&&R[0].bookmakers)||[])for(const bt of bm.bets||[]){const nm=String(bt.name||'');if(!/second half|2nd half/i.test(nm))continue;names.add(nm);
    if(!/over\s*\/\s*under/i.test(nm)||/asian|team|home|away|exact|odd|corner|card/i.test(nm))continue;for(const v of bt.values||[])if(/^over 1\.5$/i.test(String(v.value).trim())){const o=parseFloat(v.odd);if(o>1)odds.push(o)}}
  return{odd:odds.length?odds.reduce((s,v)=>s+v,0)/odds.length:null,best:odds.length?Math.max(...odds):null,nb:odds.length,names:[...names]}}
export async function zone6({DATA,ROOT,KEY,store,meta,push,eu,ht,e10}){const now=Date.now(),get=k=>{try{return JSON.parse(store[k]||'null')}catch(_){return null}};let calls=0;
  const api=async p=>{calls++;const r=await fetch(API+p,{headers:{'x-apisports-key':KEY}});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();return j.response||[]};
  if(!meta.start6)meta.start6=now;const end6=meta.start6+DAYS6*864e5,open6=false;/* v307 (user 2026-12-16): old Xiaomi rule archived, no new bets, history kept */
  // models: weekly self-trained copy in DATA (only written when it beat the one in use), else the repo file
  const ld=(f,live)=>{try{return JSON.parse(fs.readFileSync(path.join(DATA,live),'utf8'))}catch(_){return JSON.parse(fs.readFileSync(path.join(ROOT,'bot',f),'utf8'))}};
  let M=ld('pg2h-model.json','pg2h-model-live.json'),MH=ld('pg2h-ht.json','pg2h-ht-live.json');
  let TR=get('pg6tr'),LM=get('pg6lm');
  if(!TR||now-TR.t>7*864e5){try{TR=retrain(DATA,M,MH);console.log('z6 retrain',JSON.stringify(TR));M=ld('pg2h-model.json','pg2h-model-live.json');MH=ld('pg2h-ht.json','pg2h-ht-live.json')}catch(e){TR={t:now,err:String(e.message||e)}}store.pg6tr=JSON.stringify(TR)}
  TR.cur={pre:M.made||null,preSrc:M.src||'αρχικό',ht:MH.made||null,htSrc:MH.src||'αρχικό'};
  const TF=path.join(DATA,'pg2h.json');let tab=null;try{tab=JSON.parse(fs.readFileSync(TF,'utf8'))}catch(_){}
  if(!tab||!tab.top2h||tab.v!==5||now-tab.made>7*864e5){const t0=Date.now();const b=build(DATA);if(b){tab=b;fs.writeFileSync(TF,JSON.stringify(b));try{fs.writeFileSync(path.join(DATA,'o15h2.json'),JSON.stringify({made:new Date(b.made).toISOString().slice(0,10),teams:b.top2h}));fs.writeFileSync(path.join(DATA,'o15f.json'),JSON.stringify({made:new Date(b.made).toISOString().slice(0,10),teams:b.top15}));fs.writeFileSync(path.join(DATA,'o25f.json'),JSON.stringify({made:new Date(b.made).toISOString().slice(0,10),teams:b.top25}));fs.writeFileSync(path.join(DATA,'o35f.json'),JSON.stringify({made:new Date(b.made).toISOString().slice(0,10),teams:b.top35}))}catch(_){}console.log(`pg2h table built: ${b.n} matches in ${Date.now()-t0}ms, list ${b.top2h.length}`)}}
  const TOP2=new Map((tab&&tab.top2h||[]).map(x=>[x.id,x.r])),TOP15=new Map((tab&&tab.top15||[]).map(x=>[x.id,x.r])),TOP25=new Map((tab&&tab.top25||[]).map(x=>[x.id,x.r])),TOP35=new Map((tab&&tab.top35||[]).map(x=>[x.id,x.r]));
  const B9=get('bets9')||[],placed9=[];if(!meta.start9)meta.start9=now;const end9=meta.start9+DAYS6*864e5,open9=false/* v314 (user 2026-12-16): archived, Xiaomi and Audi cover its good matches; history kept */;
  // v191 🌗 Λίστα 300 · ήσυχο α′ (user, 2026-12-12): same as Λίστα 300 but only when the 1st half ended 0-0 or with one goal
  const B13=get('bets13')||[],placed13=[];if(!meta.start13)meta.start13=now;const end13=meta.start13+DAYS6*864e5,open13=false;/* v311 (user 2026-12-16): archived, Audi (z26) replaces it; history kept */
  let M15=null;try{M15=ld('o15f-model.json','o15f-model-live.json')}catch(_){}
  let TR10=get('pg10tr'),LM10=get('pg10lm');if(M15&&(!TR10||now-TR10.t>7*864e5)){try{TR10=retrain15(DATA,M15);console.log('z10 retrain',JSON.stringify(TR10));M15=ld('o15f-model.json','o15f-model-live.json')}catch(e){TR10={t:now,err:String(e.message||e)}}store.pg10tr=JSON.stringify(TR10)}
  if(TR10)TR10.cur={made:M15&&M15.made||null,src:M15&&M15.src||'αρχικό'};
  const B10=get('bets10')||[],placed10=[];if(!meta.start10)meta.start10=now;const end10=meta.start10+DAYS6*864e5,open10=false;/* v317 (user 2026-12-16): Over 1,5 πριν τη σέντρα archived (88% hit rate at average odd 1.09, no profitable filter in 280 matches) */
  // v186 ⚽ Over 2.5 πριν τη σέντρα (user, 2026-12-12: «στις ίδιες τροποποιήσεις με το Over 1,5»): model ≥62%, pre-match or live ≤10′, odd only recorded, 2%
  let M25=null;try{M25=ld('o25f-model.json','o25f-model-live.json')}catch(_){}
  let TR11=get('pg11tr'),LM11=get('pg11lm');if(M25&&(!TR11||now-TR11.t>7*864e5)){try{TR11=retrain15(DATA,M25,3,'o25f-model-live.json');console.log('z11 retrain',JSON.stringify(TR11));M25=ld('o25f-model.json','o25f-model-live.json')}catch(e){TR11={t:now,err:String(e.message||e)}}store.pg11tr=JSON.stringify(TR11)}
  if(TR11)TR11.cur={made:M25&&M25.made||null,src:M25&&M25.src||'αρχικό'};
  const B11=get('bets11')||[],placed11=[];if(!meta.start11)meta.start11=now;const end11=meta.start11+DAYS6*864e5,open11=false;/* v318 (user 2026-12-16): Over 2,5 πριν τη σέντρα archived, BYD (z29, run.mjs) replaces it */
  // v187 ⚽ Over 3.5 πριν τη σέντρα (user, 2026-12-12: «στις ίδιες τροποποιήσεις με το Over 1,5»): model ≥42%, pre-match or live ≤10′, odd only recorded, 2%
  let M35=null;try{M35=ld('o35f-model.json','o35f-model-live.json')}catch(_){}
  let TR12=get('pg12tr'),LM12=get('pg12lm');if(M35&&(!TR12||now-TR12.t>7*864e5)){try{TR12=retrain15(DATA,M35,4,'o35f-model-live.json');console.log('z12 retrain',JSON.stringify(TR12));M35=ld('o35f-model.json','o35f-model-live.json')}catch(e){TR12={t:now,err:String(e.message||e)}}store.pg12tr=JSON.stringify(TR12)}
  if(TR12)TR12.cur={made:M35&&M35.made||null,src:M35&&M35.src||'αρχικό'};
  const B12=get('bets12')||[],placed12=[];if(!meta.start12)meta.start12=now;const end12=meta.start12+DAYS6*864e5,open12=false;/* v307 (user 2026-12-16): Over 3.5 archived */
  const B6=get('bets6')||[],C6=get('cand6')||{},FX=get('pg6fx')||{t:0,L:[]},MK=get('pg6mk')||{},placed=[];
  const lg=get('leagues'),ids=new Set(((lg&&lg.list)||[]).filter(l=>!l.cup).map(l=>l.id));
  /* v328: all six robots of this file are archived, so no new candidates are collected (saves the /fixtures, /odds and /predictions calls and the growing candidate list); pending ones are still settled below */const ACT6=open6||open9||open10||open11||open12||open13;
  // fixtures of today + tomorrow (UTC), refreshed every 30'
  if(ACT6&&now-FX.t>30*6e4&&ids.size){const L=[];for(const off of [0,1]){const ds=new Date(now+off*864e5).toISOString().slice(0,10);try{for(const f of await api('/fixtures?date='+ds))if(ids.has(f.league.id)&&f.fixture.status.short==='NS')L.push({id:f.fixture.id,ko:new Date(f.fixture.date).getTime(),lg:f.league.id,lgn:f.league.country+' · '+f.league.name,h:f.teams.home.id,a:f.teams.away.id,hn:f.teams.home.name,an:f.teams.away.name})}catch(e){console.log('z6 fixtures',e.message)}}FX.t=now;FX.L=L}
  // evaluate matches 10'-65' before kick-off, every 10' until odds are found (max 6 tries)
  let ev=0;if(tab&&ACT6)for(const f of FX.L){const m=(f.ko-now)/6e4;if(m<10||m>65)continue;const c=C6[f.id]||{tries:0,last:0};if(c.done||c.tries>=6||now-c.last<9.5*6e4||ev>=15)continue;
    const q=prob(M,tab,f.lg,f.h,f.a);c.tries++;c.last=now;Object.assign(c,{ko:f.ko,lg:f.lgn,h:f.hn,a:f.an});if(!q){c.done=1;c.p=null;C6[f.id]=c;continue}
    ev++;let o={odd:null,nb:0,names:[]},of={odd:null,nb:0},of25={odd:null,nb:0},of35={odd:null,nb:0};try{const R=await api('/odds?fixture='+f.id);o=o15(R);of=o15full(R);of25=o15full(R,'2.5');of35=o15full(R,'3.5')}catch(e){console.log('z6 odds',e.message)}
    {const q15=prob15(M15,tab,f.lg,f.h,f.a),F=c.f15||(c.f15={});if(q15){F.p=+q15.p.toFixed(4);F.lr=lr15(tab,f.lg);F.l15=[TOP15.get(f.h)||0,TOP15.get(f.a)||0];if(of.odd&&!F.odd){F.odd=+of.odd.toFixed(3);F.nb=of.nb;F.t=now;const lp=learnP15(LM10,c);if(lp!=null)F.ps=+lp.toFixed(4)}}
      if(q15&&of.odd&&open10&&!B10.some(b=>b.fid===f.id)){const so=+(of.odd*SPT_F).toFixed(2),edge=q15.p*so-1;F.edge=+edge.toFixed(4);
        // v185 (user, 2026-12-12): ALL = bet every match with model ≥80% (odd only recorded, flat 2%); else value rule
        if(q15.p>=F15.PMIN&&(F15.ALL?so>1.01:(edge>=F15.EDGE&&edge<=0.4&&so>=F15.MIN&&so<=F15.MAX))){const bank=bankOf(B10);if(bank>0){const k=F15.ALL?F15.PCT:Math.min(F15.KF*(q15.p*so-1)/(so-1),F15.CAP);let s=Math.max(0.5,Math.round(bank*k*2)/2);s=Math.min(s,bank);
          const b={id:now+placed10.length+2600,t:now,fid:f.id,ko:f.ko,h:f.hn,a:f.an,lg:f.lgn,ph:'PRE15',sc:'0-0',line:1.5,odd:so,api:+of.odd.toFixed(3),nb:of.nb,stake:s,p:+q15.p.toFixed(4),ps:F.ps!=null?F.ps:null,l15:F.l15,edge:+edge.toFixed(4),min:-Math.round(m),res:null};B10.push(b);placed10.push(b)}}}}
    {const q25=prob25(M25,tab,f.lg,f.h,f.a),F=c.f25||(c.f25={});if(q25){F.p=+q25.p.toFixed(4);F.lr=lr25(tab,f.lg);F.l25=[TOP25.get(f.h)||0,TOP25.get(f.a)||0];if(of25.odd&&!F.odd){F.odd=+of25.odd.toFixed(3);F.nb=of25.nb;F.t=now;const lp=learnP15(LM11,c,'f25');if(lp!=null)F.ps=+lp.toFixed(4)}}
      if(q25&&of25.odd&&open11&&!B11.some(b=>b.fid===f.id)){const so=+(of25.odd*SPT_F).toFixed(2),edge=q25.p*so-1;F.edge=+edge.toFixed(4);
        if(q25.p>=F25.PMIN&&so>1.01){const bank=bankOf(B11);if(bank>0){let s=Math.max(0.5,Math.round(bank*F25.PCT*2)/2);s=Math.min(s,bank);
          const b={id:now+placed11.length+2800,t:now,fid:f.id,ko:f.ko,h:f.hn,a:f.an,lg:f.lgn,ph:'PRE25',sc:'0-0',line:2.5,odd:so,api:+of25.odd.toFixed(3),nb:of25.nb,stake:s,p:+q25.p.toFixed(4),ps:F.ps!=null?F.ps:null,l25:F.l25,edge:+edge.toFixed(4),min:-Math.round(m),res:null};B11.push(b);placed11.push(b)}}}}
    {const q35=prob35(M35,tab,f.lg,f.h,f.a),F=c.f35||(c.f35={});if(q35){F.p=+q35.p.toFixed(4);F.lr=lr35(tab,f.lg);F.l35=[TOP35.get(f.h)||0,TOP35.get(f.a)||0];if(of35.odd&&!F.odd){F.odd=+of35.odd.toFixed(3);F.nb=of35.nb;F.t=now;const lp=learnP15(LM12,c,'f35');if(lp!=null)F.ps=+lp.toFixed(4)}}
      if(q35&&of35.odd&&open12&&!B12.some(b=>b.fid===f.id)){const so=+(of35.odd*SPT_F).toFixed(2),edge=q35.p*so-1;F.edge=+edge.toFixed(4);
        if(q35.p>=F35.PMIN&&so>1.01){const bank=bankOf(B12);if(bank>0){let s=Math.max(0.5,Math.round(bank*F35.PCT*2)/2);s=Math.min(s,bank);
          const b={id:now+placed12.length+3000,t:now,fid:f.id,ko:f.ko,h:f.hn,a:f.an,lg:f.lgn,ph:'PRE35',sc:'0-0',line:3.5,odd:so,api:+of35.odd.toFixed(3),nb:of35.nb,stake:s,p:+q35.p.toFixed(4),ps:F.ps!=null?F.ps:null,l35:F.l35,edge:+edge.toFixed(4),min:-Math.round(m),res:null};B12.push(b);placed12.push(b)}}}}
    if(!c.ap)try{const P=(await api('/predictions?fixture='+f.id))[0];const pr=(P&&P.predictions)||{},q=pr.percent||{},n=x=>x==null?null:parseFloat(String(x));c.ap={ou:pr.under_over==null?null:String(pr.under_over),gh:pr.goals?pr.goals.home:null,ga:pr.goals?pr.goals.away:null,ph:n(q.home),pa:n(q.away)}}catch(e){c.ap={err:1}}
    for(const n of o.names)MK[n]=(MK[n]||0)+1;c.p=+q.p.toFixed(4);if(o.odd){c.odd=+o.odd.toFixed(3);c.best=o.best;c.nb=o.nb;c.done=1}
    else if(c.tries>=6)c.done=1;C6[f.id]=c;
    if(o.odd&&open6&&PRE_BET&&!B6.some(b=>b.fid===f.id)){const so=+(o.odd*SPT_F).toFixed(2),edge=q.p*so-1;
      if(edge>=EDGE&&so>=MINO&&so<=MAXO){const bank=bankOf(B6);if(bank>0){const k=Math.min(KF*(q.p*so-1)/(so-1),CAP);let s=Math.max(0.5,Math.round(bank*k*2)/2);s=Math.min(s,bank);
        const b={id:now+placed.length+1600,t:now,fid:f.id,ko:f.ko,h:f.hn,a:f.an,lg:f.lgn,line:1.5,odd:so,api:+o.odd.toFixed(3),nb:o.nb,stake:s,p:+q.p.toFixed(4),edge:+edge.toFixed(4),min:-Math.round(m),res:null};B6.push(b);placed.push(b)}}}}
  // ⚽ Over 1.5: live check 1'-10' (user, 2026-12-12: «μέχρι το 10′ να κρίνει»): if no bet before KO, use the live full-match Over 1.5 odd, model prob scaled for minutes gone + goals already in
  let ev10=0;if(tab&&M15&&open10&&Array.isArray(e10))for(const x of e10){if(!ids.has(x.lg)||B10.some(b=>b.fid===x.id))continue;const c=C6[x.id]||(C6[x.id]={tries:0,last:0,ko:x.ko,lg:x.lgn,h:x.hn,a:x.an});const F=c.f15||(c.f15={});
    if(F.d10||(F.n10||0)>=10)continue;F.n10=(F.n10||0)+1;if(F.p==null){const q=prob15(M15,tab,x.lg,x.h,x.a);if(!q){F.d10=1;continue}F.p=+q.p.toFixed(4);F.lr=lr15(tab,x.lg)}if(!F.l15)F.l15=[TOP15.get(x.h)||0,TOP15.get(x.a)||0];ev10++;
    const gs=x.g[0]+x.g[1];if(gs>=2){F.d10=1;continue}const P2=l=>1-Math.exp(-l)*(1+l);let lo=0.01,hi=10;for(let i=0;i<40;i++){const md=(lo+hi)/2;if(P2(md)<F.p)lo=md;else hi=md}
    const lr=lo*Math.max(0,93-x.m)/93,pl=gs===1?1-Math.exp(-lr):P2(lr);let ln=lineOdd(x.ov,1.5);F.lm=x.m;F.lp=+pl.toFixed(4);F.st=x.st||null;F.lg2=x.g.join('-');
    if(F15.ALL){if(F.p<F15.PMIN){F.d10=1;continue}if(!x.ok)continue;// odd missing: wait, and from 8′ (or the 8th try) bet on an estimated odd from the model
      if(!ln){if(x.m<8&&F.n10<8)continue;ln={odd:+(1/(pl*1.05)).toFixed(3),der:0,est:'md'}}}else if(!ln||!x.ok)continue;F.lodd=ln.odd;
    const so=+(ln.odd*SPT_F).toFixed(2),edge=pl*so-1;F.ledge=+edge.toFixed(4);if(F15.ALL?!(so>1.01):!(F.p>=F15.PMIN&&edge>=F15.EDGE&&edge<=0.4&&so>=F15.MIN&&so<=F15.MAX))continue;const bank=bankOf(B10);if(bank<=0)continue;
    const k=F15.ALL?F15.PCT:Math.min(F15.KF*edge/(so-1),F15.CAP);let s=Math.max(0.5,Math.round(bank*k*2)/2);s=Math.min(s,bank);F.d10=1;F.m=x.m;
    const b={id:now+placed10.length+2700,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,ph:'E10',sc:x.g.join('-'),line:1.5,odd:so,api:ln.odd,der:ln.der||0,stake:s,p:+pl.toFixed(4),pp:F.p,l15:F.l15,est:ln.est||null,edge:+edge.toFixed(4),min:x.m,res:null};B10.push(b);placed10.push(b)}
  // ⚽ Over 2.5: live 1'-10' (same as Over 1.5): model ≥62%, P(≥3 − goals in) for the time left; no live line → 📐 estimate from 8′
  if(tab&&M25&&open11&&Array.isArray(e10))for(const x of e10){if(!ids.has(x.lg)||B11.some(b=>b.fid===x.id))continue;const c=C6[x.id]||(C6[x.id]={tries:0,last:0,ko:x.ko,lg:x.lgn,h:x.hn,a:x.an});const F=c.f25||(c.f25={});
    if(F.d10||(F.n10||0)>=10)continue;F.n10=(F.n10||0)+1;if(F.p==null){const q=prob25(M25,tab,x.lg,x.h,x.a);if(!q){F.d10=1;continue}F.p=+q.p.toFixed(4);F.lr=lr25(tab,x.lg)}if(!F.l25)F.l25=[TOP25.get(x.h)||0,TOP25.get(x.a)||0];
    const gs=x.g[0]+x.g[1];if(gs>=3||F.p<F25.PMIN){F.d10=1;continue}const Pk=(l,k)=>{let t=Math.exp(-l),c2=t;for(let i=1;i<k;i++){t*=l/i;c2+=t}return 1-c2};let lo=0.01,hi=12;for(let i=0;i<40;i++){const md=(lo+hi)/2;if(Pk(md,3)<F.p)lo=md;else hi=md}
    const lr=lo*Math.max(0,93-x.m)/93,pl=Pk(lr,3-gs);let ln=lineOdd(x.ov,2.5);F.lm=x.m;F.lp=+pl.toFixed(4);F.st=x.st||null;F.lg2=x.g.join('-');
    if(!x.ok)continue;if(!ln){if(x.m<8&&F.n10<8)continue;ln={odd:+(1/(pl*1.05)).toFixed(3),der:0,est:'md'}}F.lodd=ln.odd;
    const so=+(ln.odd*SPT_F).toFixed(2),edge=pl*so-1;F.ledge=+edge.toFixed(4);if(!(so>1.01))continue;const bank=bankOf(B11);if(bank<=0)continue;
    let s=Math.max(0.5,Math.round(bank*F25.PCT*2)/2);s=Math.min(s,bank);F.d10=1;F.m=x.m;
    const b={id:now+placed11.length+2900,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,ph:'E10',sc:x.g.join('-'),line:2.5,odd:so,api:ln.odd,der:ln.der||0,stake:s,p:+pl.toFixed(4),pp:F.p,l25:F.l25,est:ln.est||null,edge:+edge.toFixed(4),min:x.m,res:null};B11.push(b);placed11.push(b)}
  // ⚽ Over 3.5: live 1'-10' (same as Over 1.5): model ≥42%, P(≥4 − goals in) for the time left; no live line → 📐 estimate from 8′
  if(tab&&M35&&open12&&Array.isArray(e10))for(const x of e10){if(!ids.has(x.lg)||B12.some(b=>b.fid===x.id))continue;const c=C6[x.id]||(C6[x.id]={tries:0,last:0,ko:x.ko,lg:x.lgn,h:x.hn,a:x.an});const F=c.f35||(c.f35={});
    if(F.d10||(F.n10||0)>=10)continue;F.n10=(F.n10||0)+1;if(F.p==null){const q=prob35(M35,tab,x.lg,x.h,x.a);if(!q){F.d10=1;continue}F.p=+q.p.toFixed(4);F.lr=lr35(tab,x.lg)}if(!F.l35)F.l35=[TOP35.get(x.h)||0,TOP35.get(x.a)||0];
    const gs=x.g[0]+x.g[1];if(gs>=4||F.p<F35.PMIN){F.d10=1;continue}const Pk=(l,k)=>{let t=Math.exp(-l),c2=t;for(let i=1;i<k;i++){t*=l/i;c2+=t}return 1-c2};let lo=0.01,hi=12;for(let i=0;i<40;i++){const md=(lo+hi)/2;if(Pk(md,4)<F.p)lo=md;else hi=md}
    const lr=lo*Math.max(0,93-x.m)/93,pl=Pk(lr,4-gs);let ln=lineOdd(x.ov,3.5);F.lm=x.m;F.lp=+pl.toFixed(4);F.st=x.st||null;F.lg2=x.g.join('-');
    if(!x.ok)continue;if(!ln){if(x.m<8&&F.n10<8)continue;ln={odd:+(1/(pl*1.05)).toFixed(3),der:0,est:'md'}}F.lodd=ln.odd;
    const so=+(ln.odd*SPT_F).toFixed(2),edge=pl*so-1;F.ledge=+edge.toFixed(4);if(!(so>1.01))continue;const bank=bankOf(B12);if(bank<=0)continue;
    let s=Math.max(0.5,Math.round(bank*F35.PCT*2)/2);s=Math.min(s,bank);F.d10=1;F.m=x.m;
    const b={id:now+placed12.length+3100,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,ph:'E10',sc:x.g.join('-'),line:3.5,odd:so,api:ln.odd,der:ln.der||0,stake:s,p:+pl.toFixed(4),pp:F.p,l35:F.l35,est:ln.est||null,edge:+edge.toFixed(4),min:x.m,res:null};B12.push(b);placed12.push(b)}
  // HALF-TIME decision (v164): at HT, model = pre-game + 1st-half state; bet live Over (goals+1.5) full match = 2H Over 1.5
  let evH=0;if(tab&&ACT6&&Array.isArray(ht))for(const x of ht){if(!ids.has(x.lg))continue;const c=C6[x.id]||(C6[x.id]={tries:0,last:0,ko:x.ko,lg:x.lgn,h:x.hn,a:x.an});const H2=c.h2||(c.h2={n:0});
    const m2=x.m||45;if(H2.done)continue;if(m2>45){H2.n2=(H2.n2||0)+1;if(H2.n2>8)continue}else{if(H2.n>=12)continue;H2.n++}if(!c.ko)c.ko=x.ko;const q=probHT(MH,tab,x.lg,x.h,x.a,x.g,x.ev);if(!q){H2.done=1;H2.p=null;continue}evH++;
    // 46'-50' (user, 2026-12-11: markets are often locked at HT): same HT state, probability scaled for the minutes already gone (Poisson, 2H ≈ 48')
    if(m2>45){const P2=l=>1-Math.exp(-l)*(1+l);let lo=0.01,hi=8;for(let i=0;i<40;i++){const md=(lo+hi)/2;if(P2(md)<q.p)lo=md;else hi=md}q.p=P2(lo*Math.max(0.5,(48-(m2-45))/48))}
    const gs=x.g[0]+x.g[1],line=gs+1.5;let lo=lineOdd(x.ov,line),okx=x.ok;if(!lo&&m2>=48){const eo=estOdd(x.est,line,gs);if(eo){lo={odd:eo,der:0,est:x.est.src};okx=true}}const ln=lo?[line,lo.odd]:null,fv=favOf(tab,x.h,x.a),fd=fv?(fv==='h'?x.g[0]-x.g[1]:x.g[1]-x.g[0]):null;Object.assign(H2,{m:m2,p:+q.p.toFixed(4),g:x.g.join('-'),line,st:x.st||null,t:now,hf:q.x.slice(17),fav:fv?(fd<0?'trail':fd>0?'lead':'level'):null,l2:[TOP2.get(x.h)||0,TOP2.get(x.a)||0]});
    if(!ln||!okx)continue;H2.odd=ln[1];H2.der=lo.der;if(lo.est)H2.est=lo.est;H2.done=1;{const lp=learnP(LM,{h2:H2});if(lp!=null)H2.ps=+lp.toFixed(4)}
    // v177 🌗 Λίστα 300 (user, 2026-12-12): separate robot, same HT/46'-50' rules, only when at least one team is in the 2H Over 1.5 top-300 list
    if(open9&&(H2.l2[0]||H2.l2[1])&&!B9.some(b=>b.fid===x.id)){const so=+(ln[1]*SPT_F).toFixed(2);if(so>=HT_MIN&&so<=MAXO){const bank=bankOf(B9);if(bank>0){let s=Math.max(0.5,Math.round(bank*HT_PCT*2)/2);s=Math.min(s,bank);
      const b={id:now+placed9.length+2000,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,ph:'HT',sc:x.g.join('-'),line,odd:so,api:ln[1],stake:s,p:+q.p.toFixed(4),der:lo.der||0,est:lo.est||null,l2:H2.l2,min:m2,res:null};B9.push(b);placed9.push(b)}}}
    if(open13&&gs<=1&&(H2.l2[0]||H2.l2[1])&&!B13.some(b=>b.fid===x.id)){const so=+(ln[1]*SPT_F).toFixed(2);if(so>=HT_MIN&&so<=MAXO){const bank=bankOf(B13);if(bank>0){let s=Math.max(0.5,Math.round(bank*HT_PCT*2)/2);s=Math.min(s,bank);
      const b={id:now+placed13.length+3200,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,ph:'HT',sc:x.g.join('-'),line,odd:so,api:ln[1],stake:s,p:+q.p.toFixed(4),der:lo.der||0,est:lo.est||null,l2:H2.l2,min:m2,res:null};B13.push(b);placed13.push(b)}}}
    if(open6&&!B6.some(b=>b.fid===x.id)){const so=+(ln[1]*SPT_F).toFixed(2),edge=q.p*so-1;H2.edge=+edge.toFixed(4);
      if(so>=HT_MIN&&so<=MAXO&&(HT_ALL||(edge>=EDGE&&edge<=0.4))){const bank=bankOf(B6);if(bank>0){const k=HT_ALL?HT_PCT:Math.min(KF*(q.p*so-1)/(so-1),CAP);let s=Math.max(0.5,Math.round(bank*k*2)/2);s=Math.min(s,bank);
        const b={id:now+placed.length+1700,t:now,fid:x.id,ko:x.ko,h:x.hn,a:x.an,lg:x.lgn,ph:'HT',sc:x.g.join('-'),line,odd:so,api:ln[1],stake:s,p:+q.p.toFixed(4),pp:c.p!=null?c.p:null,der:lo.der||0,est:lo.est||null,fav:H2.fav,l2:H2.l2,edge:+edge.toFixed(4),min:m2,res:null};B6.push(b);placed.push(b)}}}}
  // settle bets + candidates after full time (regular time: score.fulltime − score.halftime)
  const early=B6.concat(B9,B10,B11,B12,B13).filter(b=>!b.res&&(b.ph==='HT'||b.ph==='PRE15'||b.ph==='PRE25'||b.ph==='PRE35'||b.ph==='E10')&&now>b.ko+(b.ph==='HT'?60:20)*6e4&&now<=b.ko+115*6e4&&now-(b.chk||0)>2*6e4);for(const b of early)b.chk=now;
  const need=[...new Set(B6.concat(B9,B10,B11,B12,B13).filter(b=>!b.res&&now>b.ko+115*6e4).map(b=>b.fid).concat(early.map(b=>b.fid)).concat(Object.entries(C6).filter(([k,c])=>(c.p!=null||(c.h2&&c.h2.p!=null)||(c.f15&&c.f15.p!=null)||(c.f25&&c.f25.p!=null)||(c.f35&&c.f35.p!=null))&&c.res==null&&now>c.ko+115*6e4&&now-(c.chk||0)>20*6e4).map(([k])=>+k)))].slice(0,20);
  if(need.length)try{for(const f of await api('/fixtures?ids='+need.join('-'))){const st=f.fixture.status.short,ht=f.score&&f.score.halftime,ft=f.score&&f.score.fulltime;let r=null,g2=null;
      if(['FT','AET','PEN','ET','BT','P'].includes(st)&&ht&&ft&&ht.home!=null&&ft.home!=null){g2=(ft.home+ft.away)-(ht.home+ht.away);r=g2>=2?'W':'L'}else if(['PST','CANC','ABD','AWD','WO'].includes(st))r='V';
      const tg=ft&&ft.home!=null?ft.home+ft.away:null,r15=r==='V'?'V':tg!=null&&r?(tg>=2?'W':'L'):null,r25=r==='V'?'V':tg!=null&&r?(tg>=3?'W':'L'):null,r35=r==='V'?'V':tg!=null&&r?(tg>=4?'W':'L'):null;
      const c=C6[f.fixture.id];if(c){c.chk=now;if(c.f15&&r15)c.f15.res=r15;if(c.f25&&r25)c.f25.res=r25;if(c.f35&&r35)c.f35.res=r35;if(r){c.res=r;c.g2=g2;c.fs=ft&&ft.home!=null?`${ht.home}-${ht.away} / ${ft.home}-${ft.away}`:null}}
      for(const b of B10)if(b.fid===f.fixture.id&&!b.res&&r15){b.res=r15;b.tg=tg;b.fs=ft&&ft.home!=null?`${ft.home}-${ft.away}`:null}
      for(const b of B11)if(b.fid===f.fixture.id&&!b.res&&r25){b.res=r25;b.tg=tg;b.fs=ft&&ft.home!=null?`${ft.home}-${ft.away}`:null}
      for(const b of B12)if(b.fid===f.fixture.id&&!b.res&&r35){b.res=r35;b.tg=tg;b.fs=ft&&ft.home!=null?`${ft.home}-${ft.away}`:null}
      for(const b of B6.concat(B9,B13))if(b.fid===f.fixture.id&&!b.res&&r){b.res=r;b.g2=g2;b.fs=c&&c.fs||(ft&&ft.home!=null?`${ht.home}-${ht.away} / ${ft.home}-${ft.away}`:null)}
      // early win (user, 2026-12-11): HT bet on Over line is won as soon as live goals pass the line, no need to wait for full time
      const gl=f.goals;if(!r&&gl&&gl.home!=null&&gl.away!=null)for(const b of B6.concat(B9,B10,B11,B12,B13))if(b.fid===f.fixture.id&&!b.res&&(b.ph==='HT'||b.ph==='PRE15'||b.ph==='PRE25'||b.ph==='PRE35'||b.ph==='E10')&&gl.home+gl.away>b.line){const h0=(b.sc||'0-0').split('-').map(Number);b.res='W';b.early=1;b.g2=gl.home+gl.away-h0[0]-h0[1];b.fs=`${b.sc} / ${gl.home}-${gl.away} (${f.fixture.status.elapsed||''}')`}}}catch(e){console.log('z6 settle',e.message)}
  // keep candidates 30 days
  for(const k in C6)if(C6[k].ko&&now-C6[k].ko>30*864e5)delete C6[k];
  store.bets9=JSON.stringify(B9);store.bets13=JSON.stringify(B13);store.bets10=JSON.stringify(B10);store.bets11=JSON.stringify(B11);store.bets12=JSON.stringify(B12);if(M35&&(!LM12||now-LM12.t>864e5)){try{LM12=learn15(C6,200,'f35');LM12.t=now}catch(e){LM12={t:now,err:String(e.message||e)}}store.pg12lm=JSON.stringify(LM12)}if(M25&&(!LM11||now-LM11.t>864e5)){try{LM11=learn15(C6,200,'f25');LM11.t=now}catch(e){LM11={t:now,err:String(e.message||e)}}store.pg11lm=JSON.stringify(LM11)}if(M15&&(!LM10||now-LM10.t>864e5)){try{LM10=learn15(C6);LM10.t=now}catch(e){LM10={t:now,err:String(e.message||e)}}store.pg10lm=JSON.stringify(LM10)}store.bets6=JSON.stringify(B6);store.cand6=JSON.stringify(C6);store.pg6fx=JSON.stringify(FX);store.pg6mk=JSON.stringify(MK);
  console.log(`z6 calls=${calls} eval=${ev} ht=${evH} placed=${placed.length} bank=${bankOf(B6).toFixed(2)} fixtures=${FX.L.length}`);
  // live learner: refit daily once ≥300 settled half-time candidates exist
  if(!LM||now-LM.t>864e5){try{LM=learn(C6);LM.t=now}catch(e){LM={t:now,err:String(e.message||e)}}store.pg6lm=JSON.stringify(LM)}
  return{z13:{bets:B13,placed:placed13,bank:bankOf(B13),open:open13,end:end13},z12:{bets:B12,placed:placed12,bank:bankOf(B12),open:open12,end:end12,cand:C6,tr:TR12||null,lm:LM12?{n:LM12.n,need:LM12.need,ready:!!LM12.ready,check:LM12.check||null,wins:!!LM12.wins,err:LM12.err||null}:null},z11:{bets:B11,placed:placed11,bank:bankOf(B11),open:open11,end:end11,cand:C6,tr:TR11||null,lm:LM11?{n:LM11.n,need:LM11.need,ready:!!LM11.ready,check:LM11.check||null,wins:!!LM11.wins,err:LM11.err||null}:null},z10:{bets:B10,placed:placed10,bank:bankOf(B10),open:open10,end:end10,cand:C6,tr:TR10||null,lm:LM10?{n:LM10.n,need:LM10.need,ready:!!LM10.ready,check:LM10.check||null,wins:!!LM10.wins,err:LM10.err||null}:null},z9:{bets:B9,placed:placed9,bank:bankOf(B9),open:open9,end:end9},bets:B6,placed,bank:bankOf(B6),open6,end6,cand:C6,mk:MK,tr:TR,lm:{n:LM.n,need:LM.need,ready:!!LM.ready,check:LM.check||null,err:LM.err||null}}}
export function bankOf(B){let s=100;for(const b of B){if(b.res==='W')s+=b.stake*(b.odd-1);else if(b.res==='L'||!b.res)s-=b.stake}return s}
export function summary(z,meta){const C=Object.values(z.cand).filter(c=>c.p!=null&&(c.res==='W'||c.res==='L'));const wo=C.filter(c=>c.odd);
  const br=(A,f)=>A.length?+(A.reduce((s,c)=>s+(f(c)-(c.res==='W'?1:0))**2,0)/A.length).toFixed(4):null,mk=c=>Math.min(.99,1/(c.odd*1.05));
  const bins=[[0,.4],[.4,.45],[.45,.5],[.5,.55],[.55,.6],[.6,1]].map(([a,b])=>{const A=C.filter(c=>c.p>=a&&c.p<b);return{a,b,n:A.length,p:A.length?+(A.reduce((s,c)=>s+c.p,0)/A.length).toFixed(3):null,act:A.length?+(A.filter(c=>c.res==='W').length/A.length).toFixed(3):null}});
  const flat=(A)=>{let st=0,pl=0;for(const c of A){const so=c.odd*SPT_F;st++;pl+=c.res==='W'?so-1:-1}return{n:st,roi:st?+(pl/st*100).toFixed(1):null}};
  const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0);
  const HC=Object.values(z.cand).filter(c=>c.h2&&c.h2.p!=null&&(c.res==='W'||c.res==='L')),HW=HC.filter(c=>c.h2.odd);
  const flH=A=>{const w=A.filter(c=>c.res==='W').length,p=A.reduce((s,c)=>s+(c.res==='W'?c.h2.odd*SPT_F-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  const fl=A=>{const w=A.filter(c=>c.res==='W').length,l=A.length-w,p=A.reduce((s,c)=>s+(c.res==='W'?c.odd*SPT_F-1:-1),0);return{w,l,pl:+p.toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  const strats=[Object.assign({name:'Κύρια',desc:'από v165: στο ημίχρονο (ή 46′-50′ αν το σκορ δεν άλλαξε) κάθε ματς σε όποια απόδοση (από v232 χωρίς κατώτατο όριο), 2% του ταμείου'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Πριν τη σέντρα (καταγραφή)',desc:'€1 όταν το μοντέλο πριν τη σέντρα έβλεπε value ≥5%'},fl(wo.filter(c=>c.p*c.odd*SPT_F-1>=EDGE))),
    Object.assign({name:'Ημίχρονο €1 value ≥5%',desc:'€1 στο ημίχρονο όταν value ≥5%'},flH(HW.filter(c=>c.h2.edge!=null&&c.h2.edge>=EDGE&&c.h2.edge<=0.4))),
    Object.assign({name:'😱 Φαβορί χάνει €1',desc:'€1 στο ημίχρονο μόνο όταν το φαβορί χάνει'},flH(HW.filter(c=>c.h2.fav==='trail'))),
    Object.assign({name:'🧮 Υπολογισμένη γραμμή €1',desc:'€1 στα ματς όπου η απόδοση 2.5/3.5 βγήκε από τις διπλανές γραμμές'},flH(HW.filter(c=>c.h2.der))),
    Object.assign({name:'🧠 Μαθητής €1',desc:'€1 όταν το μοντέλο που μαθαίνει από τα live ημίχρονα βλέπει value ≥5% (από 300 ματς)'},flH(HW.filter(c=>c.h2.ps!=null&&c.h2.ps*c.h2.odd*SPT_F-1>=EDGE))),
    Object.assign({name:'🌗 Μόνο λίστα €1',desc:'€1 στο ημίχρονο μόνο όταν μία ή και οι δύο ομάδες είναι στη λίστα των 300 (Over 1,5 β′ ημιχρόνου)'},flH(HW.filter(c=>c.h2.l2&&(c.h2.l2[0]||c.h2.l2[1])))),
    Object.assign({name:'📐 Ημίχρονο με εκτίμηση €1',desc:'€1 στα ματς όπου το API δεν έδινε απόδοση και την εκτίμησε το ρομπότ'},flH(HW.filter(c=>c.h2.est))),
    Object.assign({name:'Ημίχρονο €1 σε όλα',desc:'κάθε ματς στο ημίχρονο με απόδοση, τυφλά'},flH(HW)),
    Object.assign({name:'€1 σε όλα ≥55%',desc:'κάθε ματς με μοντέλο ≥55% πριν τη σέντρα, απόδοση'},fl(wo.filter(c=>c.p>=.55))),Object.assign({name:'€1 σε όλα',desc:'κάθε ματς με απόδοση πριν τη σέντρα, τυφλά'},fl(wo)),
    Object.assign({name:'Με το παλιό όριο απόδοσης (≥1.50) €1',desc:'από τα στοιχήματα, μόνο όσα είχαν απόδοση 1.50 και πάνω (ο κανόνας πριν τη v232)'},fl(dn.filter(b=>b.odd>=1.5).map(b=>({res:b.res,odd:b.odd/SPT_F}))))];
  const htG={};for(const c of HW){const t=c.h2.g.split('-').map(Number),k=t[0]+t[1]>=3?'3+ γκολ':t[0]===t[1]?(t[0]?'ισοπαλία με γκολ':'0-0'):Math.abs(t[0]-t[1])===1?'διαφορά 1':'διαφορά 2';const g=htG[k]||(htG[k]={k,n:0,w:0,p:0,m:0});g.n++;g.w+=c.res==='W'?1:0;g.p+=c.h2.p;g.m+=Math.min(.99,1/(c.h2.odd*1.05))}
  const htBy=Object.values(htG).map(g=>({k:g.k,n:g.n,act:+(g.w/g.n).toFixed(3),p:+(g.p/g.n).toFixed(3),mk:+(g.m/g.n).toFixed(3)}));
  const apG={};for(const c of C){const k=c.ap&&c.ap.ou?c.ap.ou:'καμία';const g=apG[k]||(apG[k]={k,n:0,w:0,p:0});g.n++;g.w+=c.res==='W'?1:0;g.p+=c.p}
  const api=Object.values(apG).map(g=>({k:g.k,n:g.n,act:+(g.w/g.n).toFixed(3),p:+(g.p/g.n).toFixed(3)})).sort((a,b)=>b.n-a.n);
  return{strats,start:meta.start6,end:z.end6,open:z.open6,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,
    staked:+B.filter(b=>b.res==='W'||b.res==='L').reduce((a,b)=>a+b.stake,0).toFixed(2),bets:B.slice(-300),
    cand:{n:Object.values(z.cand).filter(c=>c.p!=null).length,settled:C.length,withOdds:wo.length,hit:C.length?+(C.filter(c=>c.res==='W').length/C.length).toFixed(3):null,
      brierModel:br(wo,c=>c.p),brierMarket:br(wo,mk),bins,
      top:flat(wo.filter(c=>c.p*c.odd*SPT_F-1>=EDGE)),all:flat(wo),hi55:flat(wo.filter(c=>c.p>=.55)),api,ht:{n:Object.values(z.cand).filter(c=>c.h2&&c.h2.p!=null).length,settled:HC.length,withOdds:HW.length,hit:HC.length?+(HC.filter(c=>c.res==='W').length/HC.length).toFixed(3):null,brierModel:br(HW,c=>c.h2.p),brierMarket:br(HW,c=>Math.min(.99,1/(c.h2.odd*1.05))),by:htBy,fav:['trail','lead','level'].map(k=>{const A=HW.filter(c=>c.h2.fav===k),w=A.filter(c=>c.res==='W').length;return{k,n:A.length,act:A.length?+(w/A.length).toFixed(3):null,p:A.length?+(A.reduce((s,c)=>s+c.h2.p,0)/A.length).toFixed(3):null,mk:A.length?+(A.reduce((s,c)=>s+Math.min(.99,1/(c.h2.odd*1.05)),0)/A.length).toFixed(3):null}}),der:HW.filter(c=>c.h2.der).length}},markets:Object.keys(z.mk).slice(0,40),train:z.tr||null,learn:z.lm||null}}

// v177 🌗 Λίστα 300 summary
export function summary9(z,meta){const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0);
  const fl=A=>{const w=A.filter(b=>b.res==='W').length,p=A.reduce((s,b)=>s+(b.res==='W'?b.odd-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),bank:+(100+p).toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  const strats=[Object.assign({name:'Κύρια',desc:'ημίχρονο ή 46′-50′, μία ή και οι δύο ομάδες στη λίστα των 300, 2% του ταμείου, χωρίς κατώτατο όριο απόδοσης (από v232)'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),bank:+z.bank.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Λίστα €1',desc:'ίδια στοιχήματα, σταθερό €1'},fl(dn)),
    Object.assign({name:'Και οι δύο στη λίστα €1',desc:'μόνο όταν και οι δύο ομάδες είναι στη λίστα'},fl(dn.filter(b=>b.l2&&b.l2[0]&&b.l2[1]))),
    Object.assign({name:'Μόνο πραγματική απόδοση €1',desc:'απόδοση από το API-Football'},fl(dn.filter(b=>!b.est))),
    Object.assign({name:'📐 Μόνο με εκτίμηση €1',desc:'το API δεν έδινε απόδοση, το ρομπότ την εκτίμησε'},fl(dn.filter(b=>b.est))),
    Object.assign({name:'Top 100 €1',desc:'μία ομάδα στις 100 πρώτες της λίστας'},fl(dn.filter(b=>b.l2&&((b.l2[0]&&b.l2[0]<=100)||(b.l2[1]&&b.l2[1]<=100))))),
    Object.assign({name:'Με το παλιό όριο απόδοσης (≥1.50) €1',desc:'από τα στοιχήματα, μόνο όσα είχαν απόδοση 1.50 και πάνω (ο κανόνας πριν τη v232)'},fl(dn.filter(b=>b.odd>=1.50)))];
  return{start:meta.start9,end:z.end,open:z.open,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,staked:+st.toFixed(2),bets:B.slice(-200),strats}}
// v191 🌗 Λίστα 300 · ήσυχο α′ summary
export function summary13(z,meta){const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0),g=b=>(b.sc||'0-0').split('-').reduce((a,x)=>a+(+x),0);
  const fl=A=>{const w=A.filter(b=>b.res==='W').length,p=A.reduce((s,b)=>s+(b.res==='W'?b.odd-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),bank:+(100+p).toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  const strats=[Object.assign({name:'Κύρια',desc:'ημίχρονο ή 46′-50′, α′ ημίχρονο 0-0 ή 1 γκολ, μία ή και οι δύο ομάδες στη λίστα των 300, 2% του ταμείου, χωρίς κατώτατο όριο απόδοσης (από v232)'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),bank:+z.bank.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Όλα €1',desc:'ίδια στοιχήματα, σταθερό €1'},fl(dn)),
    Object.assign({name:'Μόνο 0-0 €1',desc:'ημίχρονο 0-0 (Over 1,5 όλου του ματς)'},fl(dn.filter(b=>g(b)===0))),
    Object.assign({name:'Μόνο 1 γκολ €1',desc:'ημίχρονο 1-0 ή 0-1 (Over 2,5 όλου του ματς)'},fl(dn.filter(b=>g(b)===1))),
    Object.assign({name:'Και οι δύο στη λίστα €1',desc:'μόνο όταν και οι δύο ομάδες είναι στη λίστα'},fl(dn.filter(b=>b.l2&&b.l2[0]&&b.l2[1]))),
    Object.assign({name:'Μόνο πραγματική απόδοση €1',desc:'απόδοση από το API-Football'},fl(dn.filter(b=>!b.est))),
    Object.assign({name:'📐 Μόνο με εκτίμηση €1',desc:'το API δεν έδινε απόδοση, το ρομπότ την εκτίμησε'},fl(dn.filter(b=>b.est))),
    Object.assign({name:'Με το παλιό όριο απόδοσης (≥1.50) €1',desc:'από τα στοιχήματα, μόνο όσα είχαν απόδοση 1.50 και πάνω (ο κανόνας πριν τη v232)'},fl(dn.filter(b=>b.odd>=1.50)))];
  return{start:meta.start13,end:z.end,open:z.open,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,staked:+st.toFixed(2),bets:B.slice(-200),strats}}
export function summary10(z,meta){const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0);
  const fl=A=>{const w=A.filter(b=>b.res==='W').length,p=A.reduce((s,b)=>s+(b.res==='W'?b.odd-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),bank:+(100+p).toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  // all candidates with a pre-match full-match Over 1.5 odd, settled (shadow strategies, Sporttip = API × 0.93)
  const C=Object.values(z.cand||{}).filter(c=>c.f15&&c.f15.odd&&c.f15.p!=null&&(c.f15.res==='W'||c.f15.res==='L')&&(!meta.start10||c.ko>=meta.start10)).map(c=>({res:c.f15.res,odd:+(c.f15.odd*1).toFixed(2),p:c.f15.p,ps:c.f15.ps!=null?c.f15.ps:null,l15:c.f15.l15||[0,0]}));
  const sorted=C.slice().sort((x,y)=>y.p-x.p),top=sorted.slice(0,Math.ceil(sorted.length*0.2));
  const br=(A,f)=>A.length?+(A.reduce((s,c)=>s+Math.pow(f(c)-(c.res==='W'?1:0),2),0)/A.length).toFixed(4):null;
  const strats=[Object.assign({name:'Κύρια',desc:'κάθε ματς με μοντέλο ≥80%, πριν τη σέντρα ή live έως το 10′, Over 1.5 όλου του ματς, 2% του ταμείου, απόδοση μόνο καταγράφεται (χωρίς απόδοση: εκτίμηση από το 8′)'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),bank:+z.bank.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Όλα €1',desc:'ίδια στοιχήματα, σταθερό €1'},fl(dn)),
    Object.assign({name:'Μόνο value ≥5% €1',desc:'από τα στοιχήματα, μόνο όσα είχαν value ≥5% και απόδοση 1.20-2.50 (ο παλιός κανόνας)'},fl(dn.filter(b=>b.edge>=0.05&&b.edge<=0.4&&b.odd>=1.2&&b.odd<=2.5))),
    Object.assign({name:'Μόνο πραγματική απόδοση €1',desc:'απόδοση από το API'},fl(dn.filter(b=>!b.est))),
    Object.assign({name:'📐 Μόνο με εκτίμηση €1',desc:'το API δεν έδινε απόδοση έως το 10′'},fl(dn.filter(b=>b.est))),
    Object.assign({name:'Όλα τα ματς €1',desc:'Over 1.5 σε κάθε ματς με απόδοση ≥1.20 (χωρίς φίλτρο)'},fl(C.filter(c=>c.odd>=1.2))),
    Object.assign({name:'Top 20% μοντέλου €1',desc:'το 20% των ματς με τη μεγαλύτερη πιθανότητα του μοντέλου'},fl(top.filter(c=>c.odd>=1.2))),
    Object.assign({name:'Απόδοση 1.35+ €1',desc:'κάθε ματς με απόδοση ≥1.35'},fl(C.filter(c=>c.odd>=1.35))),
    Object.assign({name:'Value χωρίς φίλτρο 80% €1',desc:'καταγραφή: value ≥5% πριν τη σέντρα σε κάθε ματς (χωρίς το κριτήριο μοντέλο ≥80%)'},fl(C.filter(c=>c.p*c.odd-1>=0.05&&c.p*c.odd-1<=0.4&&c.odd>=1.2&&c.odd<=2.5))),
    Object.assign({name:'⚽ Μόνο λίστα €1',desc:'στοιχήματα του ρομπότ όπου μία ή και οι δύο ομάδες είναι στη λίστα των 300 (Over 1,5)'},fl(dn.filter(b=>b.l15&&(b.l15[0]||b.l15[1])))),
    Object.assign({name:'⚽ Λίστα: και οι δύο €1',desc:'καταγραφή: κάθε ματς με απόδοση ≥1.20 όπου και οι δύο ομάδες είναι στη λίστα'},fl(C.filter(c=>c.odd>=1.2&&c.l15[0]&&c.l15[1]))),
    Object.assign({name:'⚽ Λίστα: μία ομάδα, όλα €1',desc:'καταγραφή: κάθε ματς με απόδοση ≥1.20 όπου μία ομάδα είναι στη λίστα'},fl(C.filter(c=>c.odd>=1.2&&(c.l15[0]||c.l15[1])))),
    Object.assign({name:'Πριν τη σέντρα €1',desc:'μόνο στοιχήματα πριν το ματς'},fl(dn.filter(b=>b.ph!=='E10'))),
    Object.assign({name:'Live 1′-10′ €1',desc:'μόνο στοιχήματα στα πρώτα 10′'},fl(dn.filter(b=>b.ph==='E10'))),
    Object.assign({name:'🧠 Μαθητής €1',desc:'ματς που διαλέγει ο μαθητής (μαθαίνει από τα δικά μας αποτελέσματα), value ≥5%'},fl(C.filter(c=>c.ps!=null&&c.ps*c.odd-1>=0.05&&c.odd>=1.2)))];
  const act=C.length?C.filter(c=>c.res==='W').length/C.length:null;
  return{start:meta.start10,end:z.end,open:z.open,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,staked:+st.toFixed(2),bets:B.slice(-200),strats,
    train:z.tr||null,learn:z.lm||null,cand:{n:C.length,act:act==null?null:+act.toFixed(3),pm:C.length?+(C.reduce((s,c)=>s+c.p,0)/C.length).toFixed(3):null,bm:br(C,c=>c.p),bk:br(C,c=>Math.min(0.99,1/c.odd))}}}
