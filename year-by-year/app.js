// "One retirement, year by year": one retirement followed through real history, a row a year or a row a month,
// laid out like the hypothetical illustration an advisor runs in Morningstar.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). The model is the one on eight/ and 2003/: each year’s
// return spread evenly over its months, twelve checks at the end of each month, a raise each January (a flat rate,
// or the past year’s actual inflation). Actual inflation measures what is left, in dollars of the first year.
// On Bluebonnet 1.2: urlState() keeps the plan in the address and binds the controls, stats() for the summary,
// lineChart() for the balance with figureTools(), table() for the detail (a section a year in the monthly view).
import {
  $,
  average,
  compoundRate,
  fourFundReturn,
  inflation,
  money,
  monthlyRate,
  pct,
  range,
  stockReturn,
  vfinxReturn,
} from "../common.js";
import { clampField, isMoney, parseNumber, peekBar, showField, stepMoney } from "../fields.js";
import { categorical } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureTools,
  lineChart,
  refLine,
  span as band,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { copyLink, stats, table, urlState } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { HIST, FUNDS } = window;
const LAST = HIST.last;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTHS_SHORT = [
  "Jan.",
  "Feb.",
  "Mar.",
  "Apr.",
  "May",
  "June",
  "July",
  "Aug.",
  "Sept.",
  "Oct.",
  "Nov.",
  "Dec.",
];

// ---------- the investments
const FUND_SOURCE =
  "total returns at NAV, distributions reinvested, before the Class A sales charge (fund filings, Capital Group, Yahoo Finance)";
const INFLATION_SOURCE = "inflation (December to December CPI-U): Aswath Damodaran (NYU Stern).";
const INVESTMENTS = {
  four: {
    name: "Ramsey’s four funds",
    first: FUNDS.first,
    returnIn: fourFundReturn,
    hint: "25% in each, put back to 25% each January.",
    source: `The four American Funds’ ${FUND_SOURCE}; ${INFLATION_SOURCE}`,
  },
  sp: {
    name: "the S&P 500 index",
    first: HIST.first,
    returnIn: stockReturn,
    hint: "No fund costs taken out.",
    source:
      "S&P 500 total returns and inflation: Robert Shiller to 1927 and Aswath Damodaran (NYU Stern) from 1928.",
  },
  vf: {
    name: "VFINX",
    first: FUNDS.first,
    returnIn: vfinxReturn,
    hint: "",
    source: `VFINX total returns at NAV, distributions reinvested (Yahoo Finance); ${INFLATION_SOURCE}`,
  },
};
for (const { ticker, name } of FUNDS.funds) {
  INVESTMENTS[ticker] = {
    name: ticker,
    first: FUNDS.first,
    returnIn: (year) => FUNDS.returns[ticker][year - FUNDS.first],
    hint:
      ticker === "CWGIX"
        ? "It opened in 1993; before 1994, New Perspective (ANWPX) stands in for it."
        : "",
    source: `${ticker}, ${name}: ${FUND_SOURCE}; ${INFLATION_SOURCE}`,
  };
}

// ---------- the plan, kept in the address
// The keys are the names used in the address, which 2003/ links to. st is the first year, inv the investment, len the
// years planned, bal the nest egg, draw the first year’s pay, raise "fixed" (by rate, in percent) or "cpi", and view
// "year" or "month".
const DEFAULTS = {
  st: 2004,
  inv: "four",
  len: 30,
  bal: 500000,
  draw: 40000,
  raise: "fixed",
  rate: 4,
  view: "year",
};
const NUMBER_FIELDS = {
  len: $("#f-len"),
  bal: $("#f-bal"),
  draw: $("#f-draw"),
  rate: $("#f-rate"),
};

/** Numbers typed or linked to are held to each field’s own min and max; a blank keeps the last good value. */
function readNumber(key, raw) {
  const value = parseNumber(raw);
  if (!Number.isFinite(value)) return plan[key];
  const held = clampField(NUMBER_FIELDS[key], value);
  return key === "len" ? Math.round(held) : held;
}

