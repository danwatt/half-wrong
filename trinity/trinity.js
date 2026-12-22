// The Trinity Study, explained. Two parts:
//  1. #grid: how often the money lasted, by mix and first-year rate: the authors' published table (1999 follow-up,
//     inflation-adjusted, 1926–1997), or the same test rerun on Robert Shiller's monthly data (monthly.js).
//  2. #walk: one retirement, the way the 1999 follow-up kept the money. Each month the check comes out of the whole
//     pot and what is left is set back to the chosen stock/bond mix. Each year's months are added up to show which
//     side paid and which side got topped up.
// Drawn with Bluebonnet 1.2: table() with .bb-table--heat for the grid, floatingTip() for a cell's list; stats() tiles;
// stackedColumns() (TanStack Charts) through chart() for the balances, with the spending as a TanStack tickY across each
// year; figureData() for the year-by-year table and the PNG and CSV buttons; segmented() for the switches.
import { text, tickY } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { $, growth, money, range } from "../common.js";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  slots,
  stackedColumns,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import {
  floatingTip,
  segmented,
  stats,
  table,
  tipHTML,
} from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const DATA = window.MONTHLY;
const START = 1e6;
const YEARS = 30;
const FIRST_START = 1926; // the study's first year
const STUDY_END = 1997; // and the last one in its 1999 follow-up
// prettier-ignore
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const COLOR = { stocks: "var(--chart-1)", bonds: "var(--chart-2)", spend: "var(--ink)" };

// ---------- formats
const thousands = (v) =>
  (v < 0 ? "−" : "") + "$" + Math.round(Math.abs(v) / 1000).toLocaleString("en-US") + "K";
const short = (v) => (v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : thousands(v));
const signedPct = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(1) + "%";
const yearsOf = (n) => `${n} ${n === 1 ? "year" : "years"}`;

// ---------- the monthly record
const monthsOf = (series, year) => {
  const january = (year - DATA.first) * 12;
  return series.slice(january, january + 12);
};
const yearlyReturn = (series, year) => growth(monthsOf(series, year)) - 1;
const inflation = (year) => DATA.infl[year - DATA.first];

/**
 * One retirement, as in the 1999 paper: a check at the end of every month. Each month both sides grow by that month's
 * own return (Shiller's monthly data; the rest of this site spreads each year evenly), the check (a twelfth of the
 * year's spending) comes out, and what is left is set back to the mix. Spending starts at rate × $1,000,000 and is
 * raised each January by the previous year's inflation. A retirement fails the first month the pot can't cover the
 * full check.
 * mix is the share in stocks. Returns a row per year: the January 1 balances, and the year's twelve months summed.
 */
function retire(startYear, mix, rate, years = YEARS) {
  let stocks = START * mix;
  let bonds = START * (1 - mix);
  let spending = START * rate;
  const rows = [];
  for (let k = 0; k < years; k++) {
    const year = startYear + k;
    if (year > DATA.last) break;
    if (k) spending *= 1 + inflation(year - 1);
    const row = {
      year,
      stocks,
      bonds,
      spending,
      stockReturn: yearlyReturn(DATA.stocks, year),
      bondReturn: yearlyReturn(DATA.bonds, year),
      fromStocks: 0,
      fromBonds: 0,
      paid: 0,
    };
    rows.push(row);

    const check = spending / 12;
    const stockMonths = monthsOf(DATA.stocks, year);
    const bondMonths = monthsOf(DATA.bonds, year);
    for (let month = 0; month < 12; month++) {
      stocks *= 1 + stockMonths[month];
      bonds *= 1 + bondMonths[month];
      const total = stocks + bonds;
      if (total < check - 1e-6) {
        row.failedMonth = MONTHS[month];
        row.paid += total;
        return { rows, lasted: false, end: 0 };
      }
      const left = total - check;
      const stocksAfter = left * mix;
      const bondsAfter = left - stocksAfter;
      row.fromStocks += stocks - stocksAfter;
      row.fromBonds += bonds - bondsAfter;
      row.paid += check;
      stocks = stocksAfter;
      bonds = bondsAfter;
    }
  }
  return { rows, lasted: rows.length === years, end: stocks + bonds };
}
window.TRINITY_RUN = retire; // for checking a retirement from the console

