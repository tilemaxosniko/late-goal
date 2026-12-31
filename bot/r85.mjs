// The only robot since 2026-12-28 (v573): one more goal from 80' to the end, added time included (v575; from 80' since v587, before it was 85'. The file names keep the 85).
// The rule itself is g85S() in index.html, so the robot and the sign on the phone can never differ. Virtual bets of 1 unit, one per match, no notifications.
// v579: it also notes, once for every match that reaches 80', what the brain (brain85 in index.html) says and what happened, so that the brain can be judged and fitted again: totals in r85.json (brS), every match in r85-brain.jsonl.
// v581 (user, 2026-12-28): after the bets, collect() notes every minute the statistics, prices, cards and substitutions of every live match, from the first minute to the end. It places no bets and changes none.
//   bot-data/live.json: the matches being played now, read by the app for its indices, momentum and graph. bot-data/rec/<Zurich date>.jsonl and rec/results-YYYY-MM.jsonl: the archive for fitting the brain, in the format of the old recorder.
// v582: bot-data/exp.json is the memory of the brain (see EXP in index.html). It starts from bot/exp-seed.json; collect() writes every match that reached 80' with what the brain said, all its signals and what happened.
// v583: bot-data/done.json keeps for 48 hours the rows of the quarters of every finished match, so that the notebook of the match (tkNotes in index.html) stays complete.
// v600 (user, 2026-12-29): a light round (LIGHT=1) half a minute after each full one: bets, scores and prices, no statistics. Its archive rows are k 'p' = the price of one more goal.
// API use: the live scores and the live odds twice a minute; while matches are live also their statistics once a minute (one call for 20 matches); the pre-match odds once per match.
// Results: bot-data/r85.json (read by the app), own state: bot-data/r85-state.json. The files of the old robots (state.json, bets.json, hist/) are only kept, never written.
// The API key comes only from the API_FOOTBALL_KEY secret and is never written to disk.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

