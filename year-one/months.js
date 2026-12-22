// "The first two years, check by check": the withdrawals month by month, for each way of taking the money out.
// On Bluebonnet 1.2: segmented() for the switches, stats() for the figures, table() for every option at once,
// floatingTip() for the Needed to keep up cells; the month table is table() too, a section for each year. The hover
// math in it is this page’s, shown by the c- classes in index.html.
import { $, monthlyRate, range } from "../common.js";
import {
  esc,
  floatingTip,
  segmented,
  stats,
  table,
} from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LATER_YEARS = [5, 10, 15, 20, 25, 30];
const BOOK = { start: 500000, growth: 12, inflation: 4, draw: 8 }; // as in the fields: rates in percent

// The year runs in half-month steps. A check at step s leaves at the start of it; step 24 is December 31, after the
// growth. atEnd: the checks leave at the end of a month, after its growth (step 2k + 2 closes month k), and the month
// table shows them in that month.
const STEPS = 24;
const SCHEDULES = {
  jan: { name: "Once a year, Jan 1", steps: [0], atEnd: false },
  dec: { name: "Once a year, Dec 31", steps: [24], atEnd: true },
  end: { name: "Monthly, at month end", steps: range(0, 11).map((k) => 2 * k + 2), atEnd: true },
  month: { name: "Monthly, on the 1st", steps: range(0, 11).map((k) => 2 * k), atEnd: false },
  semi: { name: "Twice a month, 1st and 16th", steps: range(0, 23), atEnd: false },
};
const isOnce = (when) => SCHEDULES[when].steps.length === 1;

// ---------- state: the choices live in the address so a link opens the same view
// when: a key of SCHEDULES. shape: "even" checks all year, or "rising" with prices
const state = { when: "end", shape: "even" };

function readAddress() {
  if (location.hash === "#rising") {
    state.shape = "rising";
    return;
  }
  const query = new URLSearchParams(location.hash.slice(1));
  if (SCHEDULES[query.get("when")]) state.when = query.get("when");
  if (query.get("checks") === "rising") state.shape = "rising";
}

function writeAddress(shape) {
  const checks = shape === "rising" ? "&checks=rising" : "";
  history.replaceState(null, "", `#when=${state.when}${checks}`);
}

const inputs = {
  start: $("#in-start"),
  growth: $("#in-growth"),
  inflation: $("#in-infl"),
  draw: $("#in-draw"),
};

/** The numbers in the fields, rates as decimals; a field left blank counts as the book’s number. */
function readInputs() {
  const read = (key) => {
    const value = parseFloat(inputs[key].value);
    return isFinite(value) ? value : BOOK[key];
  };
  return {
    start: Math.max(1, read("start")),
    growth: read("growth") / 100,
    inflation: read("inflation") / 100,
    draw: read("draw") / 100,
  };
}

// ---------- the model
/** A year’s checks: when each leaves (a half-month step) and its share of the year’s budget. */
function scheduleChecks(when, shape, inflation) {
  const { steps, atEnd } = SCHEDULES[when];
  const sizes = steps.map((step) =>
    shape === "rising" ? Math.pow(1 + inflation, step / STEPS) : 1,
  );
  const total = sizes.reduce((sum, size) => sum + size, 0);
  return steps.map((step, i) => ({ step, share: sizes[i] / total, atEnd }));
}

const halfMonthRate = (yearly) => Math.pow(1 + yearly, 1 / STEPS) - 1;
const budgetIn = ({ start, draw, inflation }, year) => start * draw * Math.pow(1 + inflation, year);

/** The first-year spending rate at which the balance ends each year exactly 1 + inflation bigger. */
function sustainableRate(checks, { growth, inflation }) {
  const cost = checks.reduce(
    (sum, check) => sum + check.share * Math.pow(1 + growth, 1 - check.step / STEPS),
    0,
  );
  return (growth - inflation) / cost;
}

/** The year the money runs out, or null if it lasts 100 years. */
function yearItRunsOut(checks, params) {
  const growth = halfMonthRate(params.growth);
  let balance = params.start;
  for (let year = 0; year < 100; year++) {
    const budget = budgetIn(params, year);
    for (let step = 0; step <= STEPS; step++) {
      for (const check of checks.filter((c) => c.step === step)) {
        balance -= budget * check.share;
        if (balance <= 0) return year + 1;
      }
      if (step < STEPS) balance *= 1 + growth;
    }
  }
  return null;
}

