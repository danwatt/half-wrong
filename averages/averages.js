// Two charts on the averages page. 1. The two made-up four-year examples from the tables, against a steady 12%.
// 2. "Over a long stretch": $10,000 in the S&P 500 from 1926 to 2002, against a steady climb at the simple average
// and a steady climb at the compounded rate. The compounded line ends where the real money ends; the average line
// doesn't. Drawn with Bluebonnet 1.2 like sequence/: lineChart (TanStack Charts), segmented() for the scale switch,
// figureData() for the folded data table and the PNG and CSV buttons.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, scaleLog, tipRows, valueAxis, yearAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt, segmented } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, FROM = 1926, TO = 2002, START = 1e4;
const rets = Array.from({ length: TO - FROM + 1 }, (_, i) => H.stocks[FROM + i - H.first]);
const avg = rets.reduce((t, r) => t + r, 0) / rets.length;
const cagr = Math.pow(rets.reduce((p, r) => p * (1 + r), 1), 1 / rets.length) - 1;

const money = (v) => fmt.money(Math.round(v), { compact: false });
const big = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : money(v));
const pct = (v) => fmt.change(v, { unit: "%", digits: 1 });
const pct1 = (v) => fmt.pct(v, { digits: 1 });

const ACTUAL = "S&P 500", AVG = `Steady ${pct1(avg)} (the average)`, CMP = `Steady ${pct1(cagr)} (compounded)`;
const NAMES = [ACTUAL, AVG, CMP];
// one fixed order for the whole page, so a steady climb at the average is the same color in both charts
const SLOTS = categorical(["1", "2", "3", "4", "5"]).range;
const colors = { domain: NAMES, range: [SLOTS[0], SLOTS[1], SLOTS[2]] };
const color = (name) => colors.range[colors.domain.indexOf(name)];

// x is the year just finished: FROM - 1 stands for the start, January 1926
const rows = [];
let real = START;
for (let i = 0; i <= rets.length; i++) {
  const year = FROM - 1 + i, r = i ? rets[i - 1] : null;
  if (i) real *= 1 + r;
  rows.push({ s: ACTUAL, year, v: real, r });
  rows.push({ s: AVG, year, v: START * (1 + avg) ** i, r: i ? avg : null });
  rows.push({ s: CMP, year, v: START * (1 + cagr) ** i, r: i ? cagr : null });
}
const yearName = (y) => (y < FROM ? `Start of ${FROM}` : `End of ${y}`);

const box = document.getElementById("avg-long");
const $ = (s) => box.querySelector(s);
const figure = $(".bb-chart"), plot = $(".bb-chart__plot");
legend($(".bb-legend"), colors, { line: true });

const state = { scale: "plain" };
function draw() {
  const log = state.scale === "log";
  const top = Math.ceil(Math.max(...rows.map((d) => d.v)) / 1e7) * 1e7;
  const yAxis = log
    ? { scale: scaleLog().domain([5e3, 1e8]), grid: true, axis: { label: "Balance (log scale)", ticks: { values: [1e4, 1e5, 1e6, 1e7, 1e8], format: (v) => fmt.tick(v, { unit: "$" }) } } }
    : valueAxis({ domain: [0, top], label: "Balance", format: (v) => fmt.tick(v, { unit: "$" }) });
  $(".avg-scale-note").textContent = log
    ? "On a log scale each step up the axis is ten times the last, so a steady rate draws a straight line."
    : "On a regular scale the early decades hug the bottom; the gap shows up at the end.";
  chart(plot, lineChart(rows, {
    x: "year", y: "v", z: "s", color: colors, crosshair: true,
    // the real line and the compounded line end at the same balance, so the labels need room on either scale
    labels: { gap: log ? 9e6 : top * 0.07, format: (d) => `${d.s === ACTUAL ? ACTUAL : d.s.split(" (")[0]}, ${big(d.v)}` },
    margin: { right: 150 },
    xAxis: yearAxis(FROM - 1, TO, { step: 10 }),
    yAxis,
    tip: tipRows((d, points) => {
      const r = rows.find((x) => x.s === ACTUAL && x.year === d.year)?.r;
      return {
        title: yearName(d.year),
        rows: [
          r != null ? `The S&P 500 returned ${pct(r)} that year` : null,
          ...NAMES.map((name) => points.find((p) => p.datum.s === name)).filter(Boolean)
            .map((p) => [p.datum.s, money(p.datum.v), color(p.datum.s)]),
        ],
      };
    }),
  }), { height: 340, label: `$10,000 in the S&P 500 from ${FROM} to ${TO}, against steady growth at its ${pct1(avg)} average and its ${pct1(cagr)} compounded rate` });
}

