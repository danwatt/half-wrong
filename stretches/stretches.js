// Every stretch in a record, one bar each from its first year to its last, split at the book: ended by 2002, or later.
// Needs only the first and last year of each record (../data.js, ../explainer-4/funds.js). Drawn by hand as SVG with
// CSS colors, so a theme change needs no redraw.
import { $, csvButton, range, svgEl } from "../common.js";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { figureData } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { floatingTip, segmented, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const LAST = window.HIST.last;
const BOOK = 2003;
const BOOK_AT = 2003 + 8.5 / 12; // mid-September
const RECORDS = {
  sp: { name: "S&P 500", first: 1926 },
  funds: { name: "VFINX and the four funds", first: window.FUNDS.first },
};
const SIDES = { before: "Ended by 2002, before the book", after: "Ended 2003 or later" };

const state = { years: 30, record: "sp" };

/** Every stretch of a length in a record. */
const stretchesOf = (record, years) =>
  range(record.first, LAST - years + 1).map((first) => {
    const last = first + years - 1;
    return { first, last, side: last < BOOK ? "before" : "after" };
  });

// ---------- layout, in the drawing’s own units
// The years run across the whole width whichever record is picked, so the funds’ short record shows as short.
const WIDTH = 1040;
const MARGIN = 4;
const TOP = 48; // where the bars start, under the years and the book’s name
const BAR = 4;
const STEP = 6; // from one bar to the next
const YEAR = (WIDTH - 2 * MARGIN) / (LAST - RECORDS.sp.first + 1);
const x = (year) => MARGIN + (year - RECORDS.sp.first) * YEAR;

// ---------- drawing
const figure = $("#st-fig");
const svg = $("#st");
const tip = floatingTip();

function draw() {
  const { years } = state;
  const record = RECORDS[state.record];
  const stretches = stretchesOf(record, years);
  writeTitle(record, stretches);

  const bottom = TOP + stretches.length * STEP;
  svg.innerHTML = "";
  drawDecades(bottom);
  stretches.forEach((stretch, i) => drawStretch(stretch, TOP + i * STEP));
  drawBookLine(bottom);
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${bottom + 4}`);

  writeData(record, stretches);
}

function writeTitle(record, stretches) {
  const before = stretches.filter((stretch) => stretch.side === "before").length;
  const over = before ? `${before} of them over` : "none of them over";
  const title = `${stretches.length} ${state.years}-year stretches, ${over} before the book came out`;
  $("#st-title").textContent = title;
  svg.setAttribute("aria-label", `${record.name}: ${title}.`);
}

function drawDecades(bottom) {
  for (let year = 1930; year <= LAST; year += 10) {
    const at = x(year);
    svgEl("line", { class: "st-grid", x1: at, x2: at, y1: TOP - 6, y2: bottom }, null, svg);
    svgEl("text", { x: at, y: TOP - 12, "text-anchor": "middle" }, String(year), svg);
  }
}

function drawStretch(stretch, y) {
  const { years } = state;
  const group = svgEl("g", {}, null, svg);
  const left = x(stretch.first);
  const bar = {
    class: `st-${stretch.side}`,
    x: left,
    y,
    width: years * YEAR - 1,
    height: BAR,
    rx: 1,
  };
  svgEl("rect", bar, null, group);
  // a clear box over the bar and the gaps around it, so the pointer always lands on one
  const hitArea = { class: "st-hit", x: left, y: y - 1, width: years * YEAR, height: STEP };
  svgEl("rect", hitArea, null, group);

  group.addEventListener("mousemove", (event) => {
    group.classList.add("on");
    tip.show(stretchTip(stretch, years), event.clientX, event.clientY);
  });
  group.addEventListener("mouseleave", () => {
    group.classList.remove("on");
    tip.hide();
  });
}

function stretchTip({ first, last, side }, years) {
  const over = Math.max(0, Math.min(years, BOOK - first));
  return tipHTML({
    title: `${first} to ${last}`,
    sub: SIDES[side],
    rows: [["Years over by the end of 2002", `${over} of ${years}`]],
  });
}

function drawBookLine(bottom) {
  const at = x(BOOK_AT);
  svgEl("line", { class: "st-book", x1: at, x2: at, y1: 6, y2: bottom }, null, svg);
  const label = { class: "st-book", x: at - 7, y: 15, "text-anchor": "end" };
  svgEl("text", label, "The Total Money Makeover, Sept 2003", svg);
}

/** The folded data table and the CSV button. */
function writeData(record, stretches) {
  const { years } = state;
  const csv = stretches.map(({ first, last, side }) => ({
    first_year: first,
    last_year: last,
    side,
  }));
  csvButton(figure, csv, `stretches-${state.record}-${years}-years`);

  const columns = [
    { key: "first", label: "First year" },
    { key: "last", label: "Last year" },
    { key: (stretch) => SIDES[stretch.side], label: "Before or after the book" },
  ];
  const caption = `${record.name}: every ${years}-year stretch`;
  figureData(figure, stretches, columns, { caption, tools: false });
}

// ---------- controls and startup
legend($("#st-legend"), {
  domain: [SIDES.before, SIDES.after],
  range: ["var(--chart-1)", "var(--chart-2)"],
});
segmented($("#st-len"), {
  value: String(state.years),
  onChange: (years) => {
    state.years = +years;
    draw();
  },
});
segmented($("#st-rec"), {
  value: state.record,
  onChange: (record) => {
    state.record = record;
    draw();
  },
});
draw();
