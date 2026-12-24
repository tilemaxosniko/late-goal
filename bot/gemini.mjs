// Gemini Neon shadow (user 2026-12-24 20:33): at 65'-67' Gemini gets the match data and answers how likely one more goal is.
// Record only: compared with the goal hunter on the same matches at the same minute, it never decides a bet.
// run.mjs starts this file as a separate process, because an answer can take longer than the robot may wait.
//   node bot/gemini.mjs <queue.json>   asks for the queued matches, settles the finished ones, writes bot-data/gemini.json
// The key stays in the GitHub secret GEMINI_API_KEY. bot-data is public, so errors are kept as status codes only.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import { fileURLToPath } from 'node:url';
export const MODEL='gemini-4-neon',CAP=20;/* CAP = dollars for the whole test, then no more questions */
const PIN=3e-6,POUT=15e-6,/* $ per token, thinking is billed as output */WAIT=50e3,MAXN=20,TRIES=2,LOCK=path.join(os.tmpdir(),'lg-gemini.lock');
export const load=D=>{try{const j=JSON.parse(fs.readFileSync(path.join(D,'gemini.json'),'utf8'));if(j&&Array.isArray(j.R))return j}catch(_){}return{t0:Date.now(),usd:0,R:[],X:{},err:null}};
export function prompt(q){const s=x=>x?{shots:x.sh,shots_on_target:x.sot,shots_in_box:x.box,corners:x.cor,xg:x.xg,possession:x.pos}:null;
  return 'You estimate live football goal chances. Think about how much time is left, the score, the pressure of both teams and the live odds (they include the bookmaker margin).\n'
    +'Question: what is the probability that at least one more goal is scored from now until the end of regular time, stoppage time included, extra time excluded?\n'
    +'Null means that the figure is not available.\n'
    +JSON.stringify({competition:q.lg,home:q.h,away:q.a,minute:q.m,score:q.g.join('-'),red_cards:q.rc,goal_minutes:q.ev,pre_match_expected_goals:q.L,home_stats:s(q.s&&q.s.h),away_stats:s(q.s&&q.s.a),stats_15_minutes_ago:q.s0?{minute:q.s0.m,home:s(q.s0.h),away:s(q.s0.a)}:null,live_total_goals_over_odds:q.ov})
    +'\nAnswer only with JSON: {"p": number between 0 and 1}'}
export function parse(j){const c=j&&j.candidates&&j.candidates[0],t=((c&&c.content&&c.content.parts)||[]).filter(x=>!x.thought&&x.text).map(x=>x.text).join(''),m=t.match(/\{[^{}]*\}/);if(!m)return null;
  let p;try{p=JSON.parse(m[0]).p}catch(_){return null}return typeof p==='number'&&p>=0&&p<=1?Math.round(p*1000)/1000:null}
export const cost=j=>{const u=(j&&j.usageMetadata)||{};return(u.promptTokenCount||0)*PIN+((u.candidatesTokenCount||0)+(u.thoughtsTokenCount||0))*POUT};
async function ask(q,key){try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent',{method:'POST',signal:AbortSignal.timeout(WAIT),headers:{'content-type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt(q)}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:8000,thinkingConfig:{thinkingLevel:'medium'}}})});
  const j=await r.json().catch(()=>null);if(!r.ok)return{usd:0,err:r.status+' '+String((j&&j.error&&j.error.status)||'').replace(/[^A-Z_]/g,'')};
  const p=parse(j);return{p,usd:cost(j),err:p==null?'no number '+String((j&&j.candidates&&j.candidates[0]&&j.candidates[0].finishReason)||'').replace(/[^A-Z_]/g,''):null}}
  catch(e){const to=e&&e.name==='TimeoutError';return{usd:to?.06:0,err:to?'timeout':'network'}/* an answer that came too late may still be billed: count a typical price towards CAP */}}
