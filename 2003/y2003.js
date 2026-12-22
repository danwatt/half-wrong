// "2003, the year the book came out": the book’s 12%, 4% and 8% checked from where a reader stood in 2003, in three points.
//   1. make 12% or average 12%: the book’s claims, and its 2024 edition’s 11.59%
//   2. before the book: the stretches a 2003 reader could check, and every retirement from 1960 to 2002 as it stood
//      at the end of 2002
//   3. after the book: retirements begun 2003 to 2005 three ways, every start year through 2012, and the four funds
//      from 2003 to 2012
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). The retirement model is the one on eight/: checks at
// the end of each month, raised 4% each January (the book’s inflation) rather than the past year’s actual inflation, as
// in the Morningstar reports on morningstar/; actual inflation measures what is left, in dollars of the starting year.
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
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureTools,
  lineChart,
  refLine,
  span,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { factsHTML, segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const LAST = window.HIST.last;

// the book’s own figures
const NEST_EGG = 5e5;
const FIRST_YEAR_PAY = 4e4;
const TARGET = 0.12;
const BOOK_INFLATION = 0.04;

const LENGTH = 30; // years, for every retirement on the page
const START_YEARS = range(1960, 2012);
// The book came out in September 2003, about 70% of the way through the year.
const PUBLISHED = { year: 2003, through: 8.5 / 12, label: "Book came out, Sept. 2003" };
const BEFORE_BOOK = PUBLISHED.year - 1; // the last full year a reader could see

// inv: what year-by-year/ calls each one in its address
const SERIES = {
  sp: {
    key: "sp",
    inv: "sp",
    name: "S&P 500 index",
    long: "the S&P 500 index (no costs)",
    first: window.HIST.first,
    returnIn: stockReturn,
    source:
      "S&P 500 total returns and inflation (December to December CPI-U): Aswath Damodaran (NYU Stern).",
  },
  vfinx: {
    key: "vfinx",
    inv: "vf",
    name: "VFINX",
    long: "VFINX, Vanguard 500 Index Fund",
    first: window.FUNDS.first,
    returnIn: vfinxReturn,
    source:
      "VFINX total returns at NAV, distributions reinvested (Yahoo Finance); inflation: Aswath Damodaran (NYU Stern).",
  },
  four: {
    key: "four",
    inv: "four",
    name: "Ramsey’s four funds",
    long: "Ramsey’s four funds, 25% each",
    first: window.FUNDS.first,
    returnIn: fourFundReturn,
    source:
      "The four funds' total returns at NAV, distributions reinvested, before the Class A sales charge (fund filings, Capital Group, Yahoo Finance); inflation: Aswath Damodaran (NYU Stern).",
  },
};

let afterSeries = SERIES.sp; // the investment shown in the chart of retirements after the book
let shown = null; // the retirement in the dialog: { o, seen }

// ---------- the model
/** A run of years: the average return, what the money grew at, and inflation, all by the year. */
function stretch(series, from, to) {
  const years = range(from, to);
  const returns = years.map(series.returnIn);
  return {
    average: average(returns),
    grew: compoundRate(returns),
    inflation: compoundRate(years.map(inflation)),
  };
}

/**
 * One retirement, as on eight/ but with 4% raises (cpi: true raises by actual inflation instead). asOf stops it early:
 * the end of 2002, for what a 2003 reader could see. The rates are over the full years it lasted.
 */
function retire(series, start, length, { cpi = false, asOf = LAST } = {}) {
  const planned = start + length - 1;
  const end = Math.min(planned, asOf);
  let balance = NEST_EGG;
  let pay = FIRST_YEAR_PAY;
  let prices = 1; // what $1 of goods in the first January costs now
  let paid = 0;
  let ranOut = null; // the year the money ran out
  const path = [{ year: start - 1, balance: NEST_EGG, real: NEST_EGG }];

  for (const year of range(start, end)) {
    const rate = monthlyRate(series.returnIn(year));
    for (let month = 0; month < 12; month++) {
      balance *= 1 + rate; // a month’s growth, then the check
      if (balance < pay / 12) {
        paid += balance;
        balance = 0;
        ranOut = year;
        break;
      }
      balance -= pay / 12;
      paid += pay / 12;
    }
    const rise = inflation(year);
    path.push({ year, balance, real: balance / (prices * (1 + rise)) });
    if (ranOut) break;
    prices *= 1 + rise;
    pay *= 1 + (cpi ? rise : BOOK_INFLATION);
  }

  const real = balance / prices; // in dollars of the first year
  const lasted = real >= NEST_EGG ? "kept" : "shrank";
  return {
    series,
    start,
    length,
    asOf,
    cpi,
    underway: planned > asOf,
    ranOut,
    balance,
    real,
    paid,
    path,
    ...stretch(series, start, ranOut ? ranOut - 1 : end),
    outcome: ranOut ? "out" : lasted,
  };
}
const yearOf = (o, year) => year - o.start + 1;

// ---------- formats
const short = (v) =>
  v >= 999500 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v / 1000) + "K";
