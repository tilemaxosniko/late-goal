// v592 (user, 2026-12-28 15:45: «Θα εκπαιδεύσεις κάθε βράδυ τον εγκέφαλο με τους αγώνες της ημέρας που τελείωσαν»): the night lesson of the brain (brain85 in index.html).
// bot.yml calls it at the start of every run; it works once a night, in the first run after 23:30 Zurich time. No API calls: it reads what the collector wrote in bot-data/rec/.
//   1. marks the brain on the matches that finished since the last lesson (the numbers in use against the numbers of v587, BR in index.html)
//   2. adds those matches to bot-data/brain-rows.jsonl (one line per match: every minute from 80' on, with its price)
//   3. fits the live part of the brain again on all of them and writes it in exp.json: B = numbers in use {c,n,u,o}, N = the lessons of the last nights, Z = the running comparison
// The weights of the archive (BR.w, 21,702 matches) are not touched: a day of matches cannot improve them.
// Safety: one night never moves an answer by more than about 3 points (the rest waits for the next nights); when the learned numbers do clearly worse than the first ones on new matches (100+), the first ones come back.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),P=x=>1-Math.exp(-Math.exp(cl(x,-8,2.5))),H=p=>Math.log(-Math.log(1-cl(p,.01,.97))),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),rd=v=>+v.toFixed(4);
export const zDay=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'});
// the lesson of a day is due from 23:30 of that day on
export const nightKey=t=>zDay(t-23.5*36e5);

function solve(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[k][i]))k=j;[M[i],M[k]]=[M[k],M[i]];for(let j=i+1;j<n;j++){const f=M[j][i]/M[i][i];for(let q=i;q<=n;q++)M[j][q]-=f*M[i][q]}}
  const x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=M[i][n];for(let j=i+1;j<n;j++)s-=M[i][j]*x[j];x[i]=s/M[i][i]}return x}
// p = 1-exp(-exp(Xb)), damped Fisher scoring with a small ridge (1), the constant free: the same fit as v587
export function fit(X,y){const k=X[0].length;let b=Array(k).fill(0);b[0]=-1;
  for(let it=0;it<40;it++){const A=Array.from({length:k},(_,i)=>Array.from({length:k},(_,j)=>i===j&&i?1:0)),g=b.map((v,i)=>i?-v:0);
    for(let r=0;r<X.length;r++){const x=X[r],h=Math.exp(cl(dot(x,b),-8,2.5)),p=cl(1-Math.exp(-h),1e-6,1-1e-6),d=h*(1-p),v=p*(1-p),w=d*d/v,e=d*(y[r]-p)/v;for(let i=0;i<k;i++){g[i]+=x[i]*e;for(let j=0;j<k;j++)A[i][j]+=w*x[i]*x[j]}}
    const s=solve(A,g);b=b.map((v,i)=>v+cl(s[i],-1,1));if(Math.max(...s.map(Math.abs))<1e-7)break}
  return b}

// one match -> [id, kick-off, league, expectation, favourite, goals of the 90 minutes, [[minute 80-95, goals, difference, red card, chance from the next-goal prices, price of one more goal]...]]
export function matchRow(m,pm,r,S){const T=r.ft[0]+r.ft[1],mw=m.mw||pm,ph=mw&&mw[0]>1&&(mw[2]??mw[1])>1?(1/mw[0]-1/(mw[2]??mw[1]))/1.06:0,lam=m.tot||(m.lH||0)+(m.lA||0)||null,seen=new Set(),R=[];
  for(const x of S.sort((a,b)=>a.t-b.t)){if(x.m<80)continue;const kd=(x.t-Date.parse(m.ko))/6e4;if(x.m>=90&&kd>40&&kd<75)continue;/* v595: half-time that the API called 90+1, see htFix in index.html */const mm=x.ex?90+Math.min(x.ex,6):x.m,g=x.g[0]+x.g[1];if(mm>95||seen.has(mm)||g>T)continue;seen.add(mm);
    let nx=null,o=null;const z=x.os;if(!(z&&(z[2]||z[0]!=null&&(z[0]!==x.g[0]||z[1]!==x.g[1])))){o=((x.ov||[]).find(q=>q[0]===g+.5)||[])[1]||null;const A=(x.ng||[]).filter(a=>Array.isArray(a)&&a[1]>1),n=A.find(a=>a[0]==='No goal'&&!a[2]);if(n&&A.length===3)nx=+(1-(1/n[1])/A.reduce((s,a)=>s+1/a[1],0)).toFixed(4)}
    R.push([mm,g,x.g[0]-x.g[1],(x.rc||[]).some(v=>v)?1:0,nx,o])}
  return R.length?[m.id,Math.round(Date.parse(m.ko)/1e3),m.lg,lam&&+lam.toFixed(2),+ph.toFixed(3),T,R]:null}

