// "What if I’m half wrong?" — the book’s couple saving $625 a month for 40 years (age 30 to 70), through every
// real 40-year stretch, against the book’s $7,588,545, its "half wrong" $4 million and "six times wrong" (a sixth).
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: stats() for the tiles, segmented() for the switches, a grouped barChart (TanStack Charts)
// with refLine() goals, figureData() for the folded data table and the PNG and CSV buttons.
import {
  $,
  fourFundReturn,
  inflation,
  money,
  monthlyRate,
  pct,
  range,
  stockReturn,
  vfinxReturn,
} from "../common.js";
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  barChart,
  chart,
  figureData,
  refLine,
  slots,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { esc, segmented, stats } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const MONTHLY = 625;
const BOOK_SUM = 7588545;
const RAISE = 1.04; // a raised deposit grows 4% each January, keeping up with the book’s inflation
const STOCKS_FROM = 1926;
const FUNDS_FROM = window.FUNDS.first;
const LAST_YEAR = window.HIST.last;

// inText: the name inside a sentence
const SERIES = [
  {
    key: "four",
    name: "Four funds",
    inText: "the four funds",
    first: FUNDS_FROM,
    returnIn: fourFundReturn,
  },
  {
    key: "sp",
    name: "S&P 500 index",
    inText: "the S&P 500",
    first: STOCKS_FROM,
    returnIn: stockReturn,
  },
  { key: "vf", name: "VFINX", inText: "VFINX", first: FUNDS_FROM, returnIn: vfinxReturn },
];
// the same colors as the retirement chart in eight/: VFINX is teal, since red reads as a loss
const COLORS = {
  domain: SERIES.map((series) => series.name),
  range: ["var(--chart-1)", "var(--chart-2)", "var(--chart-5)"],
};
const colorOf = (series) => COLORS.range[COLORS.domain.indexOf(series.name)];

// ---------- state
// early: show 1926–1976 too, S&P 500 only
// raise: raise the deposit each January
// len: 40 years saving, age 30 to 70 (the book), or 30 years, age 35 to 65
// goal: "book" measures against the book’s figures; "custom" against a yearly rate the reader picks
const state = { early: false, raise: false, len: 40, goal: "book", rate: 0.12 };

// ---------- formats
const millions = (v) => "$" + (v / 1e6).toFixed(2) + "M";
/** To a tenth of a percent, without a trailing zero: 12%, 9.1% */
const shortPct = (rate) => +(rate * 100).toFixed(1) + "%";
/** In percent, rounded down to a tenth, for "at least" and "the best". */
const floorTenth = (rate) => Math.floor(rate * 1000) / 10;
const listOf = (items) => items.join(", ").replace(/, ([^,]*)$/, ", and $1");
const depositText = () =>
  state.raise ? `${money(MONTHLY)} a month, raised 4% a year` : `${money(MONTHLY)} a month`;

// ---------- the model
/** The rate between lo and hi where tooLow() stops being true, found by halving the gap. */
function findRate(tooLow, lo, hi, steps) {
  for (let i = 0; i < steps; i++) {
    const middle = (lo + hi) / 2;
    if (tooLow(middle)) lo = middle;
    else hi = middle;
  }
  return (lo + hi) / 2;
}

/** The monthly deposit in each year of saving. */
function depositSchedule(years, raise) {
  const deposits = [];
  let deposit = MONTHLY;
  for (let i = 0; i < years; i++) {
    deposits.push(deposit);
    if (raise) deposit *= RAISE;
  }
  return deposits;
}

/** What $625 at the start of each month becomes at one monthly rate. */
const steadyBalance = (monthly, months) =>
  ((MONTHLY * (Math.pow(1 + monthly, months) - 1)) / monthly) * (1 + monthly);

/** The same for a schedule of deposits, at one yearly rate spread evenly over the months. */
function balanceAt(deposits, yearly) {
  const monthly = monthlyRate(yearly);
  let balance = 0;
  for (const deposit of deposits) {
    for (let month = 0; month < 12; month++) balance = (balance + deposit) * (1 + monthly);
  }
  return balance;
}

