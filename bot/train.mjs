// Weekly retrain of the 🤖 AI on our own archive (bot-data/rec). No API calls, no keys.
// Learns, on top of the app's AI number: (1) when the live Over market disagrees, (2) per-league corrections (shrunk),
// (3) features the robot records (🔥 derby, 🦸 super-sub on the pitch), (4) a weighted mix of base + Real Index + AI. Each part switches on only when it beats the current AI on held-out recent matches.
import fs from 'fs';import path from 'path';
const DATA=process.argv[2]||'bot-data',RD=path.join(DATA,'rec'),OUT=path.join(DATA,'ai-model.json');
const MIN_ADJ=300,MIN_ENS=500,LG_L2=600,ODD_MARGIN=1.05;
const rd=f=>fs.readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l)}catch(_){return null}}).filter(Boolean);
const files=fs.existsSync(RD)?fs.readdirSync(RD):[];
const R={},MT={},rows=[],EP={};
const ouP=s=>{const m=/^([+-])\s*(\d+(?:\.\d+)?)$/.exec(String(s||'').trim());return m?(m[1]==='+'?1:-1):0};const pn=x=>{const v=parseFloat(String(x==null?'':x));return isFinite(v)?v:null};
for(const f of files){const L=rd(path.join(RD,f));
  if(f.startsWith('results-')){for(const r of L)if(['FT','AET','PEN'].includes(r.st)&&r.ft&&r.ft[0]!=null)R[r.id]=r;continue}
  for(const r of L){if(r.k==='m')MT[r.id]=r;else if(r.k==='s')rows.push(r);else if(r.k==='p'&&r.e&&!EP[r.id])EP[r.id]=r.e}}
const cl=p=>Math.log(-Math.log(1-Math.min(0.99999,Math.max(1e-5,p))));
const inv=e=>1-Math.exp(-Math.exp(Math.max(-8,Math.min(3,e))));
const brier=(P,Y)=>P.reduce((a,p,i)=>a+(p-Y[i])**2,0)/Math.max(1,P.length);
function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const d=M[c][c]||1e-12;
  for(let r=0;r<n;r++){if(r===c)continue;const f=M[r][c]/d;if(f)for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}return M.map((r,i)=>r[n]/(r[i]||1e-12))}
// cloglog IRLS with offset and per-coefficient ridge
function fit(X,Y,O,L){const p=X[0].length;let b=new Array(p).fill(0);
  for(let it=0;it<50;it++){const A=Array.from({length:p},()=>new Array(p).fill(0)),v=new Array(p).fill(0);
    for(let i=0;i<X.length;i++){const x=X[i];let e=O[i];for(let j=0;j<p;j++)e+=x[j]*b[j];e=Math.max(-8,Math.min(3,e));const mu=Math.min(1-1e-6,Math.max(1e-6,1-Math.exp(-Math.exp(e)))),dm=Math.exp(e-Math.exp(e)),w=dm*dm/(mu*(1-mu)),z=(e-O[i])+(Y[i]-mu)/dm;
      for(let j=0;j<p;j++){if(!x[j])continue;v[j]+=w*x[j]*z;for(let k=0;k<p;k++)if(x[k])A[j][k]+=w*x[j]*x[k]}}
    for(let j=0;j<p;j++)A[j][j]+=L[j];const bn=solve(A,v);const d=Math.max(...bn.map((x,j)=>Math.abs(x-b[j])));b=bn;if(d<1e-7)break}
  return b}
