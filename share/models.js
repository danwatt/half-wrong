// The numbers behind the share cards. The same models as ../half-wrong/*.js (inflation, returns, saving, spending,
// real retirements, sequence of returns), pulled out of their pages as plain functions so the cards and a node
// check run the same code. Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// In a browser it sets window.SHARE; in node: global.window = {}; require data.js, funds.js, then this file.
(function () {
  "use strict";
  const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
  const LAST = H.last, Y0 = 1926, BOOK_YEAR = 2003;
  const infl = (y) => H.infl[y - H.first];
  const spx = (y) => H.stocks[y - H.first];
  const four = (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length;
  const vfinx = (y) => F.compare.SP[y - F.first];
  const SERIES = {
    sp: { key: "sp", name: "S&P 500 index", first: Y0, r: spx },
    four: { key: "four", name: "Ramsey's four funds", first: F.first, r: four },
    vf: { key: "vf", name: "VFINX", first: F.first, r: vfinx },
  };
  const cagr = (rs) => Math.pow(rs.reduce((p, v) => p * (1 + v), 1), 1 / rs.length) - 1;
  const avg = (rs) => rs.reduce((t, v) => t + v, 0) / rs.length;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // ---------- inflation, 1926 on: December to December CPI
  function inflation() {
    const years = range(Y0, LAST), v = years.map(infl);
    return {
      years, v, above: v.filter((x) => x > 0.04).length, count: years.length,
      century: cagr(v), beforeBook: cagr(range(Y0, BOOK_YEAR - 1).map(infl)), sinceBook: cagr(range(BOOK_YEAR, LAST).map(infl)),
      thirtyBefore: cagr(range(BOOK_YEAR - 30, BOOK_YEAR - 1).map(infl)),
    };
  }

  // ---------- returns: every n-year window, simple average against compounded
  function windows(s, n, from) {
    const out = [];
    for (let a = Math.max(s.first, from || 0); a + n - 1 <= LAST; a++) {
      const rs = range(a, a + n - 1).map(s.r);
      out.push({ y0: a, y1: a + n - 1, avg: avg(rs), cagr: cagr(rs), grow: rs.reduce((p, v) => p * (1 + v), 1) });
    }
    return out;
  }
  const tidy = { returns: [0.3, -0.1, 0.25, 0.03] }; // the page's four-year example
  tidy.balance = tidy.returns.reduce((b, r) => (b.push(b[b.length - 1] * (1 + r)), b), [10000]);
  tidy.avg = avg(tidy.returns); tidy.cagr = cagr(tidy.returns);

  // ---------- saving: $625 a month for 40 years, deposits at the start of each month
  const GOALS = { book: 7588545, half: 4e6, sixth: 7588545 / 6 };
  function save(s, st, raise) {
    let B = 0, P = 1, D = 625, put = 0;
    for (let y = st; y < st + 40; y++) {
      const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { B = (B + D) * (1 + m); put += D; }
      P *= 1 + infl(y);
      if (raise) D *= 1.04;
    }
    return { st, end: st + 39, B, real: B / P, put };
  }
  const savers = (s, raise, from) => range(Math.max(s.first, from || 0), LAST - 39).map((st) => save(s, st, raise));
  // a steady 12% a year, $625 a month, 40 years
  const steady12 = (() => { const m = Math.pow(1.12, 1 / 12) - 1; let B = 0; for (let i = 0; i < 480; i++) B = (B + 625) * (1 + m); return B; })();

  // ---------- spending: Ramsey's steady world, $500,000 and $40,000 raised 4% each January
  const START = 5e5, m12 = Math.pow(1.12, 1 / 12) - 1;
  const FAC = ((1 + m12) * (Math.pow(1 + m12, 12) - 1)) / (12 * m12);
  const monthly = (B, W) => { for (let k = 0; k < 12; k++) B = (B - W / 12) * (1 + m12); return B; };
  function steadyWorld(first, step, years) {
    let B = START, W = first;
    const bal = [START], real = [START];
    let gone = null;
    for (let y = 1; y <= years; y++) {
      if (gone == null) { B = step(B, W); if (B <= 0) { gone = y; B = 0; } }
      bal.push(B); real.push(B / Math.pow(1.04, y)); W *= 1.04;
    }
    return { first, bal, real, gone };
  }
  const spending = (years) => ({
    jan: steadyWorld(0.08 * START, (B, W) => (B - W) * 1.12, years),
    book: steadyWorld(0.08 * START, monthly, years),
    steel: steadyWorld((0.08 / FAC) * START, monthly, years),
    safe: 0.08 / FAC,
  });

  // ---------- the 8%: what each way of working it out lets you spend, and how long it lasts in the steady world
  function eightMath() {
    const rate = { book: 0.08, real: 1.12 / 1.04 - 1, monthly: 0.08 / FAC, jan: 0.08 / 1.12 };
    const years = 80, mk = (first, step) => steadyWorld(first, step, years);
    const run = {
      book: mk(rate.book * START, monthly), real: mk(rate.real * START, monthly), monthly: mk(rate.monthly * START, monthly),
      jan: mk(rate.jan * START, (B, W) => (B - W) * 1.12),
    };
    const ok = (r) => r.gone == null && r.real[years] >= START - 1;
    return { rate, run, ok, dollars: (k) => rate[k] * START, janBook: steadyWorld(0.08 * START, (B, W) => (B - W) * 1.12, years) };
  }

  // year one only: $500,000 at a steady 12%, $40,000 out, taken four ways. Balance at the end of each month (after that
  // month's growth); payments leave at the start of their period. Ending at $520,000 (the start raised 4%) is what lets 8%
  // be raised 4% and taken again next year.
  function firstYear() {
    const W = 0.08 * START, need = START * 1.04;
    const run = (pay) => { let B = START; const path = [B]; for (let k = 0; k < 12; k++) { B = (B - pay(k)) * (1 + m12); path.push(B); } return path; };
    const cases = [
      { key: "jan", name: "All on January 1", path: run((k) => (k === 0 ? W : 0)) },
      { key: "quarter", name: "Quarterly", path: run((k) => (k % 3 === 0 ? W / 4 : 0)) },
      { key: "month", name: "Monthly", path: run(() => W / 12) },
    ];
    const pre = START * 1.12; // grown a full year untouched
    cases.push({ key: "dec", name: "All on December 31", path: Array.from({ length: 13 }, (_, k) => START * Math.pow(1 + m12, k)), pre });
    cases.forEach((c) => { c.end = c.key === "dec" ? pre - W : c.path[12]; c.short = need - c.end; c.growth = c.end / START - 1; });
    return { W, need, cases, startNeeded: START * FAC };
  }

  // where FAC comes from: a payment at the start of month k (1-12) would have grown (1+m)^(13-k) by December
  function monthlyMiss() {
    const f = range(1, 12).map((k) => Math.pow(1 + m12, 13 - k));
    return { m: m12, f, avg: f.reduce((a, v) => a + v, 0) / 12, check: FAC, check40: 40000 * FAC };
  }

  // ---------- real retirements: $500,000, $40,000 first year drawn monthly, raised each January by last year's inflation
  function retire(s, st, len, W0) {
    let B = START, W = W0 == null ? 0.08 * START : W0, P = 1, gone = null;
    const partial = st + len - 1 > LAST, run = Math.min(len, LAST - st + 1);
    for (let k = 0; k < run; k++) {
      const y = st + k, m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) {
        if (B < W / 12) { B = 0; gone = y; break; }
        B -= W / 12; B *= 1 + m;
      }
      if (gone) break;
      P *= 1 + infl(y); W *= 1 + infl(y);
    }
    const real = B / P;
    return { st, len, partial, gone, B, real, outcome: gone ? "out" : real >= START ? "kept" : "shrank" };
  }
  const retirements = (s, len, last, from) => range(Math.max(s.first, from || 0), last).map((st) => retire(s, st, len));
  const tally = (l) => ({ n: l.length, kept: l.filter((o) => o.outcome === "kept").length, out: l.filter((o) => o.outcome === "out").length, shrank: l.filter((o) => o.outcome === "shrank").length });

  // ---------- the order of returns: $100,000 over five made-up years averaging 12%
  const GOOD = [0.4, 0.25, 0.1, 0, -0.15];
  function order(r, flow) { let B = 1e5; const bal = [B]; r.forEach((x) => { B = (B + flow) * (1 + x); bal.push(B); }); return bal; }

  window.SHARE = { H, F, SERIES, LAST, Y0, BOOK_YEAR, START, GOALS, GOOD, tidy, steady12, FAC,
    inflation, windows, savers, spending, eightMath, firstYear, monthlyMiss, retire, retirements, tally, order, cagr, avg, range, infl };
  if (typeof module !== "undefined") module.exports = window.SHARE;
})();