/** The years month by month: what each month started with, paid out, grew by and ended with, and what it needed. */
function runMonths(checks, params, years = 30) {
  const { start, inflation } = params;
  const growthRate = halfMonthRate(params.growth);
  const inflationRate = monthlyRate(inflation);
  const months = [];
  let balance = start;
  let needed = start; // to keep up with prices
  let emptyMonth = null; // the month the money ran out, counted from 0

  for (let index = 0; index < 12 * years; index++) {
    const year = Math.floor(index / 12);
    const month = index % 12;
    const budget = budgetIn(params, year);
    const row = { year, month, budget, start: balance, out: 0, checksPaid: 0, growth: 0 };

    const pay = (step, atEnd) => {
      for (const check of checks) {
        if (check.step !== step || check.atEnd !== atEnd) continue;
        const amount = Math.min(budget * check.share, balance);
        balance -= amount;
        row.out += amount;
        row.checksPaid++;
        if (balance <= 1e-6 && emptyMonth == null) emptyMonth = index;
      }
    };
    for (const step of [2 * month, 2 * month + 1]) {
      pay(step, false);
      const growth = balance * growthRate;
      balance += growth;
      row.growth += growth;
    }
    pay(2 * month + 2, true);

    const nextNeeded = start * Math.pow(1 + inflationRate, index + 1);
    months.push({
      ...row,
      end: balance,
      priceRise: nextNeeded / start - 1,
      inflationShare: nextNeeded - needed,
      needed: nextNeeded,
      gap: balance - nextNeeded,
      emptyMonth,
    });
    needed = nextNeeded;
  }
  return months;
}

/** One year of runMonths(), with the same fields as a month. */
function sumYear(allMonths, year) {
  const months = allMonths.filter((row) => row.year === year);
  const sum = (key) => months.reduce((total, row) => total + row[key], 0);
  const { end, priceRise, needed, gap, emptyMonth } = months[11];
  return {
    months,
    budget: months[0].budget,
    start: months[0].start,
    out: sum("out"),
    growth: sum("growth"),
    inflationShare: sum("inflationShare"),
    end,
    priceRise,
    needed,
    gap,
    emptyMonth,
  };
}

// ---------- formats
// These two differ from money() and pct() in common.js for negative numbers: a loss of exactly 50 cents rounds toward
// zero, and a negative percentage has a plain hyphen.
const dollars = (v) => (v < 0 ? "−" : "") + "$" + Math.abs(Math.round(v)).toLocaleString("en-US");
const percent = (v, digits = 2) => (100 * v).toFixed(digits) + "%";
/** 12% when it’s a whole percent, else 12.25% */
const rate = (v) => percent(v, Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? 0 : 2);

// ahead of the balance needed to keep up, or behind it
const isEven = (gap) => Math.abs(gap) < 0.5;
const gapText = (gap) => `${gap < 0 ? "−" : "+"}${dollars(Math.abs(gap))}`;
function gapClass(gap) {
  if (isEven(gap)) return "even";
  return gap < 0 ? "behind" : "ahead";
}

// ---------- drawing
/** Everything the parts of the page draw from, worked out from the state and the fields. */
function currentView() {
  const params = readInputs();
  const once = isOnce(state.when);
  const shape = once ? "even" : state.shape;
  const checks = scheduleChecks(state.when, shape, params.inflation);
  const months = runMonths(checks, params);
  return {
    params,
    once,
    shape,
    checks,
    months,
    year1: sumYear(months, 0),
    year2: sumYear(months, 1),
    monthGrowth: monthlyRate(params.growth),
    monthInflation: monthlyRate(params.inflation),
  };
}

function draw() {
  const view = currentView();
  drawControls(view);
  writeAddress(view.shape);
  writeIntro(view);
  drawMonthlyGap(view);
  drawMonthTable(view);
  drawSummary(view);
  writeWhereGrowthWent(view);
  drawComparison(view);
}

function drawControls({ params, once, shape, checks, year1 }) {
  switches.when.set(state.when);
  switches.shape.set(shape);
  document.querySelectorAll("#shape [data-value]").forEach((button) => {
    button.disabled = once;
  });

  let hint = "Every check in a year the same.";
  if (once) hint = "One check a year: nothing to spread.";
  else if (shape === "rising") {
    const step = Math.pow(1 + params.inflation, 1 / checks.length) - 1;
    hint = `Each check ${percent(step, 3)} bigger than the last; the year still adds up to ${dollars(year1.budget)}.`;
  }
  $("#shape-hint").textContent = hint;
}