// ---------- 1. how often the money lasted
// The study's view is Cooley, Hubbard & Walz (1999), Table 2, inflation-adjusted monthly withdrawals, 1926–1997: its 3%
// to 8% columns (it goes on to 12%). The other two views run the model above.
const RATES = [3, 4, 5, 6, 7, 8];
const RATE_NOTES = { 4: "the 4% rule", 8: "Ramsey" };
const MIXES = [
  { name: "All stocks", stocks: 1 },
  { name: "75/25", stocks: 0.75 },
  { name: "50/50", stocks: 0.5 },
  { name: "25/75", stocks: 0.25 },
  { name: "All bonds", stocks: 0 },
];
// percent that lasted, by length: a row for each mix, a column for each rate
const PUBLISHED = {
  20: [
    [100, 100, 91, 77, 66, 57],
    [100, 100, 94, 77, 66, 51],
    [100, 100, 92, 75, 55, 30],
    [100, 100, 89, 51, 28, 15],
    [100, 96, 57, 23, 15, 13],
  ],
  25: [
    [100, 100, 85, 69, 56, 42],
    [100, 100, 85, 65, 50, 33],
    [100, 100, 79, 52, 31, 15],
    [100, 96, 48, 19, 17, 6],
    [100, 52, 19, 15, 10, 0],
  ],
  30: [
    [100, 98, 81, 65, 56, 44],
    [100, 100, 86, 63, 47, 35],
    [100, 95, 70, 51, 19, 9],
    [100, 74, 26, 19, 7, 0],
    [79, 19, 16, 12, 0, 0],
  ],
};

/** The start years that ran out, by mix and then rate. Each rerun is worked out once. */
const reruns = new Map();
function failedStarts(first, last, years) {
  const key = [first, last, years].join();
  if (!reruns.has(key)) {
    const failures = MIXES.map((mix) =>
      RATES.map((rate) =>
        range(first, last).filter((y) => !retire(y, mix.stocks, rate / 100, years).lasted),
      ),
    );
    reruns.set(key, failures);
  }
  return reruns.get(key);
}

function setUpGrid() {
  const state = { view: "paper", years: "30" };
  const box = $("#grid");
  const tip = floatingTip();
  let failures = null; // from failedStarts(); the published table doesn't say which years ran out

  const grid = table(box, {
    className: "bb-table--compact bb-table--heat",
    columns: [
      { key: "name", label: "Stocks / bonds", rowHeader: true, text: true },
      ...RATES.map((rate, i) => ({
        key: `c${rate}`,
        label: `${rate}%${RATE_NOTES[rate] ? ` <small>${RATE_NOTES[rate]}</small>` : ""}`,
        value: (row) => row.lasted[i],
        format: (v) => `${v}%`,
        // stops at .65, where the ordinary ink still reads in both themes
        attrs: (v) => ({ style: `--bb-heat:${(0.0065 * v).toFixed(3)}` }),
      })),
    ],
  });

  function draw() {
    const years = Number(state.years);
    const published = state.view === "paper";
    const wholeRecord = state.view === "all";
    const first = wholeRecord ? DATA.first : FIRST_START;
    const last = (wholeRecord ? DATA.last : STUDY_END) - years + 1;
    const count = last - first + 1;
    const lastedShare = (failed) => Math.round((100 * (count - failed.length)) / count);

    failures = published ? null : failedStarts(first, last, years);
    grid.update(
      MIXES.map((mix, i) => ({
        name: mix.name,
        lasted: published ? PUBLISHED[years][i] : failures[i].map(lastedShare),
      })),
    );
    $("#grid-count").textContent =
      `${count} overlapping ${years}-year retirements, starting each January from ${first} to ${last}. ` +
      (published
        ? "These are the authors’ own numbers, with corporate bonds."
        : "10-year Treasuries for the bonds. Point at a cell to see which years ran out.");
  }

  box.addEventListener("pointermove", (e) => {
    const cell = e.target.closest?.("td");
    const row = cell?.closest("tr[data-row]");
    const failed = row && failures?.[row.dataset.row]?.[cell.cellIndex - 1];
    if (!failed) {
      tip.hide();
      return;
    }
    const content = failed.length
      ? {
          title: `Retired in these years and ran out (${failed.length})`,
          lines: [failed.join(", ")],
        }
      : { title: "None ran out" };
    tip.show(tipHTML(content), e.clientX, e.clientY);
  });
  box.addEventListener("pointerleave", () => tip.hide());

  const onPick = (key) => (value) => {
    state[key] = value;
    draw();
  };
  segmented($("#grid-view"), { value: state.view, onChange: onPick("view") });
  segmented($("#grid-n"), { value: state.years, onChange: onPick("years") });
  draw();
}

