// "One saver, two kinds of dollars": $625 a month in the S&P 500 over the latest 40 years in the record, in plain
// dollars and in the dollars of the year the saving started. Same rules as half-wrong/: deposits at the start of each
// month, each year’s return spread evenly over its months. Reads HIST (../data.js). Drawn like averages/.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, tipRows, valueAxis, yearAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, TO = H.last, FROM = TO - 39, MONTHLY = 625;
const money = (v) => fmt.money(Math.round(v), { compact: false });
const big = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : money(v));
const PLAIN = "Plain dollars", REAL = `${FROM} dollars`;

const rows = [{ s: PLAIN, year: FROM - 1, v: 0, px: 1 }, { s: REAL, year: FROM - 1, v: 0, px: 1 }];
let B = 0, P = 1;
for (let y = FROM; y <= TO; y++) {
  const m = Math.pow(1 + H.stocks[y - H.first], 1 / 12) - 1;
  for (let j = 0; j < 12; j++) B = (B + MONTHLY) * (1 + m);
  P *= 1 + H.infl[y - H.first];
  rows.push({ s: PLAIN, year: y, v: B, px: P }, { s: REAL, year: y, v: B / P, px: P });
}

const colors = categorical([PLAIN, REAL]);
const color = (name) => colors.range[colors.domain.indexOf(name)];
const yearName = (y) => (y < FROM ? `Start of ${FROM}` : `End of ${y}`);
const top = Math.ceil(B / 1e6) * 1e6;
const label = `$${MONTHLY} a month in the S&P 500 from ${FROM} through ${TO}, in plain dollars and in ${FROM} dollars`;

document.getElementById("ai-note").textContent = `$${MONTHLY} a month in the S&P 500 from ${FROM} through ${TO}, balance at the end of each year.`;
legend(document.getElementById("ai-legend"), colors, { line: true });
chart(document.getElementById("ai-plot"), lineChart(rows, {
  x: "year", y: "v", z: "s", color: colors, crosshair: true,
  labels: { gap: top * 0.07, format: (d) => `${d.s}, ${big(d.v)}` }, margin: { right: 150 },
  xAxis: yearAxis(FROM - 1, TO, { step: 10 }),
  yAxis: valueAxis({ domain: [0, top], label: "Balance", format: (v) => fmt.tick(v, { unit: "$" }) }),
  tip: tipRows((d, points) => ({
    title: yearName(d.year),
    rows: [
      d.year >= FROM ? `What cost $1 at the start now costs $${d.px.toFixed(2)}` : null,
      ...colors.domain.map((name) => points.find((p) => p.datum.s === name)).filter(Boolean)
        .map((p) => [p.datum.s, money(p.datum.v), color(p.datum.s)]),
    ],
  })),
}), { height: 340, label });
figureData(document.getElementById("ai-fig"), rows, [
  { key: "s", label: "Counted in" }, { key: (d) => yearName(d.year), label: "Year" },
  { key: "v", label: "Balance", numeric: true, format: money },
], {
  caption: label, name: `saver-${FROM}-plain-and-real`,
  csv: rows.map((d) => ({ counted_in: d.s, year_end: d.year, price_level: +d.px.toFixed(4), balance: Math.round(d.v) })),
});
