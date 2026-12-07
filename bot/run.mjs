// Virtual betting robot (GitHub Actions). Runs the app's own code (index.html + model.js) in a sandbox,
// with a separate virtual bankroll, "Έξυπνο ποντάρισμα" (¼ Kelly, cap 3%), and the app's rules (suggest()).
// State (bot's own "localStorage") lives in bot-data/state.json; public results in bot-data/bets.json.
// The API key comes ONLY from the API_FOOTBALL_KEY secret and is never written to disk.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const DATA=process.env.BOT_DATA||path.join(ROOT,'bot-data');
const KEY=process.env.API_FOOTBALL_KEY||'';const DAYS=+(process.env.BOT_DAYS||7);
if(!KEY){console.log('API_FOOTBALL_KEY secret not set yet: nothing to do');process.exit(0)}
fs.mkdirSync(DATA,{recursive:true});
const stF=path.join(DATA,'state.json');const store=fs.existsSync(stF)?JSON.parse(fs.readFileSync(stF,'utf8')):{};
const meta=store.__meta?JSON.parse(store.__meta):{start:Date.now()};
// virtual bankroll settings: Kelly, own €100
store.bk=JSON.stringify(Object.assign({start:100,flat:1,kf:0.25,cap:3,maxDay:5,stopDay:10,floor:70,minOdd:1.4,maxOdd:4,maxMin:90,recT:1},store.bk?JSON.parse(store.bk):{},{mode:'kelly',cap:10,maxDay:100,stopDay:1e9,floor:0}));
store.bkRec='1';store.bkM90='1';store.key=JSON.stringify(KEY);
const localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
const el=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?(()=>''):k==='then'?undefined:el,set:()=>true,apply:()=>el,construct:()=>el});
const document={getElementById:()=>el,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el,body:el,addEventListener(){},visibilityState:'hidden'};
const ctx={console,fetch,Date,Math,JSON,URL,Promise,setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},localStorage,document,
  navigator:{},location:{hash:'',pathname:'/',search:''},history:{pushState(){},replaceState(){}},addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),
  Notification:undefined,Intl,Number,String,Array,Object,Set,Map,RegExp,Error,parseFloat,parseInt,isNaN,isFinite,encodeURIComponent,structuredClone};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,'model.js'),'utf8'),ctx);
const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const i=html.lastIndexOf('<script>\n{'),j=html.indexOf('</script>',i);let src=html.slice(i+8,j);
const tail='render();schedule();cycle(true);';if(!src.includes(tail))throw new Error('app trailer not found');
src=src.replace(tail,`globalThis.__bot=async(open)=>{
  await loadLeagues(false);await refreshLive();const placed=[];
  if(open)for(const fx of S.live){let v;try{v=valueOf(fx)}catch(_){continue}if(!v)continue;const st=fx.fixture.status,el=st.elapsed||0;if(st.short!=='2H'||el<65||el>80)continue;const s=suggest(fx,v);if(!s.ok)continue;
    const b={id:Date.now()+placed.length,t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,line:+v.line,odd:v.odd,stake:s.stake,p:v.p,edge:v.edge,min:st.short==='HT'?45:(st.elapsed||0),sc:(fx.goals.home??0)+'-'+(fx.goals.away??0),res:null,ri:(()=>{try{const q=realIdx(fx);return q&&q.P!=null?+q.P:null}catch(_){return null}})()};
    BETS.push(b);placed.push(b)}
  bkSave();try{await settleBets()}catch(_){}bkSave();
  return{live:S.live.length,placed,bank:bank(),bets:BETS,bk:BK,used:S.used}};`);
