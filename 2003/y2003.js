// "2003, the year the book came out": the book's 12%, 4% and 8% checked from where a reader stood in 2003, in three points.
//   1. make 12% or average 12%: the book's claims, and its 2024 edition's 11.59%
//   2. before the book: the stretches a 2003 reader could check, and every retirement from 1960 to 2002 as it stood
//      at the end of 2002
//   3. after the book: retirements begun 2003 to 2005 three ways, every start year through 2012, and the four funds
//      from 2003 to 2012
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). The retirement model is the one on eight/: checks at
// the end of each month, raised 4% each January (the book's inflation) rather than the past year's actual inflation, as
// in the Morningstar reports on morningstar/; actual inflation measures what is left, in dollars of the starting year.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureTools, lineChart, refLine, span, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { factsHTML, segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker), LAST = H.last;
const START = 5e5, DRAW = 4e4, TARGET = 0.12, BOOK_INFL = 0.04;
const ENDS = [1998, 1999, 2000, 2001, 2002], LENGTHS = [30, 40], AFTER = [2003, 2004, 2005];
const infl = (y) => H.infl[y - H.first];
const SERIES = {
  sp: { name: "S&P 500 index", long: "the S&P 500 index (no costs)", first: H.first, r: (y) => H.stocks[y - H.first],
    source: "S&P 500 total returns and inflation (the December to December change in consumer prices): Aswath Damodaran, NYU Stern." },
  vfinx: { name: "VFINX", long: "VFINX, Vanguard 500 Index Fund", first: F.first, r: (y) => F.compare.SP[y - F.first],
    source: "VFINX total returns at NAV, distributions reinvested (Yahoo Finance); inflation: Aswath Damodaran, NYU Stern." },
  four: { name: "Ramsey’s four funds", long: "Ramsey's four funds, 25% each", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length,
    source: "The four funds' total returns at NAV, distributions reinvested, before the Class A sales charge (fund filings, Capital Group, Yahoo Finance); inflation: Aswath Damodaran, NYU Stern." },
};
const SP = SERIES.sp, FOUR = SERIES.four;
const $ = (s) => document.querySelector(s);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
const short = (v) => (v >= 999500 ? "$" + (v / 1e6).toFixed(1) + "M" : "$" + Math.round(v / 1000) + "K");
const exact = (v) => ({ title: money(v) });
const tick = (n) => (!n ? "$0" : n >= 1e6 ? "$" + +(n / 1e6).toFixed(2) + "M" : "$" + Math.round(n / 1000) + "K");

function stretch(s, a, b) {
  let g = 1, P = 1, sum = 0;
  for (let y = a; y <= b; y++) { g *= 1 + s.r(y); P *= 1 + infl(y); sum += s.r(y); }
  const n = b - a + 1;
  return { avg: sum / n, grew: Math.pow(g, 1 / n) - 1, infl: Math.pow(P, 1 / n) - 1 };
}

// one retirement, as on eight/ but with 4% raises; `to` stops it early (the end of 2002 for the strip a 2003 reader could see)
function retire(s, st, len, { cpi = false, to = LAST } = {}) {
  let B = START, W = DRAW, P = 1, paid = 0, gone = null;
  const run = Math.min(len, to - st + 1), path = [{ y: st - 1, B: START, real: START }];
  for (let k = 0; k < run; k++) {
    const y = st + k, m = Math.pow(1 + s.r(y), 1 / 12) - 1;
    for (let j = 0; j < 12; j++) {
      B *= 1 + m;
      if (B < W / 12) { paid += B; B = 0; gone = y; break; }
      B -= W / 12; paid += W / 12;
    }
    path.push({ y, B, real: B / (P * (1 + infl(y))) });
    if (gone) break;
    P *= 1 + infl(y); W *= 1 + (cpi ? infl(y) : BOOK_INFL);
  }
  const end = gone ? gone - 1 : st + run - 1, real = B / P;
  return { s, st, len, to, byCpi: cpi, run, gone, B, real, paid, path, partial: st + len - 1 > to, ...stretch(s, st, end),
    outcome: gone ? "out" : real >= START ? "kept" : "shrank" };
}
const STATUS = { out: "Ran out", shrank: "Lasted, but shrank", kept: "Kept up with prices" };
const YBY_INV = { sp: "sp", vfinx: "vf", four: "four" };
const keyOf = (s) => Object.keys(SERIES).find((k) => SERIES[k] === s);
const ybyHref = (o) => `../year-by-year/#st=${o.st}&inv=${YBY_INV[keyOf(o.s)]}&len=${o.len}${o.byCpi ? "&raise=cpi" : ""}`;
const dataOf = (o) => `data-y3="${keyOf(o.s)} ${o.st} ${o.len} ${o.to} ${o.byCpi ? 1 : 0}"`;
const statusLink = (o, cls, text) =>
  `<a class="y3-status-${cls} y3-yby" href="${ybyHref(o)}" ${dataOf(o)} title="See this retirement">${text}</a>`;
