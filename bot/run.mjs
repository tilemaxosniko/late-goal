// Virtual betting robot (GitHub Actions). Runs the app's own code (index.html + model.js) in a sandbox,
// with a separate virtual bankroll, "Έξυπνο ποντάρισμα" (¼ Kelly, cap 3%), and the app's rules (suggest()).
// State (bot's own "localStorage") lives in bot-data/state.json; public results in bot-data/bets.json.
// The API key comes ONLY from the API_FOOTBALL_KEY secret and is never written to disk.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {zone6,summary as sum6,summary9,summary10,summary11,summary12,summary13} from './pg2h.mjs';import {zone7,summary7,zone8,summary8} from './gem.mjs';import {lsFill} from './lstats.mjs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data');
const KEY=process.env.API_FOOTBALL_KEY||'';const DAYS=+(process.env.BOT_DAYS||7);
if(!KEY){console.log('API_FOOTBALL_KEY secret not set yet: nothing to do');process.exit(0)}
fs.mkdirSync(DATA,{recursive:true});
const stF=path.join(DATA,'state.json');const store=fs.existsSync(stF)?JSON.parse(fs.readFileSync(stF,'utf8')):{};
const meta=store.__meta?JSON.parse(store.__meta):{start:Date.now()};
// virtual bankroll settings: Kelly, own €100
store.bk=JSON.stringify(Object.assign({start:100,flat:1,kf:0.25,cap:3,maxDay:5,stopDay:10,floor:70,minOdd:1.4,maxOdd:4,maxMin:90,recT:1},store.bk?JSON.parse(store.bk):{},{mode:'kelly',kf:0.25,cap:10,maxDay:100,stopDay:1e9,floor:0,minOdd:1.01}));
try{const f1=path.join(DATA,'firstgoal.json');store.fgl=fs.readFileSync(fs.existsSync(f1)?f1:path.join(ROOT,'firstgoal.json'),'utf8')}catch(e){console.log('firstgoal load failed',e.message)}
try{const f2=path.join(DATA,'o15h2.json');store.h2l=fs.readFileSync(fs.existsSync(f2)?f2:path.join(ROOT,'o15h2.json'),'utf8')}catch(e){console.log('o15h2 load failed',e.message)} // v242: pulse index uses the 2H Over 1.5 list
store.bkRec='1';store.bkM90='1';store.bkHK='1';store.bkMix='1';store.key=JSON.stringify(KEY);
const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
const el=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?(()=>''):k==='then'?undefined:el,set:()=>true,apply:()=>el,construct:()=>el});
const document={getElementById:()=>el,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el,body:el,addEventListener(){},visibilityState:'hidden'};
const ctx={console,fetch,Date,Math,JSON,URL,Promise,setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},localStorage,document,
  navigator:{},location:{hash:'',pathname:'/',search:''},history:{pushState(){},replaceState(){}},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),
  Notification:undefined,Intl,Number,String,Array,Object,Set,Map,RegExp,Error,parseFloat,parseInt,isNaN,isFinite,encodeURIComponent,structuredClone};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