let plan = DEFAULTS; // what a blank falls back to while urlState() reads the address
const address = urlState(DEFAULTS, {
  hash: true,
  parse: {
    len: (raw) => readNumber("len", raw),
    bal: (raw) => readNumber("bal", raw),
    draw: (raw) => readNumber("draw", raw),
    rate: (raw) => readNumber("rate", raw),
    inv: (raw) => (Object.hasOwn(INVESTMENTS, raw) ? raw : DEFAULTS.inv),
    st: (raw) => Math.round(+raw) || DEFAULTS.st,
  },
});
plan = address.state;

// ---------- the model
/** One year of the retirement, month by month: it stops at the month the money runs out. */
function followYear(year, { returnIn }, startBalance, check, prices) {
  const r = returnIn(year);
  const priceRise = inflation(year);
  const rate = monthlyRate(r);
  const monthlyRise = monthlyRate(priceRise);
  const months = [];
  let balance = startBalance;
  let ranOut = false;
  for (let month = 0; month < 12 && !ranOut; month++) {
    const begin = balance;
    const gain = balance * rate;
    balance += gain;
    ranOut = balance < check;
    const paid = ranOut ? balance : check; // the last check is whatever is left
    balance = ranOut ? 0 : balance - check;
    months.push({
      year,
      month,
      begin,
      rate,
      gain,
      check: paid,
      end: balance,
      real: balance / (prices * Math.pow(1 + monthlyRise, month + 1)),
      ranOut,
      r,
      inflation: priceRise,
    });
  }
  const summary = {
    year,
    begin: startBalance,
    check,
    paid: months.reduce((sum, m) => sum + m.check, 0),
    r,
    gain: months.reduce((sum, m) => sum + m.gain, 0),
    end: balance,
    real: balance / (prices * (1 + priceRise)),
    ranOut,
    inflation: priceRise,
  };
  return { summary, months };
}

/** The whole retirement: until the money runs out, the plan ends or the record does. */
function followRetirement() {
  const investment = INVESTMENTS[plan.inv];
  const start = plan.st;
  const length = Math.max(1, Math.round(plan.len));
  const nestEgg = Math.max(0, plan.bal);
  const last = Math.min(start + length - 1, LAST);
  const years = [];
  const months = [];
  let balance = nestEgg;
  let pay = Math.max(0, plan.draw);
  let prices = 1;
  let ranOut = null; // the year, the month from 0, and which year of the retirement it was
  for (let year = start; year <= last && !ranOut; year++) {
    const followed = followYear(year, investment, balance, pay / 12, prices);
    years.push(followed.summary);
    months.push(...followed.months);
    balance = followed.summary.end;
    if (followed.summary.ranOut) {
      ranOut = { year, month: followed.months.at(-1).month, nth: year - start + 1 };
    }
    prices *= 1 + inflation(year);
    pay *= 1 + (plan.raise === "cpi" ? inflation(year) : plan.rate / 100);
  }

  const checks = months.map((m) => m.check).filter((check) => check > 0);
  const real = years.length ? years.at(-1).real : nestEgg;
  const keptUp = real >= nestEgg;
  return {
    investment,
    start,
    length,
    nestEgg,
    balance,
    real, // the balance in dollars of the first year
    keptUp,
    paid: months.reduce((sum, m) => sum + m.check, 0),
    checkCount: checks.length,
    lastCheck: checks.at(-1) ?? 0,
    ranOut,
    unfinished: start + length - 1 > LAST,
    years,
    months,
    rates: findRates(investment, start, ranOut ? ranOut.year - 1 : last),
  };
}

/** The rates over the full years the money lasted, as on eight/ and 2003/; null when it didn’t last one. */
function findRates(investment, from, to) {
  if (to < from) return null;
  const returns = range(from, to).map(investment.returnIn);
  return {
    averaged: average(returns),
    grew: compoundRate(returns),
    inflation: compoundRate(range(from, to).map(inflation)),
    from,
    to,
  };
}

