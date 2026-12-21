// "What actually happened" — the book’s $500,000 and $40,000, drawn monthly, raised each January by the actual
// inflation of the year before (or a flat 4%, the book’s figure), through every real 20, 25, 30 and 40-year retirement
// in the record.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: the main chart is still drawn by hand (a panel per investment, a column per retiree growing
// up a year at a time, each a button that opens its year-by-year dialog) inside a .bb-chart, with floatingTip() and
// figureData(), and CSS colors, so a theme change needs no redraw; the dialog’s chart is TanStack lines through chart();
// stats() for the tiles, segmented() for the switches, table() for the year by year and for the counts (a section for
// each length).
import { defineChart, dot, lineY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, span, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { downloadCSV, floatingTip, segmented, stats, table, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
const START = 5e5, LENGTHS = [20, 25, 30, 40], BOOK = 2003 + 8.5 / 12, Y0 = 1926, LAST = H.last;
const FIRST_BOOK = 1992; // Financial Peace, Ramsey’s first book
const LAST_START = F.last; // every start year in the record; the later ones are still underway
const m12 = Math.pow(1.12, 1 / 12) - 1, FAC = (Math.pow(1 + m12, 12) - 1) / (12 * m12); // checks at the end of each month
const DRAWS = { book: 0.08 * START, steel: (0.08 / FAC) * START }; // $40,000, or 7.59%: $37,955
// retirements that begin before the funds' record (the S&P 500 index only) are hidden unless asked for
// raise: "cpi", the past year’s actual inflation; or "book", a flat 4% every year
// the S&P 500 starts in 1960, far enough back for 40-year retirements that ended before the book; early: back to 1926
const state = { draw: "book", raise: "cpi", early: false }, FROM = 1960;
const RAISE = { cpi: "raised each January by the past year’s inflation", book: "raised 4% each January" };
const infl = (y) => H.infl[y - H.first];
const SERIES = [
  { name: "S&P 500 index", long: "the S&P 500 index (no costs)", first: Y0, r: (y) => H.stocks[y - H.first] },
  { name: "VFINX", long: "VFINX, Vanguard 500 Index Fund", first: F.first, r: (y) => F.compare.SP[y - F.first] },
  { name: "Four funds", long: "Ramsey’s four funds, 25% each", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
];
const $ = (s) => document.querySelector(s);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";

// one retirement: $W a year in twelve payments at the end of each month, the rest growing at that year’s
// return spread evenly over its months; each January the check is raised by the past year’s inflation, or by
// 4% when state.raise is "book". Keeping up is always judged against actual prices.
// One that hasn’t finished yet (partial) runs through the last year of data and is judged as it stands.
function retire(s, st, len, W0) {
  let B = START, W = W0, P = 1, paid = 0, g = 1, gone = null;
  const partial = st + len - 1 > LAST, run = Math.min(len, LAST - st + 1), path = [];
  for (let k = 0; k < run; k++) {
    const y = st + k, m = Math.pow(1 + s.r(y), 1 / 12) - 1, before = paid;
    for (let j = 0; j < 12; j++) {
      B *= 1 + m; // a month’s growth, then the check at the end of the month
      if (B < W / 12) { paid += B; B = 0; gone = y; break; }
      B -= W / 12; paid += W / 12;
    }
    // year by year, for the detail view: that year’s return and inflation, what was paid, and where it ended
    path.push({ y, r: s.r(y), i: infl(y), check: W, paid: paid - before, B, need: START * P * (1 + infl(y)), real: B / (P * (1 + infl(y))) });
    if (gone) break;
    g *= 1 + s.r(y); P *= 1 + infl(y); W *= state.raise === "book" ? 1.04 : 1 + infl(y);
  }
  // rates over the full years lived: all of them, or those before the year the money ran out
  const end = partial ? LAST : st + len - 1, real = B / P, yrs = gone ? gone - st : run;
  return { s, st, end, len, partial, gone, B, real, P, paid, yrs, path, lastCheck: gone ? null : W / (1 + infl(end)), cagr: yrs ? Math.pow(g, 1 / yrs) - 1 : null, inflRate: yrs ? Math.pow(P, 1 / yrs) - 1 : null,
    outcome: gone ? "out" : real >= START ? "kept" : "shrank" };
}

// ---------- one year of a retirement: the classes that color it, blue while it keeps up with inflation and red while it doesn’t
const band = (p) => (p.B <= 0 ? "out" : p.real >= 2 * START ? "kept2" : p.real >= START ? "kept" : p.real >= START / 2 ? "shrank" : "shrank2");
const BANDS = [["kept2", "At least doubled, after inflation"], ["kept", "Kept up with inflation"], ["shrank", "Shrank"], ["shrank2", "Shrank by more than half"], ["out", "Ran out of money"], ["gone", "Nothing left"]];
const LABEL = { kept: "Kept up with inflation", shrank: "Lasted, but shrank", out: "Ran out of money" };
const SO_FAR = { kept: "On track so far", shrank: "Falling behind so far" };
const status = (o, text) => `<span style="font-weight:600;color:var(${o.outcome === "kept" ? "--chart-1" : "--danger"})">${text}</span>`;

// how a retirement had turned out at each length it has reached: “20 years: kept up; 25 years: shrank”
const atLengths = (o) => LENGTHS.filter((len) => o.st + len - 1 <= LAST).map((len) => {
  const p = o.path[len - 1];
  return `${len} years: ${!p || p.B <= 0 ? "ran out" : p.real >= START ? "kept up" : "shrank"}`;
}).join("; ");

const tip = floatingTip();
// the tooltip for year k of a retirement; past the year the money ran out, how it ended
function showTip(e, o, k) {
  const p = o.path[k - 1], lived = p && p.B > 0;
  tip.show(tipHTML({
    title: `${o.s.name}, retired January ${o.st}`,
    sub: lived ? `Year ${k}, end of ${p.y}<br>` + status({ outcome: p.real >= START ? "kept" : "shrank" }, BANDS.find(([b]) => b === band(p))[1])
      : status(o, `Ran out in ${o.gone}, year ${o.gone - o.st + 1}`),
    rows: lived ? [
      ["Balance", money(p.B)],
      [`In ${o.st} dollars`, `${money(p.real)} of ${money(START)}`],
      ["Paid out that year", money(p.paid)],
      ["That year’s return", pct(p.r)],
      ["That year’s inflation", pct(p.i)],
    ] : [
      ["First year", `${money(DRAWS[state.draw])} (${money(DRAWS[state.draw] / 12)} a month)`],
      ["Raised each January", state.raise === "book" ? "4%" : "by inflation"],
      o.yrs && [`Prices rose, ${o.st}–${o.gone - 1}`, `${pct(o.inflRate)} a year`],
      o.yrs && [`Returns, ${o.st}–${o.gone - 1}`, `${pct(o.cagr)} a year`],
      ["Paid out in all", money(o.paid)],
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
  $("#rw-d-title").textContent = `${o.s.name}: retired January ${o.st}`;
  $("#rw-d-status").innerHTML = status(o, o.gone ? `Ran out in ${o.gone}, year ${o.gone - o.st + 1}` : o.partial ? `${SO_FAR[o.outcome]}: year ${o.yrs} of ${o.len} at the end of ${LAST}` : LABEL[o.outcome]) +
    ` <span class="bb-muted">· ${money(DRAWS[state.draw])} the first year from ${money(START)}, ${RAISE[state.raise]}, ${o.s.long}.${atLengths(o) ? ` At ${atLengths(o)}.` : ""}</span>`;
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

// ---------- walkthrough: “How to read this chart”, a short tour of the first panel, only when asked for. Driver.js loads
// on the first click. Its words come from the retirements on screen, so they hold whichever switches are set.
const DRIVER = "https://cdn.jsdelivr.net/npm/driver.js@1.14.0/dist/driver.";
let view; // the first panel as last drawn: { all, x, y, right }
const loadDriver = () => Promise.all([
  import(DRIVER + "js.mjs"),
  $("#driver-css") || new Promise((ok, no) => {
    const l = Object.assign(document.createElement("link"), { id: "driver-css", rel: "stylesheet", href: DRIVER + "css", onload: ok, onerror: () => { l.remove(); no(new Error("driver.css")); } });
    document.head.prepend(l); // ahead of the page’s own styles, which restyle it
  }),
]).then(([m]) => m.driver);

function tourSteps(spot) {
  const { all, x, y, right } = view, s = SERIES[0], o = all[40 + s.name].find((r) => r.st === 1996);
  const n = o.path.length, blue = o.path.findLastIndex((p) => p.real >= START) + 1, col = (a, b) => spot(x(o.st), y(b), x(o.st + 1) - x(o.st), y(a) - y(b));
  const d30 = all[30 + s.name].filter((r) => !r.partial), kept30 = d30.filter((r) => r.outcome === "kept").length;
  const seen = Math.max(all[40 + s.name][0].st, 2003 - 40); // the first column the book’s line crosses
  return [
    [col(0, n), "One column, one retiree", `This is someone who retired in January ${o.st} with ${money(START)} in ${s.long}, and spent ${money(DRAWS[state.draw])} the first year. Read it from the bottom up. Each step is one more year.`],
    blue && [col(0, blue), "Blue: keeping up", `In a blue year, the nest egg still bought at least what ${money(START)} bought at the start. The stronger blue means it had at least doubled. This retiree’s last blue year was ${o.st + blue - 1}, year ${blue}.`],
    blue < n && [col(blue, n), "Red: falling behind", "In a red year, it bought less than that. The stronger red means it had shrunk by more than half. " +
      (o.gone ? `The strongest red marks the year the money ran out: ${o.gone}, year ${n}. There’s nothing left above it.` : `This retiree still had money at the end of ${LAST}. When the money runs out, the strongest red marks the year.`)],
    [spot(0, y(31), right, y(29) - y(31)), "Read across for 30 years", `The color just under this line is how each retiree stood after 30 years. The count is on the right: ${kept30} of the ${d30.length} who got that far had kept up. The lines at 20, 25 and 40 years work the same way.`],
    [spot(x(seen), y(2003 - seen), x(2003) - x(seen), y(0) - y(2003 - seen)), "What a reader could have checked", "The solid stepped line is when The Total Money Makeover came out. Everything below it had already happened. Everything above it was still to come. The dashed line is the same thing for Financial Peace, in 1992."],
    [spot(x(2009), y(LAST - 2009 + 1), x(LAST_START + 1) - x(2009), y(0) - y(LAST - 2009 + 1)), "Still underway", `The record ends in ${LAST}, so newer retirees have shorter columns. Nobody knows yet how theirs turn out.`],
    [$("#rw-fig .rw-grid"), "Now try one", "VFINX and Ramsey’s four funds work the same way. Hover over any column for the numbers, or click it to see that retirement year by year."],
  ].filter(Boolean);
}

$("#rw-tour").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  let driver;
  try { driver = await loadDriver(); } catch { btn.textContent = "Couldn’t load the walkthrough. Try again"; return; } finally { btn.disabled = false; }
  btn.textContent = "How to read this chart";
  // what each step points at: a clear box over part of the drawing, gone when the tour ends
  const boxes = [], spot = (x, y, width, height) => {
    const r = document.createElementNS(NS, "rect");
    for (const [k, v] of Object.entries({ x, y, width, height, fill: "none", "aria-hidden": "true" })) r.setAttribute(k, v);
    $("#rw").append(r); boxes.push(r);
    return r;
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  driver({
    steps: tourSteps(spot).map(([element, title, description]) => ({ element, popover: { title, description } })),
    popoverClass: "rw-tour", animate: !still, smoothScroll: !still, overlayOpacity: 0.55, stagePadding: 4, stageRadius: 4, disableActiveInteraction: true,
    showProgress: true, progressText: "{{current}} of {{total}}", nextBtnText: "Next", prevBtnText: "Back", doneBtnText: "Done",
    onDestroyed: () => { boxes.forEach((r) => r.remove()); btn.focus({ preventScroll: true }); },
  }).drive();
});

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
  const W0 = DRAWS[state.draw];
  segs.draw.set(state.draw); segs.raise.set(state.raise);
  legend($("#rw-legend"), [...BANDS.map(([b, label]) => ({ label, color: `var(--rw-${b})`, shape: "square" })),
    { label: "When the book came out", color: "var(--ink)", shape: "line" }]);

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
  $("#rw-note").textContent = `${money(W0)} the first year from ${money(START)}, ${RAISE[state.raise]}. One column per retiree, growing up a year at a time; hover for the numbers, click for year by year.`;

  // ---------- chart: a panel per series, a column per retirement at its first year, a row per year of it
  const svg = $("#rw"); svg.innerHTML = "";
  const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  const from = state.early ? Y0 : FROM, MAX = LENGTHS[LENGTHS.length - 1];
  const W = 1040, L = 46, R = 132, cw = (W - L - R) / (LAST_START - from + 1), rowH = 4.4;
  const x = (y) => L + (y - from) * cw;
  let top = 26, bottom;
  SERIES.forEach((s, i) => {
    const base = top + MAX * rowH, y = (k) => base - k * rowH, list = all[MAX + s.name], first = list[0].st;
    if (!i) view = { all, x, y, right: W };
    el("text", { class: "group", x: 0, y: top - 11 }, s.name);
    if (!i) el("text", { x: W, y: top - 11, "text-anchor": "end" }, "Kept up, of those finished");

    // the years of each retirement, neighbors in the same band drawn as one piece; then the years with nothing left
    list.forEach((o) => {
      const seen = Math.min(MAX, LAST - o.st + 1);
      const piece = (a, b, cls) => el("rect", { class: "rw-" + cls, x: x(o.st) + 0.5, y: y(b), width: cw - 1, height: (b - a) * rowH });
      let a = 0;
      o.path.forEach((p, k) => { if (!o.path[k + 1] || band(o.path[k + 1]) !== band(p)) { piece(a, k + 1, band(p)); a = k + 1; } });
      if (seen > a) piece(a, seen, "gone");
    });
    el("line", { class: "base", x1: x(first), x2: x(LAST_START + 1), y1: base + 0.5, y2: base + 0.5 });

    // a line across at each length, with how many of those that got there had kept up
    LENGTHS.forEach((len) => {
      const d = done(all[len + s.name]), end = x(LAST - len + 2);
      if (first > from) el("line", { class: "lead", x1: L, x2: x(first), y1: y(len), y2: y(len) });
      el("line", { class: "cut", x1: x(first), x2: end, y1: y(len), y2: y(len) });
      el("line", { class: "lead", x1: end, x2: W - R + 6, y1: y(len), y2: y(len) });
      el("text", { x: L - 6, y: y(len) + 4, "text-anchor": "end" }, `${len} yrs`);
      el("text", { class: "count", x: W, y: y(len) + 4, "text-anchor": "end" }, `${count(d, "kept")} of ${d.length}`);
    });

    // the books: the years below each stepped line were over before the year that book came out
    [[FIRST_BOOK, "book book--first"], [Math.floor(BOOK), "book"]].forEach(([yr, cls]) => {
      let d = "";
      for (let st = Math.max(first, yr - MAX); st < yr; st++) d += `${d ? "L" : "M"}${x(st)},${y(yr - st)}L${x(st + 1)},${y(yr - st)}`;
      d += `L${x(yr)},${base + (i ? 0 : 20)}`; // in the first panel, on down to its label
      el("path", { class: "book-halo", d }); el("path", { class: cls, d });
    });
    for (let yr = Math.ceil(from / 10) * 10; yr <= LAST_START; yr += 10) el("text", { x: x(yr) + cw / 2, y: base + 15, "text-anchor": "middle" }, String(yr));
    if (!i) {
      el("text", { class: "book-label book-label--first", x: x(FIRST_BOOK) + 4, y: base + 32, "text-anchor": "end" }, "Financial Peace, 1992");
      el("text", { class: "book-label", x: x(Math.floor(BOOK)) - 4, y: base + 32 }, "The Total Money Makeover, Sept 2003");
    }

    // on top, a button for each column
    list.forEach((o) => {
      const seen = Math.min(MAX, LAST - o.st + 1);
      const r = el("rect", { class: "col", x: x(o.st), y: y(seen), width: cw, height: seen * rowH, tabindex: "0", role: "button",
        "aria-label": `${o.s.name}, retired ${o.st}: ${o.gone ? `ran out in ${o.gone}, year ${o.gone - o.st + 1}` : (o.partial ? SO_FAR : LABEL)[o.outcome]}. ${atLengths(o) ? atLengths(o) + ". " : ""}Open year by year` });
      r.addEventListener("mousemove", (e) => {
        const b = r.getBoundingClientRect();
        r.classList.add("on"); showTip(e, o, Math.max(1, Math.min(seen, Math.ceil(((b.bottom - e.clientY) / b.height) * seen))));
      });
      r.addEventListener("mouseleave", () => { r.classList.remove("on"); tip.hide(); });
      r.addEventListener("click", () => { tip.hide(); openDetail(o); });
      r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(o); } });
    });
    bottom = base; top = base + (i ? 50 : 68);
  });
  el("text", { x: L, y: bottom + 32 }, "Year retired");
  svg.setAttribute("viewBox", `0 0 ${W} ${bottom + 38}`);

  // ---------- the figure’s data: every retirement shown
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