try{const g0=path.join(DATA,'top5.json');ctx.__g5=new Set(JSON.parse(fs.readFileSync(fs.existsSync(g0)?g0:path.join(ROOT,'top5.json'),'utf8')).teams)}catch(e){console.log('top5 (Lucia) load failed',e.message)} // v248
try{const g0=path.join(DATA,'top300.json');ctx.__t3=new Set(JSON.parse(fs.readFileSync(fs.existsSync(g0)?g0:path.join(ROOT,'top300.json'),'utf8')).teams.map(t=>t[2]+'|'+t[1]))}catch(e){console.log('top300 (Niko CHF) load failed',e.message)} // v253
vm.runInContext(fs.readFileSync(path.join(ROOT,'model.js'),'utf8'),ctx);
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const i=html.lastIndexOf('<script>\n{'),j=html.indexOf('</script>',i);let src=html.slice(i+8,j);
const tail='render();schedule();cycle(true);';if(!src.includes(tail))throw new Error('app trailer not found');
src=src.replace(tail,`globalThis.__bot=async(open)=>{globalThis.NG_MIN=1.01;const open2=globalThis.open2;
  await loadLeagues(false);await refreshLive();
  /* v181 📐 estimated odds (user, 2026-12-12): when API-Football has no Over line, robots may use an estimate.
     Source 1 'mk': last real Over .5 line seen for this match (LS lov) → remaining-goals rate, scaled to the minutes left. Source 2 'md': model predictRest. */
  const LOV=LS.get('lov',{}),nowL=Date.now(),remM=m=>m<=45?(48-m)+48:Math.max(3,93-m),pois=(lam,n)=>{let p=Math.exp(-lam),c=p;for(let k=1;k<n;k++){p*=lam/k;c+=p}return Math.max(0,1-c)};
  for(const fx of S.live){const id=fx.fixture.id,st=fx.fixture.status;if(!['1H','2H'].includes(st.short)||!oddsOk(fx))continue;const od=S.lodds[id];if(!od)continue;const g0=(fx.goals.home||0)+(fx.goals.away||0),L=[];
    for(const bt of od){const n=String(bt.name||'');if(!/over.?under/i.test(n)||/(1st|first|2nd|second) *half|team|home|away|corner|card|asian|handicap/i.test(n))continue;for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=parseFloat(v.handicap!=null&&v.handicap!==''?v.handicap:String(v.value).replace(/[^0-9.]/g,''));const o=parseFloat(v.odd);if(o>1&&Math.abs(hc%1-0.5)<0.01&&hc>g0)L.push([hc,o])}}
    if(L.length){L.sort((a,b)=>Math.abs(a[1]-2)-Math.abs(b[1]-2));LOV[id]={t:nowL,m:st.elapsed||0,g:g0,l:L[0]}}}
  for(const k in LOV)if(nowL-LOV[k].t>4*36e5)delete LOV[k];LS.set('lov',LOV);
  globalThis.__est=function(fx,m){const id=fx.fixture.id,g=(fx.goals.home||0)+(fx.goals.away||0),c=(S.sct||{})[id];if(c&&c.t&&Date.now()-c.t<120000)return null;const q=LOV[id];
    if(q&&q.l&&q.g<=g&&m-q.m<=30){const n=Math.round(q.l[0]-q.g+0.5),p0=Math.min(0.97,Math.max(0.03,1/(q.l[1]*1.05)));let lo=0.001,hi=8;for(let i=0;i<50;i++){const md=(lo+hi)/2;if(pois(md,n)<p0)lo=md;else hi=md}
      return{lam:+(lo*remM(m)/remM(q.m)).toFixed(4),src:'mk',m0:q.m}}
    try{const pr=predictRest(fx);if(pr>0&&pr<1)return{lam:+(-Math.log(1-pr)).toFixed(4),src:'md'}}catch(_){}return null};try{await legFetch(S.live)}catch(_){}try{await coachFetch(S.live)}catch(_){}try{await sqFetch(S.live)}catch(_){}try{await h2lFetch(S.live.filter(f=>f.fixture.status.short==='2H'))}catch(_){}const placed=[];
  // v236 (user): stake of a bet without value follows the match's attacking intensity over the last 15′ («Ζωντανό ή ψόφιο» index): dead or no stats 1%, warm 2%, hot 3% of the bank
  globalThis.aggOf=(fx,W)=>{try{const q=pulse15(fx,W);if(q&&!q.wait)return{ag:q.lvl===2?3:q.lvl===1?2:1,pu:q.idx}}catch(_){}return{ag:1,pu:null}};
  if(open)for(const fx of S.live){let v;try{v=valueOf(fx)}catch(_){continue}if(!v)continue;const st=fx.fixture.status,el=st.elapsed||0;if(st.short!=='2H'||el<65||el>69)continue;const AG=aggOf(fx);/* v248 Lucia (user): only with pulse index 50+ (last 15′, needs live stats) and at least one team in its league's top-5 scoring list */{const gk=fx.league.country+' · '+fx.league.name;if(!(AG.pu!=null&&AG.pu>=50)||!globalThis.__g5||!(__g5.has(gk+'|'+fx.teams.home.name)||__g5.has(gk+'|'+fx.teams.away.name)))continue}AG.ag=AG.pu>=65?10:5;/* user: stake 5% (index 50-64) or 10% (65+) of the bank */const s=suggest(fx,v);let nv=0,okv=s.ok;
    // v236 (user, 2026-12-13 «χωρίς value παντού»): value no longer decides. Without value ≥ minEdge the bet is still placed, stake by attacking intensity (nv:1). All other rules stay (suspicious odd, max odd, one per match, day limit)
    if(!s.ok){if(s.sus||!s.why||!s.why.length||s.why.some(w=>!/πλεονέκτημα κάτω/.test(w)))continue;const Bk=bank();let q=Math.max(0.5,Math.round(Bk*AG.ag/100*2)/2);q=Math.min(q,Math.max(0,Math.floor((Bk-openStake())*2)/2));if(!(q>0))continue;s.stake=q;nv=1}
    if(okv){const Bk=bank();let q=Math.max(0.5,Math.round(Bk*AG.ag/100*2)/2);q=Math.min(q,Math.max(0,Math.floor((Bk-openStake())*2)/2));if(!(q>0))continue;s.stake=q} // value bets too: stake only from intensity (user 23:16)
    const b={id:Date.now()+placed.length,nv:nv||undefined,ag:AG.ag,pu:AG.pu,t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,line:+v.line,odd:v.odd,stake:s.stake,p:v.p,edge:v.edge,min:st.short==='HT'?45:(st.elapsed||0),sc:(fx.goals.home??0)+'-'+(fx.goals.away??0),res:null,ri:(()=>{try{const q=realIdx(fx);return q&&q.P!=null?+q.P:null}catch(_){return null}})(),sg:(()=>{try{const q=signals(fx);return q?q.sc:null}catch(_){return null}})(),ai:(()=>{try{const q=aiP(fx);return q?+q.P.toFixed(4):null}catch(_){return null}})()};
    BETS.push(b);placed.push(b)}
  bkSave();try{await settleBets()}catch(_){}bkSave();
  const z2=await zone2(open2);let z3=null;try{z3=await zone3(globalThis.open3)}catch(e){z3={bets:LS.get('bets3',[]),placed:[],bank:100,err:String(e&&e.message||e)}}let z45=null;try{z45=await zone45(globalThis.open45)}catch(e){z45={err:String(e&&e.message||e)}}let rec=null;try{rec=await recorder()}catch(e){rec={err:String(e&&e.message||e),rows:[],results:[]}}
  const fast=S.live.some(function(f){const t=f.fixture.status,e=t.elapsed||0;return (t.short==='1H'&&e>=14&&e<=30)||(t.short==='2H'&&e>=62&&e<=80)});const htl=(()=>{try{return S.live.filter(f=>{const t=f.fixture.status,e=t.elapsed||0,h=f.score&&f.score.halftime;return t.short==='HT'||(t.short==='2H'&&e>=46&&e<=50&&h&&h.home===f.goals.home&&h.away===f.goals.away)}).map(fx=>{const id=fx.fixture.id,H=fx.teams.home.id,ev=((S.xg[id]&&S.xg[id].events)||fx.events||[]).map(e=>[e.time&&e.time.elapsed,e.time&&e.time.extra,e.team&&e.team.id===H?0:1,e.type,e.detail]);
    const od=S.lodds[id],ov=[];for(const bt of od||[]){const n=String(bt.name||'');if(!/over.?under/i.test(n)||/(1st|first|2nd|second) *half|team|home|away|corner|card|asian|handicap/i.test(n))continue;for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=parseFloat(v.handicap!=null&&v.handicap!==''?v.handicap:String(v.value).replace(/[^0-9.]/g,''));const o=parseFloat(v.odd);if(hc>=0&&o>1&&!ov.some(x=>x[0]===hc))ov.push([hc,o])}}
    const sn=S.snap[id],ls=sn&&sn.length?sn[sn.length-1]:null,cs=x=>x?{sh:x.sh,sot:x.sot,cor:x.cor,box:x.box,xg:x.xg}:null;
    return{id,lg:fx.league.id,lgn:fx.league.country+' · '+fx.league.name,ko:new Date(fx.fixture.date).getTime(),h:H,a:fx.teams.away.id,hn:fx.teams.home.name,an:fx.teams.away.name,g:[fx.goals.home||0,fx.goals.away||0],ev,ov,ok:oddsOk(fx),est:(()=>{try{return globalThis.__est(fx,fx.fixture.status.short==='2H'?(fx.fixture.status.elapsed||46):45)}catch(_){return null}})(),m:fx.fixture.status.short==='2H'?(fx.fixture.status.elapsed||46):45,st:ls?{h:cs(ls.h),a:cs(ls.a)}:null,s1:(()=>{const q=(sn||[]).filter(x=>x.hf===1||(!x.hf&&x.m<=45));const z=q[q.length-1];return z?{h:cs(z.h),a:cs(z.a)}:null})()}})}catch(_){return[]}})();
  const l70=(()=>{try{return S.live.filter(f=>f.fixture.status.short==='2H'&&(f.fixture.status.elapsed||0)>=65&&(f.fixture.status.elapsed||0)<=67).map(fx=>{const id=fx.fixture.id,sn=(S.snap[id]||[]).filter(x=>x.hf===2||(!x.hf&&x.m>45)),cur=sn[sn.length-1];if(!cur)return null;
    const bs=sn.filter(x=>x.m<=cur.m-15),base=bs[bs.length-1];const cs=x=>x?{sh:x.sh,sot:x.sot,cor:x.cor,box:x.box,xg:x.xg,pos:x.all?x.all['Ball Possession']:null}:null;
    const od=S.lodds[id],ov=[];for(const bt of od||[]){const n=String(bt.name||'');if(!/over.?under/i.test(n)||/(1st|first|2nd|second) *half|team|home|away|corner|card|asian|handicap/i.test(n))continue;for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=parseFloat(v.handicap!=null&&v.handicap!==''?v.handicap:String(v.value).replace(/[^0-9.]/g,''));const o=parseFloat(v.odd);if(hc>=0&&o>1&&!ov.some(x=>x[0]===hc))ov.push([hc,o])}}
    const H=fx.teams.home.id,ev=((S.xg[id]&&S.xg[id].events)||fx.events||[]).map(e=>[e.time&&e.time.elapsed,e.time&&e.time.extra,e.team&&e.team.id===H?0:1,e.type,e.detail]);
    return{id,lg:fx.league.id,lgn:fx.league.country+' · '+fx.league.name,ko:new Date(fx.fixture.date).getTime(),h:H,a:fx.teams.away.id,hn:fx.teams.home.name,an:fx.teams.away.name,g:[fx.goals.home||0,fx.goals.away||0],m:fx.fixture.status.elapsed,ev,ov,ok:oddsOk(fx),est:(()=>{try{return globalThis.__est(fx,fx.fixture.status.elapsed)}catch(_){return null}})(),cur:{m:cur.m,h:cs(cur.h),a:cs(cur.a)},base:base?{m:base.m,h:cs(base.h),a:cs(base.a)}:null}}).filter(Boolean)}catch(_){return[]}})();
  const e10=(()=>{try{return S.live.filter(f=>{const t=f.fixture.status,e=t.elapsed||0;return t.short==='1H'&&e>=1&&e<=10}).map(fx=>{const id=fx.fixture.id;
    const od=S.lodds[id],ov=[];for(const bt of od||[]){const n=String(bt.name||'');if(!/over.?under/i.test(n)||/(1st|first|2nd|second) *half|team|home|away|corner|card|asian|handicap/i.test(n))continue;for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=parseFloat(v.handicap!=null&&v.handicap!==''?v.handicap:String(v.value).replace(/[^0-9.]/g,''));const o=parseFloat(v.odd);if(hc>=0&&o>1&&!ov.some(x=>x[0]===hc))ov.push([hc,o])}}
    const sn=S.snap[id],ls=sn&&sn.length?sn[sn.length-1]:null,cs=x=>x?{sh:x.sh,sot:x.sot,cor:x.cor,box:x.box,xg:x.xg}:null;
    return{id,lg:fx.league.id,lgn:fx.league.country+' · '+fx.league.name,ko:new Date(fx.fixture.date).getTime(),h:fx.teams.home.id,a:fx.teams.away.id,hn:fx.teams.home.name,an:fx.teams.away.name,g:[fx.goals.home||0,fx.goals.away||0],m:fx.fixture.status.elapsed||1,ov,ok:oddsOk(fx),st:ls?{h:cs(ls.h),a:cs(ls.a)}:null}})}catch(_){return[]}})();
  return{ht:htl,l70,e10,live:S.live.length,placed,bank:bank(),bets:BETS,bk:BK,used:S.used,z2,z3,z45,rec,fast}};
async function recorder(){const rows=[],results=[],now=Date.now(),O=LS.get('recOpen',{}),M=LS.get('recMeta',{}),AT=LS.get('adT',{}),SP=LS.get('stp',{});
  const r2=x=>x==null||!isFinite(x)?null:Math.round(x*1000)/1000;
  const over=(od,h1)=>{const out=[];for(const bt of od||[]){const n=bt.name||'';const is1=/(1st|first) *half/i.test(n);if(h1!==is1)continue;if(!/over.?under/i.test(n)||/team|home|away|corner|card|asian|handicap|2nd|second/i.test(n))continue;
    for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=parseFloat(v.handicap!=null&&v.handicap!==''?v.handicap:String(v.value).replace(/[^0-9.]/g,''));const odd=parseFloat(v.odd);if(hc>=0&&odd>1)out.push([hc,odd])}}return out.sort((a,b)=>a[0]-b[0]).slice(0,6)};
  for(const fx of S.live){const id=fx.fixture.id,st=fx.fixture.status;O[id]=O[id]||now;
    if(!M[id]){let o=null;try{o=predict(fx,false).o}catch(_){}const od=S.odds[id];const rh=rankOf(fx,fx.teams.home.id),ra=rankOf(fx,fx.teams.away.id);
      rows.push({k:'m',id,t:now,lg:fx.league.id,lgn:fx.league.country+' · '+fx.league.name,se:fx.league.season,ko:fx.fixture.date,h:[fx.teams.home.id,fx.teams.home.name],a:[fx.teams.away.id,fx.teams.away.name],lH:o?r2(o.lH):null,lA:o?r2(o.lA):null,pO:od?r2(od.pO):null,tot:od?od.tot:null,rk:[rh?rh.r:null,ra?ra.r:null],pts:[rh?rh.p:null,ra?ra.p:null]});M[id]=now}
    const ev=(S.xg[id]&&S.xg[id].events)||fx.events||[];const red=t=>ev.filter(e=>e.type==='Card'&&/red|second/i.test(e.detail||'')&&e.team&&e.team.id===t).length;
    const sn=S.snap[id],ls=sn&&sn.length?sn[sn.length-1]:null,cs=x=>x?{sh:x.sh,sot:x.sot,cor:x.cor,box:x.box,xg:x.xg,pos:x.all?x.all['Ball Possession']:null,att:x.all?x.all['Dangerous Attacks']||null:null}:null;
    const row={k:'s',id,t:now,m:st.elapsed||0,ex:st.extra||null,st:st.short,g:[fx.goals.home??0,fx.goals.away??0],rc:[red(fx.teams.home.id),red(fx.teams.away.id)],s:ls?{h:cs(ls.h),a:cs(ls.a)}:null};
    try{row.pl=r2(predict(fx,true).any)}catch(_){}try{row.pr=r2(predictRest(fx))}catch(_){}
    if(st.short==='1H'){try{row.p1=r2(LateModel.compute(Object.assign({},predict(fx,true).o,{h1:true,all:false,wh:1,wa:1})).any)}catch(_){}}
    try{const q=realIdx(fx);if(q){row.ri=r2(q.P);row.rf=q.F.map(x=>[x[0],r2(x[1])]);const sq=signals(fx,q);if(sq)row.sg=[sq.pos,sq.neg]}}catch(_){}try{const ac=accel(fx);if(ac)row.ac=[ac.dir,r2(ac.n),r2(ac.p)]}catch(_){}try{const ng=needGoal(fx);if(ng)row.ng=[ng.kind,ng.f]}catch(_){}
    try{const g=goalIdx(fx);if(g&&!g.wait)row.gi=g.idx}catch(_){}try{if(derby(fx))row.dr=1;const ss=superSub(fx);if(ss){row.ssb=ss.filter(x=>!x.on).length;row.ssi=ss.filter(x=>x.on).length}}catch(_){}try{const a=aiP(fx);if(a){row.ai=r2(a.raw);if(a.arch)row.aif=r2(a.P)}if(st.short==='1H'){const a1=aiP(fx,true);if(a1)row.ai1=r2(a1.raw)}}catch(_){}
    const od=S.lodds[id];if(od){row.ov=over(od,false);if(st.short==='1H')row.o1=over(od,true);try{const gs=(row.g[0]||0)+(row.g[1]||0);for(const bt of od){const n=String(bt.name||'').toLowerCase();if(n.indexOf('which team will score')<0||n.indexOf('goal')<0||n.indexOf('corner')>=0)continue;const w=n.split(' ').map(x=>parseInt(x)).find(x=>x>0);if(w!==gs+1)continue;row.ng=(bt.values||[]).map(v=>[String(v.value),parseFloat(v.odd),v.suspended?1:0]);break}const q=(S.lsc||{})[id];if(q)row.os=[q.h,q.a,q.blk?1:0]}catch(_){}}
    if(st.short==='2H'&&(st.elapsed||0)>=70&&(st.elapsed||0)<=76&&!AT[id]){let tr=0;try{const ad=attDef(fx);tr=ad?(ad.top?2:1):0}catch(_){}AT[id]={tr,m:st.elapsed,pb:row.pr,ri:row.ri??null,ai:row.ai??null,t:now,res:null}}
    if(st.short==='2H'){try{const sp=predict(fx,true).o.sp,el=st.elapsed||0,q=SP[id]||(SP[id]={t:now,mx:0});if(sp){if(el>=74&&el<=79&&q.p75==null)q.p75=sp.est;if(el>=84&&el<=89&&q.p85==null)q.p85=sp.est}if(el>=90)q.mx=Math.max(q.mx||0,st.extra||0)}catch(_){}}
    rows.push(row)}
  // 💸 pre-match odds drift (≈60', 30', 5' before kick-off) and 🎯 early pressure at 0-0 (≈10', 15') — record only
  try{const PM=LS.get('pmQ',{t:0,L:[],done:{}}),EP=LS.get('epD',{});
    if(now-PM.t>30*6e4){PM.t=now;let A=null;try{A=active()}catch(_){}const L=[];for(const off of [0,1]){const d=new Date(now+off*864e5),ds=d.toISOString().slice(0,10);try{const R=await api('/fixtures?date='+ds);for(const f of R||[])if((!A||A.has(f.league.id))&&f.fixture.status.short==='NS')L.push([f.fixture.id,new Date(f.fixture.date).getTime(),f.league.season,f.teams.home.id,f.teams.away.id])}catch(_){}}PM.L=L}
    const avg=a=>a.length?Math.round(1000*a.reduce((x,y)=>x+y,0)/a.length)/1000:null;let pmn=0;
    for(const q of PM.L){const id=q[0],mk=(q[1]-now)/6e4;const b=mk>=50&&mk<=70?60:mk>=20&&mk<=40?30:mk>=2&&mk<=10?5:0;if(!b||pmn>=12)continue;const key=id+'_'+b;if(PM.done[key])continue;PM.done[key]=now;pmn++;
      try{const R=await api('/odds?fixture='+id);const W={h:[],d:[],a:[]},F={h:[],n:[],a:[]};let nb=0;
        for(const bm of (R&&R[0]&&R[0].bookmakers)||[]){nb++;for(const bt of bm.bets||[]){const nm=String(bt.name||'');
          if(/^match winner$/i.test(nm))for(const v of bt.values||[]){const k=String(v.value).toLowerCase(),o=parseFloat(v.odd);if(!(o>1))continue;if(k==='home')W.h.push(o);else if(k==='draw')W.d.push(o);else if(k==='away')W.a.push(o)}
          if(/(first team to score|team to score first)/i.test(nm))for(const v of bt.values||[]){const k=String(v.value).toLowerCase(),o=parseFloat(v.odd);if(!(o>1))continue;if(k==='home'||k==='1')F.h.push(o);else if(k==='away'||k==='2')F.a.push(o);else if(k==='draw'||k.indexOf('no')===0)F.n.push(o)}}}
        rows.push({k:'pm',id,t:now,b,mk:Math.round(mk),nb,mw:[avg(W.h),avg(W.d),avg(W.a)],fts:[avg(F.h),avg(F.n),avg(F.a)]})}catch(_){}}
    // 📋 line-ups ~60' before kick-off: top scorer missing / rotation vs usual starters, with first-team-to-score odds at that moment
    const LU=LS.get('luD',{}),TS=LS.get('tsq',{});let lun=0;
    const tsq=async(tid,se)=>{const c=TS[tid];if(c&&now-c.t<7*864e5)return c;const P=[];for(let pg=1;pg<=3;pg++){const R=await api('/players?team='+tid+'&season='+se+'&page='+pg);
        for(const x of R||[]){let g=0,lu=0;for(const z of x.statistics||[]){if(!z.team||z.team.id!==tid)continue;g+=(z.goals&&z.goals.total)||0;lu+=(z.games&&z.games.lineups)||0}if(lu>0||g>0)P.push([x.player.id,g,lu])}
        if(!R||R.length<20)break}
      const top=P.slice().sort((a,b)=>b[2]-a[2]).slice(0,11).map(x=>x[0]),sc=P.slice().sort((a,b)=>b[1]-a[1])[0];const o={t:now,top,ts:sc&&sc[1]>=3?sc[0]:null,tg:sc?sc[1]:0};TS[tid]=o;return o};
    for(const q of PM.L){if(q.length<5||lun>=3)continue;const id=q[0],mk=(q[1]-now)/6e4;if(mk<0||mk>65)continue;const u=LU[id]||(LU[id]={t:0,n:0,done:0});if(u.done||u.n>=8||now-u.t<8*6e4)continue;u.t=now;u.n++;lun++;
      try{const R=await api('/fixtures/lineups?fixture='+id);if(!R||R.length<2||!(R[0].startXI||[]).length||!(R[1].startXI||[]).length)continue;u.done=now;const out={};
        for(const side of [['h',q[3]],['a',q[4]]]){const T=R.find(x=>x.team&&x.team.id===side[1]);if(!T)continue;const XI=new Set((T.startXI||[]).map(x=>x.player&&x.player.id));let c=null;try{c=await tsq(side[1],q[2])}catch(_){}
          out[side[0]]=c?[c.top.filter(x=>!XI.has(x)).length,c.ts==null?null:(XI.has(c.ts)?0:1),c.tg]:null}
        let fts=null;try{const O=await api('/odds?fixture='+id);const F={h:[],n:[],a:[]};for(const bm of (O&&O[0]&&O[0].bookmakers)||[])for(const bt of bm.bets||[]){if(!/(first team to score|team to score first)/i.test(String(bt.name||'')))continue;for(const v of bt.values||[]){const k=String(v.value).toLowerCase(),o=parseFloat(v.odd);if(!(o>1))continue;if(k==='home'||k==='1')F.h.push(o);else if(k==='away'||k==='2')F.a.push(o);else if(k==='draw'||k.indexOf('no')===0)F.n.push(o)}}fts=[avg(F.h),avg(F.n),avg(F.a)]}catch(_){}
        rows.push({k:'lu',id,t:now,mk:Math.round(mk),h:out.h||null,a:out.a||null,fts})}catch(_){}}
    for(const k in LU)if(now-LU[k].t>2*864e5)delete LU[k];LS.set('luD',LU);for(const k in TS)if(now-TS[k].t>10*864e5)delete TS[k];LS.set('tsq',TS);
    for(const k in PM.done)if(now-PM.done[k]>2*864e5)delete PM.done[k];LS.set('pmQ',PM);
    for(const fx of S.live){const id=fx.fixture.id,st=fx.fixture.status,el=st.elapsed||0;if(st.short!=='1H'||(fx.goals.home||0)+(fx.goals.away||0)!==0)continue;const b=el>=9&&el<=11?10:el>=14&&el<=16?15:0;if(!b)continue;const key=id+'_'+b;if(EP[key])continue;
      const sn=S.snap[id],ls=sn&&sn.length?sn[sn.length-1]:null;const cs=x=>x?[x.sh??null,x.sot??null,x.cor??null,x.xg??null]:null;let fo=null;try{fo=ngOdds(fx)}catch(_){}
      EP[key]=now;rows.push({k:'ep',id,t:now,b,m:el,h:ls?cs(ls.h):null,a:ls?cs(ls.a):null,fts:fo?[fo.h||null,fo.n||null,fo.a||null]:null})}
    for(const k in EP)if(now-EP[k]>2*864e5)delete EP[k];LS.set('epD',EP)}catch(_){}
  const liveIds=new Set(S.live.map(f=>f.fixture.id));const need=Object.keys(O).map(Number).filter(id=>!liveIds.has(id)&&now-O[id]>5*6e4);
  for(let i=0;i<Math.min(need.length,40);i+=20){try{const R=await api('/fixtures?ids='+need.slice(i,i+20).join('-'));
    for(const f of R||[]){const sh=f.fixture.status.short,id=f.fixture.id;if(!['FT','AET','PEN','AWD','WO','CANC','ABD','PST'].includes(sh))continue;
      const G=(f.events||[]).filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||'')).map(e=>[e.time.elapsed,e.time.extra||0,e.team&&e.team.id===f.teams.home.id?'h':'a',/own/i.test(e.detail||'')?'og':/pen/i.test(e.detail||'')?'p':'']);
      const R2=(f.events||[]).filter(e=>e.type==='Card'&&/red|second/i.test(e.detail||'')).map(e=>[e.time.elapsed,e.time.extra||0,e.team&&e.team.id===f.teams.home.id?'h':'a']);
      if(SP[id]&&SP[id].act==null){if(['FT','AET','PEN'].includes(sh)){const ev2=G.concat(R2).filter(x=>x[0]>=90).map(x=>x[1]);SP[id].act=Math.max(SP[id].mx||0,f.fixture.status.extra||0,...ev2,0)}else delete SP[id]}
      if(AT[id]&&AT[id].res==null){if(['FT','AET','PEN'].includes(sh))AT[id].res=G.some(x=>x[0]+x[1]/100>AT[id].m)?1:0;else delete AT[id]}
      results.push({k:'r',id,t:now,st:sh,ht:[f.score?.halftime?.home??null,f.score?.halftime?.away??null],ft:[f.score?.fulltime?.home??f.goals.home,f.score?.fulltime?.away??f.goals.away],g:G,rc:R2,x1:f.fixture.status.extra||null});delete O[id]}}catch(_){}}
  for(const id in O)if(now-O[id]>8*36e5)delete O[id];for(const id in M)if(now-M[id]>2*864e5)delete M[id];
  for(const id in AT)if(now-AT[id].t>45*864e5)delete AT[id];LS.set('adT',AT);
  for(const id in SP)if(now-SP[id].t>45*864e5)delete SP[id];LS.set('stp',SP);
  const SPL=Object.values(SP).filter(x=>x.act!=null&&x.act>0&&x.p75!=null&&x.p85!=null),sn=SPL.length,mean=f=>sn?Math.round(10*SPL.reduce((a,x)=>a+f(x),0)/sn)/10:null;
  const stp={n:sn,p75:mean(x=>x.p75),p85:mean(x=>x.p85),act:mean(x=>x.act),e75:mean(x=>Math.abs(x.p75-x.act)),e85:mean(x=>Math.abs(x.p85-x.act)),w75:sn?SPL.filter(x=>Math.abs(x.p75-x.act)<=1).length/sn:0,w85:sn?SPL.filter(x=>Math.abs(x.p85-x.act)<=1).length/sn:0};
  const sum=[2,1,0].map(tr=>{const L=Object.values(AT).filter(x=>x.tr===tr&&x.res!=null&&x.pb!=null);const n=L.length,av=k=>n?Math.round(1000*L.reduce((a,x)=>a+(x[k]??x.pb),0)/n)/1000:null;return{tr,n,pb:av('pb'),ri:av('ri'),act:n?Math.round(1000*L.reduce((a,x)=>a+x.res,0)/n)/1000:null}});
  const first=Object.values(AT).reduce((a,x)=>Math.min(a,x.t),now);
  const AIL=Object.values(AT).filter(x=>x.res!=null&&x.ai!=null&&x.pb!=null&&x.ri!=null),an=AIL.length,bri=k=>an?Math.round(10000*AIL.reduce((a,x)=>a+(x[k]-x.res)*(x[k]-x.res),0)/an)/10000:null;
  const aiCmp={n:an,pb:bri('pb'),ri:bri('ri'),ai:bri('ai'),act:an?Math.round(1000*AIL.reduce((a,x)=>a+x.res,0)/an)/1000:null};
  const PRD=LS.get('prdR',{}),PCK=LS.get('pchk',{});let pcn=0;
  const pnum=function(x){const v=parseFloat(String(x==null?'':x).replace('%',''));return isFinite(v)?v:null};
  const pslim=function(p){if(!p)return null;const pr=p.predictions||{},q=pr.percent||{},ct=p.comparison&&p.comparison.total;return{ou:pr.under_over==null?null:String(pr.under_over),gh:pr.goals?pr.goals.home:null,ga:pr.goals?pr.goals.away:null,ph:pnum(q.home),pd:pnum(q.draw),pa:pnum(q.away),adv:pr.advice||null,ct:ct?[pnum(ct.home),pnum(ct.away)]:null}};
  for(const fx of S.live){const id=fx.fixture.id;if(PRD[id]||pcn>=4)continue;pcn++;try{const R=await api('/predictions?fixture='+id);const e=pslim(R&&R[0]);PRD[id]={t:now,e:e};rows.push({k:'p',id:id,t:now,st:fx.fixture.status.short,m:fx.fixture.status.elapsed||0,e:e})}catch(_){PRD[id]={t:now,e:null}}}
  for(const r0 of results){if(pcn>=7||Object.keys(PCK).length>=60)break;const q=PRD[r0.id];if(!q||!q.e||PCK[r0.id])continue;pcn++;try{const R=await api('/predictions?fixture='+r0.id);const e=pslim(R&&R[0]);if(e)PCK[r0.id]={same:e.ou===q.e.ou&&e.ph===q.e.ph&&e.pa===q.e.pa&&e.adv===q.e.adv?1:0,a:q.e.ou,b:e.ou,t:now}}catch(_){}}
  for(const id in PRD)if(now-PRD[id].t>4*864e5)delete PRD[id];LS.set('prdR',PRD);LS.set('pchk',PCK);
  const HB=LS.get('hbf',{ids:null,done:{},day:'',n:0}),today=new Date().toISOString().slice(0,10);if(HB.day!==today){HB.day=today;HB.n=0}
  if(!HB.ids){HB.ids=[];for(const lg of [39,140,135,78,61,88,94,144,203,197,218,79,40,179]){HB.n++;try{const L=await api('/fixtures?league='+lg+'&last=45');for(const f of L||[])if(f.fixture&&['FT','AET','PEN'].includes(f.fixture.status.short))HB.ids.push(f.fixture.id)}catch(_){}}}
  let hbn=0;for(const id of HB.ids){if(hbn>=2||HB.n>=200)break;if(HB.done[id])continue;hbn++;HB.n++;try{const R=await api('/predictions?fixture='+id);HB.done[id]={e:pslim(R&&R[0])}}catch(_){HB.done[id]={e:null,w:1}}}
  const hneed=Object.keys(HB.done).filter(function(k){return HB.done[k].e&&!HB.done[k].w}).slice(0,20);
  if(HB.n<200&&(hneed.length>=20||(hneed.length&&HB.ids.every(function(i){return HB.done[i]})))){HB.n++;try{const F=await api('/fixtures?ids='+hneed.join('-'));
    for(const f of F||[]){const id=f.fixture.id,hm=f.teams.home.id,d=HB.done[id];if(!d||!d.e)continue;const G=(f.events||[]).filter(function(e){return e.type==='Goal'&&!/missed/i.test(e.detail||'')}).map(function(e){return[e.time.elapsed,e.time.extra||0,e.team&&e.team.id===hm?'h':'a']});
      rows.push({k:'h',id:id,t:now,lg:f.league.id,ko:f.fixture.date,ft:[f.score&&f.score.fulltime?f.score.fulltime.home:f.goals.home,f.score&&f.score.fulltime?f.score.fulltime.away:f.goals.away],g:G,e:d.e})}}catch(_){}
    for(const k of hneed)HB.done[k]={w:1}}
  LS.set('hbf',HB);
  const pck=Object.values(PCK),pchk={n:pck.length,same:pck.filter(function(x){return x.same}).length,hist:{ids:HB.ids?HB.ids.length:0,done:Object.keys(HB.done).length,today:HB.n}};
  LS.set('recOpen',O);LS.set('recMeta',M);return{rows,results,stp,pchk,adT:{rows:sum,ai:aiCmp,since:first,pend:Object.values(AT).filter(x=>x.res==null).length}}}
async function underdog(fx){const id=fx.fixture.id,MW=LS.get('mw')||{};let c=MW[id];
  if(!c){c={t:Date.now()};try{const r=await api('/odds?fixture='+id);let h=[],a=[];for(const bm of (r[0]?.bookmakers||[])){const b=(bm.bets||[]).find(x=>/^Match Winner$/i.test(x.name));if(!b)continue;const H=b.values.find(v=>v.value==='Home'),A=b.values.find(v=>v.value==='Away');if(H&&A){h.push(+H.odd);a.push(+A.odd)}}
    if(h.length){c.h=h.reduce((x,y)=>x+y,0)/h.length;c.a=a.reduce((x,y)=>x+y,0)/a.length}}catch(_){}
    const ks=Object.keys(MW);if(ks.length>300)for(const k of ks.slice(0,ks.length-300))delete MW[k];MW[id]=c;LS.set('mw',MW)}
  if(c.h&&c.a&&Math.abs(c.h-c.a)>=0.05)return{s:c.h>c.a?'h':'a',by:'odds',h:+c.h.toFixed(2),a:+c.a.toFixed(2)};
  try{const st=await standings(fx.league.id,fx.league.season);const H=st.rows.find(r=>r.id===fx.teams.home.id),A=st.rows.find(r=>r.id===fx.teams.away.id);
    if(H&&A&&H.pl>0&&A.pl>0){const sg=H.g===A.g;const hw=sg?H.r:-(H.p/H.pl),aw=sg?A.r:-(A.p/A.pl);if(hw!==aw)return{s:hw>aw?'h':'a',by:'table',h:H.r,a:A.r}}}catch(_){}
  return null}
function fgSide(f){const gh=(f.goals&&f.goals.home)||0,ga=(f.goals&&f.goals.away)||0;if(gh+ga===0)return null;if(ga===0)return 'h';if(gh===0)return 'a';
  const E=((f.events||[]).filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||''))).sort((x,y)=>((x.time&&x.time.elapsed)||0)+((x.time&&x.time.extra)||0)/100-((y.time&&y.time.elapsed)||0)-((y.time&&y.time.extra)||0)/100);
  const e=E[0];if(!e||!e.team)return 'x';let s=e.team.id===f.teams.home.id?'h':'a';if(/own/i.test(e.detail||''))s=s==='h'?'a':'h';return s}
async function zone45(open){const B4=LS.get('bets4',[]),B5=LS.get('bets5',[]),B14=LS.get('bets14',[]),B15=LS.get('bets15',[]),B16=LS.get('bets16',[]),p16=[],B17=LS.get('bets17',[]),p17=[],B18=LS.get('bets18',[]),p18=[],p4=[],p5=[],p14=[],p15=[];try{clvUpd(B4,false);clvUpd(B5,false)}catch(_){}
  const plx=b=>b.res==='W'?b.stake*(b.odd-1):b.res==='L'?-b.stake:0,bankOf=A=>100+A.reduce((a,b)=>a+plx(b),0),openOf=A=>A.filter(b=>!b.res).reduce((a,b)=>a+b.stake,0);
  const settle=(b,f)=>{const sh=f.fixture.status.short;if(['PST','CANC','ABD','AWD','WO'].includes(sh)){b.res='V';return}
    if(['FT','AET','PEN'].includes(sh)){const ft=f.score&&f.score.fulltime,h=ft&&ft.home!=null?ft.home:(f.goals.home||0),a=ft&&ft.away!=null?ft.away:(f.goals.away||0);b.res=(h+a)>b.line?'W':'L';b.fs=h+'-'+a;return}
    if(sh==='2H'||sh==='1H'||sh==='HT'){const g=(f.goals.home||0)+(f.goals.away||0);if(g>b.line){b.res='W';b.fs=f.goals.home+'-'+f.goals.away+' στο '+(f.fixture.status.elapsed||0)+"'"}}};
  const need=[];for(const b of B4.concat(B5,B14,B15,B16,B17,B18)){if(b.res)continue;const fx=S.live.find(f=>f.fixture.id===b.fid);if(fx)settle(b,fx);if(!b.res&&!fx)need.push(b.fid)}
  if(need.length)try{const R=await api('/fixtures?ids='+[...new Set(need)].slice(0,20).join('-'));for(const f of R||[])for(const b of B4.concat(B5,B14,B15,B16,B17,B18))if(!b.res&&b.fid===f.fixture.id)settle(b,f)}catch(_){}
  const base=(fx,v,el)=>({t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,line:+v.line,api:v.odd,p:v.p,min:el,sc:(fx.goals.home??0)+'-'+(fx.goals.away??0),res:null});
  if(open)for(const fx of S.live){const st=fx.fixture.status;if(st.short!=='2H')continue;const el=st.elapsed||0,mn=el+(st.extra||0);let v;try{v=valueOf(fx)}catch(_){continue}if(!v||v.sus)continue;
    // 👯 Twin: exactly the user's real «½ Kelly μικτής πιθανότητας» (v138): 65'-80', value ≥15% on Sporttip odd (API × 0.93), skip >40%, odds 1.40-4.00, ½ Kelly of 50/50 model+market, cap 20%
    if(el>=65&&el<=69&&!B4.some(b=>b.fid===fx.fixture.id)){const mx=mixCalc(fx,v);
      if(mx.vS<=SUS_EDGE&&mx.so>1.01&&mx.so<=4){const Bk=bankOf(B4),nv4=!(mx.vS*100>=MIX.min),AG=aggOf(fx);if(Bk>0){let s=Math.max(0.5,Math.round(Bk*AG.ag/100*2)/2);s=Math.min(s,Math.max(0,Math.floor((Bk-openOf(B4))*2)/2));
        if(s>0){const b=Object.assign(base(fx,v,el),{id:Date.now()+p4.length+1300,odd:mx.so,stake:s,edge:mx.vS,pm:mx.pm,pk:mx.pk,pct:AG.ag,nv:nv4?1:undefined,ag:AG.ag,pu:AG.pu});B4.push(b);p4.push(b)}}}}
    // 🎯 Hunter: 65'-69' (v235, user; was 80'-88'), score difference exactly 1, Over goals+0.5, odds 1.40-4.00, flat €1 (tests the pattern itself, not the model)
    const d=Math.abs((fx.goals.home||0)-(fx.goals.away||0));
    if(el>=65&&el<=69&&d===1&&v.odd>1.01&&v.odd<=4&&!B5.some(b=>b.fid===fx.fixture.id)){const Bk=bankOf(B5),AG=aggOf(fx,20);/* v238 (user): Hunter bets only when the last 20′ are not dead (index ≥35, needs live stats); stake 3% warm, 8% hot (v239, user) */const ht5=fx.score&&fx.score.halftime,g2h=ht5&&ht5.home!=null&&ht5.away!=null?(fx.goals.home||0)+(fx.goals.away||0)-ht5.home-ht5.away:null,rd5=(()=>{try{const q=reds(fx);return q.rh+q.ra}catch(_){return 0}})();
      /* v240 (user picked from replay): also needs a goal already scored in the 2nd half and no red card (143 recorder matches: 2H goal 71% vs none 54%; red 38%) */
      if(Bk>=1&&AG.pu!=null&&AG.pu>=50/* v246 (user): index 50+ */&&g2h>=1&&rd5===0){const b=Object.assign(base(fx,v,el),{id:Date.now()+p5.length+1700,odd:v.odd,stake:Math.min(Math.max(0.5,Math.round(Bk*(AG.ag===3?8:3)/100*2)/2),Bk),edge:v.edge,ag:AG.ag===3?8:3,pu:AG.pu});B5.push(b);p5.push(b)}}}
  // ✅ Niko CHF (v253, user's rules): bets at 65′-69′ elapsed, Over goals+0.5 to full time, when the match goal expectation is 3.25+ and at least one team is in the top-300 late-goal list. No value check, no pulse index, no 2nd-half-goal rule (user dropped them after the archive check). Flat 5% of its own €100 bank (stake chosen by Claude, user can change). Not tied to the 14-day window of z4/z5.
  for(const fx of S.live){const st=fx.fixture.status;const el=st.elapsed||0;if(st.short!=='2H'||el<65||el>69)continue;if(B14.some(b=>b.fid===fx.fixture.id))continue;let v;try{v=valueOf(fx)}catch(_){continue}if(!v||v.sus||!(v.odd>1.01&&v.odd<=4))continue;
    let lam=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam=o.lH+o.lA}}catch(_){}if(!(lam>=3.25))continue;
    const c=fx.league.country,n3=globalThis.__t3?(__t3.has(c+'|'+fx.teams.home.name)?1:0)+(__t3.has(c+'|'+fx.teams.away.name)?1:0):0;if(!n3)continue;
    const AG=aggOf(fx);const Bk=bankOf(B14);if(Bk<1)continue;let s=Math.max(0.5,Math.round(Bk*5/100*2)/2);s=Math.min(s,Math.max(0,Math.floor((Bk-openOf(B14))*2)/2));if(!(s>0))continue;
    const b=Object.assign(base(fx,v,el),{id:Date.now()+p14.length+3400,odd:v.odd,stake:s,edge:v.edge,ag:5,pu:AG.pu,lam:+lam.toFixed(2),n3});B14.push(b);p14.push(b)}
  // ✅ 👑 Καίσαρας (v270, user's rules): bets at 65′-67′ elapsed for one more goal (Over goals+0.5 to full time) when Real Index ≥50%, «Ζωντανό ή ψόφιο» 15′ index ≥50 and at least one team is in the top-300 late-goal list. No value check and no odds criterion at all (user): no max odd; when the API has no usable Over line the bet is recorded at an estimated odd (model fair odd with 5% margin, est:'md') so the robot still plays. Only the stale-odds block (sus) is kept. Flat 5% of its own €100 bank (stake chosen by Claude).
  for(const fx of S.live){const st=fx.fixture.status;const el=st.elapsed||0;if(st.short!=='2H'||el<65||el>67)continue;if(B15.some(b=>b.fid===fx.fixture.id))continue;
    let ri=null;try{const q=realIdx(fx);if(q&&q.P!=null)ri=+q.P}catch(_){}if(!(ri>=0.5))continue;
    const AG=aggOf(fx);if(!(AG.pu!=null&&AG.pu>=50))continue;
    const c=fx.league.country,n3=globalThis.__t3?(__t3.has(c+'|'+fx.teams.home.name)?1:0)+(__t3.has(c+'|'+fx.teams.away.name)?1:0):0;if(!n3)continue;
    let v=null,est;try{v=valueOf(fx)}catch(_){}if(v&&v.sus)continue;
    if(!v||!(v.odd>1.01)){let p=null;try{p=predictRest(fx)}catch(_){}if(!(p>0.02&&p<0.98))continue;const g=(fx.goals.home||0)+(fx.goals.away||0),o=+(1/(p*1.05)).toFixed(2);if(!(o>1.01))continue;v={odd:o,line:(g+0.5).toFixed(1),p,edge:p*o-1};est='md'}
    let lam=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam=o.lH+o.lA}}catch(_){}
    const ht=fx.score&&fx.score.halftime,g2=ht&&ht.home!=null&&ht.away!=null?(fx.goals.home||0)+(fx.goals.away||0)-ht.home-ht.away:null;
    const Bk=bankOf(B15);if(Bk<1)continue;let s=Math.max(0.5,Math.round(Bk*5/100*2)/2);s=Math.min(s,Math.max(0,Math.floor((Bk-openOf(B15))*2)/2));if(!(s>0))continue;
    const b=Object.assign(base(fx,v,el),{id:Date.now()+p15.length+3900,odd:v.odd,stake:s,edge:v.edge,ag:5,pu:AG.pu,ri:+ri.toFixed(3),lam:lam==null?undefined:+lam.toFixed(2),n3,g2:g2==null?undefined:g2,est});B15.push(b);p15.push(b)}
  // ✅ 🇦🇱 Albanian (v271, user's rules): same pattern as Καίσαρας (65′-67′, one more goal, Real Index ≥50%, pulse index ≥50, no value, no odds criterion, estimated odd when the API has none, flat 5% of its own €100 bank) but the list is the league's top-5 scoring teams (top5.json, ≥1 team) instead of the late-goal list. n3 (late-goal list teams) is only recorded for the shadows.
  for(const fx of S.live){const st=fx.fixture.status;const el=st.elapsed||0;if(st.short!=='2H'||el<65||el>67)continue;if(B16.some(b=>b.fid===fx.fixture.id))continue;
    let ri=null;try{const q=realIdx(fx);if(q&&q.P!=null)ri=+q.P}catch(_){}if(!(ri>=0.5))continue;
    const AG=aggOf(fx);if(!(AG.pu!=null&&AG.pu>=50))continue;
    const c=fx.league.country,n3=globalThis.__t3?(__t3.has(c+'|'+fx.teams.home.name)?1:0)+(__t3.has(c+'|'+fx.teams.away.name)?1:0):0;const gk=c+' · '+fx.league.name,n5=globalThis.__g5?(__g5.has(gk+'|'+fx.teams.home.name)?1:0)+(__g5.has(gk+'|'+fx.teams.away.name)?1:0):0;if(!n5)continue;
    let v=null,est;try{v=valueOf(fx)}catch(_){}if(v&&v.sus)continue;
    if(!v||!(v.odd>1.01)){let p=null;try{p=predictRest(fx)}catch(_){}if(!(p>0.02&&p<0.98))continue;const g=(fx.goals.home||0)+(fx.goals.away||0),o=+(1/(p*1.05)).toFixed(2);if(!(o>1.01))continue;v={odd:o,line:(g+0.5).toFixed(1),p,edge:p*o-1};est='md'}
    let lam=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam=o.lH+o.lA}}catch(_){}
    const ht=fx.score&&fx.score.halftime,g2=ht&&ht.home!=null&&ht.away!=null?(fx.goals.home||0)+(fx.goals.away||0)-ht.home-ht.away:null;
    const Bk=bankOf(B16);if(Bk<1)continue;let s=Math.max(0.5,Math.round(Bk*5/100*2)/2);s=Math.min(s,Math.max(0,Math.floor((Bk-openOf(B16))*2)/2));if(!(s>0))continue;
    const b=Object.assign(base(fx,v,el),{id:Date.now()+p16.length+4300,odd:v.odd,stake:s,edge:v.edge,ag:5,pu:AG.pu,ri:+ri.toFixed(3),lam:lam==null?undefined:+lam.toFixed(2),n3,n5,g2:g2==null?undefined:g2,est});B16.push(b);p16.push(b)}
  // ✅ 🚛 Scania (v272, user's rules): same pattern as Καίσαρας/Albanian (65′-67′, one more goal, Real Index ≥50%, pulse index ≥50, no value, no odds criterion, estimated odd when the API has none, flat 5% of its own €100 bank) but instead of a team list it needs match goal expectation ≥3.1. n3/n5 (list teams) are only recorded for the shadows.
  for(const fx of S.live){const st=fx.fixture.status;const el=st.elapsed||0;if(st.short!=='2H'||el<65||el>67)continue;if(B17.some(b=>b.fid===fx.fixture.id))continue;
    let ri=null;try{const q=realIdx(fx);if(q&&q.P!=null)ri=+q.P}catch(_){}if(!(ri>=0.5))continue;
    const AG=aggOf(fx);if(!(AG.pu!=null&&AG.pu>=50))continue;
    const c=fx.league.country,n3=globalThis.__t3?(__t3.has(c+'|'+fx.teams.home.name)?1:0)+(__t3.has(c+'|'+fx.teams.away.name)?1:0):0;const gk=c+' · '+fx.league.name,n5=globalThis.__g5?(__g5.has(gk+'|'+fx.teams.home.name)?1:0)+(__g5.has(gk+'|'+fx.teams.away.name)?1:0):0;
    let v=null,est;try{v=valueOf(fx)}catch(_){}if(v&&v.sus)continue;
    if(!v||!(v.odd>1.01)){let p=null;try{p=predictRest(fx)}catch(_){}if(!(p>0.02&&p<0.98))continue;const g=(fx.goals.home||0)+(fx.goals.away||0),o=+(1/(p*1.05)).toFixed(2);if(!(o>1.01))continue;v={odd:o,line:(g+0.5).toFixed(1),p,edge:p*o-1};est='md'}
    let lam=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam=o.lH+o.lA}}catch(_){}if(!(lam>=3.1))continue;
    const ht=fx.score&&fx.score.halftime,g2=ht&&ht.home!=null&&ht.away!=null?(fx.goals.home||0)+(fx.goals.away||0)-ht.home-ht.away:null;
    const Bk=bankOf(B17);if(Bk<1)continue;let s=Math.max(0.5,Math.round(Bk*5/100*2)/2);s=Math.min(s,Math.max(0,Math.floor((Bk-openOf(B17))*2)/2));if(!(s>0))continue;
    const b=Object.assign(base(fx,v,el),{id:Date.now()+p17.length+4700,odd:v.odd,stake:s,edge:v.edge,ag:5,pu:AG.pu,ri:+ri.toFixed(3),lam:lam==null?undefined:+lam.toFixed(2),n3,n5,g2:g2==null?undefined:g2,est});B17.push(b);p17.push(b)}
  // ✅ 🚘 Mercedes (v273, proposed by Claude, user said yes): same pattern (65′-67′, one more goal, Real Index ≥50%, pulse index ≥50, no value, no odds criterion, estimated odd when the API has none, flat 5% of its own €100 bank). Bets only when at least TWO of the three robot criteria agree (late-goal list team = Καίσαρας, top-5 scoring team = Albanian, goal expectation ≥3.1 = Scania). v274 (user): the «2+ goals already» rule was removed (kept as a shadow). Bets carry vt (number of criteria, 2 or 3).
  for(const fx of S.live){const st=fx.fixture.status;const el=st.elapsed||0;if(st.short!=='2H'||el<65||el>67)continue;if(B18.some(b=>b.fid===fx.fixture.id))continue;
    let ri=null;try{const q=realIdx(fx);if(q&&q.P!=null)ri=+q.P}catch(_){}if(!(ri>=0.5))continue;
    const AG=aggOf(fx);if(!(AG.pu!=null&&AG.pu>=50))continue;
    const c=fx.league.country,n3=globalThis.__t3?(__t3.has(c+'|'+fx.teams.home.name)?1:0)+(__t3.has(c+'|'+fx.teams.away.name)?1:0):0;const gk=c+' · '+fx.league.name,n5=globalThis.__g5?(__g5.has(gk+'|'+fx.teams.home.name)?1:0)+(__g5.has(gk+'|'+fx.teams.away.name)?1:0):0;
    let v=null,est;try{v=valueOf(fx)}catch(_){}if(v&&v.sus)continue;
    if(!v||!(v.odd>1.01)){let p=null;try{p=predictRest(fx)}catch(_){}if(!(p>0.02&&p<0.98))continue;const g=(fx.goals.home||0)+(fx.goals.away||0),o=+(1/(p*1.05)).toFixed(2);if(!(o>1.01))continue;v={odd:o,line:(g+0.5).toFixed(1),p,edge:p*o-1};est='md'}
    let lam=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam=o.lH+o.lA}}catch(_){}const vt=(n3?1:0)+(n5?1:0)+(lam>=3.1?1:0);if(vt<2)/* v274 (user): two or all three criteria must agree; the «2+ goals already» rule was removed */continue;
    const ht=fx.score&&fx.score.halftime,g2=ht&&ht.home!=null&&ht.away!=null?(fx.goals.home||0)+(fx.goals.away||0)-ht.home-ht.away:null;
    const Bk=bankOf(B18);if(Bk<1)continue;let s=Math.max(0.5,Math.round(Bk*5/100*2)/2);s=Math.min(s,Math.max(0,Math.floor((Bk-openOf(B18))*2)/2));if(!(s>0))continue;
    const b=Object.assign(base(fx,v,el),{id:Date.now()+p18.length+5100,odd:v.odd,stake:s,edge:v.edge,ag:5,pu:AG.pu,ri:+ri.toFixed(3),lam:lam==null?undefined:+lam.toFixed(2),n3,n5,vt,g2:g2==null?undefined:g2,est});B18.push(b);p18.push(b)}
  LS.set('bets4',B4);LS.set('bets5',B5);LS.set('bets14',B14);LS.set('bets15',B15);LS.set('bets16',B16);LS.set('bets17',B17);LS.set('bets18',B18);return{z4:{bets:B4,placed:p4,bank:bankOf(B4)},z5:{bets:B5,placed:p5,bank:bankOf(B5)},z14:{bets:B14,placed:p14,bank:bankOf(B14)},z15:{bets:B15,placed:p15,bank:bankOf(B15)},z16:{bets:B16,placed:p16,bank:bankOf(B16)},z17:{bets:B17,placed:p17,bank:bankOf(B17)},z18:{bets:B18,placed:p18,bank:bankOf(B18)}}}
async function zone3(open3){const B3=LS.get('bets3',[]),placed=[];
  const pl3=b=>b.res==='W'?b.stake*(b.odd-1):b.res==='L'?-b.stake:0,bank3=()=>100+B3.reduce((a,b)=>a+pl3(b),0);
  const settle=(b,f)=>{const sh=f.fixture.status.short;if(['PST','CANC','ABD','AWD','WO'].includes(sh)){b.res='V';return}const s=fgSide(f);
    if(s==='x'){b.res='V';b.fs='δεν βρέθηκε ποιος σκόραρε πρώτος';return}
    if(s){b.res=s===b.k?'W':'L';const ev=((f.events||[]).filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||''))[0]);b.fs='πρώτο γκολ '+(s==='h'?f.teams.home.name:f.teams.away.name)+(ev&&ev.time?' στο '+ev.time.elapsed+"'":'');return}
    if(['FT','AET','PEN'].includes(sh)){b.res=b.k==='n'?'W':'L';b.fs='τελικό 0-0'}};
  const need=[];for(const b of B3){if(b.res)continue;const fx=S.live.find(f=>f.fixture.id===b.fid);if(fx)settle(b,fx);else need.push(b.fid)}
  if(need.length)try{const R=await api('/fixtures?ids='+[...new Set(need)].slice(0,20).join('-'));for(const f of R||[])for(const b of B3)if(!b.res&&b.fid===f.fixture.id)settle(b,f)}catch(_){}
  if(open3)for(const fx of S.live){const st=fx.fixture.status;if(st.short!=='1H'&&st.short!=='2H')continue;if((fx.goals.home||0)+(fx.goals.away||0)!==0)continue;if(B3.some(b=>b.fid===fx.fixture.id))continue;
    let v;try{v=valueNG(fx)}catch(_){continue}if(!v||!v.best||v.stale)continue;const x=v.best;if(x.edge>0.10)continue;// v189 (user, 2026-12-12): model overrates its pick ~20 pts; only value 5-10% (model close to the market)
    if(B3.filter(b=>dayKey(b.t)===dayKey(Date.now())).length>=100)continue;const Bk=bank3();if(Bk<=0)continue;
    let s=Bk*0.02;s=Math.max(0.5,Math.round(s*2)/2);s=Math.min(s,Math.floor((Bk-B3.filter(b=>!b.res).reduce((a,b)=>a+b.stake,0))*2)/2);if(!(s>0))continue;
    const pick=x.k==='n'?'Κανένα γκολ':x.k==='h'?fx.teams.home.name:fx.teams.away.name;
    const b={id:Date.now()+placed.length+900,t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,k:x.k,pick,odd:x.odd,stake:s,p:x.p,edge:x.edge,ptot:v.p.P,fb:v.p.fb||0,fgl:(()=>{if(x.k==='n')return null;const o=fgT(x.k==='h'?fx.teams.home.id:fx.teams.away.id);return o&&o.r<=300?o.r:null})(),min:st.elapsed||0,half:st.short,res:null};
    B3.push(b);placed.push(b)}
  LS.set('bets3',B3);return{bets:B3,placed,bank:bank3()}}
async function zone2(open2){const B1=LS.get('bets1',[]),B19=LS.get('bets19',[])/* v281 shadow: Over 1.5 1st half, record only */,BA=()=>B1.concat(B19),mk=LS.get('mkAll',{}),placed=[];try{clvUpd(B1,true)}catch(_){}
  const pl1=b=>b.res==='W'?b.stake*(b.odd-1):b.res==='L'?-b.stake:0,bank1=()=>100+B1.reduce((a,b)=>a+pl1(b),0);
  for(const id in S.lodds)for(const bt of S.lodds[id]||[]){const n=bt.name||'';if(Object.keys(mk).length<150||mk[n])mk[n]=(mk[n]||0)+1}
  const need=[];
  for(const b of BA()){if(b.res)continue;const fx=S.live.find(f=>f.fixture.id===b.fid);if(!fx){need.push(b.fid);continue}
    const sh=fx.fixture.status.short,g=(fx.goals.home||0)+(fx.goals.away||0),ht=fx.score&&fx.score.halftime;
    if(sh==='1H'){if(g>b.line){b.res='W';b.fs=fx.goals.home+'-'+fx.goals.away+' στο '+(fx.fixture.status.elapsed||0)+"'"}continue}
    if(ht&&ht.home!=null){b.res=(ht.home+ht.away)>b.line?'W':'L';b.fs=ht.home+'-'+ht.away+' ημίχρονο'}}
  if(need.length)try{const R=await api('/fixtures?ids='+[...new Set(need)].slice(0,20).join('-'));for(const f of R||[]){const ht=f.score&&f.score.halftime,sh=f.fixture.status.short;
    for(const b of BA())if(!b.res&&b.fid===f.fixture.id){if(['PST','CANC','ABD','AWD','WO'].includes(sh)){b.res='V';continue}if(sh!=='1H'&&sh!=='NS'&&ht&&ht.home!=null){b.res=(ht.home+ht.away)>b.line?'W':'L';b.fs=ht.home+'-'+ht.away+' ημίχρονο'}}}}catch(_){}
  if(open2)for(const fx of S.live){const st=fx.fixture.status,el=st.elapsed||0;if(st.short!=='1H'||el<17||el>22)continue;/* v249 (user): bets only 17′-22′, only at 0-0, only when the match goal expectation is 3.0+ */const gh0=(fx.goals&&fx.goals.home)||0,ga0=(fx.goals&&fx.goals.away)||0;/* v281 (user, 2026-12-15): record-only shadow «Over 1,5 α′ ημιχρόνου»: 17′-20′, exactly one goal so far, goal index (Δείκτης γκολ 20′) 50+, real live odd for 1st-half Over 1.5 (max 4.00), flat €1. Replay 31 matches 74%: tiny sample, so it only collects data. */
    try{if(el<=20&&gh0+ga0===1&&!B19.some(b=>b.fid===fx.fixture.id)){const gq=goalIdx(fx),gi=gq&&!gq.wait?gq.idx:null,od9=S.lodds[fx.fixture.id];if(gi>=50&&od9&&oddsOk(fx)){let b9=null;
      for(const bt of od9){const n=bt.name||'';if(!/(1st|first) *half/i.test(n)||!/(over|under|total|goals)/i.test(n)||/team|home|away|corner|card|exact|odd|even|both|asian|handicap|result/i.test(n))continue;
        for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=v.handicap!=null&&v.handicap!==''?parseFloat(v.handicap):parseFloat(String(v.value).replace(/[^0-9.]/g,''));if(!(hc>=0)||hc.toFixed(1)!=='1.5')continue;const odd=parseFloat(v.odd);if(odd>1.01&&(!b9||odd>b9.odd))b9={odd,mk:n}}}
      if(b9&&b9.odd<=4){let lam9=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam9=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam9=o.lH+o.lA}}catch(_){}
        B19.push({id:Date.now()+placed.length+5500,t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,line:1.5,odd:b9.odd,stake:1,min:el,sc:gh0+'-'+ga0,gi,lam:lam9!=null?+lam9.toFixed(2):null,mk:b9.mk,res:null})}}}}catch(_){}
    if(B1.some(b=>b.fid===fx.fixture.id))continue;let dog=null;
    if(gh0+ga0!==0)continue;let lam2=null;try{const q=S.odds&&S.odds[fx.fixture.id];if(q&&q.tot)lam2=+q.tot;else{const o=predict(fx,false).o;if(o&&o.lH!=null)lam2=o.lH+o.lA}}catch(_){}if(!(lam2>=3.2))continue;/* v261 (user): 3.2+ (v250: 3.5+) */
    const od=S.lodds[fx.fixture.id];if(!od||!oddsOk(fx))continue;const g=(fx.goals.home||0)+(fx.goals.away||0),line=(g+0.5).toFixed(1);let best=null;
    for(const bt of od){const n=bt.name||'';if(!/(1st|first) *half/i.test(n)||!/(over|under|total|goals)/i.test(n)||/team|home|away|corner|card|exact|odd|even|both|asian|handicap|result/i.test(n))continue;
      for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=v.handicap!=null&&v.handicap!==''?parseFloat(v.handicap):parseFloat(String(v.value).replace(/[^0-9.]/g,''));if(!(hc>=0)||hc.toFixed(1)!==line)continue;
        const odd=parseFloat(v.odd);if(odd>1.01&&(!best||odd>best.odd))best={odd,mk:n}}}
    if(!best)continue;let p;try{const r=predict(fx,true);p=LateModel.compute(Object.assign({},r.o,{h1:true,all:false,wh:1,wa:1})).any}catch(_){continue}
    const edge=p*best.odd-1;if(edge>SUS_EDGE||best.odd>4)continue;const nv2=edge<0.05,AG=aggOf(fx);AG.ag=AG.ag===3?7:AG.ag===2?5:3;/* v252 Nairobi (user): stake 3% dead or no stats / 5% warm / 7% hot */
    if(B1.filter(b=>dayKey(b.t)===dayKey(Date.now())).length>=100)continue;const Bk=bank1();if(Bk<=0)continue;
    let s=Bk*AG.ag/100;s=Math.max(0.5,Math.round(s*2)/2);s=Math.min(s,Math.floor((Bk-B1.filter(b=>!b.res).reduce((a,b)=>a+b.stake,0))*2)/2);if(!(s>0))continue;
    const b={id:Date.now()+placed.length+500,nv:nv2?1:undefined,ag:AG.ag,pu:AG.pu,lam:+lam2.toFixed(2),t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,line:+line,odd:best.odd,stake:s,p,edge,min:el,sc:(fx.goals.home??0)+'-'+(fx.goals.away??0),mk:best.mk,dog:dog?(dog.s==='h'?fx.teams.home.name:fx.teams.away.name)+(dog.by==='odds'?' (απόδοση '+dog.h+' / '+dog.a+')':' (βαθμολογία '+dog.h+'η / '+dog.a+'η)'):undefined,res:null,ai:(()=>{try{const q=aiP(fx,true);return q?+q.P.toFixed(4):null}catch(_){return null}})()};
    B1.push(b);placed.push(b)}
  LS.set('bets1',B1);LS.set('bets19',B19);LS.set('mkAll',mk);return{bets:B1,b19:B19,placed,bank:bank1()}}`);