// ---------- formats and wording
function shortMoney(v) {
  const size = Math.abs(v);
  let digits = String(Math.round(size));
  if (size >= 999500) digits = (size / 1e6).toFixed(size >= 1e7 ? 0 : 1) + "M";
  else if (size >= 1000) digits = Math.round(size / 1000) + "K";
  return (v < 0 ? "−" : "") + "$" + digits;
}
const plural = (n, unit) => (n ? `${n} ${unit}${n > 1 ? "s" : ""}` : "");
/** "12 years, 9 months" from a length in years */
function yearsAndMonths(length) {
  const months = Math.round(length * 12);
  return [plural(Math.floor(months / 12), "year"), plural(months % 12, "month")]
    .filter(Boolean)
    .join(", ");
}
function ordinal(n) {
  const isTeen = n % 100 >= 11 && n % 100 <= 13;
  return n + ((!isTeen && ["th", "st", "nd", "rd"][n % 10]) || "th");
}
const capitalThe = (name) => name.replace(/^the /, "The ");

function raiseText() {
  if (plan.raise === "cpi") return "raised each January by the past year’s inflation";
  return plan.rate ? `raised ${+plan.rate}% each January` : "never raised";
}

// ---------- drawing
let retirement = null; // the one shown, from followRetirement()

function draw() {
  retirement = followRetirement();
  drawHints(retirement);
  showNumbers();
  markTry();
  drawTiles(retirement);
  peek(peekText(retirement));
  $("#summary").innerHTML = summaryText(retirement);
  drawFigure(retirement);
  drawDetail(retirement);
}

function drawHints({ investment, start, length, nestEgg, unfinished }) {
  const record =
    investment.first > HIST.first ? `Its record here starts in ${investment.first}.` : "";
  $("#inv-hint").textContent = [investment.hint, record].filter(Boolean).join(" ");
  $("#st-hint").textContent = unfinished
    ? `The record runs through ${LAST}, so this one can be followed for ${LAST - start + 1} of its ${length} years so far.`
    : "";
  $("#draw-hint").textContent = nestEgg
    ? `${pct(plan.draw / nestEgg)} of the nest egg; the book’s plan is 8%.`
    : "";
  $("#rate-box").hidden = plan.raise === "cpi";
}

function drawTiles(retirement) {
  const { paid, checkCount, lastCheck, rates } = retirement;
  stats($("#tiles"), [
    outcomeTile(retirement),
    {
      label: "Paid out",
      value: shortMoney(paid),
      compare: `${checkCount} checks, the last one ${money(lastCheck)}`,
    },
    rates && {
      label: "Avg. return",
      value: pct(rates.averaged),
      compare: `the money grew ${pct(rates.grew)} a year, ${rates.from === rates.to ? rates.from : `${rates.from}–${rates.to}`}`,
    },
    rates && {
      label: "Inflation",
      value: `${pct(rates.inflation)} a year`,
      compare: `checks ${raiseText()}`,
    },
  ]);
}

function outcomeTile({ start, length, balance, real, keptUp, ranOut, unfinished }) {
  if (ranOut) {
    return {
      label: "Ran out",
      value: `${MONTHS_SHORT[ranOut.month]} ${ranOut.year}`,
      compare: `its ${ordinal(ranOut.nth)} year of ${length}`,
    };
  }
  if (unfinished) {
    return {
      label: keptUp ? "Still going, on track" : "Still going, falling behind",
      value: shortMoney(balance),
      compare: `left at the end of ${LAST}, ${money(real)} in ${start} dollars`,
    };
  }
  return {
    label: keptUp ? "Lasted, kept up with prices" : "Lasted, but shrank",
    value: shortMoney(balance),
    compare: `left after ${length} years, ${money(real)} in ${start} dollars`,
  };
}