function dollarTick(v) {
  if (!v) return "$0";
  if (v >= 1e6) return "$" + Number((v / 1e6).toFixed(2)) + "M";
  return "$" + Math.round(v / 1000) + "K";
}

// ---------- how a retirement went, in words
const FINISHED = { kept: "Kept up with inflation", shrank: "Lasted, but shrank" }; // the words on model/
const UNDERWAY = { kept: "On track", shrank: "Falling behind" };

function statusText(o) {
  if (o.ranOut) return `Ran out in ${o.ranOut}`;
  return o.underway ? `${UNDERWAY[o.outcome]} so far` : FINISHED[o.outcome];
}

// Every status and strip cell is a link to year-by-year/. Its data-y3 is what the dialog needs to show the same one.
const yearByYearHref = (o) =>
  `../year-by-year/#st=${o.start}&inv=${o.series.inv}&len=${o.length}${o.cpi ? "&raise=cpi" : ""}`;
const linkAttrs = (o) =>
  `href="${yearByYearHref(o)}" data-y3="${o.series.key} ${o.start} ${o.length} ${o.asOf} ${o.cpi ? 1 : 0}"`;

function statusHTML(o) {
  const note = o.ranOut ? `year ${yearOf(o, o.ranOut)}` : `${money(o.real)} in ${o.start} dollars`;
  return `<a class="y3-status-${o.outcome} y3-yby" ${linkAttrs(o)} title="See this retirement">${statusText(o)}</a><span class="bb-subline">${note}</span>`;
}

/** Marks “averaged” and “grew” in the tiles’ labels, each in its own color. */
function markLabels(el) {
  el.querySelectorAll(".bb-stat__label").forEach((p) => {
    p.innerHTML = p.innerHTML.replace(
      /\b(averaged|grew)\b( 12% or more)?/gi,
      (_, word, rate = "") => {
        const name = /^grew$/i.test(word) ? "hl-grow" : "hl-avg";
        return `<mark class='${name}'>${word}${rate}</mark>`;
      },
    );
  });
}

// ---------- tables
const rateClass = (v) => (v >= TARGET ? "y3-status-kept" : undefined);
const inflationClass = (v) => (v <= BOOK_INFLATION ? "y3-status-kept" : undefined);

/** The columns the two tables of retirements share. */
const COLUMNS = {
  start: {
    key: "start",
    label: "Retired",
    value: (o) => `Jan. ${o.start}`,
    text: true,
    rowHeader: true,
  },
  average: { key: "average", label: "Avg. return", format: (v) => pct(v), cls: rateClass },
  inflation: { key: "inflation", label: "Inflation", cls: inflationClass, format: (v) => pct(v) },
  outcome: {
    key: "outcome",
    label: `At the end of ${LAST}`,
    value: (o) => o.ranOut ?? 0,
    cell: statusHTML,
    className: "y3-rule",
  },
  left: {
    key: "balance",
    label: "Left",
    format: (v, o) => (o.ranOut ? "–" : short(v)),
    attrs: (v, o) => (o.ranOut ? null : { title: money(v) }),
  },
};

