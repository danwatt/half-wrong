// The Trinity Study, explained. Two parts:
//  1. #grid: how often the money lasted, by mix and first-year rate: the authors' published table (1999 follow-up,
//     inflation-adjusted, 1926–1997), or the same test rerun on Robert Shiller's monthly data (monthly.js).
//  2. #walk: one retirement, the way the 1999 follow-up kept the money. Each month the check comes out of the whole
//     pot and what is left is set back to the chosen stock/bond mix. Each year's months are added up to show which
//     side paid and which side got topped up.
// Drawn with Bluebonnet 1.2: table() with .bb-table--heat for the grid, floatingTip() for a cell's list; stats() tiles;
// stackedColumns() (TanStack Charts) through chart() for the balances, with the spending as a TanStack tickY across each
// year; figureData() for the year-by-year table and the PNG and CSV buttons; segmented() for the switches.
import { text, tickY } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, slots, stackedColumns, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { floatingTip, segmented, stats, table, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.MONTHLY, START = 1e6, YEARS = 30;
const money = (v) => (v < 0 ? "−" : "") + "$" + Math.round(Math.abs(v)).toLocaleString("en-US");
const k$ = (v) => (v < 0 ? "−" : "") + "$" + Math.round(Math.abs(v) / 1000).toLocaleString("en-US") + "K";
const short = (v) => (v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : k$(v));
const pct = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(1) + "%";
const mo = (arr, y, j) => arr[(y - H.first) * 12 + j];
const yearly = (arr, y) => { let g = 1; for (let j = 0; j < 12; j++) g *= 1 + mo(arr, y, j); return g - 1; };
const R = (y) => ({ s: yearly(H.stocks, y), b: yearly(H.bonds, y), i: H.infl[y - H.first] });
const COLOR = { stocks: "var(--chart-1)", bonds: "var(--chart-2)", spend: "var(--ink)" };

// ---------- the model, as in the 1999 paper: a check at the end of every month. Each month both sides grow by
// that month's own return (Shiller's monthly data; the rest of this site spreads each year evenly), the check (a twelfth of the
// year's spending) comes out, and what is left is set back to the mix. Spending starts at rate × $1,000,000 and is
// raised each January by the previous year's inflation. A retirement fails the first month the pot can't cover
// the full check. One row per year: the January 1 balances, and the year's twelve months summed.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function run(y0, mix, rate, years = YEARS) {
  let S = START * mix, B = START * (1 - mix), W = START * rate;
  const rows = [];
  for (let k = 0; k < years; k++) {
    const y = y0 + k;
    if (y > H.last) break;
    if (k) W *= 1 + R(y - 1).i;
    const r = R(y), check = W / 12;
    const row = { y, k, S, B, W, rs: r.s, rb: r.b, fromS: 0, fromB: 0, paid: 0 };
    rows.push(row);
    for (let j = 0; j < 12; j++) {
      S *= 1 + mo(H.stocks, y, j); B *= 1 + mo(H.bonds, y, j);
      const total = S + B;
      if (total < check - 1e-6) { Object.assign(row, { fail: true, month: j, paid: row.paid + total }); S = B = 0; break; }
      const left = total - check, S2 = left * mix, B2 = left - S2;
      row.fromS += S - S2; row.fromB += B - B2; row.paid += check;
      S = S2; B = B2;
    }
    row.Se = S; row.Be = B;
    if (row.fail) break;
  }
  const last = rows[rows.length - 1];
  return { rows, ok: !last.fail && rows.length === years, end: last.fail ? 0 : last.Se + last.Be };
}
window.TRINITY_RUN = run;

