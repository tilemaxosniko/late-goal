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
  if(open)for(const fx of S.live){let v;try{v=valueOf(fx)}catch(_){continue}if(!v)continue;const s=suggest(fx,v);if(!s.ok)continue;const st=fx.fixture.status;
    const b={id:Date.now()+placed.length,t:Date.now(),fid:fx.fixture.id,h:fx.teams.home.name,a:fx.teams.away.name,lg:fx.league.country+' · '+fx.league.name,line:+v.line,odd:v.odd,stake:s.stake,p:v.p,edge:v.edge,min:st.short==='HT'?45:(st.elapsed||0),sc:(fx.goals.home??0)+'-'+(fx.goals.away??0),res:null};
    BETS.push(b);placed.push(b)}
  bkSave();try{await settleBets()}catch(_){}bkSave();
  return{live:S.live.length,placed,bank:bank(),bets:BETS,bk:BK,used:S.used}};`);
vm.runInContext(src,ctx);
const open=Date.now()-meta.start<DAYS*864e5;
const r=await ctx.__bot(open);
delete store.key;store.__meta=JSON.stringify(meta);
for(const k of ['teams2','snap','gi','ril'])if(store[k]&&store[k].length>2e6)delete store[k];
fs.writeFileSync(stF,JSON.stringify(store));
const B=r.bets,done=B.filter(b=>b.res),w=B.filter(b=>b.res==='W').length,l=B.filter(b=>b.res==='L').length;
fs.writeFileSync(path.join(DATA,'bets.json'),JSON.stringify({updated:Date.now(),start:meta.start,end:meta.start+DAYS*864e5,open,startBank:r.bk.start,cap:r.bk.cap,maxDay:r.bk.maxDay,stopDay:r.bk.stopDay,bank:+r.bank.toFixed(2),
  staked:+done.reduce((a,b)=>a+b.stake,0).toFixed(2),wins:w,losses:l,pending:B.length-done.length,bets:B.map(b=>({t:b.t,h:b.h,a:b.a,lg:b.lg,line:b.line,odd:b.odd,stake:b.stake,p:+(+b.p).toFixed(3),edge:+(+b.edge).toFixed(3),min:b.min,sc:b.sc,res:b.res||null}))},null,1));
console.log(`live=${r.live} placed=${r.placed.length} bank=${r.bank.toFixed(2)} bets=${B.length} apiLeft=${r.used??'?'}`);
