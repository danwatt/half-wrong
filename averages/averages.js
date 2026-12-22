// Two charts on the averages page. 1. The two made-up four-year examples from the tables, against a steady 12%.
// 2. "Over a long stretch": $10,000 in the S&P 500 from 1926 to 2002, against a steady climb at the simple average
// and a steady climb at the compounded rate. The compounded line ends where the real money ends; the average line
// doesn’t. Drawn with Bluebonnet 1.2 like sequence/: lineChart (TanStack Charts), segmented() for the scale switch,
// figureData() for the folded data table and the PNG and CSV buttons.
import { average, compoundRate, money, range, stockReturn } from "../common.js";
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  scaleLog,
  tipRows,
  valueAxis,
  yearAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt, segmented } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const START = 1e4;
const dollarTick = (v) => fmt.tick(v, { unit: "$" });
const change = (v, digits = 1) => fmt.change(v, { unit: "%", digits });

// one fixed order for the whole page, so a steady climb at the average is the same color in both charts
const SLOTS = categorical(["1", "2", "3", "4", "5"]).range;
const colorIn = (colors, name) => colors.range[colors.domain.indexOf(name)];

/** The points under the pointer, one for each line, in the legend’s order. */
const pointsInOrder = (colors, points) =>
  colors.domain.map((name) => points.find((p) => p.datum.line === name)).filter(Boolean);

// ---------- 1. the two four-year examples from the tables, against a steady 12%
function drawFourYears(box) {
  const examples = [
    { name: "Ordinary ups and downs", returns: [0.3, -0.1, 0.25, 0.03] },
    { name: "Bigger swings", returns: [0.5, -0.4, 0.6, -0.22] },
    { name: "Steady 12%", returns: [0.12, 0.12, 0.12, 0.12] },
  ];
  const colors = { domain: examples.map((e) => e.name), range: [SLOTS[3], SLOTS[2], SLOTS[1]] };
  const title = "$10,000 over four years: ordinary ups and downs, bigger swings, and a steady 12%";
  const yearName = (year) => (year ? `Year ${year}` : "Start");

  const rows = examples.flatMap(({ name, returns }) => {
    let balance = START;
    const years = returns.map((r, i) => {
      balance *= 1 + r;
      return { line: name, year: i + 1, balance, r };
    });
    return [{ line: name, year: 0, balance: START, r: null }, ...years];
  });

  legend(box.querySelector(".bb-legend"), colors, { line: true });
  const lines = lineChart(rows, {
    x: "year",
    y: "balance",
    z: "line",
    color: colors,
    points: true,
    crosshair: true,
    labels: { gap: 600, format: (d) => `${d.line}, ${money(d.balance)}` },
    margin: { right: 210 },
    xAxis: valueAxis({
      domain: [0, 4],
      nice: false,
      grid: false,
      values: [0, 1, 2, 3, 4],
      format: yearName,
    }),
    yAxis: valueAxis({ domain: [8000, 16000], label: "Balance", format: dollarTick }),
    tip: tipRows((d, points) => ({
      title: d.year ? `End of year ${d.year}` : "Start",
      rows: pointsInOrder(colors, points).map(({ datum }) => [
        datum.line + (d.year ? ` (${change(datum.r, 0)})` : ""),
        money(datum.balance),
        colorIn(colors, datum.line),
      ]),
    })),
  });
  chart(box.querySelector(".bb-chart__plot"), lines, { height: 320, label: title });

  const columns = [
    { key: "line", label: "Line" },
    { key: (d) => yearName(d.year), label: "Year" },
    { key: "r", label: "Return", numeric: true, format: (v) => (v == null ? "" : change(v, 0)) },
    { key: "balance", label: "Balance", numeric: true, format: money },
  ];
  figureData(box.querySelector(".bb-chart"), rows, columns, {
    caption: title,
    name: "same-average-two-swings",
    csv: rows.map((d) => ({
      line: d.line,
      year: d.year,
      return: d.r ?? "",
      balance: Math.round(d.balance),
    })),
  });
}

// ---------- 2. the S&P 500 over a long stretch, against steady growth at its average and at its compounded rate
const FROM = 1926;
const TO = 2002;
const RETURNS = range(FROM, TO).map(stockReturn);
const AVERAGE_RATE = average(RETURNS);
const COMPOUNDED_RATE = compoundRate(RETURNS);
const averageText = fmt.pct(AVERAGE_RATE, { digits: 1 });
const compoundedText = fmt.pct(COMPOUNDED_RATE, { digits: 1 });

