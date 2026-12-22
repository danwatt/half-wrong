// "Same years, different order": $100,000 over five years, two orders side by side, with nothing moving,
// $8,000 out each January, or $8,000 in. Used twice on the page: made-up years that average 12% (good years first
// against the same years backward), and two real five-year stretches of the S&P 500 from ../data.js.
// Drawn with Bluebonnet 1.2: lineChart (TanStack Charts) for the figure, table() for the year-by-year table,
// segmented() for the in/out switch, figureData() for the folded data table and the PNG and CSV buttons.
import { average, compoundRate, money, range, stockReturn } from "../common.js";
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const START = 1e5;
const FLOW = 8000;
const YEARS = 5;
// what moves each January 1, for each setting of the switch
const FLOWS = {
  none: { amount: 0 },
  out: { amount: -FLOW, tip: `${money(FLOW)} taken out on January 1, then the year’s return` },
  in: { amount: FLOW, tip: `${money(FLOW)} put in on January 1, then the year’s return` },
};

const change = (v) => fmt.change(v, { unit: "%", digits: 0, zero: "0%" });
const rate = (v) => fmt.pct(v, { digits: 1 });
const yearName = (year) => (year ? `Year ${year}` : "Start");

/** The balance at the start and at the end of each year; money moves on January 1, then the year’s return. */
function balances(returns, flow) {
  let balance = START;
  const ends = returns.map((r) => {
    balance = (balance + FLOWS[flow].amount) * (1 + r);
    return balance;
  });
  return [START, ...ends];
}

// ---------- the chart: one line per order, a dot at each year end, the name and end balance at the right
/** A row for each point; r and calendarYear belong to the year that just ended, so the start has none. */
const chartRows = (orders, runs) =>
  orders.flatMap((order, k) =>
    runs[k].map((balance, year) => ({
      order: order.name,
      year,
      balance,
      r: year ? order.returns[year - 1] : null,
      calendarYear: (year && order.years?.[year - 1]) || null,
    })),
  );

function drawChart(plot, rows, { flow, colors, label }) {
  const top = Math.ceil(Math.max(...rows.map((d) => d.balance)) / 50000) * 50000;
  const color = (name) => colors.range[colors.domain.indexOf(name)];
  const lines = lineChart(rows, {
    x: "year",
    y: "balance",
    z: "order",
    color: colors,
    points: true,
    crosshair: true,
    labels: { gap: top * 0.07, format: (d) => `${d.order}, ${fmt.money(d.balance)}` },
    margin: { right: 150 },
    xAxis: valueAxis({
      domain: [0, YEARS],
      nice: false,
      grid: false,
      values: range(0, YEARS),
      format: yearName,
    }),
    yAxis: valueAxis({
      domain: [0, top],
      label: "Balance",
      format: (v) => fmt.tick(v, { unit: "$" }),
    }),
    tip: tipRows((d, points) => ({
      title: d.year ? `End of year ${d.year}` : "Start",
      rows: [
        (d.year && FLOWS[flow].tip) || null,
        ...points.map(({ datum }) => [
          (datum.calendarYear ?? datum.order) + (d.year ? ` (${change(datum.r)})` : ""),
          money(datum.balance),
          color(datum.order),
        ]),
      ],
    })),
  });
  chart(plot, lines, { height: 320, label });
}

function addChartData(figure, rows, { label, name }) {
  const columns = [
    { key: "order", label: "Order" },
    { key: (d) => yearName(d.year), label: "Year" },
    { key: "r", label: "Return", numeric: true, format: (v) => (v == null ? "" : change(v)) },
    { key: "balance", label: "Balance", numeric: true, format: money },
  ];
  figureData(figure, rows, columns, {
    caption: label,
    name,
    csv: rows.map((d) => ({
      order: d.order,
      year: d.year,
      calendar_year: d.calendarYear ?? "",
      return: d.r ?? "",
      balance: Math.round(d.balance),
    })),
  });
}

// ---------- the table: each year’s return and the balance at its end, side by side, one group per order; a stretch of
// real years gets its own Year column inside its group
function tableColumns(orders, real) {
  const columns = [{ key: "label", label: real ? "" : "Year", rowHeader: true, sort: false }];
  orders.forEach((order, k) => {
    if (order.years) columns.push({ key: `year${k}`, label: "Year", text: true, sort: false });
    columns.push(
      { key: `return${k}`, label: "Return", sort: false, format: change },
      {
        key: `balance${k}`,
        label: "Balance",
        sort: false,
        format: (v, row) => (row.year === YEARS ? `<b>${money(v)}</b>` : money(v)),
      },
    );
  });
  return columns;
}

const tableRows = (orders, runs) =>
  range(0, YEARS).map((year) => {
    const row = { year, label: yearName(year) };
    orders.forEach((order, k) => {
      row[`year${k}`] = year && order.years ? String(order.years[year - 1]) : null;
      row[`return${k}`] = year ? order.returns[year - 1] : null;
      row[`balance${k}`] = runs[k][year];
    });
    return row;
  });