/** How year one’s budget comes out, in words. */
function describeChecks({ shape, checks, year1 }) {
  const budget = dollars(year1.budget);
  const first = dollars(checks[0].share * year1.budget);
  const last = dollars(checks.at(-1).share * year1.budget);
  const amounts = shape === "rising" ? `rising from ${first} to ${last}` : `of ${first}`;
  const descriptions = {
    jan: `all ${budget} on January 1, before any growth`,
    dec: `all ${budget} on December 31, after the year’s growth`,
    end: `twelve checks ${amounts}, at the end of each month`,
    month: `twelve checks ${amounts}, on the 1st of each month`,
    semi: `24 checks ${amounts}, on the 1st and 16th`,
  };
  return descriptions[state.when];
}

function writeIntro(view) {
  const { params, year1, year2, monthGrowth, monthInflation } = view;
  const growth = rate(params.growth);
  const inflation = rate(params.inflation);
  $("#lede").textContent =
    `${dollars(params.start)} earning ${growth} a year, with prices rising ${inflation} a year. Year one’s budget is ${dollars(year1.budget)}, taken as ${describeChecks(view)}. In year two the budget gets a ${inflation} raise to ${dollars(year2.budget)}. To keep up, the balance has to grow as fast as prices.`;

  const timing = {
    dec: " The December check leaves after December’s growth.",
    end: " Each check leaves at the end of its month, after that month’s growth.",
  };
  $("#rule").textContent =
    `What stays invested earns ${percent(monthGrowth, 4)} a month (${percent(halfMonthRate(params.growth), 4)} every half month), which compounds to ${growth} a year. Prices rise ${percent(monthInflation, 4)} a month, which compounds to ${inflation}.` +
    (timing[state.when] ?? "");
}

/** The monthly gap, simple and compounded, against the real return and the book’s subtraction. */
function drawMonthlyGap({ params, monthGrowth, monthInflation }) {
  const gap = monthGrowth - monthInflation;
  const compounded = percent(Math.pow(1 + gap, 12) - 1);
  const realReturn = percent((1 + params.growth) / (1 + params.inflation) - 1);
  const growth = rate(params.growth);
  const inflation = rate(params.inflation);
  stats($("#gap"), [
    {
      label: "Gap a month",
      value: percent(gap, 4),
      compare: `${percent(monthGrowth, 4)} growth − ${percent(monthInflation, 4)} prices`,
    },
    { label: "Gap × 12", value: percent(12 * gap), compare: "twelve months added up" },
    {
      label: "Gap compounded 12 months",
      value: compounded,
      compare: `(1 + ${percent(gap, 4)})<sup>12</sup> − 1`,
    },
    {
      label: "Real return",
      value: realReturn,
      compare: `(1 + ${growth}) ÷ (1 + ${inflation}) − 1`,
    },
    {
      label: "The book’s subtraction",
      value: `<span class="book">${percent(params.growth - params.inflation)}</span>`,
      compare: `${growth} − ${inflation}, once a year`,
    },
  ]);

  const monthFactor = 1 + monthGrowth;
  const priceFactor = 1 + monthInflation;
  $("#gap-note").textContent =
    `Compounded over twelve months, the monthly gap comes to ${compounded}. That is close to the real return of ${realReturn}, how fast money grows after inflation; the small difference is that dividing, not subtracting, is the exact way to take inflation out (${monthFactor.toFixed(6)} ÷ ${priceFactor.toFixed(6)} = ${(monthFactor / priceFactor).toFixed(6)} a month). None of these is ${rate(params.growth - params.inflation)}. The book’s ${growth} − ${inflation} is a once-a-year subtraction that holds only when the year’s money leaves on December 31, after the growth.`;
}

// ---------- the month table: a section for each of the first two years, closed by its total, then the later years
// The cells for taken out and ahead or behind carry two versions, a dash or "even" to read and $0 for the hover math.
const NOTHING_OUT = `<span class="dash">–</span><span class="zero">$0</span>`;
const EVEN = `<span class="dash">even</span><span class="zero">$0</span>`;

/** math: the cell also carries the hover math (end − needed). */
const gapCell = (gap) => ({
  html: isEven(gap) ? EVEN : gapText(gap),
  cls: `${gapClass(gap)} c-gap`,
  math: true,
});

/** In place of the gap, once the money is gone by the end of this year. */
function emptyCell(emptyMonth, year) {
  const before = emptyMonth < 12 * (year - 1);
  const what = before ? "ran out" : `runs out in ${MONTHS[emptyMonth % 12]}`;
  return { html: `${what} (year ${Math.floor(emptyMonth / 12) + 1})`, cls: "behind", math: false };
}