function peekText({ length, balance, ranOut, unfinished }) {
  if (ranOut) {
    return `Ran out in <b>${MONTHS[ranOut.month]} ${ranOut.year}</b>, its ${ordinal(ranOut.nth)} year`;
  }
  if (unfinished) return `Still going: <b>${shortMoney(balance)}</b> left at the end of ${LAST}`;
  return `Lasted all ${length} years: <b>${shortMoney(balance)}</b> left`;
}

function summaryText(retirement) {
  const { investment, start, length, nestEgg, balance, real, paid, ranOut, unfinished } =
    retirement;
  const setup = `For someone who retired in January ${start} with ${money(nestEgg)} in ${investment.name} and took ${money(plan.draw)} the first year in monthly checks, ${raiseText()}`;
  if (ranOut) {
    const times = (paid / nestEgg).toFixed(1).replace(/\.0$/, "");
    return `${setup}, the money ran out in ${MONTHS[ranOut.month]} ${ranOut.year}, in its ${ordinal(ranOut.nth)} year. By then it had paid out ${money(paid)}, ${times} times the nest egg.`;
  }
  const kept = pct(real / nestEgg, 0);
  if (unfinished) {
    return `${setup}, the money is still going at the end of ${LAST}, its ${ordinal(LAST - start + 1)} year, with ${money(balance)} left. That is ${money(real)} in ${start} dollars, ${kept} of what it started with.`;
  }
  return `${setup}, the money lasted all ${length} years and ended with ${money(balance)}, worth ${money(real)} in ${start} dollars, ${kept} of what it started with.`;
}

// ---------- the chart
// One line, the balance in plain dollars, as a Morningstar hypothetical draws it; start-year dollars are in the table.
function drawFigure(retirement) {
  const { investment, start, nestEgg, months } = retirement;
  const points = [
    { x: start, balance: nestEgg, real: nestEgg, label: `Jan. 1, ${start}` },
    ...months.map((m) => ({
      x: m.year + (m.month + 1) / 12,
      balance: m.end,
      real: m.real,
      label: `End of ${MONTHS_SHORT[m.month]} ${m.year}`,
    })),
  ];
  $("#fig-title").textContent = figureTitle(retirement);
  $("#fig-note").textContent =
    `${money(nestEgg)}, ${money(plan.draw)} the first year in monthly checks, ${raiseText()}. Balance in plain dollars, as Morningstar shows it.`;
  $("#fig-source").textContent = investment.source;
  drawBalance(retirement, points);
  figureTools($("#fig"), {
    rows: points.map((p) => ({
      as_of: p.label,
      balance: Math.round(p.balance),
      start_year_dollars: Math.round(p.real),
    })),
    name: `retirement-${plan.inv}-${start}`,
  });
}

function figureTitle({ investment, start, keptUp, ranOut, unfinished }) {
  const name = plan.inv === "sp" ? "The S&P 500" : capitalThe(investment.name);
  let outcome = keptUp ? "kept up with prices" : "lasted, but shrank";
  if (unfinished) outcome = "still going";
  if (ranOut) outcome = `ran out in ${ranOut.year}, year ${ranOut.nth}`;
  return `${name} from ${start}: ${outcome}`;
}

