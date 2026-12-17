// 🩺 Ο Φύλακας: checks that everything runs; only re-dispatches stuck workflows and sends ntfy. Never changes code, probabilities or bets.
// Env: GH_TOKEN, REPO, API_FOOTBALL_KEY, NTFY_TOPIC, MORNING=1 for the daily 08:00 summary.
import { execSync } from 'node:child_process';
const SLOT=process.env.SLOT||'05:00',REPO=process.env.REPO,TOPIC=process.env.NTFY_TOPIC||'',KEY=process.env.API_FOOTBALL_KEY||'',MORNING=process.env.MORNING==='1';
const gh=p=>JSON.parse(execSync(`gh api "${p}"`,{encoding:'utf8',maxBuffer:1<<26,stdio:['ignore','pipe','ignore']}));
// bets.json grew past the 1 MB limit of the contents API and of execSync's default buffer (2026-12-16): read it raw
const ghBets=()=>JSON.parse(execSync(`gh api -H "Accept: application/vnd.github.raw" "repos/${REPO}/contents/bets.json?ref=bot-data"`,{encoding:'utf8',maxBuffer:1<<26,stdio:['ignore','pipe','ignore']}));
const ghRun=f=>{if(process.env.DRY)return false;try{execSync(`gh workflow run ${f} --repo ${REPO} --ref main`,{stdio:'ignore'});return true}catch(_){return false}};
async function push(title,message,tags){console.log('NTFY',title,'|',message);if(!TOPIC)return;try{await fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:TOPIC,title,message,tags})})}catch(e){console.log('ntfy failed',e.message)}}
const bad=[],ok=[],fixed=[];
const minsAgo=t=>Math.round((Date.now()-t)/60000);
// 1) betting robot alive: bets.json updated recently + a bot.yml run queued/in progress
try{const j=ghBets();
  const m=minsAgo(j.updated);
  const runs=gh(`repos/${REPO}/actions/workflows/bot.yml/runs?per_page=5`).workflow_runs||[];
  const active=runs.some(r=>['queued','in_progress','waiting','pending'].includes(r.status));
  if(m>10||!active){const d=active?false:ghRun('bot.yml');bad.push(`🤖 Ρομπότ: τελευταία ενημέρωση πριν ${m}'${active?' (τρέχει αλλά δεν γράφει)':''}`);if(d)fixed.push('ξαναξεκίνησα το ρομπότ')}
  else ok.push(`🤖 ρομπότ ενημερώθηκε πριν ${m}'`)}catch(e){bad.push('🤖 Ρομπότ: δεν διαβάζω το bets.json ('+e.message.slice(0,60)+')')}
// 2) app version on the phone = code on main, last Pages deploy ok
try{const sw=Buffer.from(gh(`repos/${REPO}/contents/sw.js?ref=main`).content,'base64').toString();const want=(sw.match(/lategoal-v(\d+)/)||[])[1];
  let live=null;try{const r=await fetch(`https://${REPO.split('/')[0]}.github.io/${REPO.split('/')[1]}/sw.js?x=${Date.now()}`,{cache:'no-store'});live=((await r.text()).match(/lategoal-v(\d+)/)||[])[1]}catch(_){}
  const pr=(gh(`repos/${REPO}/actions/runs?per_page=20`).workflow_runs||[]).find(r=>/pages/i.test(r.name));
  if(pr&&pr.status==='completed'&&pr.conclusion!=='success')bad.push(`📱 Το τελευταίο ανέβασμα της εφαρμογής απέτυχε (${pr.conclusion})`);
  if(live&&want&&live!==want&&!(pr&&pr.status!=='completed'))bad.push(`📱 Το site δείχνει v${live} αλλά ο κώδικας είναι v${want}`);
  else ok.push(`📱 εφαρμογή v${live||want}`)}catch(e){bad.push('📱 Έλεγχος έκδοσης απέτυχε')}
// 3) syntax check of the app code on main
try{const h=Buffer.from(gh(`repos/${REPO}/contents/index.html?ref=main`).content||'','base64').toString();
  let src=h;if(!src){src=execSync(`gh api -H "Accept: application/vnd.github.raw" "repos/${REPO}/contents/index.html?ref=main"`,{encoding:'utf8',maxBuffer:1<<26})}
  const m=src.match(/<script>([\s\S]*?)<\/script>/);new Function(m[1]);ok.push('✅ κώδικας χωρίς συντακτικά λάθη')}
