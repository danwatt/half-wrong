// Ramsey’s four funds: how closely each one has moved with the S&P 500 over time. Correlation of monthly total
// returns with VFINX (Vanguard 500 Index) over every rolling 3 or 5-year window, from monthly.js.
// Class A only (the other share classes hold the same portfolio, so they move the same way).
// Drawn with Bluebonnet 1.2: lineChart() with figureData(), table() for then and now, segmented() for the window.
import { $, average } from "../common.js";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { MONTHLY } = window;
const FUNDS = [
  { key: "AIVSX", label: "Growth and income", sub: "AIVSX" },
  { key: "AGTHX", label: "Growth", sub: "AGTHX" },
  { key: "CWGIX", label: "International", sub: "CWGIX" },
  { key: "ANWPX", label: "Aggressive growth", sub: "ANWPX" },
];
const MIX = { key: "MIX", label: "Four-fund mix", sub: "25% each" };
const SERIES = [...FUNDS, MIX];

// the four funds match the outlines of their boxes at the top of the page (.ff-defs--four in index.html); the mix is
// teal
const COLORS = {
  domain: SERIES.map((s) => s.label),
  range: [1, 3, 15, 7, 5].map((n) => `var(--chart-${n})`),
};
const colorOf = (name) => COLORS.range[COLORS.domain.indexOf(name)];

// ---------- months, counted from the start of monthly.js
const MONTH_NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const MONTH_COUNT = MONTHLY.returns.VFINX.length;
const [FIRST_YEAR, FIRST_MONTH] = MONTHLY.first.split("-").map(Number);
/** The calendar month at a place in the record: { year, month }, with January 1. */
function monthAt(i) {
  const months = FIRST_YEAR * 12 + FIRST_MONTH - 1 + i;
  return { year: Math.floor(months / 12), month: (months % 12) + 1 };
}
const monthName = ({ year, month }) => `${MONTH_NAMES[month - 1]} ${year}`;
const isoMonth = ({ year, month }) => `${year}-${String(month).padStart(2, "0")}`;

// the table compares the window ending December 2005 with the latest one ending in December
const THEN = 2005;
const LAST = monthAt(MONTH_COUNT - 1);
const NOW = LAST.month === 12 ? LAST.year : LAST.year - 1;

// ---------- the model
/** The mix: 25% in each fund every January, left to drift with each fund’s returns through the year. */
function mixReturns() {
  const sum = (values) => values.reduce((total, v) => total + v, 0);
  const mix = [];
  let holdings = null;
  for (let i = 0; i < MONTH_COUNT; i++) {
    const returns = FUNDS.map((fund) => MONTHLY.returns[fund.key][i]);
    if (returns.some((r) => r == null)) {
      mix.push(null);
      holdings = null;
      continue;
    }
    if (monthAt(i).month === 1 || !holdings) holdings = FUNDS.map(() => 0.25);
    const before = sum(holdings);
    holdings = holdings.map((held, j) => held * (1 + returns[j]));
    mix.push(sum(holdings) / before - 1);
  }
  return mix;
}
const RETURNS = { ...MONTHLY.returns, MIX: mixReturns() };

function correlation(a, b) {
  const averageA = average(a);
  const averageB = average(b);
  let together = 0;
  let spreadA = 0;
  let spreadB = 0;
  for (let i = 0; i < a.length; i++) {
    together += (a[i] - averageA) * (b[i] - averageB);
    spreadA += (a[i] - averageA) ** 2;
    spreadB += (b[i] - averageB) ** 2;
  }
  return together / Math.sqrt(spreadA * spreadB);
}

/** Every window of this many months, for one series against VFINX, skipping any with a month missing. */
function rollingWindows({ key, label }, months) {
  const windows = [];
  for (let last = months - 1; last < MONTH_COUNT; last++) {
    const first = last - months + 1;
    const returns = RETURNS[key].slice(first, last + 1);
    const vfinx = RETURNS.VFINX.slice(first, last + 1);
    if ([...returns, ...vfinx].some((r) => r == null)) continue;
    const end = monthAt(last);
    windows.push({
      key,
      name: label,
      start: monthAt(first),
      end,
      at: end.year + end.month / 12,
      correlation: correlation(returns, vfinx),
    });
  }
  return windows;
}

// ---------- formats
const twoDigits = (v) => v.toFixed(2);
const monthSpan = (w) => `${monthName(w.start)} to ${monthName(w.end)}`;