// Runs inside the app's own script (added in place of its start line), so it sees the app's functions and state.
async function step85(R,LV){
  R.br=R.br||[];R.done=[];/* br: matches the brain has judged and are still being played or were just settled */
  const now=Date.now(),PLAY=['1H','HT','2H','ET','BT','P','INT','SUSP'],goals=f=>(f.goals.home||0)+(f.goals.away||0),score=f=>(f.goals.home||0)+'-'+(f.goals.away||0);
  await loadLeagues(false);
  const A=active(),all=await api('/fixtures?live=all'),live=all.filter(f=>A.has(f.league.id));
  S.live=live;sctUpd(live);
  const near=live.filter(f=>f.fixture.status.short==='2H'&&(f.fixture.status.elapsed||0)>=G8.a&&(f.fixture.status.elapsed||0)<=G8.b&&(!R.bets.some(b=>b.id===f.fixture.id)||!R.br.some(b=>b.id===f.fixture.id)));
  // v596: 0-0 from 30' on, one goal before half-time (g30S in index.html), bets in R.b30; v599: also with one goal in the score (G4), line 1.5; v607: at 0-0 only to 34' (G3.b)
  const B3=R.b30=R.b30||[],n30=live.filter(f=>is30(f)&&(f.fixture.status.elapsed||0)>=G3.a&&(f.fixture.status.elapsed||0)<=(z3(f).b||99)&&!B3.some(b=>b.id===f.fixture.id));
  if(near.length||n30.length){S.lodds={};S.lsc={};for(const x of await api('/odds/live')||[])loddsPut(x);S.lot=Date.now()}
  {const c=n30.filter(f=>{const o=pr30(f);return o&&o<=G3.hi+.004});
    for(let i=0;i<c.length;i+=20)try{for(const d of await api('/fixtures?ids='+c.slice(i,i+20).map(f=>f.fixture.id).join('-'))||[]){const f=c.find(q=>q.fixture.id===d.fixture.id),s=statsOf(d);if(!f||!s||!is30(d)||gl30(d)!==gl30(f))continue;
      S.snap[d.fixture.id]=[{m:minOf(d.fixture.status),hf:1,t:now,h:s.h,a:s.a}];if(gl30(f)&&sot30(f)>=G4.sot)try{await oddsFor(f);if(!(S.odds[f.fixture.id]||{}).tot)for(const t of [f.teams.home.id,f.teams.away.id])await teamStats(t,f.league.id,f.league.season)}catch(e){console.log('pre-match data failed',f.fixture.id,e.message)}
      const x=g30S(f);delete S.snap[d.fixture.id];if(!x||x.z!=='go')continue;const e=lamOf(f);
      B3.push({id:f.fixture.id,t:Date.now(),h:f.teams.home.name,a:f.teams.away.name,lg:f.league.country+' · '+f.league.name,min:x.m,sc:score(f),line:x.ln,odd:x.o,n:x.n,e:e?+(+e).toFixed(2):null,res:null})}}catch(e){console.log("30' round failed",e.message)}}
  if(near.length){
    for(const f of near){
      const id=f.fixture.id,x=R.bets.some(b=>b.id===id)?null:g85S(f,f.fixture.status.elapsed||0,goals(f)),go=x&&x.z==='go',fresh=!R.br.some(b=>b.id===id);
      if(!go&&!fresh)continue;
      // the expectation and the brain are only noted next to the bet, they do not decide
      try{await oddsFor(f);if(!(S.odds[f.fixture.id]||{}).tot)for(const t of [f.teams.home.id,f.teams.away.id])await teamStats(t,f.league.id,f.league.season)}catch(e){console.log('pre-match data failed',f.fixture.id,e.message)}
      const e=lamOf(f),y=brain85(f),r3=v=>v==null?null:+(+v).toFixed(3);
      if(fresh&&y)R.br.push({id,t:now,lg:f.league.id,m:y.m,ex:y.ex,g:goals(f),d:y.d,p:r3(y.p),u:r3(y.u),k:r3(y.mk),o:y.o,e:r3(y.lam),f:r3(y.ph),r:y.rd,y:null});
      // v634 (user, 2026-12-30): the Real Index as it was until 24/12, noted next to the bet; 53% and more is a strong sign (ST8 in index.html). It decides nothing: without it the bet stays the same
      let ri=null;if(go)try{const d=(await api('/fixtures?ids='+id)||[])[0],s=d&&statsOf(d);
        for(const t of [f.teams.home.id,f.teams.away.id])await teamStats(t,f.league.id,f.league.season);
        S.xg[id]={events:d&&d.events||f.events,lineups:d&&d.lineups,x:s?{[f.teams.home.id]:s.h.xg,[f.teams.away.id]:s.a.xg}:null};
        delete S.snap[id];const c=LV&&LV.M&&LV.M[id];if(c)recMerge({M:{[id]:{R:c.R}}});
        if(s){const m=minOf(d.fixture.status);S.snap[id]=(S.snap[id]||[]).filter(v=>v.hf!==2||v.m<m).concat({m,hf:2,t:Date.now(),h:s.h,a:s.a})}
        const q=realIdx(f,1);ri=q&&r3(q.P);console.log('80+ sign',id,'index',ri,q&&q.F.map(v=>v[0]+' '+r3(v[1])).join(', '))}catch(e){console.log('index of the sign failed',id,e.message)}finally{delete S.snap[id];delete S.xg[id]}
      if(go)R.bets.push({ri,p:y?r3(y.p):null,id:f.fixture.id,t:Date.now(),h:f.teams.home.name,a:f.teams.away.name,lg:f.league.country+' · '+f.league.name,min:x.m,ex:f.fixture.status.extra||0,sc:score(f),line:x.ln,odd:x.o,e:e?+(+e).toFixed(2):null,res:null});
    }
  }
  // a win counts two minutes after the goal, because a goal can still be cancelled; at the final whistle the final score decides
  const open=R.bets.filter(b=>!b.res),wait=R.br.filter(b=>b.y==null),seen=new Map(all.map(f=>[f.fixture.id,f])),op3=B3.filter(b=>!b.res),miss=[...new Set([...open,...wait,...op3].map(b=>b.id))].filter(id=>!seen.has(id));
  for(let i=0;i<miss.length;i+=20)for(const f of await api('/fixtures?ids='+miss.slice(i,i+20).join('-'))||[])seen.set(f.fixture.id,f);
  for(const b of open){const f=seen.get(b.id);if(!f)continue;const s=f.fixture.status.short,ft=f.score&&f.score.fulltime;
    const end=r=>{b.res=r;b.rt=now;b.fs=ft&&ft.home!=null?ft.home+'-'+ft.away:score(f);delete b.gt};
    if(['FT','AET','PEN'].includes(s)){end((ft&&ft.home!=null?ft.home+ft.away:goals(f))>b.line?'W':'L');continue}
    if(['CANC','ABD','AWD','WO','PST'].includes(s)){end('V');continue}
    if(!PLAY.includes(s))continue;
    if(goals(f)>b.line&&['2H','INT','SUSP'].includes(s)){if(!b.gt)b.gt=now;else if(now-b.gt>=120000)end('W')}else delete b.gt}
  // 30': two minutes after the goal, or the score of half-time
  for(const b of op3){const f=seen.get(b.id);if(!f)continue;const s=f.fixture.status.short,ht=f.score&&f.score.halftime,has=ht&&ht.home!=null,end=(r,x)=>{b.res=r;b.rt=now;b.fs=x;delete b.gt};
    if(['CANC','ABD','AWD','WO','PST'].includes(s)&&!has){end('V',score(f));continue}
    if(s==='1H'){if(goals(f)>b.line){if(!b.gt)b.gt=now;else if(now-b.gt>=120000)end('W',score(f))}else delete b.gt;continue}
    if(s==='HT'||has){const n=has?ht.home+ht.away:goals(f);end(n>b.line?'W':'L',has?ht.home+'-'+ht.away:score(f))}}
  // the brain is judged on the score of the 90 minutes
  for(const b of wait){const f=seen.get(b.id);if(!f)continue;const s=f.fixture.status.short,ft=f.score&&f.score.fulltime;
    if(['CANC','ABD','AWD','WO','PST'].includes(s)){b.y=-1;b.rt=now;continue}
    if(!['FT','AET','PEN'].includes(s))continue;
    b.y=(ft&&ft.home!=null?ft.home+ft.away:goals(f))>b.g?1:0;b.rt=now;const c=R.brS=R.brS||{n:0,w:0,p:0,u:0,b:[[0,0,0],[0,0,0],[0,0,0]]},q=c.b[b.p<.35?0:b.p<.45?1:2];
    c.n++;c.w+=b.y;c.p=+(c.p+b.p).toFixed(3);c.u=+(c.u+b.u).toFixed(3);q[0]++;q[1]+=b.y;q[2]=+(q[2]+b.p).toFixed(3);R.done.push(b)}
  // a settled match stays for a while, so that a late «2H» answer of the API cannot count it twice
  R.br=R.br.filter(b=>now-(b.rt||b.t)<(b.rt?36e5:864e5));
  return{live:live.length,near:near.length,n30:n30.length};
}

