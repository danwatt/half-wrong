// "Was it really 8%?" — returns minus inflation over every real 20, 25, 30 and 40-year stretch, placed at the
// year it ended (so the book's date splits what a reader could have known from what came after), against the
// book's 12% − 4% = 8%. Two measures:
//   avg:  the book's way, the simple average of each year's return minus the simple average of each year's inflation
//   grew: what the money actually grew at after inflation, (growth ÷ price rise) ^ (1/years) − 1
// Hover shows how a retirement over the same years did: $500,000, $40,000 the first year paid at the end of each
// month, raised each January by the past year's inflation (the same model as "What actually happened").
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: lineChart (TanStack Charts) with span() for the stretches that ended before the book,
// refLine() for the 8% and the books, stats() for the tiles, segmented() for the switches, figureData() for the data,
// table() with a section for each length for the summary table.
import { ruleX, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { legend, story } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, refLine, span, tipRows, valueAxis, zeroLine } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
const Y0 = 1926, LAST = H.last, BOOK = 2003 + 8.5 / 12, FIRST_BOOK = 1992, TARGET = 0.08, START = 5e5;
const infl = (y) => H.infl[y - H.first];
const SERIES = [
  { key: "sp", name: "S&P 500 index", first: Y0, r: (y) => H.stocks[y - H.first] },
  { key: "vf", name: "VFINX", first: F.first, r: (y) => F.compare.SP[y - F.first] },
  { key: "four", name: "Four funds", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
];
// the site's colors for these three: the four funds azure, the S&P 500 index deep gold, VFINX teal
const COLOR = { four: "var(--chart-1)", sp: "var(--chart-2)", vf: "var(--chart-3)" };
const state = { measure: "avg", len: 30 };
const $ = (s) => document.querySelector(s);
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
const LABEL = { kept: "Kept up with inflation", shrank: "Lasted, but shrank", out: "Ran out of money" };

// one stretch: its averages, its growth after inflation, and how a retirement over those years did
function stretch(s, st, len) {
  let ar = 0, ai = 0, gr = 1, gi = 1;
  for (let y = st; y < st + len; y++) { ar += s.r(y); ai += infl(y); gr *= 1 + s.r(y); gi *= 1 + infl(y); }
  let B = START, W = 0.08 * START, P = 1, gone = null;
  for (let y = st; y < st + len && !gone; y++) {
    const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
    for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) { gone = y; break; } B -= W / 12; }
    if (gone) break;
    P *= 1 + infl(y); W *= 1 + infl(y);
  }
  return { s, st, end: st + len - 1, avgR: ar / len, avgI: ai / len, avg: (ar - ai) / len, grew: Math.pow(gr / gi, 1 / len) - 1, gone, outcome: gone ? "out" : B / P >= START ? "kept" : "shrank" };
}
const list = (s, len) => { const out = []; for (let st = s.first; st + len - 1 <= LAST; st++) out.push(stretch(s, st, len)); return out; };
const median = (a) => { const v = [...a].sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };

legend($("#sp-legend"), [...SERIES.map((s) => ({ label: s.name, color: COLOR[s.key], shape: "line" })), { label: "Ended before the book came out", color: story.band, shape: "band" }]);
const segs = {
  measure: segmented($("#sp-measure"), { onChange: (v) => { state.measure = v; draw(); } }),
  len: segmented($("#sp-len"), { onChange: (v) => { state.len = +v; draw(); } }),
};

// x is the stretch's last year, so a point at 2002 ended in December 2002. A book's line sits between the last
// stretch that had ended when it came out and the first that hadn't: Sept 2003 at 2002 + 8.5/12, and Financial
// Peace (month unknown) halfway through 1991–1992.
const AT = { book: BOOK - 1, first: FIRST_BOOK - 0.5 };
// the books: dashed ink rules, each labeled to the left of its line, a row apart
function books(firstEnd, wide, top) {
  return [[AT.first, wide ? "Financial Peace, 1992" : "1992", -8, true], [AT.book, wide ? "The Total Money Makeover, Sept 2003" : "Sept 2003", -22, false]]
    .filter(([yr]) => yr >= firstEnd).flatMap(([yr, label, dy, faint], k) => [
      decorative(ruleX([yr], { id: `sp-book-${k}`, stroke: "var(--ink)", strokeWidth: faint ? 1.25 : 1.75, strokeDasharray: "4 3", strokeOpacity: faint ? 0.55 : 1 })),
      decorative(text([{ x: yr, y: top, label }], { id: `sp-book-${k}-label`, x: "x", y: "y", text: "label", key: "label", anchor: "end", dx: -6, dy, fontSize: 11.5, fontWeight: 700, fill: faint ? "var(--ink-muted)" : "var(--ink)" })),
    ]);
}