// ---------- 2. one retirement, year by year
const walk = (() => {
  const $ = (s) => document.querySelector(s);
  const state = { mix: "0.5", rate: "0.04", y0: "1966" };
  const sel = $("#walk-year");
  for (let y = 1926; y <= H.last - YEARS + 1; y++) sel.add(new Option(y, y));
  sel.value = state.y0;
  sel.addEventListener("change", () => { state.y0 = sel.value; draw(); });
  segmented($("#walk-mix"), { value: state.mix, onChange: (v) => { state.mix = v; draw(); } });
  segmented($("#walk-rate"), { value: state.rate, onChange: (v) => { state.rate = v; draw(); } });
  const fig = $("#walk-fig"), plot = $("#walk-plot");
  legend($("#walk-legend"), [
    { label: "Stocks on January 1", color: COLOR.stocks, shape: "square" },
    { label: "Bonds", color: COLOR.bonds, shape: "square" },
    { label: "Ten years’ worth of that year’s checks", color: COLOR.spend, shape: "line" },
  ]);
  let cur = null;

  // the chart: stocks stacked on bonds each January 1, a slot for each of the 30 years; spending × 10 as a tick across each year
  function definition(width) {
    const { rows, mix, y0 } = cur;
    const xs = Array.from({ length: YEARS }, (_, k) => y0 + k);
    const byYear = new Map(rows.map((r) => [r.y, r]));
    const tops = rows.map((r) => r.S + r.B), spend = rows.map((r) => r.W * 10);
    // $500K steps, at least to $1M; the axis also reaches the spending line, so it stays inside the plot
    const step = 500000, hi = Math.max(step * 2, Math.ceil(Math.max(...tops, ...spend) / step) * step);
    const series = [
      { key: "bonds", label: "Bonds", color: COLOR.bonds, values: xs.map((y) => byYear.get(y)?.B ?? null) },
      { key: "stocks", label: "Stocks", color: COLOR.stocks, values: xs.map((y) => byYear.get(y)?.S ?? null) },
    ];
    const fail = rows.filter((r) => r.fail).map((r) => ({ x: r.y, top: Math.max(...rows.slice(-3).map((q) => q.S + q.B)) })); // clear of the bars beside it
    const padding = 0.12;
    return stackedColumns(xs, series, {
      padding, radius: 0,
      bandAxis: slots(xs, { padding, axis: { ticks: { values: xs.filter((_, k) => k % 5 === 0), format: String } } }),
      valueAxis: valueAxis({ domain: [0, hi], nice: false, values: Array.from({ length: hi / step + 1 }, (_, i) => i * step),
        format: (v) => (v ? "$" + (v / 1e6).toFixed(1).replace(".0", "") + "M" : "$0") }),
      margin: { top: 18, right: 12, bottom: 30, left: width < 480 ? 44 : 56 },
      after: [
        decorative(tickY(rows.map((r) => ({ x: r.y, v: r.W * 10 })), { id: "spend", x: "x", y: "v", key: "x", span: 1, stroke: COLOR.spend, strokeWidth: 2.5 })),
        decorative(text(fail, { id: "ranout", x: "x", y: "top", text: () => "Ran out", key: "x", anchor: "middle", dy: -8, fontSize: 12, fontWeight: 600, fill: "var(--danger)" })),
      ],
      tip: tipRows((d) => {
        const r = byYear.get(d.x);
        if (!r) return null;
        return {
          title: `January 1, ${r.y}`,
          rows: [
            ["Stocks", money(r.S), COLOR.stocks], ["Bonds", money(r.B), COLOR.bonds],
            ["This year’s checks", `${money(r.W / 12)} a month`],
            mix > 0 && mix < 1 ? ["Years of spending in bonds", (r.B / r.W).toFixed(1)] : null,
            r.fail ? ["Ran out in", MONTHS[r.month]] : null,
          ],
        };
      }),
    });
  }

  function draw() {
    const mix = +state.mix, rate = +state.rate, y0 = +state.y0, res = run(y0, mix, rate), rows = res.rows;
    const last = rows[rows.length - 1], both = mix > 0 && mix < 1;
    const alone = { s: 0, b: 0 }; // full years one side paid by itself
    const shown = rows.map((r) => {
      let from = mix === 1 ? "Stocks" : mix === 0 ? "Bonds" : `Both: ${k$(r.fromS)} stocks, ${k$(r.fromB)} bonds`, refill = "";
      if (r.fail) from = `Ran out in ${MONTHS[r.month]}: paid ${money(r.paid)} of ${money(r.W)}`;
      else if (both && r.fromB <= 1e-6) { alone.s++; from = "Stocks"; if (-r.fromB > 1) refill = `${k$(-r.fromB)} into bonds`; }
      else if (both && r.fromS <= 1e-6) { alone.b++; from = "Bonds"; if (-r.fromS > 1) refill = `${k$(-r.fromS)} into stocks`; }
      return { ...r, from, refill: refill || null, by: both ? r.B / r.W : null };
    });
    const yearsOf = (n) => `${n} ${n === 1 ? "year" : "years"}`, low = Math.min(...shown.map((r) => r.by));
    stats($("#walk-tiles"), [
      { label: "How it ended", value: res.ok ? short(res.end) : `Ran out ${last.y}`, compare: res.ok ? `left after ${YEARS} years` : `${MONTHS[last.month]}, year ${rows.length} of ${YEARS}` },
      { label: "A year’s checks", value: money(START * rate), compare: `the first year, ${money(last.W)} in ${last.y}` },
      both && { label: "Paid by one side alone", value: yearsOf(alone.s + alone.b), compare: `stocks in ${alone.s}, bonds in ${alone.b}; both chipped in the rest` },
      both && { label: "Bonds would cover", value: `${shown[0].by.toFixed(1)} years`, compare: `of checks at the start, ${low.toFixed(1)} at the lowest` },
    ]);

    cur = { rows, mix, y0 };
    const mixShort = mix === 1 ? "all stocks" : mix === 0 ? "all bonds" : `${mix * 100}/${100 - mix * 100}`;
    chart(plot, definition, { height: 300, label: `Stock and bond balances each January 1 of a 30-year retirement from ${y0}, ${mixShort}, ${rate * 100}% the first year` });
    figureData(fig, shown, [
      { key: "y", label: "Year" },
      { key: "S", label: "Stocks, Jan 1", numeric: true, format: money },
      { key: "B", label: "Bonds, Jan 1", numeric: true, format: money },
      { key: "W", label: "Year’s checks", numeric: true, format: money },
      { key: "from", label: "Paid by" },
      ...(both ? [{ key: "refill", label: "Topped up" }, { key: "by", label: "Years of checks in bonds", numeric: true, format: (v) => v.toFixed(1) }] : []),
      { key: "rs", label: "Stocks’ return", numeric: true, format: pct },
      { key: "rb", label: "Bonds’ return", numeric: true, format: pct },
    ], { summary: "Show every year", caption: `Retiring January ${y0} with ${money(START)}, ${mixShort}, ${rate * 100}% the first year`, name: `trinity-${y0}-${mixShort.replace(/[ /]/g, "-")}-${rate * 100}pct` });
  }
  draw();
  return { draw };
})();

