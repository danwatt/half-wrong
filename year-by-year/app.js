// "One retirement, year by year": one retirement followed through real history, a row a year or a row a month,
// laid out like the hypothetical illustration an advisor runs in Morningstar.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). The model is the one on eight/ and 2003/: each year’s
// return spread evenly over its months, twelve checks at the end of each month, a raise each January (a flat rate,
// or the past year’s actual inflation). Actual inflation measures what is left, in dollars of the first year.
// On Bluebonnet 1.2: urlState() keeps the plan in the address and binds the controls, stats() for the summary,
// lineChart() for the balance with figureTools(), table() for the detail (a section a year in the monthly view).
import { categorical } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureTools, lineChart, refLine, span as band, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { copyLink, stats, table, urlState } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { clampField, isMoney, parseNumber, peekBar, showField, stepMoney } from "../fields.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker), LAST = H.last;
const infl = (y) => H.infl[y - H.first];
const fund = (t) => (y) => F.returns[t][y - F.first];
const FUND_SRC = "total returns at NAV, distributions reinvested, before the Class A sales charge (fund filings, Capital Group, Yahoo Finance)";
const DAMODARAN = "inflation (December to December CPI-U): Aswath Damodaran (NYU Stern).";
const SERIES = {
  four: { name: "Ramsey’s four funds", first: F.first, r: (y) => T.reduce((a, t) => a + fund(t)(y), 0) / T.length,
    hint: "25% in each, put back to 25% each January.", source: `The four American Funds’ ${FUND_SRC}; ${DAMODARAN}` },
  sp: { name: "the S&P 500 index", first: H.first, r: (y) => H.stocks[y - H.first], hint: "No fund costs taken out.",
    source: `S&P 500 total returns and inflation: Robert Shiller to 1927 and Aswath Damodaran (NYU Stern) from 1928.` },
  vf: { name: "VFINX", first: F.first, r: (y) => F.compare.SP[y - F.first], hint: "",
    source: `VFINX total returns at NAV, distributions reinvested (Yahoo Finance); ${DAMODARAN}` },
};
for (const f of F.funds) {
  SERIES[f.ticker] = { name: f.ticker, first: F.first, r: fund(f.ticker),
    hint: f.ticker === "CWGIX" ? "It opened in 1993; before 1994, New Perspective (ANWPX) stands in for it." : "",
    source: `${f.ticker}, ${f.name}: ${FUND_SRC}; ${DAMODARAN}` };
}
const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const $ = (s) => document.querySelector(s);
const money = (v) => (v < 0 ? "−" : "") + "$" + Math.round(Math.abs(v)).toLocaleString("en-US");
const short = (v) => { const a = Math.abs(v), s = a >= 999500 ? (a / 1e6).toFixed(a >= 1e7 ? 0 : 1) + "M" : a >= 1000 ? Math.round(a / 1000) + "K" : String(Math.round(a)); return (v < 0 ? "−" : "") + "$" + s; };
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
// "12 years, 9 months" from a length in years
const yearsMonths = (d) => { const t = Math.round(d * 12), y = Math.floor(t / 12), m = t % 12;
  return [y ? `${y} year${y > 1 ? "s" : ""}` : "", m ? `${m} month${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(", "); };
const ord = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");

// numbers typed or linked to are held to each field’s own min and max; a blank keeps the last good value
const DEF = { st: 2004, inv: "four", len: 30, bal: 500000, draw: 40000, raise: "fixed", rate: 4, view: "year" };
const NUM = { len: "f-len", bal: "f-bal", draw: "f-draw", rate: "f-rate" };
let S = DEF;
const bounded = (k) => (raw) => {
  const v = parseNumber(raw);
  if (!Number.isFinite(v)) return S[k];
  const n = clampField($("#" + NUM[k]), v);
  return k === "len" ? Math.round(n) : n;
};
const U = urlState(DEF, { hash: true, parse: { ...Object.fromEntries(Object.keys(NUM).map((k) => [k, bounded(k)])),
  inv: (raw) => (Object.hasOwn(SERIES, raw) ? raw : DEF.inv), st: (raw) => Math.round(+raw) || DEF.st } });
S = U.state;

// ---------- the start-year list follows the investment’s record
const stSel = $("#f-st");
function fillYears() {
  const first = SERIES[S.inv].first;
  stSel.innerHTML = "";
  for (let y = LAST; y >= first; y--) stSel.add(new Option(y, y));
  if (S.st < first || S.st > LAST) U.write({ st: Math.min(LAST, Math.max(first, S.st)) });
  stSel.value = S.st;
}
fillYears();

// ---------- one retirement, month by month
function run() {
  const s = SERIES[S.inv], st = S.st, len = Math.max(1, Math.round(S.len)), B0 = Math.max(0, S.bal);
  const last = Math.min(st + len - 1, LAST);
  let B = B0, W = Math.max(0, S.draw), P = 1, paid = 0, gone = null, goneMonth = null, checks = 0, lastCheck = 0;
  const years = [], months = [], path = [{ x: st, B, real: B, label: `Jan. 1, ${st}` }];
  for (let y = st; y <= last; y++) {
    const r = s.r(y), m = Math.pow(1 + r, 1 / 12) - 1, i = infl(y), mi = Math.pow(1 + i, 1 / 12) - 1;
    const begin = B, check = W / 12;
    let ypaid = 0, ygain = 0;
    for (let j = 0; j < 12; j++) {
      const mb = B, g = B * m;
      B += g; ygain += g;
      let c = check;
      if (B < check) { c = B; B = 0; gone = y; goneMonth = j; } else B -= check;
      ypaid += c; paid += c;
      if (c > 0) { checks++; lastCheck = c; }
      const Pm = P * Math.pow(1 + mi, j + 1);
      months.push({ y, j, month: `${MONTHS[j]} ${y}`, begin: mb, gain: g, ret: m, check: c, end: B, real: B / Pm, gone: gone === y && goneMonth === j, r, i });
      path.push({ x: y + (j + 1) / 12, B, real: B / Pm, label: `End of ${MONTHS[j]} ${y}` });
      if (gone) break;
    }
    years.push({ y, n: y - st + 1, begin, check, paid: ypaid, gain: ygain, ret: r, end: B, infl: i, real: B / (P * (1 + i)), gone: gone === y });
    if (gone) break;
    P *= 1 + i;
    W *= 1 + (S.raise === "cpi" ? i : S.rate / 100);
  }
  // the rates over the full years the money lasted, as on eight/ and 2003/
  const to = gone ? gone - 1 : last;
  let sum = 0, g = 1, Pi = 1;
  for (let y = st; y <= to; y++) { sum += s.r(y); g *= 1 + s.r(y); Pi *= 1 + infl(y); }
  const n = to - st + 1;
  const rates = n > 0 ? { avg: sum / n, grew: Math.pow(g, 1 / n) - 1, infl: Math.pow(Pi, 1 / n) - 1, from: st, to } : null;
  const real = years.length ? years[years.length - 1].real : B0;
  return { s, st, len, last, B0, B, real, paid, gone, goneMonth, checks, lastCheck, years, months, path, rates,
    partial: st + len - 1 > LAST, outcome: gone ? "out" : real >= B0 ? "kept" : "shrank" };
}

// ---------- drawing
const fig = $("#fig");
let detail = null, R = null;
function draw() {
  R = run();
  const { s, st, len, B0, gone, goneMonth, rates, partial } = R;
  const lastY = R.years[R.years.length - 1];
  const raiseText = S.raise === "cpi" ? "raised each January by the past year’s inflation" : S.rate ? `raised ${+S.rate}% each January` : "never raised";

  // hints
  $("#inv-hint").textContent = [s.hint, s.first > H.first ? `Its record here starts in ${s.first}.` : ""].filter(Boolean).join(" ");
  $("#st-hint").textContent = partial ? `The record runs through ${LAST}, so this one can be followed for ${LAST - st + 1} of its ${len} years so far.` : "";
  $("#draw-hint").textContent = B0 ? `${pct(S.draw / B0)} of the nest egg; the book’s plan is 8%.` : "";
  $("#rate-box").hidden = S.raise === "cpi";
  for (const k in NUM) { const i = $("#" + NUM[k]); if (document.activeElement !== i) showField(i, S[k]); }
  markTry();

  // tiles
  const yearN = gone ? gone - st + 1 : null;
  stats($("#tiles"), [
    gone ? { label: "Ran out", value: `${MONTHS[goneMonth]} ${gone}`, compare: `its ${ord(yearN)} year of ${len}` }
      : partial ? { label: R.outcome === "kept" ? "Still going, on track" : "Still going, falling behind", value: short(R.B), compare: `left at the end of ${LAST}, ${money(R.real)} in ${st} dollars` }
      : { label: R.outcome === "kept" ? "Lasted, kept up with prices" : "Lasted, but shrank", value: short(R.B), compare: `left after ${len} years, ${money(R.real)} in ${st} dollars` },
    { label: "Paid out", value: short(R.paid), compare: `${R.checks} checks, the last one ${money(R.lastCheck)}` },
    rates && { label: "Avg. return", value: pct(rates.avg), compare: `the money grew ${pct(rates.grew)} a year, ${rates.from === rates.to ? rates.from : `${rates.from}–${rates.to}`}` },
    rates && { label: "Inflation", value: `${pct(rates.infl)} a year`, compare: `checks ${raiseText}` },
  ]);

  peek(gone ? `Ran out in <b>${MONTH_NAMES[goneMonth]} ${gone}</b>, its ${ord(yearN)} year`
    : partial ? `Still going: <b>${short(R.B)}</b> left at the end of ${LAST}` : `Lasted all ${len} years: <b>${short(R.B)}</b> left`);

  // summary
  const plan = `Retiring in January ${st} with ${money(B0)} in ${s.name}, taking ${money(S.draw)} the first year in monthly checks, ${raiseText}`;
  const times = (R.paid / B0).toFixed(1).replace(/\.0$/, "");
  $("#summary").innerHTML = gone
    ? `${plan}, the money ran out in ${MONTH_NAMES[goneMonth]} ${gone}, in its ${ord(yearN)} year. By then it had paid out ${money(R.paid)}, ${times} times the nest egg.`
    : partial
      ? `${plan}, the money is still going at the end of ${LAST}, its ${ord(LAST - st + 1)} year, with ${money(R.B)} left. That is ${money(R.real)} in ${st} dollars, ${pct(R.real / B0, 0)} of what it started with.`
      : `${plan}, the money lasted all ${len} years and ended with ${money(R.B)}, worth ${money(R.real)} in ${st} dollars, ${pct(R.real / B0, 0)} of what it started with.`;

  // chart
  // one line, the balance in plain dollars, as a Morningstar hypothetical draws it; start-year dollars are in the table
  const colors = categorical(["Balance"]), colorOf = (k) => colors.range[colors.domain.indexOf(k)];
  const rows = R.path.map((p) => ({ x: p.x, v: p.B, key: "Balance", label: p.label }));
  // the axis always runs the whole plan; when the money ran out, a grey box covers the years it should have lasted
  const xEnd = st + len, xOut = gone ? R.path[R.path.length - 1].x : null;
  const hi = Math.max(...rows.map((r) => r.v));
  const span = xEnd - st, step = span > 40 ? 10 : span > 15 ? 5 : span > 6 ? 2 : 1;
  const xTicks = []; for (let y = Math.ceil(st / step) * step; y <= xEnd; y += step) xTicks.push(y);
  if (!xTicks.length || xTicks[0] - st > step / 2) xTicks.unshift(st);
  $("#fig-title").textContent = gone ? `${S.inv === "sp" ? "The S&P 500" : s.name.replace(/^the /, "The ")} from ${st}: ran out in ${gone}, year ${yearN}` : `${S.inv === "sp" ? "The S&P 500" : s.name.replace(/^the /, "The ")} from ${st}: ${partial ? "still going" : R.outcome === "kept" ? "kept up with prices" : "lasted, but shrank"}`;
  $("#fig-note").textContent = `${money(B0)}, ${money(S.draw)} the first year in monthly checks, ${raiseText}. Balance in plain dollars, as Morningstar shows it.`;
  $("#fig-source").textContent = s.source;
  chart($("#plot"), (width) => lineChart(rows, {
    x: "x", y: "v", z: "key", color: colors, crosshair: true,
    margin: { right: width >= 560 ? 24 : 12 },
    before: [...(xOut != null && xOut < xEnd ? band(xOut, xEnd, { y: [0, hi], label: width >= 560 ? `Ran out with ${yearsMonths(xEnd - xOut)} to go` : undefined, labelAt: hi }) : []),
      ...refLine(B0, { label: width >= 560 ? `Started with ${short(B0)}` : undefined, at: xEnd, anchor: "end", dx: -4, dy: -6 })],
    xAxis: valueAxis({ domain: [st, xEnd], nice: false, grid: false, values: xTicks, format: String }),
    yAxis: valueAxis({ domain: [0, hi], format: short }),
    tip: tipRows((d, points) => ({
      title: d.label,
      rows: points.map((p) => [p.datum.key, p.datum.v > 0 ? money(p.datum.v) : "ran out", colorOf(p.datum.key)]),
    })),
  }), { height: 340, label: `Balance of this retirement from ${st}, month by month` });
  figureTools(fig, { rows: R.path.map((p) => ({ as_of: p.label, balance: Math.round(p.B), start_year_dollars: Math.round(p.real) })), name: `retirement-${S.inv}-${st}` });

  drawDetail();
}

function drawDetail() {
  const { st, gone, goneMonth } = R, real = `In ${st} dollars`;
  const ranOut = (row) => (row.gone ? `<span class="yb-out">${S.view === "month" ? "Ran out" : `Ran out in ${MONTHS[goneMonth]}`}</span>` : money(row.end));
  const totalCells = { paid: money(R.paid), gain: money(R.years.reduce((a, r) => a + r.gain, 0)) };
  const opts = S.view === "month" ? {
    columns: [
      { key: "month", label: "Month", text: true, rowHeader: true },
      { key: "begin", label: "Start balance", format: money },
      { key: "ret", label: "Return", format: (v) => pct(v, 2), className: "yb-rule" },
      { key: "gain", label: "Gain or loss", format: money },
      { key: "check", label: "Check", format: money, className: "yb-rule" },
      { key: "end", label: "End balance", format: (v, row) => ranOut(row), className: "yb-rule" },
      { key: "real", label: real, format: (v, row) => (row.gone ? "–" : money(v)) },
    ],
    sections: { by: (r) => r.y, label: (y, rows) => `${y}<span class="bb-group__note">year ${y - st + 1}: returned ${pct(rows[0].r)}, spread evenly over the months; inflation ${pct(rows[0].i)}</span>` },
    total: { position: "top", cells: { month: "Totals", ...totalCells, check: totalCells.paid } },
  } : {
    columns: [
      { key: "y", label: "Year", value: (r) => String(r.y), text: true, rowHeader: true },
      { key: "begin", label: "Start balance", format: money },
      { key: "check", label: "Monthly check", format: money, className: "yb-rule" },
      { key: "paid", label: "Paid out", format: money },
      { key: "ret", label: "Return", format: (v) => pct(v), className: "yb-rule" },
      { key: "gain", label: "Gain or loss", format: money },
      { key: "end", label: "End balance", format: (v, row) => ranOut(row), className: "yb-rule" },
      { key: "real", label: real, format: (v, row) => (row.gone ? "–" : money(v)) },
      { key: "infl", label: "Inflation", format: (v) => pct(v) },
    ],
    sections: undefined,
    total: { position: "top", cells: { y: "Totals", ...totalCells } },
  };
  const all = {
    ...opts, rowClass: (r) => (r.gone ? "yb-gone" : ""),
    caption: `${R.s.name.replace(/^the /, "The ")}, retiring in January ${st}, ${S.view === "month" ? "month by month" : "year by year"}`,
    className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false,
  };
  const rows = S.view === "month" ? R.months : R.years;
  if (!detail) detail = table($("#detail"), all);
  detail.update(rows, all);
}

// ---------- controls
U.bind({ inv: "f-inv", st: "f-st", len: "f-len", bal: "f-bal", draw: "f-draw", raise: "seg-raise", rate: "f-rate", view: "seg-view" });
for (const k in NUM) {
  const i = $("#" + NUM[k]);
  // bind() follows the dollar fields as they are typed in; the number fields are followed here
  if (isMoney(i)) stepMoney(i, () => S[k], (v) => U.set({ [k]: v }));
  else i.addEventListener("input", () => { if (Number.isFinite(parseNumber(i.value))) U.set({ [k]: bounded(k)(i.value) }); });
  i.addEventListener("change", () => showField(i, S[k])); // the edit is finished
}
$("#reset").addEventListener("click", () => { U.set({ ...DEF, view: S.view }); for (const k in NUM) showField($("#" + NUM[k]), S[k]); });
// the ready-made plan being shown, if it is one
const tries = [...document.querySelectorAll(".cx-try a")];
function markTry() {
  for (const a of tries) {
    const plan = { ...DEF, ...Object.fromEntries(new URLSearchParams(a.hash.slice(1))) };
    if (Object.keys(DEF).every((k) => k === "view" || String(plan[k]) === String(S[k]))) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
  }
}
const peek = peekBar($("#h-what"));
let lastInv = S.inv;
U.subscribe(() => {
  if (S.inv !== lastInv || S.st < SERIES[S.inv].first || S.st > LAST) { lastInv = S.inv; fillYears(); }
  draw();
});
copyLink($("#copy"));
$("#csv").addEventListener("click", () => detail && detail.csv(`retirement-${S.inv}-${S.st}-${S.view === "month" ? "monthly" : "yearly"}.csv`));
draw();
window.YBY = { run, get R() { return R; } };