catch(e){try{const src=execSync(`gh api -H "Accept: application/vnd.github.raw" "repos/${REPO}/contents/index.html?ref=main"`,{encoding:'utf8',maxBuffer:1<<26});const m=src.match(/<script>([\s\S]*?)<\/script>/);new Function(m[1]);ok.push('✅ κώδικας χωρίς συντακτικά λάθη')}catch(e2){bad.push('💥 Συντακτικό λάθος στον κώδικα της εφαρμογής: '+String(e2.message).slice(0,80))}}
// 3b) robot code: build the script run.mjs generates (its template + the app code) and compile it (2026-12-16 outage: a lost backslash stopped every robot)
try{const raw=f=>execSync(`gh api -H "Accept: application/vnd.github.raw" "repos/${REPO}/contents/${f}?ref=main"`,{encoding:'utf8',maxBuffer:1<<26,stdio:['ignore','pipe','ignore']});
  const {robotCheck}=await import('./check.mjs');const r=robotCheck(raw('bot/run.mjs'),raw('index.html'));
  if(r)bad.push('💥 Ο κώδικας του ρομπότ δεν τρέχει: '+r);else ok.push('✅ κώδικας ρομπότ εντάξει')}catch(e){console.log('robot check skipped',String(e.message).slice(0,80))}
// 4) API-Football account: calls left today, subscription end (1 call)
if(KEY)try{const r=await fetch('https://v3.football.api-sports.io/status',{headers:{'x-apisports-key':KEY}});const j=await r.json();const s=j.response||{};
  const used=s.requests?.current??null,lim=s.requests?.limit_day??null,end=s.subscription?.end,active=s.subscription?.active;
  if(active===false)bad.push('⚽ Η συνδρομή API-Football δεν είναι ενεργή');
  if(end){const d=Math.ceil((new Date(end)-Date.now())/864e5);if(d<=5)bad.push(`⚽ Η συνδρομή API-Football λήγει σε ${d} μέρες (${String(end).slice(0,10)})`)}
  if(used!=null&&lim){const left=lim-used;if(left<lim*0.1)bad.push(`⚽ API-Football: έμειναν μόνο ${left} κλήσεις σήμερα (από ${lim})`);else ok.push(`⚽ API: ${used.toLocaleString('de-CH')}/${lim.toLocaleString('de-CH')} κλήσεις σήμερα`)}
  if(j.errors&&Object.keys(j.errors).length)bad.push('⚽ API-Football: '+JSON.stringify(j.errors).slice(0,80))}catch(e){bad.push('⚽ Δεν απαντά το API-Football')}
// 5) Monday jobs (history, top 300, training): last run failed? (Monday ones are restarted by bot.yml; here we report failures)
for(const [f,n] of [['history.yml','αρχείο αγώνων'],['top300.yml','λίστες top 300'],['ai-train.yml','εκπαίδευση']])try{const r=(gh(`repos/${REPO}/actions/workflows/${f}/runs?per_page=1`).workflow_runs||[])[0];
  if(r&&r.status==='completed'&&r.conclusion!=='success'&&minsAgo(new Date(r.updated_at))<8*24*60)bad.push(`🗓 Η εργασία «${n}» απέτυχε (${new Date(r.updated_at).toLocaleDateString('el-CH',{timeZone:'Europe/Zurich'})})`)}catch(_){}