const statusText = (o) => (o.gone ? `Ran out in ${o.gone}` : o.partial ? (o.outcome === "kept" ? "On track so far" : "Falling behind so far") : STATUS[o.outcome]);
const statusHTML = (o) => (o.gone
  ? `${statusLink(o, "out", statusText(o))}<span class="bb-subline">year ${o.gone - o.st + 1}</span>`
  : `${statusLink(o, o.outcome, statusText(o))}<span class="bb-subline">${money(o.real)} in ${o.st} dollars</span>`);

function markLabels(el) {
  el.querySelectorAll(".bb-stat__label").forEach((p) => {
    p.innerHTML = p.innerHTML.replace(/\b(averaged|grew)\b( 12% or more)?/gi, (_, w, rate) => {
      const cls = /^grew$/i.test(w) ? "hl-grow" : "hl-avg";
      return `<mark class='${cls}'>${w}${rate || ""}</mark>`;
    });
  });
}
const rateCls = (v) => (v >= TARGET ? "y3-status-kept" : undefined);
const inflCls = (v) => (v <= BOOK_INFL ? "y3-status-kept" : undefined);

// ---------- 1. make 12%, or average 12%?
stats($("#claims"), [
  { label: "Stocks earn", value: "12%", compare: "a year, on average" },
  { label: "Prices rise", value: "4%", compare: "a year" },
  { label: "12% − 4% leaves", value: "8%", compare: "to spend: $40,000 a year from $500,000" },
  { label: "Raise every year", value: "For life", compare: "your income keeps up, “’til death do you part”" },
]);
const spAvg = stretch(SP, 2003, LAST);
stats($("#avg-tiles"), [
  { label: "The 2024 edition’s figure", value: "11.59%", compare: "<mark class='hl-avg'>averaged</mark> over ninety-plus years; the money <mark class='hl-grow'>grew</mark> about <mark class='hl-grow'>9.8%</mark>" },
  { label: `S&P 500 averaged, 2003–${LAST}`, value: pct(spAvg.avg), compare: `the money <mark class='hl-grow'>grew</mark> <mark class='hl-grow'>${pct(spAvg.grew)}</mark> a year` },
]);
markLabels($("#avg-tiles"));

// ---------- 2. before the book
const stretches = LENGTHS.flatMap((len) => ENDS.map((end) => ({ len, a: end - len + 1, b: end, ...stretch(SP, end - len + 1, end) })));
const count = (f) => stretches.filter(f).length;
stats($("#check-tiles"), [
  { label: "Averaged 12% or more", value: `${count((r) => r.avg >= TARGET)} of ${stretches.length}`, compare: "the book’s way of counting" },
  { label: "Grew 12% or more a year", value: `${count((r) => r.grew >= TARGET)} of ${stretches.length}`, compare: "what the money actually <mark class='hl-grow'>grew</mark> at" },
  { label: "Inflation over 4% a year", value: `${count((r) => r.infl > BOOK_INFL)} of ${stretches.length}`, compare: "the book plans on 4%" },
]);
markLabels($("#check-tiles"));
table($("#stretches"), {
  columns: [
    { key: "years", label: "Years", value: (r) => `${r.a}–${r.b}`, text: true, rowHeader: true },
    { key: "avg", label: "<mark class='hl-avg'>Averaged</mark>", format: (v) => pct(v, 2), cls: rateCls },
    { key: "grew", label: "<mark class='hl-grow'>Grew</mark>", format: (v) => pct(v, 2), cls: rateCls },
    { key: "infl", label: "Inflation", cls: inflCls, format: (v) => pct(v, 2) },
  ],
  sections: { by: (r) => r.len, label: (len) => `${len}-year stretches<span class="bb-group__note">ending 1998 to 2002</span>` },
  caption: "The S&P 500’s most recent 30 and 40-year stretches in 2003",
  className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
}).update(stretches);

