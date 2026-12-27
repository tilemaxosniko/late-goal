// Weekly (Monday) remeasure of the rates shown in «Βίβλος» (user yes 2026-12-26: rates and match counts refresh alone; the LIMITS change only with the user's yes).
// Counts every finished match of the recorder (<DATA>/rec/<Zurich date>.jsonl + results-YYYY-MM.jsonl) once and adds it to the counts measured up to 25/12 (SEED).
// Hunter targets come from the live record of the robot (bets.json hunt.Z). Writes <DATA>/bib.json {v,made,days:{date:{key:[goals,matches]}},R:{key:[goals,matches]}}.
import fs from 'node:fs';import path from 'node:path';
const DATA=process.argv[2]||'bot-data',ALL=process.argv.includes('--all'),FROM=ALL?'2026-12-08':'2026-12-26';
/* counts of 8-25/12: targets from the replay of 25/12, p0 = high percent without a sign, from the replay too; the rest with this same file (--all). st3/st2/st1 (stars) had no counts kept, they start from zero */
const SEED={t65:[91,108],t75:[85,118],t80:[51,84],t46b:[89,120],p0:[22,43],u65:[606,920],u75:[489,911],u46b:[457,907],e315:[213,284],s1:[101,161],w2:[42,82],s2:[322,467],wc:[86,151],s0:[59,114],wt:[44,68],e26:[80,136],d3:[84,111],hf:[19,23]};
const J=f=>{try{return JSON.parse(fs.readFileSync(path.join(DATA,f),'utf8'))}catch(_){return null}};
const lines=f=>{try{return fs.readFileSync(path.join(DATA,'rec',f),'utf8').split('\n').map(l=>{try{return JSON.parse(l)}catch(_){return null}}).filter(Boolean)}catch(_){return[]}};
const two=(x,k)=>{const s=x.s||{},a=s.h&&s.h[k],b=s.a&&s.a[k];return a==null||b==null?null:a+b},has=x=>two(x,'sh')!=null||two(x,'sot')!=null;
export function dayCount(rows,RS){
  const M={},S={},P={},C={},add=(k,w)=>{const c=C[k]||(C[k]=[0,0]);if(w)c[0]++;c[1]++};
  for(const x of rows){if(x.k==='m')M[x.id]=x;else if(x.k==='s')(S[x.id]=S[x.id]||[]).push(x);else if(x.k==='pm'&&x.mw&&x.mw[0]&&x.mw[2])P[x.id]=x.mw}
  for(const id in S){const r=RS[id],m=M[id];if(!r||!r.ft||r.ft[0]==null||r.ft[1]==null)continue;
    const v=S[id].sort((a,b)=>a.t-b.t),h2=v.filter(x=>x.st==='2H'),a=h2.find(x=>x.m>=65&&x.m<=67);if(!a)continue;
    const g=a.g[0]+a.g[1],w=r.ft[0]+r.ft[1]>g,df=Math.abs(a.g[0]-a.g[1]);add('u65',w);
    {const q=h2.find(x=>x.m>=75&&x.m<=77),k=h2.find(x=>x.m>=46&&x.m<=50);if(q)add('u75',r.ft[0]+r.ft[1]>q.g[0]+q.g[1]);if(k)add('u46b',r.ft[0]+r.ft[1]>k.g[0]+k.g[1]+1)}
    if(m&&m.lH!=null&&m.lA!=null){const e=m.lH+m.lA;if(e>=3.15)add('e315',w);if(e<2.6)add('e26',w)}
    if(df>=3)add('d3',w);
    const mw=P[id];if(mw&&Math.min(mw[0],mw[2])<=1.3&&(mw[0]<=mw[2]?a.g[0]-a.g[1]:a.g[1]-a.g[0])<=0)add('hf',w);
    /* the stars: every hunter target of the three late zones, by its percent */
    for(const z of[65,75,80]){const q=h2.find(x=>x.m>=z&&x.m<=z+2);if(q&&q.gc!=null&&q.gb!=null&&q.gc>=.5&&q.gc-q.gb>=.0599)add(q.gc>=.75?'st3':q.gc>=.65?'st2':'st1',r.ft[0]+r.ft[1]>q.g[0]+q.g[1])}
    /* the four signs of rep60 (index.html): since 45' and in the last 15 minutes, read at the last row up to the 65th minute */
    const H=h2.filter(has),c=H.filter(x=>x.m>=58&&x.m<=65).pop();if(!c)continue;
    const b=v.filter(x=>x.st!=='2H'&&x.m>=43&&has(x)).pop()||H[0],p=H.filter(x=>x.m<=c.m-15).pop()||b,d=(k,o)=>two(c,k)==null?null:Math.max(0,two(c,k)-(two(o,k)||0));
    const sh=d('sh',b),so=d('sot',b),xg=two(c,'xg')!=null&&two(p,'xg')!=null?two(c,'xg')-two(p,'xg'):null,ps=c.s.h.pos,ct=two(c,'cor');
    const up=[sh>=6,so>=2,xg!=null?xg>=.2:(d('box',p)||0)>=2,ps!=null&&Math.abs(ps-50)>=14].filter(Boolean).length;
    add(up>=2?'s2':up?'s1':'s0',w);
    if(!up&&a.gc!=null&&(a.gc>=.65||(a.gc>=.6&&a.gc-(a.gb==null?a.gc:a.gb)>=.0599)))add('p0',w);
    if(sh!=null&&sh<=2)add('w2',w);else if(so===0)add('wt',w);
    if(ct!=null&&ct<=4)add('wc',w)}
  return C}
const old=J('bib.json'),days=(old&&old.v===1&&!ALL&&old.days)||{},RS={},today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'});
let F=[];try{F=fs.readdirSync(path.join(DATA,'rec'))}catch(_){}
for(const f of F.filter(f=>/^results-/.test(f)))for(const x of lines(f))if(x.ft)RS[x.id]=x;
/* the last 3 stored days are counted again: a late result may have come in; older days stay as they were, their files may be gone */
const fresh=Object.keys(days).sort().slice(-3);
for(const f of F.filter(f=>/^\d{4}-\d\d-\d\d\.jsonl$/.test(f)).sort()){const d=f.slice(0,10);if(d<FROM||d>=today||(days[d]&&!fresh.includes(d)))continue;const C=dayCount(lines(f),RS);if(Object.keys(C).length)days[d]=C}
const R={};const plus=(k,c)=>{const r=R[k]||(R[k]=[0,0]);r[0]+=c[0];r[1]+=c[1]};
if(!ALL)for(const k in SEED)plus(k,SEED[k]);
for(const d in days)for(const k in days[d])plus(k,days[d][k]);
const Z=((J('bets.json')||{}).hunt||{}).Z||{};if(!ALL)for(const k of['65','75','80','46b'])if(Z[k])plus('t'+k,[Z[k][3]||0,Z[k][2]||0]);
if(!Object.keys(days).length){console.log('no recorder days: nothing to do');process.exit(0)}
for(const k in R)if(!(R[k][0]>=0&&R[k][1]>=R[k][0])){console.log('bad count',k,R[k],'keeping the old file');process.exit(1)}
fs.writeFileSync(path.join(DATA,'bib.json'),JSON.stringify({v:1,made:today,n:Object.keys(days).length,days,R}));
console.log('bib',Object.keys(days).length,'days',JSON.stringify(R));