/** Needed to keep up: the prior target plus this period’s inflation. */
const neededTip = ({ needed, inflationShare }, label) =>
  `${label} ${dollars(needed - inflationShare)} + inflation’s share ${dollars(inflationShare)} = ${dollars(needed)}`;

const takenOutClass = (out) => `c-out ${out ? "out" : "none"}`;

/** A year’s twelve months. Each row carries the year’s total, for the section to close with. */
function monthRows(yearSum, year) {
  const totalTip = year === 1 ? "Starting balance" : `Target at the start of year ${year}`;
  const total = {
    ...yearSum,
    label: `Year ${year}`,
    outHTML: dollars(yearSum.out),
    outClass: "c-out",
    tip: neededTip(yearSum, totalTip),
    gap: gapCell(yearSum.gap),
  };
  return yearSum.months.map((row) => {
    const number = 12 * (year - 1) + row.month + 1;
    const count = row.checksPaid > 1 ? ` <small class="muted">(${row.checksPaid})</small>` : "";
    return {
      ...row,
      section: String(year),
      total,
      label: `${number} · ${MONTHS[row.month]}`,
      outHTML: row.out ? dollars(row.out) + count : NOTHING_OUT,
      outClass: takenOutClass(row.out),
      tip: neededTip(row, number === 1 ? "Starting balance" : "Last month’s target"),
      gap: gapCell(row.gap),
    };
  });
}

/** One later year, as a single row. */
function laterRow(yearSum, year) {
  const { out, budget, gap, emptyMonth } = yearSum;
  const short = out && out < budget - 0.5;
  const ofBudget = short ? ` <small class="muted">of ${dollars(budget)}</small>` : "";
  return {
    ...yearSum,
    section: "later",
    label: `Year ${year}`,
    outHTML: (out ? dollars(out) : NOTHING_OUT) + ofBudget,
    outClass: takenOutClass(out),
    tip: neededTip(yearSum, `Target at the start of year ${year}`),
    gap: emptyMonth == null ? gapCell(gap) : emptyCell(emptyMonth, year),
  };
}

const monthColumns = (monthGrowth) => [
  { key: "label", label: "Month", text: true },
  { key: "start", label: "Start", format: dollars, cls: () => "c-start" },
  { key: "out", label: "Taken out", cell: (row) => row.outHTML, cls: (v, row) => row.outClass },
  {
    key: "growth",
    label: `Growth (${percent(monthGrowth, 4)} a month)`,
    format: dollars,
    cls: () => "c-grow",
  },
  {
    key: "end",
    label: "End",
    format: dollars,
    cls: () => "c-end",
    attrs: () => ({ tabindex: 0 }),
  },
  {
    key: "priceRise",
    label: "Prices up since the start",
    format: (v) => percent(v),
    className: "grp",
  },
  {
    key: "inflationShare",
    label: "Inflation’s share this month",
    format: dollars,
    cls: () => "c-share",
  },
  {
    key: "needed",
    label: "Needed to keep up",
    format: dollars,
    cls: () => "c-need",
    attrs: (v, row) => ({ tabindex: 0, "data-tip": row.tip }),
  },
  {
    key: "gap",
    label: "Ahead or behind",
    cell: (row) => row.gap.html,
    cls: (v, row) => row.gap.cls,
    attrs: (v, row) => ({ tabindex: row.gap.math ? 0 : null }),
    className: "grp",
  },
];

/** Sizes each column for its widest state (every hover style on), then pins it there. */
function lockColumns() {
  const months = $("#months");
  const heads = [...months.tHead.rows[0].cells];
  heads.forEach((th) => {
    th.style.width = "";
  });
  months.classList.add("measure");
  const widths = heads.map((th) => Math.ceil(th.getBoundingClientRect().width));
  months.classList.remove("measure");
  heads.forEach((th, i) => {
    th.style.width = widths[i] + "px";
  });
}

