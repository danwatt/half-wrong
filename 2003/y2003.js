// "2003, the year the book came out": the book's 12%, 4% and 8% checked from where a reader stood in 2003.
//   1. the 30 and 40-year stretches that ended 1998 to 2002, the most recent a reader could have checked
//   2. the book's retirement plan through those same years: $500,000, $40,000 the first year, raised 4% a year
//   3. the same plan for retirements that began in January 2003, 2004 and 2005, through the last year of data
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). The retirement model is the one on eight/
// ("What actually happened"), checks at the end of each month, except that each January's raise is the book's 4%
// rather than the past year's actual inflation (as in the Morningstar reports on morningstar/). Actual inflation
// still measures what is left, in dollars of the starting year.
// Drawn with Bluebonnet 1.2: stats() for the tiles, lineChart() for the balances with figureTools(), table() with
// a section per length or per fund, segmented() for the switches.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureTools, lineChart, refLine, span, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker), LAST = H.last;
const START = 5e5, DRAW = 4e4, TARGET = 0.12, BOOK_INFL = 0.04;
const ENDS = [1998, 1999, 2000, 2001, 2002], LENGTHS = [30, 40], AFTER = [2003, 2004, 2005];
const infl = (y) => H.infl[y - H.first];
const SERIES = {
  sp: { name: "S&P 500 index", long: "the S&P 500 index (no costs)", r: (y) => H.stocks[y - H.first],
    source: "S&P 500 total returns and inflation (the December to December change in consumer prices): Aswath Damodaran, NYU Stern." },
  vfinx: { name: "VFINX", long: "VFINX, Vanguard 500 Index Fund", r: (y) => F.compare.SP[y - F.first],
    source: "VFINX total returns at NAV, distributions reinvested (Yahoo Finance); inflation: Aswath Damodaran, NYU Stern." },
  four: { name: "Ramsey’s four funds", long: "Ramsey's four funds, 25% each", r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length,
    source: "The four funds' total returns at NAV, distributions reinvested, before the Class A sales charge (fund filings, Capital Group, Yahoo Finance); inflation: Aswath Damodaran, NYU Stern." },
};
const $ = (s) => document.querySelector(s);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
// short dollars for table cells, $1.2M or $774K, with the exact amount on hover
const short = (v) => (v >= 999500 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v / 1000) + "K");
const exact = (v) => ({ title: money(v) });
const tick = (n) => (!n ? "$0" : n >= 1e6 ? "$" + +(n / 1e6).toFixed(2) + "M" : "$" + Math.round(n / 1000) + "K");

// a stretch of years: the simple average of the yearly returns (the book's way), what the money grew at, and
// the yearly rate of the rise in prices
function stretch(s, a, b) {
  let g = 1, P = 1, sum = 0;
  for (let y = a; y <= b; y++) { g *= 1 + s.r(y); P *= 1 + infl(y); sum += s.r(y); }
  const n = b - a + 1;
  return { avg: sum / n, grew: Math.pow(g, 1 / n) - 1, infl: Math.pow(P, 1 / n) - 1 };
}

