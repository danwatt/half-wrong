// Funds' rate vs saver's rate: the four funds' yearly returns drawn twice, every year the same width (time-weighted)
// and every year as wide as the saver's average balance in it (money-weighted). Reads FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: rect bars (TanStack Charts) through chart(), refLine() for each rate, figureData() for
// the folded data and the PNG and CSV buttons, segmented() for the length and table() for every run.
import { defineChart, rect, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, refLine, tipRows, valueAxis, zeroLine } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const F = window.FUNDS, FOUR = ["AIVSX", "AGTHX", "CWGIX", "ANWPX"];
const R = {};
for (let y = F.first; y <= F.last; y++) R[y] = FOUR.reduce((s, t) => s + F.returns[t][y - F.first], 0) / FOUR.length;
const DEP = 625;
let N = 40;
const $ = (id) => document.getElementById(id);
const pct = (x) => (x < 0 ? "−" : "") + Math.abs(x * 100).toFixed(2) + "%";
const pct1 = (x) => (x >= 0 ? "+" : "−") + Math.abs(x * 100).toFixed(1) + "%";
const usd = (x) => (x < 0 ? "−$" : "$") + Math.round(Math.abs(x)).toLocaleString("en-US");
const kusd = (x) => (x >= 0 ? "+$" : "−$") + (Math.abs(x) >= 1e6 ? (Math.abs(x) / 1e6).toFixed(2) + "M" : Math.round(Math.abs(x) / 1000) + "K");
const yy = (y) => "’" + String(y).slice(2);

function fv(rate, n = N) {
  const mm = Math.pow(1 + rate, 1 / 12) - 1;
  let b = 0;
  for (let k = 0; k < n * 12; k++) b = (b + DEP) * (1 + mm);
  return b;
}
function model(start, reversed, n = N) {
  const years = Array.from({ length: n }, (_, i) => start + i);
  const order = reversed ? years.slice().reverse() : years;
  let B = 0;
  const rows = order.map((y, slot) => {
    const r = R[y], mm = Math.pow(1 + r, 1 / 12) - 1, B0 = B;
    let s = 0;
    for (let m = 0; m < 12; m++) { B += DEP; s += B; B *= 1 + mm; }
    return { y, slot, r, avg: s / 12, gain: B - B0 - DEP * 12 };
  });
  const twrr = Math.pow(rows.reduce((p, o) => p * (1 + o.r), 1), 1 / n) - 1;
  let lo = -0.5, hi = 0.6;
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (fv(mid, n) < B) lo = mid; else hi = mid; }
  return { rows, twrr, mwrr: (lo + hi) / 2, end: B, cagr: Math.pow(B / DEP, 1 / n) - 1, reversed };
}

let cur = null, picked = null;
// the rate is labelled in the right margin, past the bars; narrow screens leave it to the number above the chart
const margin = (width) => ({ top: 16, right: width >= 600 ? 128 : 12, bottom: 28, left: 48 });