// what the archive part of the brain says about a row: the same sum as E+Sc+Rd+Lg in brain85
function arch(W,X,q,r){const l=X&&X.L[q[2]],u=X?X.g0/X.n0:1,Lg=l&&l[0]>=100?W.lg*Math.log((l[1]+400*u)/(l[0]+400)/u):0,d=r[2],w=W.w;
  return w.e*Math.log(cl(q[3]||W.lam,1.2,6)/2.7)+w.d[Math.min(3,Math.abs(d))]+(d?w.f*q[4]*Math.sign(d):w.l*Math.abs(q[4]))+(r[3]?w.r:0)+Lg}
const mk=(B,r)=>r[4]!=null?r[4]:r[5]>1?P(B.o[0]+B.o[1]*H(1/r[5])):null;
export function ask(B,W,X,q,r){const L=r[0]-80,s=arch(W,X,q,r),k=mk(B,r),c=B.c,n=B.n;return k==null?P(n[0]+n[1]*L+n[2]*L*L+n[3]*s):P(c[0]+c[1]*L+c[2]*L*L+c[3]+(c[4]+c[5]*L)*H(k)+c[6]*s)}
export function train(Q,W,X){const xo=[],yo=[];for(const q of Q)for(const r of q[6])if(r[4]!=null&&r[5]>1){xo.push(H(1/r[5]));yo.push(H(r[4]))}
  const mx=xo.reduce((a,b)=>a+b,0)/xo.length,my=yo.reduce((a,b)=>a+b,0)/yo.length,sl=xo.reduce((s,x,i)=>s+(x-mx)*(yo[i]-my),0)/xo.reduce((s,x)=>s+(x-mx)**2,0),B={o:[rd(my-sl*mx),rd(sl)]},C=[],N=[],U=[],y=[];
  for(const q of Q)for(const r of q[6]){const L=r[0]-80,s=arch(W,X,q,r),k=mk(B,r),h=k==null?0:H(k);C.push([1,L,L*L,k==null?0:1,h,h*L,s]);N.push([1,L,L*L,s]);U.push([1,L,L*L]);y.push(q[5]>r[1]?1:0)}
  B.c=fit(C,y).map(rd);B.n=fit(N,y).map(rd);B.u=fit(U,y).map(rd);return B}
export const okB=B=>!!B&&[['c',7],['n',4],['u',3],['o',2]].every(([k,n])=>Array.isArray(B[k])&&B[k].length===n&&B[k].every(v=>Number.isFinite(v)&&Math.abs(v)<6));
// the largest change of an answer between two sets of numbers, in points of 100, over usual situations
export function jump(A,B,W){let z=0;for(const L of [0,3,6,10,14])for(const lam of [2,2.8,3.8])for(const d of [0,1,2])for(const o of [null,1.6,2,2.6,3.6]){const q=[0,0,-1,lam,.2,0],r=[80+L,0,d,0,null,o];z=Math.max(z,Math.abs(ask(A,W,null,q,r)-ask(B,W,null,q,r)))}for(const L of [0,5,10])z=Math.max(z,Math.abs(P(dot(A.u,[1,L,L*L]))-P(dot(B.u,[1,L,L*L]))));return 100*z}
const loss=(p,y)=>-Math.log(y?p:1-p);
// mean loss of one match over its minutes
export const mloss=(B,W,X,q)=>q[6].reduce((s,r)=>s+loss(cl(ask(B,W,X,q,r),.001,.999),q[5]>r[1]?1:0),0)/q[6].length;

