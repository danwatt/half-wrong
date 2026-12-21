// Saving, then spending: one plan for both halves of retirement, run through every stretch of the S&P 500 record.
// Reads HIST (../data.js). One continuous run: each stretch saves for N real years, then retires the next R.
// Mix and match: every saving stretch (from one year on) is paired with every retirement stretch (from another).
// On Bluebonnet 1.2: stats() tiles, segmented() switches, table() for every pair. The balance-path chart is still
// drawn by hand (up to 600 lines, one per pair, the nearest one picked out under the pointer, or bands past that),
// with floatingTip() and figureData(); the two bar charts are TanStack rects through chart(), with refLine() rates.
import { defineChart, rect } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { legend, story, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, refLine, tipRows, valueAxis, yearAxis, zeroLine } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { copyLink, downloadCSV, floatingTip, onResize, segmented, stats, table, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { clampField, isMoney, parseNumber, peekBar, showField, stepMoney } from "../fields.js";
import { walkthrough } from "../tour.js";

const H = window.HIST, FIRST = H.first, LAST = H.last;
const ret = (y) => H.stocks[y - FIRST], infl = (y) => H.infl[y - FIRST];
const $ = (s) => document.querySelector(s);
const NS = "http://www.w3.org/2000/svg";
const LINES_MAX = 600; // more pairs than this are drawn as bands instead of one line each

// ---------- state, kept in the address so a plan can be shared
const DEF = { bal: 0, amt: 625, freq: "month", cy: 30, craise: false, cg: 4, ny: 30, ry: 30, pay: 8, praise: true, pg: 4, steady: 12,
  mode: "run", from: 1926, sfrom: 1977, rfrom: 1977, dollars: "plain" };
const st = { ...DEF };
const inputs = [...document.querySelectorAll("input[data-k]")];
const inputOf = (k) => inputs.find((i) => i.dataset.k === k);
const CHOICES = { freq: ["month", "year"], mode: ["run", "mix"], dollars: ["plain", "real"] };
const WHOLE = ["cy", "ny", "ry", "from", "sfrom", "rfrom"];
const clamp = (k, v) => { v = clampField(inputOf(k), v); return WHOLE.includes(k) ? Math.round(v) : v; };
// contributions run right up to retirement until they are given a length of their own
let cyFollows = true;
function readHash() {
  Object.assign(st, DEF);
  const q = new URLSearchParams(location.hash.slice(1));
  for (const k in DEF) {
    if (!q.has(k)) continue;
    const v = q.get(k), d = DEF[k];
    if (typeof d === "boolean") st[k] = v === "1";
    else if (typeof d === "number") { const n = parseFloat(v); if (isFinite(n)) st[k] = clamp(k, n); }
    else if (CHOICES[k].includes(v)) st[k] = v;
  }
  cyFollows = st.cy === st.ny;
}
readHash();
// Switching how years are used keeps the start year, so the switch alone changes the answer. The mix defaults (1977)
// stay in DEF only because links made before this leave them out.
function setMode(v) {
  if (v === st.mode) return;
  if (v === "mix") st.sfrom = st.rfrom = st.from; else st.from = st.sfrom;
  st.mode = v;
}
const UNUSED = { run: ["sfrom", "rfrom"], mix: ["from"] }; // left out of the address
const writeHash = () => {
  const q = new URLSearchParams();
  for (const k in DEF) if (st[k] !== DEF[k] && !UNUSED[st.mode].includes(k)) q.set(k, typeof DEF[k] === "boolean" ? (st[k] ? "1" : "0") : st[k]);
  const h = q.toString();
  history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
};

// ---------- formatting
const money = (v) => (v < 0 ? "−" : "") + "$" + Math.round(Math.abs(v)).toLocaleString("en-US");
const short = (v) => {
  const a = Math.abs(v);
  const s = a >= 1e9 ? +(a / 1e9).toFixed(a >= 1e10 ? 1 : 2) + "B" : a >= 1e6 ? +(a / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "M" : a >= 1e3 ? Math.round(a / 1e3) + "K" : String(Math.round(a));
  return (v < 0 ? "−" : "") + "$" + s;
};
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
const times = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(2).replace(/0$/, "")) + "×";
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quant = (s, p) => { const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); }; // s sorted
const range = (a, b) => { const r = []; for (let y = a; y <= b; y++) r.push(y); return r; };
const plural = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many || one + "s"}`;

// ---------- the math. rOf(k): that year’s return; iOf(k): that year’s inflation (0 for the steady plan)
// Saving: monthly contributions at the start of each month, a yearly one on January 1; raised each January from year 2.
function save(rOf, iOf, N) {
  const CY = Math.min(st.cy, N), g = st.craise ? st.cg / 100 : 0, yearly = st.freq === "year";
  let B = st.bal, P = 1, put = st.bal, G = 1;
  const B_ = [B], P_ = [P];
  for (let k = 0; k < N; k++) {
    const r = rOf(k), m = Math.pow(1 + r, 1 / 12) - 1, dep = k < CY ? st.amt * Math.pow(1 + g, k) : 0;
    if (yearly) { B = (B + dep) * (1 + r); put += dep; }
    else { for (let j = 0; j < 12; j++) B = (B + dep) * (1 + m); put += 12 * dep; }
    P *= 1 + iOf(k); G *= 1 + r;
    B_.push(B); P_.push(P);
  }
  return { B, P, put, B_, P_, cagr: N ? Math.pow(G, 1 / N) - 1 : null };
}
// Retirement from a balance of 1 (everything scales with the balance): the first year’s pay is st.pay% of it,
// in twelve checks at the end of each month, raised each January. q_: the balance at each year end.
function retire(rOf, iOf, R) {
  const p = st.pay / 100, g = st.praise ? st.pg / 100 : 0;
  let B = 1, W = p, P = 1, paid = 0, G = 1, gone = null, lastPay = W;
  const q_ = [1], P_ = [1];
  for (let k = 0; k < R; k++) {
    const r = rOf(k), m = Math.pow(1 + r, 1 / 12) - 1;
    if (!gone) {
      lastPay = W;
      for (let j = 0; j < 12; j++) {
        B *= 1 + m;
        if (B < W / 12) { paid += B; B = 0; gone = k + 1; break; }
        B -= W / 12; paid += W / 12;
      }
      if (!gone) G *= 1 + r;
    }
    P *= 1 + iOf(k);
    q_.push(B); P_.push(P);
    W *= 1 + g;
  }
  const yrs = gone ? gone - 1 : R;
  return { q: B, P, paid, gone, q_, P_, lastPay, cagr: yrs ? Math.pow(G, 1 / yrs) - 1 : null };
}

// ---------- colors: resolved to rgb, since the path chart sets them as stroke attributes
// kept: chart-1 (azure), ran out: chart-5 (red), shrank: a pale chart-5, saving bars in "Mix and match": chart-3 (teal)
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
let PAL;
const readPal = () => {
  const probe = document.createElement("span"); document.body.appendChild(probe);
  const col = (v) => { probe.style.color = v; return getComputedStyle(probe).color; };
  PAL = { kept: col(css("chart-1")), out: col(css("chart-5")), shrank: col("color-mix(in srgb, " + css("chart-5") + " 35%, " + css("surface-raised") + ")"), sv: col(css("chart-3")) };
  probe.remove();
};
const LABEL = { kept: "Lasted and kept up with prices", shrank: "Lasted, but shrank after inflation", out: "Ran out of money" };

// ---------- run everything
let RUN = null, focus = null; // focus: { s } a saving start, { t } a retirement start, or { s, t } one pair
function compute() {
  const N = st.ny, R = st.ry, real = st.dollars === "real";
  const svCache = new Map(), rtCache = new Map();
  const sv = (s) => { if (!svCache.has(s)) svCache.set(s, { s, ...save((k) => ret(s + k), (k) => infl(s + k), N) }); return svCache.get(s); };
  const rt = (t) => { if (!rtCache.has(t)) rtCache.set(t, { t, ...retire((k) => ret(t + k), (k) => infl(t + k), R) }); return rtCache.get(t); };
  let pairs = [], sStarts, tStarts;
  if (st.mode === "run") {
    sStarts = range(Math.max(FIRST, st.from), LAST - N - R + 1);
    tStarts = sStarts.map((s) => s + N);
    pairs = sStarts.map((s) => [sv(s), rt(s + N)]);
  } else {
    sStarts = range(Math.max(FIRST, st.sfrom), LAST - N + 1);
    tStarts = range(Math.max(FIRST, st.rfrom), LAST - R + 1);
    if (!N && sStarts.length) sStarts = [sStarts[0]]; // with no saving years, every saving stretch is the same
    for (const s of sStarts) for (const t of tStarts) pairs.push([sv(s), rt(t)]);
  }
  const combos = pairs.map(([S, T]) => {
    const realStart = S.B / S.P, realEnd = (S.B * T.q) / (S.P * T.P);
    return { S, T, B: S.B, end: S.B * T.q, realEnd, realStart, pay: (S.B * st.pay) / 100,
      outcome: T.gone ? "out" : T.q / T.P >= 1 - 1e-9 ? "kept" : "shrank" };
  });
  // the same plan at a steady rate, no inflation
  const r0 = st.steady / 100;
  const plan = { S: save(() => r0, () => 0, N), T: retire(() => r0, () => 0, R) };
  plan.pay = (plan.S.B * st.pay) / 100; plan.end = plan.S.B * plan.T.q;
  RUN = { N, R, real, combos, plan,
    svList: N ? sStarts.map(sv) : [],
    rtList: tStarts.map(rt),
    sStarts, tStarts };
  // in one-continuous-run mode, each saving and retirement stretch belongs to one pair
  RUN.bySave = new Map(); RUN.byRet = new Map();
  combos.forEach((c) => { if (!RUN.bySave.has(c.S.s)) RUN.bySave.set(c.S.s, []); RUN.bySave.get(c.S.s).push(c); if (!RUN.byRet.has(c.T.t)) RUN.byRet.set(c.T.t, []); RUN.byRet.get(c.T.t).push(c); });
}
// a pair’s balance at each year of the plan, in the dollars picked
const pathOf = (c) => {
  const { N, R, real } = RUN, out = new Array(N + R + 1);
  for (let k = 0; k <= N; k++) out[k] = real ? c.S.B_[k] / c.S.P_[k] : c.S.B_[k];
  for (let k = 1; k <= R; k++) out[N + k] = real ? (c.S.B * c.T.q_[k]) / (c.S.P * c.T.P_[k]) : c.S.B * c.T.q_[k];
  return out;
};
const planPath = () => { const { plan } = RUN; return [...plan.S.B_, ...plan.T.q_.slice(1).map((q) => q * plan.S.B)]; };

// ---------- chart helpers
const mk = (svg) => (tag, attrs, text, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; (parent || svg).appendChild(e); return e; };
const nice = (max, n = 5) => { if (!(max > 0)) return { step: 1, hi: 1 }; const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; return { step, hi: Math.ceil(max / step - 1e-9) * step }; };
const tip = floatingTip();
const dl = (v, P) => (RUN.real ? money(v / P) : money(v)); // dollars, deflated when asked
const ranOut = (T) => `Ran out in ${T.t + T.gone - 1}, year ${T.gone} of ${RUN.R}`;
const steadyName = () => `Steady ${+st.steady.toFixed(2)}%`;

// What a tip says: a title, a line under it, how it turned out (a colored swatch), label–value rows, a closing line.
// The same content goes to floatingTip() on the path chart (asHTML) and to the bar charts' tipRows() (asRows).
const asHTML = (o) => tipHTML({ title: o.title, sub: o.sub, rows: [o.status && [o.status[0], "", o.status[1]], ...o.rows], lines: [o.foot] });
const asRows = (o) => ({ title: o.title, rows: [o.sub, o.status && [o.status[0], "", o.status[1]], ...o.rows, o.foot] });
function comboTip(c) {
  const { N, R } = RUN, S = c.S, T = c.T;
  return {
    title: N ? `Saved ${S.s}–${S.s + N - 1}, retired January ${T.t}` : `Retired January ${T.t}`,
    sub: `${R} years of retirement, through ${T.t + R - 1}`,
    status: [c.outcome === "out" ? ranOut(T) : LABEL[c.outcome], PAL[c.outcome]],
    rows: [
      ...(N ? [["Put in", money(S.put)], [`Returns, ${S.s}–${S.s + N - 1}`, `${pct(S.cagr)} a year`]] : []),
      ["Balance at retirement", dl(S.B, S.P)],
      ["First year’s pay", `${dl(c.pay, S.P)} (${dl(c.pay / 12, S.P)}/mo)`],
      T.cagr != null && [T.gone ? `Returns, ${T.t}–${T.t + T.gone - 2}` : `Returns, ${T.t}–${T.t + R - 1}`, `${pct(T.cagr)} a year`],
      ["Paid out in all", dl(c.B * T.paid, S.P * T.P)],
      !T.gone && [`Left at the end of ${T.t + R - 1}`, dl(c.end, S.P * T.P)],
    ],
    foot: RUN.real ? `In dollars of January ${N ? S.s : T.t}` : null,
  };
}

// ---------- the tiles and the summary
function drawTiles() {
  const { combos, plan, N, R, real } = RUN, n = combos.length;
  const cnt = (o) => combos.filter((c) => c.outcome === o).length;
  const lasted = n - cnt("out"), kept = cnt("kept");
  const svVals = RUN.svList.length ? RUN.svList.map((S) => (real ? S.B / S.P : S.B)) : [real ? combos[0].realStart : combos[0].B];
  const ends = combos.filter((c) => !c.T.gone).map((c) => (real ? c.realEnd : c.end));
  const outs = combos.filter((c) => c.T.gone).map((c) => c.T.gone);
  const mn = Math.min(...svVals), mx = Math.max(...svVals), med = median(svVals);
  const pays = svVals.map((v) => (v * st.pay) / 100);
  stats($("#tiles"), [
    { label: `Lasted all ${R} years`, value: `<span style="color:var(--${lasted === n ? "chart-1" : "danger"})">${lasted}</span>`, unit: `of ${n.toLocaleString("en-US")}`, note: `${pct(lasted / n, 0)}; ${kept} kept up with prices` },
    N && { label: "Balance at retirement", value: short(med), note: `typical; ${short(mn)} to ${short(mx)}` },
    { label: "First year’s pay", value: short(median(pays)), note: `${pays.length > 1 ? "typical, " : ""}${short(median(pays) / 12)} a month${pays.length > 1 ? `; ${short(Math.min(...pays))} to ${short(Math.max(...pays))}` : ""}` },
    { label: `Left after ${R} years`, value: ends.length ? short(median(ends)) : "—", note: outs.length ? `typical of those that lasted; ${outs.length} ran out, the soonest in year ${Math.min(...outs)}` : "typical; none ran out" },
    !real && { label: `Steady ${+st.steady.toFixed(2)}% a year`, value: short(plan.S.B), note: plan.T.gone ? `at retirement; runs out in year ${plan.T.gone}` : `at retirement, ${short(plan.pay)} the first year, ${short(plan.end)} left at the end` },
  ]);

  // summary sentence
  const yrs = st.mode === "run"
    ? `the ${plural(n, "continuous stretch", "continuous stretches")} of ${N + R} years that began from ${RUN.sStarts[0]} to ${RUN.sStarts[n - 1]}`
    : !N ? `the ${plural(n, "retirement")} of ${R} years that began from ${RUN.tStarts[0]} to ${RUN.tStarts[RUN.tStarts.length - 1]}` : `${plural(n, "pair")}: ${N ? `${plural(RUN.svList.length, "saving stretch", "saving stretches")} of ${N} years, from ${RUN.sStarts[0]} to ${RUN.sStarts[RUN.sStarts.length - 1]}, each paired with ` : ""}${plural(RUN.tStarts.length, "retirement")} of ${R} years, beginning from ${RUN.tStarts[0]} to ${RUN.tStarts[RUN.tStarts.length - 1]}`;
  const beat = real ? null : RUN.svList.length ? RUN.svList.filter((S) => S.B >= plan.S.B).length : null;
  $("#summary").innerHTML = `Out of ${yrs}, the money lasted all ${R} years in <b>${lasted}</b> and ran out in <b>${n - lasted}</b>. ` +
    (beat != null && N ? `${beat} of the ${RUN.svList.length} saving stretches reached the steady ${+st.steady.toFixed(2)}% plan’s ${short(plan.S.B)}. ` : "") +
    (st.mode === "mix" && N ? "Since the pay is a share of the balance, whether it lasted depends only on the retirement years; the saving years set how many dollars that was." : "");
}

// ---------- the path chart: every pair’s balance over the whole plan. Drawn by hand: up to 600 lines (bands past
// that), the one nearest the pointer picked out, and the pairs behind a picked bar picked out with it.
function drawPath() {
  const svg = $("#path"), el = mk(svg); svg.innerHTML = "";
  const { combos, N, R, real } = RUN, n = combos.length, T = N + R;
  const W = Math.max(300, $("#path-plot").clientWidth || 1040), narrow = W < 640, Hh = narrow ? 300 : 380, L = narrow ? 50 : 64, Rm = narrow ? 80 : 120, Tp = 16, B = 34;
  svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("width", W); svg.setAttribute("height", Hh);
  const paths = combos.map(pathOf);
  const pp = real ? null : planPath();
  let max = 0; paths.forEach((p) => p.forEach((v) => { if (v > max) max = v; }));
  // keep the scale on the bulk of the stretches when a few run far above the rest
  const tops = paths.map((p) => Math.max(...p)).sort((a, b) => a - b), p95 = quant(tops, 0.95);
  let top = max > 2.5 * p95 ? p95 * 1.1 : max;
  if (pp) top = Math.max(top, Math.min(Math.max(...pp), top * 1.6));
  const { step, hi } = nice(top);
  const x = (k) => L + (k / T) * (W - L - Rm), y = (v) => Tp + (1 - Math.min(v, hi * 1.04) / hi) * (Hh - Tp - B);
  for (let v = 0; v <= hi + 1e-6; v += step) {
    el("line", { x1: L, x2: W - Rm, y1: y(v), y2: y(v), class: v ? "grid" : "axis" });
    el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, short(v));
  }
  let tick = T > 60 ? 10 : T > 30 ? 5 : T > 12 ? 2 : 1;
  while (tick < T && (W - L - Rm) / (T / tick) < 56) tick = tick < 2 ? 2 : tick < 5 ? 5 : tick < 10 ? 10 : tick * 2; // room for each label
  for (let k = 0; k <= T; k += tick) el("text", { x: x(k), y: Hh - B + 18, "text-anchor": "middle" }, k === 0 ? "Start" : `Year ${k}`);
  if (N && R) {
    el("line", { x1: x(N), x2: x(N), y1: Tp, y2: Hh - B, class: "ret-line" });
    el("text", { x: x(N) + 5, y: Tp + 10, class: "note" }, "Retire");
  }
  const d = (p) => p.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const g = el("g", {});
  const lines = n <= LINES_MAX;
  RUN.lineEls = [];
  if (lines) {
    const op = Math.max(0.12, Math.min(0.6, 6 / Math.sqrt(n)));
    combos.forEach((c, i) => { RUN.lineEls.push(el("path", { d: d(paths[i]), class: "ln", stroke: PAL[c.outcome], style: `opacity:${op}` }, null, g)); });
  } else {
    // bands: everything, and the middle 80%
    const qs = [0, 0.1, 0.5, 0.9, 1].map(() => []);
    for (let k = 0; k <= T; k++) {
      const col = paths.map((p) => p[k]).sort((a, b) => a - b);
      [0, 0.1, 0.5, 0.9, 1].forEach((q, j) => qs[j].push(quant(col, q)));
    }
    const band = (lo, up, cls) => el("path", { class: cls, d: up.map((v, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("") + lo.map((v, k) => [k, v]).reverse().map(([k, v]) => `L${x(k).toFixed(1)},${y(v).toFixed(1)}`).join("") + "Z" }, null, g);
    band(qs[0], qs[4], "band-outer"); band(qs[1], qs[3], "band-inner");
  }
  // the typical pair, year by year
  const medPath = []; for (let k = 0; k <= T; k++) medPath.push(median(paths.map((p) => p[k])));
  el("path", { d: d(medPath), class: "med" });
  if (pp) el("path", { d: d(pp), class: "plan" });
  // end labels, nudged apart
  const ends = [{ t: "Typical", v: medPath[T] }];
  if (pp) ends.push({ t: `Steady ${+st.steady.toFixed(2)}%`, v: pp[T] });
  ends.map((e) => ({ ...e, yy: y(e.v) + 4 })).sort((a, b) => a.yy - b.yy).forEach((e, i, a) => { if (i && e.yy - a[i - 1].yy < 14) e.yy = a[i - 1].yy + 14; el("text", { x: W - Rm + 8, y: e.yy, class: "end" }, e.t); });
  RUN.focusG = el("g", {});
  // legend
  legend($("#path-legend"), [
    ...(lines ? [{ label: "Kept up", color: PAL.kept, shape: "square" }, { label: "Lasted, but shrank", color: PAL.shrank, shape: "square" }, { label: "Ran out", color: PAL.out, shape: "square" }]
      : [{ label: `Middle 80% of ${n.toLocaleString("en-US")} pairs, and the full range`, color: "color-mix(in srgb, var(--chart-1) 30%, transparent)", shape: "band" }]),
    { label: "Typical (median) each year", color: "var(--ink)", shape: "line" },
    ...(pp ? [{ label: `Steady ${+st.steady.toFixed(2)}% a year`, color: "var(--ink)", shape: "dash" }] : []),
  ]);
  // hover: the nearest line
  const hit = el("rect", { x: L, y: Tp, width: W - L - Rm, height: Hh - Tp - B, class: "hit" });
  if (lines) {
    const pt = svg.createSVGPoint();
    hit.addEventListener("mousemove", (e) => {
      pt.x = e.clientX; pt.y = e.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const k = Math.max(0, Math.min(T, Math.round(((p.x - L) / (W - L - Rm)) * T)));
      let best = -1, bd = Infinity;
      paths.forEach((pa, i) => { const dd = Math.abs(y(pa[k]) - p.y); if (dd < bd) { bd = dd; best = i; } });
      if (best < 0 || bd > 30) { hover(null); tip.hide(); return; }
      hover([best]); tip.show(asHTML(comboTip(combos[best])), e.clientX, e.clientY);
    });
    hit.addEventListener("mouseleave", () => { hover(null); tip.hide(); });
    hit.addEventListener("click", () => { const i = RUN.hoverIdx && RUN.hoverIdx[0]; if (i != null) setFocus({ s: combos[i].S.s, t: combos[i].T.t }); });
  }
  RUN.paths = paths; RUN.y = y; RUN.d = d;
  applyFocus();
  // the data behind it: the typical balance and the steady plan, year by year
  const rows = medPath.map((v, k) => ({ k, med: v, plan: pp ? pp[k] : null }));
  figureData($("#path-fig"), rows, [
    { key: "k", label: "Year of the plan", format: (k) => (k === 0 ? "Start" : k === N && R ? `${k} (retire)` : String(k)) },
    { key: "med", label: "Typical (median)", numeric: true, format: (v) => money(v) },
    ...(pp ? [{ key: "plan", label: `Steady ${+st.steady.toFixed(2)}%`, numeric: true, format: (v) => money(v) }] : []),
  ], { caption: `The typical balance${pp ? " and the steady plan" : ""}, year by year${real ? ", in start-year dollars" : ""}`, tools: false });
  csvButton($("#path-fig"), lines ? combos.map((c, i) => ({ saved_from: N ? c.S.s : "", retired: c.T.t, outcome: c.outcome, ...Object.fromEntries(paths[i].map((v, k) => [`year_${k}`, Math.round(v)])) }))
    : rows.map((r) => ({ year: r.k, typical: Math.round(r.med), ...(pp ? { steady_plan: Math.round(r.plan) } : {}) })), "calculator-balance");
}
// a temporary highlight from hovering, on top of any focus that was clicked
function hover(idx) {
  RUN.hoverIdx = idx;
  applyFocus();
}
function matches(c, f) { return f && (f.s == null || c.S.s === f.s) && (f.t == null || c.T.t === f.t); }
function applyFocus() {
  if (!RUN || !RUN.focusG) return;
  const { combos, paths, d } = RUN, g = RUN.focusG; g.innerHTML = "";
  const idx = RUN.hoverIdx || (focus ? combos.map((c, i) => (matches(c, focus) ? i : -1)).filter((i) => i >= 0) : []);
  const svg = $("#path");
  svg.classList.toggle("dimmed", idx.length > 0 && RUN.lineEls.length > 0);
  if (idx.length) idx.slice(0, 400).forEach((i) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d(paths[i])); p.setAttribute("class", "ln focus"); p.setAttribute("stroke", PAL[combos[i].outcome]); g.appendChild(p); });
  const fb = $("#focus-bar");
  if (focus) {
    const n = combos.filter((c) => matches(c, focus)).length;
    const what = focus.s != null && focus.t != null ? (RUN.N ? `saved from ${focus.s}, retired ${focus.t}` : `retired ${focus.t}`) : focus.s != null ? `saving from ${focus.s}` : `retiring in ${focus.t}`;
    fb.innerHTML = `<b>Showing ${what}${n > 1 ? `: ${n} pairs` : ""}.</b><button type="button" class="bb-btn bb-btn--secondary bb-btn--sm" id="unfocus">Show all</button>`;
    $("#unfocus").onclick = () => setFocus(null);
  } else fb.innerHTML = `<span>${RUN.lineEls.length ? "Point at a line for its details; click a line or a bar to pick it out." : "Click a bar below to pick out its stretches."}</span>`;
}
function setFocus(f) {
  if (f && focus && f.s === focus.s && f.t === focus.t) f = null; // a second click lets go
  focus = f; applyFocus();
  drawSave(); drawRet(); // the bars outline the picked stretch
  drawCheck();
}

// ---------- bar charts, one bar per start year (TanStack rects through chart()). A retirement that ran out is a short
// stub under the baseline; a bar past the top of the scale stops just above it. Rates are labelled in the right margin.
function bars(el, items, opt) {
  if (!items.length) { chart(el, null); return; }
  const n = items.length, Hh = opt.h || 240;
  const from = items[0].year, to = items[n - 1].year, span = to - from + 1;
  const vals = items.map((it) => it.v), refs = (opt.refs || []).filter((r) => r.v != null && isFinite(r.v));
  const sorted = [...vals].sort((a, b) => a - b), p95 = quant(sorted, 0.95), mx = sorted[n - 1];
  let top = mx > 2.5 * p95 ? p95 * 1.15 : mx;
  refs.forEach((r) => { if (r.v < top * 1.6) top = Math.max(top, r.v); });
  const { step, hi } = nice(top || 1);
  const hasOut = items.some((it) => it.out), cap = hi * 1.05, lo = hasOut ? -hi * 0.08 : 0;
  const ticks = []; for (let v = 0; v <= hi + 1e-9; v += step) ticks.push(v);
  const tick = span > 80 ? 20 : span > 40 ? 10 : span > 16 ? 5 : 2;
  chart(el, (width) => {
    const narrow = width < 640;
    const M = { top: 14, right: narrow ? 44 : 110, bottom: 30, left: 56 };
    const cw = (width - M.left - M.right) / span, bw = Math.max(1, Math.min(18, cw - (cw > 4 ? 1.5 : 0.4))), half = bw / cw / 2;
    const rows = items.map((it) => ({ ...it, x1: it.year - half, x2: it.year + half, y1: it.out ? -hi * 0.065 : 0, y2: it.out ? -hi * 0.015 : Math.min(it.v, cap) }));
    // rate labels at the right, nudged apart (in pixels, then back to dy)
    const ph = Hh - M.top - M.bottom, py = (v) => M.top + ((cap - Math.min(v, cap)) / (cap - lo)) * ph;
    const labs = refs.map((rf) => ({ rf, yy: py(rf.v) + 4 })).sort((a, b) => a.yy - b.yy);
    labs.forEach((e, i, a) => { if (i && e.yy - a[i - 1].yy < 13) e.yy = a[i - 1].yy + 13; });
    const yearTicks = []; for (let yr = Math.ceil(from / tick) * tick; yr <= to; yr += narrow && tick < 20 ? tick * 2 : tick) yearTicks.push(yr);
    return defineChart({
      marks: [
        rect(rows, { id: "bars", x1: "x1", x2: "x2", y1: "y1", y2: "y2", key: "year", color: (d) => d.kind }),
        decorative(rect(rows.filter(opt.on), { id: "picked", x1: "x1", x2: "x2", y1: "y1", y2: "y2", key: "year", fill: "none", stroke: "var(--ink)", strokeWidth: 2 })),
        ...zeroLine(),
        ...labs.flatMap((e) => refLine(Math.min(e.rf.v, cap), { label: narrow ? e.rf.short : e.rf.label, at: to + 0.5, anchor: "start", dx: 8, dy: e.yy - py(e.rf.v), strong: e.rf.strong })),
      ],
      scales: {
        x: yearAxis(from, to, { pad: 0.5, values: yearTicks }),
        y: valueAxis({ domain: [lo, cap], nice: false, values: ticks, format: opt.fmt }),
      },
      color: { domain: ["kept", "shrank", "out", "sv"], range: [PAL.kept, PAL.shrank, PAL.out, PAL.sv] },
      margin: M, theme,
      tooltip: tipRows((d) => asRows(opt.tip(d))),
    });
  }, { height: Hh, onPick: (d) => setFocus(opt.focus(d)) });
}

function drawSave() {
  const { N, real, plan, svList } = RUN;
  document.querySelectorAll(".cx-sv").forEach((e) => (e.hidden = !N));
  if (!N) return;
  const items = svList.map((S) => {
    const pairs = RUN.bySave.get(S.s) || [], c = st.mode === "run" ? pairs[0] : null;
    return { year: S.s, S, v: real ? S.B / S.P : S.B, kind: c ? c.outcome : "sv", c };
  });
  const CY = Math.min(st.cy, N);
  bars($("#sv"), items, { fmt: short, h: 250,
    refs: real ? [] : [{ v: plan.S.B, label: steadyName(), short: `${+st.steady.toFixed(2)}%` }],
    on: (it) => focus && focus.s != null && it.year === focus.s,
    focus: (it) => (st.mode === "run" ? { s: it.year, t: it.year + N } : { s: it.year }),
    tip: (it) => {
      if (it.c) return comboTip(it.c);
      const S = it.S;
      return { title: `Saved ${S.s}–${S.s + N - 1}`, sub: `Retiring January ${S.s + N}`,
        rows: [["Put in", money(S.put)], ["Returns, compounded", `${pct(S.cagr)} a year`],
          ["Prices rose", `${pct(Math.pow(S.P, 1 / N) - 1)} a year`],
          ["Balance at retirement", money(S.B)], [`In ${S.s} dollars`, money(S.B / S.P)],
          ["First year’s pay", `${dl((S.B * st.pay) / 100, S.P)}`]],
        foot: `Click to pick out its ${RUN.tStarts.length} retirements` };
    } });
  legend($("#sv-legend"), [
    ...(st.mode === "run" ? [{ label: "Then kept up", color: PAL.kept }, { label: "Then lasted, but shrank", color: PAL.shrank }, { label: "Then ran out", color: PAL.out }] : [{ label: "Balance at retirement", color: PAL.sv }]),
    ...(real ? [] : [{ label: `Steady ${+st.steady.toFixed(2)}% a year: ${short(plan.S.B)}`, color: story.reference, shape: "ref" }]),
  ], { shape: "square" });
  const contrib = `${money(st.amt)} ${st.freq === "year" ? "a year" : "a month"}${st.craise && st.cg ? `, raised ${+st.cg.toFixed(2)}% a year,` : ""} for ${plural(CY, "year")}`;
  $("#sv-note").innerHTML = `${st.bal ? `${money(st.bal)} to start, then ` : ""}${contrib}${CY < N ? `, then ${plural(N - CY, "more year")} of growth` : ""}: ${money(svList[0].put)} put in. Each bar is one ${N}-year stretch, placed at the year saving began${real ? ", in dollars of that year" : ""}.` +
    (st.mode === "run" ? " The color is how the retirement that followed turned out." : "");
  figureData($("#sv-fig"), items, [
    { key: (it) => `${it.year}–${it.year + N - 1}`, label: "Saved" },
    { key: (it) => it.S.put, label: "Put in", numeric: true, format: money },
    { key: (it) => it.S.B, label: "Balance at retirement", numeric: true, format: money },
    { key: (it) => it.S.B / it.S.P, label: "In start-year dollars", numeric: true, format: money },
    ...(st.mode === "run" ? [{ key: (it) => (it.c.outcome === "out" ? "Ran out" : it.c.outcome === "kept" ? "Kept up" : "Lasted, but shrank"), label: "Then" }] : []),
  ], { caption: `Balance at retirement, each ${N}-year saving stretch`, name: `calculator-saving-${N}y` });
}

function drawRet() {
  const { R, real, plan, rtList } = RUN;
  const items = rtList.map((T) => {
    const v = real ? T.q / T.P : T.q, c = st.mode === "run" ? (RUN.byRet.get(T.t) || [])[0] : null;
    return { year: T.t, T, v: T.gone ? 0 : v, out: !!T.gone, kind: T.gone ? "out" : T.q / T.P >= 1 - 1e-9 ? "kept" : "shrank", c };
  });
  const refs = [{ v: 1, label: real ? "Kept up (1×)" : "Started with (1×)", short: "1×", strong: true }];
  if (!real && !plan.T.gone) refs.push({ v: plan.T.q, label: steadyName(), short: `${+st.steady.toFixed(2)}%` });
  bars($("#rt"), items, { fmt: (v) => times(v), h: 250, refs,
    on: (it) => focus && focus.t != null && it.year === focus.t,
    focus: (it) => (st.mode === "run" ? { s: it.year - RUN.N, t: it.year } : { t: it.year }),
    tip: (it) => {
      if (it.c) return comboTip(it.c);
      const T = it.T;
      return { title: `Retired January ${T.t}`, sub: `${R} years, through ${T.t + R - 1}`,
        status: [T.gone ? ranOut(T) : T.q / T.P >= 1 ? LABEL.kept : LABEL.shrank, PAL[it.kind]],
        rows: [T.cagr != null && ["Returns, compounded", `${pct(T.cagr)} a year`],
          ["Prices rose", `${pct(Math.pow(T.P, 1 / R) - 1)} a year`],
          ["Paid out", `${times(T.paid)} the start`],
          ...(T.gone ? [] : [["Left at the end", `${times(T.q)} the start`], [`In ${T.t} dollars`, `${times(T.q / T.P)} the start`]])],
        foot: `Click to pick out its ${RUN.svList.length || 1} saving stretches` };
    } });
  const nOut = rtList.filter((T) => T.gone).length;
  legend($("#rt-legend"), [
    { label: "Kept up with prices", color: PAL.kept }, { label: "Lasted, but shrank", color: PAL.shrank }, { label: "Ran out (below the line)", color: PAL.out },
    ...(!real && !plan.T.gone ? [{ label: `Steady ${+st.steady.toFixed(2)}% a year: ${times(plan.T.q)}`, color: story.reference, shape: "ref" }] : []),
  ], { shape: "square" });
  const payTxt = `${+st.pay.toFixed(2)}% of the balance the first year${st.praise && st.pg ? `, raised ${+st.pg.toFixed(2)}% each year` : ", never raised"}`;
  $("#rt-note").innerHTML = `Spending ${payTxt}, for ${R} years. Each bar is one retirement, placed at the year it began, and shows the balance at the end as a multiple of the balance on the day of retiring${real ? ", after inflation" : ""}. ` +
    `Of ${plural(rtList.length, "retirement")}, ${nOut ? `${nOut} ran out of money` : "none ran out of money"}.` +
    (!real && plan.T.gone ? ` At a steady ${+st.steady.toFixed(2)}% the money runs out in year ${plan.T.gone}.` : "");
  figureData($("#rt-fig"), items, [
    { key: (it) => `${it.year}–${it.year + R - 1}`, label: "Retired" },
    { key: (it) => it.T.paid, label: "Paid out, × the start", numeric: true, format: (v) => (v == null ? "–" : times(v)) },
    { key: (it) => (it.T.gone ? null : it.T.q), label: "Left at the end, × the start", numeric: true, format: (v) => (v == null ? "–" : times(v)) },
    { key: (it) => (it.T.gone ? null : it.T.q / it.T.P), label: "After inflation", numeric: true, format: (v) => (v == null ? "–" : times(v)) },
    { key: (it) => (it.T.gone ? `Ran out in ${it.T.t + it.T.gone - 1}` : it.kind === "kept" ? "Kept up" : "Lasted, but shrank"), label: "Outcome" },
  ], { caption: `Each ${R}-year retirement: what was paid out and left, as a multiple of the balance on the day of retiring`, name: `calculator-retirement-${R}y` });
}

// ---------- every pair, in a table
const rowsTable = table($("#rows"), { className: "bb-table--nums bb-table--compact", columns: [] });
function drawTable() {
  const { combos, N, R, real } = RUN, cap = 1500;
  rowsTable.update(combos.slice(0, cap), { columns: [
    ...(N ? [{ key: "saved", label: "Saved", text: true, rowHeader: true, value: (c) => `${c.S.s}–${c.S.s + N - 1}` }] : []),
    { key: "retired", label: "Retired", text: true, rowHeader: !N, value: (c) => `${c.T.t}–${c.T.t + R - 1}` },
    ...(N ? [{ key: "bal", label: "Balance at retirement", text: false, value: (c) => dl(c.S.B, c.S.P) }] : []),
    { key: "pay", label: "First year’s pay", text: false, value: (c) => dl(c.pay, c.S.P) },
    { key: "paid", label: "Paid out in all", text: false, value: (c) => dl(c.B * c.T.paid, c.S.P * c.T.P) },
    { key: "end", label: "At the end", text: false, value: (c) => (c.T.gone ? `ran out ${c.T.t + c.T.gone - 1}` : dl(c.end, c.S.P * c.T.P)), cls: (v, c) => (c.T.gone ? "out" : undefined) },
  ] });
  $("#rows-note").textContent = (combos.length > cap ? `The first ${cap.toLocaleString("en-US")} of ${combos.length.toLocaleString("en-US")} pairs. ` : "") + (real ? "In dollars of the year saving began." : "In plain dollars.");
}

// ---------- inputs
const segs = {
  freq: segmented($("#seg-freq"), { onChange: (v) => { st.freq = v; schedule(); } }),
  mode: segmented($("#seg-mode"), { onChange: (v) => { setMode(v); schedule(); } }),
  dollars: segmented($("#seg-dollars"), { onChange: (v) => { st.dollars = v; schedule(); } }),
};
function syncInputs(all) {
  inputs.forEach((i) => { const k = i.dataset.k; if (i.type === "checkbox") i.checked = st[k]; else if (all || document.activeElement !== i) showField(i, st[k]); });
  for (const k in segs) segs[k].set(st[k]);
  $("[data-k=cg]").disabled = !st.craise; $("[data-k=pg]").disabled = !st.praise;
  $("#l-amt").textContent = st.freq === "year" ? "Each year" : "Each month";
  document.querySelectorAll("[data-for]").forEach((e) => (e.hidden = e.dataset.for !== st.mode));
  const hint = $("#cy-hint");
  hint.textContent = st.cy > st.ny ? `Only the ${st.ny} years before retiring count` : st.cy < st.ny ? `Then ${plural(st.ny - st.cy, "year")} of growth with nothing added` : "";
}
function edit(k, v) {
  st[k] = clamp(k, v);
  if (k === "cy") cyFollows = st.cy === st.ny;
  if (k === "ny" && cyFollows) st.cy = st.ny;
  schedule();
}
inputs.forEach((i) => {
  const k = i.dataset.k;
  if (i.type === "checkbox") { i.addEventListener("change", () => { st[k] = i.checked; schedule(); }); return; }
  i.addEventListener("input", () => { const v = parseNumber(i.value); if (isFinite(v)) edit(k, v); });
  i.addEventListener("change", () => showField(i, st[k]));
  if (isMoney(i)) stepMoney(i, () => st[k], (v) => edit(k, v));
});
$("#reset").addEventListener("click", () => { Object.assign(st, DEF); cyFollows = true; focus = null; syncInputs(true); render(); });
copyLink($("#copy"));
// a shared link opened while the page is already up changes only the hash
window.addEventListener("hashchange", () => { readHash(); focus = null; syncInputs(true); render(); });

// where the plan sits above the results, a bar at the bottom of the screen gives the answer until they scroll into view
const peek = peekBar($("#h-out"));
function drawPeek(none) {
  if (none) { peek("No stretch of history fits this plan"); return; }
  const n = RUN.combos.length, lasted = RUN.combos.filter((c) => !c.T.gone).length;
  peek(`Lasted all ${RUN.R} years in <b>${lasted.toLocaleString("en-US")} of ${n.toLocaleString("en-US")}</b> (${pct(lasted / n, 0)})`);
}

// ---------- the same plan on Portfolio Visualizer, one half at a time. Its links carry a whole backtest. What it can’t do:
// start before 1972, raise a payment by a set percent (only by inflation), take cents, or stop deposits partway.
const PV = "https://www.portfoliovisualizer.com/backtest-asset-class-allocation", PV_FIRST = 1972;
const pvLink = (from, years, start, pay, op, cpi, yearly) => PV + "?" + new URLSearchParams({
  s: "y", mode: 2, timePeriod: 4, startYear: from, firstMonth: 1, endYear: from + years - 1, lastMonth: 12, calendarAligned: true, includeYTD: false,
  initialAmount: start, annualOperation: pay ? op : 0, annualAdjustment: pay, inflationAdjusted: cpi, annualPercentage: "0.0", frequency: yearly ? 4 : 2,
  rebalanceType: 1, portfolio1: "Custom", asset1: "LargeCapBlend", allocation1_1: 100 });
// my answer on its terms: payments at the end of each month (or year), following prices month by month if they are raised
function onItsTerms(from, years, start, pay, sign, cpi, yearly) {
  let B = start, W = pay;
  for (let y = from; y < from + years; y++) {
    const m = Math.pow(1 + ret(y), 1 / 12), c = cpi ? Math.pow(1 + infl(y), 1 / 12) : 1;
    for (let j = 1; j <= 12; j++) {
      B *= m; W *= c;
      if (yearly && j < 12) continue;
      if (sign < 0 && B < W) return { B: 0, gone: y };
      B += sign * W;
    }
  }
  return { B, gone: null };
}
const picked = { s: null, t: null };
function drawCheck() {
  const { N, R } = RUN, CY = Math.min(st.cy, N), yearly = st.freq === "year", dep = CY ? Math.round(st.amt) : 0;
  const years = dep ? CY : N; // deposits that stop early: check the years they were going in
  const start = Math.round(st.bal + (dep ? st.amt : 0)); // the first deposit is there on day one
  const fill = (sel, k, n) => {
    const list = n ? range(PV_FIRST, LAST - n + 1) : [];
    if (focus && list.includes(focus[k])) picked[k] = focus[k];
    if (!list.includes(picked[k])) picked[k] = list.length ? list[list.length - 1] : null;
    sel.innerHTML = list.map((y) => `<option${y === picked[k] ? " selected" : ""}>${y}</option>`).join("");
    return picked[k];
  };
  const s = fill($("#ck-s"), "s", start > 0 ? years : 0), t = fill($("#ck-t"), "t", R);
  const notes = [], show = (id, on, text, href) => { const e = $(id); e.hidden = !on; if (on) { e.querySelector(".ck-text").innerHTML = text; e.querySelector("a").href = href; } };

  const cpiIn = dep > 0 && st.craise && st.cg > 0;
  if (s != null) {
    const a = onItsTerms(s, years, start, dep, 1, cpiIn, yearly);
    show("#ck-save", true, `${dep ? `${money(dep)} a ${yearly ? "year" : "month"}${cpiIn ? ", rising with inflation," : ""}` : `${money(start)} left alone`} through ${s + years - 1}. I get <b>${short(a.B)}</b>.`,
      pvLink(s, years, start, dep, 1, cpiIn, yearly));
  } else show("#ck-save", false);

  // the balance to retire on: that retirement’s own saving years, or in the mix the picked stretch’s, or a typical one
  const own = st.mode === "run" ? t - N : focus && focus.s;
  const from = t == null ? 0 : !N ? st.bal : st.mode === "run" || own != null ? save((k) => ret(own + k), (k) => infl(own + k), N).B : median(RUN.svList.map((S) => S.B));
  const B0 = Math.round(from), W = Math.round((B0 * st.pay) / 1200), cpiOut = W > 0 && st.praise && st.pg > 0;
  if (t != null && B0 > 0) {
    const a = onItsTerms(t, R, B0, W, -1, cpiOut, false);
    show("#ck-ret", true, `Start with ${!N ? short(B0) : own != null ? `the ${short(B0)} saved from ${own} to ${own + N - 1}` : `${short(B0)}, the typical balance`}${W ? `${N && own == null ? "," : ""} and take ${money(W)} a month${cpiOut ? ", rising with inflation," : ""}` : ", take nothing out, and wait"} for ${plural(R, "year")}. ${a.gone ? `I have it running out in <b>${a.gone}</b>` : `I get <b>${short(a.B)}</b> left`}.`,
      pvLink(t, R, B0, W, 2, cpiOut, false));
  } else show("#ck-ret", false);

  const any = s != null || (t != null && B0 > 0);
  $("#ck-rows").hidden = !any;
  $("#ck-intro").innerHTML = any
    ? `Portfolio Visualizer is a separate tool with its own market data, going back to ${PV_FIRST}. These links open it with your plan filled in, one half at a time, no account needed. It will ask you to accept its terms first.`
    : `I’d link your plan to Portfolio Visualizer, a separate tool with its own market data, but there’s nothing it can run. Its data starts in ${PV_FIRST}, so a plan needs a starting balance or deposits, and has to fit between then and ${LAST}.`;
  if (any) {
    notes.push(`<b>Look at End Balance.</b> $0.00 means the money ran out, and the last year under Annual Returns is when. Skip its CAGR, which counts deposits as growth and withdrawals as losses.`);
    notes.push(`<b>Expect it to be close, not equal.</b> For most years it uses a real S&amp;P 500 index fund, costs included, so it usually ends lower than mine. Small gaps add up over decades, most of all for retirements that start in the 1970s.`);
    if (cpiIn || cpiOut) notes.push(`<b>Raises follow inflation here.</b> It can’t raise ${cpiIn && cpiOut ? "deposits or pay" : cpiOut ? "pay" : "deposits"} by a set percent, so I worked out my numbers above the same way. They won’t match the charts, which use your ${[cpiIn && `${+st.cg}%`, cpiOut && `${+st.pg}%`].filter((v, i, a) => v && a.indexOf(v) === i).join(" and ")}.`);
    if (s != null && dep && years < N) notes.push(`<b>Only the deposit years.</b> It can’t stop deposits partway, so the saving link covers the ${plural(years, "year")} they were going in.`);
    const long = LAST - PV_FIRST + 1;
    if (start > 0 && years > long) notes.push(`<b>No link for the saving.</b> Its data covers ${long} years, and your saving takes ${years}.`);
    if (R > long) notes.push(`<b>No link for the retirement.</b> Its data covers ${long} years, and your retirement takes ${R}.`);
    if (RUN.real) notes.push(`<b>Plain dollars.</b> The numbers in this section aren’t adjusted for inflation.`);
  }
  $("#ck-notes").innerHTML = notes.length ? `<ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : "";
}
for (const k of ["s", "t"]) $("#ck-" + k).addEventListener("change", (e) => { picked[k] = +e.target.value; drawCheck(); });

