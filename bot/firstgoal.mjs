// Weekly (Monday) refresh of the "scores first" list: for every team of the app's 65 leagues, how often it scored the first goal this season,
// against how often it was expected to (Poisson from attack/defence of both teams, home/away league averages). sh = actual − expected,
// shrunk by n/(n+10) and used by the app (capped ±5 pts) only in «⚽ Πρώτο γκολ». Teams need >= 8 matches. Writes <DATA>/firstgoal.json.
import fs from 'node:fs';import path from 'node:path';
const KEY=process.env.API_FOOTBALL_KEY,DATA=process.argv[2]||'bot-data',ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
if(!KEY){console.log('API_FOOTBALL_KEY not set: nothing to do');process.exit(0)}
const API='https://v3.football.api-sports.io',sleep=ms=>new Promise(r=>setTimeout(r,ms));let calls=0;
async function api(p){for(let t=0;t<3;t++){try{calls++;const r=await fetch(API+p,{headers:{'x-apisports-key':KEY}});const j=await r.json();
  if(j.errors&&Object.keys(j.errors).length&&!Array.isArray(j.errors)){console.log('api error',p,JSON.stringify(j.errors));await sleep(2000);continue}await sleep(150);return j.response}catch(e){console.log('fetch failed',p,e.message);await sleep(2000)}}return null}
const want=new Set(JSON.parse(fs.readFileSync(path.join(ROOT,'bot','top300-leagues.json'),'utf8')));
const L=await api('/leagues?current=true')||[];const lgs=[];
for(const x of L){const k=x.country.name+' · '+x.league.name;if(!want.has(k))continue;const s=(x.seasons||[]).find(z=>z.current);if(s)lgs.push({id:x.league.id,season:s.year,k,country:x.country.name})}
console.log('leagues matched',lgs.length,'of',want.size);
const teams=[],LGS={},TOP=20; // TOP: how many leagues (by goals/match) get the 🔥N mark in the app
for(const lg of lgs){const ids=(await api(`/fixtures?league=${lg.id}&season=${lg.season}&status=FT-AET-PEN`)||[]).map(f=>f.fixture.id);const M=[];
  for(let i=0;i<ids.length;i+=20){for(const f of await api('/fixtures?ids='+ids.slice(i,i+20).join('-'))||[]){
    const g=(f.events||[]).filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||'')).map(e=>({m:(e.time.elapsed||0)+(e.time.extra||0)/100,t:e.team?.id})).sort((a,b)=>a.m-b.m);
    if(f.goals.home==null)continue;M.push({h:f.teams.home.id,hn:f.teams.home.name,a:f.teams.away.id,an:f.teams.away.name,ft:[f.goals.home,f.goals.away],first:g.length?g[0].t:0})}}
  if(!M.length)continue;if(M.length>=40&&lg.country!=='World')LGS[lg.id]=[+(M.reduce((x,m)=>x+m.ft[0]+m.ft[1],0)/M.length).toFixed(2),M.length];const n=M.length,hg=M.reduce((a,m)=>a+m.ft[0],0)/n,ag=M.reduce((a,m)=>a+m.ft[1],0)/n,av=(hg+ag)/2||1,S={};
  const get=(id,nm)=>S[id]||(S[id]={id,nm,p:0,gf:0,ga:0,M:[]});
  for(const m of M){const H=get(m.h,m.hn),A=get(m.a,m.an);H.p++;A.p++;H.gf+=m.ft[0];H.ga+=m.ft[1];A.gf+=m.ft[1];A.ga+=m.ft[0];H.M.push(m);A.M.push(m)}
  const at=x=>x.gf/x.p/av,df=x=>x.ga/x.p/av;
  for(const id in S){const s=S[id];if(s.p<8)continue;let f=0,e=0;
    for(const m of s.M){const home=m.h===s.id,o=S[home?m.a:m.h],lt=(home?hg:ag)*at(s)*df(o),lo=(home?ag:hg)*at(o)*df(s),tot=lt+lo;e+=tot>0?lt/tot*(1-Math.exp(-tot)):0;if(m.first===s.id)f++}
    const pct=f/s.p*100,exp=e/s.p*100;teams.push({id:s.id,n:s.nm,c:lg.country,lg:lg.id,pct,sh:(pct-exp)*s.p/(s.p+10)})}
  console.log(lg.k,n,'calls',calls)}
teams.sort((x,y)=>y.pct-x.pct||y.sh-x.sh);
if(teams.length<300){console.log('only',teams.length,'teams: keeping the old list');process.exit(0)}
const out={season:String(lgs[0]?.season||''),made:new Date().toISOString().slice(0,10),src:'API-Football, σειρά γκολ ανά ματς πρωταθλήματος· sh = πάνω από αναμενόμενο (συρρικνωμένο, μονάδες %)',n:teams.length,
  top:TOP,lgs:LGS,cols:['rank','id','name','country','league','sh','pct'],teams:teams.map((t,i)=>[i+1,t.id,t.n,t.c,t.lg,+t.sh.toFixed(1),+t.pct.toFixed(1)])};
fs.writeFileSync(path.join(DATA,'firstgoal.json'),JSON.stringify(out));console.log('teams',teams.length,'calls',calls);
