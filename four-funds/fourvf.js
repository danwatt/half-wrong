// "Why the four funds lasted longer than VFINX": the yearly gap between Ramsey’s four funds (25% each,
// rebalanced every January) and VFINX, 1977–2025, and a swap test that gives VFINX the four funds' returns
// in a few years to see how many retirements those years account for. On four-funds/ (moved from eight/).
// Retirements use the same model as eight/ "What actually happened": $500,000, $40,000 the first year paid at the end of each month, raised each
// January by the past year’s inflation.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: TanStack rect bars through chart(), colored through a color scale, span() for the two
// stretches that decide it, figureData() for the data, table() for both tables.
import { defineChart, rect, ruleX, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, span, tipRows, valueAxis, zeroLine } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker), F0 = F.first, LAST = F.last;
const BOOK = 2003 + 8.5 / 12, START = 5e5, LOAD = 0.0575;
const infl = (y) => H.infl[y - H.first];
const vf = (y) => F.compare.SP[y - F0];
const four = (y) => T.reduce((a, t) => a + F.returns[t][y - F0], 0) / T.length;
const EARLY = [1977, 1978, 1979], CRASH = [2000, 2001, 2002];
const $ = (s) => document.querySelector(s);
const pct = (v, d = 1) => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(100 * v).toFixed(d) + "%";
const plain = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";

function retire(r, st, len, load = 0) {
  let B = START * (1 - load), W = 0.08 * START, P = 1;
  for (let y = st; y < st + len; y++) {
    const m = Math.pow(1 + r(y), 1 / 12) - 1;
    for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) return "out"; B -= W / 12; }
    P *= 1 + infl(y); W *= 1 + infl(y);
  }
  return B / P >= START ? "kept" : "shrank";
}
const swap = (yrs) => (y) => (yrs.includes(y) ? four(y) : vf(y));
const tally = (r, len, load) => { const o = []; for (let st = F0; st + len - 1 <= LAST; st++) o.push(retire(r, st, len, load)); return o; };

// ---------- chart: four funds minus VFINX, a bar per year, on a linear year axis (each year from y − 0.5 to y + 0.5)
const WHO = { four: "Four funds did better", vf: "VFINX did better" };
const COLORS = { domain: [WHO.four, WHO.vf], range: ["var(--chart-1)", "var(--chart-3)"] };
legend($("#fv-legend"), COLORS, { shape: "square" });
const lo = -0.15, hi = 0.20;
const bars = [];
for (let y = F0; y <= LAST; y++) { const d = four(y) - vf(y); bars.push({ y, d, x1: y - 0.5, x2: y + 0.5, who: d >= 0 ? WHO.four : WHO.vf }); }
const yTicks = [];
for (let v = lo; v <= hi + 1e-9; v += 0.05) yTicks.push(v);
const decades = [];
for (let y = 1980; y <= LAST; y += 10) decades.push(y);
// the book’s line sits inside 2003's slot, as far in as September is into the year
const bookX = Math.floor(BOOK) - 0.5 + (BOOK % 1);
chart($("#fourvf"), (width) => {
  const wide = width >= 640, px = (width - 60) / bars.length;
  return defineChart({
    marks: [
      ...span(EARLY[0] - 0.5, EARLY[2] + 0.5, { y: [lo, hi], label: "1977–1979", labelAt: hi }),
      ...span(CRASH[0] - 0.5, CRASH[2] + 0.5, { y: [lo, hi], label: "2000–2002", labelAt: hi }),
      ...zeroLine(),
      decorative(rect(bars, { id: "fv-gap", x1: "x1", x2: "x2", y1: () => 0, y2: "d", key: "y", inset: px > 8 ? 1 : 0.5, color: "who" })),
      // the hover target: the whole column for each year, so a short bar is as easy to point at as a tall one
      rect(bars, { id: "fv-year", x1: "x1", x2: "x2", y1: () => lo, y2: () => hi, key: "y", inset: 0, fill: "transparent" }),
      decorative(ruleX([bookX], { id: "fv-book", stroke: "var(--ink)", strokeWidth: 1.75, strokeDasharray: "4 3" })),
      decorative(text([{ x: bookX, y: hi, label: wide ? "The Total Money Makeover, Sept 2003" : "Sept 2003" }], { id: "fv-book-label", x: "x", y: "y", text: "label", key: "label", anchor: "end", dx: -6, dy: -10, fontSize: 11.5, fontWeight: 700, fill: "var(--ink)" })),
    ],
    scales: {
      x: { scale: scaleLinear().domain([F0 - 0.5, LAST + 0.5]), axis: { ticks: { values: decades, format: String } } },
      y: valueAxis({ domain: [lo, hi], nice: false, values: yTicks, format: (v) => (Math.abs(v) < 1e-9 ? "Even" : pct(v, 0)) }),
    },
    color: COLORS, margin: { top: 28, right: 16, bottom: 28, left: 52 }, theme, focus: "nearest-x",
    tooltip: tipRows((b) => ({
      title: String(b.y),
      rows: [["Four funds", plain(four(b.y))], ["VFINX", plain(vf(b.y))], ["Difference", pct(b.d)],
        Math.abs(b.d) < 0.0005 ? "About even." : (b.d > 0 ? "The four funds" : "VFINX") + " did better by " + Math.abs(100 * b.d).toFixed(1) + " points."],
    })),
  });
}, { height: 300 });
figureData($("#fv-fig"), bars, [
  { key: "y", label: "Year" },
  { key: (b) => four(b.y), label: "Four funds", numeric: true, format: (v) => plain(v) },
  { key: (b) => vf(b.y), label: "VFINX", numeric: true, format: (v) => plain(v) },
  { key: "d", label: "Difference", numeric: true, format: (v) => pct(v) },
], {
  caption: `The four funds' yearly return minus VFINX’s, ${F0}–${LAST}`, name: "four-funds-minus-vfinx",
  csv: bars.map((b) => ({ year: b.y, four_funds: +four(b.y).toFixed(6), vfinx: +vf(b.y).toFixed(6), difference: +b.d.toFixed(6) })),
});