/**
 * Ramsey’s investment calculator: the yearly rate split into twelve equal months, each deposit added at the end of
 * its month. $625 a month for 40 years gives $7,352,983 at 12% and $5,375,079 at 11%, within $3 of the calculator.
 */
function calculatorBalance(deposits, yearly) {
  const monthly = yearly / 12;
  let balance = 0;
  for (const deposit of deposits) {
    for (let month = 0; month < 12; month++) balance = balance * (1 + monthly) + deposit;
  }
  return balance;
}

/** One saver: a deposit at the start of every month, each year’s return spread evenly over its months. */
function save(series, start, years, raise) {
  const deposits = depositSchedule(years, raise);
  let balance = 0;
  let prices = 1;
  let deposited = 0;
  deposits.forEach((deposit, i) => {
    const monthly = monthlyRate(series.returnIn(start + i));
    for (let month = 0; month < 12; month++) {
      balance = (balance + deposit) * (1 + monthly);
      deposited += deposit;
    }
    prices *= 1 + inflation(start + i);
  });
  return {
    series,
    start,
    end: start + years - 1,
    balance,
    real: balance / prices, // in first-year dollars
    // the steady rates that turn the same deposits into the same balance: a year’s growth, and the calculator’s way
    rate: findRate((rate) => balanceAt(deposits, rate) <= balance, -0.2, 0.4, 60),
    calculatorRate: findRate((rate) => calculatorBalance(deposits, rate) <= balance, -0.3, 0.6, 50),
    deposited,
    lastDeposit: deposits[years - 1],
  };
}

const runCache = {};
/**
 * Every stretch, by series key, for the length, deposit and first year picked. They’re kept, so dragging the goal
 * rate, which doesn’t change them, stays quick.
 */
function allRuns(from, lastStart) {
  const { len, raise } = state;
  const cacheKey = [len, raise, from].join("|");
  runCache[cacheKey] ??= Object.fromEntries(
    SERIES.map((series) => {
      const starts = range(Math.max(series.first, from), lastStart);
      return [series.key, starts.map((start) => save(series, start, len, raise))];
    }),
  );
  return runCache[cacheKey];
}

// ---------- goals: three for each view, highest first (the full figure, half of it, a sixth)
// name: in sentences; label: beside its line on the chart; short: in the tiles
const GOALS_40 = [
  { value: BOOK_SUM, label: "$7.59M, the book", name: "the book’s $7.59 million" },
  { value: 4e6, label: "$4M, “half wrong”", name: "“half wrong”, $4 million", short: "$4 million" },
  {
    value: BOOK_SUM / 6,
    label: "$1.26M, “six times wrong”",
    name: "“six times wrong”, $1.26 million",
  },
];

// The book’s own rate is the monthly growth that turns $625 at the start of each month for 40 years into $7,588,545
// (about 1.0057% a month). A 30-year saver is measured against what that same rate gives over 30 years.
const BOOK_MONTHLY_RATE = findRate((rate) => steadyBalance(rate, 480) < BOOK_SUM, 0.005, 0.02, 80);
const BOOK_SUM_30 = steadyBalance(BOOK_MONTHLY_RATE, 360);
const GOALS_30 = [
  {
    value: BOOK_SUM_30,
    label: `${millions(BOOK_SUM_30)}, the book’s math`,
    name: `the book’s math for 30 years, ${millions(BOOK_SUM_30)}`,
  },
  halfGoal(BOOK_SUM_30, `half the book’s math, ${millions(BOOK_SUM_30 / 2)}`),
  sixthGoal(BOOK_SUM_30),
];

function halfGoal(total, short) {
  const half = millions(total / 2);
  return { value: total / 2, label: `${half}, half`, name: `half of that, ${half}`, short };
}

function sixthGoal(total) {
  const sixth = millions(total / 6);
  return { value: total / 6, label: `${sixth}, a sixth`, name: `a sixth of it, ${sixth}` };
}