function drawBalance({ start, length, nestEgg, ranOut }, points) {
  // the axis always runs the whole plan; when the money ran out, a grey box covers the years it should have lasted
  const end = start + length;
  const ranOutAt = ranOut ? points.at(-1).x : end;
  const top = Math.max(...points.map((p) => p.balance));
  const LINE = "Balance";
  const colors = categorical([LINE]);
  const rows = points.map((p) => ({ x: p.x, balance: p.balance, line: LINE, label: p.label }));

  const definition = (width) => {
    const wide = width >= 560;
    const missedYears =
      ranOutAt < end
        ? band(ranOutAt, end, {
            y: [0, top],
            label: wide ? `Ran out with ${yearsAndMonths(end - ranOutAt)} to go` : undefined,
            labelAt: top,
          })
        : [];
    const startedWith = refLine(nestEgg, {
      label: wide ? `Started with ${shortMoney(nestEgg)}` : undefined,
      at: end,
      anchor: "end",
      dx: -4,
      dy: -6,
    });
    return lineChart(rows, {
      x: "x",
      y: "balance",
      z: "line",
      color: colors,
      crosshair: true,
      margin: { right: wide ? 24 : 12 },
      before: [...missedYears, ...startedWith],
      xAxis: valueAxis({
        domain: [start, end],
        nice: false,
        grid: false,
        values: yearTicks(start, end),
        format: String,
      }),
      yAxis: valueAxis({ domain: [0, top], format: shortMoney }),
      tip: tipRows((d) => ({
        title: d.label,
        rows: [[LINE, d.balance > 0 ? money(d.balance) : "ran out", colors.range[0]]],
      })),
    });
  };
  chart($("#plot"), definition, {
    height: 340,
    label: `Balance of this retirement from ${start}, month by month`,
  });
}

/** Round years, and the first year too when it’s far enough from the first of them. */
function yearTicks(start, end) {
  const step = yearStep(end - start);
  const ticks = [];
  for (let year = Math.ceil(start / step) * step; year <= end; year += step) ticks.push(year);
  if (!ticks.length || ticks[0] - start > step / 2) ticks.unshift(start);
  return ticks;
}
function yearStep(length) {
  if (length > 40) return 10;
  if (length > 15) return 5;
  return length > 6 ? 2 : 1;
}

// ---------- the detail table
let detail = null;

function drawDetail(retirement) {
  const { investment, start, years, months } = retirement;
  const monthly = plan.view === "month";
  const options = {
    ...(monthly ? monthlyLayout(retirement) : yearlyLayout(retirement)),
    rowClass: (row) => (row.ranOut ? "yb-gone" : ""),
    caption: `${capitalThe(investment.name)}, retiring in January ${start}, ${monthly ? "month by month" : "year by year"}`,
    className: "bb-table--nums bb-table--compact bb-table--nowrap",
    labels: false,
  };
  if (!detail) detail = table($("#detail"), options);
  detail.update(monthly ? months : years, options);
}

const totalGain = ({ years }) => money(years.reduce((sum, row) => sum + row.gain, 0));

/** The last two money columns of both layouts. ranOutText goes where the balance would be, once there is none. */
const endColumns = (start, ranOutText) => [
  {
    key: "end",
    label: "End balance",
    format: (v, row) => (row.ranOut ? `<span class="yb-out">${ranOutText}</span>` : money(v)),
    className: "yb-rule",
  },
  { key: "real", label: `In ${start} dollars`, format: (v, row) => (row.ranOut ? "–" : money(v)) },
];

function yearlyLayout(retirement) {
  const { start, paid, ranOut } = retirement;
  const ranOutText = ranOut ? `Ran out in ${MONTHS_SHORT[ranOut.month]}` : "";
  return {
    columns: [
      { key: "year", label: "Year", value: (row) => String(row.year), text: true, rowHeader: true },
      { key: "begin", label: "Start balance", format: money },
      { key: "check", label: "Monthly check", format: money, className: "yb-rule" },
      { key: "paid", label: "Paid out", format: money },
      { key: "r", label: "Return", format: (v) => pct(v), className: "yb-rule" },
      { key: "gain", label: "Gain or loss", format: money },
      ...endColumns(start, ranOutText),
      { key: "inflation", label: "Inflation", format: (v) => pct(v) },
    ],
    sections: undefined, // clears the monthly layout’s
    total: {
      position: "top",
      cells: { year: "Totals", paid: money(paid), gain: totalGain(retirement) },
    },
  };
}