// ---------- table: the swap test, finished retirements by length
const ROWS = [
  ["VFINX as it happened", vf],
  ["VFINX with the four funds’ 2000–2002", swap(CRASH)],
  ["VFINX with the four funds’ 1977–1979", swap(EARLY)],
  ["VFINX with the four funds’ 1977–1979 and 2000–2002", swap([...EARLY, ...CRASH])],
  ["The four funds as they happened", four],
  ["The four funds, less a 5.75% sales charge up front", four, LOAD],
];
const LENS = [20, 25, 30, 40];
table($("#fv-table"), {
  className: "bb-table--nums bb-table--compact",
  columns: [
    { key: "label", label: "Retirements kept up", text: true, rowHeader: true, value: ([label]) => label },
    ...LENS.map((len) => ({ key: "l" + len, label: `${len} years`, text: false, value: ([, r, load]) => { const o = tally(r, len, load); return `${o.filter((k) => k === "kept").length} of ${o.length}`; } })),
  ],
}).update(ROWS);

// ---------- table: 30-year retirements that began after the book, as they stood at the end of the record
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const usd = (v) => "$" + (Math.round(v / 1000) * 1000).toLocaleString("en-US");
function sofar(r, st) {
  let B = START, W = 0.08 * START, P = 1;
  for (let y = st; y <= LAST; y++) {
    const m = Math.pow(1 + r(y), 1 / 12) - 1;
    for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) return { gone: true, y, j, lasted: (y - st) * 12 + j }; B -= W / 12; }
    P *= 1 + infl(y); W *= 1 + infl(y);
  }
  return { gone: false, B, real: B / P, outcome: B / P >= START ? "kept" : "shrank" };
}
const span_ = (mo) => { const y = Math.floor(mo / 12), m = mo % 12; return `${y} year${y === 1 ? "" : "s"}` + (m ? `, ${m} month${m === 1 ? "" : "s"}` : ""); };
// a dot in the outcome’s color: kept up azure, ran out red, lasted but shrank pale red
const DOT = { kept: "var(--chart-1)", shrank: "color-mix(in srgb, var(--danger) 30%, var(--surface-raised))", out: "var(--danger)" };
const dot = (o) => `<span class="bb-dot bb-dot--square" style="--bb-swatch:${DOT[o]}"></span>`;
const cell = (o, st) => o.gone
  ? `${dot("out")}Ran out in ${MONTHS[o.j]} ${o.y}<span class="bb-subline">after ${span_(o.lasted)}</span>`
  : `${dot(o.outcome)}${usd(o.B)} today<span class="bb-subline">${usd(o.real)} in ${st} dollars</span>`;
// later is better: a balance beats running out, a bigger balance beats a smaller one, lasting longer beats running out sooner
const score = (o) => (o.gone ? o.lasted : 1e6 + o.real);
const after = [];
for (let st = 2003; st <= LAST; st++) {
  const a = sofar(four, st), b = sofar(vf, st), d = score(a) - score(b);
  const who = d > 0 ? "Four funds" : "VFINX";
  const lead = a.gone && b.gone ? (Math.abs(d) < 6 ? `About even<span class="bb-subline">within a few months</span>` : `${who}<span class="bb-subline">by ${span_(Math.abs(d))}</span>`)
    : !a.gone && !b.gone ? (Math.abs(a.real - b.real) < 5000 ? `About even<span class="bb-subline">within $5,000</span>` : `${who}<span class="bb-subline">by ${usd(Math.abs(a.real - b.real))} in ${st} dollars</span>`) : a.gone ? "VFINX" : "Four funds";
  after.push({ st, a, b, lead });
}
table($("#fv-after"), {
  className: "bb-table--compact fv-after",
  columns: [
    { key: "st", label: "Retired", text: true, rowHeader: true, format: String },
    { key: "a", label: "Four funds", text: true, cell: (r) => cell(r.a, r.st) },
    { key: "b", label: "VFINX", text: true, cell: (r) => cell(r.b, r.st) },
    { key: "lead", label: "Ahead", text: true, cell: (r) => r.lead, cls: () => "bb-muted" },
  ],
}).update(after);