const ACTUAL = "S&P 500";
const AVERAGE = `Steady ${averageText} (the average)`;
const COMPOUNDED = `Steady ${compoundedText} (compounded)`;
const LONG_COLORS = { domain: [ACTUAL, AVERAGE, COMPOUNDED], range: [SLOTS[0], SLOTS[1], SLOTS[4]] };

/** Three rows a year, one for each line. year is the one just finished: FROM - 1 stands for the start, January 1926. */
function longRows() {
  const steadyRow = (line, rate, i) => ({
    line,
    year: FROM - 1 + i,
    balance: START * (1 + rate) ** i,
    r: i ? rate : null,
  });
  let actual = START;
  return range(0, RETURNS.length).flatMap((i) => {
    const r = i ? RETURNS[i - 1] : null;
    if (i) actual *= 1 + r;
    return [
      { line: ACTUAL, year: FROM - 1 + i, balance: actual, r },
      steadyRow(AVERAGE, AVERAGE_RATE, i),
      steadyRow(COMPOUNDED, COMPOUNDED_RATE, i),
    ];
  });
}
const endOfYear = (year) => (year < FROM ? `Start of ${FROM}` : `End of ${year}`);

const plainAxis = (top) => valueAxis({ domain: [0, top], label: "Balance", format: dollarTick });
const logAxis = () => ({
  scale: scaleLog().domain([5e3, 1e8]),
  grid: true,
  axis: {
    label: "Balance (log scale)",
    ticks: { values: [1e4, 1e5, 1e6, 1e7, 1e8], format: dollarTick },
  },
});

function longLineLabel({ line, balance }) {
  const amount = balance >= 1e6 ? `$${(balance / 1e6).toFixed(1)}M` : money(balance);
  return `${line.split(" (")[0]}, ${amount}`;
}

function longTip(year, points) {
  const r = year < FROM ? null : RETURNS[year - FROM];
  const lines = pointsInOrder(LONG_COLORS, points).map(({ datum }) => [
    datum.line,
    money(datum.balance),
    colorIn(LONG_COLORS, datum.line),
  ]);
  return {
    title: endOfYear(year),
    rows: [r != null ? `The S&P 500 returned ${change(r)} that year` : null, ...lines],
  };
}

function drawLongChart(plot, rows, log) {
  const top = Math.ceil(Math.max(...rows.map((d) => d.balance)) / 1e7) * 1e7;
  const lines = lineChart(rows, {
    x: "year",
    y: "balance",
    z: "line",
    color: LONG_COLORS,
    crosshair: true,
    // the real line and the compounded line end at the same balance, so the labels need room on either scale
    labels: { gap: log ? 9e6 : top * 0.07, format: longLineLabel },
    margin: { right: 150 },
    xAxis: yearAxis(FROM - 1, TO, { step: 10 }),
    yAxis: log ? logAxis() : plainAxis(top),
    tip: tipRows((d, points) => longTip(d.year, points)),
  });
  chart(plot, lines, {
    height: 340,
    label: `$10,000 in the S&P 500 from ${FROM} to ${TO}, against steady growth at its ${averageText} average and its ${compoundedText} compounded rate`,
  });
}

function addLongData(figure, rows) {
  const columns = [
    { key: "line", label: "Line" },
    { key: (d) => endOfYear(d.year), label: "Year" },
    { key: "r", label: "Return", numeric: true, format: (v) => (v == null ? "" : change(v)) },
    { key: "balance", label: "Balance", numeric: true, format: money },
  ];
  figureData(figure, rows, columns, {
    caption: `$10,000 from ${FROM} to ${TO}: the S&P 500, a steady ${averageText} and a steady ${compoundedText}`,
    name: "average-vs-compounded-1926-2002",
    csv: rows.map((d) => ({
      line: d.line,
      year_end: d.year,
      return: d.r ?? "",
      balance: Math.round(d.balance),
    })),
  });
}

function drawLongStretch(box) {
  const rows = longRows();
  const draw = (scale) => {
    const log = scale === "log";
    box.querySelector(".avg-scale-note").textContent = log
      ? "On a log scale each step up the axis is ten times the last, so a steady rate draws a straight line."
      : "On a regular scale the early decades hug the bottom; the gap shows up at the end.";
    drawLongChart(box.querySelector(".bb-chart__plot"), rows, log);
  };
  legend(box.querySelector(".bb-legend"), LONG_COLORS, { line: true });
  addLongData(box.querySelector(".bb-chart"), rows);
  segmented(box.querySelector(".bb-seg"), { value: "plain", onChange: draw }).set("plain");
  draw("plain");
}

drawLongStretch(document.getElementById("avg-long"));
drawFourYears(document.getElementById("avg-four"));
