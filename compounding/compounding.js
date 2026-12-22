// "12% a year, or 1% a month?": each of Ramsey’s own worked examples run two ways, at 12% a year (0.949% a month)
// and at 1% a month (12.68% a year), next to the figure the book printed.
// No history here: steady made-up rates only, so the page needs neither data.js nor funds.js.
// Drawn with Bluebonnet 1.2: segmented() picks the example, lineChart() (TanStack Charts) draws the two balances with
// refLine() at the book’s figure, figureData() for the folded data, PNG and CSV, table() for every example at once.
import { $, money, monthlyRate, pct, range } from "../common.js";
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  refLine,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const COUNTED = [
  { name: "12% a year", rate: monthlyRate(0.12) },
  { name: "1% a month", rate: 0.01 },
];

// ---------- the book’s examples
// deposit goes in when: "end", at the end of each month (Ramsey’s investment calculator); "year", on each January 1.
// lump: one amount on the first day and nothing after.
const EXAMPLES = [
  {
    key: "tmmo",
    what: "$625 a month for 40 years",
    book: 7588545,
    bookText: "$7,588,545",
    source: "<cite>The Total Money Makeover</cite>, 3rd edition (2009)",
    deposit: 625,
    years: 40,
    when: "end",
    match: "Neither",
  },
  {
    key: "tmmo24",
    what: "$937 a month for 40 years",
    book: 11e6,
    bookText: "$11 million",
    source: "<cite>The Total Money Makeover</cite>, 2024 edition",
    deposit: 937,
    years: 40,
    when: "end",
    match: "1% a month",
  },
  {
    key: "cgm",
    what: "$50 a month for 50 years",
    book: 1952920,
    bookText: "$1,952,920",
    source: "<cite>The Complete Guide to Money</cite> (2011)",
    deposit: 50,
    years: 50,
    when: "end",
    match: "1% a month",
  },
  {
    key: "smsk",
    what: "$2,000 a year for 18 years",
    book: 126000,
    bookText: "about $126,000",
    source: "<cite>Smart Money Smart Kids</cite> (2014)",
    deposit: 2000,
    years: 18,
    when: "year",
    match: "12% a year, roughly",
  },
  {
    key: "fp",
    what: "$1,000 left alone for 40 years",
    book: 93000,
    bookText: "just over $93,000",
    source: "<cite>Financial Peace</cite> (1992)",
    lump: 1000,
    years: 40,
    match: "12% a year",
  },
];

let chosen = EXAMPLES[0];

// ---------- the model
/** The balance at the start and at each year end, a month at a time. */
function yearEndBalances({ lump = 0, deposit, years, when }, rate) {
  let balance = lump;
  const balances = [balance];
  for (let month = 0; month < years * 12; month++) {
    if (when === "year" && month % 12 === 0) balance += deposit;
    balance *= 1 + rate;
    if (when === "end") balance += deposit;
    if (month % 12 === 11) balances.push(balance);
  }
  return balances;
}
const finalBalance = (example, rate) => yearEndBalances(example, rate).at(-1);

/** The steady rate, as a yearly one, that lands exactly on the book’s figure, found by halving the gap. */
function bookRate(example) {
  let low = 0.005;
  let high = 0.015;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (finalBalance(example, middle) < example.book) low = middle;
    else high = middle;
  }
  return Math.pow(1 + (low + high) / 2, 12) - 1;
}

// ---------- one example, counted both ways
const box = $("#cp-examples");
const colors = categorical(COUNTED.map((c) => c.name));
const colorOf = (name) => colors.range[colors.domain.indexOf(name)];
const yearName = (year) => (year ? `Year ${year}` : "Start");
const bothWays = (what) => `${what}, at 12% a year and at 1% a month`;

