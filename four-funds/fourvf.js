// "Why the four funds lasted longer than VFINX": the yearly gap between Ramsey’s four funds (25% each,
// rebalanced every January) and VFINX, 1977–2025, and a swap test that gives VFINX the four funds' returns
// in a few years to see how many retirements those years account for.
// Retirements use the same model as eight/ "What actually happened": $500,000, $40,000 the first year paid at the end
// of each month, raised each January by the past year’s inflation.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: TanStack rect bars through chart(), colored through a color scale, span() for the two
// stretches that decide it, figureData() for the data, table() for both tables.
import { defineChart, rect, ruleX, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import {
  $,
  fourFundReturn,
  inflation,
  money,
  monthlyRate,
  pct,
  range,
  vfinxReturn,
} from "../common.js";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  span,
  tipRows,
  valueAxis,
  zeroLine,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { first: FIRST, last: LAST } = window.FUNDS;
const BOOK = 2003;
const NEST_EGG = 5e5;
const SALES_CHARGE = 0.0575;
// the two stretches that decide it
const EARLY = [1977, 1978, 1979];
const CRASH = [2000, 2001, 2002];

// ---------- the model
/**
 * One retirement, from January of start through December of end. outcome: "out" (with the year and month it ran out,
 * and the months it lasted), "kept" (the balance kept up with inflation) or "shrank". real: the balance in start’s
 * dollars.
 */
function retire(returnIn, start, end, salesCharge = 0) {
  let balance = NEST_EGG * (1 - salesCharge);
  let pay = 0.08 * NEST_EGG;
  let prices = 1;
  for (let year = start; year <= end; year++) {
    const rate = monthlyRate(returnIn(year));
    for (let month = 0; month < 12; month++) {
      balance *= 1 + rate;
      if (balance < pay / 12) {
        return { outcome: "out", year, month, lasted: (year - start) * 12 + month };
      }
      balance -= pay / 12;
    }
    prices *= 1 + inflation(year);
    pay *= 1 + inflation(year);
  }
  const real = balance / prices;
  return { outcome: real >= NEST_EGG ? "kept" : "shrank", balance, real };
}

/** VFINX’s returns, with the four funds’ in these years. */
const vfinxWithSwapped = (years) => (year) =>
  years.includes(year) ? fourFundReturn(year) : vfinxReturn(year);

// ---------- formats
function signedPct(v, digits = 1) {
  const size = Math.abs(100 * v).toFixed(digits) + "%";
  if (v < 0) return "−" + size;
  return v > 0 ? "+" + size : size;
}
const toThousand = (v) => money(Math.round(v / 1000) * 1000);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** 14 is "1 year, 2 months". */
function yearsAndMonths(months) {
  const rest = months % 12;
  return plural(Math.floor(months / 12), "year") + (rest ? `, ${plural(rest, "month")}` : "");
}
const monthName = (month) => new Date(2000, month).toLocaleString("en-US", { month: "long" }); // 0 is January

// ---------- chart: four funds minus VFINX, a bar per year, on a linear year axis (each year from y − 0.5 to y + 0.5)
const COLORS = {
  domain: ["Four funds did better", "VFINX did better"],
  range: ["var(--chart-1)", "var(--chart-3)"],
};
const LOW = -0.15;
const HIGH = 0.2;
// the book came out in September: its line sits inside 2003's slot, as far in as September is into the year
const BOOK_DATE = BOOK + 8.5 / 12;
const BOOK_X = BOOK - 0.5 + (BOOK_DATE % 1);

const gaps = range(FIRST, LAST).map((year) => {
  const gap = fourFundReturn(year) - vfinxReturn(year);
  const [fourAhead, vfinxAhead] = COLORS.domain;
  return { year, gap, x1: year - 0.5, x2: year + 0.5, ahead: gap >= 0 ? fourAhead : vfinxAhead };
});

function gapInWords(gap) {
  if (Math.abs(gap) < 0.0005) return "About even.";
  const ahead = gap > 0 ? "The four funds" : "VFINX";
  return `${ahead} did better by ${Math.abs(100 * gap).toFixed(1)} points.`;
}

/** The bars, and an invisible full-height one for each year, so a short bar is as easy to point at as a tall one. */
function gapBars(width) {
  const barWidth = (width - 60) / gaps.length;
  return [
    decorative(
      rect(gaps, {
        id: "fv-gap",
        x1: "x1",
        x2: "x2",
        y1: () => 0,
        y2: "gap",
        key: "year",
        inset: barWidth > 8 ? 1 : 0.5,
        color: "ahead",
      }),
    ),
    rect(gaps, {
      id: "fv-year",
      x1: "x1",
      x2: "x2",
      y1: () => LOW,
      y2: () => HIGH,
      key: "year",
      inset: 0,
      fill: "transparent",
    }),
  ];
}

/** A dashed line at the book’s date, and its label. */
function bookLine(width) {
  const label = width >= 640 ? "The Total Money Makeover, Sept 2003" : "TMMO, 2003";
  return [
    decorative(
      ruleX([BOOK_X], {
        id: "fv-book",
        stroke: "var(--ink)",
        strokeWidth: 1.75,
        strokeDasharray: "4 3",
      }),
    ),
    decorative(
      text([{ x: BOOK_X, y: HIGH, label }], {
        id: "bb-annot-book", // bb-annot: Bluebonnet sets these in italic, as book titles should be
        x: "x",
        y: "y",
        text: "label",
        key: "label",
        anchor: "end",
        dx: -6,
        dy: -10,
        fontSize: 11.5,
        fontWeight: 700,
        fill: "var(--ink)",
      }),
    ),
  ];
}

function gapChart(width) {
  const marked = (years, label) =>
    span(years[0] - 0.5, years.at(-1) + 0.5, { y: [LOW, HIGH], label, labelAt: HIGH });
  const yTicks = [];
  for (let v = LOW; v <= HIGH + 1e-9; v += 0.05) yTicks.push(v);
  return defineChart({
    marks: [
      ...marked(EARLY, "1977–1979"),
      ...marked(CRASH, "2000–2002"),
      ...zeroLine(),
      ...gapBars(width),
      ...bookLine(width),
    ],
    scales: {
      x: {
        scale: scaleLinear().domain([FIRST - 0.5, LAST + 0.5]),
        axis: {
          ticks: { values: range(FIRST, LAST).filter((y) => y % 10 === 0), format: String },
        },
      },
      y: valueAxis({
        domain: [LOW, HIGH],
        nice: false,
        values: yTicks,
        format: (v) => (Math.abs(v) < 1e-9 ? "Even" : signedPct(v, 0)),
      }),
    },
    color: COLORS,
    margin: { top: 28, right: 16, bottom: 28, left: 52 },
    theme,
    focus: "nearest-x",
    tooltip: tipRows(({ year, gap }) => ({
      title: String(year),
      rows: [
        ["Four funds", pct(fourFundReturn(year))],
        ["VFINX", pct(vfinxReturn(year))],
        ["Difference", signedPct(gap)],
        gapInWords(gap),
      ],
    })),
  });
}

function drawGaps() {
  legend($("#fv-legend"), COLORS, { shape: "square" });
  chart($("#fourvf"), gapChart, { height: 300 });
  const number = (key, label, format) => ({
    key,
    label,
    numeric: true,
    format: (v) => format(v),
  });
  const columns = [
    { key: "year", label: "Year" },
    number((d) => fourFundReturn(d.year), "Four funds", pct),
    number((d) => vfinxReturn(d.year), "VFINX", pct),
    number("gap", "Difference", signedPct),
  ];
  figureData($("#fv-fig"), gaps, columns, {
    caption: `The four funds' yearly return minus VFINX’s, ${FIRST}–${LAST}`,
    name: "four-funds-minus-vfinx",
    csv: gaps.map(({ year, gap }) => ({
      year,
      four_funds: +fourFundReturn(year).toFixed(6),
      vfinx: +vfinxReturn(year).toFixed(6),
      difference: +gap.toFixed(6),
    })),
  });
}

// ---------- table: the swap test, finished retirements by length
const SWAP_TESTS = [
  { label: "VFINX as it happened", returnIn: vfinxReturn },
  { label: "VFINX with the four funds’ 2000–2002", returnIn: vfinxWithSwapped(CRASH) },
  { label: "VFINX with the four funds’ 1977–1979", returnIn: vfinxWithSwapped(EARLY) },
  {
    label: "VFINX with the four funds’ 1977–1979 and 2000–2002",
    returnIn: vfinxWithSwapped([...EARLY, ...CRASH]),
  },
  { label: "The four funds as they happened", returnIn: fourFundReturn },
  {
    label: "The four funds, less a 5.75% sales charge up front",
    returnIn: fourFundReturn,
    salesCharge: SALES_CHARGE,
  },
];

/** How many retirements of a length kept up, of all that finished: "12 of 20". */
function keptOf({ returnIn, salesCharge }, years) {
  const finished = range(FIRST, LAST - years + 1).map((start) =>
    retire(returnIn, start, start + years - 1, salesCharge),
  );
  const kept = finished.filter((retirement) => retirement.outcome === "kept");
  return `${kept.length} of ${finished.length}`;
}

function fillSwapTable() {
  const lengths = [20, 25, 30, 40];
  table($("#fv-table"), {
    className: "bb-table--nums bb-table--compact",
    columns: [
      { key: "label", label: "Retirements kept up", text: true, rowHeader: true },
      ...lengths.map((years) => ({
        key: `years${years}`,
        label: `${years} years`,
        text: false,
        value: (test) => keptOf(test, years),
      })),
    ],
  }).update(SWAP_TESTS);
}

// ---------- table: 30-year retirements that began after the book, as they stood at the end of the record
// a dot in the outcome’s color: kept up azure, ran out red, lasted but shrank pale red
const DOT_COLORS = {
  kept: "var(--chart-1)",
  shrank: "color-mix(in srgb, var(--danger) 30%, var(--surface-raised))",
  out: "var(--danger)",
};
const subline = (html) => `<span class="bb-subline">${html}</span>`;

function retirementCell(retirement, start) {
  const { outcome, year, month, lasted, balance, real } = retirement;
  const dot = `<span class="bb-dot bb-dot--square" style="--bb-swatch:${DOT_COLORS[outcome]}"></span>`;
  return outcome === "out"
    ? `${dot}Ran out in ${monthName(month)} ${year}${subline(`after ${yearsAndMonths(lasted)}`)}`
    : `${dot}${toThousand(balance)} today${subline(`${toThousand(real)} in ${start} dollars`)}`;
}

/** Which one did better: money left beats running out, then the bigger balance, or the one that lasted longer. */
function whoIsAhead(four, vfinx, start) {
  const fourOut = four.outcome === "out";
  const vfinxOut = vfinx.outcome === "out";
  if (fourOut !== vfinxOut) return fourOut ? "VFINX" : "Four funds";

  const lead = fourOut ? four.lasted - vfinx.lasted : four.real - vfinx.real;
  const ahead = lead > 0 ? "Four funds" : "VFINX";
  const size = Math.abs(lead);
  if (fourOut) {
    if (size < 6) return `About even${subline("within a few months")}`;
    return ahead + subline(`by ${yearsAndMonths(size)}`);
  }
  if (size < 5000) return `About even${subline("within $5,000")}`;
  return ahead + subline(`by ${toThousand(size)} in ${start} dollars`);
}

function fillAfterTable() {
  const rows = range(BOOK, LAST).map((start) => {
    const four = retire(fourFundReturn, start, LAST);
    const vfinx = retire(vfinxReturn, start, LAST);
    return { start, four, vfinx, ahead: whoIsAhead(four, vfinx, start) };
  });
  const cell = (key) => (row) => retirementCell(row[key], row.start);
  table($("#fv-after"), {
    className: "bb-table--compact fv-after",
    columns: [
      { key: "start", label: "Retired", text: true, rowHeader: true, format: String },
      { key: "four", label: "Four funds", text: true, cell: cell("four") },
      { key: "vfinx", label: "VFINX", text: true, cell: cell("vfinx") },
      {
        key: "ahead",
        label: "Ahead",
        text: true,
        cell: (row) => row.ahead,
        cls: () => "bb-muted",
      },
    ],
  }).update(rows);
}

// ---------- startup
drawGaps();
fillSwapTable();
fillAfterTable();