vm.runInContext(src,ctx);
/* v258 (user): Lucia (z1) and Nairobi (z2) keep betting after their first 7-day test window (it ended 14/12 and silently stopped both) */const open=true;if(!meta.start2)meta.start2=Date.now();const open2=true;if(!meta.start3)meta.start3=Date.now();const open3=true;/* v259 (user): no robot stops by date any more */
/* v262 (user, 2026-12-15): Πρώτο γκολ bank restarts at €100 from the moment the 5-10% value rule went live (12/12 15:17 UTC); older bets are archived in bets3old, kept bets are re-staked at 2% of the new running bank */if(!meta.z3r){try{const T3=Date.UTC(2026,11,12,15,17,24),all3=store.bets3?JSON.parse(store.bets3):[];if(!store.bets3old)store.bets3old=JSON.stringify(all3.filter(b=>!(b.t>=T3&&b.edge<=0.101)));const nw3=all3.filter(b=>b.t>=T3&&b.edge<=0.101).sort((x,y)=>x.t-y.t);let B3n=100;for(const b of nw3){b.stake=Math.max(0.5,Math.round(B3n*0.02*2)/2);if(b.res==='W')B3n+=b.stake*(b.odd-1);else if(b.res==='L')B3n-=b.stake}store.bets3=JSON.stringify(nw3);meta.start3=T3;meta.z3r=Date.now();console.log('z3 bank restart',nw3.length,B3n.toFixed(2))}catch(e){console.log('z3 restart failed',e.message)}}
const before=new Map((store.bets?JSON.parse(store.bets):[]).concat(store.bets1?JSON.parse(store.bets1):[]).concat(store.bets3?JSON.parse(store.bets3):[]).concat(store.bets4?JSON.parse(store.bets4):[]).concat(store.bets5?JSON.parse(store.bets5):[]).concat(store.bets14?JSON.parse(store.bets14):[]).concat(store.bets15?JSON.parse(store.bets15):[]).concat(store.bets16?JSON.parse(store.bets16):[]).concat(store.bets17?JSON.parse(store.bets17):[]).concat(store.bets18?JSON.parse(store.bets18):[]).map(b=>[b.id,b.res||null]));
if(!meta.start45)meta.start45=Date.now();const D45=14,end45=meta.start45+D45*864e5,open45=true;ctx.open45=open45;ctx.open2=open2;ctx.open3=open3;const r=await ctx.__bot(open);const z=r.z2;const z3=r.z3||{bets:[],placed:[],bank:100};if(z3.err)console.log('z3 error',z3.err);const zz=r.z45&&!r.z45.err?r.z45:{z4:{bets:LS4('bets4'),placed:[],bank:100},z5:{bets:LS4('bets5'),placed:[],bank:100}};if(!meta.start14)meta.start14=Date.now();if(r.z45&&r.z45.err)console.log('z45 error',r.z45.err);const z4=zz.z4,z5=zz.z5,z14=zz.z14||{bets:LS4('bets14'),placed:[],bank:100},z15=zz.z15||{bets:LS4('bets15'),placed:[],bank:100};if(!meta.start15)meta.start15=Date.now();const z16=zz.z16||{bets:LS4('bets16'),placed:[],bank:100};if(!meta.start16)meta.start16=Date.now();const z17=zz.z17||{bets:LS4('bets17'),placed:[],bank:100};if(!meta.start17)meta.start17=Date.now();const z18=zz.z18||{bets:LS4('bets18'),placed:[],bank:100};if(!meta.start18)meta.start18=Date.now();
function LS4(k){try{return JSON.parse(store[k]||'[]')}catch(_){return[]}}
// ntfy push notifications (topic only from the NTFY_TOPIC secret; never written to disk)
const TOPIC=process.env.NTFY_TOPIC||'';const eu=x=>'€'+Math.abs(x).toFixed(2);
async function push(title,message,tags){if(!TOPIC)return;try{await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:TOPIC,title,message,tags})})}catch(e){console.log('ntfy failed',e.message)}}
for(const b of r.placed)await push(`🌴 [Lucia] Νέο στοίχημα: Over ${b.line} @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}' · σκορ ${b.sc}\nΠοσό ${eu(b.stake)} · πιθανότητα μοντέλου ${Math.round(b.p*100)}% · value +${Math.round(b.edge*100)}%\nΤαμείο ${eu(r.bank)}`,['soccer']);
for(const b of r.bets)if(b.res&&before.has(b.id)&&!before.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
  await push(`${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · τελικό '+b.fs:''}\nOver ${b.line} @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${eu(r.bank)}`,[won?'white_check_mark':'x'])}