/** For a rate the reader picks: what the calculator promises, half of it, and a sixth. */
function customGoals() {
  const total = calculatorBalance(depositSchedule(state.len, state.raise), state.rate);
  const rate = shortPct(state.rate);
  return [
    {
      value: total,
      label: `${millions(total)}, ${rate} a year`,
      name: `${millions(total)}, what ${rate} a year promises`,
      short: `${rate} a year, ${millions(total)}`,
    },
    halfGoal(total, `half of ${rate}, ${millions(total / 2)}`),
    sixthGoal(total),
  ];
}

const countReached = (runs, goal) => runs.filter((run) => run.balance >= goal.value).length;

/** The highest goal a stretch reached, in words. */
function status(run, [full, half, sixth]) {
  if (run.balance >= full.value) return `reached ${full.name}`;
  if (run.balance >= half.value) return `reached ${half.name}`;
  if (run.balance >= sixth.value) return `reached only ${sixth.name}`;
  return `short of even ${sixth.name}`;
}

// ---------- drawing
/** Everything the parts of the page draw from, worked out from the state. */
function currentView() {
  const custom = state.goal === "custom";
  const bookGoals = state.len === 40 ? GOALS_40 : GOALS_30;
  const from = state.early ? STOCKS_FROM : FUNDS_FROM;
  const lastStart = LAST_YEAR - state.len + 1;
  return {
    custom,
    goals: custom ? customGoals() : bookGoals,
    startYears: range(from, lastStart),
    runs: allRuns(from, lastStart),
  };
}

function draw() {
  const view = currentView();
  drawControls(view);
  showNotes(view);
  drawTiles(view);
  if (view.custom) drawCustomNote(view);
  drawTitles(view);
  legend($("#sv-legend"), COLORS);
  drawChart(view);
  drawData(view);
}

function drawControls({ custom }) {
  switches.len.set(String(state.len));
  switches.deposit.set(state.raise ? "raise" : "flat");
  switches.goal.set(state.goal);
  $("#sv-rate-wrap").hidden = !custom;
  $("#sv-rate-out").textContent = shortPct(state.rate);
}

/** Shows the note and verdict written for this length, deposit and goal. */
function showNotes({ custom }) {
  const forty = state.len === 40;
  const show = (selector, visible) => {
    $(selector).hidden = !visible;
  };
  show("#sv-note-flat", !custom && forty && !state.raise);
  show("#sv-verdict-flat", !custom && forty && !state.raise);
  show("#sv-note-raise", !custom && forty && state.raise);
  show("#sv-verdict-raise", !custom && forty && state.raise);
  show("#sv-note-30-flat", !custom && !forty && !state.raise);
  show("#sv-note-30-raise", !custom && !forty && state.raise);
  show("#sv-note-custom", custom);
}

/** A tile for each series: how many stretches reached the goal that matters most. */
function drawTiles({ custom, goals, runs }) {
  const bookTile = (series, stretches) => {
    const [full, half, sixth] = goals.map((goal) => countReached(stretches, goal));
    return {
      label: `${series.name}: reached ${goals[1].short}`,
      value: `${half} of ${stretches.length}`,
      compare: `<b>${full}</b> reached ${goals[0].name}; <b>${sixth}</b> beat ${millions(goals[2].value).replace("M", " million")}.`,
    };
  };
  const customTile = (series, stretches) => {
    const [full, half] = goals.map((goal) => countReached(stretches, goal));
    const rates = stretches.map((run) => run.calculatorRate);
    const lowest = floorTenth(Math.min(...rates));
    const highest = floorTenth(Math.max(...rates));
    return {
      label: `${series.name}: reached ${goals[0].short}`,
      value: `${full} of ${stretches.length}`,
      compare: `<b>${half}</b> reached half. As a calculator rate, every stretch grew at least ${lowest}% a year, the best ${highest}%.`,
    };
  };
  const tiles = SERIES.map((series) => {
    const stretches = runs[series.key];
    const tile = custom ? customTile(series, stretches) : bookTile(series, stretches);
    const saving = `Saving from ${stretches[0].start}–${stretches.at(-1).start}.`;
    return { ...tile, compare: `${tile.compare} ${saving}` };
  });
  stats($("#sv-tiles"), tiles);
}

