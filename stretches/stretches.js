// Every stretch in a record, one bar each from its first year to its last, split at the book: ended by 2002, or later.
// Needs only the first and last year of each record (../data.js, ../explainer-4/funds.js). Drawn by hand as SVG with
// CSS colors, so a theme change needs no redraw; figureData()’s PNG button needs a TanStack chart, so CSV only.
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { figureData } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { downloadCSV, floatingTip, segmented, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const NS = "http://www.w3.org/2000/svg", LAST = window.HIST.last, BOOK = 2003, BOOK_AT = 2003 + 8.5 / 12;
const RECORDS = { sp: { name: "S&P 500", first: 1926 }, funds: { name: "VFINX and the four funds", first: window.FUNDS.first } };
const NAMES = { before: "Ended by 2002, before the book", after: "Ended 2003 or later" };
const state = { len: "30", rec: "sp" };
const $ = (s) => document.querySelector(s), svg = $("#st"), tip = floatingTip();

legend($("#st-legend"), { domain: [NAMES.before, NAMES.after], range: ["var(--chart-1)", "var(--chart-2)"] });

let rows = [];
const csv = Object.assign(document.createElement("button"), { type: "button", className: "bb-download", textContent: "CSV" });
csv.setAttribute("aria-label", "Download the data for this chart");
csv.addEventListener("click", () => downloadCSV(rows.map((o) => ({ first_year: o.st, last_year: o.end, side: o.side })), `stretches-${state.rec}-${state.len}-years.csv`));
$("#st-fig .bb-chart__tools").append(csv);

function draw() {
  const rec = RECORDS[state.rec], len = +state.len, from = RECORDS.sp.first;
  rows = [];
  for (let st = rec.first; st + len - 1 <= LAST; st++) rows.push({ st, end: st + len - 1, side: st + len - 1 < BOOK ? "before" : "after" });
  const n = rows.length, before = rows.filter((o) => o.side === "before").length;
  const title = `${n} ${len}-year stretches, ${before ? `${before} of them over` : "none of them over"} before the book came out`;
  $("#st-title").textContent = title;
  svg.setAttribute("aria-label", `${rec.name}: ${title}.`);

  // the years run across the whole width whichever record is picked, so the funds’ short record shows as short
  const W = 1040, R = 4, h = 4, step = 6, top = 48, cw = (W - 2 * R) / (LAST - from + 1), x = (y) => R + (y - from) * cw;
  const bottom = top + n * step;
  svg.innerHTML = "";
  const el = (tag, attrs, parent = svg, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; parent.append(e); return e; };
  for (let y = 1930; y <= LAST; y += 10) {
    el("line", { class: "st-grid", x1: x(y), x2: x(y), y1: top - 6, y2: bottom });
    el("text", { x: x(y), y: top - 12, "text-anchor": "middle" }, svg, String(y));
  }
  rows.forEach((o, i) => {
    const g = el("g", {}), yy = top + i * step;
    el("rect", { class: `st-${o.side}`, x: x(o.st), y: yy, width: len * cw - 1, height: h, rx: 1 }, g);
    el("rect", { class: "st-hit", x: x(o.st), y: yy - 1, width: len * cw, height: step }, g);
    g.addEventListener("mousemove", (e) => {
      g.classList.add("on");
      const seen = Math.max(0, Math.min(len, BOOK - o.st));
      tip.show(tipHTML({ title: `${o.st} to ${o.end}`, sub: NAMES[o.side], rows: [["Years over by the end of 2002", `${seen} of ${len}`]] }), e.clientX, e.clientY);
    });
    g.addEventListener("mouseleave", () => { g.classList.remove("on"); tip.hide(); });
  });
  const bx = x(BOOK_AT);
  el("line", { class: "st-book", x1: bx, x2: bx, y1: 6, y2: bottom });
  el("text", { class: "st-book", x: bx - 7, y: 15, "text-anchor": "end" }, svg, "The Total Money Makeover, Sept 2003");
  svg.setAttribute("viewBox", `0 0 ${W} ${bottom + 4}`);

  figureData($("#st-fig"), rows, [
    { key: "st", label: "First year" }, { key: "end", label: "Last year" }, { key: (o) => NAMES[o.side], label: "Before or after the book" },
  ], { caption: `${rec.name}: every ${len}-year stretch`, tools: false });
}
segmented($("#st-len"), { value: state.len, onChange: (v) => { state.len = v; draw(); } }).set(state.len);
segmented($("#st-rec"), { value: state.rec, onChange: (v) => { state.rec = v; draw(); } }).set(state.rec);
draw();