// a strip of start years: one cell a retirement, coloured by how it went, each linking to year-by-year/
const YEARS = []; for (let y = 1960; y <= 2012; y++) YEARS.push(y);
// the book came out in September 2003: a line about 70% of the way through the 2003 cell, on every row, with its
// label in a row of its own above. Its left edge allows for the 1px gaps between cells.
const PUB = { year: 2003, at: 8.5 / 12, label: "Book came out, Sept. 2003" };
function strip(el, rows, { years }) {
  const n = years.length, cols = `repeat(${n}, minmax(0, 1fr))`, pos = PUB.year - years[0] + PUB.at;
  const line = `<i class="y3-strip__pub" style="left:calc((100% - ${n - 1}px) * ${(pos / n).toFixed(5)} + ${Math.floor(pos)}px)" aria-hidden="true"></i>`;
  const top = `<div class="y3-strip__row y3-strip__pubrow"><div></div><div class="y3-strip__cells">${line.replace("></i>", `><span>${PUB.label}</span></i>`)}</div></div>`;
  const row = ({ label, s, len, to }) => `<div class="y3-strip__row"><div class="y3-strip__label">${label}</div><div class="y3-strip__cells" style="grid-template-columns:${cols}">${line}${years.map((st) => {
    if (st < s.first || st > to) return `<span class="y3-strip__cell y3-strip__cell--none"></span>`;
    const o = retire(s, st, len, { to }), going = !o.gone && o.partial;
    const tip = `Retired ${st}: ${o.gone ? `ran out in ${o.gone}, year ${o.gone - st + 1}` : `${going ? "still going" : "lasted " + len + " years"}, ${money(o.real)} in ${st} dollars at the end of ${Math.min(to, st + len - 1)}`}`;
    return `<a class="y3-strip__cell y3-strip__cell--${o.outcome}${going ? " y3-strip__cell--going" : ""}" href="${ybyHref(o)}" ${dataOf(o)} title="${tip}" aria-label="${tip}"></a>`;
  }).join("")}</div></div>`;
  const axis = `<div class="y3-strip__row y3-strip__axis" aria-hidden="true"><div></div><div class="y3-strip__cells" style="grid-template-columns:${cols}">${years.map((y) => `<span>${y % 10 === 0 ? y : ""}</span>`).join("")}</div></div>`;
  el.innerHTML = top + rows.map(row).join("") + axis;
}
// the strip's key: [class, text] pairs
const KEY = (items) => items.map(([c, t]) => `<span class="y3-strip__key"><i class="${c.split(" ").map((x) => "y3-strip__cell--" + x).join(" ")}"></i>${t}</span>`).join("");

const Y2002 = YEARS.filter((y) => y <= 2002);
strip($("#strip-2002"), [{ label: "S&amp;P 500, at the end of 2002", s: SP, len: 30, to: 2002 }], { years: YEARS.filter((y) => y <= 2003) });
$("#strip-2002-key").innerHTML = KEY([["out", "Had run out"], ["shrank going", "Still going, behind prices"], ["kept going", "Still going, ahead of prices"]]);
const in2002 = Y2002.map((st) => retire(SP, st, 30, { to: 2002 }));
const early = in2002.filter((o) => o.st <= 1974);
$("#strip-2002-title").textContent = early.every((o) => o.gone) && in2002.filter((o) => o.st > 1974).every((o) => !o.gone)
  ? "At the end of 2002: everyone who retired by 1974 had run out; everyone after still had money"
  : "Every retirement from 1960 to 2002, at the end of 2002";