for(const b of z.placed)await push(`🤖 [🎭 Nairobi] Νέο στοίχημα: Over ${b.line} 1ου ημιχρόνου @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}' · σκορ ${b.sc}${b.dog?'\nΠροηγείται το αουτσάιντερ: '+b.dog:''}\nΠοσό ${eu(b.stake)} · πιθανότητα μοντέλου ${Math.round(b.p*100)}% · value +${Math.round(b.edge*100)}%\nΤαμείο 17'-30': ${eu(z.bank)}`,['soccer']);
for(const b of z.bets)if(b.res&&before.has(b.id)&&!before.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
  await push(`[🎭 Nairobi] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}\nOver ${b.line} 1ου ημιχρόνου @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο 17'-30': ${eu(z.bank)}`,[won?'white_check_mark':'x'])}
for(const b of z3.placed)await push(`🤖 [Πρώτο γκολ] ${b.pick} @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}' (${b.half==='1H'?'1ο':'2ο'} ημίχρονο) · 0-0\nΠοσό ${eu(b.stake)} · πιθανότητα μοντέλου ${Math.round(b.p*100)}% · value +${Math.round(b.edge*100)}%\nΤαμείο πρώτου γκολ: ${eu(z3.bank)}`,['soccer']);
for(const b of z3.bets)if(b.res&&before.has(b.id)&&!before.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
  await push(`[Πρώτο γκολ] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}\nΕπιλογή ${b.pick} @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο πρώτου γκολ: ${eu(z3.bank)}`,[won?'white_check_mark':'x'])}
