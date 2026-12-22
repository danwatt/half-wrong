// The Trinity Study, explained. Three parts:
//  1. #grid: how often the money lasted, by mix and first-year rate: the authors' published table (1999 follow-up,
//     inflation-adjusted, 1926–1997), or the same test rerun on Robert Shiller's monthly data (monthly.js).
//  2. #walk: one retirement, the way the 1999 follow-up kept the money. Each month the check comes out of the whole
//     pot and what is left is set back to the chosen stock/bond mix. Each year's months are added up to show which
//     side paid and which side got topped up.
//  3. #honest: Honest Math's chart of the balance left (honestmath.com, 2021), which George Kamel used in a video, or the
//     same test rerun on monthly.js.
// Drawn with Bluebonnet 1.2: table() with .bb-table--heat for the grids, floatingTip() for a cell's list; stats() tiles;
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

/** Point at a rerun's cell to list the years that ran out. failedAt(row, column) is null when they aren't known. */
function ranOutTips(box, failedAt) {
  const tip = floatingTip();
  box.addEventListener("pointermove", (e) => {
    const cell = e.target.closest?.("td");
    const row = cell?.closest("tr[data-row]");
    const failed = row && failedAt(row.dataset.row, cell.cellIndex - 1);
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
}

const rateLabel = (rate, note) => `${rate}%${note ? ` <small>${note}</small>` : ""}`;

function setUpGrid() {
  const state = { view: "paper", years: "30" };
  const box = $("#grid");
  let failures = null; // from failedStarts(); the published table doesn't say which years ran out

  const grid = table(box, {
    className: "bb-table--compact bb-table--heat",
    columns: [
      { key: "name", label: "Stocks / bonds", rowHeader: true, text: true },
      ...RATES.map((rate, i) => ({
        key: `c${rate}`,
        label: rateLabel(rate, RATE_NOTES[rate]),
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

  ranOutTips(box, (row, column) => failures?.[row]?.[column]);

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

// ---------- 3. the Honest Math chart
// "Retirement Drawdown Simulation," honestmath.com, October 2021: the median balance left, as a multiple of the starting
// balance, over 10,000 simulated runs at each rate. 0 is a dash on the chart. check-honestmath.py works out what it assumes.
const HONEST = {
  mix: 0.7,
  afterTax: 1 - 0.75 * 0.2, // 20% tax on 75% of each withdrawal, taken on top of the spending
  rates: [2, 2.5, 3, 3.5, 4, 4.5, 5],
  years: [20, 25, 30, 35, 40, 45, 50],
  left: [
    [1.61, 1.36, 1.13, 0.89, 0.67, 0.43, 0.17],
    [1.78, 1.44, 1.11, 0.73, 0.4, 0.07, 0],
    [2.07, 1.49, 1.01, 0.5, 0.03, 0, 0],
    [2.38, 1.54, 0.9, 0.19, 0, 0, 0],
    [2.67, 1.59, 0.68, 0, 0, 0, 0],
    [3.04, 1.6, 0.37, 0, 0, 0, 0],
    [3.43, 1.54, 0, 0, 0, 0, 0],
  ],
};
const HONEST_NOTES = { 3: "Kamel", 4: "the 4% rule" };
// the cells Kamel reads out in the video, as years-rate
const READ_OUT = new Set(["30-4", "35-3", "45-3"]);

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * The same grid from real months: every retirement since 1926 that is finished, with the chart's mix and taxes. For each
 * length and rate, the median left in future dollars and in the first year's dollars, and the start years that ran out.
 */
let honestRuns = null;
function rerunHonest() {
  honestRuns ??= HONEST.years.map((years) => {
    const starts = range(FIRST_START, DATA.last - years + 1);
    const prices = starts.map((start) =>
      growth(range(start, start + years - 1).map((year) => inflation(year))),
    );
    return HONEST.rates.map((rate) => {
      const runs = starts.map((start) =>
        retire(start, HONEST.mix, rate / 100 / HONEST.afterTax, years),
      );
      return {
        future: median(runs.map((run) => run.end / START)),
        today: median(runs.map((run, i) => run.end / START / prices[i])),
        failed: starts.filter((_, i) => !runs[i].lasted),
      };
    });
  });
  return honestRuns;
}

function setUpHonest() {
  const box = $("#honest");
  let view = "chart";

  const grid = table(box, {
    className: "bb-table--compact bb-table--heat",
    columns: [
      { key: "years", label: "Years", rowHeader: true, text: true },
      ...HONEST.rates.map((rate, i) => ({
        key: `c${rate}`,
        label: rateLabel(rate, HONEST_NOTES[rate]),
        value: (row) => row.left[i],
        format: (v) => (v ? `${v.toFixed(v < 10 ? 2 : 1)}x` : "–"),
        // full shade at twice the starting balance
        attrs: (v) => ({ style: `--bb-heat:${(0.325 * Math.min(v, 2)).toFixed(3)}` }),
        cls: (_, row) => (READ_OUT.has(`${row.years}-${rate}`) ? "tr-said" : ""),
      })),
    ],
  });

  function draw() {
    const chartView = view === "chart";
    grid.update(
      HONEST.years.map((years, i) => ({
        years,
        left: chartView ? HONEST.left[i] : rerunHonest()[i].map((cell) => cell[view]),
      })),
    );
    const count = (years) => DATA.last - years + 1 - FIRST_START + 1;
    $("#honest-count").textContent = chartView
      ? "The balance left in the middle run of 10,000, where 1.00x is all of the starting money. A dash means at least half of the runs had run out."
      : `The balance left, in ${view === "future" ? "future dollars like the chart’s" : "dollars of the year they retired"}, ` +
        `in the middle retirement of all that started since ${FIRST_START} and finished by ${DATA.last}: ` +
        `${count(20)} of them at 20 years, ${count(50)} at 50. Point at a cell to see which years ran out.`;
  }

  ranOutTips(box, (row, column) => (view === "chart" ? null : rerunHonest()[row]?.[column]?.failed));
  segmented($("#honest-view"), {
    value: view,
    onChange: (value) => {
      view = value;
      draw();
    },
  });
  draw();
}

setUpWalk();
setUpGrid();
setUpHonest();