// Also runs inside the app's script, after step85 in the same minute (S.live is fresh). L = the content of live.json: {v,t,M:{fixture id:{t0 first seen,o 1 when the match row is written,R rows}}}
async function collect(L,light,F){
  const X=EXP,now=Date.now(),rows=[],results=[],ends={},M=L.M=L.M||{},r3=v=>v==null||!isFinite(v)?null:+(+v).toFixed(3),FIN=['FT','AET','PEN','CANC','ABD','AWD','WO','PST'];
  const has=x=>x&&(x.sh!=null||x.sot!=null||x.cor!=null),ids=S.live.map(f=>f.fixture.id),gone=Object.keys(M).map(Number).filter(id=>!ids.includes(id)),ask=light?[]:ids.concat(gone),D=new Map(light?S.live.map(f=>[f.fixture.id,f]):[]);
  // v600: at most two prices a minute, the second one as m+.5. A locked market never replaces a price of the same score
  const put=(P,w,m,n,o)=>{if(!w||Math.floor(w[0])!==m)P.push([m,n,o]);else if(o||w[1]!==n){if(w[0]!==m)P[P.length-1]=[w[0],n,o];else if(!w[2]&&w[1]===n)P[P.length-1]=[m,n,o];else P.push([m+.5,n,o])}};
  for(let i=0;i<ask.length;i+=20)try{for(const d of await api('/fixtures?ids='+ask.slice(i,i+20).join('-'))||[])D.set(d.fixture.id,d)}catch(e){console.log('statistics failed',e.message)}
  if(ids.length&&!(S.lot&&now-S.lot<6e4))try{const lo=await api('/odds/live');S.lodds={};S.lsc={};for(const x of lo||[])loddsPut(x);S.lot=now}catch(e){console.log('live odds failed',e.message)}
  const red=(ev,t)=>ev.filter(e=>e.type==='Card'&&/red|second/i.test(e.detail||'')&&e.team&&e.team.id===t).length,sub=(ev,t)=>ev.filter(e=>/^subst/i.test(e.type||'')&&e.team&&e.team.id===t).length;
  const over=(od,h1)=>{const out=[];for(const bt of od||[]){const n=bt.name||'';if(h1!==/(1st|first) *half/i.test(n)||!/over.?under/i.test(n)||/team|home|away|corner|card|asian|handicap|2nd|second/i.test(n))continue;
    for(const v of bt.values||[]){if(!/^over/i.test(String(v.value))||v.suspended)continue;const hc=parseFloat(v.handicap!=null&&v.handicap!==''?v.handicap:String(v.value).replace(/[^0-9.]/g,'')),o=parseFloat(v.odd);if(hc>=0&&o>1)out.push([hc,o])}}return out.sort((a,b)=>a[0]-b[0]).slice(0,6)};
  const cs=x=>({sh:x.sh,sot:x.sot,cor:x.cor,box:x.box,xg:x.xg,pos:x.all['Ball Possession']??null,pas:x.all['Total passes']??null,fou:x.all.Fouls??null});
  let q=0;
  for(const f of S.live){
    const id=f.fixture.id,c=M[id]=M[id]||{t0:now,R:[]};
    // the pre-match odds of a match are read once; at most 15 matches a minute, so that a busy start does not delay the round
    if(!light&&!c.o&&q<15){q++;try{const od=await oddsFor(f);if(F&&od&&od.fta)F.M[id]=[od.fta.h,od.fta.a];if(F&&od&&od.h2){F.H=F.H||{};F.H[id]=[od.h2]}let o=null;try{o=predict(f,false).o}catch(e){}
      rows.push({k:'m',id,t:now,lg:f.league.id,lgn:f.league.country+' · '+f.league.name,se:f.league.season,ko:f.fixture.date,h:[f.teams.home.id,f.teams.home.name],a:[f.teams.away.id,f.teams.away.name],lH:o?r3(o.lH):null,lA:o?r3(o.lA):null,pO:od?r3(od.pO):null,tot:od?od.tot:null,mw:od&&od.mw?[od.mw.h,od.mw.a]:null});c.o=1}catch(e){console.log('match row failed',id,e.message)}}
    // v586: the expectation from the first live price, for a match without a price before kick-off
    try{lamOf(f);const e=S.le[id];if(e)c.e=[e.e,e.m]}catch(e){}
    const d=D.get(id);if(!d||FIN.includes(d.fixture.status.short))continue;
    const st=d.fixture.status,ev=d.events||[],h=d.teams.home.id,a=d.teams.away.id,s=light?null:statsOf(d);
    if(s){const x={m:minOf(st),hf:st.short==='1H'?1:2,t:now,h:s.h,a:s.a},p=c.R[c.R.length-1];if(p&&p[0]===x.m&&p[1]===x.hf)c.R.pop();
      // a match without statistics keeps one row, so that the app can say so. Older than 25 minutes: every second minute is enough for the graph
      if(!has(s.h)&&!has(s.a))c.R=[];c.R.push(recPack(x));let k=null;c.R=c.R.filter(z=>{if(k&&k[1]===z[1]&&now/1000-z[2]>1500&&z[0]-k[0]<2)return false;k=z;return true})}
    // what the brain sees the first time the match is at 80'-82'
    if(!light&&X&&!c.x&&st.short==='2H'&&(st.elapsed||0)>=80&&(st.elapsed||0)<=82&&f.fixture.status.short==='2H')try{delete S.snap[id];recMerge({M:{[id]:c}});const y=brain85(f);if(y){
      const sn=S.snap[id]||[],z=sn[sn.length-1],b=z&&sn.filter(v=>v.hf===2&&v.m<=z.m-15).pop(),sum=(v,k)=>v&&v.h[k]!=null&&v.a[k]!=null?v.h[k]+v.a[k]:null,df=k=>sum(z,k)!=null&&sum(b,k)!=null?Math.max(0,sum(z,k)-sum(b,k)):null;let ix=null,ri=null;
      try{const q=pulse15(f);if(q&&q.idx!=null)ix=q.idx}catch(e){}try{const q=realIdx(f);if(q&&q.P!=null)ri=r3(q.P)}catch(e){}
      // v584: the momentum of the last 15 minutes against the normal one, so that the notebook can judge it too
      let mo=null;try{const q=tkMo(f);if(q)mo=+q.r.toFixed(2)}catch(e){}
      c.x=[y.m,y.ex,f.goals.home||0,f.goals.away||0,r3(y.p),y.o,y.lam==null?null:+y.lam.toFixed(2),+y.ph.toFixed(2),y.rd,ix,df('sot'),df('cor'),sum(z,'xg')==null?null:+sum(z,'xg').toFixed(1),ri,mo]}}catch(e){console.log('experience note failed',id,e.message)}
    // v596: what the brain gives the first time a match with 0-0 or one goal is at 30'-32', for the notebook of the match page; kept 48 hours
    if(st.short==='1H'&&(st.elapsed||0)>=30&&(st.elapsed||0)<=32&&is30(f)&&is30(d)&&gl30(f)===gl30(d)&&!light&&!c.y)try{delete S.snap[id];recMerge({M:{[id]:c}});const y=brain30(f);if(y&&y.now)c.y=[y.m,r3(y.p),r3(y.u),y.o,sot30(f),y.g]}catch(e){console.log("30' note failed",id,e.message)}
    // v591: the price of one more goal, one entry a minute from 46' on, for the graph of the match page; 0 = no price, locked, or still at the old score
    if(st.short==='2H'){const g=d.goals.home??0,k=d.goals.away??0,z=(S.lsc||{})[id],o=z&&(z.blk||z.h!=null&&z.h!==g||z.a!=null&&z.a!==k)?0:mainOver(S.lodds[id],g+k+.5,false)||0,m=minOf(st),P=c.P=c.P||[],w=P[P.length-1];put(P,w,m,g+k,o);if(light)rows.push({k:'p',id,t:now,m:st.elapsed||0,ex:st.extra||null,g:[g,k],o})}
    // v596: the same in the first half, from the first minute and at every score (v597)
    if(st.short==='1H'){const g=d.goals.home??0,k=d.goals.away??0,z=(S.lsc||{})[id],o=z&&(z.blk||z.h!=null&&z.h!==g||z.a!=null&&z.a!==k)?0:mainOver(S.lodds[id],g+k+.5,true)||0,m=minOf(st),P=c.A=c.A||[],w=P[P.length-1];put(P,w,m,g+k,o);if(light)rows.push({k:'p',id,t:now,m:st.elapsed||0,ex:st.extra||null,g:[g,k],o})}
    if(light||st.short==='HT')continue;
    const row={k:'s',id,t:now,m:st.elapsed||0,ex:st.extra||null,st:st.short,g:[d.goals.home??0,d.goals.away??0],rc:[red(ev,h),red(ev,a)],sb:[sub(ev,h),sub(ev,a)],s:s&&(has(s.h)||has(s.a))?{h:cs(s.h),a:cs(s.a)}:null},od=S.lodds[id];
    if(od){row.ov=over(od,false);if(st.short==='1H')row.o1=over(od,true);const n=row.g[0]+row.g[1];
      for(const bt of od){const w=String(bt.name||'').toLowerCase();if(!w.includes('which team will score')||!w.includes('goal')||w.includes('corner')||w.split(' ').map(z=>parseInt(z)).find(z=>z>0)!==n+1)continue;row.ng=(bt.values||[]).map(v=>[String(v.value),parseFloat(v.odd),v.suspended?1:0]);break}
      const z=(S.lsc||{})[id];if(z)row.os=[z.h,z.a,z.blk?1:0]}
    rows.push(row);
  }
  if(!light)for(const id of gone){const d=D.get(id),sh=d&&d.fixture.status.short;
    if(!d||!FIN.includes(sh)){if(now-M[id].t0>5*36e5)delete M[id];continue}
    const ft=d.score&&d.score.fulltime||{},ht=d.score&&d.score.halftime||{},sd=e=>e.team&&e.team.id===d.teams.home.id?'h':'a',ev=d.events||[];
    results.push({k:'r',id,t:now,st:sh,ht:[ht.home??null,ht.away??null],ft:[ft.home??d.goals.home,ft.away??d.goals.away],g:ev.filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||'')).map(e=>[e.time.elapsed,e.time.extra||0,sd(e),/own/i.test(e.detail||'')?'og':/pen/i.test(e.detail||'')?'p':'']),rc:ev.filter(e=>e.type==='Card'&&/red|second/i.test(e.detail||'')).map(e=>[e.time.elapsed,e.time.extra||0,sd(e)]),x1:d.fixture.status.extra||null});
    const x=M[id].x;if(X&&x&&x[0]<=82&&['FT','AET','PEN'].includes(sh)&&ft.home!=null&&!X.M.some(m=>m[0]===id)){const g=x[2]+x[3],y=ft.home+ft.away>g?1:0,e=ev.filter(e=>e.type==='Goal'&&!/missed/i.test(e.detail||'')&&e.time.elapsed<=90).sort((a,b)=>a.time.elapsed-b.time.elapsed||(a.time.extra||0)-(b.time.extra||0))[g];
      X.M.push([id,Math.round(new Date(d.fixture.date).getTime()/1000),d.teams.home.name,d.teams.away.name,d.league.id,x[0],x[1],x[2],x[3],ft.home,ft.away,y,y&&e?e.time.elapsed+(e.time.extra?'+'+e.time.extra:''):null,x[4],x[5],x[6],x[7],x[8],x[9],x[10],x[11],x[12],x[13],1,x[14]??null]);if(X.M.length>3000)X.M.splice(0,X.M.length-3000);
      const l=X.L[d.league.id]=X.L[d.league.id]||[0,0];l[0]++;l[1]+=y;X.n0++;X.g0+=y;if(x[6]!=null){const k=expKey(x[2]-x[3],x[7],expBin(x[6])),q=X.G[k]=X.G[k]||[0,0];q[0]++;q[1]+=y;X.n1++}X.t=now}
    // the row nearest to each quarter and the last one of each half
    const Q=new Set();for(const[hf,ms]of[[1,[15,30,99]],[2,[46,60,65,75,80,99]]]){const A=(M[id].R||[]).filter(z=>z[1]===hf);for(const m of ms){let b=null;for(const z of A)if(!b||Math.abs(z[0]-m)<=Math.abs(b[0]-m))b=z;if(b)Q.add(b)}}
    if(Q.size||M[id].P||M[id].y)ends[id]={t:now,R:M[id].R.filter(z=>Q.has(z)),P:M[id].P,A:M[id].A,y:M[id].y};
    delete M[id]}
  // v636: F = bot-data/fgp.json, the price of each team to score first, for the season line of the match page: {M:{match id:[home,away]},d:[days done],q:[ids to read]}. The API keeps a price 7 days: what was missed in the last 6 days is read again, at most 6 matches a minute and only while the round is quick
  // v639: H = {match id:[price of over 1.5 in the second half]}; the first time the last 6 days are read again for it
  if(F&&!light)try{if(!F.h){F.h=1;F.H=F.H||{};F.d=[];F.q=[]}F.d=F.d||[];F.q=F.q||[];const quick=()=>Date.now()-now<12e3;
    if(!F.q.length&&quick()){let day=null;for(let k=new Date(now).getUTCHours()<6?2:1;k<=6&&!day;k++){const x=new Date(now-k*864e5).toISOString().slice(0,10);if(!F.d.includes(x))day=x}
      if(day){const a=active();for(const f of await api('/fixtures?date='+day)||[])if(a.has(f.league.id)&&['FT','AET','PEN'].includes(f.fixture.status.short)&&!(F.M[f.fixture.id]&&F.H[f.fixture.id]))F.q.push([f.fixture.id,f.fixture.date]);F.d.push(day);F.d=F.d.slice(-10)}}
    for(let i=0;i<6&&F.q.length&&quick();i++){const [id,date]=F.q.shift(),o=await oddsFor({fixture:{id,date}});if(o&&o.fta)F.M[id]=[o.fta.h,o.fta.a];if(o&&o.h2)F.H[id]=[o.h2]}}catch(e){console.log('first goal prices failed',e.message)}
  L.v=1;L.t=now;return{rows,results,ends,n:S.live.length,st:Object.values(M).filter(c=>c.R.length>1).length};
}