for(const [Z,tag,bk] of [[z4,'👯 Δίδυμος','σαν το δικό σου σύστημα'],[z5,'🎯 Κυνηγός','διαφορά 1 γκολ, 65′-69′'],[z14,'Niko CHF','65′-69′, προσδοκία 3,25+, λίστα αργών γκολ'],[z15,'👑 Καίσαρας','65′-67′, Real Index 50+, δείκτης 50+, λίστα αργών γκολ'],[z16,'🇦🇱 Albanian','65′-67′, Real Index 50+, δείκτης 50+, top 5 σκόρερ πρωταθλήματος'],[z17,'🚛 Scania','65′-67′, Real Index 50+, δείκτης 50+, προσδοκία 3,1+'],[z18,'🚘 Mercedes','65′-67′, συμφωνούν 2 ή και τα 3']]){
  for(const b of Z.placed)await push(`🤖 [${tag}] Over ${b.line} @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}' · σκορ ${b.sc} · ${bk}\nΠοσό ${eu(b.stake)} · μοντέλο ${Math.round(b.p*100)}%${b.pm?' · μικτή '+Math.round(b.pm*100)+'%':''} · value ${b.edge>=0?'+':''}${Math.round(b.edge*100)}%\nΤαμείο ${tag}: ${eu(Z.bank)}`,['soccer']);
  for(const b of Z.bets)if(b.res&&before.has(b.id)&&!before.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
    await push(`[${tag}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}\nOver ${b.line} @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${tag}: ${eu(Z.bank)}`,[won?'white_check_mark':'x'])}}
// ---- 🌗 pre-game robot: Over 1.5 2nd half (bot/pg2h.mjs)
let z6=null;{const b6=new Map(JSON.parse(store.bets6||'[]').map(b=>[b.id,b.res||null])),b9=new Map(JSON.parse(store.bets9||'[]').map(b=>[b.id,b.res||null])),b13=new Map(JSON.parse(store.bets13||'[]').map(b=>[b.id,b.res||null]));const b10=new Map(JSON.parse(store.bets10||'[]').map(b=>[b.id,b.res||null])),b11=new Map(JSON.parse(store.bets11||'[]').map(b=>[b.id,b.res||null])),b12=new Map(JSON.parse(store.bets12||'[]').map(b=>[b.id,b.res||null]));try{z6=await zone6({DATA,ROOT,KEY,store,meta,ht:r.ht||[],e10:r.e10||[]})}catch(e){console.log('z6 error',e.message)}
  if(z6){const T6='🌗 Β\' ημίχρονο',ko=t=>new Date(t).toLocaleTimeString('el-CH',{timeZone:'Europe/Zurich',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    for(const b of z6.placed)await push(`🤖 [${T6}] Over 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.ph==='HT'?`${b.min>45?b.min+'′ (σκορ ημιχρόνου '+b.sc+')':'Ημίχρονο '+b.sc} · Over ${b.line} όλου του ματς`:`Σέντρα ${ko(b.ko)} · πριν το ματς`}\nΠοσό ${eu(b.stake)} · μοντέλο ${Math.round(b.p*100)}% · value +${Math.round(b.edge*100)}% (απόδοση ${b.est?'📐 εκτίμηση ('+(b.est==='mk'?'από την τελευταία απόδοση του ματς':'από το μοντέλο')+') ':'API '}${b.api}, ${b.nb} στοιχηματικές)\nΤαμείο ${T6}: ${eu(z6.bank)}`,['soccer']);
    for(const b of z6.bets)if(b.res&&b6.has(b.id)&&!b6.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T6}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?(b.early?' · ημίχρονο / τώρα ':' · ημίχρονο/τελικό ')+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (μπήκε το γκολ)':''}${b.g2!=null?' · γκολ β\' ημιχρόνου: '+b.g2:''}\nOver 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T6}: ${eu(z6.bank)}`,[won?'white_check_mark':'x'])}}
  if(z6&&z6.z10){const z10=z6.z10,T10='⚽ Over 1.5 πριν τη σέντρα';
    for(const b of z10.placed)await push(`🤖 [${T10}] Over 1.5 @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.ph==='E10'?b.min+'′ (σκορ '+b.sc+')':'Σέντρα σε '+(-b.min)+'′'} · Over 1.5 όλου του ματς\nΠιθανότητα μοντέλου ${(b.p*100).toFixed(0)}% · value ${(b.edge*100).toFixed(0)}%\nΠοσό ${eu(b.stake)} (2%) · απόδοση ${b.est?'📐 εκτίμηση (το API δεν έδινε)':'API '+b.api+(b.nb?' ('+b.nb+' στοιχηματικές)':'')}\nΤαμείο ${T10}: ${eu(z10.bank)}`,['soccer']);
    for(const b of z10.bets)if(b.res&&b10.has(b.id)&&!b10.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T10}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (2ο γκολ)':''}\nOver 1.5 @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T10}: ${eu(z10.bank)}`,[won?'white_check_mark':'x'])}}
  if(z6&&z6.z11){const z11=z6.z11,T11='⚽ Over 2.5 πριν τη σέντρα';
    for(const b of z11.placed)await push(`🤖 [${T11}] Over 2.5 @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.ph==='E10'?b.min+'′ (σκορ '+b.sc+')':'Σέντρα σε '+(-b.min)+'′'} · Over 2.5 όλου του ματς\nΠιθανότητα μοντέλου ${(b.p*100).toFixed(0)}% · value ${(b.edge*100).toFixed(0)}%\nΠοσό ${eu(b.stake)} (2%) · απόδοση ${b.est?'📐 εκτίμηση (το API δεν έδινε)':'API '+b.api+(b.nb?' ('+b.nb+' στοιχηματικές)':'')}\nΤαμείο ${T11}: ${eu(z11.bank)}`,['soccer']);
    for(const b of z11.bets)if(b.res&&b11.has(b.id)&&!b11.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T11}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (3ο γκολ)':''}\nOver 2.5 @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T11}: ${eu(z11.bank)}`,[won?'white_check_mark':'x'])}}
  if(z6&&z6.z12){const z12=z6.z12,T12='⚽ Over 3.5 πριν τη σέντρα';
    for(const b of z12.placed)await push(`🤖 [${T12}] Over 3.5 @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.ph==='E10'?b.min+'′ (σκορ '+b.sc+')':'Σέντρα σε '+(-b.min)+'′'} · Over 3.5 όλου του ματς\nΠιθανότητα μοντέλου ${(b.p*100).toFixed(0)}% · value ${(b.edge*100).toFixed(0)}%\nΠοσό ${eu(b.stake)} (2%) · απόδοση ${b.est?'📐 εκτίμηση (το API δεν έδινε)':'API '+b.api+(b.nb?' ('+b.nb+' στοιχηματικές)':'')}\nΤαμείο ${T12}: ${eu(z12.bank)}`,['soccer']);
    for(const b of z12.bets)if(b.res&&b12.has(b.id)&&!b12.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T12}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (4ο γκολ)':''}\nOver 3.5 @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T12}: ${eu(z12.bank)}`,[won?'white_check_mark':'x'])}}
  if(z6&&z6.z13){const z13=z6.z13,T13='🌗 Λίστα 300 · ήσυχο α′',rk=b=>(b.l2||[]).map((x,i)=>x?(i?b.a:b.h)+' #'+x:null).filter(Boolean).join(', ');
    for(const b of z13.placed)await push(`🤖 [${T13}] Over 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min>45?b.min+'′ (σκορ ημιχρόνου '+b.sc+')':'Ημίχρονο '+b.sc} · Over ${b.line} όλου του ματς\nΛίστα: ${rk(b)}\nΠοσό ${eu(b.stake)} (2%) · απόδοση ${b.est?'📐 εκτίμηση ('+(b.est==='mk'?'από την τελευταία απόδοση του ματς':'από το μοντέλο')+') ':'API '}${b.api}\nΤαμείο ${T13}: ${eu(z13.bank)}`,['soccer']);
    for(const b of z13.bets)if(b.res&&b13.has(b.id)&&!b13.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T13}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?(b.early?' · ημίχρονο / τώρα ':' · ημίχρονο/τελικό ')+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (μπήκε το γκολ)':''}\nOver 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T13}: ${eu(z13.bank)}`,[won?'white_check_mark':'x'])}}
  if(z6&&z6.z9){const z9=z6.z9,T9='🌗 Λίστα 300',rk=b=>(b.l2||[]).map((x,i)=>x?(i?b.a:b.h)+' #'+x:null).filter(Boolean).join(', ');
    for(const b of z9.placed)await push(`🤖 [${T9}] Over 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min>45?b.min+'′ (σκορ ημιχρόνου '+b.sc+')':'Ημίχρονο '+b.sc} · Over ${b.line} όλου του ματς\nΛίστα: ${rk(b)}\nΠοσό ${eu(b.stake)} (2%) · απόδοση ${b.est?'📐 εκτίμηση ('+(b.est==='mk'?'από την τελευταία απόδοση του ματς':'από το μοντέλο')+') ':'API '}${b.api}\nΤαμείο ${T9}: ${eu(z9.bank)}`,['soccer']);
    for(const b of z9.bets)if(b.res&&b9.has(b.id)&&!b9.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T9}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?(b.early?' · ημίχρονο / τώρα ':' · ημίχρονο/τελικό ')+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (μπήκε το γκολ)':''}\nOver 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T9}: ${eu(z9.bank)}`,[won?'white_check_mark':'x'])}}}
// ---- ♊ Gemini Over 1.5 2nd half (bot/gem.mjs, user's rules 2026-12-12)
let z7=null;{const b7=new Map(JSON.parse(store.bets7||'[]').map(b=>[b.id,b.res||null]));try{z7=await zone7({KEY,store,meta,ht:r.ht||[]})}catch(e){console.log('z7 error',e.message)}
  if(z7){const T7='♊ Gemini';
    for(const b of z7.placed)await push(`🤖 [${T7}] Over 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}′ (σκορ ημιχρόνου ${b.sc}) · Over ${b.line} όλου του ματς\nxG ${(+b.st.xg).toFixed(2)} · σουτ περιοχής ${b.st.box} · στην εστία ${b.st.sot} · κόρνερ ${b.st.cor}\nΠοσό ${eu(b.stake)} (Tier 1, 2%) · απόδοση ${b.est?'📐 εκτίμηση ('+(b.est==='mk'?'από την τελευταία απόδοση του ματς':'από το μοντέλο')+') ':'API '}${b.api}\nΤαμείο ${T7}: ${eu(z7.bank)}`,['soccer']);
    for(const b of z7.bets)if(b.res&&b7.has(b.id)&&!b7.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T7}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}${b.early?'\n⚡ Κερδήθηκε πριν τη λήξη (μπήκε το γκολ)':''}\nOver 1.5 β' ημιχρόνου @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T7}: ${eu(z7.bank)}`,[won?'white_check_mark':'x'])}}}
// ---- ⏱ Late Goal Gemini (bot/gem.mjs zone8, user's rules 2026-12-12)
let z8=null;{const b8=new Map(JSON.parse(store.bets8||'[]').map(b=>[b.id,b.res||null]));try{z8=await zone8({DATA,KEY,store,meta,l70:r.l70||[]})}catch(e){console.log('z8 error',e.message)}
  if(z8){const T8='⏱ Late Goal Gemini';
    for(const b of z8.placed)await push(`🤖 [${T8}] Over ${b.line} (γκολ ως τη λήξη) @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}′ · σκορ ${b.sc}\nΤελευταίο 15λεπτο: σουτ περιοχής ${b.st.box} · στην εστία ${b.st.sot} · κόρνερ ${b.st.cor} · xG +${(+b.st.xg).toFixed(2)} · κατοχή ${b.st.pos}%\nΠοσό ${eu(b.stake)} (Tier 1, 2%) · απόδοση ${b.est?'📐 εκτίμηση ('+(b.est==='mk'?'από την τελευταία απόδοση του ματς':'από το μοντέλο')+') ':'API '}${b.api}\nΤαμείο ${T8}: ${eu(z8.bank)}`,['soccer']);
    for(const b of z8.bets)if(b.res&&b8.has(b.id)&&!b8.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
      await push(`[${T8}] ${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · '+b.fs:''}${b.early?'\n⚡ Μπήκε το γκολ':''}\nOver ${b.line} @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${T8}: ${eu(z8.bank)}`,[won?'white_check_mark':'x'])}}}
// ---- shadow strategies, analysis, nightly summary, final report
const SPT_F=0.93,EDGE=0.05,KF=0.25,CAP=0.10;
const rd=x=>Math.max(0.5,Math.round(x*2)/2);
const AI_EDGE=0.05;
let T3S=new Set();try{const f1=path.join(DATA,'top300.json'),j=JSON.parse(fs.readFileSync(fs.existsSync(f1)?f1:path.join(ROOT,'top300.json'),'utf8'));for(const t of j.teams)T3S.add(t[2]+'|'+t[1])}catch(e){console.log('top300 load failed',e.message)}
let G5S=new Set();try{const g1=path.join(DATA,'top5.json');G5S=new Set(JSON.parse(fs.readFileSync(fs.existsSync(g1)?g1:path.join(ROOT,'top5.json'),'utf8')).teams)}catch(e){console.log('top5 load failed',e.message)}
const isG5=b=>G5S.has(b.lg+'|'+b.h)||G5S.has(b.lg+'|'+b.a);
const isT3=b=>{const c=String(b.lg||'').split(' · ')[0];return T3S.has(c+'|'+b.h)||T3S.has(c+'|'+b.a)};
// v224 (user): per-strategy P/L of the current Zurich day (bets placed today) → strat.day
const DAY0=(()=>{const n=Date.now(),z=new Date(new Date(n).toLocaleString('en-US',{timeZone:'Europe/Zurich'}));return n-(z.getHours()*3600+z.getMinutes()*60+z.getSeconds())*1000})();
// v236: every bet from v236 on (it carries b.ag) is staked by attacking intensity (b.ag % of this strategy's bank) instead of Kelly
const kv=(b,x)=>b.ag?{pc:(b.ag||1)/100,odd:b.odd}:Object.assign({p:b.p,odd:b.odd},x||{});
function sim(name,desc,pick,arr){let B=100,n=0,w=0,l=0,st=0,pend=0,dy=0,dw=0,dl=0;const sk=[];for(const b of (arr||r.bets).slice().sort((x,y)=>x.t-y.t)){const q=pick(b);if(!q||B<=0)continue;
  const stake=q.pc?Math.min(rd(B*q.pc),B):q.flat?Math.min(q.flat,B):Math.min(rd(B*Math.min((q.kf||KF)*Math.max(0,(q.p*q.odd-1)/(q.odd-1)),q.cap||CAP)),B);if(!(stake>0))continue;n++;sk.push([b.t,+stake.toFixed(2)]);
  if(!b.res){pend++;continue}if(b.res==='V')continue;st+=stake;{const x=b.res==='W'?stake*(q.odd-1):-stake;if(b.res==='W')w++;else l++;B+=x;if(b.t>=DAY0){dy+=x;if(b.res==='W')dw++;else dl++}}}
  return{name,desc,bank:+B.toFixed(2),pl:+(B-100).toFixed(2),n,w,l,pend,staked:+st.toFixed(2),roi:st?+((B-100)/st*100).toFixed(1):0,sk:sk.slice(-15),day:+dy.toFixed(2),dw,dl}}
function simSw(name,desc,pick,arr){let B=100,pk=100,n=0,w=0,l=0,st=0,pend=0,dy=0,dw=0,dl=0;const sk=[];for(const b of (arr||r.bets).slice().sort((x,y)=>x.t-y.t)){if(b.res==='V'||!pick(b)||B<1||!(b.odd>1))continue;
  const p=0.5*b.p+0.5/(b.odd*1.05);let f=b.ag?b.ag/100:Math.min(0.5*Math.max(0,(p*b.odd-1)/(b.odd-1)),0.10);const brk=B<pk*0.9;if(brk)f*=0.5;const stake=+(B*f).toFixed(2);if(!(stake>0))continue;n++;sk.push([b.t,stake]);if(!b.res){pend++;continue}st+=stake;
  const x=b.res==='W'?stake*(b.odd-1):-stake;if(b.res==='W')w++;else l++;B+=x;if(b.t>=DAY0){dy+=x;if(b.res==='W')dw++;else dl++}if(B>pk)pk=B}
  return{name,desc,bank:+B.toFixed(2),pl:+(B-100).toFixed(2),n,w,l,pend,staked:+st.toFixed(2),roi:st?+((B-100)/st*100).toFixed(1):0,sk:sk.slice(-15),day:+dy.toFixed(2),dw,dl,pk:+pk.toFixed(2),brk:B<pk*0.9?1:0}}
function simRec(name,desc,pick,arr,step=5,cap=0.10){let B=100,T=100+step,n=0,w=0,l=0,st=0,pend=0,dy=0,dw=0,dl=0;const sk=[];for(const b of (arr||r.bets).slice().sort((x,y)=>x.t-y.t)){if(b.res==='V'||!pick(b)||B<1||!(b.odd>1))continue;
  const stake=+Math.min(Math.ceil((T-B)/(b.odd-1)*100)/100,cap*B).toFixed(2);if(!(stake>0))continue;n++;sk.push([b.t,stake]);if(!b.res){pend++;continue}st+=stake;
  if(b.t>=DAY0){dy+=b.res==='W'?stake*(b.odd-1):-stake;if(b.res==='W')dw++;else dl++}
  if(b.res==='W'){w++;B+=stake*(b.odd-1);if(B>=T-0.02)T=B+step}else{l++;B-=stake;T+=step}}
  return{name,desc,bank:+B.toFixed(2),pl:+(B-100).toFixed(2),n,w,l,pend,staked:+st.toFixed(2),roi:st?+((B-100)/st*100).toFixed(1):0,sk:sk.slice(-15),tg:+T.toFixed(2),day:+dy.toFixed(2),dw,dl}}
try{const L=JSON.parse(fs.readFileSync(path.join(DATA,'ai-model.json'),'utf8')).live;const C=JSON.parse(store.lsc||'{}');const n=lsFill(DATA,r.bets,L,C);store.lsc=JSON.stringify(C);if(n)console.log('live-stats P filled',n)}catch(e){console.log('lsFill failed',e.message)}
const strats=[sim('Κύρια','🌴 Lucia (από v248): 65′-69′, δείκτης «Ζωντανό ή ψόφιο» 15′ από 50 και πάνω, τουλάχιστον μία ομάδα στο top-5 σκοραρίσματος του πρωταθλήματος, ποσό 5% (δείκτης 50-64) ή 10% (65+). Πριν: κάθε ματς 65′-69′',b=>({flat:b.stake,odd:b.odd})),
  sim('Σταθερό €1','ίδια στοιχήματα, €1 το καθένα',b=>({flat:1,odd:b.odd})),
  sim('Απόδοση Sporttip −7%','μόνο όπου υπάρχει value και με 7% χαμηλότερη απόδοση',b=>b.p*b.odd*SPT_F-1>=EDGE?{p:b.p,odd:b.odd*SPT_F}:null),
  sim('Μόνο με Real Index','μόνο όπου συμφωνεί και το Real Index',b=>b.ri!=null&&b.ri*b.odd-1>=EDGE?{p:b.ri,odd:b.odd}:null),
  sim('Μόνο με AI','μόνο όπου και το 🤖 AI δείχνει value ≥'+Math.round(AI_EDGE*100)+'%, ποντάρισμα με την πιθανότητα του AI, μετράει από 8/12',b=>b.ai!=null&&b.ai*b.odd-1>=AI_EDGE?{p:b.ai,odd:b.odd}:null),
  sim('Μόνο με 3+ σήματα','μόνο όταν 3+ σήματα (υπέρ μείον κατά) δείχνουν γκολ, μετράει από 8/12',b=>b.sg!=null&&b.sg>=3?{p:b.p,odd:b.odd}:null),
  sim('Μόνο top 300','ίδιοι κανόνες με την Κύρια, μόνο όταν παίζει ομάδα από το top 300 γκολ 70\'-90\'',b=>isT3(b)?kv(b):null),
  // v192 (user, 2026-12-12): close game = score difference 0 or 1 at the bet (archive of robot: ±1 ROI +29% vs ±2+ −11%)
  sim('Κλειστό ματς (διαφορά 0-1)','ίδιοι κανόνες με την Κύρια, μόνο όταν η διαφορά στο σκορ είναι 0 ή 1 γκολ τη στιγμή του στοιχήματος',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&Math.abs(g[0]-g[1])<=1?kv(b):null}),
  sim('Κλειστό ματς €1','διαφορά 0-1, σταθερό €1',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&Math.abs(g[0]-g[1])<=1?{flat:1,odd:b.odd}:null}),
  // v193 user: compare half Kelly (cap 10%)
  sim('½ Kelly','ίδια στοιχήματα, μισό Kelly, όριο 10%',b=>({p:b.p,odd:b.odd,kf:0.5,cap:0.10})),
  sim('½ Kelly · κλειστό ματς','διαφορά 0-1, μισό Kelly, όριο 10%',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&Math.abs(g[0]-g[1])<=1?kv(b,{kf:0.5,cap:0.10}):null}),
  // v195 user: 📊 model with live stats (shots, SoT, corners, xG, last-10' pressure) must also see value ≥5%
  sim('📊 Μόνο με ζωντανά στατιστικά','μόνο όπου και το μοντέλο με σουτ, κόρνερ, xG και πίεση 10′ δείχνει value ≥5%, ¼ Kelly με αυτή την πιθανότητα',b=>b.ls!=null&&b.ls*b.odd-1>=0.05?{p:b.ls,odd:b.odd}:null),
  // v223 (user, 2026-12-13): loss-recovery staking on the «κλειστό ματς» bets, virtual only. Target = bank +€5; a loss raises the target by €5;
  // stake = what reaches the target at this odd, never above 10% of the bank (uncapped version went broke in 35% of reshuffles)
  simRec('🛟 Κάλυψη ζημιάς · κλειστό ματς','διαφορά 0-1, ποντάρει όσο χρειάζεται για ταμείο +€5, κάθε χάσιμο ανεβάζει τον στόχο €5, όριο 10% του ταμείου',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&Math.abs(g[0]-g[1])<=1}),
  // v226 (user asked a shadow tuned for more wins, 2026-12-13): closed match (diff 0-1) AND (model P ≥70% OR ≥3 goals already). Retro 57 bets 77% (halves 74%/81%), picked among ~220 filters → expect a bit lower live
  sim('🔮 Fable 5.2','κλειστό ματς (διαφορά 0-1) και επιπλέον μοντέλο ≥70% ή ήδη 3+ γκολ στο ματς, ¼ Kelly',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&Math.abs(g[0]-g[1])<=1&&(b.p>=0.70||g[0]+g[1]>=3)?kv(b):null}),
  // v227 (user, 2026-12-13): same bets as Fable 5.2 with protective bankroll rules: ½ Kelly on mixed P (50% model + 50% market 1/(odd×1.05)), cap 10%,
  // and half stake while the bank is ≥10% below its peak. Bootstrap: worst drawdown 20% vs 34% (¼ Kelly) if hit rate falls to 67%
  simSw('🇨🇭 Fable 5.2 swiss','ίδια στοιχήματα με το Fable 5.2, ½ Kelly σε μικτή πιθανότητα (μισό μοντέλο, μισή αγορά), όριο 10%, μισό ποντάρισμα όταν το ταμείο είναι 10% κάτω από την κορυφή του',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&Math.abs(g[0]-g[1])<=1&&(b.p>=0.70||g[0]+g[1]>=3)}),
  // v228 (user, 2026-12-13): best minute + best filters. Bet placed 65′-69′ (market margin grows later: 9% at 66′ → 24% at 87′ vs 70k archive), closed match (diff 0-1), ≥2 goals already (never 0-0). Retro 31 bets 26-5 (84%; halves 85/82), small sample
  sim('🇬🇷 Fable 5.2 Greek','μόνο 65′-69′, κλειστό ματς (διαφορά 0-1) και ήδη 2+ γκολ στο ματς, ¼ Kelly',b=>{const g=String(b.sc||'').split('-').map(Number);return b.min<=69&&g.length===2&&Math.abs(g[0]-g[1])<=1&&g[0]+g[1]>=2?kv(b):null}),
  sim('🇩🇪 German Fable 5.2','μόνο όταν παίζει ομάδα από τις 5 καλύτερες σε σκοράρισμα του πρωταθλήματός της (3 χρόνια), κλειστό ματς (διαφορά 0-1), όχι 0-0, ¼ Kelly',b=>{const g=String(b.sc||'').split('-').map(Number);return isG5(b)&&g.length===2&&Math.abs(g[0]-g[1])<=1&&g[0]+g[1]>=1?kv(b):null}),
  // v232 (user): robots no longer have a minimum odd; this keeps the old rule for comparison
  sim('Με το παλιό όριο απόδοσης (≥1.40)','ίδια στοιχήματα με την Κύρια, μόνο όσα έχουν απόδοση 1.40 και πάνω (ο κανόνας πριν τη v232)',b=>b.odd>=1.4?{flat:b.stake,odd:b.odd}:null),
  // v236 (user): value no longer decides; this keeps the old rule (only bets with value ≥5%) for comparison
  sim('Μόνο με value ≥5% (παλιός κανόνας)','ίδια στοιχήματα με την Κύρια, μόνο όσα είχαν value 5% και πάνω (ο κανόνας πριν τη v236)',b=>!b.nv?{flat:b.stake,odd:b.odd}:null)];