function monthlyLayout(retirement) {
  const { start, paid } = retirement;
  const monthName = (row) => `${MONTHS_SHORT[row.month]} ${row.year}`;
  return {
    columns: [
      { key: "month", label: "Month", value: monthName, text: true, rowHeader: true },
      { key: "begin", label: "Start balance", format: money },
      { key: "rate", label: "Return", format: (v) => pct(v, 2), className: "yb-rule" },
      { key: "gain", label: "Gain or loss", format: money },
      { key: "check", label: "Check", format: money, className: "yb-rule" },
      ...endColumns(start, "Ran out"),
    ],
    sections: {
      by: (row) => row.year,
      label: (year, [first]) =>
        `${year}<span class="bb-group__note">year ${year - start + 1}: returned ${pct(first.r)}, spread evenly over the months; inflation ${pct(first.inflation)}</span>`,
    },
    total: {
      position: "top",
      cells: { month: "Totals", gain: totalGain(retirement), check: money(paid) },
    },
  };
}

// ---------- controls
const peek = peekBar($("#h-what"));

/** The start-year list follows the investment’s record. */
function fillYears() {
  const list = $("#f-st");
  const first = INVESTMENTS[plan.inv].first;
  list.innerHTML = "";
  for (let year = LAST; year >= first; year--) list.add(new Option(year, year));
  if (plan.st < first || plan.st > LAST) {
    address.write({ st: Math.min(LAST, Math.max(first, plan.st)) });
  }
  list.value = plan.st;
}

/** Puts the plan’s numbers in their fields, except one being typed in. */
function showNumbers() {
  for (const [key, input] of Object.entries(NUMBER_FIELDS)) {
    if (document.activeElement !== input) showField(input, plan[key]);
  }
}

/** bind() follows the dollar fields as they are typed in; the number fields are followed here. */
function wireNumber(key, input) {
  if (isMoney(input)) {
    stepMoney(
      input,
      () => plan[key],
      (value) => address.set({ [key]: value }),
    );
  } else {
    input.addEventListener("input", () => {
      if (!Number.isFinite(parseNumber(input.value))) return;
      address.set({ [key]: readNumber(key, input.value) });
    });
  }
  input.addEventListener("change", () => showField(input, plan[key])); // the edit is finished
}

/** Marks the ready-made plan being shown, if it is one. */
function markTry() {
  const planKeys = Object.keys(DEFAULTS).filter((key) => key !== "view");
  for (const link of document.querySelectorAll(".cx-try a")) {
    const ready = { ...DEFAULTS, ...Object.fromEntries(new URLSearchParams(link.hash.slice(1))) };
    if (planKeys.every((key) => String(ready[key]) === String(plan[key]))) {
      link.setAttribute("aria-current", "true");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

function reset() {
  address.set({ ...DEFAULTS, view: plan.view });
  for (const [key, input] of Object.entries(NUMBER_FIELDS)) showField(input, plan[key]);
}

function downloadDetail() {
  const layout = plan.view === "month" ? "monthly" : "yearly";
  detail?.csv(`retirement-${plan.inv}-${plan.st}-${layout}.csv`);
}

// ---------- startup
fillYears(); // before bind(), which shows the start year in the list
address.bind({
  inv: "f-inv",
  st: "f-st",
  len: "f-len",
  bal: "f-bal",
  draw: "f-draw",
  raise: "seg-raise",
  rate: "f-rate",
  view: "seg-view",
});
for (const [key, input] of Object.entries(NUMBER_FIELDS)) wireNumber(key, input);

let listedInvestment = plan.inv; // the one the start-year list was filled for
address.subscribe(() => {
  const { first } = INVESTMENTS[plan.inv];
  if (plan.inv !== listedInvestment || plan.st < first || plan.st > LAST) {
    listedInvestment = plan.inv;
    fillYears();
  }
  draw();
});

$("#reset").addEventListener("click", reset);
$("#csv").addEventListener("click", downloadDetail);
copyLink($("#copy"));
draw();

// for checking the model from the console
window.YBY = {
  run: followRetirement,
  get R() {
    return retirement;
  },
};