let queued = false;
function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; render(); }); }
function render() {
  syncInputs(); writeHash();
  compute();
  const none = !RUN.combos.length;
  drawPeek(none);
  document.querySelectorAll(".cx-res, .cx-rt").forEach((e) => (e.hidden = none));
  $("#empty").hidden = !none;
  if (none) {
    const span = LAST - FIRST + 1, need = st.ny + st.ry;
    $("#empty").innerHTML = "<span>" + (st.mode === "run"
      ? `No continuous stretch fits: ${need} years starting from ${st.from} would end after ${LAST}. ${need > span ? `The record has only ${span} years;` : `Start from ${LAST - need + 1} or earlier, or`} switch to <b>Mix and match</b>.`
      : `No stretch fits: ${st.ny ? `saving ${st.ny} years from ${st.sfrom} or ` : ""}retiring ${st.ry} years from ${st.rfrom} would end after ${LAST}.`) + "</span>";
    document.querySelectorAll(".cx-sv").forEach((e) => (e.hidden = true));
    $("#path").innerHTML = ""; chart($("#sv"), null); chart($("#rt"), null); rowsTable.update([]);
    $("#hist-note").textContent = "";
    return;
  }
  if (focus && !RUN.combos.some((c) => matches(c, focus))) focus = null;
  const n = RUN.combos.length;
  $("#hist-note").innerHTML = st.mode === "run"
    ? `${plural(n, "stretch", "stretches")} of ${st.ny + st.ry} years fit, saving from ${RUN.sStarts[0]} through ${RUN.sStarts[n - 1]}${RUN.sStarts[n - 1] < LAST - st.ny ? `; later ones haven’t finished by ${LAST}` : ""}.`
    : `${plural(RUN.N ? RUN.svList.length : 1, "saving stretch", "saving stretches")} × ${plural(RUN.tStarts.length, "retirement")} = ${plural(n, "pair")}.` + (n > LINES_MAX ? " That many are drawn as bands rather than one line each." : "");
  drawTiles(); drawPath(); drawSave(); drawRet(); drawTable(); applyFocus(); drawCheck();
}