export function lesson(X,W,Q,add,day){
  const B0={c:W.c,n:W.n,u:W.u,o:W.o},B=okB(X.B)?X.B:B0,Z=X.Z||(X.Z={n:0,s:0,q:0}),e={d:day,n:0,w:0,p:0};
  // the marks of the day: the first minute noted (80'-82') of every match, before anything is learned from it. The first lesson of all has no marks: those matches made the numbers of v587
  if(X.N)for(const q of add){const r=q[6][0];if(r[0]<=82){e.n++;e.w+=q[5]>r[1]?1:0;e.p+=ask(B,W,X,q,r)}const f=mloss(B0,W,X,q)-mloss(B,W,X,q);Z.n++;Z.s+=f;Z.q+=f*f}
  const t=Z.n>1?Z.s/Math.sqrt(Math.max(1e-12,Z.q-Z.s*Z.s/Z.n)):0,all=Q.concat(add),A=train(all,W,X);let use=B,why='';
  if(!okB(A))why='bad';else if(Z.n>=100&&t<-1.5){why='back';use=B0}else{const j=jump(B,A,W);if(j>3){why='jump';use={};for(const k of ['c','n','u','o'])use[k]=B[k].map((v,i)=>rd(v+(A[k][i]-v)*3/j))}else use=A;e.j=+Math.min(3,j).toFixed(1)}
  if(why)e.x=why;e.p=+e.p.toFixed(1);e.m=all.length;e.u=[+(100*P(B.u[0])).toFixed(1),+(100*P(use.u[0])).toFixed(1)];
  X.B=use;Z.s=+Z.s.toFixed(5);Z.q=+Z.q.toFixed(6);Z.t=+t.toFixed(2);X.N=[e,...(X.N||[])].slice(0,30);X.nk=day;return e}

export function readBR(html){const m=html.match(/\nconst BR=(\{.*\});\n/);if(!m)throw new Error('BR not found');return new Function('return '+m[1])()}
// every match of the files with a final score, not yet known
export function gather(DATA,known,from){const RD=path.join(DATA,'rec'),M={},PM={},S={},R={},J=f=>fs.readFileSync(path.join(RD,f),'utf8').split('\n'),F=fs.readdirSync(RD).sort();
  for(const f of F.filter(f=>/^results-/.test(f)&&f.slice(8,15)>=from.slice(0,7)))for(const l of J(f))if(l)try{const x=JSON.parse(l);if(x.ft&&x.ft[0]!=null&&x.ft[1]!=null&&(!x.st||['FT','AET','PEN'].includes(x.st)))R[x.id]=x}catch(e){}
  for(const f of F.filter(f=>/^\d{4}-/.test(f)&&f.slice(0,10)>=from))for(const l of J(f)){const s=l.includes('"k":"s"');if(!s&&!l.includes('"k":"m"')&&!l.includes('"k":"pm"')||s&&!l.includes('"st":"2H"'))continue;
    try{const x=JSON.parse(l);if(known.has(x.id)||!R[x.id])continue;if(x.k==='m')M[x.id]=x;else if(x.k==='pm'){if(x.mw&&x.mw[0]&&x.mw[2])PM[x.id]=x.mw}else if(x.m>=80)(S[x.id]=S[x.id]||[]).push(x)}catch(e){}}
  return Object.keys(S).filter(id=>M[id]).map(id=>matchRow(M[id],PM[id],R[id],S[id])).filter(Boolean).sort((a,b)=>a[1]-b[1])}