const pred=(X,O,b)=>X.map((x,i)=>inv(O[i]+x.reduce((a,v,j)=>a+v*b[j],0)));
function overOdd(ov,line){if(!ov)return null;let best=null;for(const [hc,odd] of ov)if(Math.abs(hc-line)<0.01&&odd>1.01&&(!best||odd>best))best=odd;return best}
function build(h1){const seen=new Set(),S=[];
  for(const r of rows){const res=R[r.id];if(!res)continue;if(h1?r.st!=='1H':!['1H','2H'].includes(r.st))continue;
    const m=r.m||0;if(m<15||m>(h1?43:88))continue;const a=h1?r.ai1:r.ai,b=h1?r.p1:r.pr;if(a==null||b==null)continue;
    const k=r.id+':'+Math.round(m/5);if(seen.has(k))continue;seen.add(k);
    const g=(r.g[0]||0)+(r.g[1]||0),y=h1?((res.ht&&res.ht[0]!=null)?((res.ht[0]+res.ht[1])>g?1:0):null):((res.ft[0]+res.ft[1])>g?1:0);if(y==null)continue;
    const odd=overOdd(h1?r.o1:r.ov,g+0.5),pm=odd?Math.min(0.97,1/(odd*ODD_MARGIN)):null;
    S.push({id:r.id,t:r.t,m,y,a,b,ri:h1?null:r.ri,lg:MT[r.id]?String(MT[r.id].lg):'?',ho:pm!=null?1:0,xo:pm!=null?cl(pm)-cl(a):0,dr:r.dr?1:0,ss:r.ssi?1:0,eo:EP[r.id]?ouP(EP[r.id].ou):0,ei:EP[r.id]&&pn(EP[r.id].ph)!=null&&pn(EP[r.id].pa)!=null?Math.abs(pn(EP[r.id].ph)-pn(EP[r.id].pa))/100:0})}
  return S}
function train(h1){const S=build(h1),ids=[...new Set(S.map(s=>s.id))];const first={};for(const s of S)first[s.id]=Math.min(first[s.id]??Infinity,s.t);
  ids.sort((x,y)=>first[x]-first[y]);const out={nMatches:ids.length,nRows:S.length,adj:{active:false},ens:{active:false}};if(ids.length<50)return out;
  const cut=new Set(ids.slice(Math.floor(ids.length*0.75)));const tr=S.filter(s=>!cut.has(s.id)),te=S.filter(s=>cut.has(s.id));
  const cnt={};for(const s of S)cnt[s.lg]=(cnt[s.lg]||0)+1;const LGS=Object.keys(cnt).filter(k=>k!=='?'&&cnt[k]>=40);
  const XA=s=>[1,s.ho,s.xo,s.dr,s.ss,s.eo,s.ei,...LGS.map(k=>s.lg===k?1:0)],LA=[2,2,2,5,5,5,5,...LGS.map(()=>LG_L2)];
  const XE=h1?(s=>[1,cl(s.b),cl(s.a)]):(s=>[1,cl(s.b),cl(s.ri??s.b),cl(s.a)]),LE=h1?[1,5,5]:[1,5,5,5];const OE=S0=>S0.map(()=>0);
  const Y=S0=>S0.map(s=>s.y),OA=S0=>S0.map(s=>cl(s.a));
  const yt=Y(te),hold={n:te.length,ai:brier(te.map(s=>s.a),yt),base:brier(te.map(s=>s.b),yt)};if(!h1)hold.ri=brier(te.map(s=>s.ri??s.b),yt);
  const bA=fit(tr.map(XA),Y(tr),OA(tr),LA);hold.adj=brier(pred(te.map(XA),OA(te),bA),yt);
  // ensemble: shrink toward "AI only" by fitting on the AI offset
  const bE=fit(tr.map(XE),Y(tr),OE(tr).map((_,i)=>0),LE);hold.ens=brier(pred(te.map(XE),OE(te),bE),yt);
  for(const k in hold)if(k!=='n')hold[k]=+hold[k].toFixed(5);out.hold=hold;
  if(ids.length>=MIN_ADJ&&hold.adj<hold.ai){const b=fit(S.map(XA),Y(S),OA(S),LA);out.adj={active:true,a:b.slice(0,3).map(x=>+x.toFixed(4)),f:{dr:+b[3].toFixed(4),ss:+b[4].toFixed(4),eo:+b[5].toFixed(4),ei:+b[6].toFixed(4)},lg:Object.fromEntries(LGS.map((k,i)=>[k,+b[7+i].toFixed(4)]))}}
  else out.adj={active:false,why:ids.length<MIN_ADJ?`χρειάζονται ${MIN_ADJ} αγώνες`:'δεν βελτίωσε το AI'};
  if(ids.length>=MIN_ENS&&hold.ens<Math.min(hold.ai,out.adj.active?hold.adj:9)){const b=fit(S.map(XE),Y(S),OE(S),LE);out.ens={active:true,w:b.map(x=>+x.toFixed(4))}}
  else out.ens={active:false,why:ids.length<MIN_ENS?`χρειάζονται ${MIN_ENS} αγώνες`:'δεν βελτίωσε το AI'};
  return out}
