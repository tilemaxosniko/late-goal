// v186 ⚽ Over 2.5 πριν τη σέντρα — summary for bets.json z11 (robot logic lives in pg2h.mjs zone6, same rules as ⚽ Over 1.5 v185)
export function summary11(z,meta){const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0);
  const fl=A=>{const w=A.filter(b=>b.res==='W').length,p=A.reduce((s,b)=>s+(b.res==='W'?b.odd-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),bank:+(100+p).toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  // all candidates with a pre-match full-match Over 2.5 odd, settled (shadow strategies, Sporttip = API × 0.93)
  const C=Object.values(z.cand||{}).filter(c=>c.f25&&c.f25.odd&&c.f25.p!=null&&(c.f25.res==='W'||c.f25.res==='L')&&(!meta.start11||c.ko>=meta.start11)).map(c=>({res:c.f25.res,odd:+(c.f25.odd*0.93).toFixed(2),p:c.f25.p,ps:c.f25.ps!=null?c.f25.ps:null,l25:c.f25.l25||[0,0]}));
  const sorted=C.slice().sort((x,y)=>y.p-x.p),top=sorted.slice(0,Math.ceil(sorted.length*0.15));
  const br=(A,f)=>A.length?+(A.reduce((s,c)=>s+Math.pow(f(c)-(c.res==='W'?1:0),2),0)/A.length).toFixed(4):null;
  const strats=[Object.assign({name:'Κύρια',desc:'κάθε ματς με μοντέλο ≥62%, πριν τη σέντρα ή live έως το 10′, Over 2.5 όλου του ματς, 2% του ταμείου, απόδοση μόνο καταγράφεται (χωρίς απόδοση: εκτίμηση από το 8′)'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),bank:+z.bank.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Όλα €1',desc:'ίδια στοιχήματα, σταθερό €1'},fl(dn)),
    Object.assign({name:'Μόνο value ≥5% €1',desc:'από τα στοιχήματα, μόνο όσα είχαν value ≥5%'},fl(dn.filter(b=>b.edge>=0.05&&b.edge<=0.4))),
    Object.assign({name:'Μόνο απόδοση 1.50+ €1',desc:'από τα στοιχήματα, μόνο με απόδοση Sporttip ≥1.50'},fl(dn.filter(b=>b.odd>=1.5))),
    Object.assign({name:'Μόνο πραγματική απόδοση €1',desc:'απόδοση από το API'},fl(dn.filter(b=>!b.est))),
    Object.assign({name:'📐 Μόνο με εκτίμηση €1',desc:'το API δεν έδινε απόδοση έως το 10′'},fl(dn.filter(b=>b.est))),
    Object.assign({name:'Όλα τα ματς €1',desc:'καταγραφή: Over 2.5 σε κάθε ματς με απόδοση (χωρίς φίλτρο)'},fl(C)),
    Object.assign({name:'Top 15% μοντέλου €1',desc:'καταγραφή: το 15% των ματς με τη μεγαλύτερη πιθανότητα'},fl(top)),
    Object.assign({name:'Value χωρίς φίλτρο 62% €1',desc:'καταγραφή: value ≥5% πριν τη σέντρα σε κάθε ματς'},fl(C.filter(c=>c.p*c.odd-1>=0.05&&c.p*c.odd-1<=0.4))),
    Object.assign({name:'⚽ Μόνο λίστα 2,5 €1',desc:'στοιχήματα του ρομπότ όπου μία ή και οι δύο ομάδες είναι στη λίστα των 300 (Over 2,5)'},fl(dn.filter(b=>b.l25&&(b.l25[0]||b.l25[1])))),
    Object.assign({name:'⚽ Λίστα 2,5: και οι δύο €1',desc:'καταγραφή: κάθε ματς με απόδοση όπου και οι δύο ομάδες είναι στη λίστα'},fl(C.filter(c=>c.l25[0]&&c.l25[1]))),
    Object.assign({name:'⚽ Λίστα 2,5: μία ομάδα, όλα €1',desc:'καταγραφή: κάθε ματς με απόδοση όπου μία ομάδα είναι στη λίστα'},fl(C.filter(c=>c.l25[0]||c.l25[1]))),
    Object.assign({name:'Πριν τη σέντρα €1',desc:'μόνο στοιχήματα πριν το ματς'},fl(dn.filter(b=>b.ph!=='E10'))),
    Object.assign({name:'Live 1′-10′ €1',desc:'μόνο στοιχήματα στα πρώτα 10′'},fl(dn.filter(b=>b.ph==='E10'))),
    Object.assign({name:'🧠 Μαθητής €1',desc:'ματς που διαλέγει ο μαθητής (μαθαίνει από τα δικά μας αποτελέσματα), value ≥5%'},fl(C.filter(c=>c.ps!=null&&c.ps*c.odd-1>=0.05)))];
  const act=C.length?C.filter(c=>c.res==='W').length/C.length:null;
  return{start:meta.start11,end:z.end,open:z.open,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,staked:+st.toFixed(2),bets:B.slice(-200),strats,
    train:z.tr||null,learn:z.lm||null,cand:{n:C.length,act:act==null?null:+act.toFixed(3),pm:C.length?+(C.reduce((s,c)=>s+c.p,0)/C.length).toFixed(3):null,bm:br(C,c=>c.p),bk:br(C,c=>Math.min(0.99,0.93/c.odd))}}}

// v187 ⚽ Over 3.5 πριν τη σέντρα
export function summary12(z,meta){const B=z.bets,dn=B.filter(b=>b.res==='W'||b.res==='L'),st=dn.reduce((a,b)=>a+b.stake,0),pl=dn.reduce((a,b)=>a+(b.res==='W'?b.stake*(b.odd-1):-b.stake),0);
  const fl=A=>{const w=A.filter(b=>b.res==='W').length,p=A.reduce((s,b)=>s+(b.res==='W'?b.odd-1:-1),0);return{w,l:A.length-w,pl:+p.toFixed(2),bank:+(100+p).toFixed(2),roi:A.length?+(p/A.length*100).toFixed(1):0}};
  // all candidates with a pre-match full-match Over 3.5 odd, settled (shadow strategies, Sporttip = API × 0.93)
  const C=Object.values(z.cand||{}).filter(c=>c.f35&&c.f35.odd&&c.f35.p!=null&&(c.f35.res==='W'||c.f35.res==='L')&&(!meta.start12||c.ko>=meta.start12)).map(c=>({res:c.f35.res,odd:+(c.f35.odd*0.93).toFixed(2),p:c.f35.p,ps:c.f35.ps!=null?c.f35.ps:null,l35:c.f35.l35||[0,0]}));
  const sorted=C.slice().sort((x,y)=>y.p-x.p),top=sorted.slice(0,Math.ceil(sorted.length*0.10));
  const br=(A,f)=>A.length?+(A.reduce((s,c)=>s+Math.pow(f(c)-(c.res==='W'?1:0),2),0)/A.length).toFixed(4):null;
  const strats=[Object.assign({name:'Κύρια',desc:'κάθε ματς με μοντέλο ≥42%, πριν τη σέντρα ή live έως το 10′, Over 3.5 όλου του ματς, 2% του ταμείου, απόδοση μόνο καταγράφεται (χωρίς απόδοση: εκτίμηση από το 8′)'},{w:dn.filter(b=>b.res==='W').length,l:dn.filter(b=>b.res==='L').length,pl:+pl.toFixed(2),bank:+z.bank.toFixed(2),roi:st?+(pl/st*100).toFixed(1):0}),
    Object.assign({name:'Όλα €1',desc:'ίδια στοιχήματα, σταθερό €1'},fl(dn)),
    Object.assign({name:'Μόνο value ≥5% €1',desc:'από τα στοιχήματα, μόνο όσα είχαν value ≥5%'},fl(dn.filter(b=>b.edge>=0.05&&b.edge<=0.4))),
    Object.assign({name:'Μόνο απόδοση 2.20+ €1',desc:'από τα στοιχήματα, μόνο με απόδοση Sporttip ≥2.20'},fl(dn.filter(b=>b.odd>=2.2))),
    Object.assign({name:'Μόνο πραγματική απόδοση €1',desc:'απόδοση από το API'},fl(dn.filter(b=>!b.est))),
    Object.assign({name:'📐 Μόνο με εκτίμηση €1',desc:'το API δεν έδινε απόδοση έως το 10′'},fl(dn.filter(b=>b.est))),
    Object.assign({name:'Όλα τα ματς €1',desc:'καταγραφή: Over 3.5 σε κάθε ματς με απόδοση (χωρίς φίλτρο)'},fl(C)),
    Object.assign({name:'Top 10% μοντέλου €1',desc:'καταγραφή: το 10% των ματς με τη μεγαλύτερη πιθανότητα'},fl(top)),
    Object.assign({name:'Value χωρίς φίλτρο 42% €1',desc:'καταγραφή: value ≥5% πριν τη σέντρα σε κάθε ματς'},fl(C.filter(c=>c.p*c.odd-1>=0.05&&c.p*c.odd-1<=0.4))),
    Object.assign({name:'⚽ Μόνο λίστα 3,5 €1',desc:'στοιχήματα του ρομπότ όπου μία ή και οι δύο ομάδες είναι στη λίστα των 300 (Over 3,5)'},fl(dn.filter(b=>b.l35&&(b.l35[0]||b.l35[1])))),
    Object.assign({name:'⚽ Λίστα 3,5: και οι δύο €1',desc:'καταγραφή: κάθε ματς με απόδοση όπου και οι δύο ομάδες είναι στη λίστα'},fl(C.filter(c=>c.l35[0]&&c.l35[1]))),
    Object.assign({name:'⚽ Λίστα 3,5: μία ομάδα, όλα €1',desc:'καταγραφή: κάθε ματς με απόδοση όπου μία ομάδα είναι στη λίστα'},fl(C.filter(c=>c.l35[0]||c.l35[1]))),
    Object.assign({name:'Πριν τη σέντρα €1',desc:'μόνο στοιχήματα πριν το ματς'},fl(dn.filter(b=>b.ph!=='E10'))),
    Object.assign({name:'Live 1′-10′ €1',desc:'μόνο στοιχήματα στα πρώτα 10′'},fl(dn.filter(b=>b.ph==='E10'))),
    Object.assign({name:'🧠 Μαθητής €1',desc:'ματς που διαλέγει ο μαθητής (μαθαίνει από τα δικά μας αποτελέσματα), value ≥5%'},fl(C.filter(c=>c.ps!=null&&c.ps*c.odd-1>=0.05)))];
  const act=C.length?C.filter(c=>c.res==='W').length/C.length:null;
  return{start:meta.start12,end:z.end,open:z.open,bank:+z.bank.toFixed(2),wins:B.filter(b=>b.res==='W').length,losses:B.filter(b=>b.res==='L').length,pending:B.filter(b=>!b.res).length,staked:+st.toFixed(2),bets:B.slice(-200),strats,
    train:z.tr||null,learn:z.lm||null,cand:{n:C.length,act:act==null?null:+act.toFixed(3),pm:C.length?+(C.reduce((s,c)=>s+c.p,0)/C.length).toFixed(3):null,bm:br(C,c=>c.p),bk:br(C,c=>Math.min(0.99,0.93/c.odd))}}}