// v641: the zone starts at 20' now, so the rows count the minutes from 20' and live in new files: brain-rows20.jsonl (0-0) and brain-rows21.jsonl (one goal); exp.json: B5, N5, nk5 and B6, N6, nk6. The files and numbers of 30' stay as they were. What follows was written for 30'
// v596: the same lesson for the zone 30' to half-time at 0-0 (brain30 in index.html). bot-data/brain-rows30.jsonl: [id, kick-off, expectation, goal before half-time 0/1, [[minute from 30', price or null, shots on target of both teams up to 4]...]]
// exp.json: B3 = numbers in use {u,n,c}, N3 = the last nights, nk3 = last night done. A change of more than 3 points is blended, as at 80'
// v599: g = 1 learns from its own rows and those of 0-0 together, without the expectation (tested better); it is the same lesson with one goal in the score: brain-rows31.jsonl, B4, N4, nk4
export function row30(m,r,S,g=0){const lam=m.tot||(m.lH||0)+(m.lA||0)||2.8,seen=new Set(),A=[],ko=Date.parse(m.ko);for(const x of S.sort((a,b)=>a.t-b.t)){const L=x.m+(x.ex||0)-20;if(x.m<20||L>28||x.g[0]+x.g[1]!==g||seen.has(L))continue;seen.add(L);
    const z=x.os,ok=!(z&&(z[2]||z[0]!=null&&z[0]+z[1]!==g)),o=ok?Math.max(0,...(x.o1||[]).filter(q=>q[0]===g+.5).map(q=>q[1])):0,n=x.s?Math.min(4,(x.s.h.sot||0)+(x.s.a.sot||0)):1.5;A.push([L,o>1?o:null,n])}
  return A.length?[m.id,Math.round(ko/1e3),+lam.toFixed(2),r.ht[0]+r.ht[1]>g?1:0,A]:null}
const x30=(q,r)=>{const L=r[0],l=Math.log(cl(q[2],1.2,6)/2.7);return{u:[1,L,L*L],n:[1,L,L*L,l,r[2]],c:[1,L,L*L,r[1]?1:0,r[1]?H(1/r[1]):0,l,r[2]]}};
export const ask30=(B,q,r)=>{const x=x30(q,r);return r[1]?P(dot(B.c,x.c)):P(dot(B.n,x.n))};
export function train30(Q){const X={u:[],n:[],c:[]},y=[];for(const q of Q)for(const r of q[4]){const x=x30(q,r);for(const k in X)X[k].push(x[k]);y.push(q[3])}const B={};for(const k in X)B[k]=fit(X[k],y).map(rd);return B}
export const okB3=B=>!!B&&[['u',3],['n',5],['c',7]].every(([k,n])=>Array.isArray(B[k])&&B[k].length===n&&B[k].every(v=>Number.isFinite(v)&&Math.abs(v)<6));
export function lesson30(DATA,X,W,day,g=0){const kn='nk'+(5+g),kB='B'+(5+g),kN='N'+(5+g);if(X[kn]===day)return null;const f=path.join(DATA,'brain-rows2'+g+'.jsonl'),Q=fs.existsSync(f)?fs.readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[],known=new Set(Q.map(q=>q[0])),from=Q.length?zDay(Date.parse(X[kn]||day)-3*864e5):'2026-01-01',RD=path.join(DATA,'rec'),M={},S={},R={},J=n=>fs.readFileSync(path.join(RD,n),'utf8').split('\n'),F=fs.readdirSync(RD).sort();
  for(const n of F.filter(n=>/^results-/.test(n)&&n.slice(8,15)>=from.slice(0,7)))for(const l of J(n))if(l)try{const x=JSON.parse(l);if(x.ht&&x.ht[0]!=null&&x.ht[1]!=null)R[x.id]=x}catch(e){}
  for(const n of F.filter(n=>/^\d{4}-/.test(n)&&n.slice(0,10)>=from))for(const l of J(n)){const s=l.includes('"k":"s"');if(!s&&!l.includes('"k":"m"')||s&&!l.includes('"st":"1H"'))continue;try{const x=JSON.parse(l);if(known.has(x.id)||!R[x.id])continue;if(x.k==='m')M[x.id]=x;else if(x.m>=20)(S[x.id]=S[x.id]||[]).push(x)}catch(e){}}
  const add=Object.keys(S).filter(id=>M[id]).map(id=>row30(M[id],R[id],S[id],g)).filter(Boolean).sort((a,b)=>a[1]-b[1]),all=Q.concat(add);X[kn]=day;if(!add.length||all.length<200)return null;
  const B=okB3(X[kB])?X[kB]:W,e={d:day,n:0,w:0,p:0,m:all.length};if(X[kN])for(const q of add)if(q[4][0][0]<=2){e.n++;e.w+=q[3];e.p+=ask30(B,q,q[4][0])}e.p=+e.p.toFixed(1);
  const f0=path.join(DATA,'brain-rows20.jsonl'),A=train30(g&&fs.existsSync(f0)?all.concat(fs.readFileSync(f0,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))).map(q=>[q[0],q[1],2.7,q[3],q[4]]):all);let U=B;if(okB3(A)){let j=0;for(const L of [0,5,10,15,22])for(const lam of [2,2.8,3.8])for(const n of [0,1,2,4])for(const o of [null,1.5,1.9,2.4,3.5]){const q=[0,0,lam,0],r=[L,o,n];j=Math.max(j,100*Math.abs(ask30(B,q,r)-ask30(A,q,r)))}U={};for(const k of ['u','n','c'])U[k]=j>3?B[k].map((v,i)=>rd(v+(A[k][i]-v)*3/j)):A[k];e.j=+Math.min(3,j).toFixed(1)}
  X[kB]=U;X[kN]=[e,...(X[kN]||[])].slice(0,30);fs.appendFileSync(f,add.map(q=>JSON.stringify(q)).join('\n')+'\n');return e}

