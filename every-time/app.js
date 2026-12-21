// $50 a month at 12%, every time? The Complete Guide to Money’s promise, run against every stretch of history:
// a fixed amount every month (or every year) for some years, then left to grow until a later year, next to the book’s math.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). Choices live in the address (#freq=year&amt=2000&pay=18&total=18).
// Drawn with Bluebonnet 1.2: segmented() for the switches, fields.js for the number fields; both charts are TanStack marks through chart() (a rect per
// stretch, shaded by its share of the promise, with ruled goals labelled in the right margin; the picked stretch as
// lines month by month, with refLine() at the last deposit); figureData() for their data, PNG and CSV; table() for the spread.
import { defineChart, dot, crosshair, lineY, rect, ruleY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, refLine, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { copyLink, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { clampField, isMoney, parseNumber, peekBar, showField, stepMoney } from "../fields.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
// the quote at the top, the book’s year marked on the chart, and the plan it describes, which Reset goes back to
const QUOTES = {
  cgtm: { year: 2011, book: "The Complete Guide to Money", plan: { freq: "month", amt: 50, pay: 50, total: 50 },
    text: "“If you invest $50 a month at the stock market average of 12 percent, every month, from age twenty to age seventy, you will end up with $1,952,920—EVERY TIME! Not if you get lucky. Not if you pick the right numbers. Not if you score on a scratcher. EVERY TIME!”" },
  smsk: { year: 2014, book: "Smart Money Smart Kids", plan: { freq: "year", amt: 2000, pay: 18, total: 18 },
    text: "“If you start that account when your child is born and the mutual fund grows at 12 percent per year (about what the market has averaged), you, yourself, will have put in only $2,000 for eighteen years, totaling $36,000, but the account will have grown to about $126,000.”" },
};
const DEF = { q: "cgtm", freq: "month", amt: 50, pay: 50, total: 50, s: "sp1928", sort: "year", pick: null };
const state = { ...DEF };
const yearly = () => state.freq === "year";
const per = () => (yearly() ? "a year" : "a month");

const SERIES = [
  { key: "sp1928", name: "S&P 500, 1928–2025", first: 1928, r: H.stocks.slice(1928 - H.first) },
  { key: "sp1872", name: "S&P 500, 1872–2025", first: H.first, r: H.stocks },
  { key: "four", name: "Ramsey’s four funds, 1977–2025", first: F.first, r: F.returns[T[0]].map((_, i) => T.reduce((a, t) => a + F.returns[t][i], 0) / T.length) },
  { key: "vfinx", name: "VFINX index fund, 1977–2025", first: F.first, r: F.compare.SP },
];
// a series with too few years for one stretch is greyed out; the choice is kept, and comes back once the years fit
const fits = (s) => s.r.length >= state.total;
const series = () => { const s = SERIES.find((o) => o.key === state.s) || SERIES[0]; return fits(s) ? s : SERIES[0]; };

// ---------- the math
// Monthly: a deposit at the end of each month for pay years (the timing The Complete Guide to Money’s figure uses), and the
// promise is 1% every month. Yearly: a deposit at the start of each year (the day the child is born, in Smart Money Smart Kids),
// and the promise is 12% a year. Either way the balance then grows alone until total years. All of it runs month by month.
const M12 = Math.pow(1.12, 1 / 12) - 1;
// one month: rate m, in year y, month k
const advance = (bal, m, y, k) => {
  const dep = y < state.pay ? state.amt : 0;
  return yearly() ? (bal + (k === 0 ? dep : 0)) * (1 + m) : bal * (1 + m) + dep;
};
const deposited = (y, k) => (y < state.pay && (!yearly() || k === 0) ? state.amt : 0);
const steady = (m) => { let bal = 0; for (let y = 0; y < state.total; y++) for (let k = 0; k < 12; k++) bal = advance(bal, m, y, k); return bal; };
const PROM_M = () => (yearly() ? M12 : 0.01);
const promise = () => steady(PROM_M());
const yearly12 = () => steady(M12);
const promName = () => (yearly() ? "12% a year" : "1% a month");
const deposits = () => state.pay * (yearly() ? 1 : 12);
const putIn = () => state.amt * deposits();
// one stretch of history: each year’s return spread evenly over its months
function stretch(s, i) {
  let bal = 0, avg = 0, grow = 1;
  for (let y = 0; y < state.total; y++) {
    const r = s.r[i + y], m = Math.pow(1 + r, 1 / 12) - 1;
    for (let k = 0; k < 12; k++) bal = advance(bal, m, y, k);
    avg += r; grow *= 1 + r;
  }
  return { y0: s.first + i, y1: s.first + i + state.total - 1, bal, avg: avg / state.total, cagr: Math.pow(grow, 1 / state.total) - 1 };
}
const stretches = (s) => { const out = []; for (let i = 0; i + state.total <= s.r.length; i++) out.push(stretch(s, i)); return out; };
// the same stretch month by month: what the money held, what the promise and a true 12% a year would hold, and what went in
function path(s, i) {
  const pts = [{ bal: 0, prom: 0, y12: 0, put: 0 }], pm = PROM_M();
  let bal = 0, prom = 0, y12 = 0, put = 0;
  for (let y = 0; y < state.total; y++) {
    const m = Math.pow(1 + s.r[i + y], 1 / 12) - 1;
    for (let k = 0; k < 12; k++) { bal = advance(bal, m, y, k); prom = advance(prom, pm, y, k); y12 = advance(y12, M12, y, k); put += deposited(y, k); pts.push({ bal, prom, y12, put }); }
  }
  return pts;
}

// ---------- formatting
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const shortMoney = (v) => (v >= 1e6 ? "$" + +(v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + Math.round(v / 1e3) + "K" : money(v));
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
const share = (v) => Math.round(v * 100) + "%";
const years = (n) => `${n} year${n === 1 ? "" : "s"}`;
const niceStep = (span) => { const p = Math.pow(10, Math.floor(Math.log10(span / 5))); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((st) => span / st <= 6); };

// ---------- color: at or above the promise toward chart-1 (azure), below toward chart-5 (red)
// The bars are shaded between the surface and those two, so the tokens are read as rgb and mixed here; render() reads
// them again on a theme change.
const probe = document.createElement("span");
const rgb = (name) => { probe.style.color = `var(--${name})`; document.body.appendChild(probe); const c = getComputedStyle(probe).color; probe.remove(); return c.match(/[\d.]+/g).slice(0, 3).map(Number); };
const mix = (a, b, u) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",")})`;
let PAL;
const readPalette = () => (PAL = { surface: rgb("surface-raised"), hit: rgb("chart-1"), miss: rgb("chart-5") });
const HIT = "var(--chart-1)", MISS = "var(--chart-5)", INK = "var(--ink)", FAINT = "var(--ink-muted)";
// full color at a quarter of the promise below it, or half again above it
const color = (ratio) => ratio >= 1 ? mix(PAL.surface, PAL.hit, 0.4 + 0.6 * Math.min(1, (ratio - 1) / 0.5)) : mix(PAL.surface, PAL.miss, 0.4 + 0.6 * Math.min(1, (1 - ratio) / 0.75));

// ---------- chart pieces shared by both charts
const NARROW = 640; // below this plot width the right-margin labels go, and their figures move to the note
const margin = (width) => ({ top: 30, right: width >= NARROW ? 210 : 14, bottom: 44, left: 62 });
// a y value in pixels, for labels pushed apart in the right margin (the chart’s height and margins are fixed)
const pixels = (height, M, top) => (v) => M.top + (height - M.top - M.bottom) * (1 - v / top);
// two-line labels in the right margin, at x: a title over its figure, pushed 30px apart when the lines sit close
function sideLabels(labels, x, y) {
  const ls = labels.map((l) => ({ ...l, ly: y(l.v) })).sort((a, b) => a.ly - b.ly);
  ls.forEach((l, k) => { if (k && l.ly < ls[k - 1].ly + 30) l.ly = ls[k - 1].ly + 30; });
  return ls.flatMap((l, k) => [
    text([{ x, y: l.v, t: l.title }], { id: `side-t${k}`, x: "x", y: "y", text: "t", key: "t", anchor: "start", dx: 12, dy: l.ly - y(l.v) - 4, fontSize: 12, fontWeight: l.bold ? 600 : 400, fill: l.color || INK }),
    text([{ x, y: l.v, t: l.sub }], { id: `side-s${k}`, x: "x", y: "y", text: "t", key: "t", anchor: "start", dx: 12, dy: l.ly - y(l.v) + 12, fontSize: 12, fill: FAINT }),
  ].map(decorative));
}
const yAxis = (top) => { const step = niceStep(top), values = []; for (let v = 0; v <= top; v += step) values.push(v); return valueAxis({ domain: [0, top], nice: false, values, format: shortMoney }); };

// ---------- the promise, in words
function drawPromise() {
  const after = state.total - state.pay;
  const Q = QUOTES[state.q], n = deposits();
  document.querySelectorAll(".h-amt").forEach((e) => (e.textContent = money(state.amt)));
  document.querySelectorAll(".h-per").forEach((e) => (e.textContent = yearly() ? "year" : "month"));
  document.title = `${money(state.amt)} ${per()} at 12%, every time? · What if I am Half-Wrong?`;
  document.getElementById("q-from").innerHTML = `From <cite>${Q.book}</cite> (${Q.year}):`;
  document.getElementById("q-text").textContent = Q.text;
  document.getElementById("amt-label").textContent = yearly() ? "Each year" : "Each month";
  segs.freq.set(state.freq);
  const tail = after > 0 ? `, then left alone for ${after} more year${after === 1 ? "" : "s"}, ${years(state.total)} from the first deposit.` : ".";
  // the same yearly amount split into monthly deposits at 1% a month, which is where a round "about" figure can come from
  const cents = (v) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const split = () => { const keep = state.amt, f = state.freq; state.amt = keep / 12; state.freq = "month"; const v = steady(0.01); state.amt = keep; state.freq = f; return v; };
  document.getElementById("promise-note").innerHTML = yearly()
    ? `${money(state.amt)} a year for ${years(state.pay)} is ${n.toLocaleString("en-US")} deposit${n === 1 ? "" : "s"}, each on the first day of the year, ${money(putIn())} in all` + tail +
      ` At 12% every year, the book’s math, that becomes <b>${money(promise())}</b>. Split into ${cents(Math.round(state.amt / 12 * 100) / 100)} a month at 1% a month, it would become ${money(split())}.`
    : `${money(state.amt)} a month for ${years(state.pay)} is ${n.toLocaleString("en-US")} deposits, ${money(putIn())} in all` + tail +
      ` At 1% every month, the book’s math, that becomes <b>${money(promise())}</b>. At 12% a year it becomes ${money(yearly12())}.`;
}

// ---------- the stretches
const plot = document.getElementById("chart"), count = document.getElementById("count");
const dist = table(document.getElementById("dist"), { columns: [], className: "bb-table--nums bb-table--compact" });
function drawReal() {
  const s = series(), ws = stretches(s), n = ws.length, P = promise();
  CUR = null;
  for (const o of seriesSel.options) {
    const x = SERIES.find((q) => q.key === o.value), ok = fits(x);
    o.disabled = !ok; o.textContent = ok ? x.name : `${x.name} (too short)`;
  }
  const no = SERIES.filter((x) => !fits(x));
  document.getElementById("series-hint").textContent = no.length ? `${no.map((x) => x.name.split(",")[0]).join(" and ")}: ${no[0].r.length} years on record, too few for a ${state.total}-year stretch.` : "";
  seriesSel.value = s.key; segs.sort.set(state.sort);
  if (!n) { peek("No stretch of history fits this plan"); count.innerHTML = `There’s no ${state.total}-year stretch in ${s.name}. Try fewer years, or the S&amp;P 500 back to 1872.`; chart(plot, null); dist.update([]); drawPick(); return; }
  CUR = { s, ws, P };

  const sorted = ws.slice().sort((a, b) => a.bal - b.bal), mid = sorted[Math.floor(n / 2)];
  const at = (q) => sorted[Math.min(n - 1, Math.max(0, Math.round(q * (n - 1))))];
  const reached = ws.filter((o) => o.bal >= P).length, half = ws.filter((o) => o.bal >= P / 2).length;
  count.innerHTML = `<b>${reached} of the ${n}</b> stretches of ${years(state.total)} reached the promised ${money(P)}. ` +
    `<b>${half} of ${n}</b> reached half of it (${money(P / 2)}). The middle one, ${mid.y0}–${mid.y1}, ended with ${money(mid.bal)}, ${share(mid.bal / P)} of the promise.`;

  peek(`<b>${reached} of ${n}</b> stretches reached ${shortMoney(P)}`);

  // ---------- chart: a bar per stretch, in the order picked, against the promise, half of it, 12% a year and what went in
  const name = s.name.split(",")[0], byYear = state.sort === "year", order = byYear ? ws : sorted;
  const lines = [
    { v: P, title: `The promise, ${promName()}`, sub: `${money(P)} · ${reached} of ${n} got there`, stroke: INK, w: 1.75, dash: "6 4", bold: true },
    { v: P / 2, title: "Half wrong", sub: `${money(P / 2)} · ${n - half} of ${n} fell below`, stroke: MISS, w: 1.75, dash: "6 4", bold: true },
    { v: yearly12(), title: "12% a year", sub: money(yearly12()), stroke: FAINT, w: 1, dash: "3 3", skip: yearly() },
    { v: putIn(), title: "Put in", sub: money(putIn()), stroke: FAINT, w: 1, dash: "2 3" },
  ].filter((l) => !l.skip);
  document.getElementById("chart-title").textContent = `Every ${state.total}-year stretch of ${name}, ${money(state.amt)} ${per()} for ${years(state.pay)}, ${byYear ? "by the year it ended" : "from least money to most"}`;
  const rows = order.map((o, i) => ({ i, x1: i, x2: i + 1, cx: i + 0.5, bal: o.bal, c: color(o.bal / P), o }));
  const top = Math.max(P, sorted[n - 1].bal) * 1.06, HT = 340;
  const Q = QUOTES[state.q], bookAt = byYear && Q.year >= ws[0].y1 && Q.year <= ws[n - 1].y1 ? Q.year - ws[0].y1 + 0.5 : null;
  const legendNote = (wide) => `Each bar is one stretch, shaded by its share of the promise: blue at or above it, red below. ` +
    (wide ? "Dashed lines mark the promise and half of it; fainter ones, " + (yearly() ? "" : "12% a year and ") + "what went in." :
      lines.map((l) => `${l.title}: ${l.sub}`).join(". ") + ".");
  chart(plot, (width) => {
    const M = margin(width), wide = M.right > 100, y = pixels(HT, M, top), bw = (width - M.left - M.right) / n;
    document.getElementById("chart-note").textContent = legendNote(wide);
    // the middle one, labeled above its bar, moved up past any reference line it would sit on
    let my = y(mid.bal) - 8;
    [P, P / 2, ...(yearly() ? [] : [yearly12()])].map(y).sort((a, b) => b - a).forEach((ry) => { if (ry > my - 13 && ry < my + 4) my = ry - 5; });
    const midRow = rows.find((r) => r.o === mid), pickRow = rows.find((r) => r.o.y0 === state.pick);
    const every = n > 30 ? 10 : n > 12 ? 5 : 1;
    const ticks = byYear ? rows.filter((r) => r.o.y1 % every === 0).map((r) => r.cx) : [];
    // sorted by balance, the two ends are named under the axis, flush with the plot’s edges
    const ends = !byYear && wide ? [{ x: 0, t: `${sorted[0].y0}–${sorted[0].y1}: the least`, a: "start" }, { x: n, t: `${sorted[n - 1].y0}–${sorted[n - 1].y1}: the most`, a: "end" }] : [];
    const shown = lines.filter((l) => y(0) - y(l.v) > 4);
    return defineChart({
      marks: [
        rect(rows, { id: "stretches", x1: "x1", x2: "x2", y1: () => 0, y2: "bal", key: "i", inset: bw > 6 ? 0.5 : 0.2, color: "c" }),
        // the middle stretch, outlined
        decorative(rect([midRow], { id: "middle", x1: "x1", x2: "x2", y1: () => 0, y2: "bal", key: "i", inset: bw > 6 ? 0.5 : 0.2, fill: "none", stroke: INK, strokeWidth: 1.5 })),
        // the picked stretch: a caret above its bar
        ...(pickRow ? [decorative(text([pickRow], { id: "picked", x: "cx", y: "bal", text: () => "▼", key: "i", anchor: "middle", dy: -6, fontSize: 12, fill: INK }))] : []),
        ...shown.map((l, k) => decorative(ruleY([l.v], { id: `goal-${k}`, stroke: l.stroke, strokeWidth: l.w, strokeDasharray: l.dash }))),
        ...(wide ? sideLabels(shown.map((l) => ({ ...l, color: l.stroke === FAINT ? undefined : l.stroke === MISS ? MISS : INK })), n, y) : []),
        decorative(text([{ x: midRow.cx, y: mid.bal, t: `Middle: ${money(mid.bal)}` }], { id: "mid-label", x: "x", y: "y", text: "t", key: "t", anchor: "middle", dy: my - y(mid.bal), fontSize: 12, fontWeight: 600, fill: INK, stroke: "var(--surface-raised)", strokeWidth: 4, paintOrder: "stroke" })),
        // the book’s year, labeled on whichever side has room
        ...ends.map((e, k) => decorative(text([{ x: e.x, y: 0, t: e.t }], { id: `end-${k}`, x: "x", y: "y", text: "t", key: "t", anchor: e.a, dy: 18, fontSize: 12, fill: FAINT }))),
        ...(bookAt != null ? refLine(bookAt, { axis: "x", label: `${Q.book}, ${Q.year}`, at: top, ...(bookAt > n - 240 / bw ? { anchor: "end", dx: -5 } : { dx: 5 }), dy: -10 }) : []),
      ],
      scales: {
        x: { scale: scaleLinear().domain([0, n]), axis: { label: byYear ? "Year the stretch ended" : wide ? undefined : `${sorted[0].y0}–${sorted[0].y1}: the least · ${sorted[n - 1].y0}–${sorted[n - 1].y1}: the most`, ticks: { values: ticks, format: (v) => String(rows[Math.floor(v)].o.y1) } } },
        y: yAxis(top),
      },
      color: { domain: [...new Set(rows.map((r) => r.c))], range: [...new Set(rows.map((r) => r.c))] },
      margin: M, theme, focus: "nearest-x",
      tooltip: tipRows((r) => {
        const o = r.o;
        return {
          title: `${name}, ${o.y0}–${o.y1}${o === mid ? " (the middle stretch)" : ""}`,
          rows: [["Ended with", money(o.bal)], ["The promise", money(P)], ["Share of the promise", share(o.bal / P)], ["Put in", money(putIn())],
            ["Years averaged", `${pct(o.avg)} a year`], ["Years grew", `${pct(o.cagr)} a year`]],
        };
      }),
    });
  }, {
    height: HT,
    label: `Every ${state.total}-year stretch of ${name}: the ending balance of ${money(state.amt)} ${per()} for ${years(state.pay)}, against the promised ${money(P)} and half of it`,
    onPick: (r) => { state.pick = state.pick === r.o.y0 ? null : r.o.y0; render(); if (state.pick != null) document.getElementById("pick-fig").scrollIntoView({ block: "nearest", behavior: "smooth" }); },
  });
  figureData(document.getElementById("chart-fig"), ws, [
    { key: (o) => `${o.y0}–${o.y1}`, label: "Stretch" },
    { key: "bal", label: "Ended with", numeric: true, format: money },
    { key: (o) => o.bal / P, label: "Share of the promise", numeric: true, format: share },
    { key: "avg", label: "Years averaged", numeric: true, format: (v) => pct(v) },
    { key: "cagr", label: "Years grew", numeric: true, format: (v) => pct(v) },
  ], {
    caption: `${money(state.amt)} ${per()} for ${years(state.pay)}, every ${state.total}-year stretch of ${name}; the promise is ${money(P)}`,
    name: `every-time-${state.freq}-${state.amt}-${state.pay}-${state.total}-${s.key}`,
    csv: ws.map((o) => ({ first_year: o.y0, last_year: o.y1, deposit: state.amt, every: state.freq, years_paying: state.pay, put_in: Math.round(putIn()), balance: Math.round(o.bal), promise: Math.round(P), yearly_average: +o.avg.toFixed(5), yearly_growth: +o.cagr.toFixed(5) })),
  });

  // ---------- the spread, in a table
  const row = (label, sub, v, o, cls = "") => ({ label, sub: o ? `${o.y0}–${o.y1}` : sub, v, cls });
  const trows = [
    row("The promise", yearly() ? "12% every year" : "1% every month", P, null, "promise"),
    ...(yearly() ? [] : [row("12% a year", "about 0.95% a month", yearly12())]),
    row("Best", null, sorted[n - 1].bal, sorted[n - 1]),
  ];
  if (n >= 10) trows.push(row("1 in 10 did better than", null, at(0.9).bal), row("1 in 4 did better than", null, at(0.75).bal));
  trows.push(row("Middle", null, mid.bal, mid));
  if (n >= 10) trows.push(row("1 in 4 did worse than", null, at(0.25).bal), row("1 in 10 did worse than", null, at(0.1).bal));
  trows.push(row("Worst", null, sorted[0].bal, sorted[0]), row("Put in", "no growth at all", putIn()));
  dist.update(trows, {
    columns: [
      { key: "label", label: "", rowHeader: true, sort: false, cell: (r) => (r.cls ? `<b>${r.label}</b>` : r.label) + (r.sub ? `<span class="bb-subline">${r.sub}</span>` : "") },
      { key: "v", label: "Ending balance", numeric: true, sort: false, format: (v, r) => (r.cls ? `<b>${money(v)}</b>` : money(v)) },
      { key: "share", label: "Share of the promise", numeric: true, sort: false, value: (r) => r.v / P, format: (v, r) => (r.cls ? `<b>${share(v)}</b>` : share(v)) },
    ],
  });
}

// ---------- one picked stretch, month by month
let CUR = null;
const pickPlot = document.getElementById("pick-chart");
function drawPick() {
  const box = [document.getElementById("pick-cap"), document.getElementById("pick-fig")], hint = document.getElementById("pick-hint");
  const o = CUR && CUR.ws.find((w) => w.y0 === state.pick);
  if (!o) { state.pick = null; box.forEach((e) => (e.hidden = true)); hint.hidden = !CUR; chart(pickPlot, null); return; }
  box.forEach((e) => (e.hidden = false)); hint.hidden = true;
  const { s, P } = CUR, pts = path(s, o.y0 - s.first), N = pts.length - 1, last = pts[N], name = s.name.split(",")[0];
  const lastDep = o.y0 + state.pay - 1, stop = pts[12 * state.pay], lastAt = yearly() ? 12 * (state.pay - 1) : 12 * state.pay;
  document.getElementById("pick-cap").innerHTML =
    `<b>${name}, ${o.y0}–${o.y1}.</b> ${money(state.amt)} ${per()} for ${years(state.pay)} ended with <b>${money(o.bal)}</b>, ${share(o.bal / P)} of the promised ${money(P)}. ` +
    (state.pay < state.total ? `At the end of ${lastDep}, the last year money went in, it held ${money(stop.bal)}, against ${money(stop.prom)} at ${promName()}. ` : "") +
    `Its years <em>averaged</em> ${pct(o.avg)} and <em>grew</em> ${pct(o.cagr)} a year. <button class="bb-btn bb-btn--quiet bb-btn--sm" type="button" id="pick-close">Close</button>`;
  document.getElementById("pick-close").addEventListener("click", () => { state.pick = null; render(); });
  document.getElementById("pick-title").textContent = `${name}, ${o.y0}–${o.y1}: ${money(state.amt)} ${per()} for ${years(state.pay)}, month by month`;

  const hitColor = o.bal >= P ? HIT : MISS;
  const labels = [
    { v: last.prom, title: `The promise, ${promName()}`, sub: money(last.prom), bold: true },
    ...(yearly() ? [] : [{ v: last.y12, title: "12% a year", sub: money(last.y12) }]),
    { v: last.bal, title: "What it actually held", sub: `${money(last.bal)} · ${share(last.bal / P)}`, bold: true, color: hitColor },
    { v: last.put, title: "Put in", sub: money(last.put) },
  ];
  const pickNote = (wide) => `The solid line is what the money held, ${o.bal >= P ? "blue: it reached" : "red: it fell short of"} the promise. Dashed: the promise, ${promName()}` +
    (yearly() ? "" : "; finer dashes, 12% a year") + "; dotted, what went in." + (wide ? "" : " At the end: " + labels.map((l) => `${l.title}, ${l.sub}`).join("; ") + ".");
  const m = pts.map((p, i) => ({ i, ...p }));
  // the hover points: each year’s December
  const ends = Array.from({ length: state.total }, (_, yi) => ({ yi, i: 12 * (yi + 1), ...pts[12 * (yi + 1)] }));
  const top = Math.max(last.prom, ...pts.map((p) => p.bal)) * 1.06, HT = 320;
  const every = state.total > 30 ? 10 : state.total > 12 ? 5 : 1;
  const ticks = []; for (let Y = o.y0; Y <= o.y1; Y++) if (Y === o.y0 || (Y % every === 0 && Y - o.y0 >= Math.max(2, every / 2))) ticks.push(12 * (Y - o.y0));
  const line = (key, id, stroke, strokeWidth, dash) => decorative(lineY(m, { id, x: "i", y: key, stroke, strokeWidth, ...(dash ? { strokeDasharray: dash } : {}) }));
  chart(pickPlot, (width) => {
    const M = margin(width), y = pixels(HT, M, top);
    document.getElementById("pick-note").textContent = pickNote(M.right > 100);
    return defineChart({
      marks: [
        line("put", "put", FAINT, 1, "2 3"),
        ...(yearly() ? [] : [line("y12", "y12", FAINT, 1, "3 3")]),
        line("prom", "prom", INK, 1.75, "6 4"),
        line("bal", "bal", hitColor, 2.5),
        // the last deposit, when money stops going in before the end
        ...(state.pay < state.total ? refLine(lastAt, { axis: "x", label: `Last deposit, ${yearly() ? "Jan" : "Dec"} ${lastDep}`, at: top, dy: -10, dx: 5 }) : []),
        ...(M.right > 100 ? sideLabels(labels, N, y) : []),
        crosshair({ x: true, y: false }),
        dot(ends, { id: "years", x: "i", y: "bal", key: "yi", r: 4, fill: hitColor, fillOpacity: 0, strokeOpacity: 0 }),
      ],
      scales: {
        x: { scale: scaleLinear().domain([0, N]), axis: { label: M.right > 100 ? `Each month, from the first deposit in January ${o.y0} to the end of December ${o.y1}` : `Each month, January ${o.y0} to December ${o.y1}`, ticks: { values: ticks, format: (v) => String(o.y0 + v / 12) } } },
        y: yAxis(top),
      },
      margin: M, theme, focus: "nearest-x",
      tooltip: tipRows((p) => ({
        title: `End of ${o.y0 + p.yi} (year ${p.yi + 1} of ${state.total})`,
        rows: [["That year’s return", pct(s.r[o.y0 - s.first + p.yi])], ["Held", money(p.bal), hitColor], [`At ${promName()}`, money(p.prom)], ["Share of that", share(p.bal / p.prom)],
          yearly() ? null : ["At 12% a year", money(p.y12)], ["Put in so far", money(p.put)]],
      })),
    });
  }, { height: HT, label: `${name}, ${o.y0}–${o.y1}, month by month: what the money held, what ${promName()}${yearly() ? "" : " and 12% a year"} would hold, and what went in` });
  figureData(document.getElementById("pick-fig"), ends, [
    { key: (p) => String(o.y0 + p.yi), label: "Year" },
    { key: (p) => s.r[o.y0 - s.first + p.yi], label: "Return", numeric: true, format: (v) => pct(v) },
    { key: "bal", label: "Held at the end", numeric: true, format: money },
    { key: "prom", label: `At ${promName()}`, numeric: true, format: money },
    ...(yearly() ? [] : [{ key: "y12", label: "At 12% a year", numeric: true, format: money }]),
    { key: "put", label: "Put in so far", numeric: true, format: money },
  ], {
    caption: `${name}, ${o.y0}–${o.y1}: ${money(state.amt)} ${per()} for ${years(state.pay)}, at the end of each year`,
    name: `every-time-${o.y0}-${o.y1}-${state.freq}-${state.amt}-${state.pay}`,
    csv: m.map((p) => ({ month: p.i, year: o.y0 + Math.floor(Math.max(0, p.i - 1) / 12), held: +p.bal.toFixed(2), promise: +p.prom.toFixed(2), at_12_a_year: +p.y12.toFixed(2), put_in: p.put })),
  });
}

// ---------- state, inputs and the address
const inputs = { amt: document.getElementById("in-amt"), pay: document.getElementById("in-pay"), total: document.getElementById("in-total") };
const clampTo = (k, v) => Math.round(clampField(inputs[k], v));
const peek = peekBar(document.getElementById("h-real")), seriesSel = document.getElementById("series");
// putting money in can’t run past the end, so whichever was changed pulls the other along. While a number is being
// typed, each keystroke starts again from the plan as it was before the edit: typing 40 passes through 4 on the way,
// and the 4 must not leave the other field cut down to 4.
let before = null;
const PLAN = ["amt", "pay", "total"];
const snapshot = () => { before = Object.fromEntries(PLAN.map((k) => [k, state[k]])); };
function setFrom(k, raw) {
  if (before) Object.assign(state, before);
  const v = parseNumber(raw); if (!Number.isFinite(v)) return false;
  state[k] = clampTo(k, v);
  if (k === "pay" && state.pay > state.total) state.total = state.pay;
  if (k === "total" && state.total < state.pay) state.pay = state.total;
  return true;
}
function render() {
  readPalette(); drawPromise(); drawReal(); drawPick();
  const p = new URLSearchParams();
  for (const k of ["q", "freq", "amt", "pay", "total", "s", "sort", "pick"]) if (state[k] !== DEF[k]) p.set(k, state[k]);
  history.replaceState(null, "", p.toString() ? "#" + p : location.pathname);
}
const syncInputs = (skip) => { for (const k in inputs) if (k !== skip) showField(inputs[k], state[k]); };

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  before = null;
  Object.assign(state, DEF);
  for (const k of PLAN) if (p.has(k)) setFrom(k, p.get(k));
  if (SERIES.some((s) => s.key === p.get("s"))) state.s = p.get("s");
  if (Object.hasOwn(QUOTES, p.get("q") || "")) state.q = p.get("q");
  if (p.get("freq") === "year") state.freq = "year";
  if (p.get("sort") === "growth") state.sort = "growth";
  if (/^\d{4}$/.test(p.get("pick") || "")) state.pick = +p.get("pick");
  snapshot(); syncInputs();
}
readHash();
// a shared link opened while the page is already up changes only the hash
window.addEventListener("hashchange", () => { readHash(); render(); });

for (const k in inputs) {
  inputs[k].addEventListener("focus", snapshot);
  inputs[k].addEventListener("input", () => { setFrom(k, inputs[k].value); syncInputs(k); render(); });
  inputs[k].addEventListener("change", () => { syncInputs(); snapshot(); }); // the edit is finished
  if (isMoney(inputs[k])) stepMoney(inputs[k], () => state[k], (v) => { state[k] = v; snapshot(); render(); });
}
seriesSel.innerHTML = SERIES.map((s) => `<option value="${s.key}">${s.name}</option>`).join("");
seriesSel.addEventListener("change", () => { state.s = seriesSel.value; render(); });
document.getElementById("reset").addEventListener("click", () => { Object.assign(state, DEF, { q: state.q }, QUOTES[state.q].plan); syncInputs(); snapshot(); render(); });
copyLink(document.getElementById("copy"));
const segs = {
  freq: segmented(document.getElementById("freq"), { onChange: (v) => { state.freq = v; render(); } }),
  sort: segmented(document.getElementById("sort"), { onChange: (v) => { state.sort = v; render(); } }),
};
window.addEventListener("themechange", render);
render();
