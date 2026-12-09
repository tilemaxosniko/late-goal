// One-off: who scored first, per team, all non-cup leagues of the app, current season. Uses /fixtures?ids= (20 per call, events included).
import fs from 'node:fs';
const KEY=process.env.API_FOOTBALL_KEY; if(!KEY) throw new Error('no key');
const st=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const L=(typeof st.leagues==='string'?JSON.parse(st.leagues):st.leagues).list.filter(l=>!l.cup);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let calls=0;
async function api(p){for(let i=0;i<4;i++){calls++;await sleep(170);const r=await fetch('https://v3.football.api-sports.io'+p,{headers:{'x-apisports-key':KEY}});
  if(r.ok){const j=await r.json();if(j.errors&&Object.keys(j.errors).length&&!Array.isArray(j.errors)){console.log('err',p,JSON.stringify(j.errors));await sleep(3000);continue}return j.response}
  await sleep(3000)}return null}
const out=[];
for(const l of L){
  const fx=(await api(`/fixtures?league=${l.id}&season=${l.season}&status=FT-AET-PEN`)||[]).map(f=>f.fixture.id);
  for(let i=0;i<fx.length;i+=20){
    const r=await api(`/fixtures?ids=${fx.slice(i,i+20).join('-')}`)||[];
    for(const f of r){
      const goals=(f.events||[]).filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||'')).map(e=>({m:(e.time.elapsed||0)+((e.time.extra||0)/100),t:e.team?.id}));
      goals.sort((a,b)=>a.m-b.m);
      out.push({lg:l.id,lgn:`${l.country} · ${l.name}`,id:f.fixture.id,h:f.teams.home.id,hn:f.teams.home.name,a:f.teams.away.id,an:f.teams.away.name,
        ft:[f.goals.home,f.goals.away],ht:[f.score.halftime.home,f.score.halftime.away],first:goals.length?goals[0].t:0,fm:goals.length?goals[0].m:null,ng:goals.length});
    }
  }
  console.log(l.country,l.name,fx.length,'calls',calls);
}
fs.mkdirSync('out',{recursive:true});
fs.writeFileSync('out/first-goal.json',JSON.stringify({t:Date.now(),calls,matches:out}));
console.log('matches',out.length,'calls',calls);
