// Weekly (Monday) refresh of the "Top 300" list: teams with the most goals (scored + conceded) from 70' to the end, per match, this season.
// Source: API-Football /teams/statistics (goals per 15' bucket). 70'-75' = 6/15 of the 61'-75' bucket (estimate). Teams need >= 8 matches.
// Writes <DATA>/top300.json; the app and the robot read it from bot-data (fallback: top300.json in the repo).
import fs from 'node:fs';import path from 'node:path';
const KEY=process.env.API_FOOTBALL_KEY,DATA=process.argv[2]||'bot-data',ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
if(!KEY){console.log('API_FOOTBALL_KEY not set: nothing to do');process.exit(0)}
const API='https://v3.football.api-sports.io',sleep=ms=>new Promise(r=>setTimeout(r,ms));let calls=0;
async function api(p){for(let t=0;t<3;t++){try{calls++;const r=await fetch(API+p,{headers:{'x-apisports-key':KEY}});const j=await r.json();
  if(j.errors&&Object.keys(j.errors).length){console.log('api error',p,JSON.stringify(j.errors));await sleep(2000);continue}await sleep(150);return j.response}catch(e){console.log('fetch failed',p,e.message);await sleep(2000)}}return null}
const want=new Set(JSON.parse(fs.readFileSync(path.join(ROOT,'bot','top300-leagues.json'),'utf8')));
const L=await api('/leagues?current=true')||[];const lgs=[];
for(const x of L){const k=x.country.name+' · '+x.league.name;if(!want.has(k))continue;const s=(x.seasons||[]).find(z=>z.current);if(s)lgs.push({id:x.league.id,season:s.year,k,country:x.country.name})}
console.log('leagues matched',lgs.length,'of',want.size);
const n=v=>typeof v==='number'?v:0,late=m=>0.4*n(m?.['61-75']?.total)+n(m?.['76-90']?.total)+n(m?.['91-105']?.total);
const all=[];
for(const lg of lgs){const T=await api(`/teams?league=${lg.id}&season=${lg.season}`)||[];
  for(const t of T){const s=await api(`/teams/statistics?league=${lg.id}&season=${lg.season}&team=${t.team.id}`);if(!s)continue;
    const pl=n(s.fixtures?.played?.total);if(pl<8)continue;const f=late(s.goals?.for?.minute),a=late(s.goals?.against?.minute);
    all.push({id:t.team.id,n:t.team.name,c:lg.country,l:lg.k,pl,f:f/pl,a:a/pl,v:(f+a)/pl})}}
all.sort((x,y)=>y.v-x.v);
if(all.length<300){console.log('only',all.length,'teams: keeping the old list');process.exit(0)}
const out={season:String(lgs[0]?.season||''),made:new Date().toISOString().slice(0,10),src:"API-Football /teams/statistics, γκολ 70'-90'+ ανά ματς (σκόραρε+δέχτηκε)",n:all.length,
  teams:all.slice(0,300).map((t,i)=>[i+1,t.n,t.c,t.l,Math.round(t.v*100)/100,t.id])};
fs.writeFileSync(path.join(DATA,'top300.json'),JSON.stringify(out));
console.log('top300 written:',all.length,'teams ranked, calls',calls,'#1',out.teams[0][1],out.teams[0][4]);