// ---------- strips of start years: one cell a retirement, colored by how it went, each linking to year-by-year/
/** Draws a strip into el. rows: a { label, series, asOf } for each investment. */
function drawStrip(el, rows, years) {
  const columns = `style="grid-template-columns:repeat(${years.length}, minmax(0, 1fr))"`;
  const stripRow = ({ label, series, asOf }) => {
    const cells = years.map((start) => stripCell(series, start, asOf)).join("");
    return `<div class="y3-strip__row"><div class="y3-strip__label">${label}</div><div class="y3-strip__cells" ${columns}>${bookLine(years)}${cells}</div></div>`;
  };
  const bookLabel = `<div class="y3-strip__row y3-strip__pubrow"><div></div><div class="y3-strip__cells">${bookLine(years, `<span>${PUBLISHED.label}</span>`)}</div></div>`;
  const decades = years.map((y) => `<span>${y % 10 === 0 ? y : ""}</span>`).join("");
  const axis = `<div class="y3-strip__row y3-strip__axis" aria-hidden="true"><div></div><div class="y3-strip__cells" ${columns}>${decades}</div></div>`;
  el.innerHTML = bookLabel + rows.map(stripRow).join("") + axis;
}

/**
 * When the book came out: a line partway through the 2003 cell, on every row, with its label in a row of its own above.
 * Its left edge allows for the 1px gaps between cells.
 */
function bookLine(years, label = "") {
  const n = years.length;
  const cells = PUBLISHED.year - years[0] + PUBLISHED.through; // to its left
  const left = `calc((100% - ${n - 1}px) * ${(cells / n).toFixed(5)} + ${Math.floor(cells)}px)`;
  return `<i class="y3-strip__pub" style="left:${left}" aria-hidden="true">${label}</i>`;
}

function stripCell(series, start, asOf) {
  if (start < series.first || start > asOf)
    return `<span class="y3-strip__cell y3-strip__cell--none"></span>`;
  const o = retire(series, start, LENGTH, { asOf });
  const going = !o.ranOut && o.underway;
  const end = Math.min(asOf, start + LENGTH - 1);
  const went = o.ranOut
    ? `ran out in ${o.ranOut}, year ${yearOf(o, o.ranOut)}`
    : `${going ? "still going" : `lasted ${LENGTH} years`}, ${money(o.real)} in ${start} dollars at the end of ${end}`;
  const tip = `Retired ${start}: ${went}`;
  return `<a class="y3-strip__cell y3-strip__cell--${o.outcome}${going ? " y3-strip__cell--going" : ""}" ${linkAttrs(o)} title="${tip}" aria-label="${tip}"></a>`;
}

/** A strip’s key, from [the cell’s classes, text] pairs. */
function stripKey(items) {
  const cellClass = (names) => names.map((name) => "y3-strip__cell--" + name).join(" ");
  return items
    .map(
      ([names, words]) =>
        `<span class="y3-strip__key"><i class="${cellClass(names)}"></i>${words}</span>`,
    )
    .join("");
}

// ---------- charts of balances
const colorIn = (colors, name) => colors.range[colors.domain.indexOf(name)];

/** A dollar axis from zero that clears the highest balance in at most so many steps (or in millions). */
function dollarAxis(highest, maxSteps) {
  const step = [1e5, 2.5e5, 5e5].find((s) => highest / s <= maxSteps) || 1e6;
  const steps = Math.ceil(highest / step);
  const top = steps * step;
  const values = range(0, steps).map((i) => i * step);
  return { top, axis: valueAxis({ domain: [0, top], nice: false, values, format: dollarTick }) };
}

const yearsAxis = (from, to, every) =>
  valueAxis({
    domain: [from, to],
    nice: false,
    grid: false,
    values: range(from, to).filter((year) => year % every === 0),
    format: String,
  });

const startLine = (at, labeled) =>
  refLine(NEST_EGG, {
    label: labeled ? "Started with $500,000" : undefined,
    at,
    anchor: "end",
    dx: -4,
    dy: -6,
  });