vm.runInContext(src,ctx);
const open=Date.now()-meta.start<DAYS*864e5;
const before=new Map((store.bets?JSON.parse(store.bets):[]).map(b=>[b.id,b.res||null]));
const r=await ctx.__bot(open);
// ntfy push notifications (topic only from the NTFY_TOPIC secret; never written to disk)
const TOPIC=process.env.NTFY_TOPIC||'';const eu=x=>'€'+Math.abs(x).toFixed(2);
async function push(title,message,tags){if(!TOPIC)return;try{await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:TOPIC,title,message,tags})})}catch(e){console.log('ntfy failed',e.message)}}
for(const b of r.placed)await push(`🤖 Νέο στοίχημα: Over ${b.line} @${(+b.odd).toFixed(2)}`,`${b.h} – ${b.a} (${b.lg})\n${b.min}' · σκορ ${b.sc}\nΠοσό ${eu(b.stake)} · πιθανότητα μοντέλου ${Math.round(b.p*100)}% · value +${Math.round(b.edge*100)}%\nΤαμείο ${eu(r.bank)}`,['soccer']);
for(const b of r.bets)if(b.res&&before.has(b.id)&&!before.get(b.id)){const won=b.res==='W',pl=won?b.stake*(b.odd-1):b.res==='L'?-b.stake:0;
  await push(`${won?'✅ Κέρδος':b.res==='L'?'❌ Χάσιμο':'↩️ Άκυρο'} ${pl>=0?'+':'−'}${eu(pl)}`,`${b.h} – ${b.a}${b.fs?' · τελικό '+b.fs:''}\nOver ${b.line} @${(+b.odd).toFixed(2)} · ποσό ${eu(b.stake)}\nΝέο ταμείο ${eu(r.bank)}`,[won?'white_check_mark':'x'])}
// ---- shadow strategies, analysis, nightly summary, final report
const SPT_F=0.93,EDGE=0.05,KF=0.25,CAP=0.10;
const rd=x=>Math.max(0.5,Math.round(x*2)/2);
function sim(name,desc,pick){let B=100,n=0,w=0,l=0,st=0,pend=0;for(const b of r.bets.slice().sort((x,y)=>x.t-y.t)){const q=pick(b);if(!q||B<=0)continue;
  const stake=q.flat?Math.min(q.flat,B):Math.min(rd(B*Math.min(KF*Math.max(0,(q.p*q.odd-1)/(q.odd-1)),CAP)),B);if(!(stake>0))continue;n++;
  if(!b.res){pend++;continue}if(b.res==='V')continue;st+=stake;if(b.res==='W'){w++;B+=stake*(q.odd-1)}else{l++;B-=stake}}
  return{name,desc,bank:+B.toFixed(2),pl:+(B-100).toFixed(2),n,w,l,pend,staked:+st.toFixed(2),roi:st?+((B-100)/st*100).toFixed(1):0}}
const strats=[sim('Κύρια','¼ Kelly, καλύτερη απόδοση αγοράς',b=>({flat:b.stake,odd:b.odd})),
  sim('Σταθερό €1','ίδια στοιχήματα, €1 το καθένα',b=>({flat:1,odd:b.odd})),
  sim('Απόδοση Sporttip −7%','μόνο όπου υπάρχει value και με 7% χαμηλότερη απόδοση',b=>b.p*b.odd*SPT_F-1>=EDGE?{p:b.p,odd:b.odd*SPT_F}:null),
  sim('Μόνο με Real Index','μόνο όπου συμφωνεί και το Real Index',b=>b.ri!=null&&b.ri*b.odd-1>=EDGE?{p:b.ri,odd:b.odd}:null)];
function groups(key){const m={};for(const b of r.bets){if(!b.res||b.res==='V')continue;const k=key(b);const g=m[k]||(m[k]={k,n:0,w:0,st:0,pl:0});g.n++;g.st+=b.stake;const x=b.res==='W'?b.stake*(b.odd-1):-b.stake;g.pl+=x;if(b.res==='W')g.w++}
  return Object.values(m).map(g=>({...g,st:+g.st.toFixed(2),pl:+g.pl.toFixed(2),roi:g.st?+(g.pl/g.st*100).toFixed(1):0})).sort((a,b)=>b.n-a.n)}
