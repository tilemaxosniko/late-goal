// The only robot since 2026-12-28 (v573): one more goal from 85' to the end, added time included (v575).
// The rule itself is g85S() in index.html, so the robot and the sign on the phone can never differ. Virtual bets of 1 unit, one per match, no notifications.
// v579: it also notes, once for every match that reaches 85', what the brain (brain85 in index.html) says and what happened, so that the brain can be judged and fitted again: totals in r85.json (brS), every match in r85-brain.jsonl.
// API use: one call a minute for the live scores; odds only while a match is close to 85'. Nothing else is collected.
// Results: bot-data/r85.json (read by the app), own state: bot-data/r85-state.json. The files of the old robots (state.json, bets.json, rec/, hist/) are only kept, never written.
// The API key comes only from the API_FOOTBALL_KEY secret and is never written to disk.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

// Runs inside the app's own script (added in place of its start line), so it sees the app's functions and state.
async function step85(R){
  R.br=R.br||[];R.done=[];/* br: matches the brain has judged and are still being played or were just settled */
  const now=Date.now(),PLAY=['1H','HT','2H','ET','BT','P','INT','SUSP'],goals=f=>(f.goals.home||0)+(f.goals.away||0),score=f=>(f.goals.home||0)+'-'+(f.goals.away||0);
  await loadLeagues(false);
  const A=active(),all=await api('/fixtures?live=all'),live=all.filter(f=>A.has(f.league.id));
  S.live=live;sctUpd(live);
  const near=live.filter(f=>f.fixture.status.short==='2H'&&(f.fixture.status.elapsed||0)>=G8.a&&(f.fixture.status.elapsed||0)<=G8.b&&(!R.bets.some(b=>b.id===f.fixture.id)||!R.br.some(b=>b.id===f.fixture.id)));
  if(near.length){
    S.lodds={};S.lsc={};for(const x of await api('/odds/live')||[])loddsPut(x);S.lot=Date.now();
    for(const f of near){
      const id=f.fixture.id,x=R.bets.some(b=>b.id===id)?null:g85S(f,f.fixture.status.elapsed||0,goals(f)),go=x&&x.z==='go',fresh=!R.br.some(b=>b.id===id);
      if(!go&&!fresh)continue;
      // the expectation and the brain are only noted next to the bet, they do not decide
      try{await oddsFor(f);if(!(S.odds[f.fixture.id]||{}).tot)for(const t of [f.teams.home.id,f.teams.away.id])await teamStats(t,f.league.id,f.league.season)}catch(e){console.log('pre-match data failed',f.fixture.id,e.message)}
      const e=lamOf(f),y=brain85(f),r3=v=>v==null?null:+(+v).toFixed(3);
      if(fresh&&y)R.br.push({id,t:now,lg:f.league.id,m:y.m,ex:y.ex,g:goals(f),d:y.d,p:r3(y.p),u:r3(y.u),k:r3(y.mk),o:y.o,e:r3(y.lam),f:r3(y.ph),r:y.rd,y:null});
      if(go)R.bets.push({p:y?r3(y.p):null,id:f.fixture.id,t:Date.now(),h:f.teams.home.name,a:f.teams.away.name,lg:f.league.country+' · '+f.league.name,min:x.m,ex:f.fixture.status.extra||0,sc:score(f),line:x.ln,odd:x.o,e:e?+(+e).toFixed(2):null,res:null});
    }
  }
  // a win counts two minutes after the goal, because a goal can still be cancelled; at the final whistle the final score decides
  const open=R.bets.filter(b=>!b.res),wait=R.br.filter(b=>b.y==null),seen=new Map(all.map(f=>[f.fixture.id,f])),miss=[...new Set([...open,...wait].map(b=>b.id))].filter(id=>!seen.has(id));
  for(let i=0;i<miss.length;i+=20)for(const f of await api('/fixtures?ids='+miss.slice(i,i+20).join('-'))||[])seen.set(f.fixture.id,f);
  for(const b of open){const f=seen.get(b.id);if(!f)continue;const s=f.fixture.status.short,ft=f.score&&f.score.fulltime;
    const end=r=>{b.res=r;b.rt=now;b.fs=ft&&ft.home!=null?ft.home+'-'+ft.away:score(f);delete b.gt};
    if(['FT','AET','PEN'].includes(s)){end((ft&&ft.home!=null?ft.home+ft.away:goals(f))>b.line?'W':'L');continue}
    if(['CANC','ABD','AWD','WO','PST'].includes(s)){end('V');continue}
    if(!PLAY.includes(s))continue;
    if(goals(f)>b.line&&['2H','INT','SUSP'].includes(s)){if(!b.gt)b.gt=now;else if(now-b.gt>=120000)end('W')}else delete b.gt}
  // the brain is judged on the score of the 90 minutes
  for(const b of wait){const f=seen.get(b.id);if(!f)continue;const s=f.fixture.status.short,ft=f.score&&f.score.fulltime;
    if(['CANC','ABD','AWD','WO','PST'].includes(s)){b.y=-1;b.rt=now;continue}
    if(!['FT','AET','PEN'].includes(s))continue;
    b.y=(ft&&ft.home!=null?ft.home+ft.away:goals(f))>b.g?1:0;b.rt=now;const c=R.brS=R.brS||{n:0,w:0,p:0,u:0,b:[[0,0,0],[0,0,0],[0,0,0]]},q=c.b[b.p<.3?0:b.p<.4?1:2];
    c.n++;c.w+=b.y;c.p=+(c.p+b.p).toFixed(3);c.u=+(c.u+b.u).toFixed(3);q[0]++;q[1]+=b.y;q[2]=+(q[2]+b.p).toFixed(3);R.done.push(b)}
  // a settled match stays for a while, so that a late «2H» answer of the API cannot count it twice
  R.br=R.br.filter(b=>now-(b.rt||b.t)<(b.rt?36e5:864e5));
  return{live:live.length,near:near.length};
}