/** Several retirements, a line each, from the end of one year to the end of another. */
function drawBalances(figure, list, { from, to, label }) {
  const nameOf = (o) => `Retired ${o.start}`;
  const colors = categorical(list.map(nameOf));
  const rows = list.flatMap((o) => o.path.map((point) => ({ ...point, name: nameOf(o), o })));
  const dollars = dollarAxis(Math.max(NEST_EGG, ...rows.map((r) => r.balance)), 6);
  const balanceText = ({ balance, year, o }) =>
    balance > 0 ? money(balance) : `ran out (year ${yearOf(o, year)})`;

  legend(figure.querySelector(".bb-legend"), colors, { line: true });
  const definition = (width) =>
    lineChart(rows, {
      x: "year",
      y: "balance",
      z: "name",
      color: colors,
      points: true,
      crosshair: true,
      margin: { right: width >= 560 ? 24 : 12 },
      before: startLine(to, width >= 560),
      xAxis: yearsAxis(from, to, 5),
      yAxis: dollars.axis,
      tip: tipRows((d, points) => ({
        title: `End of ${d.year}`,
        rows: points.map(({ datum }) => [
          datum.name,
          balanceText(datum),
          colorIn(colors, datum.name),
        ]),
      })),
    });
  chart(figure.querySelector(".bb-chart__plot"), definition, { height: 320, label });
  return rows;
}

// ---------- 1. make 12%, or average 12%?
const sinceBook = stretch(SERIES.sp, PUBLISHED.year, LAST);

function showClaims() {
  stats($("#claims"), [
    { label: "Stocks earn", value: "12%", compare: "a year, on average" },
    { label: "Prices rise", value: "4%", compare: "a year" },
    { label: "12% − 4% leaves", value: "8%", compare: "to spend: $40,000 a year from $500,000" },
    {
      label: "Raise every year",
      value: "For life",
      compare: "your income keeps up, “’til death do you part”",
    },
  ]);
  stats($("#avg-tiles"), [
    {
      label: "The 2024 edition’s figure",
      value: "11.59%",
      compare:
        "<mark class='hl-avg'>averaged</mark> over ninety-plus years; the money <mark class='hl-grow'>grew</mark> about <mark class='hl-grow'>9.8%</mark>",
    },
    {
      label: `S&P 500 averaged, 2003–${LAST}`,
      value: pct(sinceBook.average),
      compare: `the money <mark class='hl-grow'>grew</mark> <mark class='hl-grow'>${pct(sinceBook.grew)}</mark> a year`,
    },
  ]);
  markLabels($("#avg-tiles"));
}

// ---------- 2. before the book
/** The S&P 500’s most recent 30 and 40-year stretches, as a reader in 2003 could have checked them. */
function showStretches() {
  const stretches = [30, 40].flatMap((length) =>
    range(1998, BEFORE_BOOK).map((to) => {
      const from = to - length + 1;
      return { length, from, to, ...stretch(SERIES.sp, from, to) };
    }),
  );
  const count = (test) => `${stretches.filter(test).length} of ${stretches.length}`;
  stats($("#check-tiles"), [
    {
      label: "Averaged 12% or more",
      value: count((r) => r.average >= TARGET),
      compare: "the book’s way of counting",
    },
    {
      label: "Grew 12% or more a year",
      value: count((r) => r.grew >= TARGET),
      compare: "what the money actually <mark class='hl-grow'>grew</mark> at",
    },
    {
      label: "Inflation over 4% a year",
      value: count((r) => r.inflation > BOOK_INFLATION),
      compare: "the book plans on 4%",
    },
  ]);
  markLabels($("#check-tiles"));

  const format = (v) => pct(v, 2);
  table($("#stretches"), {
    columns: [
      {
        key: "years",
        label: "Years",
        value: (r) => `${r.from}–${r.to}`,
        text: true,
        rowHeader: true,
      },
      { key: "average", label: "<mark class='hl-avg'>Averaged</mark>", format, cls: rateClass },
      { key: "grew", label: "<mark class='hl-grow'>Grew</mark>", format, cls: rateClass },
      { key: "inflation", label: "Inflation", format, cls: inflationClass },
    ],
    sections: {
      by: (r) => r.length,
      label: (length) =>
        `${length}-year stretches<span class="bb-group__note">ending 1998 to 2002</span>`,
    },
    caption: "The S&P 500’s most recent 30 and 40-year stretches in 2003",
    className: "bb-table--nums bb-table--compact bb-table--nowrap",
    labels: false,
  }).update(stretches);
}