/* goal after the question, from the recorder's results files; a match without a result after 2 days is dropped */
export function settle(J,D){const P=J.R.filter(x=>x.w==null);if(!P.length)return;const F={};let f=[];try{f=fs.readdirSync(path.join(D,'rec')).filter(x=>x.startsWith('results-')).sort().slice(-2)}catch(_){}
  for(const n of f)for(const l of fs.readFileSync(path.join(D,'rec',n),'utf8').split('\n')){if(!l)continue;try{const x=JSON.parse(l);if(['FT','AET','PEN'].includes(x.st)&&x.ft&&x.ft[0]!=null)F[x.id]=x.ft[0]+x.ft[1]}catch(_){}}
  for(const x of P)if(F[x.id]!=null)x.w=F[x.id]>x.g?1:0;J.R=J.R.filter(x=>x.w!=null||Date.now()-x.t<2*864e5)}
/* what the app shows: [targets, goal in them] for the hunter (H), Gemini (G) and both together (B); e = mean squared error of the two percentages */
export function summary(J){if(!J||!J.R.length)return null;const S=J.R.filter(x=>x.w!=null),n=S.length,T=f=>{const a=S.filter(f);return[a.length,a.filter(x=>x.w).length]},G=x=>x.p-x.b>=.06,e=k=>n?+(S.reduce((a,x)=>a+(x[k]-x.w)**2,0)/n).toFixed(4):null;
  return{t0:J.t0,n,goal:S.filter(x=>x.w).length,wait:J.R.length-n,H:T(x=>x.k),G:T(G),B:T(x=>x.k&&G(x)),eH:e('hp'),eG:e('p'),usd:+J.usd.toFixed(2),cap:CAP,L:J.R.slice(-8).reverse().map(x=>[x.t,x.h,x.a,x.m,x.p,x.hp,x.w??null])}}
export async function main(D,file,key){
  try{if(Date.now()-fs.statSync(LOCK).mtimeMs<65e3)return}catch(_){}fs.writeFileSync(LOCK,'1');
  try{const J=load(D);J.X=J.X||{};let Q=[];try{Q=JSON.parse(fs.readFileSync(file,'utf8'))}catch(_){}
    settle(J,D);for(const k in J.X)if(Date.now()-J.X[k][0]>864e5)delete J.X[k];
    if(key&&J.usd<CAP){const A=Q.filter(q=>!J.R.some(x=>x.id===q.id)&&(!J.X[q.id]||J.X[q.id][1]<TRIES)).slice(0,MAXN);
      const V=await Promise.all(A.map(q=>ask(q,key)));A.forEach((q,i)=>{const v=V[i];J.usd=+(J.usd+v.usd).toFixed(5);J.X[q.id]=[Date.now(),((J.X[q.id]||[0,0])[1])+1];
        if(v.err)J.err=[Date.now(),v.err];else J.R.push({id:q.id,t:q.t,lg:q.lg,h:q.h,a:q.a,m:q.m,g:q.g[0]+q.g[1],b:q.b,hp:q.hp,k:q.k,p:v.p})});
      if(A.length)console.log('gemini asked='+A.length+' ok='+V.filter(v=>!v.err).length+' usd='+J.usd.toFixed(3))}
    const s=JSON.stringify(J),o=path.join(D,'gemini.json'),tmp=path.join(D,'..','.gemini-'+process.pid+'.tmp');let old='';try{old=fs.readFileSync(o,'utf8')}catch(_){}
    if(s!==old&&(J.R.length||J.err)){fs.writeFileSync(tmp,s);fs.renameSync(tmp,o)}/* outside bot-data and renamed, so a commit never sees half a file */}
  finally{try{fs.unlinkSync(LOCK)}catch(_){}}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const R=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
  main(process.env.BOT_DATA||path.join(R,'bot-data'),process.argv[2],process.env.GEMINI_API_KEY||'').catch(e=>console.log('gemini failed',e&&e.name))}