// ---------- 3. after the book
const after = Object.keys(SERIES).flatMap((k) => AFTER.map((st) => ({ k, ...retire(SERIES[k], st, 30), cpi: retire(SERIES[k], st, 30, { cpi: true }) })));
const outCount = after.filter((o) => o.gone).length, keptCount = after.filter((o) => o.outcome === "kept").length;
stats($("#after-tiles"), [
  { label: `Inflation, 2003–${LAST}`, value: `${pct(spAvg.infl)} a year`, compare: "the book plans on 4%" },
  { label: "Already ran out", value: `${outCount} of ${after.length}`, compare: `by the end of ${LAST}` },
  { label: "Kept up with prices", value: `${keptCount} of ${after.length}`, compare: `so far, at the end of ${LAST}` },
]);
table($("#after-table"), {
  columns: [
    { key: "st", label: "Retired", value: (o) => `Jan. ${o.st}`, text: true, rowHeader: true },
    { key: "avg", label: "Avg. return", format: (v) => pct(v), cls: rateCls },
    { key: "infl", label: "Inflation", cls: inflCls, format: (v) => pct(v) },
    { key: "outcome", label: `At the end of ${LAST}`, value: (o) => o.gone ?? 0, cell: statusHTML, className: "y3-rule" },
    { key: "B", label: "Left", format: (v, o) => (o.gone ? "–" : short(v)), attrs: (v, o) => (o.gone ? null : exact(v)) },
  ],
  sections: { by: (o) => o.k, label: (k) => SERIES[k].name },
  caption: `Retired in 2003, 2004 or 2005, through ${LAST}`,
  className: "bb-table--nums bb-table--compact", labels: false,
}).update(after);

function balanceChart(fig, list, { from, to, label, name, note }) {
  const keys = list.map((o) => `Retired ${o.st}`), colors = categorical(keys);
  const colorOf = (k) => colors.range[colors.domain.indexOf(k)];
  const rows = list.flatMap((o) => o.path.map((p) => ({ ...p, key: `Retired ${o.st}`, o })));
  const top = Math.max(START, ...rows.map((r) => r.B));
  const step = [1e5, 2.5e5, 5e5].find((s) => top / s <= 6) || 1e6, hi = Math.ceil(top / step) * step, yTicks = [];
  for (let n = 0; n <= hi; n += step) yTicks.push(n);
  const xTicks = [];
  for (let y = Math.ceil(from / 5) * 5; y <= to; y += 5) xTicks.push(y);
  legend(fig.querySelector(".bb-legend"), colors, { line: true });
  fig.querySelector(".bb-chart__note").textContent = note;
  chart(fig.querySelector(".bb-chart__plot"), (width) => lineChart(rows, {
    x: "y", y: "B", z: "key", color: colors, points: true, crosshair: true,
    margin: { right: width >= 560 ? 24 : 12 },
    before: refLine(START, { label: width >= 560 ? "Started with $500,000" : undefined, at: to, anchor: "end", dx: -4, dy: -6 }),
    xAxis: valueAxis({ domain: [from, to], nice: false, grid: false, values: xTicks, format: String }),
    yAxis: valueAxis({ domain: [0, hi], nice: false, values: yTicks, format: tick }),
    tip: tipRows((d, points) => ({
      title: `End of ${d.y}`,
      rows: points.map((p) => [p.datum.key, p.datum.B > 0 ? money(p.datum.B) : `ran out (year ${p.datum.y - p.datum.o.st + 1})`, colorOf(p.datum.key)]),
    })),
  }), { height: 320, label });
  figureTools(fig, { rows: rows.map((r) => ({ retired: r.o.st, as_of: r.y < r.o.st ? `start of ${r.o.st}` : `end of ${r.y}`, balance: Math.round(r.B) })), name });
}
let afterSeries = "sp";
function drawAfter() {
  const k = afterSeries, s = SERIES[k], list = after.filter((o) => o.k === k);
  const out = list.filter((o) => o.gone).length, last = Math.max(...list.map((o) => o.gone ?? 0));
  $("#after-title").textContent = `${s.name}: ${out === 3 ? `all 3 ran out by ${last}` : out ? `${out} of 3 ran out by ${last}` : "none of the 3 has run out yet"}`;
  $("#after-source").textContent = s.source;
  balanceChart($("#after-fig"), list, {
    from: 2002, to: LAST, label: `Balance at the end of each year, retirements in ${s.long} that began 2003 to 2005`, name: `retirements-${k}-2003-2005`,
    note: `$500,000 in ${s.long}, $40,000 the first year, raised 4% each January as the book plans, through the end of ${LAST}.`,
  });
}
segmented($("#after-series"), { value: "sp", onChange: (v) => { afterSeries = v; drawAfter(); } });