/** Every start year from 1960, as it stood at the end of 2002. */
function showStrip2002() {
  drawStrip(
    $("#strip-2002"),
    [{ label: "S&amp;P 500, at the end of 2002", series: SERIES.sp, asOf: BEFORE_BOOK }],
    START_YEARS.filter((year) => year <= PUBLISHED.year),
  );
  $("#strip-2002-key").innerHTML = stripKey([
    [["out"], "Had run out of money"],
    [["shrank", "going"], "Falling behind so far"],
    [["kept", "going"], "On track so far"],
  ]);

  const splitAt1974 = START_YEARS.filter((year) => year <= BEFORE_BOOK).every((start) => {
    const { ranOut } = retire(SERIES.sp, start, LENGTH, { asOf: BEFORE_BOOK });
    return start <= 1974 ? ranOut : !ranOut;
  });
  $("#strip-2002-title").textContent = splitAt1974
    ? "At the end of 2002: everyone who retired by 1974 had run out; everyone after still had money"
    : "Every retirement from 1960 to 2002, at the end of 2002";
}

// ---------- 3. after the book
const afterBook = Object.values(SERIES).flatMap((series) =>
  [2003, 2004, 2005].map((start) => retire(series, start, LENGTH)),
);

/** Retired in 2003, 2004 or 2005, in each of the three investments. */
function showAfterBook() {
  const count = (outcome) =>
    `${afterBook.filter((o) => o.outcome === outcome).length} of ${afterBook.length}`;
  stats($("#after-tiles"), [
    {
      label: `Inflation, 2003–${LAST}`,
      value: `${pct(sinceBook.inflation)} a year`,
      compare: "the book plans on 4%",
    },
    { label: "Already ran out", value: count("out"), compare: `by the end of ${LAST}` },
    {
      label: "Kept up with inflation",
      value: count("kept"),
      compare: `so far, at the end of ${LAST}`,
    },
  ]);
  table($("#after-table"), {
    columns: [COLUMNS.start, COLUMNS.average, COLUMNS.inflation, COLUMNS.outcome, COLUMNS.left],
    sections: { by: (o) => o.series.key, label: (key) => SERIES[key].name },
    caption: `Retired in 2003, 2004 or 2005, through ${LAST}`,
    className: "bb-table--nums bb-table--compact",
    labels: false,
  }).update(afterBook);
}

/** The same retirements year by year, one investment at a time. */
function drawAfter() {
  const { key, name, long, source } = afterSeries;
  const figure = $("#after-fig");
  const list = afterBook.filter((o) => o.series === afterSeries);
  $("#after-title").textContent = `${name}: ${howManyRanOut(list)}`;
  $("#after-source").textContent = source;
  figure.querySelector(".bb-chart__note").textContent =
    `$500,000 in ${long}, $40,000 the first year, raised 4% each January as the book plans, through the end of ${LAST}.`;

  const rows = drawBalances(figure, list, {
    from: BEFORE_BOOK,
    to: LAST,
    label: `Balance at the end of each year, retirements in ${long} that began 2003 to 2005`,
  });
  figureTools(figure, {
    rows: rows.map(({ o, year, balance }) => ({
      retired: o.start,
      as_of: year < o.start ? `start of ${o.start}` : `end of ${year}`,
      balance: Math.round(balance),
    })),
    name: `retirements-${key}-2003-2005`,
  });
}

function howManyRanOut(list) {
  const years = list.filter((o) => o.ranOut).map((o) => o.ranOut);
  if (!years.length) return `none of the ${list.length} has run out yet`;
  const by = `ran out by ${Math.max(...years)}`;
  return years.length === list.length
    ? `all ${list.length} ${by}`
    : `${years.length} of ${list.length} ${by}`;
}

