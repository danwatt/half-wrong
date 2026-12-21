// "12% a year, or 1% a month?": each of Ramsey’s own worked examples run two ways, at 12% a year (0.949% a month)
// and at 1% a month (12.68% a year), next to the figure the book printed.
// No history here: steady made-up rates only, so the page needs neither data.js nor funds.js.
// Drawn with Bluebonnet 1.2: segmented() picks the example, lineChart() (TanStack Charts) draws the two balances with
// refLine() at the book’s figure, figureData() for the folded data, PNG and CSV, table() for every example at once.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, refLine, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const YEARLY = Math.pow(1.12, 1 / 12) - 1, MONTHLY = 0.01; // 12% a year spread over its months; 1% every month
const CONV = [
  { name: "12% a year", m: YEARLY },
  { name: "1% a month", m: MONTHLY },
];
// when: "end", a deposit at the end of each month (Ramsey’s investment calculator); "year", one on January 1;
// lump: one amount on the first day and nothing after
const EXAMPLES = [
  { key: "tmmo", tab: "$625 a month", what: "$625 a month for 40 years", book: 7588545, bookText: "$7,588,545",
    source: "<cite>The Total Money Makeover</cite>, 3rd edition (2009)", dep: 625, years: 40, when: "end", match: "Neither" },
  { key: "tmmo24", tab: "$937 a month", what: "$937 a month for 40 years", book: 11e6, bookText: "$11 million",
    source: "<cite>The Total Money Makeover</cite>, 2024 edition", dep: 937, years: 40, when: "end", match: "1% a month" },
  { key: "cgm", tab: "$50 a month", what: "$50 a month for 50 years", book: 1952920, bookText: "$1,952,920",
    source: "<cite>The Complete Guide to Money</cite> (2011)", dep: 50, years: 50, when: "end", match: "1% a month" },
  { key: "smsk", tab: "$2,000 a year", what: "$2,000 a year for 18 years", book: 126000, bookText: "about $126,000",
    source: "<cite>Smart Money Smart Kids</cite> (2014)", dep: 2000, years: 18, when: "year", match: "12% a year, roughly" },
  { key: "fp", tab: "$1,000 once", what: "$1,000 left alone for 40 years", book: 93000, bookText: "just over $93,000",
    source: "<cite>Financial Peace</cite> (1992)", lump: 1000, years: 40, match: "12% a year" },
];

const money = (v) => fmt.money(Math.round(v), { compact: false });
const short = (v) => fmt.money(v);
const pct = (v, d = 2) => fmt.pct(v, { digits: d });

// the balance at the start and at each year end, a month at a time
function run(ex, m) {
  let B = ex.lump || 0;
  const out = [B];
  for (let k = 0; k < ex.years * 12; k++) {
    if (ex.when === "year" && k % 12 === 0) B += ex.dep;
    B *= 1 + m;
    if (ex.when === "end") B += ex.dep;
    if (k % 12 === 11) out.push(B);
  }
  return out;
}
// the steady monthly rate that lands exactly on the book’s figure, by bisection
function bookRate(ex) {
  let lo = 0.005, hi = 0.015;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (run(ex, mid).at(-1) < ex.book) lo = mid; else hi = mid; }
  return Math.pow(1 + (lo + hi) / 2, 12) - 1;
}

const colors = categorical(CONV.map((c) => c.name));
const color = (name) => colors.range[colors.domain.indexOf(name)];
const box = document.getElementById("cp-examples"), $ = (s) => box.querySelector(s);
legend($(".bb-legend"), colors, { line: true });
const figure = $(".bb-chart"), plot = $(".bb-chart__plot");
const state = { ex: "tmmo" };

function draw() {
  const ex = EXAMPLES.find((e) => e.key === state.ex), N = ex.years;
  const bals = CONV.map((c) => run(ex, c.m)), [y12, m1] = bals.map((b) => b.at(-1));
  const rate = bookRate(ex);
  $(".cp-note").innerHTML = `${ex.source}: ${ex.what} comes to <b>${ex.bookText}</b>. ` +
    `At 12% a year that is <b>${money(y12)}</b>; at 1% a month, <b>${money(m1)}</b>. ` +
    `The book’s figure takes ${pct(rate, 2)} a year.`;

  const rows = CONV.flatMap((c, k) => bals[k].map((v, y) => ({ conv: c.name, y, v })));
  const top = Math.max(ex.book, ...rows.map((d) => d.v)) * 1.08;
  const ticks = Array.from({ length: Math.floor(N / 10) + 1 }, (_, i) => i * 10);
  if (N % 10) ticks.push(N);
  chart(plot, lineChart(rows, {
    x: "y", y: "v", z: "conv", color: colors, crosshair: true,
    labels: { gap: top * 0.07, format: (d) => `${d.conv}, ${short(d.v)}` }, margin: { right: 150 },
    before: (size) => refLine(ex.book, { label: size.width >= 480 ? `The book: ${ex.bookText}` : undefined, at: 0, anchor: "start", dx: 4, dy: -6 }),
    xAxis: valueAxis({ domain: [0, N], nice: false, grid: false, values: ticks, format: (v) => (v ? `Year ${v}` : "Start") }),
    yAxis: valueAxis({ domain: [0, top], label: "Balance", format: (v) => fmt.tick(v, { unit: "$" }) }),
    tip: tipRows((d, points) => ({
      title: d.y ? `End of year ${d.y}` : "Start",
      rows: points.map((p) => [p.datum.conv, money(p.datum.v), color(p.datum.conv)]),
    })),
  }), { height: 320, label: `${ex.what}, at 12% a year and at 1% a month` });
  $(".bb-chart__title").textContent = `${ex.what}, counted two ways`;
  figureData(figure, rows, [
    { key: "conv", label: "Counted as" }, { key: (d) => (d.y ? `Year ${d.y}` : "Start"), label: "Year" },
    { key: "v", label: "Balance", numeric: true, format: money },
  ], { caption: `${ex.what}, at 12% a year and at 1% a month`, name: `compounding-${ex.key}`,
    csv: rows.map((d) => ({ counted_as: d.conv, year: d.y, balance: Math.round(d.v) })) });
}

segmented($(".bb-seg"), { value: state.ex, onChange: (v) => { state.ex = v; draw(); } }).set(state.ex);
draw();

// ---------- every example at once
const all = EXAMPLES.map((ex) => {
  const [y12, m1] = CONV.map((c) => run(ex, c.m).at(-1));
  return { what: `${ex.what}<span class="bb-subline">${ex.source}</span>`, book: ex.bookText, y12, m1, rate: bookRate(ex), match: ex.match };
});
table(document.getElementById("cp-table"), {
  className: "bb-table--nums",
  columns: [
    { key: "what", label: "Example", rowHeader: true, text: true, sort: false, cell: (r) => r.what },
    { key: "book", label: "The book says", text: true, sort: false },
    { key: "y12", label: "12% a year", sort: false, format: money },
    { key: "m1", label: "1% a month", sort: false, format: money },
    { key: "rate", label: "Rate the book’s figure takes", sort: false, format: (v) => `${pct(v, 2)} a year` },
    { key: "match", label: "Closer to", text: true, sort: false },
  ],
}).update(all);
