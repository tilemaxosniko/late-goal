// One-off: goals 70'-90'+ per team (scored/conceded) for all Sporttip leagues, current season, from API-Football /teams/statistics.
import fs from 'node:fs';
const KEY=process.env.API_FOOTBALL_KEY; if(!KEY) throw new Error('no key');
const st=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const L=(typeof st.leagues==='string'?JSON.parse(st.leagues):st.leagues).list.filter(l=>!l.cup&&(process.env.PART==='2'?!l.spt:l.spt));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let calls=0;
async function api(p){for(let i=0;i<4;i++){calls++;const r=await fetch('https://v3.football.api-sports.io'+p,{headers:{'x-apisports-key':KEY}});
  if(r.ok){const j=await r.json();if(j.errors&&Object.keys(j.errors).length&&!Array.isArray(j.errors)){console.log('err',p,JSON.stringify(j.errors));await sleep(3000);continue}return j.response}
  await sleep(3000)}return null}
const g=(o,b)=>(o&&o[b]&&o[b].total)||0;
const rows=[];
for(const l of L){
  const teams=await api(`/teams?league=${l.id}&season=${l.season}`)||[];
  for(const t of teams){
    await sleep(160);
    const s=await api(`/teams/statistics?league=${l.id}&season=${l.season}&team=${t.team.id}`);
    if(!s||!s.fixtures)continue;
    const n=s.fixtures.played.total||0; if(!n)continue;
    const mf=s.goals.for.minute||{},ma=s.goals.against.minute||{};
    rows.push({team:t.team.name,lg:`${l.country} · ${l.name}`,n,
      f76:g(mf,'76-90')+g(mf,'91-105'),a76:g(ma,'76-90')+g(ma,'91-105'),f61:g(mf,'61-75'),a61:g(ma,'61-75'),
      gf:s.goals.for.total.total||0,ga:s.goals.against.total.total||0});
  }
  console.log(l.country,l.name,teams.length,'calls',calls);
}
fs.mkdirSync('out',{recursive:true});
fs.writeFileSync(`out/team-late${process.env.PART==='2'?'2':''}.json`,JSON.stringify({t:Date.now(),calls,leagues:L.length,rows}));
console.log('teams',rows.length,'calls',calls);