// ---------- 1. how often the money lasted. The study's view is Cooley, Hubbard & Walz (1999), Table 2, inflation-adjusted
// monthly withdrawals, 1926–1997: its 3% to 8% columns (it goes on to 12%). The other two run the model above.
(function grid() {
  const $ = (s) => document.querySelector(s);
  const RATES = [3, 4, 5, 6, 7, 8], NAMES = ["All stocks", "75/25", "50/50", "25/75", "All bonds"], MIXES = [1, 0.75, 0.5, 0.25, 0];
  const T2 = {
    20: [[100, 100, 91, 77, 66, 57], [100, 100, 94, 77, 66, 51], [100, 100, 92, 75, 55, 30], [100, 100, 89, 51, 28, 15], [100, 96, 57, 23, 15, 13]],
    25: [[100, 100, 85, 69, 56, 42], [100, 100, 85, 65, 50, 33], [100, 100, 79, 52, 31, 15], [100, 96, 48, 19, 17, 6], [100, 52, 19, 15, 10, 0]],
    30: [[100, 98, 81, 65, 56, 44], [100, 100, 86, 63, 47, 35], [100, 95, 70, 51, 19, 9], [100, 74, 26, 19, 7, 0], [79, 19, 16, 12, 0, 0]],
  };
  const NOTE = { 4: "the 4% rule", 8: "Ramsey" };
  const state = { view: "paper", n: "30" };
  const wrap = $("#grid"), tip = floatingTip();
  let fails = null; // [mix][rate]: the start years that ran out, for my reruns
  const box = table(wrap, {
    className: "bb-table--compact bb-table--heat",
    columns: [
      { key: "name", label: "Stocks / bonds", rowHeader: true, text: true },
      ...RATES.map((r, i) => ({ key: `c${r}`, label: `${r}%${NOTE[r] ? ` <small>${NOTE[r]}</small>` : ""}`, value: (row) => row.v[i], format: (v) => `${v}%`,
        attrs: (v) => ({ style: `--bb-heat:${(0.0065 * v).toFixed(3)}` }) })), // stops at .65, where the ordinary ink still reads in both themes
    ],
  });
  const done = new Map(); // each rerun is worked out once
  function rerun(lo, hi, n) {
    const key = [lo, hi, n].join();
    if (!done.has(key)) done.set(key, MIXES.map((m) => RATES.map((r) => { const f = []; for (let y = lo; y <= hi; y++) if (!run(y, m, r / 100, n).ok) f.push(y); return f; })));
    return done.get(key);
  }
  function draw() {
    const n = +state.n, paper = state.view === "paper";
    const lo = state.view === "all" ? H.first : 1926, end = state.view === "all" ? H.last : 1997, hi = end - n + 1, count = hi - lo + 1;
    fails = paper ? null : rerun(lo, hi, n);
    box.update(NAMES.map((name, i) => ({ name, v: paper ? T2[n][i] : fails[i].map((f) => Math.round((100 * (count - f.length)) / count)) })));
    $("#grid-count").textContent = `${count} overlapping ${n}-year retirements, starting each January from ${lo} to ${hi}. ` +
      (paper ? "These are the authors’ own numbers, with corporate bonds." : "10-year Treasuries for the bonds. Point at a cell to see which years ran out.");
  }
  wrap.addEventListener("pointermove", (e) => {
    const td = e.target.closest?.("td"), tr = td?.closest("tr[data-row]"), f = fails && tr && fails[+tr.dataset.row]?.[td.cellIndex - 1];
    if (!f) { tip.hide(); return; }
    tip.show(tipHTML(f.length ? { title: `Retired in these years and ran out (${f.length})`, lines: [f.join(", ")] } : { title: "None ran out" }), e.clientX, e.clientY);
  });
  wrap.addEventListener("pointerleave", () => tip.hide());
  segmented($("#grid-view"), { value: state.view, onChange: (v) => { state.view = v; draw(); } });
  segmented($("#grid-n"), { value: state.n, onChange: (v) => { state.n = v; draw(); } });
  draw();
})();

window.addEventListener("themechange", () => walk.draw());
