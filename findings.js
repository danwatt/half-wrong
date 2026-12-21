// The site’s findings: every number the claims table on the home page states, computed from the data with the same
// rules the pages use (laid out on model/). Reads HIST (data.js) and FUNDS (explainer-4/funds.js).
// Nothing here is typed in by hand except the book’s own figures.
//
// In a page: load data.js, explainer-4/funds.js, then this file. Any element with data-f="key" gets the finding’s
// text. The text typed in the page stays as the fallback; when it no longer matches, the page shows the computed value
// and the console says which one drifted.
// In Node: `node findings-check.js` prints every finding and lists every data-f in the site that has drifted.
(function (root) {
  "use strict";
  const H = root.HIST, F = root.FUNDS, T = F.funds.map((f) => f.ticker);
  const LAST = H.last, Y0 = 1926, BOOK = 2003; // the book came out in September 2003: stretches ending by 2002 are "before"
  const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  const infl = (y) => H.infl[y - H.first];
  const SP = { key: "sp", first: Y0, r: (y) => H.stocks[y - H.first] };
  const VF = { key: "vf", first: F.first, r: (y) => F.compare.SP[y - F.first] };
  const FOUR = { key: "four", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length };
  const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

  // ---------- formats, as the home page writes them
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
  const share = (k, n) => Math.round((100 * k) / n) + "%";
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const mill = (v, d = 2) => "$" + (v / 1e6).toFixed(d) + " million";
  const of = (k, n) => `${k} of ${n}`;
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

  const out = {}, raw = {};
  const put = (key, text, value) => { out[key] = String(text); raw[key] = value; };

  // ---------- inflation: compounded over each stretch (inflation/)
  const inflRate = (a, b) => Math.pow(range(a, b).reduce((p, y) => p * (1 + infl(y)), 1), 1 / (b - a + 1)) - 1;
  put("infl.before", pct(inflRate(Y0, BOOK - 1)), inflRate(Y0, BOOK - 1));
  put("infl.seventies", pct(inflRate(1973, BOOK - 1)), inflRate(1973, BOOK - 1));
  put("infl.since", pct(inflRate(BOOK, LAST)), inflRate(BOOK, LAST));
  put("infl.century", pct(inflRate(Y0, LAST)), inflRate(Y0, LAST));
  put("infl.aboveSince", list(range(BOOK, LAST).filter((y) => infl(y) > 0.04)));
  {
    const yrs = range(Y0, LAST), above = yrs.filter((y) => infl(y) > 0.04).length, q = above / yrs.length;
    put("infl.aboveShare", q > 0.2 && q < 0.3 ? "A quarter" : share(above, yrs.length), q);
    for (const n of [30, 40]) {
      const w = range(Y0 + n - 1, LAST).map((end) => ({ end, v: inflRate(end - n + 1, end) })), up = w.filter((o) => o.v > 0.04);
      put(`infl.above${n}`, of(up.length, w.length));
      put(`infl.lastAboveEnd${n}`, Math.max(...up.map((o) => o.end)));
    }
  }

  // ---------- 12% a year: $10,000 against every real 30 and 40-year stretch (twelve/). The S&P 500 runs from 1928 here,
  // the start of Damodaran’s yearly series; the funds from 1977.
  const grow = (s, a, n) => range(a, a + n - 1).reduce((g, y) => g * (1 + s.r(y)), 1);
  for (const n of [30, 40]) {
    const target = 1e4 * Math.pow(1.12, n);
    put(`twelve.target${n}`, money(target), target);
    put(`twelve.half${n}`, money(target / 2), target / 2);
    const tally = (s, from, a, b) => {
      const st = range(Math.max(from, a), b - n + 1).filter((y) => y + n - 1 >= a + n - 1);
      const g = st.map((y) => 1e4 * grow(s, y, n)), hit = g.filter((v) => v >= target).length, half = g.filter((v) => v >= target / 2).length;
      return { n: st.length, hit, half };
    };
    const before = tally(SP, 1928, 1928, BOOK - 1), after = (s) => { const st = range(Math.max(s.first, BOOK - n + 1), LAST - n + 1); const g = st.map((y) => 1e4 * grow(s, y, n)); return { n: st.length, hit: g.filter((v) => v >= target).length, half: g.filter((v) => v >= target / 2).length }; };
    const sp = after(SP), four = after(FOUR);
    put(`twelve.before${n}.hit`, of(before.hit, before.n)); put(`twelve.before${n}.hitShare`, share(before.hit, before.n));
    put(`twelve.before${n}.half`, of(before.half, before.n)); put(`twelve.before${n}.halfShare`, share(before.half, before.n));
    put(`twelve.after${n}.hit`, of(sp.hit, sp.n)); put(`twelve.after${n}.hitShare`, share(sp.hit, sp.n));
    put(`twelve.after${n}.half`, of(sp.half, sp.n)); put(`twelve.after${n}.halfShare`, share(sp.half, sp.n));
    put(`twelve.four${n}.hit`, of(four.hit, four.n)); put(`twelve.four${n}.hitShare`, share(four.hit, four.n));
    put(`twelve.four${n}.allHalf`, four.half === four.n ? "all" : of(four.half, four.n));
    // the typical stretch: the middle one by what $10,000 became, every stretch in the record
    const cagr = (s, from) => range(from, LAST - n + 1).map((y) => Math.pow(grow(s, y, n), 1 / n) - 1);
    put(`twelve.median${n}`, pct(median(cagr(SP, 1928))), median(cagr(SP, 1928)));
    put(`twelve.fourMedian${n}`, pct(median(cagr(FOUR, F.first))), median(cagr(FOUR, F.first)));
  }

  // ---------- retirements: $500,000, $40,000 the first year in checks at the end of each month, each year’s return
  // spread evenly over its months, raised each January by the past year’s inflation (eight/)
  function retire(s, st, len) {
    let B = 5e5, W = 4e4, P = 1;
    for (let y = st; y < st + len; y++) {
      const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) return { st, outcome: "out", year: y - st + 1 }; B -= W / 12; }
      P *= 1 + infl(y); W *= 1 + infl(y);
    }
    return { st, outcome: B / P >= 5e5 ? "kept" : "shrank" };
  }
  const finished = (s, len, a, b) => range(Math.max(s.first, a - len + 1), b - len + 1).map((st) => retire(s, st, len));
  const count = (rs, o) => rs.filter((r) => r.outcome === o).length;
  for (const len of [30, 40]) {
    const rs = finished(SP, len, Y0 + len - 1, BOOK - 1);
    put(`ret.before${len}.n`, rs.length); put(`ret.before${len}.kept`, count(rs, "kept")); put(`ret.before${len}.out`, count(rs, "out"));
    put(`ret.before${len}.lasted`, rs.length - count(rs, "out"));
    if (len === 30) {
      const outs = rs.filter((r) => r.outcome === "out"), first = outs.reduce((a, r) => (r.year < a.year ? r : a));
      put("ret.before30.typicalYear", median(outs.map((r) => r.year))); put("ret.before30.earliestYear", first.year); put("ret.before30.earliestStart", first.st);
    }
  }
  for (const s of [SP, VF, FOUR]) {
    const rs = finished(s, 30, BOOK, LAST), k = `ret.after30.${s.key}`;
    put(`${k}.n`, rs.length); put(`${k}.kept`, count(rs, "kept")); put(`${k}.out`, count(rs, "out"));
    put(`${k}.lasted`, rs.length - count(rs, "out") === rs.length ? "all " + rs.length : of(rs.length - count(rs, "out"), rs.length));
    put(`${k}.keptOf`, count(rs, "kept") === rs.length ? "all " + rs.length : of(count(rs, "kept"), rs.length));
  }
  {
    // the same S&P 500 years as the funds' record (began 1977 to 1996), and every finished one back to 1926
    const sp77 = range(F.first, LAST - 29).map((st) => retire(SP, st, 30)), all = finished(SP, 30, Y0 + 29, LAST);
    put("ret.after30.sp77.kept", count(sp77, "kept"));
    put("ret.all30.sp.n", all.length); put("ret.all30.sp.kept", count(all, "kept")); put("ret.all30.sp.out", count(all, "out"));
  }
  {
    // right after the book: every 30-year retirement from 2004 to 2008, on all three, ran out; in which year
    const rs = [SP, VF, FOUR].flatMap((s) => range(2004, 2008).map((st) => retire(s, st, 30)));
    put("ret.after.0408.allOut", rs.every((r) => r.outcome === "out") ? "yes" : "no");
    const yrs = rs.filter((r) => r.outcome === "out").map((r) => r.year);
    put("ret.after.0408.years", `${Math.min(...yrs)} to ${Math.max(...yrs)}`);
  }

  // ---------- the perfect world: exactly 12% and 4% a year, checks at the end of each month (year-one/)
  {
    const m = Math.pow(1.12, 1 / 12) - 1, fac = (Math.pow(1 + m, 12) - 1) / (12 * m);
    put("ideal.safe", pct(0.08 / fac, 2), 0.08 / fac);
    let B = 5e5, W = 4e4, y = 0;
    while (B > 0 && y < 200) { y++; for (let k = 0; k < 12; k++) B = B * (1 + m) - W / 12; W *= 1.04; }
    put("ideal.gone", y);
  }

  // ---------- saving $625 a month for 40 years, at the start of each month (half-wrong/)
  {
    const BOOK_SUM = 7588545, D = 625, N = 480;
    const fv = (mo) => (D * (Math.pow(1 + mo, N) - 1) / mo) * (1 + mo);
    put("save.steady12", mill(fv(Math.pow(1.12, 1 / 12) - 1), 1).replace(".0 ", " "), fv(Math.pow(1.12, 1 / 12) - 1));
    put("save.monthly1", mill(fv(0.01)), fv(0.01));
    put("save.monthly1End", mill(fv(0.01) / 1.01), fv(0.01) / 1.01); // each deposit at the end of its month, as in Ramsey’s calculator
    let lo = 0.005, hi = 0.02; for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; fv(mid) < BOOK_SUM ? (lo = mid) : (hi = mid); }
    put("save.bookRate", pct(Math.pow(1 + (lo + hi) / 2, 12) - 1, 2), Math.pow(1 + (lo + hi) / 2, 12) - 1);
    const save = (s, st) => { let B = 0, P = 1; for (let y = st; y < st + 40; y++) { const mo = Math.pow(1 + s.r(y), 1 / 12) - 1; for (let j = 0; j < 12; j++) B = (B + D) * (1 + mo); P *= 1 + infl(y); } return { st, B, real: B / P }; };
    const runs = (s, a, b) => range(Math.max(s.first, a - 39), b - 39).map((st) => save(s, st));
    const realRange = (rs) => { const r = rs.map((o) => o.real); return `${mill(Math.min(...r), 2).replace(" million", "")} to ${mill(Math.max(...r), 1).replace(" million", "")} million`; };
    const before = runs(SP, Y0 + 39, BOOK - 1), after = runs(SP, BOOK, LAST), all = runs(SP, Y0 + 39, LAST);
    const hit = (rs) => rs.filter((o) => o.B >= BOOK_SUM), four = (rs) => rs.filter((o) => o.B >= 4e6).length;
    put("save.before.n", before.length); put("save.before.hit", hit(before).length); put("save.before.hitYears", list(hit(before).map((o) => o.st)));
    put("save.before.four", four(before)); put("save.before.real", realRange(before));
    put("save.after.n", after.length); put("save.after.hit", hit(after).length ? hit(after).length : "None"); put("save.after.four", four(after)); 
    const f = runs(FOUR, BOOK, LAST), v = runs(VF, BOOK, LAST);
    put("save.after.real", realRange([...after, ...f, ...v])); // every 40-year saver who finished after the book, on all three
    put("save.after.fourFunds", of(four(f), f.length)); put("save.after.vf", of(four(v), v.length));
    put("save.all.hit", of(hit(all).length, all.length));
  }

  // ---------- stretches: how many there are, and how many had ended when the book came out (stretches/)
  for (const n of [20, 30, 40]) for (const [k, first] of [["sp", Y0], ["sp28", 1928], ["funds", F.first]]) {
    const ends = range(first + n - 1, LAST), before = ends.filter((y) => y < BOOK).length;
    put(`str.${k}${n}.n`, ends.length); put(`str.${k}${n}.before`, before || "None", before); put(`str.${k}${n}.after`, ends.length - before);
  }

  // ---------- what a dollar buys: how many times over prices rose in a stretch, and one saver in both kinds of dollars
  // (after-inflation/)
  {
    const px = (a, b) => range(a, b).reduce((p, y) => p * (1 + infl(y)), 1), usd = (v) => "$" + v.toFixed(2);
    const buys = (f) => money(Math.round(1e6 / f / 1000) * 1000);
    for (const n of [30, 40]) {
      const w = range(Y0, LAST - n + 1).map((st) => ({ st, f: px(st, st + n - 1) })).sort((a, b) => a.f - b.f);
      for (const [k, o] of [["least", w[0]], ["last", { st: LAST - n + 1, f: px(LAST - n + 1, LAST) }], ["most", w[w.length - 1]]]) {
        put(`px.${n}.${k}.years`, `${o.st}–${o.st + n - 1}`); put(`px.${n}.${k}`, usd(o.f), o.f); put(`px.${n}.${k}.buys`, buys(o.f));
      }
      put(`px.${n}.book`, usd(1.04 ** n)); put(`px.${n}.book.buys`, buys(1.04 ** n));
    }
    const st = LAST - 39; let B = 0, P = 1, put_in = 0, lastJan = 1;
    for (let y = st; y <= LAST; y++) {
      const m = Math.pow(1 + SP.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) B = (B + 625) * (1 + m);
      put_in += 7500 / P; lastJan = P; P *= 1 + infl(y);
    }
    put("px.saver.start", st); put("px.saver.plain", mill(B), B); put("px.saver.real", mill(B / P), B / P);
    put("px.saver.lastDeposit", money(625 / lastJan)); put("px.saver.putIn", money(Math.round(put_in / 1000) * 1000));
    put("px.bookSum", mill(7588545 / 1.04 ** 40));
  }

  const FINDINGS = { text: out, value: raw, LAST };
  // fill the page: data-f="key" gets the finding; the typed text is the fallback
  if (typeof document !== "undefined") {
    const fill = () => document.querySelectorAll("[data-f]").forEach((el) => {
      const k = el.dataset.f;
      if (!(k in out)) { console.warn(`findings.js: no finding "${k}"`); return; }
      if (el.textContent !== out[k]) { console.warn(`findings.js: "${k}" was typed as "${el.textContent}", now "${out[k]}"`); el.textContent = out[k]; }
    });
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fill) : fill();
  }
  if (typeof module !== "undefined") module.exports = FINDINGS; else root.FINDINGS = FINDINGS;
})(typeof window !== "undefined" ? window : globalThis);