/** Every start year from 1960, as it turned out: 30 years, or through the last year of data. */
function showStripFinal() {
  drawStrip(
    $("#strip-final"),
    [
      { label: "S&amp;P 500", series: SERIES.sp, asOf: LAST },
      { label: "Ramsey’s four funds", series: SERIES.four, asOf: LAST },
    ],
    START_YEARS,
  );
  $("#strip-final-key").innerHTML = stripKey([
    [["out"], "Ran out of money"],
    [["shrank"], "Lasted, but shrank"],
    [["kept"], "Kept up with inflation"],
    [["shrank", "going"], "Falling behind so far"],
    [["kept", "going"], "On track so far"],
  ]);
  const allRanOut = range(2003, 2008).every((start) => retire(SERIES.sp, start, LENGTH).ranOut);
  $("#strip-final-title").textContent = allRanOut
    ? "Every S&P 500 retirement begun from 2003 to 2008 ran out"
    : "Every retirement from 1960 to 2012, as it turned out";
}

/** The four funds for everyone who retired from 2003 to 2012. */
function showFourFunds() {
  table($("#since"), {
    columns: [COLUMNS.start, COLUMNS.average, COLUMNS.outcome, COLUMNS.left],
    caption: "Ramsey’s four funds, retired 2003 to 2012",
    className: "bb-table--nums bb-table--compact",
    labels: false,
  }).update(range(2003, 2012).map((start) => retire(SERIES.four, start, LENGTH)));
}

// ---------- one retirement in a dialog: what went in, its balance year by year, and a link to the full calculator
const dialog = document.createElement("dialog");
dialog.className = "bb-dialog y3-dialog";
dialog.setAttribute("aria-labelledby", "y3d-title");
dialog.innerHTML = `<div class="bb-dialog__head"><p class="y3-dialog__kicker">One retirement on the book’s plan</p><h2 class="bb-dialog__title" id="y3d-title"></h2><p class="y3-dialog__status" id="y3d-status"></p></div>
<div class="bb-dialog__body">
  <h3 class="y3-dialog__h">What went in</h3><div id="y3d-plan"></div>
  <figure class="bb-chart y3-dialog__fig" id="y3d-fig">
    <div class="bb-legend" aria-hidden="true"></div>
    <div class="bb-chart__plot"></div>
    <p class="bb-chart__note" id="y3d-note"></p>
  </figure>
  <h3 class="y3-dialog__h">What came out</h3><div id="y3d-result"></div>
</div>
<div class="bb-dialog__foot"><a class="bb-btn bb-btn--primary" id="y3d-link" target="_blank" rel="noopener">Open in the full calculator</a><form method="dialog"><button class="bb-btn bb-btn--secondary">Close</button></form></div>`;
document.body.append(dialog);

/** Fills the dialog from shown: o, the retirement through the last year of data; seen, as it stood at the end of 2002. */
function showRetirement() {
  const { o, seen } = shown;
  $("#y3d-title").textContent = `Retired January ${o.start}, ${o.series.name}`;
  $("#y3d-status").innerHTML = dialogStatus(o) + (seen ? `<br>${statusIn2002(seen)}` : "");
  $("#y3d-plan").innerHTML = planHTML(o);
  $("#y3d-result").innerHTML = resultHTML(o);
  $("#y3d-link").href = yearByYearHref(o);
  $("#y3d-note").textContent =
    `Balance at the end of each year, in plain dollars and in ${o.start} dollars.${seen ? " The shaded years are what a reader could see in 2003." : ""}`;
  drawRetirement(o, seen);
}

function dialogStatus(o) {
  if (o.ranOut)
    return `<span class="y3-status-out">Ran out in ${o.ranOut}, in year ${yearOf(o, o.ranOut)}</span>`;
  const words = o.underway ? `${UNDERWAY[o.outcome]} at the end of ${LAST}` : FINISHED[o.outcome];
  return `<span class="y3-status-${o.outcome}">${words}</span>: ${money(o.real)} in ${o.start} dollars`;
}

const statusIn2002 = (seen) =>
  seen.ranOut
    ? `At the end of 2002: it had already run out, in ${seen.ranOut}.`
    : `At the end of 2002: ${money(seen.balance)}, or ${money(seen.real)} in ${seen.start} dollars.`;

