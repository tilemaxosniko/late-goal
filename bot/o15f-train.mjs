// ⚽ Over 1.5 πριν τη σέντρα — self-training (user, 2026-12-12: «να το εκπαιδεύεις ποια ματς να επιλέξει»).
// 1) weekly archive retrain of the full-match Over 1.5 model (same 16 features as pg2h.prob15), adopted only when its Brier is better
// 2) learner on our own settled candidates (model, market odd, league, live 1'-10' stats): picks which matches to bet; shadow strategy until it proves itself
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fitLogit} from './pg2h-train.mjs';
const sh=(s,n,p,k)=>(s+p*k)/(n+k),lgt=p=>Math.log(p/(1-p)),sig=z=>1/(1+Math.exp(-z)),cl=p=>Math.min(.98,Math.max(.02,p));
const pr=(M,x)=>{let z=M.b+(M.off||0);x.forEach((v,i)=>z+=M.coef[i]*v);return sig(z)};
const brier=(M,X,Y)=>X.reduce((s,x,i)=>s+(pr(M,x)-Y[i])**2,0)/X.length;
export function dataset15(DATA,K=2){const HD=path.join(DATA,'hist'),rows=[];if(!fs.existsSync(HD))return{X:[],Y:[],T:[]};
  for(const f of fs.readdirSync(HD))if(f.endsWith('.jsonl.gz')){let txt;try{txt=zlib.gunzipSync(fs.readFileSync(path.join(HD,f))).toString()}catch(_){continue}
    for(const l of txt.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l)}catch(_){continue}if(m.st!=='FT'||!m.ft||m.ft.some(x=>x==null))continue;rows.push([m.t,m.lg,m.h,m.a,m.ft])}}
  rows.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);const T={},L={},G={n:0,g:0,o:0},X=[],Y=[],TT=[],avg=x=>x.reduce((s,v)=>s+v,0)/x.length;
  const tm=id=>T[id]||(T[id]={n:0,f:0,a:0,o:0,hn:0,hf:0,ha:0,an:0,af:0,aa:0,lf:[]});
  for(const [t,lg,h,a,ft] of rows){const g=ft[0]+ft[1],o=g>=K?1:0,l=L[lg]||(L[lg]={n:0,g:0,o:0}),H=tm(h),A=tm(a);
    if(H.n>=5&&A.n>=5&&l.n>=30){const bg=sh(l.g,l.n,G.g/G.n,50),bo=sh(l.o,l.n,G.o/G.n,50),hb=bg/2;
      const f=[bg,bo,sh(H.f,H.n,hb,8),sh(H.a,H.n,hb,8),sh(A.f,A.n,hb,8),sh(A.a,A.n,hb,8),sh(H.hf,H.hn,hb,6),sh(H.ha,H.hn,hb,6),sh(A.af,A.an,hb,6),sh(A.aa,A.an,hb,6),sh(H.o,H.n,bo,8),sh(A.o,A.n,bo,8),avg(H.lf),avg(A.lf)];
      const lam=f[6]+f[9]+f[8]+f[7];f.push(Math.log(lam));f.push(K===4?1-Math.exp(-lam)*(1+lam+lam*lam/2+lam**3/6):K===3?1-Math.exp(-lam)*(1+lam+lam*lam/2):1-Math.exp(-lam)*(1+lam));X.push(f);Y.push(o);TT.push(t)}
    for(const [d,fo,ag,home] of [[H,ft[0],ft[1],1],[A,ft[1],ft[0],0]]){d.n++;d.f+=fo;d.a+=ag;d.o+=o;d.lf.push(g);if(d.lf.length>6)d.lf.shift();if(home){d.hn++;d.hf+=fo;d.ha+=ag}else{d.an++;d.af+=fo;d.aa+=ag}}
    l.n++;l.g+=g;l.o+=o;G.n++;G.g+=g;G.o+=o}
  return{X,Y,T:TT}}
