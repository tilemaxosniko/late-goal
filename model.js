// Late goal model: per-minute Poisson intensity with score-state, red cards, live xG and team late tendencies.
// Calibrated so an average match has ~27% of goals after 75' and ~43% chance of a goal after 80'.
(function (g) {
  const ST1 = 2;
  function weights(st2) {
    const w = [];
    for (let m = 1; m <= 45 + ST1; m++) w.push({ m: Math.min(m, 45), h: 1, w: m <= 45 ? 0.78 + 0.30 * m / 45 : 1.1 });
    for (let s = 1; s <= 45 + st2; s++) w.push({ m: 45 + Math.min(s, 45), s, h: 2, w: s <= 45 ? 0.95 + 0.45 * s / 45 : 1.4 });
    return w;
  }
  const W6 = weights(6);
  const NORM = W6.reduce((a, b) => a + b.w, 0);
  const BASE_SHARE = W6.filter(x => x.m > 75).reduce((a, b) => a + b.w, 0) / NORM;
  function scoreMult(d) {
    if (d === 0) return [1, 1];
    if (d === -1) return [1.15, 0.92];
    if (d === 1) return [0.92, 1.15];
    return d < 0 ? [1.0, 0.95] : [0.95, 1.0];
  }
  // o: {lH,lA,lateH,lateA,minute,half,d0,rh,ra,xh,xa,st2,thr}
  function compute(o) {
    const st2 = o.st2 == null ? 6 : o.st2, W = weights(st2), thr = o.thr || 80;
    const M = o.minute || 0;
    let start = 0;
    if (M > 0) {
      if (o.half === 1 || (M <= 45 && o.half !== 2)) start = Math.min(M, 45 + ST1);
      else { const s2 = 45 + ST1; start = s2 + Math.min(M - 45, 45 + st2); }
      start = Math.max(0, Math.min(W.length, start));
    }
    const lateH = o.lateH || 1, lateA = o.lateA || 1;
    const base = W.map(x => ({ h: o.lH * x.w / NORM * (x.m > 75 ? lateH : 1), a: o.lA * x.w / NORM * (x.m > 75 ? lateA : 1) }));
    let rH = 1, rA = 1;
    if (start > 0) {
      let pH = 0, pA = 0; for (let i = 0; i < start; i++) { pH += base[i].h; pA += base[i].a; }
      // v516: the live xG correction is off. On 11,224 recorder moments (8-23/12) it made the forecast worse in every part of the match
      // and in all three time blocks (Brier .1503 with it, .1431 without; where it cut the chance to 59% the goal came in 76%).
      // v634: o.xgc switches it on again, only for the mark of the strong 80' signs (realIdx(fx,1) in index.html).
      if (o.xgc) {
        if (isFinite(o.xh) && o.xh !== null && pH > 0) rH = (o.xh + pH) / (2 * pH);
        if (isFinite(o.xa) && o.xa !== null && pA > 0) rA = (o.xa + pA) / (2 * pA);
      }
    }
    const rh = o.rh || 0, ra = o.ra || 0;
    const redH = Math.pow(0.7, rh) * Math.pow(1.3, ra), redA = Math.pow(0.7, ra) * Math.pow(1.3, rh);
    const inWin = o.all ? (() => true) : o.h1 ? (x => x.h === 1 && x.m > (o.h1from || 0) && x.m <= (o.h1to || 45)) : x => thr >= 90 ? (x.h === 2 && x.s > 45) : (x.h === 2 && x.m > thr);
    let P = new Map([[(o.d0 || 0) + '|0|0', 1]]), xgWin = 0;
    for (let i = start; i < W.length; i++) {
      const b = base[i], win = inWin(W[i]), Q = new Map();
      const add = (k, v) => Q.set(k, (Q.get(k) || 0) + v);
      for (const [k, p] of P) {
        const [d, hf, af] = k.split('|').map(Number);
        const sm = scoreMult(Math.max(-2, Math.min(2, d)));
        const cm = win && o.cal && !o.all && !o.h1 ? (o.cal[Math.min(2, Math.abs(d))] || 1) : 1;
        const wh = win ? (o.wh || 1) : 1, wa = win ? (o.wa || 1) : 1;
        const h = b.h * rH * redH * sm[0] * cm * wh * (o.mh || 1), a = b.a * rA * redA * sm[1] * cm * wa * (o.ma || 1);
        if (win) xgWin += p * (h + a);
        const pg = 1 - Math.exp(-(h + a));
        add(k, p * (1 - pg));
        add((d + 1) + '|' + (win ? 1 : hf) + '|' + af, p * pg * h / (h + a));
        add((d - 1) + '|' + hf + '|' + (win ? 1 : af), p * pg * a / (h + a));
      }
      P = Q;
    }
    let any = 0, ph = 0, pa = 0;
    for (const [k, p] of P) { const [, hf, af] = k.split('|').map(Number); if (hf || af) any += p; if (hf) ph += p; if (af) pa += p; }
    return { any, ph, pa, xgWin };
  }
  g.LateModel = { compute, BASE_SHARE };
})(typeof window !== 'undefined' ? window : globalThis);