const planHTML = (o) =>
  factsHTML([
    ["Started", `January 1, ${o.start}`],
    ["Invested in", o.series.long],
    ["Planned length", `${o.length} years, through ${o.start + o.length - 1}`],
    ["Starting balance", money(NEST_EGG)],
    ["First year", `${money(FIRST_YEAR_PAY)}, in 12 monthly checks`],
    [
      "Raises",
      o.cpi ? "The past year’s inflation, each January" : "4% each January, the book’s inflation",
    ],
  ]);

const resultHTML = (o) =>
  factsHTML([
    ["Paid out", money(o.paid)],
    {
      label: "<mark class='hl-avg'>Averaged</mark>",
      value: pct(o.average),
      note: "over the full years it lasted",
    },
    {
      label: "<mark class='hl-grow'>Grew</mark>",
      value: pct(o.grew),
      note: "a year, over the same years",
    },
    { label: "Inflation", value: `${pct(o.inflation)} a year`, note: "the book plans on 4%" },
    o.ranOut
      ? { label: "Left", value: "$0", note: "" }
      : {
          label: `Left at the end of ${Math.min(LAST, o.start + o.length - 1)}`,
          value: money(o.balance),
          note: `${money(o.real)} in ${o.start} dollars`,
        },
  ]);

/** The dialog’s chart: the balance in plain dollars and in dollars of the first year. */
function drawRetirement(o, seen) {
  const figure = $("#y3d-fig");
  const from = o.start - 1;
  const to = Math.min(LAST, o.start + o.length - 1);
  const PLAIN = "Balance";
  const REAL = `In ${o.start} dollars`;
  const colors = categorical([PLAIN, REAL]);
  const rows = o.path.flatMap(({ year, balance, real }) => [
    { year, value: balance, name: PLAIN },
    { year, value: real, name: REAL },
  ]);
  const dollars = dollarAxis(Math.max(NEST_EGG, ...rows.map((r) => r.value)), 5);

  legend(figure.querySelector(".bb-legend"), colors, { line: true });
  const definition = (width) =>
    lineChart(rows, {
      x: "year",
      y: "value",
      z: "name",
      color: colors,
      points: true,
      crosshair: true,
      margin: { right: width >= 480 ? 16 : 8 },
      before: [
        ...(seen ? span(from, BEFORE_BOOK, { y: [0, dollars.top] }) : []),
        ...startLine(to, width >= 480),
      ],
      xAxis: yearsAxis(from, to, to - o.start > 15 ? 5 : 2),
      yAxis: dollars.axis,
      tip: tipRows((d, points) => ({
        title:
          d.year < o.start ? `Start of ${o.start}` : `End of ${d.year}, year ${yearOf(o, d.year)}`,
        rows: points.map(({ datum }) => [
          datum.name,
          datum.value > 0 ? money(datum.value) : "ran out",
          colorIn(colors, datum.name),
        ]),
      })),
    });
  chart(figure.querySelector(".bb-chart__plot"), definition, {
    height: 240,
    label: `Balance at the end of each year, retired January ${o.start} in ${o.series.long}`,
  });
}

// ---------- controls
segmented($("#after-series"), {
  value: afterSeries.key,
  onChange: (key) => {
    afterSeries = SERIES[key];
    drawAfter();
  },
});

// A plain click on a retirement opens the dialog; a modified click (new tab, new window) still follows the link.
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-y3]");
  if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const [key, start, length, asOf, cpiFlag] = link.dataset.y3.split(" ");
  const cpi = cpiFlag === "1";
  // the dialog always follows the retirement through the last year of data; one opened from the 2002 strip also
  // says where it stood at the end of 2002
  const upTo = (year) => retire(SERIES[key], Number(start), Number(length), { cpi, asOf: year });
  shown = { o: upTo(LAST), seen: Number(asOf) < LAST ? upTo(Number(asOf)) : null };
  dialog.showModal();
  dialog.querySelector(".bb-dialog__body").scrollTop = 0;
  showRetirement();
});

dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close(); // a click on the backdrop closes it
});

window.addEventListener("themechange", () => {
  drawAfter();
  if (dialog.open) showRetirement();
});

// ---------- startup
showClaims();
showStretches();
showStrip2002();
showAfterBook();
drawAfter();
showStripFinal();
showFourFunds();

window.Y2003 = { retire, stretch, SERIES }; // for checking a retirement from the console
