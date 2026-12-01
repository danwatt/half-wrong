// Every number on the social cards, computed from the same data and the same rules as ../inflation/, ../averages/
// and ../year-one/. Reads HIST (../data.js). Nothing here is typed in by hand except the book's own figures
// (12%, 4%, 8%, $500,000, $40,000).
// Runs in the browser (window.MODELS) and in Node (module.exports) so check.js can print every figure.
(function (root) {
  "use strict";
  const H = root.HIST;
  const LAST = H.last, Y0 = 1926;
  const BOOK = { ret: 0.12, infl: 0.04, draw: 0.08, start: 5e5, first: 4e4, year: 2003 };

  const infl = (y) => H.infl[y - H.first];
  const SERIES = {
    sp: { key: "sp", name: "S&P 500", long: "S&P 500 index, dividends reinvested, no costs", first: Y0, r: (y) => H.stocks[y - H.first] },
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
  const returns = { spBefore: stretch(SERIES.sp, Y0, BOOK.year - 1), spSince: stretch(SERIES.sp, BOOK.year, LAST) };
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
  Object.assign(timing, { TIMINGS, need, months, FAC, m12 });

  const MODELS = { BOOK, LAST, Y0, SERIES, inflation, returns, timing, stretch };
  if (typeof module !== "undefined") module.exports = MODELS; else root.MODELS = MODELS;
})(typeof window !== "undefined" ? window : globalThis);
