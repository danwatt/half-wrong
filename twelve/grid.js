// The window grid: a block for each window length, a row for each fund, a square for each window, placed at the year it
// ended. The last block is each fund’s lifetime return. Drawn by hand, as a fixed layout of rows, book lines and filing
// links, with the folded data table, a CSV button and a walkthrough.
import { $, csvButton, money, pct, svgEl } from "../common.js";
import { spotter, walkthrough } from "../tour.js";
import { figureData } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { LIFETIMES, publishedFigure } from "./filings.js";
import {
  BOOK,
  FINANCIAL_PEACE,
  FOUR_FUNDS,
  LIFETIME_YEARS,
  SP500,
  WINDOWS,
  hideTip,
  hyphenPct,
  lifetime,
  measureName,
  palette,
  rateColor,
  reachedTarget,
  seriesOf,
  showTip,
  shownFunds,
  signedPct,
  state,
  targetText,
  windowsOf,
  yearsText,
} from "./windows.js";

const { first: FIRST, last: LAST } = window.FUNDS;
const LENGTHS = [1, ...WINDOWS]; // single years first, so each year’s own return sits above the windows built from it

// ---------- rows
// The index’s windows reach back before the funds’ record, so every year has a square.
const INDEX_ROW = {
  ...SP500,
  name: "S&P 500 index · no costs",
  sub: "the index itself, dividends reinvested; windows can start before 1977",
};
const gridRows = () => [...shownFunds(), INDEX_ROW];
const rowWindows = (series, years) =>
  windowsOf(series, years, series === INDEX_ROW ? FIRST - years + 1 : series.first);

// ---------- layout, in the drawing’s own units
const WIDTH = 940;
const LEFT = 150; // room for the names
const RIGHT = 12;
const COLUMN = (WIDTH - LEFT - RIGHT) / (LAST - FIRST + 1);
const SQUARE = 15; // a square’s height
const ROW = SQUARE + 3;
const HEADING = 22; // a block’s heading, above its first row
const BLOCK_GAP = 14;
const INSET = 0.75; // the space on each side of a square
const x = (year) => LEFT + (year - FIRST) * COLUMN;

// where each block was last drawn, for the walkthrough: by window length, and "lifetime"
let blocks = {};