readPal();
window.addEventListener("themechange", () => { readPal(); render(); });
onResize(() => { if (RUN && RUN.combos.length) drawPath(); });
render();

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

// ---------- walkthrough: one stretch, picked out in all three charts, to show that they are the same stretches. Its words
// come from the plan on screen. The stretch is the one with the most money at retirement that still ran out, if any did.
walkthrough($("#tour"), () => {
  const { N, R, real, combos, svList } = RUN, n = combos.length, run = st.mode === "run", lines = RUN.lineEls.length > 0, mine = focus;
  const start = (c) => (real ? c.realStart : c.B), outs = combos.filter((c) => c.T.gone);
  const c = (outs.length ? outs : combos).reduce((a, b) => (start(b) > start(a) ? b : a)), { S, T } = c, one = { s: S.s, t: T.t };
  const pick = (f) => () => { if (focus !== f) { focus = f; applyFocus(); drawSave(); drawRet(); } };
  const bar = (id, y) => () => $(`${id} [data-ts-key="bars:object:null:number:${y}"]`) || $(id);
  const biggest = svList.length > 1 && svList.every((o) => (real ? o.B / o.P : o.B) <= start(c));
  const steps = [
    { el: $("#path-plot"), enter: pick(null), title: "Your plan, over and over",
      text: (!lines ? `Your plan has ${n.toLocaleString("en-US")} pairs, too many to draw a line for each. The darker band holds the middle 80% of them, and the lighter one holds them all.`
        : (run ? `Each line is your plan run through ${N + R} real years in a row. ${n === 1 ? "Only one stretch fits" : `There are ${n} of them`}.` : `Each line is one ${N ? "saving stretch paired with one retirement" : "retirement"}. There are ${n} of them.`) +
          " Blue kept up with prices, pale red lasted but shrank, and red ran out.") + " The thick solid line is the typical balance each year." },
    { el: $("#path-plot"), enter: pick(one), title: "One stretch, picked out",
      text: (run || !N ? `This one ${N ? `saved from ${S.s} to ${S.s + N - 1}, then ` : ""}retired in January ${T.t}${start(c) > 0 ? ` with ${short(start(c))}` : ""}. `
        : `This pair saves through the years ${S.s} to ${S.s + N - 1}, which comes to ${short(start(c))}, then lives on it through the years from ${T.t}. `) +
        (T.gone ? `The money ran out in ${T.t + T.gone - 1}, year ${T.gone} of ${R}.` : `The money lasted all ${R} years${start(c) > 0 ? `, with ${short(real ? c.realEnd : c.end)} left` : ""}.`) },
    N && { el: bar("#sv", S.s), enter: pick(one), title: "The same stretch, saving",
      text: `Here it is again, at ${S.s}, the year saving began. The height is the balance on the day they retired.` + (run ? " The color is how the retirement that followed turned out." : "") +
        (run && biggest && T.gone ? " This was the biggest balance of all, and it still ran out." : "") },
    { el: bar("#rt", T.t), enter: pick(one), title: "The same stretch, retired",
      text: `And again at ${T.t}, the year they retired. ` + (T.gone ? "A short red bar under the line means the money ran out. For the ones that lasted, the height is" : "The height is") +
        ` what was left at the end, as a multiple of the balance on the day they retired. Click any ${lines ? "line or bar" : "bar"} to pick out a stretch yourself.` },
    { el: $("#seg-mode"), enter: pick(one), title: "Two ways to use history",
      text: "One continuous run saves and then retires through years in the order they happened. Mix and match pairs every saving stretch with every retirement, so a long plan has more to go on." },
  ].filter(Boolean);
  return { steps, end: pick(mine) };
});
