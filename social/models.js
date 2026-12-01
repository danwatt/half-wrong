// Every number on the social cards, computed from the same data and the same rules as ../half-wrong/.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). Nothing here is typed in by hand except the
// book's own figures (12%, 4%, 8%, $500,000, $40,000, $625 a month, $7,588,545).
// Runs in the browser (window.MODELS) and in Node (module.exports) so check.js can print every figure.
(function (root) {
  "use strict";
  const H = root.HIST, F = root.FUNDS, T = F.funds.map((f) => f.ticker);
  const LAST = H.last, Y0 = 1926, FROM = F.first;
  const BOOK = { ret: 0.12, infl: 0.04, draw: 0.08, start: 5e5, first: 4e4, monthly: 625, years: 40, sum: 7588545, year: 2003 };

  const infl = (y) => H.infl[y - H.first];
  const SERIES = {
    sp: { key: "sp", name: "S&P 500", long: "S&P 500 index, dividends reinvested, no costs", first: Y0, r: (y) => H.stocks[y - H.first] },
    vf: { key: "vf", name: "VFINX", long: "Vanguard 500 Index Fund, after its costs", first: F.first, r: (y) => F.compare.SP[y - F.first] },
    four: { key: "four", name: "Ramsey's four funds", long: "his four American Funds, 25% each", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
  };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // ---------- inflation
  const inflRate = (a, b) => Math.pow(range(a, b).reduce((p, y) => p * (1 + infl(y)), 1), 1 / (b - a + 1)) - 1;
  const inflation = {
    years: range(Y0, LAST).map((y) => ({ y, v: infl(y), roll: y - 9 >= Y0 ? inflRate(y - 9, y) : null })),
    century: inflRate(Y0, LAST), before: inflRate(Y0, BOOK.year - 1), since: inflRate(BOOK.year, LAST), seventies: inflRate(1973, BOOK.year - 1),
    above: range(Y0, LAST).filter((y) => infl(y) > BOOK.infl),
    aboveSince: range(BOOK.year, LAST).filter((y) => infl(y) > BOOK.infl),
    // every 5, 10, 30 and 40-year stretch since 1926, placed at the year it ends
    roll: Object.fromEntries([5, 10, 30, 40].map((n) => [n, range(Y0 + n - 1, LAST).map((end) => ({ start: end - n + 1, end, v: inflRate(end - n + 1, end) }))])),
  };

  // ---------- returns: simple average against compounded
  function stretch(s, a, b) {
    const r = range(a, b).map(s.r), g = r.reduce((p, v) => p * (1 + v), 1);
    return { a, b, n: r.length, avg: r.reduce((t, v) => t + v, 0) / r.length, cagr: Math.pow(g, 1 / r.length) - 1, grow: g };
  }
  // every w-year window of a series starting at or after `from`, placed at the year it ends
  const windows = (s, w, from) => range(Math.max(s.first, from), LAST - w + 1).map((a) => stretch(s, a, a + w - 1));
  const hits = (list) => list.filter((o) => o.cagr >= BOOK.ret).length;
  const returns = {
    spBefore: stretch(SERIES.sp, Y0, BOOK.year - 1), spSince: stretch(SERIES.sp, BOOK.year, LAST),
    fourBefore: stretch(SERIES.four, FROM, BOOK.year - 1), fourSince: stretch(SERIES.four, BOOK.year, LAST),
    sp30: windows(SERIES.sp, 30, Y0), sp30sinceFrom: windows(SERIES.sp, 30, FROM), four30: windows(SERIES.four, 30, FROM), vf30: windows(SERIES.vf, 30, FROM),
  };
  returns.sp30hits = hits(returns.sp30); returns.sp30sinceFromhits = hits(returns.sp30sinceFrom); returns.four30hits = hits(returns.four30); returns.vf30hits = hits(returns.vf30);
  returns.sp30avgHits = returns.sp30.filter((o) => o.avg >= BOOK.ret).length;
  // $10,000 from 1926 through 2002: at what it compounded, and at a steady simple average
  returns.tenK = { actual: 1e4 * returns.spBefore.grow, atAvg: 1e4 * Math.pow(1 + returns.spBefore.avg, returns.spBefore.n) };

  // ---------- the perfect world: 12% and 4% every year, $40,000 from $500,000 raised 4% each January
  const m12 = Math.pow(1.12, 1 / 12) - 1;
  const FAC = ((1 + m12) * (Math.pow(1 + m12, 12) - 1)) / (12 * m12); // a dollar paid monthly misses this much growth
  const monthlyStep = (B, W) => { for (let k = 0; k < 12; k++) B = (B - W / 12) * (1 + m12); return B; };
  function perfect(first, step, limit = 150) {
    let B = BOOK.start, W = first, gone = null; const bal = [B], real = [B];
    for (let y = 1; y <= limit && gone == null; y++) {
      B = step(B, W); if (B <= 0) { gone = y; B = 0; }
      bal.push(B); real.push(B / Math.pow(1 + BOOK.infl, y)); W *= 1 + BOOK.infl;
    }
    return { first, bal, real, gone };
  }
  const timing = {
    safeRate: BOOK.draw / FAC,
    monthly: perfect(BOOK.first, monthlyStep),
    jan1: perfect(BOOK.first, (B, W) => (B - W) * 1.12),
    safe: perfect((BOOK.draw / FAC) * BOOK.start, monthlyStep),
    needFor40k: BOOK.first / (BOOK.draw / FAC),
    firstYearGrowth: null,
  };
  timing.firstYearGrowth = monthlyStep(BOOK.start, BOOK.first) / BOOK.start - 1; // about 3.5%, not 4%

  // ---------- breakouts of the perfect world
  // Everything in it scales by 1.04 a year, so a plan keeps up forever exactly when year one ends at $520,000.
  // A payment made `t` of a year before December 31 would have grown 1.12^t by then; the "factor" is the average over
  // the year's payments, and the most you can spend is 8% ÷ factor. (12% − 4% = 8% is exact for a December 31 draw.)
  const TIMINGS = [
    { key: "dec", name: "All on December 31", short: "Dec 31", times: [0] },
    { key: "month", name: "Monthly", short: "Monthly", times: range(1, 12).map((k) => (13 - k) / 12) },
    { key: "quarter", name: "Quarterly", short: "Quarterly", times: [1, 0.75, 0.5, 0.25] },
    { key: "jan", name: "All on January 1", short: "Jan 1", times: [1] },
  ];
  const need = BOOK.start * (1 + BOOK.infl);
  TIMINGS.forEach((t) => {
    t.factor = t.times.reduce((a, s) => a + Math.pow(1.12, s), 0) / t.times.length;
    t.safeRate = BOOK.draw / t.factor;
    t.end1 = BOOK.start * 1.12 - BOOK.first * t.factor; // after year one with the book's $40,000
    t.startNeeded = BOOK.start * t.factor; // to take $40,000 this way and still end the year up 4%
    // the path through year one at month ends, with drops where payments leave
    const pts = [[0, BOOK.start]]; let B = BOOK.start;
    for (let k = 0; k < 12; k++) {
      const pay = t.times.filter((s) => Math.abs(s - (12 - k) / 12) < 1e-9).length * BOOK.first / t.times.length;
      if (pay) { B -= pay; pts.push([k, B]); }
      B *= 1 + m12; pts.push([k + 1, B]);
    }
    if (t.key === "dec") { t.before = B; B -= BOOK.first; pts.push([12, B]); }
    t.path = pts;
    // how long the book's 8% lasts this way, raised 4% a year
    const step = (Bal, W) => { let b = Bal; for (let k = 0; k < 12; k++) { b -= t.times.filter((s) => Math.abs(s - (12 - k) / 12) < 1e-9).length * W / t.times.length; b *= 1 + m12; } return t.key === "dec" ? b - W : b; };
    t.gone = perfect(BOOK.first, step).gone;
  });
  // months' payments: what each would have grown to by December (the bars behind the 1.0639)
  const months = range(1, 12).map((k) => Math.pow(1 + m12, 13 - k) - 1);
  // what it would take for the book's $40,000 a year, paid monthly, to keep up in the perfect world: one change at a time
  const monthlyFac = (r) => { const m = Math.pow(1 + r, 1 / 12) - 1; return ((1 + m) * (Math.pow(1 + m, 12) - 1)) / (12 * m); };
  let lo = 0.12, hi = 0.14; // the return at which 1 + r − 8% × factor(r) = 1.04
  for (let k = 0; k < 80; k++) { const r = (lo + hi) / 2; 1 + r - BOOK.draw * monthlyFac(r) > 1 + BOOK.infl ? (hi = r) : (lo = r); }
  const raise = 0.12 - BOOK.draw * FAC; // the yearly raise the balance can carry with 12% and monthly $40,000
  const takes = {
    spend: (BOOK.draw / FAC) * BOOK.start, // spend less
    start: BOOK.start * FAC, // start with more
    ret: (lo + hi) / 2, // earn more
    raise, // raise the check less, and fall behind prices
    behind30: Math.pow((1 + raise) / (1 + BOOK.infl), 29), // the year-30 check in year-one dollars
    oneMonth: Math.pow(1.01, 12) - 1, // "1% a month", the book's 12% read as a monthly rate
  };
  Object.assign(timing, { TIMINGS, need, months, FAC, takes, m12 });

  // ---------- same years, different order: the book's $500,000 and $40,000 (8%), paid in equal monthly amounts at the
  // start of each month, over five made-up years averaging 12%. Each year's return is spread evenly over its months, as
  // everywhere else here; the balance is kept at each year end.
  const GOOD = [0.4, 0.25, 0.1, 0, -0.15];
  const order = (r, perYear) => r.reduce((bal, x) => {
    const m = Math.pow(1 + x, 1 / 12) - 1; let B = bal[bal.length - 1];
    for (let k = 0; k < 12; k++) B = (B - perYear / 12) * (1 + m);
    bal.push(B); return bal;
  }, [BOOK.start]);
  const sequence = { good: GOOD, bad: [...GOOD].reverse(), draw: BOOK.first };
  sequence.goodOut = order(sequence.good, BOOK.first); sequence.badOut = order(sequence.bad, BOOK.first);
  sequence.goodNone = order(sequence.good, 0); sequence.badNone = order(sequence.bad, 0);

  // ---------- real retirees: $40,000 a year paid monthly, raised each January by the past year's inflation
  const LAST_START = 2019; // the grid runs through retirements begun in the 2010s
  function retire(s, st, len, W0 = BOOK.first) {
    let B = BOOK.start, W = W0, P = 1, gone = null; const path = [{ y: st - 1, B, need: B, real: B }];
    const partial = st + len - 1 > LAST, run = Math.min(len, LAST - st + 1);
    for (let k = 0; k < run && !gone; k++) {
      const y = st + k, m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { if (B < W / 12) { B = 0; gone = y; break; } B = (B - W / 12) * (1 + m); }
      P *= 1 + infl(y); W *= 1 + infl(y);
      path.push({ y, B, need: BOOK.start * P, real: B / P });
    }
    const real = B / P;
    return { s: s.key, st, len, partial, gone, B, real, path, outcome: gone ? "out" : real >= BOOK.start ? "kept" : "shrank" };
  }
  const all = (s, len, from) => range(Math.max(s.first, from), LAST_START).map((st) => retire(s, st, len));
  const tally = (list) => {
    const done = list.filter((o) => !o.partial), open = list.filter((o) => o.partial), c = (l, k) => l.filter((o) => o.outcome === k).length;
    return { n: done.length, kept: c(done, "kept"), shrank: c(done, "shrank"), out: c(done, "out"), open: open.length, openOut: c(open, "out"), openKept: c(open, "kept"), openShrank: c(open, "shrank") };
  };
  const real = { sp30: all(SERIES.sp, 30, Y0), four30: all(SERIES.four, 30, FROM), vf30: all(SERIES.vf, 30, FROM) };
  real.sp30t = tally(real.sp30); real.four30t = tally(real.four30); real.vf30t = tally(real.vf30);
  // over before the book came out (all 30 years ended by 2002) against still underway in 2003
  real.bookLast = BOOK.year - 1 - 29; // the last first year whose 30 years were over by the end of 2002
  // retirements begun 1997–2010, not yet 30 years old at the end of the data: already out, or ahead or behind so far
  real.openTo = 2019; real.sp30open = tally(real.sp30.filter((o) => o.partial && o.st <= real.openTo));
  real.sp30before = tally(real.sp30.filter((o) => o.st <= real.bookLast)); real.sp30after = tally(real.sp30.filter((o) => o.st > real.bookLast && !o.partial));
  // retired in the five years after the book, any length, any of the three
  real.afterBook = ["four", "sp", "vf"].map((k) => ({ s: k, list: range(2004, 2008).map((st) => retire(SERIES[k], st, 30)) }));
  real.afterBookAny = [20, 25, 30].flatMap((len) => ["four", "sp", "vf"].flatMap((k) => range(2004, 2008).map((st) => retire(SERIES[k], st, len))));
  real.after2009 = [20, 25, 30].flatMap((len) => ["four", "sp", "vf"].flatMap((k) => range(2009, 2013).map((st) => retire(SERIES[k], st, len))));

  // ---------- saving $625 a month for 40 years
  function save(s, st) {
    let B = 0, P = 1;
    for (let y = st; y < st + BOOK.years; y++) {
      const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) B = (B + BOOK.monthly) * (1 + m);
      P *= 1 + infl(y);
    }
    return { s: s.key, st, end: st + BOOK.years - 1, B, real: B / P };
  }
  const steady = (() => { let B = 0; const m = Math.pow(1.12, 1 / 12) - 1; for (let i = 0; i < BOOK.years * 12; i++) B = (B + BOOK.monthly) * (1 + m); return B; })();
  const saving = { put: BOOK.monthly * 12 * BOOK.years, steady, half: 4e6, sixth: BOOK.sum / 6 };
  ["four", "sp", "vf"].forEach((k) => { saving[k] = range(Math.max(SERIES[k].first, FROM), LAST - BOOK.years + 1).map((st) => save(SERIES[k], st)); });
  saving.spEarly = range(Y0, FROM - 1).map((st) => save(SERIES.sp, st));
  const allSaves = [...saving.four, ...saving.sp, ...saving.vf];
  saving.realLo = Math.min(...allSaves.map((o) => o.real)); saving.realHi = Math.max(...allSaves.map((o) => o.real));
  saving.nomLo = Math.min(...allSaves.map((o) => o.B)); saving.nomHi = Math.max(...allSaves.map((o) => o.B));

  const MODELS = { BOOK, LAST, Y0, FROM, SERIES, T, inflation, returns, timing, sequence, real, saving, retire, stretch };
  if (typeof module !== "undefined") module.exports = MODELS; else root.MODELS = MODELS;
})(typeof window !== "undefined" ? window : globalThis);