// ---------- the chart
function drawChart(windows, years) {
  const from = Math.min(...windows.map((w) => w.at));
  const to = Math.max(...windows.map((w) => w.at));
  const everyFive = [];
  for (let year = Math.ceil(from / 5) * 5; year <= to; year += 5) everyFive.push(year);

  $("#corr-title").textContent =
    `Correlation with the S&P 500 index fund, every ${years}-year stretch of monthly returns`;
  $("#corr-note").textContent =
    `Each point is one ${years}-year stretch, placed at its last month. 1.0 would be lockstep with VFINX.`;
  const lines = (width) =>
    lineChart(windows, {
      x: "at",
      y: "correlation",
      z: "name",
      color: COLORS,
      crosshair: true,
      emphasis: MIX.label,
      margin: { right: width >= 560 ? 24 : 12 },
      xAxis: valueAxis({
        domain: [from, to],
        nice: false,
        grid: false,
        values: everyFive,
        format: String,
      }),
      yAxis: valueAxis({
        domain: [0.75, 1],
        nice: false,
        values: [0.75, 0.8, 0.85, 0.9, 0.95, 1],
        format: twoDigits,
      }),
      tip: tipRows((d, points) => ({
        title: `${years} years to ${monthName(points[0].datum.end)}`,
        rows: points.map(({ datum }) => [
          datum.name,
          twoDigits(datum.correlation),
          colorOf(datum.name),
        ]),
      })),
    });
  chart($("#corr-plot"), lines, {
    height: 320,
    label: `Correlation of monthly returns with VFINX over every ${years}-year stretch`,
  });
}

function addChartData(windows, years) {
  const columns = [
    { key: "name", label: "Fund" },
    { key: monthSpan, label: "Months" },
    { key: "correlation", label: "Correlation", numeric: true, format: twoDigits },
  ];
  figureData($("#corr-fig"), windows, columns, {
    caption: `Correlation of monthly returns with VFINX, every ${years}-year stretch`,
    name: `four-funds-correlation-${years}y`,
    csv: windows.map((w) => ({
      fund: w.key,
      first_month: isoMonth(w.start),
      last_month: isoMonth(w.end),
      correlation: +w.correlation.toFixed(4),
    })),
  });
}

// ---------- then and now: the window ending December 2005, the latest one, and the lowest and highest
const thenAndNow = table($("#corr-table"), {
  columns: [],
  className: "bb-table--nums bb-table--compact bb-table--nowrap",
  labels: false,
});

function fillThenAndNow(windows, years) {
  const rows = SERIES.map((series) => {
    const own = windows.filter((w) => w.key === series.key);
    const endingIn = (year) => own.find((w) => w.end.year === year && w.end.month === 12);
    return {
      ...series,
      then: endingIn(THEN),
      now: endingIn(NOW),
      lowest: own.reduce((a, b) => (b.correlation < a.correlation ? b : a)),
      highest: own.reduce((a, b) => (b.correlation > a.correlation ? b : a)),
    };
  });
  const yearColumn = (key, end) => ({
    key,
    label: `${end - years + 1}–${end}`,
    value: (row) => row[key]?.correlation ?? null,
    format: twoDigits,
  });
  const extremeColumn = (key, label) => ({
    key,
    label,
    value: (row) => row[key].correlation,
    format: (v, row) => `${twoDigits(v)}<span class="bb-subline">${monthSpan(row[key])}</span>`,
  });
  thenAndNow.update(rows, {
    columns: [
      {
        key: "label",
        label: "Fund",
        text: true,
        rowHeader: true,
        format: (label, row) => `${label}<span class="bb-subline">${row.sub}</span>`,
      },
      yearColumn("then", THEN),
      yearColumn("now", NOW),
      extremeColumn("lowest", "Lowest"),
      extremeColumn("highest", "Highest"),
    ],
    caption: `Correlation with VFINX over ${years} years of monthly returns, 20 years ago and now`,
  });
}

// ---------- startup, and the switch between 3 and 5 years
let windowMonths = 36;
function draw() {
  const years = windowMonths / 12;
  const windows = SERIES.flatMap((series) => rollingWindows(series, windowMonths));
  drawChart(windows, years);
  addChartData(windows, years);
  fillThenAndNow(windows, years);
}

legend($("#corr-legend"), COLORS, { line: true });
segmented($("#corr-len"), {
  value: String(windowMonths),
  onChange: (months) => {
    windowMonths = +months;
    draw();
  },
});
draw();
window.addEventListener("themechange", draw);