const spTable = table($("#sp-table"), {
  columns: [
    { key: "series", label: "Invested in", value: (r) => r.s.name, text: true, rowHeader: true },
    { key: "n", label: "Stretches", value: (r) => r.rows.length },
    { key: "avgHit", label: "8% or more", value: (r) => r.rows.filter((x) => x.avg >= TARGET).length },
    { key: "avgMid", label: "Middle", value: (r) => median(r.rows.map((x) => x.avg)), format: (v) => pct(v) },
    { key: "grewHit", label: "8% or more", value: (r) => r.rows.filter((x) => x.grew >= TARGET).length },
    { key: "grewMid", label: "Middle", value: (r) => median(r.rows.map((x) => x.grew)), format: (v) => pct(v) },
  ],
  groups: [{ span: 2 }, { label: "Averaged over inflation", span: 2 }, { label: "Grew over inflation", span: 2 }],
  sections: { by: (r) => r.len, label: (n) => `${n} years` },
  labels: false,
});
function draw() {
  const m = state.measure, len = state.len;
  segs.measure.set(m); segs.len.set(String(len));
  const data = SERIES.map((s) => ({ s, rows: list(s, len) }));

  // ---------- tiles: how many stretches reached 8%, and the middle one
  stats($("#sp-tiles"), data.map(({ s, rows }) => {
    const hit = rows.filter((r) => r[m] >= TARGET).length;
    return { label: `${s.name}: ${len}-year stretches that ${m === "avg" ? "averaged" : "grew"} 8% or more over inflation`, value: `${hit} of ${rows.length}`,
      compare: `The middle one: ${pct(median(rows.map((r) => r[m])))} a year.` };
  }));
  $("#sp-title").textContent = `Returns minus inflation, ${m === "avg" ? "averaged the book's way" : "what the money grew at"}, every ${len}-year stretch`;

  // ---------- chart
  const firstEnd = Y0 + len - 1;
  const all = data.flatMap((d) => d.rows.map((r) => r[m]));
  const lo = Math.min(0, Math.floor(Math.min(...all) / 0.02) * 0.02), hi = Math.max(0.12, Math.ceil(Math.max(...all) / 0.02) * 0.02);
  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += 0.02) ticks.push(v);
  // stretches that had ended by the time the book came out: the ones ending by 2002, left of the book's line
  const rows = data.flatMap(({ s, rows }) => rows.map((r) => ({ name: s.name, st: r.st, end: r.end, v: r[m] })));
  const decades = [];
  for (let y = Math.ceil(firstEnd / 10) * 10; y <= LAST; y += 10) decades.push(y);

  chart($("#spread"), (width) => {
    const wide = width >= 640;
    $("#sp-note").textContent = `Placed at the year each stretch ended.${wide ? "" : " Dashed lines mark the books, by year; the solid line is the book’s 8%."}`;
    return lineChart(rows, {
      x: "end", y: "v", z: "name", crosshair: true,
      color: { domain: SERIES.map((s) => s.name), range: SERIES.map((s) => COLOR[s.key]) },
      before: [...(AT.book > firstEnd ? span(firstEnd, AT.book, { y: [lo, hi], label: "Ended before the book came out", labelAt: hi }) : []), ...(lo < 0 ? zeroLine() : [])],
      after: [...refLine(TARGET, { label: wide ? "The book’s 8%" : undefined, at: LAST, dx: 6, dy: 4, strong: true }), ...books(firstEnd, wide, hi)],
      xAxis: valueAxis({ domain: [firstEnd, LAST], nice: false, grid: false, values: decades, format: String, label: "Year the stretch ended" }),
      yAxis: valueAxis({ domain: [lo, hi], nice: false, values: ticks, format: (v) => pct(v, 0) }),
      margin: { top: 34, right: wide ? 110 : 16, left: 48, bottom: 44 },
      tip: tipRows((d) => {
        const end = d.end, st = end - len + 1;
        const here = data.map(({ rows }) => rows.find((r) => r.end === end)).filter(Boolean);
        return {
          title: `${len} years ending ${end}, retired January ${st}`,
          rows: [
            "Averaged · grew, over inflation",
            ...here.map((r) => [r.s.name, `${pct(r.avg)} · ${pct(r.grew)}`, COLOR[r.s.key]]),
            "Retirement over the same years",
            ...here.map((r) => [r.s.name, r.gone ? "Ran out in " + r.gone : LABEL[r.outcome]]),
            `Averaged: ${pct(here[0].avgI)} average inflation taken from each one's average return. Grew: what the money grew at after inflation.`,
          ],
        };
      }),
    });
  }, { height: 360 });

  const flat = data.flatMap(({ rows }) => rows);
  figureData($("#sp-fig"), flat, [
    { key: (r) => r.s.name, label: "Invested in" }, { key: (r) => `${r.st}–${r.end}`, label: "Years" },
    { key: "avg", label: "Averaged over inflation", numeric: true, format: (v) => pct(v) },
    { key: "grew", label: "Grew over inflation", numeric: true, format: (v) => pct(v) },
    { key: (r) => (r.gone ? "Ran out in " + r.gone : LABEL[r.outcome]), label: "Retirement" },
  ], {
    caption: `Returns minus inflation, every ${len}-year stretch`, name: `returns-minus-inflation-${len}y`,
    csv: flat.map((r) => ({ series: r.s.name, first_year: r.st, last_year: r.end, average_return: +r.avgR.toFixed(5), average_inflation: +r.avgI.toFixed(5), averaged: +r.avg.toFixed(5), grew: +r.grew.toFixed(5), retirement: r.outcome, ran_out: r.gone ?? "" })),
  });

  // ---------- table: every length, both measures, a section for each length
  spTable.update([20, 25, 30, 40].flatMap((n) => SERIES.map((s) => ({ len: n, s, rows: list(s, n) }))));
}
draw();
