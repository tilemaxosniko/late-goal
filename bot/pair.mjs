// v658 (user 31/12 14:26, 14:27: «Θέλω να βρεις έναν τρόπο να αξιολογείς τα ζευγάρια στο match … στο ημίχρονο»): first-half goals for and against of every team, its last 20 matches in any competition we follow → bot-data/h1pair.json.
// The app (prOf in index.html) reads it and says «ανοιχτό» or «κλειστό ματς». Display only, no rule uses it.
// bot.yml calls it at the start of every run; it works once a night, after 23:30 Zurich time, without API calls: it adds the matches that the collector saw finish (bot-data/rec/). The first night starts from h1pair.json of the repository.
//   node bot/pair.mjs            the nightly step
//   node bot/pair.mjs seed HIST  builds h1pair.json of the repository again from the archive (folder of *.jsonl.gz) and bot-data/rec
// Format: {made, T:{team id: "1021…"} two digits a match (scored, conceded by half-time), oldest first, A:{league id:[matches, goals by half-time]}, D:[[match id, day]] the matches of the last 12 days, so none counts twice}
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';import {nightKey,zDay} from './night.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),N=20;
export function add(X,m){const seen=X._||(X._=new Set(X.D.map(d=>d[0])));if(seen.has(m.id))return 0;seen.add(m.id);X.D.push([m.id,zDay(m.t*1e3)]);const g=m.ht.map(v=>Math.min(9,v));[[m.h,g[0],g[1]],[m.a,g[1],g[0]]].forEach(([t,f,c])=>{X.T[t]=((X.T[t]||'')+f+c).slice(-2*N)});const L=X.A[m.lg]||(X.A[m.lg]=[0,0]);L[0]++;L[1]+=m.ht[0]+m.ht[1];return 1}
// finished matches of the collector that kicked off from day `from` on
export function recs(DATA,from){const RD=path.join(DATA,'rec'),K={},R={};if(!fs.existsSync(RD))return[];const F=fs.readdirSync(RD).sort(),J=n=>fs.readFileSync(path.join(RD,n),'utf8').split('\n');
  for(const n of F.filter(n=>/^results-/.test(n)&&n.slice(8,15)>=from.slice(0,7)))for(const l of J(n))if(l)try{const x=JSON.parse(l);if(x.ht&&x.ht[0]!=null&&x.ht[1]!=null&&['FT','AET','PEN'].includes(x.st))R[x.id]=x.ht}catch(e){}
  for(const n of F.filter(n=>/^\d{4}-/.test(n)&&n.slice(0,10)>=from))for(const l of J(n))if(l.includes('"k":"m"'))try{const x=JSON.parse(l);if(R[x.id]&&x.h&&x.a)K[x.id]={id:x.id,t:Math.round(Date.parse(x.ko)/1e3),lg:x.lg,h:x.h[0],a:x.a[0],ht:R[x.id]}}catch(e){}
  return Object.values(K).filter(m=>m.t>0).sort((a,b)=>a.t-b.t||a.id-b.id)}
export function done(X,day){delete X._;const old=zDay(Date.parse(day)-12*864e5);X.D=X.D.filter(d=>d[1]>=old);X.made=day;return X}
function main(){const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),day=nightKey(+(process.env.NIGHT_NOW||Date.now())),f=path.join(DATA,'h1pair.json'),seedF=path.join(ROOT,'h1pair.json');
  if(process.argv[2]==='seed'){const X={made:'',T:{},A:{},D:[]},M=[],H=process.argv[3];for(const n of fs.readdirSync(H).filter(n=>n.endsWith('.jsonl.gz')))for(const l of zlib.gunzipSync(fs.readFileSync(path.join(H,n))).toString('utf8').split('\n')){if(!l)continue;try{const x=JSON.parse(l);if(x.ht&&x.ht[0]!=null&&x.ht[1]!=null)M.push(x)}catch(e){}}
    M.sort((a,b)=>a.t-b.t||a.id-b.id);const last={};for(const m of M){add(X,m);last[m.h]=last[m.a]=m.t}const r=recs(DATA,zDay(M[M.length-1].t*1e3-12*864e5));let k=0;for(const m of r){k+=add(X,m);last[m.h]=last[m.a]=m.t}
    /* teams without a match for a year are left out */const now=Date.now()/1e3;for(const t in X.T)if(now-last[t]>365*86400||X.T[t].length<16)delete X.T[t];fs.writeFileSync(seedF,JSON.stringify(done(X,day)));console.log('seed',M.length,'+',k,'matches',Object.keys(X.T).length,'teams');return}
  const X=JSON.parse(fs.readFileSync(fs.existsSync(f)?f:seedF,'utf8'));if(fs.existsSync(f)&&X.made>=day)return;let k=0;for(const m of recs(DATA,zDay(Date.parse(X.made)-4*864e5)))k+=add(X,m);fs.writeFileSync(f,JSON.stringify(done(X,day)));console.log('pairs: matches added',k,'teams',Object.keys(X.T).length)}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
