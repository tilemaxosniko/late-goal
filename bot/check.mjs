// Pre-flight check of the robot code (added after the 2026-12-16 outage): run.mjs splices a big template into the app script of index.html
// and runs the result in a vm. `node --check bot/run.mjs` cannot see errors that appear only in that generated script
// (e.g. a backslash lost inside the template). This builds the same script and compiles it, without running anything.
// Use: node bot/check.mjs            → checks the files of this checkout, exit 1 on error
//      robotCheck(runText,htmlText)  → null when fine, else a short error message
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import { fileURLToPath } from 'node:url';
export function robotCheck(run,html){
  try{const a=run.indexOf('const html='),b=run.indexOf('vm.runInContext(src,ctx);',a);if(a<0||b<0)return 'δεν βρέθηκε το σημείο ένωσης στο run.mjs';
    const a2=run.indexOf('\n',a)+1;let src;
    try{src=new Function('html',run.slice(a2,b)+';return src')(html)}catch(e){return 'ένωση κώδικα: '+String(e.message).slice(0,120)}
    try{new vm.Script(src,{filename:'robot.js'})}catch(e){const ln=(String(e.stack).match(/robot\.js:(\d+)/)||[])[1];return String(e.message).slice(0,120)+(ln?' (γραμμή '+ln+')':'')}
    /* v352 (user: the Ταμείο screen must always follow the current rules): every main robot listed in LBZ must have its rule list in ZCRIT, because Ταμείο, the bars and the match page all print that one list */
    const lb=html.match(/const LBZ=\[(.*?)\]\];/),zi=html.indexOf('const ZCRIT={');
    if(lb&&zi>0){const zc=html.slice(zi,html.indexOf('\n',zi));for(const m of lb[1].matchAll(/\['(z\d+)'/g))if(!zc.includes('"'+m[1]+'":['))return 'το ρομπότ '+m[1]+' δεν έχει κανόνες στο ZCRIT'}
    return null}catch(e){return String(e.message).slice(0,120)}}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
  const r=robotCheck(fs.readFileSync(path.join(ROOT,'bot','run.mjs'),'utf8'),fs.readFileSync(path.join(ROOT,'index.html'),'utf8'));
  if(r){console.error('ROBOT CODE ERROR: '+r);process.exit(1)}console.log('robot code ok')}