export function build85(html){
  const i=html.lastIndexOf('<script>\n{'),j=html.indexOf('</script>',i),tail='render();schedule();cycle(true);',src=html.slice(i+8,j);
  if(i<0||j<0||src.split(tail).length!==2)throw new Error('app trailer not found');
  return src.replace(tail,()=>'globalThis.__r85='+step85.toString()+';globalThis.__rec='+collect.toString()+';globalThis.__exp=x=>{EXP=x;expB()};');
}

async function main(){
  const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data'),KEY=process.env.API_FOOTBALL_KEY||'';
  if(!KEY){console.log('API_FOOTBALL_KEY secret not set: nothing to do');return}
  fs.mkdirSync(DATA,{recursive:true});
  const stF=path.join(DATA,'r85-state.json'),outF=path.join(DATA,'r85.json');
  // an unreadable results file stops the run: starting from an empty list would wipe the history
  const R=fs.existsSync(outF)?JSON.parse(fs.readFileSync(outF,'utf8')):{v:2,since:Date.now(),updated:0,bets:[]};
  // v587: the record starts again at 80'; what was played and judged at 85' stays in the file, apart
  if(R.v!==2){R.old85={bets:R.bets,br:R.br||[],brS:R.brS||null};R.bets=[];R.br=[];delete R.brS;R.v=2;R.since=Date.now();R.updated=0}
  let store={};try{if(fs.existsSync(stF))store=JSON.parse(fs.readFileSync(stF,'utf8'))}catch(e){console.log('state unreadable, starting clean:',e.message)}
  store.key=JSON.stringify(KEY);
  const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
  const el=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?(()=>''):k==='then'?undefined:el,set:()=>true,apply:()=>el,construct:()=>el});
  const document={getElementById:()=>el,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el,body:el,addEventListener(){},visibilityState:'hidden'};
  // the app also loads its team lists from GitHub when it starts: the robot does not need them
  const apiOnly=(u,o)=>String(u).startsWith('https://v3.football.api-sports.io/')?fetch(u,{...o,signal:AbortSignal.timeout(15000)}):Promise.reject(new Error('not used by the robot'));
  const ctx={console,fetch:apiOnly,Date,Math,JSON,URL,Promise,setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},localStorage,document,navigator:{},location:{hash:'',pathname:'/',search:''},history:{pushState(){},replaceState(){}},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),
    Notification:undefined,Intl,Number,String,Array,Object,Set,Map,RegExp,Error,parseFloat,parseInt,isNaN,isFinite,encodeURIComponent,structuredClone,__noBot:1};
  ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'model.js'),'utf8'),ctx);
  vm.runInContext(build85(fs.readFileSync(path.join(ROOT,'index.html'),'utf8')),ctx);
  // an unreadable memory stops only the memory: it is never started again over an existing file
  const exF=path.join(DATA,'exp.json');let X=null,xt=0;try{X=fs.existsSync(exF)?JSON.parse(fs.readFileSync(exF,'utf8')):null;xt=X?X.t:-1;
    // v587: v 2 counts the goals after 80'. The memory of 85' is kept once as exp-85.json and the new one starts from the seed
    if(X&&X.v!==2){fs.writeFileSync(path.join(DATA,'exp-85.json'),JSON.stringify(X));X=null;xt=-1}if(!X)X=JSON.parse(fs.readFileSync(path.join(ROOT,'bot','exp-seed.json'),'utf8'));ctx.__exp(X)}catch(e){X=null;console.log('memory unreadable:',e.message)}
  const saveState=()=>{const keep={};for(const k of ['leagues','odds','teams2','sct','le'])if(store[k]!=null)keep[k]=store[k];
    // the collector reads the odds of every match: only those of the last 12 hours are kept
    if(keep.odds)try{const o=JSON.parse(keep.odds);for(const k in o)if(Date.now()-o[k].t>432e5)delete o[k];keep.odds=JSON.stringify(o)}catch(e){}
    const txt=JSON.stringify(keep);if(!fs.existsSync(stF)||fs.readFileSync(stF,'utf8')!==txt)fs.writeFileSync(stF,txt)};
  const sig=()=>JSON.stringify([R.bets,R.br||[],R.brS||null,R.b30||[]]),before=sig();let info;
  // v595: Maritimo - Braga (28/12) was judged at half-time, when the API said 90+1 (see htFix in index.html). Its place takes, once, what the brain said at the real 80', kept in exp.json: 37%, no goal after it
  if(R.brS&&!R.fx1){const c=R.brS,b=c.b,r=v=>+v.toFixed(3);R.fx1=1;c.w--;c.p=r(c.p-.48+.369);c.u=r(c.u-.145+.414);b[2][0]--;b[2][1]--;b[2][2]=r(b[2][2]-.48);b[1][0]++;b[1][2]=r(b[1][2]+.369)}
  let LV=null;try{LV=JSON.parse(fs.readFileSync(path.join(DATA,'live.json'),'utf8'))}catch(e){}
  try{info=await ctx.__r85(R,LV)}finally{
    // bets that were already placed are saved even when a later call fails
    const done=R.done||[];delete R.done;if(done.length)fs.appendFileSync(path.join(DATA,'r85-brain.jsonl'),done.map(b=>JSON.stringify(b)).join('\n')+'\n');
    if(sig()!==before||(info&&Date.now()-R.updated>4*6e4)){if(info)R.updated=Date.now();fs.writeFileSync(outF,JSON.stringify(R))}
    saveState()}
  const D=R.bets.filter(b=>b.res==='W'||b.res==='L');
  console.log(`80+ robot: live ${info.live}, near 80' ${info.near}, bets ${R.bets.length}, open ${R.bets.filter(b=>!b.res).length}, won ${D.filter(b=>b.res==='W').length} of ${D.length}; 30': near ${info.n30}, bets ${(R.b30||[]).length}`);
  // the bets are already saved: a failure or a slow answer here can only lose one minute of the collection
  let slow;try{
    const lvF=path.join(DATA,'live.json'),RD=path.join(DATA,'rec');let L={v:1,t:0,M:{}};try{if(fs.existsSync(lvF))L=JSON.parse(fs.readFileSync(lvF,'utf8'))}catch(e){console.log('live.json unreadable, starting clean:',e.message)}
    if(X&&xt<0){fs.writeFileSync(exF,JSON.stringify(X));xt=X.t}
    if(!info.live&&!Object.keys(L.M||{}).length)return;
    // an unreadable price file is left alone
    const fgF=path.join(DATA,'fgp.json');let FG=null;try{FG=fs.existsSync(fgF)?JSON.parse(fs.readFileSync(fgF,'utf8')):{v:1,M:{}}}catch(e){console.log('fgp.json unreadable:',e.message)}const fg0=JSON.stringify(FG);
    const c=await Promise.race([ctx.__rec(L,process.env.LIGHT==='1',FG),new Promise(ok=>{slow=setTimeout(ok,4e4,null)})]);
    if(!c){console.log('collector: no answer in 40 seconds');process.exit(0)}
    const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'}),add=(f,a)=>{if(a.length)fs.appendFileSync(path.join(RD,f),a.map(x=>JSON.stringify(x)).join('\n')+'\n')};
    fs.mkdirSync(RD,{recursive:true});fs.writeFileSync(lvF,JSON.stringify(L));if(X&&X.t!==xt)fs.writeFileSync(exF,JSON.stringify(X));add(day+'.jsonl',c.rows);if(FG&&JSON.stringify(FG)!==fg0)fs.writeFileSync(fgF,JSON.stringify(FG));
    if(Object.keys(c.ends).length){const dnF=path.join(DATA,'done.json');let N={v:1,M:{}};try{if(fs.existsSync(dnF))N=JSON.parse(fs.readFileSync(dnF,'utf8'))}catch(e){console.log('done.json unreadable, starting clean:',e.message)}Object.assign(N.M,c.ends);for(const k in N.M)if(Date.now()-N.M[k].t>1728e5)delete N.M[k];fs.writeFileSync(dnF,JSON.stringify(N))}
    add('results-'+day.slice(0,7)+'.jsonl',c.results);saveState();
    console.log(`collector: ${c.n} live, ${c.st} with statistics, ${c.rows.length} rows, ${c.results.length} finished`);
  }catch(e){console.log('collector failed:',e.message)}finally{clearTimeout(slow)}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