const offOf=(M,X,Y)=>{const p=X.reduce((s,x)=>s+pr(Object.assign({},M,{off:0}),x),0)/X.length,a=Y.reduce((s,v)=>s+v,0)/Y.length;return lgt(a)-lgt(p)};
export function retrain15(DATA,Mold,K=2,LIVE='o15f-model-live.json'){const t0=Date.now(),D=dataset15(DATA,K);if(D.Y.length<5000)return{t:Date.now(),err:'few rows '+D.Y.length};
  const tmax=Math.max(...D.T),cut=tmax-90*86400,yr=tmax-365*86400,idx=D.Y.map((_,i)=>i),g=a=>a.map(i=>D.X[i]),y=a=>a.map(i=>D.Y[i]);
  const mt=Mold&&Mold.made?Date.parse(Mold.made)/1000:0,un=idx.filter(i=>D.T[i]>mt),fair=un.length>=500,te=fair?un:idx.filter(i=>D.T[i]>=cut),lim=fair?Math.min(cut,mt):cut,tr=idx.filter(i=>D.T[i]<lim);
  const Mt=fitLogit(g(tr),y(tr));Mt.off=offOf(Mt,g(idx.filter(i=>D.T[i]>=yr&&D.T[i]<lim)),y(idx.filter(i=>D.T[i]>=yr&&D.T[i]<lim)));
  const bNew=brier(Mt,g(te),y(te)),bOld=brier(Mold,g(te),y(te)),use=bNew<bOld;let saved=null;
  if(use){const rec=idx.filter(i=>D.T[i]>=yr),Mf=fitLogit(D.X,D.Y);Mf.off=offOf(Mf,g(rec),y(rec));Mf.made=new Date().toISOString().slice(0,10);Mf.n=D.Y.length;Mf.src='weekly retrain';fs.writeFileSync(path.join(DATA,LIVE),JSON.stringify(Mf));saved=LIVE}
  return{t:Date.now(),n:D.Y.length,old:+bOld.toFixed(5),new:+bNew.toFixed(5),use,saved,fair,test:te.length,ms:Date.now()-t0}}
// v186: K=3 / key 'f25' = ⚽ Over 2.5 robot (same code, goal threshold 3)
// learner features: model logit, market logit (1/odd with ~5% margin), league Over 1.5 rate, decision minute (0 = before KO), shots/SoT/corners/xG in the first minutes
const LF=(c,key='f15')=>{const F=c[key],s=F.st||null,q=v=>v==null?0:v,sum=k=>s?q(s.h&&s.h[k])+q(s.a&&s.a[k]):0;
  return[lgt(cl(F.p)),lgt(cl(1/(F.odd*1.05))),F.lr!=null?F.lr:(key==='f35'?0.29:key==='f25'?0.52:0.75),F.m||0,sum('sh'),sum('sot'),sum('cor'),sum('xg')]};
export function learn15(C,need=200,key='f15'){const A=Object.values(C).filter(c=>c[key]&&c[key].p!=null&&c[key].odd&&(c[key].res==='W'||c[key].res==='L')).sort((x,y)=>(x.ko||0)-(y.ko||0));
  if(A.length<need)return{t:Date.now(),n:A.length,need,ready:false};
  const X=A.map(c=>LF(c,key)),Y=A.map(c=>c[key].res==='W'?1:0),k=Math.floor(A.length*0.7),Mh=fitLogit(X.slice(0,k),Y.slice(0,k),3);
  const te=X.slice(k),yt=Y.slice(k),b=f=>te.reduce((s,x,i)=>s+(f(x)-yt[i])**2,0)/te.length;
  const check={n:te.length,learner:+b(x=>pr(Mh,x)).toFixed(4),model:+b(x=>sig(x[0])).toFixed(4),market:+b(x=>sig(x[1])).toFixed(4)};
  const M=fitLogit(X,Y,3);return Object.assign(M,{t:Date.now(),n:A.length,need,ready:true,check,wins:check.learner<Math.min(check.model,check.market)})}
export function learnP15(LM,c,key='f15'){if(!LM||!LM.ready||!c[key]||!c[key].odd)return null;try{return pr(LM,LF(c,key))}catch(_){return null}}