function drawCustomNote({ goals, runs }) {
  const reached = SERIES.map(({ key, inText }) => {
    return `${inText} ${countReached(runs[key], goals[0])} of ${runs[key].length}`;
  });
  const lowest = SERIES.map(({ key, inText }) => {
    return `${inText} ${floorTenth(Math.min(...runs[key].map((run) => run.calculatorRate)))}%`;
  });
  const deposits = depositText() + (state.raise ? "," : "");
  $("#sv-note-custom").innerHTML = esc(
    `Figured the way Ramsey’s investment calculator does it, with the yearly rate split into twelve equal months and each deposit added at the end of its month, ${deposits} for ${state.len} years at ${shortPct(state.rate)} a year comes to ${money(goals[0].value)}. Stretches that reached it: ${listOf(reached)}. The highest rate every stretch reached: ${listOf(lowest)}.`,
  );
}

/** The figure’s title says what the chart shows: how many stretches reached the top two goals. */
function drawTitles({ custom, goals, runs }) {
  const all = Object.values(runs).flat();
  const reachedFull = countReached(all, goals[0]);
  const reachedHalf = countReached(all, goals[1]);
  const full = custom
    ? `what ${shortPct(state.rate)} a year promises`
    : goals[0].name.replace(/^the book’s math for 30 years, /, "the book’s math, ");
  const half = custom ? "half of it" : goals[1].short;

  let title = `No stretch reached ${full}`;
  if (reachedFull) title = `${reachedFull} of ${all.length} stretches reached ${full}`;
  if (reachedHalf > reachedFull) title += `; ${reachedHalf} of ${all.length} reached ${half}`;
  $("#sv-title").textContent = title;

  const lines = custom ? "what that rate promises, half and a sixth" : "the book’s goals";
  $("#sv-sub").textContent =
    `Balance after ${state.len} years of ${depositText()}, by first year of saving, ` +
    `in dollars of the year it ended. Dashed lines are ${lines}.`;
}

// ---------- chart: one group of bars per start year, against the goals
const MARGIN = { left: 56, right: 176 };

/** The goal lines, labeled in the right margin, past the last group of bars. */
function goalLines({ custom, goals }, years) {
  // the band step is the plot width over n + padding
  const goalLine = (value, label, opts) => (size) =>
    refLine(value, {
      label,
      at: years.at(-1),
      dx: (size.width - MARGIN.left - MARGIN.right) / (years.length + 0.25) + 8,
      ...opts,
    });
  const bookForty = state.len === 40 && !custom;
  const lines = goals.map(({ value, label }, i) =>
    goalLine(value, label, { strong: i === 0, dy: i === 1 && bookForty ? -2 : 4 }),
  );
  // the book calls $4 million "half wrong", but half of its figure is $3.79 million
  if (bookForty) lines.push(goalLine(BOOK_SUM / 2, "$3.79M, actually half", { dy: 12 }));
  return lines;
}

/** Labels every start year when there are few, else every fifth or tenth (30 years of saving has 20 stretches). */
function yearSlots(years) {
  let every = 1;
  if (years.length > 10) every = 5;
  if (years.length > 20) every = 10;
  return slots(years, {
    axis: {
      label: every === 1 ? "Years saving" : "First year saving",
      ticks: {
        values: years.filter((year) => +year % every === 0),
        format: (year) => (every === 1 ? `${year}–${+year + state.len - 1}` : year),
      },
    },
  });
}

function balanceAxis(goals, rows) {
  const top = Math.ceil(Math.max(goals[0].value, ...rows.map((row) => row.balance)) / 1e6) * 1e6;
  const step = top > 8e6 ? 2e6 : 1e6;
  return valueAxis({
    domain: [0, top],
    nice: false,
    values: Array.from({ length: top / step + 1 }, (_, i) => i * step),
    format: (v) => (v ? "$" + v / 1e6 + "M" : "$0"),
  });
}

