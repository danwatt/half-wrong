// "What actually happened" — the book's $500,000 and $40,000, drawn monthly, raised each January by the actual
// inflation of the year before (or a flat 4%, the book's figure), through every real 20, 25, 30 and 40-year retirement
// in the record.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: the grid is still drawn by hand (a square per retiree, grouped in blocks by length, each a
// button that opens its year-by-year dialog) inside a .bb-chart, with floatingTip() and figureData(); the dialog's chart
// is TanStack lines through chart(); stats() for the tiles, segmented() for the switches, table() for the year by year
// and for the counts (a section for each length).
import { defineChart, dot, lineY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, span, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { downloadCSV, floatingTip, segmented, stats, table, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
const START = 5e5, LENGTHS = [20, 25, 30, 40], BOOK = 2003 + 8.5 / 12, Y0 = 1926, LAST = H.last;
const FIRST_BOOK = 1992; // Financial Peace, Ramsey's first book
const LAST_START = F.last; // every start year in the record; the later ones are still underway
const m12 = Math.pow(1.12, 1 / 12) - 1, FAC = (Math.pow(1 + m12, 12) - 1) / (12 * m12); // checks at the end of each month
const DRAWS = { book: 0.08 * START, steel: (0.08 / FAC) * START }; // $40,000, or 7.59%: $37,955
// retirements that begin before the funds' record (the S&P 500 index only) are hidden unless asked for
// raise: "cpi", the past year's actual inflation; or "book", a flat 4% every year
// the S&P 500 starts in 1960, far enough back for 40-year retirements that ended before the book; early: back to 1926
const state = { draw: "book", raise: "cpi", early: false }, FROM = 1960;
const RAISE = { cpi: "raised each January by the past year's inflation", book: "raised 4% each January" };
const infl = (y) => H.infl[y - H.first];
const SERIES = [
  { name: "S&P 500 index", long: "the S&P 500 index (no costs)", first: Y0, r: (y) => H.stocks[y - H.first] },
  { name: "VFINX", long: "VFINX, Vanguard 500 Index Fund", first: F.first, r: (y) => F.compare.SP[y - F.first] },
  { name: "Four funds", long: "Ramsey's four funds, 25% each", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
];
const $ = (s) => document.querySelector(s);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";

// one retirement: $W a year in twelve payments at the end of each month, the rest growing at that year's
// return spread evenly over its months; each January the check is raised by the past year's inflation, or by
// 4% when state.raise is "book". Keeping up is always judged against actual prices.
// One that hasn't finished yet (partial) runs through the last year of data and is judged as it stands.
function retire(s, st, len, W0) {
  let B = START, W = W0, P = 1, paid = 0, g = 1, gone = null;
  const partial = st + len - 1 > LAST, run = Math.min(len, LAST - st + 1), path = [];
  for (let k = 0; k < run; k++) {
    const y = st + k, m = Math.pow(1 + s.r(y), 1 / 12) - 1, before = paid;
    for (let j = 0; j < 12; j++) {
      B *= 1 + m; // a month's growth, then the check at the end of the month
      if (B < W / 12) { paid += B; B = 0; gone = y; break; }
      B -= W / 12; paid += W / 12;
    }
    // year by year, for the detail view: that year's return and inflation, what was paid, and where it ended
    path.push({ y, r: s.r(y), i: infl(y), check: W, paid: paid - before, B, need: START * P * (1 + infl(y)), real: B / (P * (1 + infl(y))) });
    if (gone) break;
    g *= 1 + s.r(y); P *= 1 + infl(y); W *= state.raise === "book" ? 1.04 : 1 + infl(y);
  }
  // rates over the full years lived: all of them, or those before the year the money ran out
  const end = partial ? LAST : st + len - 1, real = B / P, yrs = gone ? gone - st : run;
  return { s, st, end, len, partial, gone, B, real, P, paid, yrs, path, lastCheck: gone ? null : W / (1 + infl(end)), cagr: yrs ? Math.pow(g, 1 / yrs) - 1 : null, inflRate: yrs ? Math.pow(P, 1 / yrs) - 1 : null,
    outcome: gone ? "out" : real >= START ? "kept" : "shrank" };
}

// ---------- color: the page's blue for kept pace; red for ran out, pale red for lasted but shrank
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
const hex = (h) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (c1, c2, u) => { const a = hex(c1), b = hex(c2); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",")})`; };
let PAL;
const fill = (o) => (o === "kept" ? PAL.kept : o === "shrank" ? PAL.shrank : PAL.out);
const LABEL = { kept: "Kept up with inflation", shrank: "Lasted, but shrank", out: "Ran out of money" };
const SO_FAR = { kept: "On track so far", shrank: "Falling behind so far" };
const status = (o, text) => `<span style="font-weight:600;color:var(${o.outcome === "kept" ? "--chart-1" : "--danger"})">${text}</span>`;

const tip = floatingTip();
function showTip(e, o) {
  tip.show(tipHTML({
    title: `${o.s.name}, retired January ${o.st}`,
    sub: `${o.len} years, through ${o.st + o.len - 1}${o.partial && !o.gone ? `; still underway, year ${o.yrs} of ${o.len} at the end of ${LAST}` : ""}<br>` +
      status(o, o.outcome === "out" ? `Ran out in ${o.gone}, year ${o.gone - o.st + 1}` : o.partial ? SO_FAR[o.outcome] : LABEL[o.outcome]),
    rows: [
      ["First year", `${money(DRAWS[state.draw])} (${money(DRAWS[state.draw] / 12)} a month)`],
      ["Raised each January", state.raise === "book" ? "4%" : "by inflation"],
      !o.gone && [`Year ${o.yrs} (${o.end})`, money(o.lastCheck)],
      o.yrs && [o.gone ? `Prices rose, ${o.st}–${o.gone - 1}` : "Prices rose", `${pct(o.inflRate)} a year`],
      o.yrs && [o.gone ? `Returns, ${o.st}–${o.gone - 1}` : "Returns, compounded", `${pct(o.cagr)} a year`],
      ["Paid out in all", money(o.paid)],
      !o.gone && [`Left at the end of ${o.end}`, money(o.B)],
      !o.gone && [`In ${o.st} dollars`, `${money(o.real)} of ${money(START)}`],
    ],
    note: "Click for year by year",
  }), e.clientX, e.clientY);
}

const NS = "http://www.w3.org/2000/svg";
// ---------- detail: one retirement year by year, in a dialog
const dlg = $("#rw-detail");
const dTable = table($("#rw-d-table"), { columns: [], className: "bb-table--nums bb-table--compact bb-table--sticky" });
function openDetail(o) {
  const planned = o.st + o.len - 1, lastY = o.path[o.path.length - 1].y;
  const color = o.outcome === "kept" ? "var(--chart-1)" : "var(--danger)";
  $("#rw-d-title").textContent = `${o.s.name}: retired January ${o.st}, ${o.len} years`;
  $("#rw-d-status").innerHTML = status(o, o.gone ? `Ran out in ${o.gone}, year ${o.gone - o.st + 1} of ${o.len}` : o.partial ? `${SO_FAR[o.outcome]}: year ${o.yrs} of ${o.len} at the end of ${LAST}` : LABEL[o.outcome]) +
    ` <span class="bb-muted">· ${money(DRAWS[state.draw])} the first year from ${money(START)}, ${RAISE[state.raise]}, ${o.s.long}</span>`;
  legend($("#rw-d-legend"), [{ label: "Balance, plain dollars", color, shape: "line" }, { label: `Needed to keep pace: ${money(START)} raised with prices`, color: "var(--ink-muted)", shape: "dash" }]);
  // table
  const sp = (v) => (v < 0 ? "−" : "+") + Math.abs(100 * v).toFixed(1) + "%";
  dTable.update(o.path, { columns: [
    { key: "y", label: "Year", text: true, format: String },
    { key: "r", label: "Return", format: sp },
    { key: "i", label: "Inflation", format: sp },
    { key: "paid", label: "Paid out", format: money },
    { key: "B", label: "Balance at year end", format: (v) => (v > 0 ? money(v) : "<b>ran out</b>"), cls: (v, p) => (p.B < p.need ? "rw-behind" : undefined) },
    { key: "need", label: "Needed to keep pace", format: money },
    { key: "real", label: `Balance in ${o.st} dollars`, format: money },
  ], rowClass: (p) => (p.B < p.need ? "behind" : "") });
  if (!dlg.open) dlg.showModal();
  // chart: the balance against what it needed to keep pace with prices, plain dollars, over the planned years
  const pts = [{ y: o.st - 1, B: START, need: START }, ...o.path];
  const max = Math.max(...pts.map((p) => Math.max(p.B, p.need)));
  const step = [1e5, 2.5e5, 5e5, 1e6, 2.5e6].find((s) => max / s <= 6) || 5e6, hi = Math.ceil(max / step) * step;
  const yTicks = [];
  for (let n = 0; n <= hi + 1; n += step) yTicks.push(n);
  const tick = o.len > 25 ? 5 : o.len > 12 ? 4 : 2, xTicks = [];
  for (let y = o.st - 1; y <= planned; y += tick) xTicks.push(y);
  const lp = pts[pts.length - 1];
  // labels at the line ends, nudged apart
  const ends = [{ t: "Needed to keep pace", v: lp.need }, { t: o.gone ? `Ran out, ${o.gone}` : "Balance", v: lp.B }].sort((a, b) => a.v - b.v);
  if ((ends[1].v - ends[0].v) / hi < 0.07) ends[1].v = ends[0].v + 0.07 * hi;
  chart($("#rw-d-chart"), (width) => {
    const wide = width >= 520;
    return defineChart({
      marks: [
        ...(o.partial && lastY < planned ? span(lastY, planned, { y: [0, hi], label: "still to come", labelAt: hi }) : []),
        lineY(pts, { id: "need", x: "y", y: "need", stroke: "var(--ink-muted)", strokeWidth: 1.5, strokeDasharray: "6 4" }),
        lineY(pts, { id: "bal", x: "y", y: "B", stroke: color, strokeWidth: 2.5 }),
        ...(o.gone ? [decorative(dot([lp], { id: "gone", x: "y", y: () => 0, r: 4.5, fill: "var(--danger)", stroke: "var(--surface-raised)", strokeWidth: 2, key: () => "gone" }))] : []),
        ...(wide ? [decorative(text(ends.map((e) => ({ x: lp.y, y: e.v, label: e.t })), { id: "ends", x: "x", y: "y", text: "label", key: "label", anchor: "start", dx: 8, dy: -3, fontSize: 12, fontWeight: 600, fill: "var(--ink)" }))] : []),
      ],
      scales: {
        x: valueAxis({ domain: [o.st - 1, planned], nice: false, grid: false, values: xTicks, format: (y) => (y === o.st - 1 ? `Start ${o.st}` : String(y)) }),
        y: valueAxis({ domain: [0, hi], nice: false, values: yTicks, format: (n) => (!n ? "$0" : n >= 1e6 ? "$" + +(n / 1e6).toFixed(2) + "M" : "$" + Math.round(n / 1000) + "K") }),
      },
      margin: { top: 12, right: wide ? 140 : 12, bottom: 28, left: 56 }, theme, focus: "group-x",
      tooltip: tipRows((d) => {
        const p = pts.find((q) => q.y === d.y);
        return { title: d.y === o.st - 1 ? `Start of ${o.st}` : `End of ${d.y}`, rows: [["Balance", p.B > 0 ? money(p.B) : "ran out", color], ["Needed to keep pace", money(p.need), "var(--ink-muted)"]] };
      }),
    });
  }, { height: 260 });
}
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // a click on the backdrop closes it

const segs = {
  draw: segmented($("#rw-draw"), { onChange: (v) => { state.draw = v; draw(); } }),
  raise: segmented($("#rw-raise"), { onChange: (v) => { state.raise = v; draw(); } }),
};

const rwCounts = table($("#rw-counts"), {
  columns: [
    { key: "series", label: "Invested in", value: (r) => r.s.name, text: true, rowHeader: true },
    { key: "done", label: "Finished" }, { key: "kept", label: "Kept up" }, { key: "shrank", label: "Lasted, but shrank" },
    { key: "out", label: "Ran out" }, { key: "open", label: "Still underway" }, { key: "openOut", label: "Already ran out" },
  ],
  sections: { by: (r) => r.len, label: (len) => `${len} years` },
  labels: false,
});
function draw() {
  PAL = { kept: css("chart-1"), out: css("danger"), shrank: mix(css("surface-raised"), css("danger"), 0.3), surface: css("surface-raised") };
  const W0 = DRAWS[state.draw];
  segs.draw.set(state.draw); segs.raise.set(state.raise);
  legend($("#rw-legend"), [...["kept", "shrank", "out"].map((k) => ({ label: LABEL[k] + (k === "kept" ? " (dotted)" : k === "out" ? " (crossed)" : ""), color: fill(k), shape: "square" })),
    { label: "Still underway (faded)", color: fill("shrank"), shape: "square", faded: true }]);

  // every retirement, every series and length
  const all = {};
  LENGTHS.forEach((len) => SERIES.forEach((s) => {
    const list = [];
    // every start year through ten years after the book, finished or still underway
    for (let st = Math.max(s.first, state.early ? Y0 : FROM); st <= LAST_START; st++) list.push(retire(s, st, len, W0));
    all[len + s.name] = list;
  }));
  const count = (list, k) => list.filter((o) => o.outcome === k).length;
  const done = (list) => list.filter((o) => !o.partial), open = (list) => list.filter((o) => o.partial);

  // ---------- tiles: 30-year retirements
  stats($("#rw-tiles"), SERIES.map((s) => {
    const l = done(all[30 + s.name]), u = open(all[30 + s.name]), k = count(l, "kept"), out = count(l, "out");
    return { label: `${s.name}: 30-year retirements that kept up`, value: `${k} of ${l.length}`,
      compare: `${out} ran out of money.` + (u.length ? ` Of ${u.length} still underway, ${count(u, "out")} already have.` : "") };
  }));
  $("#rw-note").textContent = `${money(W0)} the first year from ${money(START)}, ${RAISE[state.raise]}. One square per retiree, at the year they retired; hover for the numbers, click for year by year.`;

  // ---------- grid: a block per length, a row per series, a square per retirement at its first year
  const svg = $("#rw"); svg.innerHTML = "";
  const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  const from = state.early ? Y0 : FROM, lastStart = LAST_START, n = lastStart - from + 1;
  const W = 1040, L = 118, R = 12, cw = (W - L - R) / n, h = 16, rowH = h + 4;
  const x = (y) => L + (y - from) * cw;
  let y = 44; // two rows of book labels above the axis
  const axis = (yy) => { for (let yr = Math.ceil(from / 10) * 10; yr <= lastStart; yr += 10) el("text", { x: x(yr) + cw / 2, y: yy, "text-anchor": "middle" }, String(yr)); };
  axis(y); y += 10;
  LENGTHS.forEach((len) => {
    const blockTop = y;
    el("text", { class: "group", x: 0, y: y + 14 }, `${len}-year retirements`);
    y += 20;
    SERIES.forEach((s) => {
      el("text", { class: "series", x: 0, y: y + h - 4 }, s.name);
      const list = all[len + s.name];
      list.forEach((o) => {
        const xx = x(o.st), r = el("rect", { class: o.partial ? "cell partial" : "cell", x: xx + 0.5, y, width: Math.max(1, cw - 1), height: h, rx: 1.5, fill: fill(o.outcome) });
        r.addEventListener("mousemove", (e) => { r.classList.add("on"); showTip(e, o); });
        r.setAttribute("tabindex", "0"); r.setAttribute("role", "button");
        r.setAttribute("aria-label", `${o.s.name}, ${o.len}-year retirement from ${o.st}: ${o.gone ? "ran out in " + o.gone : (o.partial ? SO_FAR : LABEL)[o.outcome]}. Open year by year`);
        r.addEventListener("click", () => { tip.hide(); openDetail(o); });
        r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(o); } });
        r.addEventListener("mouseleave", () => { r.classList.remove("on"); tip.hide(); });
        const cx = xx + cw / 2, cy = y + h / 2;
        if (o.outcome === "kept") el("circle", { cx, cy, r: 1.6, fill: PAL.surface, "pointer-events": "none" });
        if (o.outcome === "out") el("path", { d: `M${cx - 2},${cy - 2}L${cx + 2},${cy + 2}M${cx + 2},${cy - 2}L${cx - 2},${cy + 2}`, stroke: PAL.surface, "stroke-width": 1.2, "pointer-events": "none" });
      });
      y += rowH;
    });
    // retirements that started to the left of this line had ended by 2002, before the book came out
    const ex = x(2003 - len + 1);
    if (2003 - len + 1 > from) {
      el("line", { x1: ex, x2: ex, y1: blockTop + 2, y2: y - 2, class: "ended" });
      el("text", { x: ex - 4, y: blockTop + 14, "text-anchor": "end", class: "ended-label" }, "←"); // the arrow points at the ended ones
      el("text", { x: ex + 5, y: blockTop + 14, class: "ended-label" }, "Ended before TMMO");
    }
    y += 10;
  });
  // the books, each labeled to the left of its line, on its own row so the labels never meet:
  // The Total Money Makeover on top, Financial Peace (fainter) below it
  const fx = x(FIRST_BOOK) + cw / 2;
  el("line", { x1: fx, x2: fx, y1: 18, y2: y - 8, class: "book book--first" });
  el("text", { x: fx - 6, y: 28, "text-anchor": "end", class: "book-label book-label--first" }, "Financial Peace, 1992");
  const bx = x(Math.floor(BOOK)) + (BOOK % 1) * cw;
  el("line", { x1: bx, x2: bx, y1: 4, y2: y - 8, class: "book" });
  el("text", { x: bx - 6, y: 12, "text-anchor": "end", class: "book-label" }, "The Total Money Makeover, Sept 2003");
  axis(y + 6);
  el("text", { x: L, y: y + 24 }, "Year retired");
  svg.setAttribute("viewBox", `0 0 ${W} ${y + 30}`);

  // ---------- the figure's data: every retirement shown
  const flat = LENGTHS.flatMap((len) => SERIES.flatMap((s) => all[len + s.name]));
  const outcome = (o) => (o.gone ? "Ran out in " + o.gone : (o.partial ? SO_FAR : LABEL)[o.outcome]);
  figureData($("#rw-fig"), flat, [
    { key: (o) => o.s.name, label: "Invested in" }, { key: "len", label: "Years", numeric: true }, { key: "st", label: "Retired" },
    { key: outcome, label: "How it went" },
    { key: "paid", label: "Paid out", numeric: true, format: money },
    { key: "B", label: "Left at the end", numeric: true, format: money },
    { key: "real", label: "In first-year dollars", numeric: true, format: money },
  ], {
    caption: `Every retirement shown: ${money(W0)} the first year from ${money(START)}, ${RAISE[state.raise]}`, tools: false,
  });
  csvButton($("#rw-fig"), flat.map((o) => ({ series: o.s.name, years: o.len, first_year: o.st, still_underway: o.partial, outcome: o.outcome, ran_out: o.gone ?? "", paid_out: Math.round(o.paid), balance: Math.round(o.B), balance_first_year_dollars: Math.round(o.real) })), `retirements-${state.draw === "book" ? "40000" : "7-59-percent"}-${state.raise}`);

  // ---------- counts: every length and series, finished and still underway, a section for each length
  rwCounts.update(LENGTHS.flatMap((len) => SERIES.map((s) => {
    const list = all[len + s.name], d = done(list), u = open(list);
    return { len, s, done: d.length, kept: count(d, "kept"), shrank: count(d, "shrank"), out: count(d, "out"), open: u.length, openOut: count(u, "out") };
  })));
}
$("#rw-early").checked = state.early;
$("#rw-early").addEventListener("change", (e) => { state.early = e.target.checked; draw(); });
window.addEventListener("themechange", draw);
draw();

// figureData()'s PNG button needs a TanStack chart, and this figure is drawn by hand: it gets a CSV button only
function csvButton(fig, rows, name, cols) {
  let tools = fig.querySelector(".bb-chart__tools");
  if (!tools) { tools = Object.assign(document.createElement("div"), { className: "bb-chart__tools bb-noprint" }); (fig.querySelector(".bb-chart__source") || fig.querySelector(".bb-chart__plot")).after(tools); }
  let b = tools.querySelector(".bb-download");
  if (!b) {
    b = Object.assign(document.createElement("button"), { type: "button", className: "bb-download", textContent: "CSV" });
    b.setAttribute("aria-label", "Download the data for this chart");
    b.addEventListener("click", () => downloadCSV(b.csvRows, b.csvName + ".csv", b.csvCols));
    tools.appendChild(b);
  }
  Object.assign(b, { csvRows: rows, csvName: name, csvCols: cols });
}
