// "What if I'm half wrong?" — the book's couple saving $625 a month for 40 years (age 30 to 70), through every
// real 40-year stretch, against the book's $7,588,545, its "half wrong" $4 million and "six times wrong" (a sixth).
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: stats() for the tiles, segmented() for the switches, a grouped barChart (TanStack Charts)
// with refLine() goals, figureData() for the folded data table and the PNG and CSV buttons.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { barChart, chart, figureData, refLine, slots, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { esc, segmented, stats } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
const MONTHLY = 625, BOOK_SUM = 7588545, FROM = F.first, Y0 = 1926, LAST = H.last;
const HALF = BOOK_SUM / 2; // $3,794,272.50
// the book's own rate: the monthly growth that turns $625 at the start of each month for 40 years into $7,588,545
// (about 1.0057% a month); a 30-year saver is measured against what that same rate gives over 30 years
const mill = (v) => "$" + (v / 1e6).toFixed(2) + "M";
const fv = (m, n) => (MONTHLY * (Math.pow(1 + m, n) - 1) / m) * (1 + m);
const BOOK_M = (() => { let lo = 0.005, hi = 0.02; for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; fv(mid, 480) < BOOK_SUM ? (lo = mid) : (hi = mid); } return (lo + hi) / 2; })();
// name: in sentences; label: beside its line on the chart
const GOALSETS = {
  40: [
    { v: BOOK_SUM, label: "$7.59M, the book", name: "the book's $7.59 million" },
    { v: 4e6, label: "$4M, “half wrong”", name: "“half wrong”, $4 million", short: "$4 million" },
    { v: BOOK_SUM / 6, label: "$1.26M, “six times wrong”", name: "“six times wrong”, $1.26 million" },
  ],
  30: ((t) => [
    { v: t, label: `${mill(t)}, the book's math`, name: `the book's math for 30 years, ${mill(t)}` },
    { v: t / 2, label: `${mill(t / 2)}, half`, name: `half of that, ${mill(t / 2)}`, short: `half the book's math, ${mill(t / 2)}` },
    { v: t / 6, label: `${mill(t / 6)}, a sixth`, name: `a sixth of it, ${mill(t / 6)}` },
  ])(fv(BOOK_M, 360)),
};
let YEARS = 40, GOALS = GOALSETS[40];
const SERIES = [
  { key: "four", name: "Four funds", long: "Ramsey's four funds, 25% each", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
  { key: "sp", name: "S&P 500 index", long: "the S&P 500 index (no costs)", first: Y0, r: (y) => H.stocks[y - H.first] },
  { key: "vf", name: "VFINX", long: "VFINX, Vanguard 500 Index Fund", first: F.first, r: (y) => F.compare.SP[y - F.first] },
];
// raise: the deposit grows 4% each January, keeping up with the book's inflation
// len: 40 years saving, age 30 to 70 (the book), or 30 years, age 35 to 65
// goal: "book" measures against the book's figures; "custom" against a yearly rate the reader picks
const state = { early: false, raise: false, len: 40, goal: "book", rate: 0.12 };
const $ = (s) => document.querySelector(s);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const pct = (r) => +(r * 100).toFixed(1) + "%";

// Ramsey's investment calculator: the yearly rate split into twelve equal months, each deposit added at the end of
// its month. $625 a month for 40 years gives $7,352,983 at 12% and $5,375,079 at 11%, within $3 of the calculator.
// deposits: one monthly amount per year
function calc(deposits, apr) {
  const m = apr / 12;
  let v = 0;
  for (let i = 0; i < deposits.length * 12; i++) v = v * (1 + m) + deposits[Math.floor(i / 12)];
  return v;
}
// the calculator rate that turns these deposits into this balance
function calcRate(deposits, B) {
  let lo = -0.3, hi = 0.6;
  for (let k = 0; k < 50; k++) { const x = (lo + hi) / 2; calc(deposits, x) > B ? (hi = x) : (lo = x); }
  return (lo + hi) / 2;
}
const schedule = () => { const d = []; let D = MONTHLY; for (let i = 0; i < YEARS; i++) { d.push(D); if (state.raise) D *= 1.04; } return d; };
// the goal lines for a rate the reader picks: what the calculator promises, half of it, and a sixth
function customGoals() {
  const t = calc(schedule(), state.rate), p = pct(state.rate);
  return [
    { v: t, label: `${mill(t)}, ${p} a year`, name: `${mill(t)}, what ${p} a year promises`, short: `${p} a year, ${mill(t)}` },
    { v: t / 2, label: `${mill(t / 2)}, half`, name: `half of that, ${mill(t / 2)}`, short: `half of ${p}, ${mill(t / 2)}` },
    { v: t / 6, label: `${mill(t / 6)}, a sixth`, name: `a sixth of it, ${mill(t / 6)}` },
  ];
}

// one saver: $625 at the start of every month, each year's return spread evenly over its months
function save(s, st) {
  let B = 0, P = 1, D = MONTHLY, put = 0;
  const deposits = [];
  for (let y = st; y < st + YEARS; y++) {
    const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
    for (let j = 0; j < 12; j++) { B = (B + D) * (1 + m); put += D; }
    deposits.push(D);
    P *= 1 + H.infl[y - H.first];
    if (state.raise) D *= 1.04;
  }
  // the steady yearly rate that would have turned the same deposits into the same balance
  let lo = -0.2, hi = 0.4;
  for (let k = 0; k < 60; k++) { const x = (lo + hi) / 2, mm = Math.pow(1 + x, 1 / 12) - 1; let v = 0; for (let i = 0; i < YEARS * 12; i++) v = (v + deposits[Math.floor(i / 12)]) * (1 + mm); v > B ? (hi = x) : (lo = x); }
  return { s, st, end: st + YEARS - 1, B, real: B / P, rate: (lo + hi) / 2, apr: calcRate(deposits, B), put, lastD: deposits[YEARS - 1] };
}
const reached = (o) => GOALS.filter((g) => o.B >= g.v).length; // 3 = the book's figure, 2 = half, 1 = a sixth

const COLORS = categorical(SERIES.map((s) => s.name));
const colorOf = (s) => COLORS.range[COLORS.domain.indexOf(s.name)];
const status = (o) => { const n = reached(o); return n === 3 ? `reached ${GOALS[0].name}` : n === 2 ? `reached ${GOALS[1].name}` : n === 1 ? `reached only ${GOALS[2].name}` : `short of even ${GOALS[2].name}`; };
const and = (l) => l.join(", ").replace(/, ([^,]*)$/, ", and $1");

const runCache = {}; // the stretches for one length, deposit and first year; the goal rate doesn't change them
const segs = {};
function draw() {
  YEARS = state.len;
  const custom = state.goal === "custom";
  GOALS = custom ? customGoals() : GOALSETS[YEARS];
  segs.len.set(String(YEARS)); segs.deposit.set(state.raise ? "raise" : "flat"); segs.goal.set(state.goal);
  $("#sv-rate-wrap").hidden = !custom;
  $("#sv-rate-out").textContent = pct(state.rate);
  const from = state.early ? Y0 : FROM, lastStart = LAST - YEARS + 1;
  const forty = YEARS === 40;
  const book = !custom;
  $("#sv-note-flat").hidden = $("#sv-verdict-flat").hidden = !book || !forty || state.raise;
  $("#sv-note-raise").hidden = $("#sv-verdict-raise").hidden = !book || !forty || !state.raise;
  $("#sv-note-30-flat").hidden = !book || forty || state.raise;
  $("#sv-note-30-raise").hidden = !book || forty || !state.raise;
  $("#sv-note-custom").hidden = book;
  const key = [YEARS, state.raise, from].join("|");
  if (!runCache[key]) {
    const r = {};
    SERIES.forEach((s) => { r[s.key] = []; for (let st = Math.max(s.first, from); st <= lastStart; st++) r[s.key].push(save(s, st)); });
    runCache[key] = r;
  }
  const runs = runCache[key];

  // ---------- tiles: one per series, how many stretches reached the goal that matters most
  const count = (l, i) => l.filter((o) => o.B >= GOALS[i].v).length;
  const floor1 = (r) => Math.floor(r * 1000) / 10; // a rate, in percent, rounded down to a tenth
  stats($("#sv-tiles"), SERIES.map((s) => {
    const l = runs[s.key], from_to = `Saving from ${l[0].st}–${l[l.length - 1].st}.`;
    if (custom) {
      const lo = Math.min(...l.map((o) => o.apr)), hi = Math.max(...l.map((o) => o.apr));
      return { label: `${s.name}: reached ${GOALS[0].short}`, value: `${count(l, 0)} of ${l.length}`,
        compare: `<b>${count(l, 1)}</b> reached half. As a calculator rate, every stretch grew at least ${floor1(lo)}% a year, the best ${floor1(hi)}%. ${from_to}` };
    }
    return { label: `${s.name}: reached ${GOALS[1].short}`, value: `${count(l, 1)} of ${l.length}`,
      compare: `<b>${count(l, 0)}</b> reached ${GOALS[0].name}; <b>${count(l, 2)}</b> beat ${mill(GOALS[2].v).replace("M", " million")}. ${from_to}` };
  }));
  if (custom) {
    const depo = state.raise ? `${money(MONTHLY)} a month, raised 4% a year,` : `${money(MONTHLY)} a month`;
    const nm = (s) => s.name.replace("S&P 500 index", "the S&P 500").replace("Four funds", "the four funds");
    const reach = and(SERIES.map((s) => `${nm(s)} ${count(runs[s.key], 0)} of ${runs[s.key].length}`));
    const every = and(SERIES.map((s) => `${nm(s)} ${floor1(Math.min(...runs[s.key].map((o) => o.apr)))}%`));
    $("#sv-note-custom").innerHTML = esc(`Figured the way Ramsey's investment calculator does it, with the yearly rate split into twelve equal months and each deposit added at the end of its month, ${depo} for ${YEARS} years at ${pct(state.rate)} a year comes to ${money(GOALS[0].v)}. Stretches that reached it: ${reach}. The highest rate every stretch reached: ${every}.`);
  }

  // ---------- the figure's title states what the chart shows: how many stretches reached the top two goals
  const all = Object.values(runs).flat(), n = all.length;
  const c0 = all.filter((o) => o.B >= GOALS[0].v).length, c1 = all.filter((o) => o.B >= GOALS[1].v).length;
  const top = custom ? `what ${pct(state.rate)} a year promises` : GOALS[0].name.replace(/^the book's math for 30 years, /, "the book's math, ");
  $("#sv-title").textContent = (c0 ? `${c0} of ${n} stretches reached ${top}` : `No stretch reached ${top}`) +
    (c1 > c0 ? `; ${c1} of ${n} reached ${custom ? "half of it" : GOALS[1].short}` : "");
  $("#sv-sub").textContent = `Balance after ${YEARS} years of ${state.raise ? `${money(MONTHLY)} a month, raised 4% a year` : `${money(MONTHLY)} a month`}, by first year of saving, ` +
    `in dollars of the year it ended. Dashed lines are ${custom ? "what that rate promises, half and a sixth" : "the book's goals"}.`;
  legend($("#sv-legend"), COLORS);

  // ---------- chart: one group of bars per start year, against the goals
  const years = Array.from({ length: lastStart - from + 1 }, (_, i) => String(from + i));
  const rows = SERIES.flatMap((s) => runs[s.key].map((o) => ({ year: String(o.st), series: s.name, B: o.B, o })));
  const hi = Math.ceil(Math.max(GOALS[0].v, ...all.map((o) => o.B)) / 1e6) * 1e6, step = hi > 8e6 ? 2e6 : 1e6;
  const every = years.length > 20 ? 10 : years.length > 10 ? 5 : 1; // 30-year saving has 20 stretches: label every fifth
  const M = { left: 56, right: 176 };
  const last = years[years.length - 1];
  // goal labels sit in the right margin, past the last group of bars: the band step is the plot width over n + padding
  const goal = (v, label, opts = {}) => (size) => refLine(v, { label, at: last, dx: (size.width - M.left - M.right) / (years.length + 0.25) + 8, dy: 4, ...opts });
  const goals = GOALS.map((g, i) => goal(g.v, g.label, { strong: i === 0, dy: i === 1 && forty && !custom ? -2 : 4 }));
  // the book calls $4 million "half wrong", but half of its figure is $3.79 million
  if (forty && !custom) goals.push(goal(HALF, "$3.79M, actually half", { dy: 12 }));
  chart($("#sv"), barChart(rows, {
    x: "year", y: "B", z: "series", group: true, domain: years, color: COLORS, margin: M,
    valueAxis: valueAxis({ domain: [0, hi], nice: false, values: Array.from({ length: hi / step + 1 }, (_, i) => i * step), format: (v) => (v ? "$" + v / 1e6 + "M" : "$0") }),
    bandAxis: slots(years, { axis: { label: every === 1 ? "Years saving" : "First year saving", ticks: { values: years.filter((y) => every === 1 || +y % every === 0), format: (y) => (every === 1 ? `${y}–${+y + YEARS - 1}` : y) } } }),
    after: goals,
    tip: tipRows((d, points) => {
      const o0 = d.o;
      return {
        title: `Saving ${o0.st}–${o0.end}`,
        rows: [
          state.raise ? `${money(MONTHLY)} a month, raised 4% a year to ${money(o0.lastD)}; ${money(o0.put)} in all` : `${money(MONTHLY)} a month for ${YEARS} years, ${money(o0.put)} in all`,
          ...points.map((p) => [`${p.datum.series}: ${status(p.datum.o)}`, money(p.datum.B), colorOf(p.datum.o.s)]),
        ],
      };
    }),
  }), { height: 340, label: `What $625 a month for ${YEARS} years became, for every ${YEARS}-year stretch shown, against ${GOALS.map((g) => g.name).join(", ")}` });

  figureData($("#sv-fig"), rows.map((r) => r.o), [
    { key: (o) => o.s.name, label: "Series" }, { key: (o) => `${o.st}–${o.end}`, label: "Saving" },
    { key: "B", label: "Balance at the end", numeric: true, format: money },
    { key: "real", label: "In first-year dollars", numeric: true, format: money },
    { key: "rate", label: "Grew at, a year", numeric: true, format: (v) => (100 * v).toFixed(1) + "%" },
    ...(custom ? [{ key: "apr", label: "As a calculator rate", numeric: true, format: (v) => (100 * v).toFixed(1) + "%" }] : []),
    { key: (o) => status(o), label: "Goal" },
  ], {
    caption: `$625 a month for ${YEARS} years${state.raise ? ", raised 4% a year" : ""}, every stretch shown`, name: `saving-625-${YEARS}y${state.raise ? "-raised" : ""}`,
    csv: rows.map(({ o }) => ({ series: o.s.name, first_year: o.st, last_year: o.end, deposited: Math.round(o.put), balance: Math.round(o.B), balance_first_year_dollars: Math.round(o.real), yearly_rate: +o.rate.toFixed(5), calculator_rate: +o.apr.toFixed(5) })),
  });
}

segs.len = segmented($("#sv-len"), { onChange: (v) => { state.len = +v; draw(); } });
segs.deposit = segmented($("#sv-deposit"), { onChange: (v) => { state.raise = v === "raise"; draw(); } });
segs.goal = segmented($("#sv-goal"), { onChange: (v) => { state.goal = v; draw(); } });
$("#sv-early").addEventListener("change", (e) => { state.early = e.target.checked; draw(); });
$("#sv-rate").addEventListener("input", (e) => { state.rate = +e.target.value / 100; draw(); });
// links in the text set the chart to what they describe, e.g. data-sv='{"goal":"custom","rate":9.1,"early":true}'
document.querySelectorAll("[data-sv]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  const v = JSON.parse(a.dataset.sv);
  if (v.rate != null) { state.rate = v.rate / 100; $("#sv-rate").value = v.rate; }
  for (const k of ["goal", "early", "len", "raise"]) if (k in v) state[k] = v[k];
  $("#sv-early").checked = state.early;
  draw();
  $("#h-results").scrollIntoView({ behavior: "smooth", block: "start" });
}));
draw();
