// Weekly (Monday) refresh of the «🇩🇪 German Fable 5.2» list: the 5 best-scoring teams of every league in the archive
// (<DATA>/hist, last 3 years). Goals for per match shrunk to the league average (K=15); only teams whose latest league is
// this one, with 20+ matches there and seen in the last 200 days. Writes <DATA>/top5.json {made,teams:["Country · League|Team"]} (per league in rank order: the app shows the rank).
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';
const KEY=process.env.API_FOOTBALL_KEY,DATA=process.argv[2]||'bot-data',HIST=path.join(DATA,'hist');
if(!KEY){console.log('API_FOOTBALL_KEY not set: nothing to do');process.exit(0)}
if(!fs.existsSync(HIST)){console.log('no archive: nothing to do');process.exit(0)}
let L=null;for(let t=0;t<3&&!L;t++){try{const j=await(await fetch('https://v3.football.api-sports.io/leagues?current=true',{headers:{'x-apisports-key':KEY}})).json();if(Array.isArray(j.response)&&j.response.length)L=j.response}catch(e){console.log('fetch failed',e.message)}if(!L)await new Promise(r=>setTimeout(r,3000))}
if(!L){console.log('no league names: keeping the old list');process.exit(0)}
const LN={};for(const x of L)LN[x.league.id]=x.country.name+' · '+x.league.name;
const now=Date.now()/1000,T0=now-3*365.25*86400,T={},LG={},K=15;let nm=0;
for(const f of fs.readdirSync(HIST).filter(f=>f.endsWith('.jsonl.gz'))){let txt='';try{txt=zlib.gunzipSync(fs.readFileSync(path.join(HIST,f))).toString('utf8')}catch(e){console.log('skip',f,e.message);continue}
  for(const l of txt.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l)}catch(_){continue}
    if(!m.ft||m.ft[0]==null||m.t<T0||!['FT','AET','PEN'].includes(m.st))continue;nm++;
    const hh=m.ht&&m.ht[0]!=null;const g=LG[m.lg]||(LG[m.lg]={n:0,g:0,n1:0,g1:0});g.n++;g.g+=m.ft[0]+m.ft[1];if(hh){g.n1++;g.g1+=m.ht[0]+m.ht[1]}const tl=T[m.lg]||(T[m.lg]={});
    [[m.h,m.hn,0],[m.a,m.an,1]].forEach(([id,name,s])=>{const x=tl[id]||(tl[id]={n:0,f:0,a:0,n1:0,f1:0,a1:0,last:0,nm:''});if(m.t>=x.last){x.nm=name;x.last=m.t}x.n++;x.f+=m.ft[s];x.a+=m.ft[1-s];if(hh){x.n1++;x.f1+=m.ht[s];x.a1+=m.ht[1-s]}})}}
const cur={};for(const lg in T)for(const id in T[lg]){if(!(id in cur)||T[lg][id].last>T[cur[id]][id].last)cur[id]=lg}
const teams=[],conc=[],k1=[]/* k1 (v283, user): the 5 teams of every league that concede the most in the 1st half → h1conc5.json */,h1=[]/* h1 (v281, user): the 5 teams of every league that score the most in the 1st half → h1top5.json */;let nl=0; // conc (v279, user): the 5 teams of every league that CONCEDE the most → conc5.json
for(const lg in T){if(!LN[lg])continue;const avg=LG[lg].g/LG[lg].n/2,avg1=LG[lg].n1?LG[lg].g1/LG[lg].n1/2:0,rows=[];
  for(const id in T[lg]){const x=T[lg][id];if(cur[id]!==lg||x.n<20||now-x.last>200*86400)continue;rows.push([(x.f+K*avg)/(x.n+K),x.nm,(x.a+K*avg)/(x.n+K),x.n1>=20?(x.f1+K*avg1)/(x.n1+K):-1,x.n1>=20?(x.a1+K*avg1)/(x.n1+K):-1])}
  rows.sort((a,b)=>b[0]-a[0]);if(rows.length){nl++;for(const r of rows.slice(0,5))teams.push(LN[lg]+'|'+r[1]);for(const r of rows.slice().sort((a,b)=>b[2]-a[2]).slice(0,5))conc.push(LN[lg]+'|'+r[1]);for(const r of rows.filter(r=>r[3]>=0).sort((a,b)=>b[3]-a[3]).slice(0,5))h1.push(LN[lg]+'|'+r[1]);for(const r of rows.filter(r=>r[4]>=0).sort((a,b)=>b[4]-a[4]).slice(0,5))k1.push(LN[lg]+'|'+r[1])}}
console.log('matches',nm,'leagues',nl,'teams',teams.length);
if(teams.length<200){console.log('too few teams: keeping the old list');process.exit(0)}
fs.writeFileSync(path.join(DATA,'top5.json'),JSON.stringify({made:new Date().toISOString().slice(0,10),n:nm,teams}));
fs.writeFileSync(path.join(DATA,'conc5.json'),JSON.stringify({made:new Date().toISOString().slice(0,10),n:nm,teams:conc}));
if(h1.length>=200)fs.writeFileSync(path.join(DATA,'h1top5.json'),JSON.stringify({made:new Date().toISOString().slice(0,10),n:nm,teams:h1}));
if(k1.length>=200)fs.writeFileSync(path.join(DATA,'h1conc5.json'),JSON.stringify({made:new Date().toISOString().slice(0,10),n:nm,teams:k1}));