function fillNote(example) {
  const [yearly, monthly] = COUNTED.map(({ rate }) => finalBalance(example, rate));
  box.querySelector(".cp-note").innerHTML =
    `${example.source}: ${example.what} comes to <b>${example.bookText}</b>. ` +
    `At 12% a year that is <b>${money(yearly)}</b>; at 1% a month, <b>${money(monthly)}</b>. ` +
    `The book’s figure takes ${pct(bookRate(example), 2)} a year.`;
}

function drawChart(example, rows) {
  const { what, book, bookText, years } = example;
  const top = Math.max(book, ...rows.map((d) => d.balance)) * 1.08;
  const ticks = range(0, years).filter((year) => year % 10 === 0 || year === years);
  const bookLine = ({ width }) =>
    refLine(book, {
      label: width >= 480 ? `The book: ${bookText}` : undefined,
      at: 0,
      anchor: "start",
      dx: 4,
      dy: -6,
    });
  const lines = lineChart(rows, {
    x: "year",
    y: "balance",
    z: "counted",
    color: colors,
    crosshair: true,
    labels: { gap: top * 0.07, format: (d) => `${d.counted}, ${fmt.money(d.balance)}` },
    margin: { right: 150 },
    before: bookLine,
    xAxis: valueAxis({
      domain: [0, years],
      nice: false,
      grid: false,
      values: ticks,
      format: yearName,
    }),
    yAxis: valueAxis({
      domain: [0, top],
      label: "Balance",
      format: (v) => fmt.tick(v, { unit: "$" }),
    }),
    tip: tipRows((d, points) => ({
      title: d.year ? `End of year ${d.year}` : "Start",
      rows: points.map(({ datum }) => [
        datum.counted,
        money(datum.balance),
        colorOf(datum.counted),
      ]),
    })),
  });
  chart(box.querySelector(".bb-chart__plot"), lines, { height: 320, label: bothWays(what) });
  box.querySelector(".bb-chart__title").textContent = `${what}, counted two ways`;
}

function addChartData(example, rows) {
  const columns = [
    { key: "counted", label: "Counted as" },
    { key: (d) => yearName(d.year), label: "Year" },
    { key: "balance", label: "Balance", numeric: true, format: money },
  ];
  figureData(box.querySelector(".bb-chart"), rows, columns, {
    caption: bothWays(example.what),
    name: `compounding-${example.key}`,
    csv: rows.map((d) => ({
      counted_as: d.counted,
      year: d.year,
      balance: Math.round(d.balance),
    })),
  });
}

function draw() {
  const rows = COUNTED.flatMap(({ name, rate }) =>
    yearEndBalances(chosen, rate).map((balance, year) => ({ counted: name, year, balance })),
  );
  fillNote(chosen);
  drawChart(chosen, rows);
  addChartData(chosen, rows);
}

// ---------- every example at once
function fillTable() {
  const rows = EXAMPLES.map((example) => {
    const [yearly, monthly] = COUNTED.map(({ rate }) => finalBalance(example, rate));
    return { ...example, yearly, monthly, bookRate: bookRate(example) };
  });
  table($("#cp-table"), {
    className: "bb-table--nums",
    columns: [
      {
        key: "what",
        label: "Example",
        rowHeader: true,
        text: true,
        sort: false,
        cell: (example) => `${example.what}<span class="bb-subline">${example.source}</span>`,
      },
      { key: "bookText", label: "The book says", text: true, sort: false },
      { key: "yearly", label: "12% a year", sort: false, format: money },
      { key: "monthly", label: "1% a month", sort: false, format: money },
      {
        key: "bookRate",
        label: "Rate the book’s figure takes",
        sort: false,
        format: (rate) => `${pct(rate, 2)} a year`,
      },
      { key: "match", label: "Closer to", text: true, sort: false },
    ],
  }).update(rows);
}

// ---------- startup
legend(box.querySelector(".bb-legend"), colors, { line: true });
segmented(box.querySelector(".bb-seg"), {
  value: chosen.key,
  onChange: (key) => {
    chosen = EXAMPLES.find((example) => example.key === key);
    draw();
  },
});
draw();
fillTable();