/** A closing row for each [label, summary of an order’s returns], under the Return columns. */
const tableTotals = (orders, foot) =>
  foot.map(([label, summary]) => {
    const cells = { label };
    orders.forEach((order, k) => {
      cells[`return${k}`] = summary(order.returns);
    });
    return { position: "bottom", cells };
  });

const tableGroups = (orders, colors) => [
  { span: 1 },
  ...orders.map((order, k) => ({
    label: `<span class="bb-dot" style="--bb-swatch:${colors.range[k]}"></span>${order.name}`,
    span: order.years ? 3 : 2,
  })),
];

/**
 * One demo inside box: a .bb-seg of [data-value] buttons, .seq-note, a figure with its plot and legend, a table.
 * orders: [{ name, returns, years }], years only for real ones. notes: for each flow, a function of the end balances.
 */
function demo(box, { orders, notes, name, label, flow = "none", foot = [] }) {
  const find = (selector) => box.querySelector(selector);
  const colors = categorical(orders.map((order) => order.name));
  const real = orders.some((order) => order.years);
  const yearTable = table(find(".seq-table"), {
    columns: [],
    nullText: "",
    className: "bb-table--nums bb-table--compact",
  });

  function draw(flow) {
    const runs = orders.map((order) => balances(order.returns, flow));
    const rows = chartRows(orders, runs);
    find(".seq-note").innerHTML = notes[flow](...runs.map((run) => run.at(-1)));
    drawChart(find(".bb-chart__plot"), rows, { flow, colors, label });
    addChartData(find(".bb-chart"), rows, { label, name });
    yearTable.update(tableRows(orders, runs), {
      columns: tableColumns(orders, real),
      total: tableTotals(orders, foot),
      groups: tableGroups(orders, colors),
    });
  }

  legend(find(".bb-legend"), colors, { line: true });
  segmented(find(".bb-seg"), { value: flow, onChange: draw }).set(flow);
  draw(flow);
}

const apart = (a, b) => money(Math.abs(a - b));

// ---------- 1. made-up years that average 12%, like the book, in two orders
const GOOD_FIRST = [0.4, 0.25, 0.1, 0, -0.15];
demo(document.getElementById("seq-made"), {
  name: "same-years-different-order",
  label:
    "$100,000 over five years with the same returns in two orders, good years first and bad years first",
  orders: [
    { name: "Good years first", returns: GOOD_FIRST },
    { name: "Bad years first", returns: [...GOOD_FIRST].reverse() },
  ],
  notes: {
    none: (good) =>
      `Both end at <b>${money(good)}</b>. With no money moving in or out, the order changes nothing.`,
    out: (good, bad) =>
      `Now <b>$8,000 comes out</b> each January, 8% of the start, as the book describes for a retiree. The investor with the good years first ends at <b>${money(good)}</b>; the one with the bad years first ends at <b>${money(bad)}</b>, ${apart(good, bad)} less, from the very same years.`,
    in: (good, bad) =>
      `Now <b>$8,000 goes in</b> each January, like a saver. This time the one with the bad years first comes out ahead: <b>${money(bad)}</b> against <b>${money(good)}</b>, ${apart(good, bad)} more.`,
  },
});

// ---------- 2. two real stretches of the S&P 500 with nearly the same average, the crash at opposite ends
function realStretch(start) {
  const years = range(start, start + YEARS - 1);
  return { name: `${start}–${start + YEARS - 1}`, years, returns: years.map(stockReturn) };
}
const crashLate = realStretch(1998);
const crashEarly = realStretch(2007);
const averageOf = (stretch) => rate(average(stretch.returns));
const compoundedOf = (stretch) => rate(compoundRate(stretch.returns));

demo(document.getElementById("seq-real"), {
  flow: "out",
  name: "sp500-1998-and-2007",
  label: "$100,000 through the S&P 500 in 1998–2002 and in 2007–2011",
  orders: [crashLate, crashEarly],
  foot: [
    ["Simple average", (returns) => rate(average(returns))],
    ["Compounded", (returns) => rate(compoundRate(returns))],
  ],
  notes: {
    none: (late, early) =>
      `With nothing in or out, ${crashEarly.name} ends a little ahead, <b>${money(early)}</b> against <b>${money(late)}</b>: its years averaged ${averageOf(crashEarly)} to ${averageOf(crashLate)} and compounded ${compoundedOf(crashEarly)} to ${compoundedOf(crashLate)}.`,
    out: (late, early) =>
      `Take <b>$8,000 out</b> each January and the order takes over. ${crashLate.name} had its good years first and ends at <b>${money(late)}</b>. ${crashEarly.name} had its crash in year two, while the withdrawals kept coming, and ends at <b>${money(early)}</b>, ${apart(late, early)} less, though its years averaged more.`,
    in: (late, early) =>
      `<b>Put in $8,000</b> each January and it flips again: ${crashEarly.name} buys in after the crash and ends at <b>${money(early)}</b>, ${apart(late, early)} more than ${crashLate.name}’s <b>${money(late)}</b>.`,
  },
});
