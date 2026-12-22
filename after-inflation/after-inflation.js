// "One saver, two kinds of dollars": $625 a month in the S&P 500 over the latest 40 years in the record, in plain
// dollars and in the dollars of the year the saving started. Same rules as half-wrong/: deposits at the start of each
// month, each year’s return spread evenly over its months. Reads HIST (../data.js). Drawn like averages/.
import { $, inflation, money, monthlyRate, range, stockReturn } from "../common.js";
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  tipRows,
  valueAxis,
  yearAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const TO = window.HIST.last;
const FROM = TO - 39;
const MONTHLY = 625;
const PLAIN = "Plain dollars";
const REAL = `${FROM} dollars`;
const TITLE = `$${MONTHLY} a month in the S&P 500 from ${FROM} through ${TO}, in plain dollars and in ${FROM} dollars`;

// ---------- the model
/**
 * The balance at the end of each year, a row for each line. year is the one just finished, so FROM - 1 stands for the
 * start; prices is what $1 worth of goods at the start costs by then.
 */
function followSaver() {
  const rowsFor = (year, balance, prices) => [
    { line: PLAIN, year, balance, prices },
    { line: REAL, year, balance: balance / prices, prices },
  ];
  const rows = rowsFor(FROM - 1, 0, 1);
  let balance = 0;
  let prices = 1;
  for (const year of range(FROM, TO)) {
    const rate = monthlyRate(stockReturn(year));
    for (let month = 0; month < 12; month++) balance = (balance + MONTHLY) * (1 + rate);
    prices *= 1 + inflation(year);
    rows.push(...rowsFor(year, balance, prices));
  }
  return rows;
}

// ---------- drawing
const yearName = (year) => (year < FROM ? `Start of ${FROM}` : `End of ${year}`);
const shortMoney = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : money(v));

function drawChart(rows) {
  const colors = categorical([PLAIN, REAL]);
  const colorOf = (line) => colors.range[colors.domain.indexOf(line)];
  const top = Math.ceil(Math.max(...rows.map((d) => d.balance)) / 1e6) * 1e6;

  $("#ai-note").textContent =
    `$${MONTHLY} a month in the S&P 500 from ${FROM} through ${TO}, balance at the end of each year.`;
  legend($("#ai-legend"), colors, { line: true });
  const lines = lineChart(rows, {
    x: "year",
    y: "balance",
    z: "line",
    color: colors,
    crosshair: true,
    labels: { gap: top * 0.07, format: (d) => `${d.line}, ${shortMoney(d.balance)}` },
    margin: { right: 150 },
    xAxis: yearAxis(FROM - 1, TO, { step: 10 }),
    yAxis: valueAxis({
      domain: [0, top],
      label: "Balance",
      format: (v) => fmt.tick(v, { unit: "$" }),
    }),
    tip: tipRows((d, points) => ({
      title: yearName(d.year),
      rows: [
        d.year >= FROM ? `$1 worth of goods at the start now costs $${d.prices.toFixed(2)}` : null,
        ...colors.domain
          .map((line) => points.find((p) => p.datum.line === line))
          .filter(Boolean)
          .map(({ datum }) => [datum.line, money(datum.balance), colorOf(datum.line)]),
      ],
    })),
  });
  chart($("#ai-plot"), lines, { height: 340, label: TITLE });
}

function addData(rows) {
  const columns = [
    { key: "line", label: "Counted in" },
    { key: (d) => yearName(d.year), label: "Year" },
    { key: "balance", label: "Balance", numeric: true, format: money },
  ];
  figureData($("#ai-fig"), rows, columns, {
    caption: TITLE,
    name: `saver-${FROM}-plain-and-real`,
    csv: rows.map((d) => ({
      counted_in: d.line,
      year_end: d.year,
      price_level: +d.prices.toFixed(4),
      balance: Math.round(d.balance),
    })),
  });
}

const rows = followSaver();
drawChart(rows);
addData(rows);