const an={lg:groups(b=>b.lg),min:groups(b=>b.min<=70?"65'-70'":b.min<=75?"71'-75'":"76'-80'"),odd:groups(b=>b.odd<2?'1.40-1.99':b.odd<3?'2.00-2.99':'3.00-4.00')};
const zh=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'}),hr=+new Date().toLocaleString('en-GB',{timeZone:'Europe/Zurich',hour:'2-digit',hour12:false});
const today=zh(Date.now());
if(hr>=23&&meta.lastSum!==today){meta.lastSum=today;const T=r.bets.filter(b=>zh(b.t)===today),W=T.filter(b=>b.res==='W'),L=T.filter(b=>b.res==='L'),P=T.filter(b=>!b.res);
  const pl=W.reduce((a,b)=>a+b.stake*(b.odd-1),0)-L.reduce((a,b)=>a+b.stake,0);
  await push(`🌙 Σύνοψη ημέρας ${pl>=0?'+':'−'}${eu(pl)}`,`Σήμερα: ${T.length} στοιχήματα, ${W.length} κέρδη, ${L.length} χασίματα${P.length?', '+P.length+' ανοιχτά':''}\nΤαμείο ${eu(r.bank)} (${r.bank>=100?'+':'−'}${eu(r.bank-100)} από την αρχή)\nSporttip −7%: ${eu(strats[2].bank)} · €1: ${eu(strats[1].bank)} · Real Index: ${eu(strats[3].bank)}`,['crescent_moon'])}
const endT=meta.start+DAYS*864e5;let report=meta.report||null;
if(!report&&Date.now()>=endT&&(!r.bets.some(b=>!b.res)||Date.now()>endT+3*36e5)){
  const best=strats.slice().sort((a,b)=>b.pl-a.pl)[0],spt=strats[2],nDone=strats[0].w+strats[0].l;
  const good=an.lg.filter(g=>g.n>=3&&g.roi>0).map(g=>g.k),bad=an.lg.filter(g=>g.n>=3&&g.roi<0).map(g=>g.k);
  const rec=nDone<30?`Λίγα στοιχήματα (${nDone}) για ασφαλές συμπέρασμα: συνέχισε το εικονικό τεστ πριν παίξεις πραγματικά.`:spt.roi>3?`Με αποδόσεις τύπου Sporttip βγήκε κέρδος (ROI ${spt.roi}%). Αξίζει δοκιμή με πολύ μικρά ποσά.`:spt.roi>0?`Οριακό κέρδος με αποδόσεις Sporttip (ROI ${spt.roi}%): μην παίξεις ακόμα πραγματικά, συνέχισε τη μέτρηση.`:`Με αποδόσεις Sporttip βγήκε ζημιά (ROI ${spt.roi}%): μην παίξεις πραγματικά με αυτούς τους κανόνες.`;
  report={t:Date.now(),best:best.name,rec,good,bad};meta.report=report;
  await push('📊 Αναφορά εβδομάδας',`Καλύτερη στρατηγική: ${best.name} (${best.pl>=0?'+':'−'}${eu(best.pl)})\nΚύρια: ${eu(strats[0].bank)} · Sporttip −7%: ${eu(spt.bank)}\n${rec}\nΛεπτομέρειες στο Ταμείο → Εικονικό τεστ.`,['bar_chart'])}
delete store.key;store.__meta=JSON.stringify(meta);
for(const k of ['teams2','snap','gi','ril'])if(store[k]&&store[k].length>2e6)delete store[k];
fs.writeFileSync(stF,JSON.stringify(store));
const B=r.bets,done=B.filter(b=>b.res),w=B.filter(b=>b.res==='W').length,l=B.filter(b=>b.res==='L').length;
fs.writeFileSync(path.join(DATA,'bets.json'),JSON.stringify({updated:Date.now(),start:meta.start,end:meta.start+DAYS*864e5,open,startBank:r.bk.start,cap:r.bk.cap,maxDay:r.bk.maxDay,stopDay:r.bk.stopDay,bank:+r.bank.toFixed(2),
  staked:+done.reduce((a,b)=>a+b.stake,0).toFixed(2),wins:w,losses:l,pending:B.length-done.length,bets:B.map(b=>({t:b.t,h:b.h,a:b.a,lg:b.lg,line:b.line,odd:b.odd,stake:b.stake,p:+(+b.p).toFixed(3),edge:+(+b.edge).toFixed(3),min:b.min,sc:b.sc,ri:b.ri==null?null:+(+b.ri).toFixed(3),res:b.res||null})),strats,an,report},null,1));
console.log(`live=${r.live} placed=${r.placed.length} bank=${r.bank.toFixed(2)} bets=${B.length} apiLeft=${r.used??'?'}`);