// 📊 Live in-play statistics (API-Football, recorded by the robot every minute): refit how shots / on target / corners / xG
// and the last 10' pressure move P(goal to the end) on top of the base number. Report only (the app does not use it yet).
function liveStats(){const by={};for(const r of rows)if(r.s&&r.s.h&&r.s.a&&['1H','2H'].includes(r.st))(by[r.id]||(by[r.id]=[])).push(r);
  const S=[];for(const id in by){const res=R[id];if(!res)continue;const L=by[id].sort((a,b)=>a.t-b.t);const seen=new Set();
    for(const r of L){const m=r.m||0;if(m<20||m>85||r.pr==null)continue;const k=Math.round(m/5);if(seen.has(k))continue;seen.add(k);
      const g=(r.g[0]||0)+(r.g[1]||0),y=(res.ft[0]+res.ft[1])>g?1:0,T=(o,f)=>(+o.h[f]||0)+(+o.a[f]||0),q=90/m;
      const old=L.filter(x=>x.s&&x.s.h&&(x.m||0)<=m-10&&(x.m||0)>=m-14&&(x.st===r.st)).pop();
      const pres=old?Math.log((Math.max(0,T(r.s,'sh')+T(r.s,'cor')-T(old.s,'sh')-T(old.s,'cor'))+1)/((T(r.s,'sh')+T(r.s,'cor'))*10/m+1)):0;
      const xg=r.s.h.xg!=null&&r.s.a.xg!=null?Math.log((T(r.s,'xg')*q+0.3)/2.9):0;
      S.push({id,t:r.t,y,b:r.pr,a:r.ai??r.pr,x:[1,Math.log((T(r.s,'sh')*q+3)/27.5),Math.log((T(r.s,'sot')*q+1.5)/9.8),Math.log((T(r.s,'cor')*q+2)/12.3),xg,r.s.h.xg!=null?1:0,pres,old?1:0,(r.rc[0]||0)+(r.rc[1]||0)>0?1:0]})}}
  const ids=[...new Set(S.map(s=>s.id))];const out={nMatches:ids.length,nRows:S.length,active:false};if(ids.length<50)return out;
  const first={};for(const s of S)first[s.id]=Math.min(first[s.id]??Infinity,s.t);ids.sort((x,y)=>first[x]-first[y]);
  const cut=new Set(ids.slice(Math.floor(ids.length*0.75))),tr=S.filter(s=>!cut.has(s.id)),te=S.filter(s=>cut.has(s.id));
  const L=[2,5,5,5,5,5,5,5,5],b=fit(tr.map(s=>s.x),tr.map(s=>s.y),tr.map(s=>cl(s.b)),L);const yt=te.map(s=>s.y);
  out.hold={n:te.length,base:+brier(te.map(s=>s.b),yt).toFixed(5),ai:+brier(te.map(s=>s.a),yt).toFixed(5),stats:+brier(pred(te.map(s=>s.x),te.map(s=>cl(s.b)),b),yt).toFixed(5)};
  out.coef=b.map(x=>+x.toFixed(4));out.names=['c','sh90','sot90','cor90','xg90','xgOk','pres10','presOk','red'];
  out.active=ids.length>=300&&out.hold.stats<Math.min(out.hold.base,out.hold.ai);return out}