// v621: was the colour of the price graph right? The first open price at 80'-85' (30'-34' to half-time) with 8 minutes of path behind it, sorted blue / neutral / red with the app's own pxCalc and pxZ. Only counted for the notebook (EXP.C, pxLrn in index.html): no sign and no percent reads it
// v641: only 20'-29' to half-time now, in brain-rowsC2.jsonl, EXP.C2 = {20:.., N}, nkC2; the count of 80' and 30' stays in the old file
// bot-data/brain-rowsC.jsonl: [id, kick-off, zone, colour 0/1/2, goal 0/1, chance in the price]. exp.json: C = {80:[[n, goals, expected]x3], 30:.., N: last nights}, nkC = last night done
export function readPX(html){const g=(a,b)=>{const i=html.indexOf('\n'+a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error(a+' not found');return html.slice(i+1,j+b.length)};
  return new Function('R',g('const PXN=','];')+g('const PX1=','];')+g('const pxAt=',';\n')+'const pxRows=()=>R;'+g('function pxCalc(','\n  return x}')+';return h1=>pxCalc(null,h1)')}
export function colour(px,rows,z){const h1=z<45,hi=z===20?29:h1?34:85,N=rows.slice().sort((a,b)=>a[0]-b[0]);for(let i=0;i<N.length;i++){const p=N[i];if(p[0]<z)continue;if(p[0]>hi)return null;if(!p[2])continue;const x=px(N.slice(0,i+1))(h1);if(x&&x.e&&!x.lock&&x.span>=8)return{k:x.e.dv>.1?0:x.e.dv<-.1?2:1,g:p[1],p:Math.min(.97,1/(1.07*p[2]))}}return null}
export function priceRow(x){const h1=x.st==='1H',n=x.g[0]+x.g[1],z=x.os,ok=!(z&&(z[2]||z[0]!=null&&z[0]+z[1]!==n)),o=ok?Math.max(0,...((h1?x.o1:x.ov)||[]).filter(q=>q[0]===n+.5).map(q=>q[1])):0;return[x.m,n,o>1?o:0]}
export function third(){const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),day=nightKey(+(process.env.NIGHT_NOW||Date.now())),exF=path.join(DATA,'exp.json');if(!fs.existsSync(exF))return;const X=JSON.parse(fs.readFileSync(exF,'utf8'));if(X.v!==2||X.nkC2===day)return;
  const px=readPX(fs.readFileSync(path.join(ROOT,'index.html'),'utf8')),f=path.join(DATA,'brain-rowsC2.jsonl'),Q=fs.existsSync(f)?fs.readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[],known=new Set(Q.map(q=>q[0])),from=Q.length?zDay(Date.parse(X.nkC2||day)-3*864e5):'2026-01-01',RD=path.join(DATA,'rec'),K={},S={},R={},J=n=>fs.readFileSync(path.join(RD,n),'utf8').split('\n'),F=fs.readdirSync(RD).sort();
  for(const n of F.filter(n=>/^results-/.test(n)&&n.slice(8,15)>=from.slice(0,7)))for(const l of J(n))if(l)try{const x=JSON.parse(l);if(x.ft&&x.ft[0]!=null&&x.ft[1]!=null&&(!x.st||['FT','AET','PEN'].includes(x.st)))R[x.id]=x}catch(e){}
  for(const n of F.filter(n=>/^\d{4}-/.test(n)&&n.slice(0,10)>=from))for(const l of J(n)){if(!l.includes('"k":"s"')&&!l.includes('"k":"m"'))continue;try{const x=JSON.parse(l);if(known.has(x.id)||!R[x.id])continue;if(x.k==='m')K[x.id]=Math.round(Date.parse(x.ko)/1e3);else if(!x.ex&&x.st==='1H'&&x.m<=29){const s=S[x.id]=S[x.id]||{'1H':new Map(),'2H':new Map()},r=priceRow(x),o=s[x.st].get(x.m);if(!o||!o[2]||o[1]!==r[1])s[x.st].set(x.m,r)}}catch(e){}}
  const add=[];for(const id of Object.keys(S))if(K[id])for(const z of [20]){const h=R[id].ht;if(!h||h[0]==null)continue;const c=colour(px,[...S[id]['1H'].values()],z);if(c)add.push([+id,K[id],z,c.k,h[0]+h[1]>c.g?1:0,+c.p.toFixed(3)])}
  const sum=(A,z)=>[0,1,2].map(k=>{const B=A.filter(q=>q[2]===z&&q[3]===k);return[B.length,B.reduce((s,q)=>s+q[4],0),+B.reduce((s,q)=>s+q[5],0).toFixed(1)]}),all=Q.concat(add),N=X.C2&&X.C2.N||[];
  X.C2={20:sum(all,20),N:Q.length&&add.length?[{d:day,20:sum(add,20)},...N].slice(0,30):N};X.nkC2=day;if(add.length)fs.appendFileSync(f,add.map(q=>JSON.stringify(q)).join('\n')+'\n');fs.writeFileSync(exF,JSON.stringify(X));console.log('colours of the price',add.length,JSON.stringify(X.C2[20]))}