figureData(figure, rows, [
  { key: "s", label: "Line" }, { key: (d) => yearName(d.year), label: "Year" },
  { key: "r", label: "Return", numeric: true, format: (v) => (v == null ? "" : pct(v)) },
  { key: "v", label: "Balance", numeric: true, format: money },
], {
  caption: `$10,000 from ${FROM} to ${TO}: the S&P 500, a steady ${pct1(avg)} and a steady ${pct1(cagr)}`,
  name: "average-vs-compounded-1926-2002",
  csv: rows.map((d) => ({ line: d.s, year_end: d.year, return: d.r ?? "", balance: Math.round(d.v) })),
});
segmented($(".bb-seg"), { value: state.scale, onChange: (v) => { state.scale = v; draw(); } }).set(state.scale);
draw();

// ---------- the two four-year examples from the tables, against a steady 12%
const ORD = "Ordinary ups and downs", SWING = "Bigger swings", STEADY = "Steady 12%";
const SETS = [
  { name: ORD, r: [0.3, -0.1, 0.25, 0.03] },
  { name: SWING, r: [0.5, -0.4, 0.6, -0.22] },
  { name: STEADY, r: [0.12, 0.12, 0.12, 0.12] },
];
const four = { domain: SETS.map((o) => o.name), range: [SLOTS[3], SLOTS[4], SLOTS[1]] };
const fourColor = (name) => four.range[four.domain.indexOf(name)];
const pct0 = (v) => fmt.change(v, { unit: "%", digits: 0 });
const fourRows = SETS.flatMap((o) => {
  let b = START;
  return [{ s: o.name, y: 0, v: b, r: null }, ...o.r.map((r, i) => ({ s: o.name, y: i + 1, v: (b *= 1 + r), r }))];
});
const fourName = (y) => (y ? `Year ${y}` : "Start");
{
  const box = document.getElementById("avg-four"), fig = box.querySelector(".bb-chart");
  legend(box.querySelector(".bb-legend"), four, { line: true });
  chart(box.querySelector(".bb-chart__plot"), lineChart(fourRows, {
    x: "y", y: "v", z: "s", color: four, points: true, crosshair: true,
    labels: { gap: 600, format: (d) => `${d.s}, ${money(d.v)}` }, margin: { right: 210 },
    xAxis: valueAxis({ domain: [0, 4], nice: false, grid: false, values: [0, 1, 2, 3, 4], format: fourName }),
    yAxis: valueAxis({ domain: [8000, 16000], label: "Balance", format: (v) => fmt.tick(v, { unit: "$" }) }),
    tip: tipRows((d, points) => ({
      title: d.y ? `End of year ${d.y}` : "Start",
      rows: four.domain.map((name) => points.find((p) => p.datum.s === name)).filter(Boolean)
        .map((p) => [p.datum.s + (d.y ? ` (${pct0(p.datum.r)})` : ""), money(p.datum.v), fourColor(p.datum.s)]),
    })),
  }), { height: 320, label: "$10,000 over four years: ordinary ups and downs, bigger swings, and a steady 12%" });
  figureData(fig, fourRows, [
    { key: "s", label: "Line" }, { key: (d) => fourName(d.y), label: "Year" },
    { key: "r", label: "Return", numeric: true, format: (v) => (v == null ? "" : pct0(v)) },
    { key: "v", label: "Balance", numeric: true, format: money },
  ], {
    caption: "$10,000 over four years: ordinary ups and downs, bigger swings, and a steady 12%",
    name: "same-average-two-swings",
    csv: fourRows.map((d) => ({ line: d.s, year: d.y, return: d.r ?? "", balance: Math.round(d.v) })),
  });
}