// ================= 😈 Robot training (user, 2026-12-10): three steps, report only — robots change only with the user's OK =================
// Common live moments: 2H 60'-88', Over goals+0.5 odd 1.40-4.00, model P (pr), market P, live stats, result.
const MIN_S2=+(process.env.MIN_S2||300),MIN_S3=+(process.env.MIN_S3||1000);
function moments(){const by={};for(const r of rows)if(r.st==='2H'&&r.m>=60&&r.m<=88&&r.pr!=null&&r.ov)(by[r.id]||(by[r.id]=[])).push(r);const out=[];
  for(const id in by){const res=R[id];if(!res)continue;const L=by[id].sort((a,b)=>a.t-b.t),seen=new Set();
    for(const r of L){const m=r.m,k=Math.floor(m/2);if(seen.has(k))continue;const g=(r.g[0]||0)+(r.g[1]||0),odd=overOdd(r.ov,g+0.5);if(!odd||odd<1.4||odd>4)continue;seen.add(k);
      const s=r.s&&r.s.h&&r.s.a?r.s:null,T=(o,f)=>(+o.h[f]||0)+(+o.a[f]||0),old=s?L.filter(x=>x.s&&x.s.h&&x.m<=m-8&&x.m>=m-12).pop():null;
      const d=Math.abs((r.g[0]||0)-(r.g[1]||0));
      out.push({id,t:r.t,m,g,d,sc:g===0?'0-0':d===0?'ισοπ.':d===1?'διαφ.1':'διαφ.2+',odd,mk:Math.min(0.97,1/(odd*ODD_MARGIN)),pr:r.pr,ri:r.ri??r.pr,lg:MT[id]?String(MT[id].lg):'?',red:(r.rc[0]||0)+(r.rc[1]||0),
        sh:s?T(s,'sh')*90/m:null,sot:s?T(s,'sot')*90/m:null,cor:s?T(s,'cor')*90/m:null,xg:s&&s.h.xg!=null?T(s,'xg')*90/m:null,pres:old?Math.max(0,T(s,'sh')+T(s,'cor')-T(old.s,'sh')-T(old.s,'cor')):null,
        y:(res.ft[0]+res.ft[1])>g?1:0})}}
  return out}
const M0=moments(),mIds=[...new Set(M0.map(x=>x.id))];{const f={};for(const x of M0)f[x.id]=Math.min(f[x.id]??Infinity,x.t);mIds.sort((a,b)=>f[a]-f[b])}
const cutSet=n=>new Set(mIds.slice(Math.floor(mIds.length*n)));
// Step 1: replay every filter (minute × odds × value × score), €1 on the first qualifying moment per match; pick on the older 70%, judge on the newest 30%
function step1(){const out={nMatches:mIds.length,need:60};if(mIds.length<60)return out;const te=cutSet(0.7);
  const MB=[[60,64],[65,69],[70,74],[75,79],[80,84],[85,88],[65,80]],OB=[[1.4,1.8],[1.8,2.4],[2.4,4],[1.4,4]],VB=[['όλα',()=>true],['value≥5%',x=>x.pr*x.odd-1>=0.05],['value≥10%',x=>x.pr*x.odd-1>=0.10],['μικτή≥5%',x=>((x.pr+x.mk)/2)*x.odd-1>=0.05]],SB=['όλα','0-0','ισοπ.','διαφ.1','διαφ.2+'];
  const res=[];for(const [a,b] of MB)for(const [lo,hi] of OB)for(const [vn,vf] of VB)for(const sb of SB){const pick={};
    for(const x of M0){if(x.m<a||x.m>b||x.odd<lo||x.odd>hi||!vf(x)||(sb!=='όλα'&&x.sc!==sb))continue;if(!pick[x.id])pick[x.id]=x}
    const P=Object.values(pick),A=P.filter(x=>!te.has(x.id)),B=P.filter(x=>te.has(x.id));if(A.length<25||B.length<8)continue;
    const roi=L=>L.reduce((s,x)=>s+(x.y?x.odd-1:-1),0)/L.length*100,spt=L=>L.reduce((s,x)=>s+(x.y?x.odd*0.93-1:-1),0)/L.length*100;
    res.push({f:`${a}'-${b}' · ${lo.toFixed(2)}-${hi.toFixed(2)} · ${vn} · ${sb}`,nA:A.length,roiA:+roi(A).toFixed(1),nB:B.length,roiB:+roi(B).toFixed(1),sptB:+spt(B).toFixed(1),hitB:+(B.reduce((s,x)=>s+x.y,0)/B.length).toFixed(3)})}
  res.sort((x,y)=>y.roiA-x.roiA);out.tested=res.length;out.top=res.slice(0,8);
  // how much of the "best on the past" survives on new matches: the honest overfitting check
  const t=out.top;out.avgTopA=t.length?+(t.reduce((s,x)=>s+x.roiA,0)/t.length).toFixed(1):null;out.avgTopB=t.length?+(t.reduce((s,x)=>s+x.roiB,0)/t.length).toFixed(1):null;
  out.base=(()=>{const pick={};for(const x of M0)if(x.m>=65&&x.m<=80&&!pick[x.id])pick[x.id]=x;const B=Object.values(pick).filter(x=>te.has(x.id));return B.length?{n:B.length,roi:+(B.reduce((s,x)=>s+(x.y?x.odd-1:-1),0)/B.length*100).toFixed(1)}:null})();
  out.survives=t.filter(x=>x.roiB>0&&x.sptB>0).length;return out}