function stretchTip(run, points, goals) {
  const deposited = `${money(run.deposited)} in all`;
  return {
    title: `Saving ${run.start}–${run.end}`,
    rows: [
      state.raise
        ? `${depositText()} to ${money(run.lastDeposit)}; ${deposited}`
        : `${depositText()} for ${state.len} years, ${deposited}`,
      ...points.map(({ datum }) => [
        `${datum.series}: ${status(datum.run, goals)}`,
        money(datum.balance),
        colorOf(datum.run.series),
      ]),
    ],
  };
}

function drawChart(view) {
  const { goals, runs } = view;
  const years = view.startYears.map(String);
  const rows = SERIES.flatMap((series) =>
    runs[series.key].map((run) => ({
      year: String(run.start),
      series: series.name,
      balance: run.balance,
      run,
    })),
  );
  const bars = barChart(rows, {
    x: "year",
    y: "balance",
    z: "series",
    group: true,
    domain: years,
    color: COLORS,
    margin: MARGIN,
    valueAxis: balanceAxis(goals, rows),
    bandAxis: yearSlots(years),
    after: goalLines(view, years),
    tip: tipRows((d, points) => stretchTip(d.run, points, goals)),
  });
  const goalNames = goals.map((goal) => goal.name).join(", ");
  chart($("#sv"), bars, {
    height: 340,
    label: `What $625 a month for ${state.len} years became, for every ${state.len}-year stretch shown, against ${goalNames}`,
  });
}

// ---------- the folded data table, and the PNG and CSV buttons
function drawData({ custom, goals, runs }) {
  const rows = SERIES.flatMap((series) => runs[series.key]);
  const yearlyRate = (v) => pct(v); // a column’s format also gets the row, which pct() would take for digits
  const columns = [
    { key: (run) => run.series.name, label: "Series" },
    { key: (run) => `${run.start}–${run.end}`, label: "Saving" },
    { key: "balance", label: "Balance at the end", numeric: true, format: money },
    { key: "real", label: "In first-year dollars", numeric: true, format: money },
    { key: "rate", label: "Grew at, a year", numeric: true, format: yearlyRate },
  ];
  if (custom) {
    const label = "As a calculator rate";
    columns.push({ key: "calculatorRate", label, numeric: true, format: yearlyRate });
  }
  columns.push({ key: (run) => status(run, goals), label: "Goal" });

  figureData($("#sv-fig"), rows, columns, {
    caption: `$625 a month for ${state.len} years${state.raise ? ", raised 4% a year" : ""}, every stretch shown`,
    name: `saving-625-${state.len}y${state.raise ? "-raised" : ""}`,
    csv: rows.map((run) => ({
      series: run.series.name,
      first_year: run.start,
      last_year: run.end,
      deposited: Math.round(run.deposited),
      balance: Math.round(run.balance),
      balance_first_year_dollars: Math.round(run.real),
      yearly_rate: +run.rate.toFixed(5),
      calculator_rate: +run.calculatorRate.toFixed(5),
    })),
  });
}

// ---------- controls
/** Changes some of the state and redraws. */
function update(changes) {
  Object.assign(state, changes);
  draw();
}

const switches = {
  len: segmented($("#sv-len"), { onChange: (value) => update({ len: +value }) }),
  deposit: segmented($("#sv-deposit"), {
    onChange: (value) => update({ raise: value === "raise" }),
  }),
  goal: segmented($("#sv-goal"), { onChange: (value) => update({ goal: value }) }),
};
$("#sv-early").addEventListener("change", (e) => update({ early: e.target.checked }));
$("#sv-rate").addEventListener("input", (e) => update({ rate: +e.target.value / 100 }));

// Links in the text set the chart to what they describe, e.g. data-sv='{"goal":"custom","rate":9.1,"early":true}'.
// Their keys are the state’s, with the rate in percent.
function followLink(link) {
  const { rate, ...changes } = JSON.parse(link.dataset.sv);
  if (rate != null) {
    changes.rate = rate / 100;
    $("#sv-rate").value = rate;
  }
  update(changes);
  $("#sv-early").checked = state.early;
  $("#h-results").scrollIntoView({ behavior: "smooth", block: "start" });
}
document.querySelectorAll("[data-sv]").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    followLink(link);
  });
});

draw();