// v621 (user 29/12 22:51: «Θέλω να εκπαιδεύσεις τον εγκέφαλο ο οποίος μετά με τις γνώσεις του θα εκπαιδεύσει τα ρομπότ, τους δείκτες, το γράφημα απόδοσης και το τετράδιο»): the brain marks the signs of the three rules, each with numbers learned from the OTHER four fifths of the matches (five blocks in time), so it never judges a match it learned from.
// It agrees when its percent times the price is 1 or more. EXP.T = {d, r:[[rule, agrees [n, goals, sum of prices], does not [..]]..]}, shown by tcBox in index.html. It proposes, it never changes a rule: that needs the user's yes (analysis/brain-teacher/teach.mjs)
export function marks(Q,learn,sign){const A=Q.slice().sort((a,b)=>a[1]-b[1]),K=5,k=i=>Math.floor(i*K/A.length),o=[[0,0,0],[0,0,0]];for(let b=0;b<K;b++){const B=learn(A.filter((q,i)=>k(i)!==b));A.forEach((q,i)=>{if(k(i)!==b)return;const s=sign(B,q);if(!s)return;const c=o[s.p*s.o>=1?0:1];c[0]++;c[1]+=s.y;c[2]+=s.o})}for(const c of o)c[2]=+c[2].toFixed(2);return o}
export function fourth(){const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),day=nightKey(+(process.env.NIGHT_NOW||Date.now())),exF=path.join(DATA,'exp.json');if(!fs.existsSync(exF))return;const X=JSON.parse(fs.readFileSync(exF,'utf8'));if(X.v!==2||X.T2&&X.T2.d===day)return;
  const J=n=>{const f=path.join(DATA,n);return fs.existsSync(f)?fs.readFileSync(f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[]},b=J('brain-rows20.jsonl'),c=J('brain-rows21.jsonl');if(b.length<200||c.length<200)return;
  const s3=(ok,hi)=>(B,q)=>{const r=q[4].find(r=>r[1]&&r[1]<=hi&&ok(q,r));return r?{p:ask30(B,q,r),o:r[1],y:q[3]}:null};
  X.T2={d:day,r:[['20',...marks(b,train30,s3((q,r)=>r[0]<=14&&r[2]>=2,2))],['21',...marks(c,train30,s3((q,r)=>r[0]<=9&&r[2]>=4&&q[2]>=2.75,2.4))]]};fs.writeFileSync(exF,JSON.stringify(X));console.log('the brain on the robots',JSON.stringify(X.T2))}

