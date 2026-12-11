// 🌗 weekly self-training (user, 2026-12-11 «1 και 2»).
// 1) archive retrain: rebuild pre-game (17 features) and half-time (27) logistic models from bot-data/hist,
//    judge on the newest 90 days vs the models in use; adopt only if the Brier score is better.
// 2) live learner: once ≥300 half-time candidates with live odds + result, fit a small logistic on
//    [model logit, market logit, 1st-half stats]; used only as a shadow strategy («🧠 Μαθητής»).
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {htFeat} from './pg2h.mjs';
const sh=(s,n,p,k)=>(s+p*k)/(n+k),lgt=p=>Math.log(p/(1-p)),sig=z=>1/(1+Math.exp(-z));
function rowsOf(DATA){const HD=path.join(DATA,'hist'),rows=[];if(!fs.existsSync(HD))return rows;
  for(const f of fs.readdirSync(HD))if(f.endsWith('.jsonl.gz')){let txt;try{txt=zlib.gunzipSync(fs.readFileSync(path.join(HD,f))).toString()}catch(_){continue}
    for(const l of txt.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l)}catch(_){continue}
      if(m.st!=='FT'||!m.ht||!m.ft||[...m.ht,...m.ft].some(x=>x==null))continue;
      const ev=(m.ev||[]).map(e=>[e[0],e[1],e[2],e[3],e[4]]);rows.push([m.t,m.lg,m.h,m.a,m.ht,m.ft,ev])}}
  return rows.sort((x,y)=>x[0]-y[0]||x[1]-y[1])}
// same rolling features as pg2h.prob(), computed before each match
export function dataset(DATA){const rows=rowsOf(DATA),T={},L={},G={n:0,g2:0,o2:0},X=[],H=[],Y=[],TT=[];
  const tm=id=>T[id]||(T[id]={n:0,f2:0,a2:0,o2:0,f:0,a:0,hn:0,hf2:0,ha2:0,an:0,af2:0,aa2:0,last:[]});
  for(const [t,lg,h,a,ht,ft,ev] of rows){const gh2=ft[0]-ht[0],ga2=ft[1]-ht[1],g=gh2+ga2,o=g>=2?1:0,l=L[lg]||(L[lg]={n:0,g2:0,o2:0,g:0}),A=tm(a),Hh=tm(h);
    if(Hh.n>=5&&A.n>=5&&l.n>=30){const base2=sh(l.g2,l.n,G.g2/G.n,50),baseo=sh(l.o2,l.n,G.o2/G.n,50),hb=base2/2,lgg=l.g/l.n,avg=x=>x.reduce((s,v)=>s+v,0)/x.length;
      const f=[base2,baseo,sh(Hh.f2,Hh.n,hb,8),sh(Hh.a2,Hh.n,hb,8),sh(A.f2,A.n,hb,8),sh(A.a2,A.n,hb,8),sh(Hh.hf2,Hh.hn,hb,6),sh(Hh.ha2,Hh.hn,hb,6),sh(A.af2,A.an,hb,6),sh(A.aa2,A.an,hb,6),
        sh(Hh.o2,Hh.n,baseo,8),sh(A.o2,A.n,baseo,8),sh(Hh.f+Hh.a,Hh.n,lgg,8),sh(A.f+A.a,A.n,lgg,8),avg(Hh.last),avg(A.last)];
      f.push(Math.log((f[6]+f[9])+(f[8]+f[7])));X.push(f);H.push(htFeat(ht,ev));Y.push(o);TT.push(t)}
    for(const [id,fo,ag,home,tf,ta] of [[h,gh2,ga2,1,ft[0],ft[1]],[a,ga2,gh2,0,ft[1],ft[0]]]){const d=tm(id);d.n++;d.f2+=fo;d.a2+=ag;d.o2+=o;d.f+=tf;d.a+=ta;d.last.push(g);if(d.last.length>6)d.last.shift();
      if(home){d.hn++;d.hf2+=fo;d.ha2+=ag}else{d.an++;d.af2+=fo;d.aa2+=ag}}
    l.n++;l.g2+=g;l.o2+=o;l.g+=ft[0]+ft[1];G.n++;G.g2+=g;G.o2+=o}
  return{X,H,Y,T:TT}}
// ridge logistic regression by Newton steps on standardised features; returns coefficients on the raw scale
export function fitLogit(X,Y,lam=1){const n=X.length,k=X[0].length,mu=Array(k).fill(0),sd=Array(k).fill(0);
  for(const x of X)x.forEach((v,j)=>mu[j]+=v/n);for(const x of X)x.forEach((v,j)=>sd[j]+=(v-mu[j])**2/n);for(let j=0;j<k;j++)sd[j]=Math.sqrt(sd[j])||1;
  const Z=X.map(x=>[1,...x.map((v,j)=>(v-mu[j])/sd[j])]),K=k+1;let w=Array(K).fill(0);
  for(let it=0;it<25;it++){const g=Array(K).fill(0),Hm=Array.from({length:K},()=>Array(K).fill(0));
    for(let i=0;i<n;i++){const z=Z[i];let s=0;for(let j=0;j<K;j++)s+=w[j]*z[j];const p=sig(s),r=p-Y[i],q=p*(1-p);
      for(let j=0;j<K;j++){g[j]+=r*z[j];const qz=q*z[j];for(let m=j;m<K;m++)Hm[j][m]+=qz*z[m]}}
    for(let j=1;j<K;j++){g[j]+=lam*w[j];Hm[j][j]+=lam}for(let j=0;j<K;j++)for(let m=0;m<j;m++)Hm[j][m]=Hm[m][j];
    const d=solve(Hm,g);let mx=0;for(let j=0;j<K;j++){w[j]-=d[j];mx=Math.max(mx,Math.abs(d[j]))}if(mx<1e-7)break}
  const coef=[];let b=w[0];for(let j=0;j<k;j++){coef.push(w[j+1]/sd[j]);b-=w[j+1]*mu[j]/sd[j]}return{coef,b}}
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];
    const v=M[c][c]||1e-12;for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/v;if(f)for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}return M.map((r,i)=>r[n]/(r[i]||1e-12))}