// ---------- drawing
export function drawGrid() {
  const svg = $("#funds");
  svg.innerHTML = "";
  blocks = {};
  svgEl("text", { x: LEFT, y: 12 }, "Last year of the window", svg);
  drawYears(svg, 26);

  let y = 40;
  for (const years of LENGTHS) {
    drawWindowBlock(svg, years, y);
    y = blocks[years].bottom + ROW - SQUARE + BLOCK_GAP;
  }
  drawLifetimeBlock(svg, y);
  const { bottom } = blocks.lifetime;
  drawBookLine(svg, FINANCIAL_PEACE, bottom + 2, "Financial Peace, 1992", true);
  drawBookLine(svg, BOOK, bottom + 2, "The Total Money Makeover, Sept 2003");
  drawYears(svg, bottom + 16);
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${bottom + 24}`);
}

function drawYears(svg, y) {
  for (const year of [FIRST, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]) {
    svgEl("text", { x: x(year) + COLUMN / 2, y, "text-anchor": "middle" }, String(year), svg);
  }
}

const drawHeading = (svg, y, text) => svgEl("text", { class: "group", x: 0, y: y + 14 }, text, svg);
const drawName = (svg, y, name) =>
  svgEl("text", { class: "series", x: 0, y: y + SQUARE - 3 }, name, svg);

function drawWindowBlock(svg, years, top) {
  drawHeading(svg, top, years === 1 ? "Single years" : `${years}-year windows`);
  const firstRow = top + HEADING;
  const rows = gridRows();
  rows.forEach((series, i) => {
    const y = firstRow + i * ROW;
    svgEl("title", {}, series.sub, drawName(svg, y, series.name));
    for (const win of rowWindows(series, years)) drawWindow(svg, y, series, win);
  });
  blocks[years] = { top: firstRow, bottom: firstRow + (rows.length - 1) * ROW + SQUARE };
}

function drawWindow(svg, y, series, win) {
  drawSquare(svg, win.last, y, win.value, "cell", () => windowTip(series, win));
  // a dash on squares where the money ended lower than it started, whichever measure is showing
  if (win.growth < 1) drawDash(svg, win.last, y);
  else if (reachedTarget(win)) drawDot(svg, win.last, y);
}

function drawSquare(parent, year, y, rate, className, tip) {
  const attrs = {
    class: className,
    x: x(year) + INSET,
    y,
    width: COLUMN - 2 * INSET,
    height: SQUARE,
    rx: 2,
    fill: rateColor(rate),
  };
  const square = svgEl("rect", attrs, null, parent);
  square.addEventListener("mousemove", (event) => showTip(event, tip()));
  square.addEventListener("mouseleave", hideTip);
}

/** The mark on squares that reached the target, so it doesn’t rest on color alone. */
function drawDot(parent, year, y) {
  const attrs = {
    cx: x(year) + COLUMN / 2,
    cy: y + SQUARE / 2,
    r: 1.8,
    fill: palette.surface,
    "pointer-events": "none",
  };
  svgEl("circle", attrs, null, parent);
}

function drawDash(parent, year, y) {
  const width = 7;
  const attrs = {
    x: x(year) + COLUMN / 2 - width / 2,
    y: y + SQUARE / 2 - 1,
    width,
    height: 2,
    fill: palette.surface,
    "pointer-events": "none",
  };
  svgEl("rect", attrs, null, parent);
}

/** A dashed line at the start of a book’s year. faint: for a book other than the one being checked. */
function drawBookLine(svg, year, bottom, label, faint = false) {
  const at = x(year);
  const line = {
    x1: at,
    x2: at,
    y1: 16,
    y2: bottom,
    stroke: palette.ink,
    "stroke-width": faint ? 1.25 : 1.75,
    "stroke-dasharray": "4 3",
    opacity: faint ? 0.55 : 1,
    "pointer-events": "none",
  };
  svgEl("line", line, null, svg);
  const style = `fill: var(--${faint ? "ink-muted" : "ink"}); font-weight: 700; font-style: italic`;
  svgEl("text", { x: at + 5, y: 12, "font-size": 11.5, style }, label, svg);
}

/**
 * The lifetime block: a row per fund, a square per year-end from 1998, always compound, since that’s how funds report
 * it. Squares with a published figure open the filing.
 */
function drawLifetimeBlock(svg, top) {
  drawHeading(svg, top, "Lifetime, since each fund began (compound)");
  const firstRow = top + HEADING;
  LIFETIMES.forEach((fund, i) => {
    const y = firstRow + i * ROW;
    drawName(svg, y, seriesOf(fund.ticker).name);
    const since = {
      x: x(LIFETIME_YEARS[0]) - 8,
      y: y + SQUARE - 3,
      "font-size": 11.5,
      "text-anchor": "end",
    };
    svgEl("text", since, `since ${fund.since.slice(-4)}`, svg);
    for (const year of LIFETIME_YEARS) drawLifetime(svg, y, fund, year);
  });
  blocks.lifetime = { top, bottom: firstRow + LIFETIMES.length * ROW };
}

function drawLifetime(svg, y, fund, year) {
  const life = lifetime(fund, year);
  const filing = publishedFigure(fund.ticker, year);
  const parent = filing ? svgEl("a", filingLink(fund, year, life, filing), null, svg) : svg;
  const className = filing ? "cell linked" : "cell";
  drawSquare(parent, year, y, life.rate, className, () => lifetimeTip(fund, year, life, filing));
  if (life.rate >= state.target) drawDot(parent, year, y);
}

const filingLink = (fund, year, life, filing) => ({
  href: filing.url,
  target: "_blank",
  rel: "noopener",
  "aria-label": `${fund.ticker} lifetime to ${year}: ${pct(life.rate, 2)}. Open the fund’s ${filing.document}, ${filing.filed}`,
});

// ---------- tips
const statusHTML = (reached, text) =>
  `<span style="color:var(--${reached ? "chart-1" : "chart-3"});font-weight:600">${text}</span>`;

function windowTip(series, win) {
  // a single year has one return: average, compound, best and worst are all the same number
  const single = win.years === 1;
  const reached = reachedTarget(win);
  const became = ["$10,000 became", money(win.became)];
  const yearOf = (r) => win.first + win.returns.indexOf(r);
  return tipHTML({
    title: `${series.name}, ${single ? win.first : `${yearsText(win)} (${win.years} years)`}`,
    sub:
      statusHTML(reached, (reached ? "Reached " : "Short of ") + targetText()) +
      (win.growth < 1 ? ` · ${statusHTML(false, "lost money")}` : ""),
    rows: single
      ? [["Return", signedPct(win.averaged)], became]
      : [
          ["Simple average", hyphenPct(win.averaged)],
          ["Compound (CAGR)", hyphenPct(win.compounded)],
          became,
          ["Best year", `${signedPct(win.best)} (${yearOf(win.best)})`],
          ["Worst year", `${signedPct(win.worst)} (${yearOf(win.worst)})`],
        ],
  });
}

function lifetimeTip(fund, year, life, filing) {
  const reached = life.rate >= state.target;
  const rows = [
    ["Lifetime, compound", pct(life.rate, 2)],
    ["$10,000 became", money(life.became)],
  ];
  if (fund.ticker !== "VFINX") {
    rows.push(["With the 5.75% sales charge", pct(life.rateAfterCharge, 2)]);
  }
  if (filing) {
    const name = filing.document[0].toUpperCase() + filing.document.slice(1);
    rows.push([`${name}, ${filing.filed}`, `${filing.figure}%${filing.withCharge ? "*" : ""}`]);
  }
  return tipHTML({
    title: `${fund.ticker}, ${fund.since} – Dec 31, ${year} (${life.years.toFixed(1)} years)`,
    sub: statusHTML(reached, (reached ? "At or above " : "Below ") + targetText()),
    rows,
    note: lifetimeNote(fund, filing),
  });
}

function lifetimeNote(fund, filing) {
  if (filing?.withCharge) {
    return "*With the sales charge, the only lifetime figure it printed for this year. Click to open the filing.";
  }
  if (filing) return "Click to open the filing.";
  if (fund.ticker === "VFINX") {
    return "Vanguard published no lifetime figure for this year-end; worked out from its 2001 figure and the yearly returns.";
  }
  return "No prospectus with this year-end’s figure yet.";
}

// ---------- the title, the folded data table and the CSV
export function writeGridData() {
  const figure = $("#funds-fig");
  const rows = LENGTHS.flatMap((years) =>
    gridRows().flatMap((series) =>
      rowWindows(series, years).map((win) => ({ series: series.name, ...win })),
    ),
  );
  const windowYears = (row) => (row.years === 1 ? String(row.first) : yearsText(row));

  const csv = rows.map((row) => ({
    series: row.series,
    years: row.years,
    window: windowYears(row),
    average: +row.averaged.toFixed(5),
    cagr: +row.compounded.toFixed(5),
    ten_thousand_became: Math.round(row.became),
    reached_target: reachedTarget(row),
  }));
  csvButton(figure, csv, "twelve-windows");

  const columns = [
    { key: "series", label: "Series" },
    { key: "years", label: "Years", numeric: true },
    { key: windowYears, label: "Window" },
    { key: "averaged", label: "Simple average", numeric: true, format: hyphenPct },
    { key: "compounded", label: "Compound", numeric: true, format: hyphenPct },
    {
      key: (row) => (reachedTarget(row) ? "Reached" : "Short"),
      label: `${targetText()}, ${measureName()}`,
    },
  ];
  const caption = `Every window, ${measureName()}, against ${targetText()}`;
  figureData(figure, rows, columns, { caption, tools: false });

  const did = state.measure === "avg" ? "averaged" : "grew at";
  $("#funds-title").textContent =
    `Every window, colored by whether it ${did} ${targetText()} a year`;
}

// ---------- walkthrough
/**
 * One step flips Measure, so the squares change color as it’s explained; the reader’s own setting is put back after it.
 * render redraws the page.
 */
export function setUpWalkthrough(render) {
  const controls = $(".tw-controls");
  const build = () => {
    const readersMeasure = state.measure;
    const { spot, attach, remove } = spotter($("#funds"));
    const showMeasure = (measure) => {
      if (state.measure === measure) return;
      state.measure = measure;
      render();
      attach();
    };
    const steps = walkthroughSteps(spot, controls).map((step) => ({
      ...step,
      enter: () => showMeasure(step.measure || readersMeasure),
    }));
    const end = () => {
      showMeasure(readersMeasure);
      remove();
    };
    return { steps, end };
  };
  walkthrough($("#tour"), build, { cover: controls });
}

function walkthroughSteps(spot, controls) {
  const right = x(LAST + 1);
  const spotBlock = ({ top, bottom }, from, to) => spot(from, top, to - from, bottom - top);
  const thirtyYearBlock = spotBlock(blocks[30], 0, right);
  const firstTwenty = FIRST + 19; // the year the funds’ first 20-year window ended

  const thirties = windowsOf(FOUR_FUNDS, 30);
  const averagedIt = thirties.filter((win) => win.averaged >= state.target).length;
  const grewIt = thirties.filter((win) => win.compounded >= state.target).length;

  return [
    {
      el: spot(x(firstTwenty), blocks[20].top, COLUMN, SQUARE),
      title: "One square, one window",
      text: `This is Ramsey’s four funds over the 20 years from ${FIRST} to ${firstTwenty}. It sits at ${firstTwenty}, the year the window ended. Hover over any square for its numbers.`,
    },
    {
      el: spotBlock(blocks[10], x(FIRST), right),
      title: "Blue reached the target",
      text: `A blue square with a dot reached ${targetText()} a year. Red fell short. The stronger the color, the further it was from ${targetText()}. A dash means the money ended up lower than it started.`,
    },
    {
      el: thirtyYearBlock,
      title: "Longer windows start later",
      text: `Each block further down is a longer window. My record of the funds starts in ${FIRST}, so their first 30-year window ends in ${FIRST + 29}. The S&P 500 index goes back further, so its row is full.`,
    },
    {
      el: spotBlock(blocks[30], x(FIRST), x(BOOK)),
      title: "What a reader could have checked",
      measure: "avg",
      text: "The dashed line is September 2003, when <cite>The Total Money Makeover</cite> came out. Everything to the left of it had already ended. For 30-year windows, that’s only the S&P 500 index. The fainter line is <cite>Financial Peace</cite>, in 1992.",
    },
    {
      el: thirtyYearBlock,
      title: "Averaged, or grew?",
      measure: "cagr",
      text: `Measure just switched to Compound (CAGR), what the money actually grew at. The four funds averaged ${targetText()} or more in ${averagedIt} of ${thirties.length} 30-year windows. They grew at ${targetText()} or more in ${grewIt}.`,
    },
    {
      el: spotBlock(blocks.lifetime, 0, right),
      title: "Lifetime returns",
      text: "Each fund’s return from the day it started to the end of each year since 1998. It’s always compound, because that’s how funds report it. Where a fund printed the figure, clicking the square opens the filing.",
    },
    {
      el: controls,
      title: "Now try it",
      text: "Slide the target, switch Measure, or show the four funds one at a time. The squares change as you go.",
    },
  ];
}