// ---------- 2. one retirement, year by year
/** A mix as the captions name it: all stocks, 50/50, all bonds. */
function mixName(mix) {
  if (mix === 1) return "all stocks";
  if (mix === 0) return "all bonds";
  return `${mix * 100}/${100 - mix * 100}`;
}
const holdsBoth = (mix) => mix > 0 && mix < 1;

/**
 * Which side a year's checks came from, and what was moved to top up the other. A side that ends the year's
 * rebalancing with more put in than taken out paid nothing: the other paid alone.
 */
function whoPaid(row, mix) {
  if (row.failedMonth) {
    return {
      from: `Ran out in ${row.failedMonth}: paid ${money(row.paid)} of ${money(row.spending)}`,
    };
  }
  if (mix === 1) return { from: "Stocks" };
  if (mix === 0) return { from: "Bonds" };
  if (row.fromBonds <= 1e-6) {
    const refill = row.fromBonds < -1 ? `${thousands(-row.fromBonds)} into bonds` : null;
    return { from: "Stocks", alone: "stocks", refill };
  }
  if (row.fromStocks <= 1e-6) {
    const refill = row.fromStocks < -1 ? `${thousands(-row.fromStocks)} into stocks` : null;
    return { from: "Bonds", alone: "bonds", refill };
  }
  return {
    from: `Both: ${thousands(row.fromStocks)} stocks, ${thousands(row.fromBonds)} bonds`,
  };
}

/** Stocks stacked on bonds each January 1, a slot for each of the 30 years, with ten years' spending as a tick. */
function balanceChart(rows, startYear, mix, width) {
  const years = range(startYear, startYear + YEARS - 1);
  const byYear = new Map(rows.map((row) => [row.year, row]));
  const spending = rows.map((row) => ({ year: row.year, tenYears: row.spending * 10 }));

  // $500K steps, at least to $1M; the axis also reaches the spending line, so it stays inside the plot
  const step = 500000;
  const highest = Math.max(
    ...rows.map((row) => row.stocks + row.bonds),
    ...spending.map((s) => s.tenYears),
  );
  const top = Math.max(step * 2, Math.ceil(highest / step) * step);

  const series = [
    { key: "bonds", label: "Bonds", color: COLOR.bonds },
    { key: "stocks", label: "Stocks", color: COLOR.stocks },
  ].map((s) => ({ ...s, values: years.map((y) => byYear.get(y)?.[s.key] ?? null) }));

  const spendingTicks = tickY(spending, {
    id: "spend",
    x: "year",
    y: "tenYears",
    key: "year",
    span: 1,
    stroke: COLOR.spend,
    strokeWidth: 2.5,
  });
  // clear of the bars beside it
  const labelHeight = Math.max(...rows.slice(-3).map((row) => row.stocks + row.bonds));
  const failed = rows.filter((row) => row.failedMonth);
  const ranOutLabel = text(failed, {
    id: "ranout",
    x: "year",
    y: () => labelHeight,
    text: () => "Ran out",
    key: "year",
    anchor: "middle",
    dy: -8,
    fontSize: 12,
    fontWeight: 600,
    fill: "var(--danger)",
  });

  const padding = 0.12;
  return stackedColumns(years, series, {
    padding,
    radius: 0,
    bandAxis: slots(years, {
      padding,
      axis: { ticks: { values: years.filter((_, k) => k % 5 === 0), format: String } },
    }),
    valueAxis: valueAxis({
      domain: [0, top],
      nice: false,
      values: range(0, top / step).map((i) => i * step),
      format: (v) => (v ? "$" + (v / 1e6).toFixed(1).replace(".0", "") + "M" : "$0"),
    }),
    margin: { top: 18, right: 12, bottom: 30, left: width < 480 ? 44 : 56 },
    after: [decorative(spendingTicks), decorative(ranOutLabel)],
    tip: tipRows((d) => {
      const row = byYear.get(d.x);
      return row ? balanceTip(row, mix) : null;
    }),
  });
}

