// "What actually happened" — the book’s $500,000 and $40,000, drawn monthly, raised each January by the actual
// inflation of the year before (or a flat 4%, the book’s figure), through every real 20, 25, 30 and 40-year retirement
// in the record. The model is in retirement.js.
// Drawn with Bluebonnet 1.2: the main chart is still drawn by hand (a panel per investment, a column per retiree growing
// up a year at a time, each a button that opens its year-by-year dialog) inside a .bb-chart, with floatingTip() and
// figureData(), and CSS colors, so a theme change needs no redraw; the dialog’s chart is TanStack lines through chart();
// stats() for the tiles, segmented() for the switches, table() for the year by year and for the counts (a section for
// each length).
import { defineChart, dot, lineY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import {
  $,
  compoundRate,
  csvButton,
  inflation,
  money,
  monthlyRate,
  pct,
  range,
  svgEl,
} from "../common.js";
import { spotter, walkthrough } from "../tour.js";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  span,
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
import {
  BOOK,
  BOOK_DRAW,
  FIRST_BOOK,
  LAST,
  LENGTHS,
  NEST_EGG,
  OUTCOME,
  retire,
  SERIES,
} from "./retirement.js";

const BOOK_YEAR = Math.floor(BOOK);
const DEFAULT_YEARS = 40; // how far up the chart goes; 30 or 50 (for people who retire early) on request
const LAST_START = window.FUNDS.last; // every start year in the record; the later ones are still underway
// The S&P 500 starts in 1960, far enough back for 40-year retirements that ended before the book. The ones before
// that, from 1926, are hidden unless asked for.
const FROM = 1960;

// The first year’s withdrawal: the book’s $40,000, or 7.59%, $37,955. That is the most that keeps up at a steady 12%
// when it is paid at the end of each month, since each check misses the rest of the year’s growth (model/).
const MONTH_AT_12 = monthlyRate(0.12);
const CHECKS_FACTOR = (Math.pow(1 + MONTH_AT_12, 12) - 1) / (12 * MONTH_AT_12);
const DRAWS = { book: BOOK_DRAW, steel: (0.08 / CHECKS_FACTOR) * NEST_EGG };
const RAISES = {
  cpi: { words: "raised each January by the past year’s inflation" },
  book: { words: "raised 4% each January", rate: 0.04 },
};

const state = { draw: "book", raise: "book", early: false, years: DEFAULT_YEARS };
/** The lengths with a line across the chart, up to the one picked. */
const lengths = () => [...LENGTHS, 50].filter((length) => length <= state.years);
const longest = () => lengths().at(-1);

// ---------- the retirements
/** Every retirement on the page: all[length][series key], finished or still underway. */
function allRetirements() {
  const options = { draw: DRAWS[state.draw], raise: RAISES[state.raise].rate };
  const from = (series) => (state.early ? series.first : Math.max(series.first, FROM));
  const everyStart = (series, length) =>
    range(from(series), LAST_START).map((start) => retire(series, start, length, options));
  const ofLength = (length) =>
    Object.fromEntries(SERIES.map((series) => [series.key, everyStart(series, length)]));
  return Object.fromEntries(lengths().map((length) => [length, ofLength(length)]));
}

const finished = (list) => list.filter((o) => !o.underway);
const underway = (list) => list.filter((o) => o.underway);
const countOutcome = (list, outcome) => list.filter((o) => o.outcome === outcome).length;

/** One year of a retirement: the class that colors it, blue while it keeps up with inflation, red while it doesn’t. */
function band(yearEnd) {
  if (yearEnd.balance <= 0) return "out";
  if (yearEnd.real >= 2 * NEST_EGG) return "kept2";
  if (yearEnd.real >= NEST_EGG) return "kept";
  if (yearEnd.real >= NEST_EGG / 2) return "shrank";
  return "shrank2";
}
const BANDS = {
  kept2: "At least doubled, after inflation",
  kept: "Kept up with inflation",
  shrank: "Shrank",
  shrank2: "Shrank by more than half",
  out: "Ran out of money",
  gone: "Nothing left",
};

// ---------- words
const SO_FAR = { kept: "On track so far", shrank: "Falling behind so far" };
const outcomeText = (o) => (o.underway ? SO_FAR : OUTCOME)[o.outcome];
const ranOutWhen = (o) => `out in ${o.ranOut}, year ${o.ranOut - o.start + 1}`; // after “Ran”
const termsText = () =>
  `${money(DRAWS[state.draw])} the first year from ${money(NEST_EGG)}, ${RAISES[state.raise].words}`;
const statusColor = (keptUp) => (keptUp ? "--chart-1" : "--danger");
const statusHTML = (keptUp, words) =>
  `<span style="font-weight:600;color:var(${statusColor(keptUp)})">${words}</span>`;

/** How a retirement had turned out at each length it has reached: “20 years: kept up; 25 years: shrank” */
function atLengths(o) {
  const standing = (yearEnd) => {
    if (!yearEnd || yearEnd.balance <= 0) return "ran out";
    return yearEnd.real >= NEST_EGG ? "kept up" : "shrank";
  };
  return lengths()
    .filter((length) => o.start + length - 1 <= LAST)
    .map((length) => `${length} years: ${standing(o.path[length - 1])}`)
    .join("; ");
}

// ---------- tooltip
const tip = floatingTip();

const tipForYear = (o, n, yearEnd) => ({
  sub:
    `Year ${n}, end of ${yearEnd.year}<br>` +
    statusHTML(yearEnd.real >= NEST_EGG, BANDS[band(yearEnd)]),
  rows: [
    ["Balance", money(yearEnd.balance)],
    [`In ${o.start} dollars`, `${money(yearEnd.real)} of ${money(NEST_EGG)}`],
    ["Paid out that year", money(yearEnd.paid)],
    ["That year’s return", pct(yearEnd.returned)],
    ["That year’s inflation", pct(yearEnd.inflation)],
  ],
});

/** Rates are over the full years before the one the money ran out in. */
function tipForRanOut(o) {
  const draw = DRAWS[state.draw];
  const fullYears = range(o.start, o.ranOut - 1);
  const rates = fullYears.length
    ? [
        [
          `Prices rose, ${o.start}–${o.ranOut - 1}`,
          `${pct(compoundRate(fullYears.map(inflation)))} a year`,
        ],
        [
          `Returns, ${o.start}–${o.ranOut - 1}`,
          `${pct(compoundRate(fullYears.map(o.series.returnIn)))} a year`,
        ],
      ]
    : [];
  return {
    sub: statusHTML(false, `Ran ${ranOutWhen(o)}`),
    rows: [
      ["First year", `${money(draw)} (${money(draw / 12)} a month)`],
      ["Raised each January", state.raise === "book" ? "4%" : "by inflation"],
      ...rates,
      ["Paid out in all", money(o.paid)],
    ],
  };
}

/** The tooltip for year n of a retirement; from the year the money ran out, how it ended. */
function showTip(e, o, n) {
  const yearEnd = o.path[n - 1];
  const html = tipHTML({
    title: `${o.series.name}, retired January ${o.start}`,
    ...(yearEnd?.balance > 0 ? tipForYear(o, n, yearEnd) : tipForRanOut(o)),
    note: "Click for year by year",
  });
  tip.show(html, e.clientX, e.clientY);
}

// ---------- detail: one retirement year by year, in a dialog
const dialog = $("#rw-detail");
const detailTable = table($("#rw-d-table"), {
  columns: [],
  className: "bb-table--nums bb-table--compact bb-table--sticky",
});

function openDetail(o) {
  const color = `var(${statusColor(o.outcome === "kept")})`;
  $("#rw-d-title").textContent = `${o.series.name}: retired January ${o.start}`;
  $("#rw-d-status").innerHTML = detailStatus(o);
  legend($("#rw-d-legend"), [
    { label: "Balance, plain dollars", color, shape: "line" },
    {
      label: `Needed to keep pace: ${money(NEST_EGG)} raised with prices`,
      color: "var(--ink-muted)",
      shape: "dash",
    },
  ]);
  fillDetailTable(o);
  if (!dialog.open) dialog.showModal(); // before the chart, which measures its box
  drawDetailChart(o, color);
}

function detailStatus(o) {
  let words = outcomeText(o);
  if (o.ranOut) words = `Ran ${ranOutWhen(o)}`;
  else if (o.underway) words += `: year ${o.path.length} of ${o.length} at the end of ${LAST}`;
  const reached = atLengths(o);
  return (
    statusHTML(o.outcome === "kept", words) +
    ` <span class="bb-muted">· ${termsText()}, ${o.series.long}.${reached ? ` At ${reached}.` : ""}</span>`
  );
}

function fillDetailTable(o) {
  const signed = (v) => (v < 0 ? "−" : "+") + Math.abs(100 * v).toFixed(1) + "%";
  const isBehind = (yearEnd) => yearEnd.balance < yearEnd.needed;
  detailTable.update(o.path, {
    columns: [
      { key: "year", label: "Year", text: true, format: String },
      { key: "returned", label: "Return", format: signed },
      { key: "inflation", label: "Inflation", format: signed },
      { key: "paid", label: "Paid out", format: money },
      {
        key: "balance",
        label: "Balance at year end",
        format: (v) => (v > 0 ? money(v) : "<b>ran out</b>"),
        cls: (v, yearEnd) => (isBehind(yearEnd) ? "rw-behind" : undefined),
      },
      { key: "needed", label: "Needed to keep pace", format: money },
      { key: "real", label: `Balance in ${o.start} dollars`, format: money },
    ],
    rowClass: (yearEnd) => (isBehind(yearEnd) ? "behind" : ""),
  });
}

/** The balance against what it needed to keep pace with prices, in plain dollars, over the planned years. */
function drawDetailChart(o, color) {
  const before = o.start - 1; // the start, January 1, sits at the end of the year before
  const planned = o.start + o.length - 1;
  const points = [{ year: before, balance: NEST_EGG, needed: NEST_EGG }, ...o.path];
  const last = points.at(-1);

  const highest = Math.max(...points.map((p) => Math.max(p.balance, p.needed)));
  const step = [1e5, 2.5e5, 5e5, 1e6, 2.5e6].find((s) => highest / s <= 6) || 5e6;
  const top = Math.ceil(highest / step) * step;

  const yearsAhead = () =>
    o.underway && last.year < planned
      ? span(last.year, planned, { y: [0, top], label: "still to come", labelAt: top })
      : [];
  const lines = [
    lineY(points, {
      id: "need",
      x: "year",
      y: "needed",
      stroke: "var(--ink-muted)",
      strokeWidth: 1.5,
      strokeDasharray: "6 4",
    }),
    lineY(points, { id: "bal", x: "year", y: "balance", stroke: color, strokeWidth: 2.5 }),
  ];
  const ranOutDot = o.ranOut ? [ranOutMark(last)] : [];
  const lineTip = tipRows((d) => ({
    title: d.year === before ? `Start of ${o.start}` : `End of ${d.year}`,
    rows: [
      ["Balance", d.balance > 0 ? money(d.balance) : "ran out", color],
      ["Needed to keep pace", money(d.needed), "var(--ink-muted)"],
    ],
  }));

  const definition = (width) => {
    const wide = width >= 520;
    const labels = wide ? [lineEndLabels(o, last, top)] : [];
    return defineChart({
      marks: [...yearsAhead(), ...lines, ...ranOutDot, ...labels],
      scales: { x: detailYearAxis(o, before, planned), y: detailDollarAxis(top, step) },
      margin: { top: 12, right: wide ? 140 : 12, bottom: 28, left: 56 },
      theme,
      focus: "group-x",
      tooltip: lineTip,
    });
  };
  chart($("#rw-d-chart"), definition, { height: 260 });
}

function detailYearAxis(o, before, planned) {
  let step = 2;
  if (o.length > 25) step = 5;
  else if (o.length > 12) step = 4;
  return valueAxis({
    domain: [before, planned],
    nice: false,
    grid: false,
    values: range(before, planned).filter((year) => (year - before) % step === 0),
    format: (year) => (year === before ? `Start ${o.start}` : String(year)),
  });
}

function detailDollarAxis(top, step) {
  return valueAxis({
    domain: [0, top],
    nice: false,
    values: range(0, top / step).map((i) => i * step),
    format: (v) => {
      if (!v) return "$0";
      if (v >= 1e6) return "$" + Number((v / 1e6).toFixed(2)) + "M";
      return "$" + Math.round(v / 1000) + "K";
    },
  });
}

const ranOutMark = (last) =>
  decorative(
    dot([last], {
      id: "gone",
      x: "year",
      y: () => 0,
      r: 4.5,
      fill: "var(--danger)",
      stroke: "var(--surface-raised)",
      strokeWidth: 2,
      key: () => "gone",
    }),
  );

/** Labels at the ends of the two lines, nudged apart. */
function lineEndLabels(o, last, top) {
  const labels = [
    { x: last.year, y: last.needed, label: "Needed to keep pace" },
    { x: last.year, y: last.balance, label: o.ranOut ? `Ran out, ${o.ranOut}` : "Balance" },
  ];
  const [lower, upper] = labels.sort((a, b) => a.y - b.y);
  if ((upper.y - lower.y) / top < 0.07) upper.y = lower.y + 0.07 * top;
  return decorative(
    text([lower, upper], {
      id: "ends",
      x: "x",
      y: "y",
      text: "label",
      key: "label",
      anchor: "start",
      dx: 8,
      dy: -3,
      fontSize: 12,
      fontWeight: 600,
      fill: "var(--ink)",
    }),
  );
}

// ---------- the chart: a panel per series, a column per retirement at its first year, a row per year of it
const WIDTH = 1040;
const LEFT = 46;
const RIGHT = 132;
const ROW = 4.4; // the height of one year

let firstPanel; // as last drawn, for the walkthrough: { all, x, y }

function drawPanels(all) {
  const svg = $("#rw");
  svg.innerHTML = "";
  const add = (tag, attrs, words) => svgEl(tag, attrs, words, svg);
  const from = state.early ? SERIES[0].first : FROM;
  const columnWidth = (WIDTH - LEFT - RIGHT) / (LAST_START - from + 1);
  const x = (year) => LEFT + (year - from) * columnWidth;

  let top = 26;
  let bottom;
  SERIES.forEach((series, i) => {
    const isFirst = i === 0;
    const base = top + longest() * ROW;
    const y = (years) => base - years * ROW;
    const first = all[longest()][series.key][0].start;
    if (isFirst) firstPanel = { all, x, y };
    drawPanel(all, series, { isFirst, from, first, top, base, columnWidth, x, y, add });
    bottom = base;
    top = base + (isFirst ? 68 : 50);
  });
  add("text", { x: LEFT, y: bottom + 32 }, "Year retired");
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${bottom + 38}`);
}

function drawPanel(all, series, panel) {
  const { isFirst, first, top, base, x, add } = panel;
  const list = all[longest()][series.key];
  add("text", { class: "group", x: 0, y: top - 11 }, series.name);
  if (isFirst) {
    add("text", { x: WIDTH, y: top - 11, "text-anchor": "end" }, "Kept up, of those finished");
  }
  list.forEach((o) => drawColumn(panel, o));
  const baseline = base + 0.5;
  const ends = { x1: x(first), x2: x(LAST_START + 1) };
  add("line", { class: "base", ...ends, y1: baseline, y2: baseline });
  lengths().forEach((length) => drawLengthLine(panel, length, finished(all[length][series.key])));
  drawBookLine(panel, FIRST_BOOK, "book book--first");
  drawBookLine(panel, BOOK_YEAR, "book");
  drawYearLabels(panel);
  if (isFirst) drawBookLabels(panel);
  list.forEach((o) => drawButton(panel, o)); // on top
}

/** The years since a retirement began, as far as the panel and the record go. */
const yearsSeen = (o) => Math.min(longest(), LAST - o.start + 1);

/** One retirement: neighboring years in the same band drawn as one piece, then the years with nothing left. */
function drawColumn({ x, y, columnWidth, add }, o) {
  const piece = (from, to, name) =>
    add("rect", {
      class: "rw-" + name,
      x: x(o.start) + 0.5,
      y: y(to),
      width: columnWidth - 1,
      height: (to - from) * ROW,
    });
  let drawn = 0;
  o.path.forEach((yearEnd, i) => {
    const next = o.path[i + 1];
    if (next && band(next) === band(yearEnd)) return;
    piece(drawn, i + 1, band(yearEnd));
    drawn = i + 1;
  });
  if (yearsSeen(o) > drawn) piece(drawn, yearsSeen(o), "gone");
}

/** A line across at one length, with how many of those that got there had kept up. */
function drawLengthLine({ x, y, first, from, add }, length, done) {
  const height = y(length);
  const end = x(LAST - length + 2);
  const line = (name, x1, x2) => add("line", { class: name, x1, x2, y1: height, y2: height });
  if (first > from) line("lead", LEFT, x(first));
  line("cut", x(first), end);
  line("lead", end, WIDTH - RIGHT + 6);
  add("text", { x: LEFT - 6, y: height + 4, "text-anchor": "end" }, `${length} yrs`);
  add(
    "text",
    { class: "count", x: WIDTH, y: height + 4, "text-anchor": "end" },
    done.length ? `${countOutcome(done, "kept")} of ${done.length}` : "none yet",
  );
}

/** A stepped line for a book: the years below it were over before the year that book came out. */
function drawBookLine({ x, y, first, base, isFirst, add }, bookYear, name) {
  const steps = range(Math.max(first, bookYear - longest()), bookYear - 1).map((start) => {
    const height = y(bookYear - start);
    return `${x(start)},${height}L${x(start + 1)},${height}`;
  });
  const foot = base + (isFirst ? 20 : 0); // in the first panel, on down to its label
  const d = `M${steps.join("L")}L${x(bookYear)},${foot}`;
  add("path", { class: "book-halo", d });
  add("path", { class: name, d });
}

function drawBookLabels({ x, base, add }) {
  const y = base + 32;
  add(
    "text",
    { class: "book-label book-label--first", x: x(FIRST_BOOK) + 4, y, "text-anchor": "end" },
    "Financial Peace, 1992",
  );
  add(
    "text",
    { class: "book-label", x: x(BOOK_YEAR) - 4, y },
    "The Total Money Makeover, Sept 2003",
  );
}

function drawYearLabels({ x, from, base, columnWidth, add }) {
  for (let year = Math.ceil(from / 10) * 10; year <= LAST_START; year += 10) {
    const attrs = { x: x(year) + columnWidth / 2, y: base + 15, "text-anchor": "middle" };
    add("text", attrs, String(year));
  }
}

/** On top of each column, a button: hover for the year under the pointer, click for the dialog. */
function drawButton({ x, y, columnWidth, add }, o) {
  const seen = yearsSeen(o);
  const reached = atLengths(o);
  const button = add("rect", {
    class: "col",
    x: x(o.start),
    y: y(seen),
    width: columnWidth,
    height: seen * ROW,
    tabindex: "0",
    role: "button",
    "aria-label": `${o.series.name}, retired ${o.start}: ${o.ranOut ? `ran ${ranOutWhen(o)}` : outcomeText(o)}. ${reached ? reached + ". " : ""}Open year by year`,
  });
  button.addEventListener("mousemove", (e) => {
    const box = button.getBoundingClientRect();
    const n = Math.ceil(((box.bottom - e.clientY) / box.height) * seen);
    button.classList.add("on");
    showTip(e, o, Math.max(1, Math.min(seen, n)));
  });
  button.addEventListener("mouseleave", () => {
    button.classList.remove("on");
    tip.hide();
  });
  button.addEventListener("click", () => {
    tip.hide();
    openDetail(o);
  });
  button.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    openDetail(o);
  });
}

// ---------- the tiles, the figure’s data and the counts
/** Tiles: 30-year retirements. */
function fillTiles(all) {
  const tiles = SERIES.map((series) => {
    const done = finished(all[30][series.key]);
    const open = underway(all[30][series.key]);
    const openWords = open.length
      ? ` Of ${open.length} still underway, ${countOutcome(open, "out")} already have.`
      : "";
    return {
      label: `${series.name}: 30-year retirements that kept up`,
      value: `${countOutcome(done, "kept")} of ${done.length}`,
      compare: `${countOutcome(done, "out")} ran out of money.${openWords}`,
    };
  });
  stats($("#rw-tiles"), tiles);
}

/** Every retirement shown, as a folded table and a CSV file. */
function fillFigureData(all) {
  const list = lengths().flatMap((length) => SERIES.flatMap((series) => all[length][series.key]));
  const columns = [
    { key: (o) => o.series.name, label: "Invested in" },
    { key: "length", label: "Years", numeric: true },
    { key: "start", label: "Retired" },
    {
      key: (o) => (o.ranOut ? `Ran out in ${o.ranOut}` : outcomeText(o)),
      label: "How it went",
    },
    { key: "paid", label: "Paid out", numeric: true, format: money },
    { key: "balance", label: "Left at the end", numeric: true, format: money },
    { key: "real", label: "In first-year dollars", numeric: true, format: money },
  ];
  // figureData()’s PNG button needs a TanStack chart, and this figure is drawn by hand: it gets a CSV button only
  figureData($("#rw-fig"), list, columns, {
    caption: `Every retirement shown: ${termsText()}`,
    tools: false,
  });
  const rows = list.map((o) => ({
    series: o.series.name,
    years: o.length,
    first_year: o.start,
    still_underway: o.underway,
    outcome: o.outcome,
    ran_out: o.ranOut ?? "",
    paid_out: Math.round(o.paid),
    balance: Math.round(o.balance),
    balance_first_year_dollars: Math.round(o.real),
  }));
  const drawName = state.draw === "book" ? "40000" : "7-59-percent";
  const lengthName = state.years === DEFAULT_YEARS ? "" : `-to-${state.years}-years`;
  csvButton($("#rw-fig"), rows, `retirements-${drawName}-${state.raise}${lengthName}`);
}

const countsTable = table($("#rw-counts"), {
  columns: [
    {
      key: "series",
      label: "Invested in",
      value: (r) => r.series.name,
      text: true,
      rowHeader: true,
    },
    { key: "done", label: "Finished" },
    { key: "kept", label: "Kept up" },
    { key: "shrank", label: "Lasted, but shrank" },
    { key: "out", label: "Ran out" },
    { key: "open", label: "Still underway" },
    { key: "openOut", label: "Already ran out" },
  ],
  sections: { by: (r) => r.length, label: (length) => `${length} years` },
  labels: false,
});

/** Every length and series, finished and still underway. */
function fillCounts(all) {
  const rows = lengths().flatMap((length) =>
    SERIES.map((series) => {
      const done = finished(all[length][series.key]);
      const open = underway(all[length][series.key]);
      return {
        length,
        series,
        done: done.length,
        kept: countOutcome(done, "kept"),
        shrank: countOutcome(done, "shrank"),
        out: countOutcome(done, "out"),
        open: open.length,
        openOut: countOutcome(open, "out"),
      };
    }),
  );
  countsTable.update(rows);
}

// ---------- walkthrough: a tour of the first panel
/** The words come from the retirements on screen, so they hold whichever switches are set. */
function tourSteps(spot) {
  const { all, x, y } = firstPanel;
  const series = SERIES[0];
  const o = all[longest()][series.key].find((r) => r.start === 1996);
  const years = o.path.length;
  const blueYears = o.path.findLastIndex((yearEnd) => yearEnd.real >= NEST_EGG) + 1;
  const thirty = finished(all[30][series.key]);
  const firstCrossed = Math.max(all[longest()][series.key][0].start, BOOK_YEAR - longest()); // by the book’s line

  /** A box over the chart, from one start year to another and from one row of years up to another. */
  const area = (fromStart, toStart, fromYears, toYears) =>
    spot(x(fromStart), y(toYears), x(toStart) - x(fromStart), y(fromYears) - y(toYears));
  const partOfColumn = (fromYears, toYears) => area(o.start, o.start + 1, fromYears, toYears);

  const others = lengths().filter((length) => length !== 30);

  const steps = [
    {
      el: partOfColumn(0, years),
      title: "One column, one retiree",
      text: `This is someone who retired in January ${o.start} with ${money(NEST_EGG)} in ${series.long}, and spent ${money(DRAWS[state.draw])} the first year. Read it from the bottom up. Each step is one more year.`,
    },
    blueYears > 0 && {
      el: partOfColumn(0, blueYears),
      title: "Blue: keeping up",
      text: `In a blue year, the nest egg still bought at least what ${money(NEST_EGG)} bought at the start. The stronger blue means it had at least doubled. This retiree’s last blue year was ${o.start + blueYears - 1}, year ${blueYears}.`,
    },
    blueYears < years && {
      el: partOfColumn(blueYears, years),
      title: "Red: falling behind",
      text:
        "In a red year, it bought less than that. The stronger red means it had shrunk by more than half. " +
        (o.ranOut
          ? `The strongest red marks the year the money ran out: ${o.ranOut}, year ${years}. There’s nothing left above it.`
          : `This retiree still had money at the end of ${LAST}. When the money runs out, the strongest red marks the year.`),
    },
    {
      el: spot(0, y(31), WIDTH, y(29) - y(31)),
      title: "Read across for 30 years",
      text: `The color just under this line is how each retiree stood after 30 years. The count is on the right: ${countOutcome(thirty, "kept")} of the ${thirty.length} who got that far had kept up. The lines at ${others.slice(0, -1).join(", ")} and ${others.at(-1)} years work the same way.`,
    },
    {
      el: area(firstCrossed, BOOK_YEAR, 0, BOOK_YEAR - firstCrossed),
      title: "What a reader could have checked",
      text: "The solid stepped line is when <cite>The Total Money Makeover</cite> came out. Everything below it had already happened. Everything above it was still to come. The dashed line is the same thing for <cite>Financial Peace</cite>, in 1992.",
    },
    {
      el: area(2009, LAST_START + 1, 0, LAST - 2009 + 1),
      title: "Still underway",
      text: `The record ends in ${LAST}, so newer retirees have shorter columns. Nobody knows yet how theirs turn out.`,
    },
    {
      el: $("#rw-fig .rw-grid"),
      title: "Now try one",
      text: "VFINX and Ramsey’s four funds work the same way. Hover over any column for the numbers, or click it to see that retirement year by year.",
    },
  ];
  return steps.filter(Boolean);
}

// ---------- everything the switches change
function draw() {
  const all = allRetirements();
  fillTiles(all);
  $("#rw-note").textContent =
    `${termsText()}. One column per retiree, growing up a year at a time; hover for the numbers, click for year by year.`;
  drawPanels(all);
  fillFigureData(all);
  fillCounts(all);
}

// ---------- controls
/** Ties a pair of buttons to a setting. */
function bindSwitch(root, key) {
  const onChange = (value) => {
    state[key] = value;
    draw();
  };
  segmented(root, { value: state[key], onChange });
}
bindSwitch($("#rw-draw"), "draw");
bindSwitch($("#rw-raise"), "raise");

$("#rw-early").checked = state.early;
$("#rw-early").addEventListener("change", (e) => {
  state.early = e.target.checked;
  draw();
});

$("#rw-years").value = state.years;
$("#rw-years").addEventListener("change", (e) => {
  state.years = Number(e.target.value);
  draw();
});

dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close(); // a click on the backdrop closes it
});

walkthrough($("#tour"), () => {
  const { spot, remove } = spotter($("#rw"));
  return { steps: tourSteps(spot), end: remove };
});

// ---------- startup
legend($("#rw-legend"), [
  ...Object.entries(BANDS).map(([name, label]) => ({
    label,
    color: `var(--rw-${name})`,
    shape: "square",
  })),
  { label: "When the book came out", color: "var(--ink)", shape: "line" },
]);
draw();