// 6) Ready for betting (report runs only, 2 calls): today's fixtures, live odds feed, robots open with money
const ready=[];
if(MORNING){
  if(KEY){const H={headers:{'x-apisports-key':KEY}};const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Zurich'});
    try{const r=await(await fetch(`https://v3.football.api-sports.io/fixtures?date=${today}&timezone=Europe/Zurich`,H)).json();const n=(r.response||[]).length;
      if(n>0)ready.push(`📅 ${n} αγώνες σήμερα στο API`);else bad.push('📅 Το API δεν δίνει αγώνες για σήμερα')}catch(_){bad.push('📅 Αποτυχία λήψης αγώνων ημέρας')}
    try{const r=await(await fetch('https://v3.football.api-sports.io/odds/live',H)).json();const n=(r.response||[]).length;
      ready.push(n>0?`💹 live αποδόσεις: ${n} αγώνες τώρα`:'💹 live αποδόσεις: κανένας αγώνας live αυτή τη στιγμή (κανονικό αν δεν παίζεται κάτι)')}catch(_){bad.push('💹 Δεν απαντά το feed live αποδόσεων')}}
  try{const j=ghBets();
    const Z=[['65\'-80\'',j],['17\'-30\'',j.z2],['Πρώτο γκολ',j.z3],['👯 Δίδυμος',j.z4],['🎯 Κυνηγός',j.z5]];
    const live=[],closed=[];for(const [n,z] of Z){if(!z)continue;const b=+(z.bank||0);if(z.open===false||(z.end&&Date.now()>z.end))closed.push(n);else if(b<=0)bad.push(`🤖 ${n}: ταμείο €0, δεν ποντάρει`);else live.push(`${n} €${b.toFixed(0)}`)}
    ready.push('🤖 ανοιχτά: '+(live.join(' · ')||'κανένα')+(closed.length?`\n🤖 έληξαν: ${closed.join(', ')}`:''))}catch(_){bad.push('🤖 Δεν διαβάζω την κατάσταση των ρομπότ')}}
console.log({ok,bad,fixed,ready});
// alert only on new problems (state in bot-data via env STATE file), plus the morning summary
import fs from 'node:fs';const SF=process.env.STATE||'guard.json';let st={};try{st=JSON.parse(fs.readFileSync(SF,'utf8'))}catch(_){}
const key=bad.join('|');
// incident log (7 days) for the full morning report
st.log=(st.log||[]).filter(x=>Date.now()-x.t<7*864e5);st.n=(st.n||[]).filter(t=>Date.now()-t<864e5);st.n.push(Date.now());
if(bad.length&&key!==st.key)st.log.push({t:Date.now(),bad,fixed});
if(!bad.length&&st.key&&st.log.length&&!st.log[st.log.length-1].end)st.log[st.log.length-1].end=Date.now();
if(bad.length&&(key!==st.key||Date.now()-(st.t||0)>3*3600e3)){await push('🩺 Φύλακας: πρόβλημα',bad.join('\n')+(fixed.length?'\n→ '+fixed.join(', '):''),['warning']);st.t=Date.now()}
if(!bad.length&&st.key)await push('🩺 Φύλακας: λύθηκε','Όλα δουλεύουν ξανά.\n'+ok.join('\n'),['white_check_mark']);
if(MORNING){const hm=t=>new Date(t).toLocaleTimeString('el-CH',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Zurich'});
  const day=st.log.filter(x=>Date.now()-x.t<864e5),wk=st.log.length;
  let msg='ΤΩΡΑ: '+(bad.length?'⚠️\n'+bad.join('\n'):'✅ όλα δουλεύουν, έτοιμο για πονταρίσματα')+'\n'+ok.concat(ready).join('\n');
  msg+=`\n\nΤΕΛΕΥΤΑΙΟ 24ΩΡΟ: ${st.n.length} έλεγχοι · `+(day.length?`${day.length} σφάλματα:\n`+day.slice(-8).map(x=>`• ${hm(x.t)}${x.end?'–'+hm(x.end):' (ακόμα)'} ${x.bad.join(' / ')}${x.fixed&&x.fixed.length?' → '+x.fixed.join(', '):''}`).join('\n'):'κανένα σφάλμα');
  msg+=`\nΤελευταίες 7 μέρες: ${wk} σφάλματα.`;
  await push(bad.length?`🩺 Αναφορά ${SLOT}: ⚠️ θέλει προσοχή`:day.length?`🩺 Αναφορά ${SLOT}: ✅ έτοιμο (υπήρξαν σφάλματα)`:`🩺 Αναφορά ${SLOT}: ✅ όλα ΟΚ, έτοιμο για πονταρίσματα`,msg,[bad.length||day.length?'warning':'white_check_mark'])}
st.key=key;st.last=Date.now();st.ok=ok;st.bad=bad;fs.writeFileSync(SF,JSON.stringify(st));
