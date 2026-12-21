// "Same years, different order": $100,000 over five years, two orders side by side, with nothing moving,
// $8,000 out each January, or $8,000 in. Used twice on the page: made-up years that average 12% (good years first
// against the same years backward), and two real five-year stretches of the S&P 500 from ../data.js.
// Drawn with Bluebonnet 1.2: lineChart (TanStack Charts) for the figure, table() for the year-by-year table,
// segmented() for the in/out switch, figureData() for the folded data table and the PNG and CSV buttons.
import { categorical, legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { fmt, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const START = 1e5, FLOW = 8000, YEARS = 5;
const money = (v) => fmt.money(Math.round(v), { compact: false });
const pct = (v) => fmt.change(v, { unit: "%", digits: 0, zero: "0%" });
const pct1 = (v) => fmt.pct(v, { digits: 1 });
const yearName = (y) => (y ? `Year ${y}` : "Start");

// one demo inside `box`: a .bb-seg of [data-value] buttons, .seq-note, a figure with its plot and legend, a table
function demo(box, cfg) {
  const $ = (s) => box.querySelector(s), ORDERS = cfg.orders, state = { flow: cfg.flow || "none" };
  const colors = categorical(ORDERS.map((o) => o.name));
  const color = (name) => colors.range[colors.domain.indexOf(name)];
  legend($(".bb-legend"), colors, { line: true });
  // the balance at the start and at the end of each year; money moves on January 1, then the year’s return
  const run = (o) => {
    const d = state.flow === "out" ? -FLOW : state.flow === "in" ? FLOW : 0, bal = [START];
    let B = START;
    o.r.forEach((r) => { B = (B + d) * (1 + r); bal.push(B); });
    return bal;
  };
  const figure = $(".bb-chart"), plot = $(".bb-chart__plot");
  const tbl = table($(".seq-table"), { columns: [], nullText: "", className: "bb-table--nums bb-table--compact" });

  function draw() {
    const bals = ORDERS.map(run);
    $(".seq-note").innerHTML = cfg.note(state.flow, bals.map((l) => l[YEARS]), money);

    // ---------- chart: one line per order, a dot at each year end, the name and end balance at the right
    const rows = ORDERS.flatMap((o, k) => bals[k].map((v, y) => ({ order: o.name, y, v, r: y ? o.r[y - 1] : null, year: o.years && y ? o.years[y - 1] : null })));
    const moved = state.flow === "none" ? null : `${money(FLOW)} ${state.flow === "out" ? "taken out" : "put in"} on January 1, then the year’s return`;
    const top = Math.ceil(Math.max(...rows.map((d) => d.v)) / 50000) * 50000;
    chart(plot, lineChart(rows, {
      x: "y", y: "v", z: "order", color: colors, points: true, crosshair: true,
      labels: { gap: top * 0.07, format: (d) => `${d.order}, ${fmt.money(d.v)}` }, margin: { right: 150 },
      xAxis: valueAxis({ domain: [0, YEARS], nice: false, grid: false, values: [0, 1, 2, 3, 4, 5], format: yearName }),
      yAxis: valueAxis({ domain: [0, top], label: "Balance", format: (v) => fmt.tick(v, { unit: "$" }) }),
      tip: tipRows((d, points) => ({
        title: d.y ? `End of year ${d.y}` : "Start",
        rows: [moved && d.y ? moved : null,
          ...points.map((p) => [(p.datum.year ?? p.datum.order) + (d.y ? ` (${pct(p.datum.r)})` : ""), money(p.datum.v), color(p.datum.order)])],
      })),
    }), { height: 320, label: cfg.label });
    figureData(figure, rows, [
      { key: "order", label: "Order" }, { key: (d) => yearName(d.y), label: "Year" },
      { key: "r", label: "Return", numeric: true, format: (v) => (v == null ? "" : pct(v)) },
      { key: "v", label: "Balance", numeric: true, format: money },
    ], { caption: cfg.label, name: cfg.name, csv: rows.map((d) => ({ order: d.order, year: d.y, calendar_year: d.year ?? "", return: d.r ?? "", balance: Math.round(d.v) })) });

    // ---------- table: each year’s return and the balance at its end, side by side, one group per order;
    // a stretch of real years gets its own Year column inside its group
    const real = ORDERS.some((o) => o.years);
    const columns = [{ key: "label", label: real ? "" : "Year", rowHeader: true, sort: false }];
    ORDERS.forEach((o, k) => {
      if (o.years) columns.push({ key: `yr${k}`, label: "Year", text: true, sort: false });
      columns.push({ key: `r${k}`, label: "Return", sort: false, format: (v) => pct(v) });
      columns.push({ key: `b${k}`, label: "Balance", sort: false, format: (v, row) => (row.y === YEARS ? `<b>${money(v)}</b>` : money(v)) });
    });
    const trows = bals[0].map((_, y) => Object.assign({ y, label: real && y ? `Year ${y}` : yearName(y) },
      ...ORDERS.map((o, k) => ({ [`yr${k}`]: y && o.years ? String(o.years[y - 1]) : null, [`r${k}`]: y ? o.r[y - 1] : null, [`b${k}`]: bals[k][y] }))));
    const total = (cfg.foot || []).map(([label, f]) => ({ position: "bottom", cells: Object.assign({ label }, ...ORDERS.map((o, k) => ({ [`r${k}`]: f(o) }))) }));
    tbl.update(trows, {
      columns, total,
      groups: [{ span: 1 }, ...ORDERS.map((o) => ({ label: `<span class="bb-dot" style="--bb-swatch:${color(o.name)}"></span>${o.name}`, span: o.years ? 3 : 2 }))],
    });
  }
  segmented($(".bb-seg"), { value: state.flow, onChange: (v) => { state.flow = v; draw(); } }).set(state.flow);
  draw();
}

// ---------- 1. made-up years that average 12%, like the book, in two orders
const GOOD = [0.4, 0.25, 0.1, 0, -0.15];
demo(document.getElementById("seq-made"), {
  name: "same-years-different-order",
  label: "$100,000 over five years with the same returns in two orders, good years first and bad years first",
  orders: [
    { name: "Good years first", r: GOOD },
    { name: "Bad years first", r: [...GOOD].reverse() },
  ],
  note: (flow, [g, b], money) => ({
    none: `Both end at <b>${money(g)}</b>. With no money moving in or out, the order changes nothing.`,
    out: `Now <b>$8,000 comes out</b> each January, 8% of the start, as the book describes for a retiree. Good years first ends at <b>${money(g)}</b>; bad years first ends at <b>${money(b)}</b>, ${money(Math.abs(g - b))} less, from the very same years.`,
    in: `Now <b>$8,000 goes in</b> each January, like a saver. This time bad years first comes out ahead: <b>${money(b)}</b> against <b>${money(g)}</b>, ${money(Math.abs(g - b))} more.`,
  })[flow],
});

// ---------- 2. two real stretches of the S&P 500 with nearly the same average, the crash at opposite ends
const H = window.HIST, A = 1998, Bk = 2007;
const years = (a) => Array.from({ length: YEARS }, (_, i) => a + i);
const rets = (a) => years(a).map((y) => H.stocks[y - H.first]);
const avg = (r) => r.reduce((t, v) => t + v, 0) / r.length;
const cagr = (r) => Math.pow(r.reduce((p, v) => p * (1 + v), 1), 1 / r.length) - 1;
const ra = rets(A), rb = rets(Bk);
const span = (a) => `${a}–${a + YEARS - 1}`;
demo(document.getElementById("seq-real"), {
  flow: "out",
  name: "sp500-1998-and-2007",
  label: "$100,000 through the S&P 500 in 1998–2002 and in 2007–2011",
  orders: [
    { name: span(A), r: ra, years: years(A) },
    { name: span(Bk), r: rb, years: years(Bk) },
  ],
  foot: [["Simple average", (o) => pct1(avg(o.r))], ["Compounded", (o) => pct1(cagr(o.r))]],
  note: (flow, [a, b], money) => ({
    none: `With nothing in or out, ${span(Bk)} ends a little ahead, <b>${money(b)}</b> against <b>${money(a)}</b>: its years averaged ${pct1(avg(rb))} to ${pct1(avg(ra))} and compounded ${pct1(cagr(rb))} to ${pct1(cagr(ra))}.`,
    out: `Take <b>$8,000 out</b> each January and the order takes over. ${span(A)} had its good years first and ends at <b>${money(a)}</b>. ${span(Bk)} had its crash in year two, while the withdrawals kept coming, and ends at <b>${money(b)}</b>, ${money(Math.abs(a - b))} less, though its years averaged more.`,
    in: `Put <b>$8,000 in</b> each January and it flips again: ${span(Bk)} buys in after the crash and ends at <b>${money(b)}</b>, ${money(Math.abs(a - b))} more than ${span(A)}’s <b>${money(a)}</b>.`,
  })[flow],
});