// Step 2: market-disagreement model by odds band and league (cloglog on model P, learns when the market knows better)
function step2(){const out={nMatches:mIds.length,need:MIN_S2,active:false};if(mIds.length<MIN_S2)return out;const te=cutSet(0.75),tr=M0.filter(x=>!te.has(x.id)),ts=M0.filter(x=>te.has(x.id));
  const cnt={};for(const x of tr)cnt[x.lg]=(cnt[x.lg]||0)+1;const LG=Object.keys(cnt).filter(k=>k!=='?'&&cnt[k]>=60);
  const ob=x=>x.odd<1.8?0:x.odd<2.4?1:2,X=x=>{const dm=cl(x.mk)-cl(x.pr);return[1,dm*(ob(x)===0),dm*(ob(x)===1),dm*(ob(x)===2),ob(x)===1?1:0,ob(x)===2?1:0,...LG.map(k=>x.lg===k?1:0)]};
  const L=[2,2,2,2,5,5,...LG.map(()=>LG_L2)],b=fit(tr.map(X),tr.map(x=>x.y),tr.map(x=>cl(x.pr)),L),p=pred(ts.map(X),ts.map(x=>cl(x.pr)),b),yt=ts.map(x=>x.y);
  out.hold={n:ts.length,model:+brier(ts.map(x=>x.pr),yt).toFixed(5),market:+brier(ts.map(x=>x.mk),yt).toFixed(5),mix:+brier(ts.map(x=>(x.pr+x.mk)/2),yt).toFixed(5),s2:+brier(p,yt).toFixed(5)};
  out.w={mkt_low:+b[1].toFixed(3),mkt_mid:+b[2].toFixed(3),mkt_high:+b[3].toFixed(3)};out.lg=Object.fromEntries(LG.map((k,i)=>[k,+b[6+i].toFixed(3)]));
  out.active=out.hold.s2<Math.min(out.hold.model,out.hold.market,out.hold.mix);
  // value bets it would have found on the hold-out (one per match, 65'-80', edge ≥5%)
  const pk={};ts.forEach((x,i)=>{if(x.m>=65&&x.m<=80&&p[i]*x.odd-1>=0.05&&!pk[x.id])pk[x.id]=x});const V=Object.values(pk);out.bets=V.length?{n:V.length,roi:+(V.reduce((s,x)=>s+(x.y?x.odd-1:-1),0)/V.length*100).toFixed(1)}:null;return out}