function drawMonthTable({ months, year1, year2, monthGrowth }) {
  const rows = [
    ...monthRows(year1, 1),
    ...monthRows(year2, 2),
    ...LATER_YEARS.map((year) => laterRow(sumYear(months, year - 1), year)),
  ];
  monthTable.update(rows, { columns: monthColumns(monthGrowth) });
  lockColumns();

  const { growth, inflationShare, out } = year1.months[0];
  $("#cols").textContent =
    `Inflation’s share is how much the balance has to rise that month just to keep up with prices. Growth minus inflation’s share is what the month leaves to spend: in January, ${dollars(growth)} − ${dollars(inflationShare)} = ${dollars(growth - inflationShare)}` +
    (out ? `, against ${dollars(out)} taken out.` : ", with nothing taken out yet.") +
    (state.when === "semi" ? " (2) marks a month with two checks." : "");
}

// ---------- the two years, added up
const colored = (cls, value) => `<span class="${cls}">${value}</span>`;

function yearEndStat({ gap, end, needed }, year) {
  const label = `End of year ${year}`;
  if (isEven(gap)) {
    const compare = `exactly ${dollars(needed)}, in step with prices`;
    return { label, value: colored("good", "Even"), compare };
  }
  return {
    label,
    value: colored(gap < 0 ? "bad" : "good", gapText(gap)),
    compare: `${dollars(end)} against ${dollars(needed)} needed`,
  };
}

function lastsStat({ params, checks }, sustainable) {
  const label = `At ${rate(params.draw)}, the money`;
  const gone = yearItRunsOut(checks, params);
  if (gone) {
    const compare = `with the budget raised ${rate(params.inflation)} a year`;
    return { label, value: colored("bad", `Runs out in year ${gone}`), compare };
  }
  const keepsUp = params.draw <= sustainable + 1e-9;
  return {
    label,
    value: colored("good", "Lasts"),
    compare: keepsUp ? "and keeps up for good" : "at least 100 years, but falls behind prices",
  };
}

function drawSummary(view) {
  const { params, checks, year1, year2 } = view;
  const sustainable = sustainableRate(checks, params);
  stats($("#sum"), [
    yearEndStat(year1, 1),
    yearEndStat(year2, 2),
    {
      label: "Most you can spend and keep up",
      value: percent(sustainable),
      compare: `${dollars(sustainable * params.start)} the first year, on this schedule`,
    },
    lastsStat(view, sustainable),
  ]);

  const bold = (v) => `<b>${dollars(v)}</b>`;
  const toSpend = ({ growth, inflationShare }) => bold(growth - inflationShare);
  $("#eq").innerHTML =
    `Year one: ${bold(year1.growth)} growth − ${bold(year1.inflationShare)} inflation = ${toSpend(year1)} to spend, against ${bold(year1.out)} taken out. ` +
    `Year two: ${bold(year2.growth)} − ${bold(year2.inflationShare)} = ${toSpend(year2)}, against ${bold(year2.out)}.`;
}

/** Where year one’s growth went: what the whole balance would have earned, and what leaving early cost. */
function writeWhereGrowthWent({ params, checks, year1 }) {
  const full = params.start * params.growth;
  const lost = full - year1.growth;
  const toSpend = full - year1.inflationShare;
  const fullRate = rate(params.growth);

  if (Math.abs(lost) < 0.5) {
    const exact = Math.abs(toSpend - year1.out) < 0.5;
    $("#where").textContent =
      `Every dollar stays invested until December 31, so year one earns the full ${fullRate}: ${dollars(full)}. Minus inflation’s ${dollars(year1.inflationShare)}, that leaves ${dollars(toSpend)} to spend` +
      (exact
        ? ", exactly the budget. This is the only schedule where the book’s 12% − 4% = 8% works out."
        : `, against ${dollars(year1.out)} taken out.`);
    return;
  }

  // the growth a check would have earned by year end, had it stayed
  const missed = ({ share, step }) =>
    share * year1.budget * (Math.pow(1 + params.growth, 1 - step / STEPS) - 1);
  $("#where").textContent =
    `Left invested until December 31, the whole ${dollars(params.start)} would earn the full ${fullRate} in year one: ${dollars(full)}, and ${dollars(full)} − ${dollars(year1.inflationShare)} = ${dollars(toSpend)}. ` +
    `This schedule earned ${dollars(year1.growth)}: each check took its own growth with it when it left, ${dollars(lost)} in all. ` +
    (state.when === "jan"
      ? "The whole budget leaves on day one, so all of it misses the year’s growth."
      : `The first check would have earned ${dollars(missed(checks[0]))} by year end; the last, ${dollars(missed(checks.at(-1)))}.`) +
    (year1.gap < -0.5
      ? ` Year two starts ${dollars(-year1.gap)} behind, and the same gap opens again on a bigger budget.`
      : "");
}

