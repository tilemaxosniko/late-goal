// Historical match archive for training (API-Football). Collects every finished match of the Sporttip leagues
// (bot/top300-leagues.json) for the last 3 seasons + the current one: minute-by-minute events (goals, cards, subs, VAR),
// full-match team statistics and line-ups. Writes <DATA>/hist/<league>-<season>.jsonl.gz (one compact match per line).
// Resumable: past seasons already saved are skipped; the current season only fetches matches it does not have yet.
// Calls: 1 per league-season list + 1 per 20 matches (/fixtures?ids returns events+statistics+lineups).
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';
const KEY=process.env.API_FOOTBALL_KEY,DATA=process.argv[2]||'bot-data',ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
if(!KEY){console.log('API_FOOTBALL_KEY not set: nothing to do');process.exit(0)}
const MAX_CALLS=+(process.env.MAX_CALLS||9000),MAX_MIN=+(process.env.MAX_MIN||150),SEASONS=+(process.env.SEASONS||4),T0=Date.now();
const API='https://v3.football.api-sports.io',sleep=ms=>new Promise(r=>setTimeout(r,ms));let calls=0;
const out=()=>calls>=MAX_CALLS||(Date.now()-T0)/60000>MAX_MIN;
async function api(p){for(let t=0;t<4;t++){try{calls++;const r=await fetch(API+p,{headers:{'x-apisports-key':KEY}});const j=await r.json();
  if(j.errors&&Object.keys(j.errors).length){console.log('api error',p,JSON.stringify(j.errors));await sleep(3000*(t+1));continue}await sleep(140);return j.response}catch(e){console.log('fetch failed',p,e.message);await sleep(3000)}}return null}
const HD=path.join(DATA,'hist');fs.mkdirSync(HD,{recursive:true});
const load=f=>fs.existsSync(f)?zlib.gunzipSync(fs.readFileSync(f)).toString().split('\n').filter(Boolean):[];
const save=(f,L)=>fs.writeFileSync(f,zlib.gzipSync(L.join('\n')+'\n',{level:9}));
const want=new Set(JSON.parse(fs.readFileSync(path.join(ROOT,'bot','top300-leagues.json'),'utf8')));
const LL=await api('/leagues?current=true')||[];const jobs=[];
for(const x0 of LL){const k=x0.country.name+' · '+x0.league.name;if(!want.has(k))continue;const cur=(x0.seasons||[]).find(z=>z.current);if(!cur)continue;
  // ?current=true lists only the current season: fetch the league again for all its seasons
  const x=((await api('/leagues?id='+x0.league.id))||[])[0]||x0;
  const ss=(x.seasons||[]).filter(z=>z.year>cur.year-SEASONS&&z.year<=cur.year&&z.coverage?.fixtures?.events).sort((a,b)=>b.year-a.year);
  for(const s of ss)jobs.push({id:x.league.id,k,season:s.year,current:!!s.current,stats:!!s.coverage?.fixtures?.statistics_fixtures,lu:!!s.coverage?.fixtures?.lineups})}
console.log('leagues matched',new Set(jobs.map(j=>j.id)).size,'of',want.size,'· league-seasons',jobs.length);
// past seasons first (they never change), newest first
jobs.sort((a,b)=>(a.current-b.current)||(b.season-a.season));
const st=v=>{if(v==null)return null;if(typeof v==='string'){const n=parseFloat(v);return isFinite(n)?n:null}return v};
const SK={'Shots on Goal':'sot','Shots off Goal':'sof','Total Shots':'sh','Blocked Shots':'sb','Shots insidebox':'si','Shots outsidebox':'so','Fouls':'fo','Corner Kicks':'co','Offsides':'of','Ball Possession':'po','Yellow Cards':'yc','Red Cards':'rc','Goalkeeper Saves':'sv','Total passes':'pa','Passes accurate':'pac','expected_goals':'xg','goals_prevented':'gp'};
function compact(f){const h=f.teams.home.id,side=t=>t===h?0:1;
  const ev=(f.events||[]).map(e=>[e.time?.elapsed??null,e.time?.extra??null,side(e.team?.id),e.type,e.detail,e.player?.id??null,e.assist?.id??null]);
  const S=[{},{}];for(const t of f.statistics||[]){const o=S[side(t.team?.id)];for(const x of t.statistics||[]){const k=SK[x.type];if(k)o[k]=st(x.value)}}
  const LU=[null,null];for(const l of f.lineups||[]){LU[side(l.team?.id)]={fm:l.formation,xi:(l.startXI||[]).map(p=>[p.player?.id,p.player?.pos]),sb:(l.substitutes||[]).map(p=>[p.player?.id,p.player?.pos])}}
  const sc=f.score||{};
  return {id:f.fixture.id,t:f.fixture.timestamp,lg:f.league.id,s:f.league.season,r:f.league.round,ref:f.fixture.referee||null,v:f.fixture.venue?.id??null,
    h:h,a:f.teams.away.id,hn:f.teams.home.name,an:f.teams.away.name,st:f.fixture.status?.short,el:f.fixture.status?.elapsed??null,
    ht:[sc.halftime?.home??null,sc.halftime?.away??null],ft:[sc.fulltime?.home??null,sc.fulltime?.away??null],et:sc.extratime?.home!=null?[sc.extratime.home,sc.extratime.away]:null,
    ev,stat:S,lu:LU}}
let added=0,done=0;
for(const j of jobs){if(out())break;const f=path.join(HD,`${j.id}-${j.season}.jsonl.gz`);
  if(!j.current&&fs.existsSync(f)&&fs.existsSync(f+'.done'))continue;
  const have=new Set(load(f).map(l=>{try{return JSON.parse(l).id}catch(_){return null}}));
  const F=await api(`/fixtures?league=${j.id}&season=${j.season}`);if(!F)continue;
  const need=F.filter(x=>['FT','AET','PEN'].includes(x.fixture.status.short)&&!have.has(x.fixture.id)).map(x=>x.fixture.id);
  const L=load(f);let ok=true;
  for(let i=0;i<need.length;i+=20){if(out()){ok=false;break}const R=await api('/fixtures?ids='+need.slice(i,i+20).join('-'));if(!R){ok=false;continue}
    for(const x of R)if(['FT','AET','PEN'].includes(x.fixture.status.short)){L.push(JSON.stringify(compact(x)));added++}}
  if(L.length)save(f,L);
  if(ok&&!j.current)fs.writeFileSync(f+'.done',String(L.length));
  done++;console.log(`${j.k} ${j.season}: ${L.length} matches (+${need.length}) · calls ${calls}`)}
// index for the trainer
const idx={made:new Date().toISOString(),files:{}};for(const n of fs.readdirSync(HD).filter(x=>x.endsWith('.jsonl.gz'))){const d=n+'.done';idx.files[n]={done:fs.existsSync(path.join(HD,d))}}
fs.writeFileSync(path.join(HD,'index.json'),JSON.stringify(idx));
console.log(`history: ${done}/${jobs.length} league-seasons this run, +${added} matches, calls ${calls}, ${Math.round((Date.now()-T0)/60000)} min${out()?' (stopped at budget, continues next run)':''}`);
