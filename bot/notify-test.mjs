// Sends two sample notifications (new bet + win) in the exact format of the robot, marked as test. Nothing is recorded.
const TOPIC=process.env.NTFY_TOPIC;if(!TOPIC){console.log('NTFY_TOPIC missing');process.exit(1)}
const push=(title,message,tags)=>fetch('https://ntfy.sh/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:TOPIC,title,message,tags})});
await push('🧪 ΔΟΚΙΜΗ · 🤖 Νέο στοίχημα: Over 2.5 @2.40',"Olympiacos – PAOK (Greece · Super League 1)\n72' · σκορ 1-1\nΠοσό €6.50 · πιθανότητα μοντέλου 48% · value +15%\nΤαμείο €100.00",['soccer']);
await new Promise(r=>setTimeout(r,5000));
await push('🧪 ΔΟΚΙΜΗ · ✅ Κέρδος +€9.10',"Olympiacos – PAOK · τελικό 2-1\nOver 2.5 @2.40 · ποσό €6.50\nΝέο ταμείο €109.10",['white_check_mark']);
console.log('sent');