// every start year, as it turned out: 30 years, or through the last year of data
strip($("#strip-final"), [
  { label: "S&amp;P 500", s: SP, len: 30, to: LAST },
  { label: "Ramsey’s four funds", s: FOUR, len: 30, to: LAST },
], { years: YEARS });
$("#strip-final-key").innerHTML = KEY([["out", "Ran out"], ["shrank", "Lasted 30 years, but behind prices"], ["kept", "Kept up for 30 years"], ["shrank going", "Still going, behind prices"], ["kept going", "Still going, ahead of prices"]]);
const spSix = [2003, 2004, 2005, 2006, 2007, 2008].map((st) => retire(SP, st, 30));
$("#strip-final-title").textContent = spSix.every((o) => o.gone)
  ? "Every S&P 500 retirement begun from 2003 to 2008 ran out"
  : "Every retirement from 1960 to 2012, as it turned out";

// the four funds for everyone who retired from 2003 to 2012
const since = [2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012].map((st) => retire(FOUR, st, 30));
table($("#since"), {
  columns: [
    { key: "st", label: "Retired", value: (o) => `Jan. ${o.st}`, text: true, rowHeader: true },
    { key: "avg", label: "Avg. return", format: (v) => pct(v), cls: rateCls },
    { key: "outcome", label: `At the end of ${LAST}`, value: (o) => o.gone ?? 0, cell: statusHTML, className: "y3-rule" },
    { key: "B", label: "Left", format: (v, o) => (o.gone ? "–" : short(v)), attrs: (v, o) => (o.gone ? null : exact(v)) },
  ],
  caption: "Ramsey’s four funds, retired 2003 to 2012",
  className: "bb-table--nums bb-table--compact", labels: false,
}).update(since);