// one retirement, as on eight/: $40,000 the first year in twelve checks at the end of each month, the rest growing
// at that year's return spread evenly over its months; each January the check rises 4%, the book's inflation.
// One that hasn't finished runs through the last year of data and is judged as it stands. cpi: true raises the check
// by the past year's actual inflation instead (the rule on eight/), for comparison.
function retire(s, st, len, { cpi = false } = {}) {
  let B = START, W = DRAW, P = 1, paid = 0, gone = null;
  const run = Math.min(len, LAST - st + 1), path = [{ y: st - 1, B: START }];
  for (let k = 0; k < run; k++) {
    const y = st + k, m = Math.pow(1 + s.r(y), 1 / 12) - 1;
    for (let j = 0; j < 12; j++) {
      B *= 1 + m;
      if (B < W / 12) { paid += B; B = 0; gone = y; break; }
      B -= W / 12; paid += W / 12;
    }
    path.push({ y, B });
    if (gone) break;
    P *= 1 + infl(y); W *= 1 + (cpi ? infl(y) : BOOK_INFL);
  }
  // rates over the full years the money lasted: up to the year before it ran out, as on eight/
  const end = gone ? gone - 1 : st + run - 1, real = B / P;
  return { s, st, len, run, gone, B, real, paid, path, partial: st + len - 1 > LAST, ...stretch(s, st, end),
    outcome: gone ? "out" : real >= START ? "kept" : "shrank" };
}
const STATUS = { out: "Ran out", shrank: "Lasted, but shrank", kept: "Kept up with prices" };
const statusHTML = (o) => (o.gone
  ? `<span class="y3-status-out">Ran out in ${o.gone}</span><span class="bb-subline">year ${o.gone - o.st + 1}</span>`
  : `<span class="y3-status-${o.outcome}">${o.partial ? (o.outcome === "kept" ? "On track so far" : "Falling behind so far") : STATUS[o.outcome]}</span><span class="bb-subline">${money(o.real)} in ${o.st} dollars</span>`);

// ---------- 1. what the book said
stats($("#claims"), [
  { label: "Stocks earn", value: "12%", compare: "a year, on average" },
  { label: "Prices rise", value: "4%", compare: "a year" },
  { label: "12% − 4% leaves", value: "8%", compare: "to spend: $40,000 a year from $500,000" },
  { label: "Raise every year", value: "For life", compare: "your income keeps up, “’til death do you part”" },
]);