export function build85(html){
  const i=html.lastIndexOf('<script>\n{'),j=html.indexOf('</script>',i),tail='render();schedule();cycle(true);',src=html.slice(i+8,j);
  if(i<0||j<0||src.split(tail).length!==2)throw new Error('app trailer not found');
  return src.replace(tail,()=>'globalThis.__r85='+step85.toString()+';');
}

async function main(){
  const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),KEY=process.env.API_FOOTBALL_KEY||'';
  if(!KEY){console.log('API_FOOTBALL_KEY secret not set: nothing to do');return}
  fs.mkdirSync(DATA,{recursive:true});
  const stF=path.join(DATA,'r85-state.json'),outF=path.join(DATA,'r85.json');
  // an unreadable results file stops the run: starting from an empty list would wipe the history
  const R=fs.existsSync(outF)?JSON.parse(fs.readFileSync(outF,'utf8')):{v:1,since:Date.now(),updated:0,bets:[]};
  let store={};try{if(fs.existsSync(stF))store=JSON.parse(fs.readFileSync(stF,'utf8'))}catch(e){console.log('state unreadable, starting clean:',e.message)}
  store.key=JSON.stringify(KEY);
  const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const el=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?(()=>''):k==='then'?undefined:el,set:()=>true,apply:()=>el,construct:()=>el});
  const document={getElementById:()=>el,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el,body:el,addEventListener(){},visibilityState:'hidden'};
  // the app also loads its team lists from GitHub when it starts: the robot does not need them
  const apiOnly=(u,o)=>String(u).startsWith('https://v3.football.api-sports.io/')?fetch(u,o):Promise.reject(new Error('not used by the robot'));
  const ctx={console,fetch:apiOnly,Date,Math,JSON,URL,Promise,setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},localStorage,document,navigator:{},location:{hash:'',pathname:'/',search:''},history:{pushState(){},replaceState(){}},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),
    Notification:undefined,Intl,Number,String,Array,Object,Set,Map,RegExp,Error,parseFloat,parseInt,isNaN,isFinite,encodeURIComponent,structuredClone,__noBot:1};
  ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'model.js'),'utf8'),ctx);
  vm.runInContext(build85(fs.readFileSync(path.join(ROOT,'index.html'),'utf8')),ctx);
  const sig=()=>JSON.stringify([R.bets,R.br||[],R.brS||null]),before=sig();let info;
  try{info=await ctx.__r85(R)}finally{
    // bets that were already placed are saved even when a later call fails
    const done=R.done||[];delete R.done;if(done.length)fs.appendFileSync(path.join(DATA,'r85-brain.jsonl'),done.map(b=>JSON.stringify(b)).join('\n')+'\n');
    if(sig()!==before||(info&&Date.now()-R.updated>4*6e4)){if(info)R.updated=Date.now();fs.writeFileSync(outF,JSON.stringify(R))}
    const keep={};for(const k of ['leagues','odds','teams2','sct'])if(store[k]!=null)keep[k]=store[k];
    const txt=JSON.stringify(keep);if(!fs.existsSync(stF)||fs.readFileSync(stF,'utf8')!==txt)fs.writeFileSync(stF,txt)}
  const D=R.bets.filter(b=>b.res==='W'||b.res==='L');
  console.log(`85+ robot: live ${info.live}, near 85' ${info.near}, bets ${R.bets.length}, open ${R.bets.filter(b=>!b.res).length}, won ${D.filter(b=>b.res==='W').length} of ${D.length}`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