function groups(key,arr){const m={};for(const b of (arr||r.bets)){if(!b.res||b.res==='V')continue;const k=key(b);const g=m[k]||(m[k]={k,n:0,w:0,st:0,pl:0});g.n++;g.st+=b.stake;const x=b.res==='W'?b.stake*(b.odd-1):-b.stake;g.pl+=x;if(b.res==='W')g.w++}
  return Object.values(m).map(g=>({...g,st:+g.st.toFixed(2),pl:+g.pl.toFixed(2),roi:g.st?+(g.pl/g.st*100).toFixed(1):0})).sort((a,b)=>b.n-a.n)}
const an={lg:groups(b=>b.lg),min:groups(b=>b.min<=70?"65'-70'":b.min<=75?"71'-75'":"76'-80'"),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00')};
const strats2=[sim('Κύρια','από v249: μόνο 17′-22′, μόνο στο 0-0, μόνο ματς με προσδοκία 3,2+ γκολ (από v261, πριν 3,5+), Over 0,5 α′ ημιχρόνου, ποσό 3% / 5% / 7% από τον δείκτη (από v252). Πριν: 17′-30′, και Over 1,5 όταν προηγείται το αουτσάιντερ',b=>({flat:b.stake,odd:b.odd}),z.bets),sim('Σταθερό €1','ίδια στοιχήματα, €1 το καθένα',b=>({flat:1,odd:b.odd}),z.bets),
  sim('Απόδοση Sporttip −7%','μόνο όπου υπάρχει value και με 7% χαμηλότερη απόδοση',b=>b.p*b.odd*SPT_F-1>=EDGE?{p:b.p,odd:b.odd*SPT_F}:null,z.bets),
  sim('Μόνο με AI','μόνο όπου και το 🤖 AI δείχνει value ≥'+Math.round(AI_EDGE*100)+'%, ποντάρισμα με την πιθανότητα του AI, μετράει από 8/12',b=>b.ai!=null&&b.ai*b.odd-1>=AI_EDGE?{p:b.ai,odd:b.odd}:null,z.bets),
  sim('Μόνο top 300','ίδιοι κανόνες με την Κύρια, μόνο όταν παίζει ομάδα από το top 300 γκολ 70\'-90\'',b=>isT3(b)?{p:b.p,odd:b.odd}:null,z.bets),
  // v198 user: only 0-0 (Over 0.5 1st half), and 0-0 from 22'
  sim('Μόνο 0-0','μόνο όταν είναι 0-0 (Over 0,5 α′ ημιχρόνου), ¼ Kelly (χωρίς value: 1-3% ανάλογα με την επιθετικότητα)',b=>b.sc==='0-0'?kv(b):null,z.bets),
  sim('0-0 από 22′','μόνο 0-0 και λεπτό 22′-30′, ¼ Kelly',b=>b.sc==='0-0'&&b.min>=22?kv(b):null,z.bets),
  sim('Μόνο 0-0 €1','μόνο 0-0, σταθερό €1',b=>b.sc==='0-0'?{flat:1,odd:b.odd}:null,z.bets),
  sim('Με το παλιό όριο απόδοσης (≥1.40)','ίδια στοιχήματα, μόνο με απόδοση 1.40 και πάνω',b=>b.odd>=1.4?{flat:b.stake,odd:b.odd}:null,z.bets),
  sim('Μόνο με value ≥5% (παλιός κανόνας)','μόνο όσα είχαν value 5% και πάνω (ο κανόνας πριν τη v236)',b=>!b.nv?{flat:b.stake,odd:b.odd}:null,z.bets),sim('Over 1,5 α′ ημιχρόνου €1','δοκιμή μόνο για καταγραφή (v281): στο 17′-20′ με ακριβώς ένα γκολ ήδη και Δείκτη γκολ 20′ 50+, Over 1,5 α′ ημιχρόνου με την πραγματική απόδοση, €1 το καθένα. Δικά του ματς, όχι του Nairobi',b=>({flat:1,odd:b.odd}),z.b19||[]),sim('Απόδοση Sporttip −7% · Over 1,5 α′ €1','τα ίδια στοιχήματα με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z.b19||[])];
const an2={lg:groups(b=>b.lg,z.bets),min:groups(b=>b.min<=21?"17'-21'":b.min<=26?"22'-26'":"27'-30'",z.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00',z.bets)};
const strats3=[sim('Κύρια','¼ Kelly, καλύτερη απόδοση αγοράς',b=>({flat:b.stake,odd:b.odd}),z3.bets),sim('Σταθερό €1','ίδια στοιχήματα, €1 το καθένα',b=>({flat:1,odd:b.odd}),z3.bets),
  sim('Απόδοση Sporttip −7%','μόνο όπου υπάρχει value και με 7% χαμηλότερη απόδοση',b=>b.p*b.odd*SPT_F-1>=EDGE?{p:b.p,odd:b.odd*SPT_F}:null,z3.bets),
  sim('Μόνο ομάδες','χωρίς στοιχήματα στο «Κανένα γκολ»',b=>b.k!=='n'?{flat:b.stake,odd:b.odd}:null,z3.bets),
  sim('Μόνο top 300','ίδιοι κανόνες με την Κύρια, μόνο όταν παίζει ομάδα από το top 300 γκολ 70\'-90\'',b=>isT3(b)?{p:b.p,odd:b.odd}:null,z3.bets),
  sim('Μόνο λίστα πρώτου γκολ','μόνο όταν η επιλογή είναι ομάδα του top 300 «σκοράρει πρώτη», μετράει από 9/12',b=>b.fgl?{p:b.p,odd:b.odd}:null,z3.bets),
  /* v263 (user): three record-only shadows on the 5-10% rule bets */sim('Εκτός λίστας 🥇 €1','μόνο όταν η επιλογή ΔΕΝ είναι ομάδα της λίστας «σκοράρει πρώτη», €1 το καθένα',b=>!b.fgl?{flat:1,odd:b.odd}:null,z3.bets),
  sim('Value 7,5-10% €1','μόνο στοιχήματα με value από 7,5% έως 10%, €1 το καθένα',b=>b.edge>=0.075?{flat:1,odd:b.odd}:null,z3.bets),
  sim('Μόνο 6′-15′ €1','μόνο στοιχήματα που μπήκαν από το 6′ έως το 15′, €1 το καθένα',b=>b.min>=6&&b.min<=15?{flat:1,odd:b.odd}:null,z3.bets)];
const an3={pick:groups(b=>b.k==='n'?'Κανένα γκολ':b.k==='h'?'Γηπεδούχος':'Φιλοξενούμενος',z3.bets),min:groups(b=>b.min<=15?"1'-15'":b.min<=30?"16'-30'":b.min<=45?"31'-45'":b.min<=60?"46'-60'":b.min<=75?"61'-75'":"76'+",z3.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00',z3.bets),lg:groups(b=>b.lg,z3.bets)};
const strats4=[sim('Κύρια','½ Kelly μικτής πιθανότητας, απόδοση Sporttip (API −7%)',b=>({flat:b.stake,odd:b.odd}),z4.bets),sim('Σταθερό €1','ίδια στοιχήματα, €1 το καθένα',b=>({flat:1,odd:b.odd}),z4.bets),
  sim('Με απόδοση API','ίδια ποσά, αν έπαιρνες την απόδοση του API αντί για Sporttip',b=>({flat:b.stake,odd:b.api||b.odd}),z4.bets),
  sim('Με το παλιό όριο απόδοσης (≥1.40)','ίδια στοιχήματα, μόνο με απόδοση Sporttip 1.40 και πάνω',b=>b.odd>=1.4?{flat:b.stake,odd:b.odd}:null,z4.bets),
  sim('Μόνο με value ≥15% (παλιός κανόνας)','μόνο όσα είχαν value 15% και πάνω στη μικτή πιθανότητα (ο κανόνας πριν τη v236)',b=>!b.nv?{flat:b.stake,odd:b.odd}:null,z4.bets)];
const strats5=[sim('Κύρια','κάθε ματς με διαφορά 1 γκολ στο 65′-69′, μόνο όταν το «Ζωντανό ή ψόφιο» των τελευταίων 20′ είναι 50 και πάνω (από v246, πριν 35+), έχει ήδη μπει γκολ στο β′ ημίχρονο και δεν υπάρχει κόκκινη (από v240), ποσό 3% (δείκτης 50-64) ή 8% (65+) του ταμείου (από v239)',b=>({flat:b.stake||1,odd:b.odd}),z5.bets),sim('Απόδοση Sporttip −7%','ίδια στοιχήματα, €1, με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z5.bets),
  sim('Μόνο με value ≥5%','μόνο όπου και το μοντέλο βλέπει value, ¼ Kelly',b=>b.p*b.odd-1>=EDGE?{p:b.p,odd:b.odd}:null,z5.bets),
  sim('Μόνο 1-0 / 0-1','μόνο όταν έχει μπει ένα γκολ συνολικά',b=>b.sc==='1-0'||b.sc==='0-1'?{flat:1,odd:b.odd}:null,z5.bets),
  sim('Με το παλιό όριο απόδοσης (≥1.40)','ίδια στοιχήματα €1, μόνο με απόδοση 1.40 και πάνω',b=>b.odd>=1.4?{flat:1,odd:b.odd}:null,z5.bets)];
const an4={lg:groups(b=>b.lg,z4.bets),min:groups(b=>b.min<=70?"65'-70'":b.min<=75?"71'-75'":"76'-80'",z4.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00',z4.bets)};
const strats14=[sim('Κύρια','στο 65′-69′: προσδοκία γκολ 3,25+ και τουλάχιστον μία ομάδα στη λίστα top 300 αργών γκολ, ποσό 5% του ταμείου',b=>({flat:b.stake||1,odd:b.odd}),z14.bets),sim('Απόδοση Sporttip −7%','ίδια στοιχήματα, €1, με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z14.bets),sim('Σταθερό €1','ίδια στοιχήματα με €1',b=>({flat:1,odd:b.odd}),z14.bets),sim('Και οι δύο στη λίστα €1','μόνο όταν και οι δύο ομάδες είναι στη λίστα αργών γκολ',b=>b.n3===2?{flat:1,odd:b.odd}:null,z14.bets),sim('Με δείκτη 50+ €1','μόνο όταν το «Ζωντανό ή ψόφιο» 15′ είναι 50 και πάνω',b=>b.pu>=50?{flat:1,odd:b.odd}:null,z14.bets)];
const strats15=[sim('Κύρια','στο 65′-67′ για ένα ακόμα γκολ: Real Index 50%+, δείκτης «Ζωντανό ή ψόφιο» 50+ και τουλάχιστον μία ομάδα στη λίστα top 300 αργών γκολ, ποσό 5% του ταμείου',b=>({flat:b.stake||1,odd:b.odd}),z15.bets),sim('Απόδοση Sporttip −7%','ίδια στοιχήματα, €1, με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z15.bets),sim('Σταθερό €1','ίδια στοιχήματα με €1',b=>({flat:1,odd:b.odd}),z15.bets),sim('Και οι δύο στη λίστα €1','μόνο όταν και οι δύο ομάδες είναι στη λίστα αργών γκολ',b=>b.n3===2?{flat:1,odd:b.odd}:null,z15.bets),sim('Προσδοκία 3+ €1','μόνο όταν η προσδοκία γκολ του ματς είναι 3,00 και πάνω',b=>b.lam>=3?{flat:1,odd:b.odd}:null,z15.bets),sim('Ήδη 2+ γκολ €1','μόνο όταν το ματς έχει ήδη 2 ή περισσότερα γκολ',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&g[0]+g[1]>=2?{flat:1,odd:b.odd}:null},z15.bets),sim('Γκολ στο β′ €1','μόνο όταν έχει ήδη μπει γκολ στο β′ ημίχρονο',b=>b.g2>=1?{flat:1,odd:b.odd}:null,z15.bets),sim('Μόνο πραγματική απόδοση €1','μόνο όταν το API έδινε απόδοση (όχι 📐 εκτίμηση)',b=>!b.est?{flat:1,odd:b.odd}:null,z15.bets)];
const an15={sc:groups(b=>b.sc,z15.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00+',z15.bets),lg:groups(b=>b.lg,z15.bets)};
const strats16=[sim('Κύρια','στο 65′-67′ για ένα ακόμα γκολ: Real Index 50%+, δείκτης «Ζωντανό ή ψόφιο» 50+ και τουλάχιστον μία ομάδα στις 5 που σκοράρουν περισσότερο στο πρωτάθλημά της, ποσό 5% του ταμείου',b=>({flat:b.stake||1,odd:b.odd}),z16.bets),sim('Απόδοση Sporttip −7%','ίδια στοιχήματα, €1, με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z16.bets),sim('Σταθερό €1','ίδια στοιχήματα με €1',b=>({flat:1,odd:b.odd}),z16.bets),sim('Και στη λίστα αργών γκολ €1','μόνο όταν υπάρχει και ομάδα από τη λίστα top 300 αργών γκολ',b=>b.n3>=1?{flat:1,odd:b.odd}:null,z16.bets),sim('Προσδοκία 3+ €1','μόνο όταν η προσδοκία γκολ του ματς είναι 3,00 και πάνω',b=>b.lam>=3?{flat:1,odd:b.odd}:null,z16.bets),sim('Μόνο μία ομάδα top 5 €1','μόνο όταν ακριβώς μία από τις δύο ομάδες είναι στο top 5',b=>b.n5===1?{flat:1,odd:b.odd}:null,z16.bets),sim('Χωρίς γκολ στο β′ €1','μόνο όταν δεν έχει μπει ακόμα γκολ στο β′ ημίχρονο',b=>b.g2===0?{flat:1,odd:b.odd}:null,z16.bets),sim('Μόνο πραγματική απόδοση €1','μόνο όταν το API έδινε απόδοση (όχι 📐 εκτίμηση)',b=>!b.est?{flat:1,odd:b.odd}:null,z16.bets)];
const an16={sc:groups(b=>b.sc,z16.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00+',z16.bets),lg:groups(b=>b.lg,z16.bets)};
const strats17=[sim('Κύρια','στο 65′-67′ για ένα ακόμα γκολ: Real Index 50%+, δείκτης «Ζωντανό ή ψόφιο» 50+ και προσδοκία γκολ του ματς 3,1 και πάνω, ποσό 5% του ταμείου',b=>({flat:b.stake||1,odd:b.odd}),z17.bets),sim('Απόδοση Sporttip −7%','ίδια στοιχήματα, €1, με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z17.bets),sim('Σταθερό €1','ίδια στοιχήματα με €1',b=>({flat:1,odd:b.odd}),z17.bets),sim('Real Index 60%+ €1','μόνο όταν το Real Index είναι 60% και πάνω',b=>b.ri>=0.6?{flat:1,odd:b.odd}:null,z17.bets),sim('Ήδη 2+ γκολ €1','μόνο όταν το ματς έχει ήδη 2 ή περισσότερα γκολ',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&g[0]+g[1]>=2?{flat:1,odd:b.odd}:null},z17.bets),sim('Προσδοκία 3,5+ €1','μόνο όταν η προσδοκία γκολ είναι 3,50 και πάνω',b=>b.lam>=3.5?{flat:1,odd:b.odd}:null,z17.bets),sim('Με ομάδα σε λίστα €1','μόνο όταν υπάρχει ομάδα από τη λίστα αργών γκολ ή από το top 5 σκοραρίσματος',b=>b.n3>=1||b.n5>=1?{flat:1,odd:b.odd}:null,z17.bets),sim('Μόνο πραγματική απόδοση €1','μόνο όταν το API έδινε απόδοση (όχι 📐 εκτίμηση)',b=>!b.est?{flat:1,odd:b.odd}:null,z17.bets)];
const an17={sc:groups(b=>b.sc,z17.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00+',z17.bets),lg:groups(b=>b.lg,z17.bets)};
const strats18=[sim('Κύρια','στο 65′-67′ για ένα ακόμα γκολ: Real Index 50%+, δείκτης «Ζωντανό ή ψόφιο» 50+ και να ισχύουν τουλάχιστον δύο από τα τρία (ομάδα στη λίστα αργών γκολ, ομάδα στο top 5 σκοραρίσματος, προσδοκία 3,1+), ποσό 5% του ταμείου',b=>({flat:b.stake||1,odd:b.odd}),z18.bets),sim('Απόδοση Sporttip −7%','ίδια στοιχήματα, €1, με 7% χαμηλότερη απόδοση',b=>({flat:1,odd:b.odd*SPT_F}),z18.bets),sim('Σταθερό €1','ίδια στοιχήματα με €1',b=>({flat:1,odd:b.odd}),z18.bets),sim('Και τα τρία μαζί €1','μόνο όταν ισχύουν και τα τρία κριτήρια',b=>b.vt===3?{flat:1,odd:b.odd}:null,z18.bets),sim('Ήδη 2+ γκολ €1','μόνο όταν το ματς έχει ήδη 2 ή περισσότερα γκολ',b=>{const g=String(b.sc||'').split('-').map(Number);return g.length===2&&g[0]+g[1]>=2?{flat:1,odd:b.odd}:null},z18.bets),sim('Real Index 60%+ €1','μόνο όταν το Real Index είναι 60% και πάνω',b=>b.ri>=0.6?{flat:1,odd:b.odd}:null,z18.bets),sim('Μόνο πραγματική απόδοση €1','μόνο όταν το API έδινε απόδοση (όχι 📐 εκτίμηση)',b=>!b.est?{flat:1,odd:b.odd}:null,z18.bets)];
const an18={sc:groups(b=>b.sc,z18.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00+',z18.bets),lg:groups(b=>b.lg,z18.bets)};
const an14={sc:groups(b=>b.sc,z14.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00',z14.bets),lg:groups(b=>b.lg,z14.bets)};
const an5={min:groups(b=>b.min<=69?"65'-69'":b.min<=82?"80'-82'":b.min<=85?"83'-85'":"86'-88'",z5.bets),sc:groups(b=>b.sc,z5.bets),odd:groups(b=>b.odd<1.4?'έως 1.39':b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00',z5.bets),lg:groups(b=>b.lg,z5.bets)};
const zh=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'}),hr=+new Date().toLocaleString('en-GB',{timeZone:'Europe/Zurich',hour:'2-digit',hour12:false});
const today=zh(Date.now());
if(hr>=23&&meta.lastSum!==today){meta.lastSum=today;const T=r.bets.filter(b=>zh(b.t)===today),W=T.filter(b=>b.res==='W'),L=T.filter(b=>b.res==='L'),P=T.filter(b=>!b.res);
  const pl=W.reduce((a,b)=>a+b.stake*(b.odd-1),0)-L.reduce((a,b)=>a+b.stake,0);
  await push(`🌙 Σύνοψη ημέρας ${pl>=0?'+':'−'}${eu(pl)}`,`Σήμερα: ${T.length} στοιχήματα, ${W.length} κέρδη, ${L.length} χασίματα${P.length?', '+P.length+' ανοιχτά':''}\nΤαμείο ${eu(r.bank)} (${r.bank>=100?'+':'−'}${eu(r.bank-100)} από την αρχή)\nSporttip −7%: ${eu(strats[2].bank)} · €1: ${eu(strats[1].bank)} · Real Index: ${eu(strats[3].bank)}`+(()=>{const T2=z.bets.filter(b=>zh(b.t)===today),W2=T2.filter(b=>b.res==='W').length,L2=T2.filter(b=>b.res==='L').length;return `\n17'-30' (ημίχρονο): ${T2.length} στοιχ., ${W2} κέρδη, ${L2} χασίματα · ταμείο ${eu(z.bank)}`})()+(()=>{const T3=z3.bets.filter(b=>zh(b.t)===today),W3=T3.filter(b=>b.res==='W').length,L3=T3.filter(b=>b.res==='L').length;return `\nΠρώτο γκολ: ${T3.length} στοιχ., ${W3} κέρδη, ${L3} χασίματα · ταμείο ${eu(z3.bank)}`})()+[[z4,'👯 Δίδυμος'],[z5,'🎯 Κυνηγός']].concat(z6?[[z6,'🌗 Β\' ημίχρονο']]:[]).concat(z7?[[z7,'♊ Gemini']]:[]).concat(z8?[[z8,'⏱ Late Goal Gemini']]:[]).map(([Z,tg])=>{const T=Z.bets.filter(b=>zh(b.t)===today);return `\n${tg}: ${T.length} στοιχ., ${T.filter(b=>b.res==='W').length} κέρδη, ${T.filter(b=>b.res==='L').length} χασίματα · ταμείο ${eu(Z.bank)}`}).join(''),['crescent_moon'])}
const endT=meta.start+DAYS*864e5;let report=meta.report||null;
if(!report&&Date.now()>=endT&&(!r.bets.some(b=>!b.res)||Date.now()>endT+3*36e5)){
  const best=strats.slice().sort((a,b)=>b.pl-a.pl)[0],spt=strats[2],nDone=strats[0].w+strats[0].l;
  const good=an.lg.filter(g=>g.n>=3&&g.roi>0).map(g=>g.k),bad=an.lg.filter(g=>g.n>=3&&g.roi<0).map(g=>g.k);
  const rec=nDone<30?`Λίγα στοιχήματα (${nDone}) για ασφαλές συμπέρασμα: συνέχισε το εικονικό τεστ πριν παίξεις πραγματικά.`:spt.roi>3?`Με αποδόσεις τύπου Sporttip βγήκε κέρδος (ROI ${spt.roi}%). Αξίζει δοκιμή με πολύ μικρά ποσά.`:spt.roi>0?`Οριακό κέρδος με αποδόσεις Sporttip (ROI ${spt.roi}%): μην παίξεις ακόμα πραγματικά, συνέχισε τη μέτρηση.`:`Με αποδόσεις Sporttip βγήκε ζημιά (ROI ${spt.roi}%): μην παίξεις πραγματικά με αυτούς τους κανόνες.`;
  report={t:Date.now(),best:best.name,rec,good,bad};meta.report=report;
  await push('📊 Αναφορά εβδομάδας',`Καλύτερη στρατηγική: ${best.name} (${best.pl>=0?'+':'−'}${eu(best.pl)})\nΚύρια: ${eu(strats[0].bank)} · Sporttip −7%: ${eu(spt.bank)}\n${rec}\nΛεπτομέρειες στο Ταμείο → Εικονικό τεστ.`,['bar_chart'])}
let report2=meta.report2||null;const end2=meta.start2+DAYS*864e5;
if(!report2&&Date.now()>=end2&&(!z.bets.some(b=>!b.res)||Date.now()>end2+3*36e5)){const spt=strats2[2],n=strats2[0].w+strats2[0].l,best=strats2.slice().sort((a,b)=>b.pl-a.pl)[0];
  const rec=n<30?`Λίγα στοιχήματα (${n}) για ασφαλές συμπέρασμα.`:spt.roi>3?`Κέρδος με αποδόσεις τύπου Sporttip (ROI ${spt.roi}%). Αξίζει δοκιμή με πολύ μικρά ποσά.`:spt.roi>0?`Οριακό κέρδος (ROI ${spt.roi}%): συνέχισε τη μέτρηση.`:`Ζημιά με αποδόσεις Sporttip (ROI ${spt.roi}%): μην παίξεις πραγματικά.`;
  report2={t:Date.now(),best:best.name,rec,good:an2.lg.filter(g=>g.n>=3&&g.roi>0).map(g=>g.k),bad:an2.lg.filter(g=>g.n>=3&&g.roi<0).map(g=>g.k)};meta.report2=report2;
  await push("📊 Αναφορά εβδομάδας 17'-30'",`Κύρια: ${eu(strats2[0].bank)} · Sporttip −7%: ${eu(spt.bank)}\n${rec}`,['bar_chart'])}
let report3=meta.report3||null;const end3=meta.start3+DAYS*864e5;
if(!report3&&Date.now()>=end3&&(!z3.bets.some(b=>!b.res)||Date.now()>end3+3*36e5)){const spt=strats3[2],n=strats3[0].w+strats3[0].l,best=strats3.slice().sort((a,b)=>b.pl-a.pl)[0];
  const rec=n<30?`Λίγα στοιχήματα (${n}) για ασφαλές συμπέρασμα.`:spt.roi>3?`Κέρδος με αποδόσεις τύπου Sporttip (ROI ${spt.roi}%). Αξίζει δοκιμή με πολύ μικρά ποσά.`:spt.roi>0?`Οριακό κέρδος (ROI ${spt.roi}%): συνέχισε τη μέτρηση.`:`Ζημιά με αποδόσεις Sporttip (ROI ${spt.roi}%): μην παίξεις πραγματικά.`;
  report3={t:Date.now(),best:best.name,rec};meta.report3=report3;
  await push("📊 Αναφορά εβδομάδας · Πρώτο γκολ",`Κύρια: ${eu(strats3[0].bank)} · Sporttip −7%: ${eu(spt.bank)}\n${rec}`,['bar_chart'])}
// ---- data recorder for model training (no keys, match data only)
try{const rc=r.rec||{rows:[],results:[]};if(rc.err)console.log('recorder error',rc.err);const RD=path.join(DATA,'rec');fs.mkdirSync(RD,{recursive:true});
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Zurich'}).format(new Date());
  if(rc.rows.length)fs.appendFileSync(path.join(RD,day+'.jsonl'),rc.rows.map(x=>JSON.stringify(x)).join('\n')+'\n');
  if(rc.results.length)fs.appendFileSync(path.join(RD,'results-'+day.slice(0,7)+'.jsonl'),rc.results.map(x=>JSON.stringify(x)).join('\n')+'\n');
  console.log('rec rows='+rc.rows.length+' results='+rc.results.length)}catch(e){console.log('rec write failed',e.message)}
try{if(!meta.entT||Date.now()-meta.entT>36e5){meta.entry=entryStats();meta.entT=Date.now()}}catch(e){console.log('entry stats failed',e.message)}
try{if(!meta.devT||Date.now()-meta.devT>36e5){meta.devil=devilStats();meta.devT=Date.now()}}catch(e){console.log('devil stats failed',e.message)}
try{if(!meta.clvT||Date.now()-meta.clvT>36e5){meta.clvB=clvBase();meta.clvT=Date.now()}}catch(e){console.log('clv base failed',e.message)}
try{if(!meta.prdT||Date.now()-meta.prdT>36e5){meta.pred=predStats();meta.prdT=Date.now()}}catch(e){console.log('pred stats failed',e.message)}
try{if(!meta.fgxT||Date.now()-meta.fgxT>36e5){meta.fgx=fgxStats();meta.fgxT=Date.now()}}catch(e){console.log('fgx stats failed',e.message)}
delete store.key;store.__meta=JSON.stringify(meta);
for(const k of ['teams2','snap','gi','ril'])if(store[k]&&store[k].length>2e6)delete store[k];
fs.writeFileSync(stF,JSON.stringify(store));
// ---- best entry minute (2H, Over goals+0.5) from the archive, recomputed hourly
// ---- 📢 expert predictions (API-Football /predictions): O/U hit rate and goal after 70' (live-recorded + historical backfill)
function ouParse(s){const m=/^([+-])\s*(\d+(?:\.\d+)?)$/.exec(String(s||'').trim());return m?{dir:m[1]==='+'?1:-1,line:+m[2]}:null}
// ---- first goal: 💸 pre-match drift (60'→5') and 🎯 early pressure at 0-0 (15'/10') vs who scored first, recomputed hourly
function fgxStats(){const RD=path.join(DATA,'rec');if(!fs.existsSync(RD))return null;const R={},PM={},EP={},LUr={};
  for(const f of fs.readdirSync(RD)){for(const l of fs.readFileSync(path.join(RD,f),'utf8').split('\n')){if(!l)continue;let x;try{x=JSON.parse(l)}catch(_){continue}
    if(x.k==='r'){if(['FT','AET','PEN'].includes(x.st)&&x.g)R[x.id]=x}else if(x.k==='lu'){LUr[x.id]=x}else if(x.k==='pm'){(PM[x.id]=PM[x.id]||{})[x.b]=x}else if(x.k==='ep'){(EP[x.id]=EP[x.id]||{})[x.b]=x}}}
  const firstOf=r=>{const G=r.g.slice().sort((a,b)=>a[0]+a[1]/100-b[0]-b[1]/100);if(!G.length)return'n';const g=G[0];return g[3]==='og'?(g[2]==='h'?'a':'h'):g[2]};
  const imp=o=>{if(!o||!o[0]||!o[2])return null;const q=[1/o[0],o[1]?1/o[1]:0,1/o[2]],s=q[0]+q[1]+q[2];return[q[0]/s,q[2]/s]};
  const T={},add=(G,k,i,f)=>{const g=G[k]||(G[k]={k,n:0,ih:0,ia:0,ni:0,ah:0,aa:0});g.n++;if(i){g.ih+=i[0];g.ia+=i[1];g.ni++}if(f==='h')g.ah++;if(f==='a')g.aa++};
  const D={},P={};let nD=0,nP=0;
  for(const id in PM){const r=R[id];if(!r)continue;const a=PM[id][60]||PM[id][30],z=PM[id][5]||PM[id][30];if(!a||!z||a===z)continue;
    const use=a.fts&&a.fts[0]&&z.fts&&z.fts[0]?'fts':'mw',o1=a[use][0],o2=z[use][0];if(!o1||!o2)continue;const d=o2/o1-1;nD++;
    add(D,d<=-0.05?'Γηπεδούχος: απόδοση έπεσε ≥5%':d>=0.05?'Γηπεδούχος: απόδοση ανέβηκε ≥5%':'Σταθερή (±5%)',imp(z.fts&&z.fts[0]?z.fts:null),firstOf(r))}
  const U={};let nU=0;for(const id in LUr){const r=R[id],x=LUr[id];if(!r||!x.h||!x.a)continue;nU++;const f=firstOf(r),i=imp(x.fts);let k='Κανονικές ενδεκάδες';
    if(x.h[1]===1)k='Λείπει ο πρώτος σκόρερ γηπεδούχου';else if(x.a[1]===1)k='Λείπει ο πρώτος σκόρερ φιλοξενούμενου';else if(x.h[0]>=4)k='Rotation γηπεδούχου (≥4 αλλαγές)';else if(x.a[0]>=4)k='Rotation φιλοξενούμενου (≥4 αλλαγές)';add(U,k,i,f)}
  for(const id in EP){const r=R[id];if(!r)continue;const e=EP[id][15]||EP[id][10];if(!e||!e.h||!e.a)continue;const pts=x=>3*(x[1]||0)+((x[0]||0)-(x[1]||0))+(x[2]||0)+5*(x[3]||0),df=pts(e.h)-pts(e.a);nP++;
    const G=r.g.filter(g=>g[0]+g[1]/100>e.m);const rr={g:G};add(P,df>=3?'Πιέζει ο γηπεδούχος':df<=-3?'Πιέζει ο φιλοξενούμενος':'Ισορροπία',imp(e.fts),firstOf(rr))}
  const fin=G=>Object.values(G).map(g=>({k:g.k,n:g.n,ih:g.ni?+(g.ih/g.ni).toFixed(3):null,ia:g.ni?+(g.ia/g.ni).toFixed(3):null,ah:+(g.ah/g.n).toFixed(3),aa:+(g.aa/g.n).toFixed(3)})).sort((a,b)=>b.n-a.n);
  return{t:Date.now(),drift:fin(D),press:fin(P),lu:fin(U),nU,luM:Object.keys(LUr).length,nD,nP,pmM:Object.keys(PM).length,epM:Object.keys(EP).length}}
function predStats(){const RD=path.join(DATA,'rec');if(!fs.existsSync(RD))return null;const R={},P={},H=[],first={};
  for(const f of fs.readdirSync(RD)){for(const l of fs.readFileSync(path.join(RD,f),'utf8').split('\n')){if(!l)continue;let x;try{x=JSON.parse(l)}catch(_){continue}
    if(x.k==='r'){if(['FT','AET','PEN'].includes(x.st)&&x.ft&&x.ft[0]!=null)R[x.id]=x}else if(x.k==='p'){if(x.e&&!P[x.id])P[x.id]=x.e}else if(x.k==='h')H.push(x);
    else if(x.k==='s'&&x.st==='2H'&&x.m>=70&&x.m<=73&&x.pr!=null&&!first[x.id])first[x.id]=x}}
  const OU={},LT={},HL={},add=(T,k,o)=>{const g=T[k]||(T[k]={k,n:0,hit:0,pb:0,act:0});g.n++;for(const q in o)g[q]+=o[q]};
  const dirOf=e=>{const o=ouParse(e&&e.ou);return o?(o.dir>0?'Over':'Under'):null};
  for(const id in P){const o=ouParse(P[id].ou),r=R[id];if(!o||!r)continue;const tot=r.ft[0]+r.ft[1];add(OU,'live '+(o.dir>0?'Over ':'Under ')+o.line,{hit:(o.dir>0?tot>o.line:tot<o.line)?1:0});
    const s=first[id];if(s&&Math.abs(s.g[0]-s.g[1])<=1){add(LT,dirOf(P[id]),{pb:s.pr,act:(r.ft[0]+r.ft[1])>(s.g[0]+s.g[1])?1:0})}}
  const seen=new Set();for(const h of H){if(seen.has(h.id))continue;seen.add(h.id);const o=ouParse(h.e&&h.e.ou);if(!o||!h.ft||h.ft[0]==null)continue;const tot=h.ft[0]+h.ft[1];add(OU,'ιστορικό '+(o.dir>0?'Over ':'Under ')+o.line,{hit:(o.dir>0?tot>o.line:tot<o.line)?1:0});
    const at70=h.g.filter(g=>g[0]<=70),gh=at70.filter(g=>g[2]==='h').length,ga=at70.length-gh;if(Math.abs(gh-ga)<=1)add(HL,o.dir>0?'Over':'Under',{act:h.g.some(g=>g[0]>70)?1:0})}
  const fin=T=>Object.values(T).map(g=>({k:g.k,n:g.n,hit:g.n?+(g.hit/g.n).toFixed(3):null,pb:g.n&&g.pb?+(g.pb/g.n).toFixed(3):null,act:g.n?+(g.act/g.n).toFixed(3):null})).sort((a,b)=>b.n-a.n);
  return{t:Date.now(),ou:fin(OU),late:fin(LT),hlate:fin(HL),nLive:Object.keys(P).length,nHist:seen.size}}
// 😈 Record-only tests (user, 2026-12-10), from the live archive, €1 per match, first moment that qualifies:
// ⏰ «Χαμένα λεπτά» Over goals+0.5 at 80'-88' (blind and with value ≥5%); 🕵️ model ≥ market + 8 pts at 65'-80'. Also with Sporttip-like odds −7%.
// 📈 CLV baseline: every recorded moment (not only bets), same 5' time-decay correction as clvOf → shows the method's own drift; net CLV = bets − baseline.
// 2H 65'-80' Over goals+0.5 (zones 1/4) and 1H 17'-30' Over 1st half (zone 2); also by model value bucket (does model value predict the market's move?).
function clvBase(){const RD=path.join(DATA,'rec');if(!fs.existsSync(RD))return null;const by={};
  for(const f of fs.readdirSync(RD)){if(f.startsWith('results-'))continue;for(const l of fs.readFileSync(path.join(RD,f),'utf8').split('\n')){if(!l)continue;let x;try{x=JSON.parse(l)}catch(_){continue}
    if(x.k==='s'&&(x.st==='2H'||x.st==='1H'))(by[x.id]=by[x.id]||[]).push(x)}}
  const pick=(L,line)=>{let o=null;for(const [hc,q] of L||[])if(Math.abs(hc-line)<0.01&&q>1.01)o=Math.max(o||0,q);return o};
  const A={h2:[],h1:[],v:[[],[],[],[]]};
  for(const id in by){const L=by[id].sort((a,b)=>a.t-b.t);
    for(let i=0;i<L.length;i++){const r=L[i],h1=r.st==='1H';if(h1?!(r.m>=17&&r.m<=30&&r.g[0]+r.g[1]===0):!(r.m>=65&&r.m<=80))continue;
      const line=r.g[0]+r.g[1]+0.5,o=pick(h1?r.o1:r.ov,line),p=h1?r.p1:r.pr;if(!o||o<1.4||o>4||!p)continue;
      let b=null;for(let j=i+1;j<L.length;j++){const d=L[j].m-r.m;if(d>6||L[j].st!==r.st)break;if(d>=4&&L[j].g[0]===r.g[0]&&L[j].g[1]===r.g[1]){b=L[j];break}}if(!b)continue;
      const o2=pick(h1?b.o1:b.ov,line),p2=h1?b.p1:b.pr;if(!o2||!p2)continue;const c=(o/o2)/(p2/p)-1;if(Math.abs(c)>0.5)continue;
      (h1?A.h1:A.h2).push({id,c});if(!h1){const e=p*o-1;A.v[e<0?0:e<0.05?1:e<0.15?2:3].push({id,c})}}}
  // standard error clustered by match (moments of one match are not independent)
  const st=L=>{const n=L.length;if(!n)return{n:0};const mu=L.reduce((a,z)=>a+z.c,0)/n,M={};for(const z of L)(M[z.id]=M[z.id]||[]).push(z.c-mu);const k=Object.keys(M).length;
    const v=Object.values(M).reduce((a,q)=>a+Math.pow(q.reduce((x,y)=>x+y,0),2),0)/(n*n);return{n,m:k,mean:+mu.toFixed(4),se:+Math.sqrt(v*k/Math.max(1,k-1)).toFixed(4)}};
  return{t:Date.now(),h2:st(A.h2),h1:st(A.h1),v:A.v.map(st)}}
function devilStats(){const RD=path.join(DATA,'rec');if(!fs.existsSync(RD))return null;const R={},rows=[];
  for(const f of fs.readdirSync(RD)){for(const l of fs.readFileSync(path.join(RD,f),'utf8').split('\n')){if(!l)continue;let x;try{x=JSON.parse(l)}catch(_){continue}
    if(x.k==='r'||f.startsWith('results-')){if(['FT','AET','PEN'].includes(x.st)&&x.ft&&x.ft[0]!=null)R[x.id]=x}else if(x.k==='s'&&x.st==='2H'&&x.m>=65&&x.m<=88&&x.ov&&x.pr!=null)rows.push(x)}}
  rows.sort((a,b)=>a.t-b.t);const S={z80:{},z80v:{},mk8:{},all:{}};
  for(const x of rows){const res=R[x.id];if(!res)continue;const g=x.g[0]+x.g[1];let odd=null;for(const [hc,o] of x.ov)if(Math.abs(hc-(g+0.5))<0.01&&o>1.01)odd=Math.max(odd||0,o);
    if(!odd||odd<1.4||odd>4)continue;const y=(res.ft[0]+res.ft[1])>g?1:0,mk=1/(odd*1.05),it={m:x.m,odd,y,pr:x.pr,mk,t:x.t};
    if(x.m>=80&&!S.z80[x.id])S.z80[x.id]=it;if(x.m>=80&&x.pr*odd-1>=0.05&&!S.z80v[x.id])S.z80v[x.id]=it;
    if(x.m<=80&&x.pr-mk>=0.08&&!S.mk8[x.id])S.mk8[x.id]=it;if(x.m<=80&&!S.all[x.id])S.all[x.id]=it}
  const sum=o=>{const L=Object.values(o),n=L.length;if(!n)return{n:0};const pl=k=>L.reduce((a,z)=>a+(z.y?z.odd*k-1:-1),0);
    return{n,hit:+(L.reduce((a,z)=>a+z.y,0)/n).toFixed(3),odd:+(L.reduce((a,z)=>a+z.odd,0)/n).toFixed(2),mk:+(L.reduce((a,z)=>a+z.mk,0)/n).toFixed(3),pr:+(L.reduce((a,z)=>a+z.pr,0)/n).toFixed(3),roi:+(pl(1)/n*100).toFixed(1),roiSpt:+(L.reduce((a,z)=>a+(z.y?z.odd*0.93-1:-1),0)/n*100).toFixed(1)}};
  return{t:Date.now(),from:rows.length?rows[0].t:null,z80:sum(S.z80),z80v:sum(S.z80v),mk8:sum(S.mk8),all65_80:sum(S.all)}}
function entryStats(){const RD=path.join(DATA,'rec');if(!fs.existsSync(RD))return null;const R={},rows=[];
  for(const f of fs.readdirSync(RD)){const L=fs.readFileSync(path.join(RD,f),'utf8').split('\n');for(const l of L){if(!l)continue;let x;try{x=JSON.parse(l)}catch(_){continue}
    if(x.k==='r'){if(['FT','AET','PEN'].includes(x.st)&&x.ft&&x.ft[0]!=null)R[x.id]=x}else if(x.k==='s'&&x.st==='2H'&&x.m>=60&&x.m<=80&&x.ov)rows.push(x)}}
  const BK=[[60,64],[65,67],[68,70],[71,73],[74,76],[77,80]],seen=new Set(),G=BK.map(([a,b])=>({k:a+"'-"+b+"'",n:0,odd:0,hit:0,pl:0,vn:0,vpl:0}));const byM={},ms=new Set();
  for(const x of rows){const res=R[x.id];if(!res)continue;const g=x.g[0]+x.g[1];let odd=null;for(const [hc,o] of x.ov)if(Math.abs(hc-(g+0.5))<0.01&&o>1.01)odd=Math.max(odd||0,o);if(!odd)continue;
    const y=(res.ft[0]+res.ft[1])>g?1:0;(byM[x.id]=byM[x.id]||[]).push({m:x.m,g,odd,pr:x.pr,y});const bi=BK.findIndex(([a,b])=>x.m>=a&&x.m<=b);if(bi<0)continue;const key=x.id+':'+bi;if(seen.has(key))continue;seen.add(key);ms.add(x.id);
    const q=G[bi];q.n++;q.odd+=odd;q.hit+=y;q.pl+=y?odd-1:-1;if(x.pr!=null&&x.pr*odd-1>=0.05){q.vn++;q.vpl+=y?odd-1:-1}}
  let wn=0,up=0,dp=0;for(const id in byM){const L=byM[id].sort((a,b)=>a.m-b.m);for(const a of L){const b=L.find(z=>z.m>=a.m+5&&z.m<=a.m+7&&z.g===a.g);if(!b||!a.pr||!b.pr)continue;wn++;up+=b.odd/a.odd-1;dp+=1-b.pr/a.pr}}
  return{t:Date.now(),nMatches:ms.size,rows:G.map(q=>({k:q.k,n:q.n,odd:q.n?+(q.odd/q.n).toFixed(2):null,hit:q.n?+(q.hit/q.n).toFixed(3):null,roi:q.n?+(q.pl/q.n*100).toFixed(1):null,vn:q.vn,vroi:q.vn?+(q.vpl/q.vn*100).toFixed(1):null})),wait:wn?{n:wn,up:+(up/wn).toFixed(3),down:+(dp/wn).toFixed(3)}:null}}
const B=r.bets,done=B.filter(b=>b.res),w=B.filter(b=>b.res==='W').length,l=B.filter(b=>b.res==='L').length;
fs.writeFileSync(path.join(DATA,'bets.json'),JSON.stringify({updated:Date.now(),start:meta.start,end:meta.start+DAYS*864e5,open,startBank:r.bk.start,cap:r.bk.cap,maxDay:r.bk.maxDay,stopDay:r.bk.stopDay,bank:+r.bank.toFixed(2),
  staked:+done.reduce((a,b)=>a+b.stake,0).toFixed(2),wins:w,losses:l,pending:B.length-done.length,bets:B.map(b=>({t:b.t,h:b.h,a:b.a,lg:b.lg,line:b.line,odd:b.odd,stake:b.stake,p:+(+b.p).toFixed(3),edge:+(+b.edge).toFixed(3),min:b.min,sc:b.sc,ri:b.ri==null?null:+(+b.ri).toFixed(3),sg:b.sg??null,ai:b.ai??null,c5:b.c5??null,cp:b.cp??null,res:b.res||null})),strats,an,report,
  z2:{start:meta.start2,end:end2,open:open2,bank:+z.bank.toFixed(2),wins:z.bets.filter(b=>b.res==='W').length,losses:z.bets.filter(b=>b.res==='L').length,pending:z.bets.filter(b=>!b.res).length,staked:+z.bets.filter(b=>b.res==='W'||b.res==='L').reduce((a,b)=>a+b.stake,0).toFixed(2),
    bets:z.bets.map(b=>({t:b.t,h:b.h,a:b.a,lg:b.lg,line:b.line,odd:b.odd,stake:b.stake,p:+(+b.p).toFixed(3),edge:+(+b.edge).toFixed(3),min:b.min,sc:b.sc,dog:b.dog||null,ai:b.ai??null,c5:b.c5??null,cp:b.cp??null,res:b.res||null,fs:b.fs||null})),x15:(z.b19||[]).map(b=>({t:b.t,fid:b.fid,h:b.h,a:b.a,lg:b.lg,line:b.line,odd:b.odd,stake:b.stake,min:b.min,sc:b.sc,gi:b.gi,lam:b.lam,res:b.res||null,fs:b.fs||null})),strats:strats2,an:an2,report:report2},
  z3:{start:meta.start3,end:end3,open:open3,bank:+z3.bank.toFixed(2),wins:z3.bets.filter(b=>b.res==='W').length,losses:z3.bets.filter(b=>b.res==='L').length,pending:z3.bets.filter(b=>!b.res).length,staked:+z3.bets.filter(b=>b.res==='W'||b.res==='L').reduce((a,b)=>a+b.stake,0).toFixed(2),
    bets:z3.bets.map(b=>({t:b.t,h:b.h,a:b.a,lg:b.lg,k:b.k,pick:b.pick,odd:b.odd,stake:b.stake,p:+(+b.p).toFixed(3),ptot:b.ptot==null?null:+(+b.ptot).toFixed(3),edge:+(+b.edge).toFixed(3),fb:b.fb==null?null:+(+b.fb).toFixed(3),fgl:b.fgl??null,min:b.min,half:b.half,res:b.res||null,fs:b.fs||null})),strats:strats3,an:an3,report:report3},
  ...Object.fromEntries([['z4',z4,strats4,an4],['z5',z5,strats5,an5],['z14',z14,strats14,an14],['z15',z15,strats15,an15],['z16',z16,strats16,an16],['z17',z17,strats17,an17],['z18',z18,strats18,an18]].map(([k,Z,S2,A])=>[k,{start:k==='z18'?meta.start18:k==='z17'?meta.start17:k==='z16'?meta.start16:k==='z15'?meta.start15:k==='z14'?meta.start14:meta.start45,end:k==='z18'?meta.start18+14*864e5:k==='z17'?meta.start17+14*864e5:k==='z16'?meta.start16+14*864e5:k==='z15'?meta.start15+14*864e5:k==='z14'?meta.start14+14*864e5:end45,open:k==='z14'||k==='z15'||k==='z16'||k==='z17'||k==='z18'?true:open45,bank:+Z.bank.toFixed(2),wins:Z.bets.filter(b=>b.res==='W').length,losses:Z.bets.filter(b=>b.res==='L').length,pending:Z.bets.filter(b=>!b.res).length,staked:+Z.bets.filter(b=>b.res==='W'||b.res==='L').reduce((a,b)=>a+b.stake,0).toFixed(2),
    bets:Z.bets.map(b=>({t:b.t,h:b.h,a:b.a,lg:b.lg,line:b.line,odd:b.odd,api:b.api,stake:b.stake,p:+(+b.p).toFixed(3),pm:b.pm==null?null:+(+b.pm).toFixed(3),edge:+(+b.edge).toFixed(3),min:b.min,sc:b.sc,c5:b.c5??null,cp:b.cp??null,res:b.res||null,fs:b.fs||null,ag:b.ag??undefined,pu:b.pu??undefined,lam:b.lam??undefined,n3:b.n3??undefined,n5:b.n5??undefined,vt:b.vt??undefined,ri:b.ri??undefined,g2:b.g2??undefined,est:b.est??undefined})),strats:S2,an:A}])),
  z6:z6?sum6(z6,meta):null,z9:z6&&z6.z9?summary9(z6.z9,meta):null,z13:z6&&z6.z13?summary13(z6.z13,meta):null,z10:z6&&z6.z10?summary10(z6.z10,meta):null,z11:z6&&z6.z11?summary11(z6.z11,meta):null,z12:z6&&z6.z12?summary12(z6.z12,meta):null,z7:z7?summary7(z7,meta):null,z8:z8?summary8(z8,meta):null,adT:(r.rec&&r.rec.adT)||null,stp:(r.rec&&r.rec.stp)||null,entry:meta.entry||null,devil:meta.devil||null,clvB:meta.clvB||null,pred:meta.pred||null,fgx:meta.fgx||null,pchk:(r.rec&&r.rec.pchk)||null,
  markets:Object.keys(JSON.parse(store.mkAll||'{}')).slice(0,150)},null,1));
console.log(`z4 placed=${z4.placed.length} bank=${z4.bank.toFixed(2)} · z5 placed=${z5.placed.length} bank=${z5.bank.toFixed(2)}`);console.log(`z3 placed=${z3.placed.length} z3bank=${z3.bank.toFixed(2)} z3bets=${z3.bets.length}`);console.log(`z2 placed=${z.placed.length} z2bank=${z.bank.toFixed(2)} z2bets=${z.bets.length}`);console.log(`live=${r.live} placed=${r.placed.length} bank=${r.bank.toFixed(2)} bets=${B.length} apiLeft=${r.used??'?'}`);try{fs.writeFileSync('/tmp/lg-fast',r.fast?'1':'0')}catch(_){}console.log('fast='+(r.fast?1:0));
