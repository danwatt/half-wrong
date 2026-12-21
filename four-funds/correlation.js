// Ramsey’s four funds: how closely each one has moved with the S&P 500 over time. Correlation of monthly total
// returns with VFINX (Vanguard 500 Index) over every rolling 3 or 5-year window, from monthly.js.
// Class A only (the other share classes hold the same portfolio, so they move the same way).
// Drawn with Bluebonnet 1.2: lineChart() with figureData(), table() for then and now, segmented() for the window.
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const M = window.MONTHLY, R = M.returns, N = R.VFINX.length;
const [FY, FM] = M.first.split("-").map(Number);
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const at = (i) => { const k = FY * 12 + FM - 1 + i; return { y: Math.floor(k / 12), m: (k % 12) + 1 }; };
const T = ["AIVSX", "AGTHX", "CWGIX", "ANWPX"];
const SERIES = [
  { key: "AIVSX", label: "Growth and income", sub: "AIVSX" },
  { key: "AGTHX", label: "Growth", sub: "AGTHX" },
  { key: "CWGIX", label: "International", sub: "CWGIX" },
  { key: "ANWPX", label: "Aggressive growth", sub: "ANWPX" },
  { key: "MIX", label: "Four-fund mix", sub: "25% each" },
];
const $ = (s) => document.querySelector(s);
const fix = (v) => v.toFixed(2);

// the mix: 25% in each fund every January, left to drift with each fund’s returns through the year
R.MIX = (() => {
  const out = [];
  let w = null;
  for (let i = 0; i < N; i++) {
    if (T.some((t) => R[t][i] == null)) { out.push(null); w = null; continue; }
    if (at(i).m === 1 || !w) w = T.map(() => 0.25);
    const total = w.reduce((a, b) => a + b, 0), grown = T.map((t, j) => w[j] * (1 + R[t][i]));
    out.push(grown.reduce((a, b) => a + b, 0) / total - 1);
    w = grown;
  }
  return out;
})();

function corr(a, b) {
  const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; }
  return sab / Math.sqrt(sa * sb);
}
// every window of `months` months that ends on a month end, for one series against VFINX
function rolling(key, months) {
  const out = [];
  for (let e = months - 1; e < N; e++) {
    const a = [], b = [];
    for (let i = e - months + 1; i <= e; i++) {
      if (R[key][i] == null || R.VFINX[i] == null) break;
      a.push(R[key][i]); b.push(R.VFINX[i]);
    }
    if (a.length < months) continue;
    const end = at(e), start = at(e - months + 1);
    out.push({ key, x: end.y + end.m / 12, end, start, r: corr(a, b) });
  }
  return out;
}
const span = (p) => `${MON[p.start.m - 1]} ${p.start.y} to ${MON[p.end.m - 1]} ${p.end.y}`;
const LAST = at(N - 1), THEN = 2005, NOW = LAST.m === 12 ? LAST.y : LAST.y - 1;

// the four funds match the outlines of their boxes at the top of the page (.ff-defs--four in index.html); the mix is teal
const colors = { domain: SERIES.map((s) => s.label), range: [1, 5, 6, 8, 3].map((n) => `var(--chart-${n})`) };
const colorOf = (k) => colors.range[colors.domain.indexOf(SERIES.find((s) => s.key === k).label)];
legend($("#corr-legend"), colors, { line: true });

const corrTable = table($("#corr-table"), { columns: [], className: "bb-table--nums bb-table--compact bb-table--nowrap", labels: false });
let months = 36;
function draw() {
  const yrs = months / 12, all = SERIES.flatMap((s) => rolling(s.key, months).map((p) => ({ ...p, name: s.label })));
  const dec = (key, y) => all.find((p) => p.key === key && p.end.y === y && p.end.m === 12);
  const first = Math.min(...all.map((p) => p.x)), last = Math.max(...all.map((p) => p.x));
  $("#corr-title").textContent = `Correlation with the S&P 500 index fund, every ${yrs}-year stretch of monthly returns`;
  $("#corr-note").textContent = `Each point is one ${yrs}-year stretch, placed at its last month. 1.0 would be lockstep with VFINX.`;
  const xTicks = [];
  for (let y = Math.ceil(first / 5) * 5; y <= last; y += 5) xTicks.push(y);
  chart($("#corr-plot"), (width) => lineChart(all, {
    x: "x", y: "r", z: "name", color: colors, crosshair: true, emphasis: "Four-fund mix",
    margin: { right: width >= 560 ? 24 : 12 },
    xAxis: valueAxis({ domain: [first, last], nice: false, grid: false, values: xTicks, format: String }),
    yAxis: valueAxis({ domain: [0.75, 1], nice: false, values: [0.75, 0.8, 0.85, 0.9, 0.95, 1], format: fix }),
    tip: tipRows((d, points) => ({
      title: `${yrs} years to ${MON[points[0].datum.end.m - 1]} ${points[0].datum.end.y}`,
      rows: points.map((p) => [p.datum.name, fix(p.datum.r), colorOf(p.datum.key)]),
    })),
  }), { height: 320, label: `Correlation of monthly returns with VFINX over every ${yrs}-year stretch` });
  figureData($("#corr-fig"), all, [
    { key: "name", label: "Fund" }, { key: (p) => span(p), label: "Months" }, { key: "r", label: "Correlation", numeric: true, format: fix },
  ], { caption: `Correlation of monthly returns with VFINX, every ${yrs}-year stretch`, name: `four-funds-correlation-${yrs}y`,
    csv: all.map((p) => ({ fund: p.key, first_month: `${p.start.y}-${String(p.start.m).padStart(2, "0")}`, last_month: `${p.end.y}-${String(p.end.m).padStart(2, "0")}`, correlation: +p.r.toFixed(4) })) });
  // then and now: the stretch ending December 2005, the latest one ending in December, and the lowest and highest
  corrTable.update(SERIES.map((s) => {
    const list = all.filter((p) => p.key === s.key);
    const lo = list.reduce((a, b) => (b.r < a.r ? b : a)), hi = list.reduce((a, b) => (b.r > a.r ? b : a));
    return { ...s, then: dec(s.key, THEN), now: dec(s.key, NOW), lo, hi };
  }), { columns: [
    { key: "label", label: "Fund", text: true, rowHeader: true, format: (v, s) => `${v}<span class="bb-subline">${s.sub}</span>` },
    { key: "then", label: `${THEN - yrs + 1}–${THEN}`, value: (s) => s.then?.r ?? null, format: fix },
    { key: "now", label: `${NOW - yrs + 1}–${NOW}`, value: (s) => s.now?.r ?? null, format: fix },
    { key: "lo", label: "Lowest", value: (s) => s.lo.r, format: (v, s) => `${fix(v)}<span class="bb-subline">${span(s.lo)}</span>` },
    { key: "hi", label: "Highest", value: (s) => s.hi.r, format: (v, s) => `${fix(v)}<span class="bb-subline">${span(s.hi)}</span>` },
  ], caption: `Correlation with VFINX over ${yrs} years of monthly returns, 20 years ago and now` });
  window.FF_CORR = { all, months };
}
segmented($("#corr-len"), { value: "36", onChange: (v) => { months = +v; draw(); } });
draw();
window.addEventListener("themechange", draw);