export const predict=(M,x)=>{let z=M.b+(M.off||0);x.forEach((v,i)=>z+=M.coef[i]*v);return sig(z)};
const brier=(M,X,Y)=>X.reduce((s,x,i)=>s+(predict(M,x)-Y[i])**2,0)/X.length;
function offOf(M,X,Y){const p=X.reduce((s,x)=>s+predict(Object.assign({},M,{off:0}),x),0)/X.length,a=Y.reduce((s,v)=>s+v,0)/Y.length;return lgt(a)-lgt(p)}
// 1) weekly archive retrain; writes DATA/pg2h-model-live.json + DATA/pg2h-ht-live.json when better
export function retrain(DATA,Mpre,Mht){const t0=Date.now(),D=dataset(DATA);if(D.Y.length<5000)return{err:'few rows '+D.Y.length};
  const tmax=Math.max(...D.T),cut=tmax-90*86400,yr=tmax-365*86400,idx=D.Y.map((_,i)=>i),te90=idx.filter(i=>D.T[i]>=cut),rec=idx.filter(i=>D.T[i]>=yr);
  const XH=D.X.map((x,i)=>[...x,...D.H[i]]),out={t:Date.now(),n:D.Y.length,models:{}};
  for(const [k,XX,Mold,file] of [['pre',D.X,Mpre,'pg2h-model-live.json'],['ht',XH,Mht,'pg2h-ht-live.json']]){
    const g=a=>a.map(i=>XX[i]),y=a=>a.map(i=>D.Y[i]),mt=Mold&&Mold.made?Date.parse(Mold.made)/1000:0,un=idx.filter(i=>D.T[i]>mt);
    // fair test: matches the model in use has never seen (≥500), else the newest 90 days (favours the old model = conservative)
    const fair=un.length>=500,te=fair?un:te90,tr=idx.filter(i=>D.T[i]<Math.min(cut,fair?mt:cut));const Mt=fitLogit(g(tr),y(tr));{const lim=fair?Math.min(cut,mt):cut,rr=rec.filter(i=>D.T[i]<lim);Mt.off=offOf(Mt,g(rr),y(rr))}
    const bNew=brier(Mt,g(te),y(te)),bOld=brier(Mold,g(te),y(te)),use=bNew<bOld;let saved=null;
    if(use){const Mf=fitLogit(XX,D.Y);Mf.off=offOf(Mf,g(rec),y(rec));Mf.made=new Date().toISOString().slice(0,10);Mf.n=D.Y.length;Mf.src='weekly retrain';fs.writeFileSync(path.join(DATA,file),JSON.stringify(Mf));saved=file}
    out.models[k]={old:+bOld.toFixed(5),new:+bNew.toFixed(5),use,saved,fair,test:te.length}}
  out.ms=Date.now()-t0;return out}
// 2) live learner on own half-time candidates
const LF=c=>{const s=c.h2.st,g=c.h2.g.split('-').map(Number),mk=Math.min(.97,1/(c.h2.odd*1.05)),q=v=>v==null?0:v;
  const sot=s?q(s.h&&s.h.sot)+q(s.a&&s.a.sot):0,shs=s?q(s.h&&s.h.sh)+q(s.a&&s.a.sh):0,xg=s?q(s.h&&s.h.xg)+q(s.a&&s.a.xg):0,cor=s?q(s.h&&s.h.cor)+q(s.a&&s.a.cor):0;
  return[lgt(Math.min(.97,Math.max(.03,c.h2.p))),lgt(mk),sot,shs,xg,cor,g[0]+g[1]]};
export function learn(C6,need=300){const A=Object.values(C6).filter(c=>c.h2&&c.h2.p!=null&&c.h2.odd&&c.h2.st&&(c.res==='W'||c.res==='L'));
  if(A.length<need)return{n:A.length,need,ready:false};const X=A.map(LF),Y=A.map(c=>c.res==='W'?1:0),M=fitLogit(X,Y,3);
  // honest check: fit on older 70%, judge on newest 30% vs model and market
  const o=A.map((c,i)=>i).sort((i,j)=>A[i].h2.t-A[j].h2.t),k=Math.floor(o.length*.7),tr=o.slice(0,k),te=o.slice(k),Mt=fitLogit(tr.map(i=>X[i]),tr.map(i=>Y[i]),3);
  const b=f=>te.reduce((s,i)=>s+(f(i)-Y[i])**2,0)/te.length;
  return{n:A.length,need,ready:true,M,t:Date.now(),check:{n:te.length,learner:+b(i=>predict(Mt,X[i])).toFixed(4),model:+b(i=>A[i].h2.p).toFixed(4),market:+b(i=>sig(X[i][1])).toFixed(4)}}}
export const learnP=(L,c)=>L&&L.ready&&L.M?predict(L.M,LF(c)):null;
