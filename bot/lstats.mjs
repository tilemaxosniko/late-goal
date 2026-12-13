import fs from 'node:fs';import path from 'node:path';
// v195 (user yes 2026-12-13): 📊 live-stats probability for 65'-80' robot bets, from recorder rows (same features as train.mjs liveStats),
// coefficients = ai-model.json live.coef. Cached per bet id in C (store.lsc). Shadow strategy only.
export function lsFill(DATA,bets,L,C){for(const b of bets)if(b.ls===undefined&&C[b.id]!==undefined)b.ls=C[b.id];if(!L||!L.coef)return 0;const RD=path.join(DATA,'rec');if(!fs.existsSync(RD))return 0;
  const need=bets.filter(b=>b.ls===undefined);if(!need.length)return 0;const ids=new Set(need.filter(b=>b.fid).map(b=>String(b.fid)));const nm={};
  const day=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'});const days=new Set(need.map(b=>day(b.t)));const by={};
  for(const d of days){const f=path.join(RD,d+'.jsonl');if(!fs.existsSync(f))continue;for(const l of fs.readFileSync(f,'utf8').split('\n')){if(!l)continue;if(l.indexOf('"k":"m"')>=0){try{const r=JSON.parse(l);nm[r.h[1]+'|'+r.a[1]]=r.id}catch(_){}continue}if(l.indexOf('"k":"s"')<0)continue;let r;try{r=JSON.parse(l)}catch(_){continue}(by[r.id]=by[r.id]||[]).push(r)}}
  const cl=p=>Math.log(-Math.log(1-Math.min(0.99999,Math.max(1e-5,p)))),inv=e=>1-Math.exp(-Math.exp(Math.max(-8,Math.min(3,e))));let n=0;
  for(const b of need){const fid=b.fid||nm[b.h+'|'+b.a];const R=(by[fid]||[]).filter(r=>r.t<=b.t+90e3).sort((x,y)=>x.t-y.t);const r=R.filter(x=>x.s&&x.s.h&&x.s.a).pop();
    if(!r||r.pr==null){if(Date.now()-b.t>36e5)b.ls=null;continue}const m=r.m||0;if(m<20){b.ls=null;continue}
    const T=(o,f)=>(+o.h[f]||0)+(+o.a[f]||0),q=90/m;const old=R.filter(x=>x.s&&x.s.h&&(x.m||0)<=m-10&&(x.m||0)>=m-14&&x.st===r.st).pop();
    const pres=old?Math.log((Math.max(0,T(r.s,'sh')+T(r.s,'cor')-T(old.s,'sh')-T(old.s,'cor'))+1)/((T(r.s,'sh')+T(r.s,'cor'))*10/m+1)):0;
    const xg=r.s.h.xg!=null&&r.s.a.xg!=null?Math.log((T(r.s,'xg')*q+0.3)/2.9):0;
    const x=[1,Math.log((T(r.s,'sh')*q+3)/27.5),Math.log((T(r.s,'sot')*q+1.5)/9.8),Math.log((T(r.s,'cor')*q+2)/12.3),xg,r.s.h.xg!=null?1:0,pres,old?1:0,((r.rc||[])[0]||0)+((r.rc||[])[1]||0)>0?1:0];
    // bet's own P(goal to end) as offset (same quantity the model was trained on: recorder pr)
    b.ls=+inv(cl(r.pr)+x.reduce((a,v,i)=>a+v*L.coef[i],0)).toFixed(4);n++}
  for(const b of bets)if(b.ls!==undefined)C[b.id]=b.ls;
  return n}