// Step 3: gradient-boosted trees (depth 2) on every live moment, on top of the model's own number
function gbm(Xtr,ytr,otr,R2=150,lr=0.05){const nf=Xtr[0].length,cuts=[];for(let j=0;j<nf;j++){const v=Xtr.map(x=>x[j]).filter(v=>v!=null).sort((a,b)=>a-b);const c=new Set();for(let q=1;q<12;q++)if(v.length)c.add(v[Math.floor(v.length*q/12)]);cuts.push([...c])}
  const F=otr.slice(),trees=[];const sig=z=>1/(1+Math.exp(-z));
  const best=(idx,g)=>{let B=null;for(let j=0;j<nf;j++)for(const c of cuts[j]){let sl=0,nl=0,sr=0,nr=0;for(const i of idx){const v=Xtr[i][j];if(v!=null&&v<=c){sl+=g[i];nl++}else{sr+=g[i];nr++}}if(nl<40||nr<40)continue;const gain=sl*sl/nl+sr*sr/nr;if(!B||gain>B.gain)B={j,c,gain}}return B};
  for(let r=0;r<R2;r++){const g=ytr.map((y,i)=>y-sig(F[i]));const all=ytr.map((_,i)=>i),s=best(all,g);if(!s)break;const L=all.filter(i=>{const v=Xtr[i][s.j];return v!=null&&v<=s.c}),Rr=all.filter(i=>!(Xtr[i][s.j]!=null&&Xtr[i][s.j]<=s.c));
    const leaf=I=>{const s2=I.length?best(I,g):null;if(!s2){const m=I.reduce((a,i)=>a+g[i],0)/Math.max(1,I.length);return{v:m}}const a=I.filter(i=>Xtr[i][s2.j]!=null&&Xtr[i][s2.j]<=s2.c),b=I.filter(i=>!(Xtr[i][s2.j]!=null&&Xtr[i][s2.j]<=s2.c));
      const mv=J=>J.reduce((x,i)=>x+g[i],0)/Math.max(1,J.length);return{j:s2.j,c:s2.c,l:{v:mv(a)},r:{v:mv(b)}}};
    const t={j:s.j,c:s.c,l:leaf(L),r:leaf(Rr)};trees.push(t);const ev=(n,x)=>n.j==null?n.v:ev((x[n.j]!=null&&x[n.j]<=n.c)?n.l:n.r,x);for(let i=0;i<F.length;i++)F[i]+=lr*4*ev(t,Xtr[i])}
  const ev=(n,x)=>n.j==null?n.v:ev((x[n.j]!=null&&x[n.j]<=n.c)?n.l:n.r,x);return(x,o)=>sig(o+trees.reduce((a,t)=>a+lr*4*ev(t,x),0))}
function step3(){const out={nMatches:mIds.length,need:MIN_S3,active:false};if(mIds.length<MIN_S3)return out;const te=cutSet(0.75),tr=M0.filter(x=>!te.has(x.id)),ts=M0.filter(x=>te.has(x.id));
  const lg=p=>Math.log(Math.min(0.999,Math.max(0.001,p))/(1-Math.min(0.999,Math.max(0.001,p))));
  const X=x=>[x.m,x.g,x.d,x.red,x.sh,x.sot,x.cor,x.xg,x.pres,x.odd,lg(x.mk)-lg(x.pr)];out.features=['λεπτό','γκολ','διαφορά','κόκκινες','σουτ/90','στόχος/90','κόρνερ/90','xG/90','πίεση 10\'','απόδοση','αγορά−μοντέλο'];
  const P=gbm(tr.map(X),tr.map(x=>x.y),tr.map(x=>lg(x.pr))),p=ts.map(x=>P(X(x),lg(x.pr))),yt=ts.map(x=>x.y);
  out.hold={n:ts.length,model:+brier(ts.map(x=>x.pr),yt).toFixed(5),market:+brier(ts.map(x=>x.mk),yt).toFixed(5),trees:+brier(p,yt).toFixed(5)};
  out.active=out.hold.trees<Math.min(out.hold.model,out.hold.market);
  const pk={};ts.forEach((x,i)=>{if(x.m>=65&&x.m<=80&&p[i]*x.odd-1>=0.05&&!pk[x.id])pk[x.id]=x});const V=Object.values(pk);out.bets=V.length?{n:V.length,roi:+(V.reduce((s,x)=>s+(x.y?x.odd-1:-1),0)/V.length*100).toFixed(1)}:null;return out}
const model={v:2,trained:Date.now(),end:train(false),h1:train(true),live:liveStats(),robo:{s1:step1(),s2:step2(),s3:step3()}};
fs.writeFileSync(OUT,JSON.stringify(model));console.log(JSON.stringify(model));