// ---------- every option at once
/** Every schedule, with even checks and, when there’s more than one a year, rising ones. */
const OPTIONS = ["jan", "dec", "end", "month", "semi"].flatMap((when) => {
  const shapes = isOnce(when) ? ["even"] : ["even", "rising"];
  return shapes.map((shape) => ({ when, shape }));
});

function shapeName({ when, shape }) {
  if (isOnce(when)) return "–";
  return shape === "rising" ? "Rise with prices" : "Even";
}

const comparisonColumns = ({ start, draw }) => [
  {
    key: "when",
    label: "Withdrawals",
    rowHeader: true,
    sort: false,
    format: (when) => SCHEDULES[when].name,
  },
  { key: "shape", label: "Checks", text: true, sort: false, value: shapeName },
  { key: "end", label: "End of year 1", numeric: true, sort: false, format: dollars },
  {
    key: "gap",
    label: "Ahead or behind",
    numeric: true,
    sort: false,
    format: (gap) => (isEven(gap) ? "even" : gapText(gap)),
    cls: gapClass,
  },
  {
    key: "sustainable",
    label: "Most you can spend and keep up",
    numeric: true,
    sort: false,
    format: (v) => `${percent(v)} · ${dollars(v * start)}`,
    cls: () => "grp",
  },
  {
    key: "gone",
    label: `<span id="h-lasts">At ${rate(draw)}, the money</span>`,
    numeric: true,
    sort: false,
    value: (row) => (row.gone ? `runs out in year ${row.gone}` : "lasts"),
    cls: (v, row) => (row.gone ? "behind" : "ahead"),
  },
];

function drawComparison({ params, shape }) {
  $("#cmp-note").textContent =
    `The same ${dollars(params.start)}, return and inflation, for every way of taking the money out. Click a row to show it above.`;
  const rows = OPTIONS.map((option) => {
    const checks = scheduleChecks(option.when, option.shape, params.inflation);
    const { end, gap } = sumYear(runMonths(checks, params, 1), 0);
    return {
      ...option,
      end,
      gap,
      sustainable: sustainableRate(checks, params),
      gone: yearItRunsOut(checks, params),
      selected: option.when === state.when && option.shape === shape,
    };
  });
  comparisonTable.update(rows, { columns: comparisonColumns(params) });
}

// ---------- the tables, filled by draw()
const monthTable = table($("#months"), {
  columns: [],
  sections: {
    by: (row) => row.section,
    label: (section, rows) =>
      section === "later"
        ? `Later years<span class="bb-group__note">whole-year totals, no monthly detail</span>`
        : `Year ${section}<span class="bb-group__note">budget ${dollars(rows[0].budget)}</span>`,
    total: (section, rows) => rows[0].total,
  },
  rowClass: (row) => (row.section === "later" ? "later" : ""),
  labels: false,
});

const comparisonTable = table($("#compare"), {
  columns: [],
  className: "bb-table--compact",
  rowId: (row) => `${row.when}-${row.shape}`,
  highlight: (row) => row.selected,
  onRow: showOption,
});

/** Shows a row of the comparison in the tables above. A once-a-year row leaves the reader’s choice of checks alone. */
function showOption({ when, shape }) {
  state.when = when;
  if (!isOnce(when)) state.shape = shape;
  draw();
  $("#months").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- controls
/** A row of buttons that sets one field of the state. */
const stateSwitch = (selector, field) =>
  segmented($(selector), {
    onChange: (value) => {
      state[field] = value;
      draw();
    },
  });
const switches = { when: stateSwitch("#when", "when"), shape: stateSwitch("#shape", "shape") };

Object.values(inputs).forEach((input) => input.addEventListener("input", draw));
$("#reset").addEventListener("click", () => {
  for (const [key, input] of Object.entries(inputs)) input.value = BOOK[key];
  draw();
});

// the prior target isn’t always on screen (first month of a year, totals), so the Needed cell also spells it out
const tip = floatingTip();
const hideTip = () => tip.hide();
function showTip(e) {
  const cell = e.target.closest("td[data-tip]");
  if (cell) tip.showFor(cell, esc(cell.dataset.tip));
  else hideTip();
}
$("#months").addEventListener("mouseover", showTip);
$("#months").addEventListener("mouseleave", hideTip);
$("#months").addEventListener("focusin", showTip);
$("#months").addEventListener("focusout", hideTip);
$("#months-wrap").addEventListener("scroll", hideTip);

// ---------- startup
readAddress();
if (document.fonts) document.fonts.ready.then(lockColumns);
draw();