// ---------- 2. the stretches a reader could check in 2003
const SP = SERIES.sp;
const stretches = LENGTHS.flatMap((len) => ENDS.map((end) => ({ len, a: end - len + 1, b: end, ...stretch(SP, end - len + 1, end) })));
const count = (f) => stretches.filter(f).length;
stats($("#check-tiles"), [
  { label: "Averaged 12% or more", value: `${count((r) => r.avg >= TARGET)} of ${stretches.length}`, compare: "the book’s way of counting" },
  { label: "Grew 12% or more a year", value: `${count((r) => r.grew >= TARGET)} of ${stretches.length}`, compare: "what the money actually grew at" },
  { label: "Inflation over 4% a year", value: `${count((r) => r.infl > BOOK_INFL)} of ${stretches.length}`, compare: "the book plans on 4%" },
]);
const rateCls = (v) => (v >= TARGET ? "y3-status-kept" : undefined);
table($("#stretches"), {
  columns: [
    { key: "years", label: "Years", value: (r) => `${r.a}–${r.b}`, text: true, rowHeader: true },
    { key: "avg", label: "Averaged", format: (v) => pct(v, 2), cls: rateCls },
    { key: "grew", label: "Grew", format: (v) => pct(v, 2), cls: rateCls },
    { key: "infl", label: "Inflation", format: (v) => pct(v, 2) },
  ],
  sections: { by: (r) => r.len, label: (len) => `${len}-year stretches<span class="bb-group__note">ending 1998 to 2002</span>` },
  caption: "The S&P 500’s most recent 30 and 40-year stretches in 2003",
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(stretches);

// a chart of balances, one line a retirement; ran-out lines end at $0 in the year they ran out
function balanceChart(fig, list, { from, to, label, name, note, planned }) {
  const keys = list.map((o) => `Retired ${o.st}`), colors = categorical(keys);
  const colorOf = (k) => colors.range[colors.domain.indexOf(k)];
  const rows = list.flatMap((o) => o.path.map((p) => ({ ...p, key: `Retired ${o.st}`, o })));
  const top = Math.max(START, ...rows.map((r) => r.B));
  const step = [1e5, 2.5e5, 5e5].find((s) => top / s <= 6) || 1e6, hi = Math.ceil(top / step) * step, yTicks = [];
  for (let n = 0; n <= hi; n += step) yTicks.push(n);
  const xTicks = [];
  for (let y = Math.ceil(from / 5) * 5; y <= to; y += 5) xTicks.push(y);
  legend(fig.querySelector(".bb-legend"), colors, { line: true });
  fig.querySelector(".bb-chart__note").textContent = note;
  chart(fig.querySelector(".bb-chart__plot"), (width) => lineChart(rows, {
    x: "y", y: "B", z: "key", color: colors, points: true, crosshair: true,
    margin: { right: width >= 560 ? 24 : 12 },
    before: [...(planned ? span(planned[0] - 0.5, planned[1] + 0.5, { y: [0, hi], label: width >= 560 ? "Meant to end" : undefined, labelAt: hi }) : []),
      ...refLine(START, { label: width >= 560 ? "Started with $500,000" : undefined, at: to, anchor: "end", dx: -4, dy: -6 })],
    xAxis: valueAxis({ domain: [from, to], nice: false, grid: false, values: xTicks, format: String }),
    yAxis: valueAxis({ domain: [0, hi], nice: false, values: yTicks, format: tick }),
    tip: tipRows((d, points) => ({
      title: `End of ${d.y}`,
      rows: points.map((p) => [p.datum.key, p.datum.B > 0 ? money(p.datum.B) : `ran out (year ${p.datum.y - p.datum.o.st + 1})`, colorOf(p.datum.key)]),
    })),
  }), { height: 320, label });
  // PNG and CSV only: the table under each chart already gives every retirement's outcome
  figureTools(fig, { rows: rows.map((r) => ({ retired: r.o.st, as_of: r.y < r.o.st ? `start of ${r.o.st}` : `end of ${r.y}`, balance: Math.round(r.B) })), name });
}

// ---------- 3. the retirements that had just ended
const ended = LENGTHS.flatMap((len) => ENDS.map((end) => retire(SP, end - len + 1, len)));
table($("#ended-table"), {
  columns: [
    { key: "st", label: "Retired", value: (o) => `Jan. ${o.st}`, text: true, rowHeader: true },
    { key: "plan", label: "Planned to last through", value: (o) => o.st + o.len - 1, format: String },
    { key: "avg", label: "Avg. return", format: (v) => pct(v), cls: rateCls },
    { key: "outcome", label: "What happened", value: (o) => o.gone ?? 0, cell: statusHTML },
    { key: "paid", label: "Paid out", format: short, attrs: exact },
  ],
  sections: { by: (o) => o.len, label: (len) => `${len}-year retirements<span class="bb-group__note">$40,000 the first year from $500,000, raised 4% a year</span>` },
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(ended);
let endedLen = 30;
function drawEnded() {
  const len = endedLen, list = ended.filter((o) => o.len === len), from = list[0].st - 1;
  const lo = Math.min(...list.map((o) => o.gone - o.st + 1)), hi = Math.max(...list.map((o) => o.gone - o.st + 1));
  $("#ended-title").textContent = `All five ${len}-year retirements ran out by year ${hi}`;
  balanceChart($("#ended-fig"), list, {
    from, to: 2002, planned: [1998, 2002], label: `Balance at the end of each year, ${len}-year S&P 500 retirements that were planned to end 1998 to 2002`, name: `retirements-${len}y-ended-1998-2002`,
    note: `$500,000 in the S&P 500, $40,000 the first year, raised 4% each January as the book plans. Each was meant to last ${len} years, through 1998 to 2002; each ran out in year ${lo} to ${hi}.`,
  });
}
segmented($("#ended-len"), { value: "30", onChange: (v) => { endedLen = +v; drawEnded(); } });

// ---------- 4. retiring in 2003, 2004 or 2005
const after = Object.keys(SERIES).flatMap((k) => AFTER.map((st) => ({ k, ...retire(SERIES[k], st, 30), cpi: retire(SERIES[k], st, 30, { cpi: true }) })));
const outCount = after.filter((o) => o.gone).length, keptCount = after.filter((o) => o.outcome === "kept").length;
const spAvg = stretch(SP, 2003, LAST);
stats($("#after-tiles"), [
  { label: `S&P 500 averaged, 2003–${LAST}`, value: pct(spAvg.avg), compare: `the book says 12%; the money grew ${pct(spAvg.grew)} a year` },
  { label: `Inflation, 2003–${LAST}`, value: `${pct(spAvg.infl)} a year`, compare: "the book plans on 4%" },
  { label: "Already ran out", value: `${outCount} of ${after.length}`, compare: `by the end of ${LAST}` },
  { label: "Kept up with prices", value: `${keptCount} of ${after.length}`, compare: `so far, at the end of ${LAST}` },
]);
table($("#after-table"), {
  columns: [
    { key: "st", label: "Retired", value: (o) => `Jan. ${o.st}`, text: true, rowHeader: true },
    { key: "avg", label: "Avg. return", format: (v) => pct(v), cls: rateCls, className: "y3-rule" },
    { key: "infl", label: "Inflation", format: (v) => pct(v) },
    { key: "outcome", label: `At the end of ${LAST}`, value: (o) => o.gone ?? 0, cell: statusHTML },
    { key: "B", label: "Left", format: (v, o) => (o.gone ? "–" : short(v)), attrs: (v, o) => (o.gone ? null : exact(v)) },
    { key: "paid", label: "Paid out", format: short, attrs: exact },
    { key: "cpiOutcome", label: `At the end of ${LAST}`, value: (o) => o.cpi.gone ?? 0, cell: (o) => statusHTML(o.cpi), className: "y3-rule" },
    { key: "cpiPaid", label: "Paid out", value: (o) => o.cpi.paid, format: short, attrs: exact },
  ],
  groups: [{ span: 1 }, { label: "Raised 4% a year, as the book plans", span: 5 }, { label: "Raised with actual inflation", span: 2 }],
  sections: { by: (o) => o.k, label: (k) => SERIES[k].name },
  caption: `Retirements that began in January 2003, 2004 and 2005, through ${LAST}`,
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(after);
let afterSeries = "sp";
function drawAfter() {
  const k = afterSeries, s = SERIES[k], list = after.filter((o) => o.k === k);
  const out = list.filter((o) => o.gone).length;
  const last = Math.max(...list.map((o) => o.gone ?? 0));
  $("#after-title").textContent = `${s.name}: ${out === 3 ? `all 3 ran out by ${last}` : out ? `${out} of 3 ran out by ${last}` : `none of the 3 has run out yet`}`;
  $("#after-source").textContent = s.source;
  balanceChart($("#after-fig"), list, {
    from: 2002, to: LAST, label: `Balance at the end of each year, retirements in ${s.long} that began 2003 to 2005`, name: `retirements-${k}-2003-2005`,
    note: `$500,000 in ${s.long}, $40,000 the first year, raised 4% each January as the book plans, through the end of ${LAST}.`,
  });
}
segmented($("#after-series"), { value: "sp", onChange: (v) => { afterSeries = v; drawAfter(); } });

// ---------- 5. what a reader could have checked in 2024: the stretches ending 2019 to 2023, in the S&P 500 and the
// four funds (whose records now reach back far enough), and the book's plan through them. The 2024 edition's $60,000
// from $750,000 is the same 8% with the same 4% raises, so every outcome matches; this stays on $40,000 from $500,000.
const ENDS24 = [2019, 2020, 2021, 2022, 2023], FOUR = SERIES.four;
const stretches24 = LENGTHS.flatMap((len) => ENDS24.map((end) => {
  const a = end - len + 1, sp = stretch(SP, a, end), four = stretch(FOUR, a, end);
  return { len, a, b: end, sp, four, infl: sp.infl };
}));
const count24 = (f) => stretches24.filter(f).length, of24 = (n) => `${n} of ${stretches24.length}`;
stats($("#check24-tiles"), [
  { label: "S&P 500 averaged 12% or more", value: of24(count24((r) => r.sp.avg >= TARGET)), compare: `grew 12% or more in ${count24((r) => r.sp.grew >= TARGET)}` },
  { label: "Four funds averaged 12% or more", value: of24(count24((r) => r.four.avg >= TARGET)), compare: `grew 12% or more in ${count24((r) => r.four.grew >= TARGET)}` },
  { label: "Inflation over 4% a year", value: of24(count24((r) => r.infl > BOOK_INFL)), compare: "the book plans on 4%" },
]);
table($("#stretches24"), {
  columns: [
    { key: "years", label: "Years", value: (r) => `${r.a}–${r.b}`, text: true, rowHeader: true },
    { key: "spAvg", label: "Averaged", value: (r) => r.sp.avg, format: (v) => pct(v, 2), cls: rateCls, className: "y3-rule" },
    { key: "spGrew", label: "Grew", value: (r) => r.sp.grew, format: (v) => pct(v, 2), cls: rateCls },
    { key: "fourAvg", label: "Averaged", value: (r) => r.four.avg, format: (v) => pct(v, 2), cls: rateCls, className: "y3-rule" },
    { key: "fourGrew", label: "Grew", value: (r) => r.four.grew, format: (v) => pct(v, 2), cls: rateCls },
    { key: "infl", label: "Inflation", format: (v) => pct(v, 2), className: "y3-rule" },
  ],
  groups: [{ span: 1 }, { label: "S&P 500 index", span: 2 }, { label: "Ramsey’s four funds", span: 2 }, { span: 1 }],
  sections: { by: (r) => r.len, label: (len) => `${len}-year stretches<span class="bb-group__note">ending 2019 to 2023</span>` },
  caption: "The most recent 30 and 40-year stretches in 2024",
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(stretches24);
const ended24 = LENGTHS.flatMap((len) => ENDS24.map((end) => {
  const st = end - len + 1;
  return { st, len, sp: retire(SP, st, len), four: retire(FOUR, st, len) };
}));
table($("#ended24"), {
  columns: [
    { key: "st", label: "Retired", value: (o) => `Jan. ${o.st}`, text: true, rowHeader: true },
    { key: "plan", label: "Planned to last through", value: (o) => o.st + o.len - 1, format: String },
    { key: "sp", label: "S&P 500 index", value: (o) => o.sp.gone ?? 0, cell: (o) => statusHTML(o.sp), className: "y3-rule" },
    { key: "four", label: "Ramsey’s four funds", value: (o) => o.four.gone ?? 0, cell: (o) => statusHTML(o.four), className: "y3-rule" },
  ],
  sections: { by: (o) => o.len, label: (len) => `${len}-year retirements<span class="bb-group__note">$40,000 the first year from $500,000, raised 4% a year</span>` },
  caption: "The book’s plan through the retirements that ended 2019 to 2023",
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(ended24);

// the people who had followed the first edition, as a 2024 reader could see them: the 2024 plan in the four funds,
// the most hopeful of the three in table 3, for everyone who retired from 2003 to 2012, on the first edition's plan
const since24 = [2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012].map((st) => retire(FOUR, st, 30));
table($("#since24"), {
  columns: [
    { key: "st", label: "Retired", value: (o) => `Jan. ${o.st}`, text: true, rowHeader: true },
    { key: "avg", label: "Avg. return", format: (v) => pct(v), cls: rateCls },
    { key: "infl", label: "Inflation", format: (v) => pct(v) },
    { key: "outcome", label: `At the end of ${LAST}`, value: (o) => o.gone ?? 0, cell: statusHTML, className: "y3-rule" },
    { key: "B", label: "Left", format: (v, o) => (o.gone ? "–" : short(v)), attrs: (v, o) => (o.gone ? null : exact(v)) },
    { key: "paid", label: "Paid out", format: short, attrs: exact },
  ],
  caption: "Ramsey’s four funds for everyone who retired from 2003 to 2012: $40,000 the first year from $500,000, raised 4% a year",
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(since24);

drawEnded();
drawAfter();
window.addEventListener("themechange", () => { drawEnded(); drawAfter(); });
window.Y2003 = { retire, stretch, ended, after, stretches, SERIES, stretches24, ended24, since24 };