function main(){try{second()}catch(e){console.log("lesson of 20' failed:",e.message)}try{if(/\nconst Z80=true;/.test(fs.readFileSync(path.join(ROOT,'index.html'),'utf8')))first()/* the zone of 80' is off since v641; its lesson picks up from its last night when it comes back */}finally{for(const[f,t]of[[third,'colours of the price'],[fourth,'the brain on the robots']])try{f()}catch(e){console.log(t,'failed:',e.message)}}}
function second(){const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),day=nightKey(+(process.env.NIGHT_NOW||Date.now())),exF=path.join(DATA,'exp.json');if(!fs.existsSync(exF))return;const X=JSON.parse(fs.readFileSync(exF,'utf8'));if(X.v!==2||X.nk5===day&&X.nk6===day)return;
  const H=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');for(const g of [0,1])try{const m=H.match(new RegExp('\\nconst B2'+g+'=(\\{.*\\});\\n'));if(!m)throw new Error('B2'+g+' not found');const e=lesson30(DATA,X,new Function('return '+m[1])(),day,g);console.log("night lesson 20'",g,JSON.stringify(e),JSON.stringify(X['B'+(5+g)]||null))}catch(e){console.log("lesson of 20' failed:",g,e.message)}fs.writeFileSync(exF,JSON.stringify(X))}
function first(){const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),now=+(process.env.NIGHT_NOW||Date.now()),day=nightKey(now),exF=path.join(DATA,'exp.json'),rwF=path.join(DATA,'brain-rows.jsonl');
  if(!fs.existsSync(exF))return;const X=JSON.parse(fs.readFileSync(exF,'utf8'));if(X.v!==2||X.nk===day)return;
  const Q=fs.existsSync(rwF)?fs.readFileSync(rwF,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l)):[];
  // four days back: a match that finished after the last lesson, or a night that was missed
  const from=Q.length?zDay(Date.parse(X.nk||day)-3*864e5):'2026-01-01',add=gather(DATA,new Set(Q.map(q=>q[0])),from);
  if(!add.length&&Q.length){X.nk=day;fs.writeFileSync(exF,JSON.stringify(X));console.log('night lesson: no new matches');return}
  if(Q.length+add.length<300){console.log('night lesson: too few matches');return}
  const e=lesson(X,readBR(fs.readFileSync(path.join(ROOT,'index.html'),'utf8')),Q,add,day);
  fs.appendFileSync(rwF,add.map(q=>JSON.stringify(q)).join('\n')+(add.length?'\n':''));fs.writeFileSync(exF,JSON.stringify(X));console.log('night lesson',JSON.stringify(e),JSON.stringify(X.B),JSON.stringify(X.Z))}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