const balanceTip = (row, mix) => ({
  title: `January 1, ${row.year}`,
  rows: [
    ["Stocks", money(row.stocks), COLOR.stocks],
    ["Bonds", money(row.bonds), COLOR.bonds],
    ["This year’s checks", `${money(row.spending / 12)} a month`],
    holdsBoth(mix) ? ["Years of spending in bonds", (row.bonds / row.spending).toFixed(1)] : null,
    row.failedMonth ? ["Ran out in", row.failedMonth] : null,
  ],
});

function drawTiles(result, shown, mix, rate) {
  const last = shown.at(-1);
  const alone = (side) => shown.filter((row) => row.alone === side).length;
  const lowest = Math.min(...shown.map((row) => row.yearsInBonds));
  stats($("#walk-tiles"), [
    {
      label: "How it ended",
      value: result.lasted ? short(result.end) : `Ran out ${last.year}`,
      compare: result.lasted
        ? `left after ${YEARS} years`
        : `${last.failedMonth}, year ${shown.length} of ${YEARS}`,
    },
    {
      label: "A year’s checks",
      value: money(START * rate),
      compare: `the first year, ${money(last.spending)} in ${last.year}`,
    },
    holdsBoth(mix) && {
      label: "Paid by one side alone",
      value: yearsOf(alone("stocks") + alone("bonds")),
      compare: `stocks in ${alone("stocks")}, bonds in ${alone("bonds")}; both chipped in the rest`,
    },
    holdsBoth(mix) && {
      label: "Bonds would cover",
      value: `${shown[0].yearsInBonds.toFixed(1)} years`,
      compare: `of checks at the start, ${lowest.toFixed(1)} at the lowest`,
    },
  ]);
}

const yearColumns = (mix) => [
  { key: "year", label: "Year" },
  { key: "stocks", label: "Stocks, Jan 1", numeric: true, format: money },
  { key: "bonds", label: "Bonds, Jan 1", numeric: true, format: money },
  { key: "spending", label: "Year’s checks", numeric: true, format: money },
  { key: "from", label: "Paid by" },
  ...(holdsBoth(mix)
    ? [
        { key: "refill", label: "Topped up" },
        {
          key: "yearsInBonds",
          label: "Years of checks in bonds",
          numeric: true,
          format: (v) => v.toFixed(1),
        },
      ]
    : []),
  { key: "stockReturn", label: "Stocks’ return", numeric: true, format: signedPct },
  { key: "bondReturn", label: "Bonds’ return", numeric: true, format: signedPct },
];

function setUpWalk() {
  const state = { mix: "0.5", rate: "0.04", startYear: "1966" };

  function draw() {
    const mix = Number(state.mix);
    const rate = Number(state.rate);
    const startYear = Number(state.startYear);
    const result = retire(startYear, mix, rate);
    const shown = result.rows.map((row) => ({
      ...row,
      refill: null,
      ...whoPaid(row, mix),
      yearsInBonds: holdsBoth(mix) ? row.bonds / row.spending : null,
    }));
    const name = mixName(mix);

    drawTiles(result, shown, mix, rate);
    chart($("#walk-plot"), (width) => balanceChart(result.rows, startYear, mix, width), {
      height: 300,
      label: `Stock and bond balances each January 1 of a 30-year retirement from ${startYear}, ${name}, ${rate * 100}% the first year`,
    });
    figureData($("#walk-fig"), shown, yearColumns(mix), {
      summary: "Show every year",
      caption: `Retiring January ${startYear} with ${money(START)}, ${name}, ${rate * 100}% the first year`,
      name: `trinity-${startYear}-${name.replace(/[ /]/g, "-")}-${rate * 100}pct`,
    });
  }

  const onPick = (key) => (value) => {
    state[key] = value;
    draw();
  };
  const yearSelect = $("#walk-year");
  for (const year of range(FIRST_START, DATA.last - YEARS + 1)) {
    yearSelect.add(new Option(year, year));
  }
  yearSelect.value = state.startYear;
  yearSelect.addEventListener("change", () => onPick("startYear")(yearSelect.value));
  segmented($("#walk-mix"), { value: state.mix, onChange: onPick("mix") });
  segmented($("#walk-rate"), { value: state.rate, onChange: onPick("rate") });

  legend($("#walk-legend"), [
    { label: "Stocks on January 1", color: COLOR.stocks, shape: "square" },
    { label: "Bonds", color: COLOR.bonds, shape: "square" },
    { label: "Ten years’ worth of that year’s checks", color: COLOR.spend, shape: "line" },
  ]);
  window.addEventListener("themechange", draw);
  draw();
}

setUpWalk();
setUpGrid();