// ---------- one retirement in a dialog: what went in, its balance year by year, and a link to the full calculator.
// Every outcome link and strip cell carries data-y3="series start length judged-at cpi"; a plain click opens the
// dialog, and a modified click (new tab, new window) still follows the href to year-by-year/.
const dlg = document.createElement("dialog");
dlg.className = "bb-dialog y3-dialog";
dlg.setAttribute("aria-labelledby", "y3d-title");
dlg.innerHTML = `<div class="bb-dialog__head"><p class="y3-dialog__kicker">One retirement on the book’s plan</p><h2 class="bb-dialog__title" id="y3d-title"></h2><p class="y3-dialog__status" id="y3d-status"></p></div>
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
document.body.append(dlg);
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // a click on the backdrop
let shown = null;

function showRetirement() {
  const { o, seen } = shown, s = o.s, st = o.st, n = (y) => y - st + 1;
  $("#y3d-title").textContent = `Retired January ${st}, ${s.name}`;
  const now = o.gone ? `<span class="y3-status-out">Ran out in ${o.gone}, in year ${n(o.gone)}</span>`
    : `<span class="y3-status-${o.outcome}">${o.partial ? (o.outcome === "kept" ? "On track" : "Falling behind") + ` at the end of ${LAST}` : STATUS[o.outcome]}</span>: ${money(o.real)} in ${st} dollars`;
  const then = seen ? `<br>At the end of 2002: ${seen.gone ? `it had already run out, in ${seen.gone}` : `${money(seen.B)}, or ${money(seen.real)} in ${st} dollars`}.` : "";
  $("#y3d-status").innerHTML = now + then;
  $("#y3d-plan").innerHTML = factsHTML([
    ["Started", `January 1, ${st}`],
    ["Invested in", s.long],
    ["Planned length", `${o.len} years, through ${st + o.len - 1}`],
    ["Starting balance", money(START)],
    ["First year", `${money(DRAW)}, in 12 monthly checks`],
    ["Raises", o.byCpi ? "The past year’s inflation, each January" : "4% each January, the book’s inflation"],
  ]);
  $("#y3d-result").innerHTML = factsHTML([
    ["Paid out", money(o.paid)],
    { label: "<mark class='hl-avg'>Averaged</mark>", value: pct(o.avg), note: "over the full years it lasted" },
    { label: "<mark class='hl-grow'>Grew</mark>", value: pct(o.grew), note: "a year, over the same years" },
    { label: "Inflation", value: `${pct(o.infl)} a year`, note: "the book plans on 4%" },
    { label: o.gone ? "Left" : `Left at the end of ${Math.min(LAST, st + o.len - 1)}`, value: o.gone ? "$0" : money(o.B), note: o.gone ? "" : `${money(o.real)} in ${st} dollars` },
  ]);
  $("#y3d-link").href = ybyHref(o);

  const fig = $("#y3d-fig"), end = Math.min(LAST, st + o.len - 1), real = `In ${st} dollars`;
  const rows = o.path.flatMap((p) => [{ y: p.y, v: p.B, key: "Balance" }, { y: p.y, v: p.real, key: real }]);
  const colors = categorical(["Balance", real]), colorOf = (k) => colors.range[colors.domain.indexOf(k)];
  const top = Math.max(START, ...rows.map((r) => r.v));
  const step = [1e5, 2.5e5, 5e5].find((x) => top / x <= 5) || 1e6, hi = Math.ceil(top / step) * step, yTicks = [];
  for (let v = 0; v <= hi; v += step) yTicks.push(v);
  const every = end - st > 15 ? 5 : 2, xTicks = [];
  for (let y = Math.ceil((st - 1) / every) * every; y <= end; y += every) xTicks.push(y);
  legend(fig.querySelector(".bb-legend"), colors, { line: true });
  $("#y3d-note").textContent = `Balance at the end of each year, in plain dollars and in ${st} dollars.${seen ? " The shaded years are what a reader could see in 2003." : ""}`;
  chart(fig.querySelector(".bb-chart__plot"), (width) => lineChart(rows, {
    x: "y", y: "v", z: "key", color: colors, points: true, crosshair: true,
    margin: { right: width >= 480 ? 16 : 8 },
    before: [...(seen ? span(st - 1, 2002, { y: [0, hi] }) : []),
      ...refLine(START, { label: width >= 480 ? "Started with $500,000" : undefined, at: end, anchor: "end", dx: -4, dy: -6 })],
    xAxis: valueAxis({ domain: [st - 1, end], nice: false, grid: false, values: xTicks, format: String }),
    yAxis: valueAxis({ domain: [0, hi], nice: false, values: yTicks, format: tick }),
    tip: tipRows((d, points) => ({
      title: d.y < st ? `Start of ${st}` : `End of ${d.y}, year ${n(d.y)}`,
      rows: points.map((p) => [p.datum.key, p.datum.v > 0 ? money(p.datum.v) : "ran out", colorOf(p.datum.key)]),
    })),
  }), { height: 240, label: `Balance at the end of each year, retired January ${st} in ${s.long}` });
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-y3]");
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const [k, st, len, to, cpi] = a.dataset.y3.split(" "), opts = { cpi: cpi === "1" };
  // the dialog always follows the retirement through the last year of data; one opened from the 2002 strip also
  // says where it stood at the end of 2002
  shown = { o: retire(SERIES[k], +st, +len, opts), seen: +to < LAST ? retire(SERIES[k], +st, +len, { ...opts, to: +to }) : null };
  dlg.showModal();
  dlg.querySelector(".bb-dialog__body").scrollTop = 0;
  showRetirement();
});

drawAfter();
window.addEventListener("themechange", () => { drawAfter(); if (dlg.open) showRetirement(); });
window.Y2003 = { retire, stretch, after, stretches, since, in2002, SERIES };