// One chart: a bar per year from 0 to its return. weighted: each bar as wide as the average balance that year.
function definition(d, weighted) {
  return (width) => {
    const rs = d.rows.map((o) => o.r);
    const lo = Math.min(-0.1, Math.floor((Math.min(...rs) - 0.02) * 10) / 10);
    const hi = Math.max(0.1, Math.ceil((Math.max(...rs) + 0.02) * 10) / 10);
    const M = margin(width);
    let x = 0;
    const bars = d.rows.map((o) => { const w = weighted ? o.avg : 1, b = { ...o, x1: x, x2: x + w, cx: x + w / 2, w }; x += w; return b; });
    const total = x, px = (width - M.left - M.right) / total; // pixels per unit of width
    // Year labels: every bar wide enough, else every fifth year, skipping any that would overlap the last one.
    const ticks = [];
    let last = -Infinity;
    bars.forEach((b) => { const w = b.w * px, c = b.cx * px; if ((w >= 22 || (b.y % 5 === 0 && w >= 6)) && c - 12 > last) { ticks.push(b.cx); last = c + 12; } });
    const at = new Map(bars.map((b) => [b.cx, b.y]));
    const rate = weighted ? d.mwrr : d.twrr;
    const wide = bars.filter((b) => weighted && b.w * px >= 46);
    const gains = (sign) => decorative(text(wide.filter((b) => (b.r >= 0) === (sign > 0)), {
      id: `gain-${sign > 0 ? "up" : "down"}`, x: "cx", y: "r", text: (b) => kusd(b.gain), key: "y",
      anchor: "middle", dy: sign > 0 ? -6 : 14, fontSize: 11, fontWeight: 600, fill: "var(--ink)",
    }));
    return defineChart({
      marks: [
        ...zeroLine(),
        rect(bars, { id: "years", x1: "x1", x2: "x2", y1: () => 0, y2: "r", key: "y", inset: px > 6 ? 1 : 0, color: (b) => (b.r >= 0 ? "Gain" : "Loss") }),
        // the picked year, outlined
        decorative(rect(bars.filter((b) => b.y === picked), { id: "picked", x1: "x1", x2: "x2", y1: () => 0, y2: "r", key: "y", inset: px > 6 ? 1 : 0, fill: "none", stroke: "var(--chart-6)", strokeWidth: 3 })),
        gains(1), gains(-1),
        ...refLine(rate, { label: M.right > 100 ? `${pct(rate)}, ${weighted ? "saver's" : "funds'"} rate` : undefined, at: total, anchor: "start", dx: 6, dy: 4, strong: weighted }),
      ],
      scales: {
        x: { scale: scaleLinear().domain([0, total]), axis: { ticks: { values: ticks, format: (v) => yy(at.get(v)) } } },
        y: valueAxis({ domain: [lo, hi], nice: false, values: Array.from({ length: Math.round((hi - lo) * 10) + 1 }, (_, i) => Math.round(lo * 10 + i) / 10), format: (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.round(Math.abs(v * 100)) + "%" }),
      },
      color: { domain: ["Gain", "Loss"], range: ["var(--chart-1)", "var(--chart-5)"] },
      margin: M, theme,
      tooltip: tipRows((b) => ({
        title: `${b.y}${d.reversed ? `, year ${b.slot + 1} of saving` : ""}`,
        rows: [["Funds returned", pct1(b.r)], ["Average balance", usd(b.avg)], [b.gain >= 0 ? "Gained" : "Lost", usd(Math.abs(b.gain))]],
      })),
    });
  };
}

function drawCharts() {
  const n = cur.rows.length, from = cur.rows[0].y, to = cur.rows[n - 1].y;
  const span = cur.reversed ? `${from}–${to} in reverse` : `${from}–${to}`;
  const opts = (weighted) => ({ height: 260, onPick: (b) => pick(b.y), label: weighted
    ? `Yearly returns of the four funds, ${span}, each year as wide as the saver's average balance that year; saver's rate ${pct(cur.mwrr)}`
    : `Yearly returns of the four funds, ${span}, each year the same width; funds' rate ${pct(cur.twrr)}` });
  chart($("sr-funds"), definition(cur, false), opts(false));
  chart($("sr-saver"), definition(cur, true), opts(true));
}

function pick(year) {
  picked = year;
  const o = cur.rows.find((r) => r.y === year);
  $("sr-readout").innerHTML = `<span><b>${o.y}</b>${cur.reversed ? ` (year ${o.slot + 1} of saving)` : ""}: the funds returned <b>${pct1(o.r)}</b>. ` +
    `The saver had about <b>${usd(o.avg)}</b> in on average that year, so it ${o.gain >= 0 ? "gained" : "lost"} <b>${usd(Math.abs(o.gain))}</b>.</span>`;
  drawCharts();
}

function render() {
  const start = +$("sr-start").value, rev = $("sr-rev").checked;
  cur = model(start, rev);
  const fill = { years: N, months: N * 12, months1: N * 12 + 1, put: usd(N * 12 * DEP), rest: N * 12 - 1, restusd: usd((N * 12 - 1) * DEP) };
  document.querySelectorAll("[data-n]").forEach((e) => { e.textContent = fill[e.dataset.n]; });
  $("sr-twrr").textContent = pct(cur.twrr);
  $("sr-mwrr").textContent = pct(cur.mwrr);
  $("sr-balance").textContent = usd(cur.end);
  $("sr-cagr").textContent = pct(cur.cagr);
  const best = cur.rows.reduce((a, b) => (b.gain > a.gain ? b : a)), worst = cur.rows.reduce((a, b) => (b.gain < a.gain ? b : a));
  const g = (rs) => Math.pow(rs.reduce((p, o) => p * (1 + o.r), 1), 1 / rs.length) - 1;
  const d = (cur.mwrr - cur.twrr) * 100;
  $("sr-why").innerHTML = `The saver's rate is ${Math.abs(d).toFixed(2)} points ${d >= 0 ? "above" : "below"} the funds' rate, and the balance ends at ${usd(cur.end)}. ` +
    `The first five years, when there was little money in, grew ${pct1(g(cur.rows.slice(0, 5)))} a year. The last five, when most of it was in, grew ${pct1(g(cur.rows.slice(-5)))}. ` +
    `The best year in dollars was ${best.y}, at ${kusd(best.gain)}, and the worst was ${worst.y}, at ${kusd(worst.gain)}.` +
    (rev ? " Reversed, the funds' rate is unchanged; only the saver's rate moves." : "");
  const cols = [
    { key: "y", label: "Year" }, { key: "slot", label: "Year of saving", value: (o) => o.slot + 1 },
    { key: "r", label: "Funds' return", numeric: true, format: pct1 },
    { key: "avg", label: "Average balance", numeric: true, format: usd },
    { key: "gain", label: "Gained or lost", numeric: true, format: usd },
  ];
  const name = `saver-rate-${N}y-${start}${rev ? "-reversed" : ""}`;
  figureData($("sr-funds-fig"), cur.rows, cols.slice(0, 3), { caption: `Yearly returns, ${N} years from ${start}${rev ? ", reversed" : ""}`, name });
  figureData($("sr-saver-fig"), cur.rows, cols, { caption: `$625 a month, ${N} years from ${start}${rev ? ", reversed" : ""}`, name });
  tables.forEach((t) => t.redraw());
  pick(picked && cur.rows.some((r) => r.y === picked) ? picked : worst.y);
}

function starts(keep) {
  const sel = $("sr-start"), last = F.last - N + 1;
  sel.replaceChildren();
  for (let s = F.first; s <= last; s++) {
    const o = document.createElement("option");
    o.value = s; o.textContent = `${s} (to ${s + N - 1})`;
    sel.appendChild(o);
  }
  sel.value = Math.min(keep, last);
}

// Every run of each length, in a table per length; picking a row loads it into the charts.
const BOOK = 0.12, hit = (x) => x >= BOOK - 5e-5; // 12.00% as shown counts
const tables = [40, 30, 20].map((n) => {
  const runs = [];
  for (let s = F.first; s + n - 1 <= F.last; s++) runs.push({ s, n, ...model(s, false, n) });
  // "Half wrong": the steady yearly rate that ends at half of steady 12%'s balance
  const half = { end: fv(BOOK, n) / 2 };
  { let lo = 0, hi = BOOK; for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (fv(mid, n) < half.end) lo = mid; else hi = mid; } half.rate = (lo + hi) / 2; }
  const tw = runs.filter((r) => hit(r.twrr)).length, mw = runs.filter((r) => hit(r.mwrr)).length;
  const box = document.createElement("div");
  box.innerHTML = `<h3>${n} years<small>${runs.length} runs</small></h3><p>Reached 12%: funds' rate in ${tw} of ${runs.length}, saver's rate in ${mw}.</p><div class="bb-table-wrap"></div>`;
  $("sr-all").appendChild(box);
  const rate = (key, label, sub) => ({ key, label: `${label}<span class="bb-subline">${sub}</span>`, numeric: true, sort: false, format: pct, cls: (v) => (hit(v) ? "hit" : undefined) });
  const t = table(box.querySelector(".bb-table-wrap"), {
    className: "bb-table--nums bb-table--compact",
    columns: [
      { key: "s", label: "Years", text: true, rowHeader: true, sort: false, format: (s) => `${s}–${s + n - 1}` },
      rate("twrr", "Funds' rate", "TWRR"), rate("mwrr", "Saver's rate", "MWRR"),
      { key: "end", label: "Ending balance", numeric: true, sort: false, format: usd },
    ],
    rowId: (r) => r.s,
    onRow: (r) => {
      N = n; segLen.set(String(n)); starts(r.s);
      $("sr-rev").checked = false; picked = null; render();
      $("h-two").scrollIntoView({ behavior: "smooth", block: "start" });
    },
    highlight: (r) => cur && n === N && r.s === +$("sr-start").value,
    total: [
      { position: "bottom", cells: { s: "Steady 12%", twrr: "12.00%", mwrr: "12.00%", end: usd(fv(BOOK, n)) } },
      { position: "bottom", cells: { s: "Half wrong", twrr: pct(half.rate), mwrr: pct(half.rate), end: usd(half.end) } },
    ],
  });
  t.update(runs);
  return { redraw: () => t.update(runs) };
});

const segLen = segmented($("sr-len"), { onChange: (v) => { N = +v; starts(N === 20 ? 2000 : F.first); picked = null; render(); } });
segLen.set(String(N));
starts(F.first);
$("sr-start").addEventListener("change", () => { picked = null; render(); });
$("sr-rev").addEventListener("change", render);
render();
