// "A lifetime at exactly 12% and 4%" on year-one/ (moved from eight/) — Ramsey’s steady world (12% every year, 4% inflation every year, $40,000 from
// $500,000 raised each January), with the withdrawal taken at different times of year. Synthetic numbers only.
// Compounding: "year", 12% and 4% a year; or "month", 1% a month (12.68% a year) and 1/3% a month (4.07% a year).
// Either way the check is raised once a year, each January, as the book describes.
// Drawn with Bluebonnet 1.2: TanStack lines (one per case, dashed where they share a color) through chart() with
// endLabels() and a group tooltip, segmented() for the switches, table() for the numbers, figureData() for the data.
import { crosshair, defineChart, dot, lineY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, endLabels, figureData, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const START = 5e5, YEARS = 50, LIMIT = 150;
const COMP = {
  year: { m: Math.pow(1.12, 1 / 12) - 1, infl: 0.04 }, // the monthly rate that makes 12% over a year
  month: { m: 0.01, infl: Math.pow(1 + 0.04 / 12, 12) - 1 },
};
// Paid at the end of each month, each dollar leaves on average early enough to miss 5.39% of growth by year end:
// F = ((1+m)^12 - 1) / (12m). The year-end break-even of 8% then becomes 8% / F = 7.59%.
const m12 = COMP.year.m, F = (Math.pow(1 + m12, 12) - 1) / (12 * m12);
const CASES = [ // in the order they run out: January 1 first, then monthly at 8%, 7.69% and 7.59%, then December 31
  { key: "start", color: "start", dash: "", name: "All on January 1, 8%", first: 0.08 * START, sub: "the year’s $40,000 out first, then a year’s growth on the rest", lump: "start" },
  { key: "m12", color: "m", dash: "", name: "Monthly, 8%", first: 0.08 * START, sub: "$3,333 a month, the book’s 8% as a paycheck" },
  { key: "m769", color: "m", dash: "8 5", name: "Monthly, 7.69%", first: 0.08 / 1.04 * START, sub: "$3,205 a month: 12% ÷ 4% inflation (1.12 ÷ 1.04), the real return" },
  { key: "m759", color: "m", dash: "2 4", name: "Monthly, 7.59%", first: (0.08 / F) * START, sub: "$3,163 a month, the most that lasts at 12% a year" },
  { key: "end", color: "end", dash: "", name: "All on December 31, 8%", first: 0.08 * START, sub: "a year’s growth first, then the year’s $40,000 out", lump: "end" },
];
// each case: balance at the end of every year, in plain dollars (and today’s), and the year it ran out
let INFL;
function compute(comp) {
  const { m } = COMP[comp];
  INFL = COMP[comp].infl;
  CASES.forEach((c) => {
    let B = START, W = c.first;
    c.bal = [START]; c.real = [START]; c.gone = null;
    for (let y = 1; y <= LIMIT && c.gone == null; y++) {
      if (c.lump === "start") B = (B - W) * Math.pow(1 + m, 12);
      else if (c.lump === "end") B = B * Math.pow(1 + m, 12) - W;
      else for (let k = 0; k < 12; k++) B = B * (1 + m) - W / 12; // a month’s growth, then the check
      if (B <= 0) c.gone = y;
      B = Math.max(0, B);
      c.bal.push(B); c.real.push(B / Math.pow(1 + INFL, y));
      W *= 1 + INFL;
    }
    while (c.bal.length <= YEARS) { c.bal.push(0); c.real.push(0); }
  });
}
const $ = (s) => document.querySelector(s);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const short = (v) => v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1000 ? "$" + Math.round(v / 1000) + "K" : "$0";
// monthly in azure, told apart by dash; January 1 in deep gold, December 31 in teal
const COLOR = { m: "var(--chart-1)", start: "var(--chart-2)", end: "var(--chart-3)" };
const SHAPE = { "": "line", "8 5": "dash", "2 4": "dots" };
// a short line in the case’s color and dash, for the table
const key = (c) => `<svg class="lkey" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:${COLOR[c.color]}" stroke-width="2.5"${c.dash ? ` stroke-dasharray="${c.dash.split(" ").map((n) => n * 0.6).join(" ")}"` : ""}/></svg>`;

// dollars: "plain", or "real": today’s dollars, inflation taken out. comp: how often 12% and 4% compound
const state = { dollars: "plain", comp: "year" };
const NOTE = {
  year: {
    plain: "The balance in plain dollars. To keep up with prices it has to grow 4% a year, to about $3.5 million after 50 years. Only all on December 31 and the monthly 7.59% do. Hover for each year.",
    real: "The balance after inflation. Keeping up means staying at $500,000 or above. Only all on December 31, which stays exactly flat, and the monthly 7.59% do. Hover for each year.",
  },
  month: {
    plain: "The balance in plain dollars, at 1% a month with prices rising a third of a percent a month. To keep up it has to grow 4.07% a year, to about $3.7 million after 50 years. Every line but January 1 does; all on January 1 still runs out, in year 40. Hover for each year.",
    real: "The balance after inflation, at 1% a month with prices rising a third of a percent a month. Keeping up means staying at $500,000 or above. Every line but January 1 does; all on January 1 still runs out, in year 40. Hover for each year.",
  },
};
legend($("#timing-legend"), CASES.map((c) => ({ label: c.name, color: COLOR[c.color], shape: SHAPE[c.dash] })));
const tbl = table($("#timing-table"), { columns: [], className: "bb-table--nums bb-table--compact" });
const segs = {
  comp: segmented($("#timing-comp"), { onChange: (v) => { state.comp = v; draw(); } }),
  dollars: segmented($("#timing-dollars"), { onChange: (v) => { state.dollars = v; draw(); } }),
};
const yTick = (n) => (!n ? "$0" : n >= 1e6 ? "$" + +(n / 1e6).toFixed(2) + "M" : "$" + Math.round(n / 1000) + "K");

function draw() {
  compute(state.comp);
  const real = state.dollars === "real", v = (c) => (real ? c.real : c.bal);
  segs.comp.set(state.comp); segs.dollars.set(state.dollars);
  $("#timing-note").textContent = NOTE[state.comp][state.dollars];

  // ---------- table
  tbl.update(CASES, { columns: [
    { key: "name", label: `Drawn <span class="bb-subline">(balances in ${real ? "today’s" : "plain"} dollars)</span>`, text: true, rowHeader: true, cell: (c) => `${key(c)}${c.name}<span class="bb-subline">${c.sub}</span>` },
    { key: "first", label: "First year", format: money },
    ...[10, 20, 30].map((y) => ({ key: "y" + y, label: `After ${y} years`, value: (c) => v(c)[y], format: (n) => (n > 0 ? short(n) : "—") })),
    { key: "gone", label: "Money runs out", cell: (c) => (c.gone ? `<b>Year ${c.gone}</b>` : "Never") },
  ] });

  // ---------- chart: one line per case
  // the scale rounds up to a whole step, with at least a quarter of the start as headroom
  const max = Math.max(START * 1.25, ...CASES.map((c) => Math.max(...v(c).slice(0, YEARS + 1))));
  const step = [START / 4, START / 2, START, START * 2, START * 4].find((s) => max / s <= 8) || START * 8;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let n = 0; n <= hi + 1; n += step) ticks.push(n);
  const rows = CASES.flatMap((c) => v(c).slice(0, Math.min(c.gone || YEARS, YEARS) + 1).map((n, y) => ({ key: c.key, y, v: n })));
  // the lines still going at year 50 are named at the right edge, nudged apart where they meet
  const right = CASES.filter((c) => !c.gone || c.gone > YEARS).map((c) => ({ key: c.key, y: YEARS, v: v(c)[YEARS], label: c.gone ? `${c.name}, gone year ${c.gone}` : c.name }));
  const gone = CASES.filter((c) => c.gone && c.gone <= YEARS);

  // spending during year y (raised 4% each January), and the balance needed at the end of it to keep up with prices
  const tip = tipRows((d) => {
    const y = d.y;
    const spent = (c) => !y ? "" : c.gone && c.gone < y ? "—" : c.gone === y ? "ran out" : money(real ? c.first : c.first * Math.pow(1 + INFL, y - 1));
    const target = START * Math.pow(1 + INFL, y), rise = y ? target - target / (1 + INFL) : 0;
    const cell = (c) => { const b = v(c)[y] > 0 ? money(v(c)[y]) : "gone", s = spent(c); return s && s !== "—" ? `${b} · ${s === "ran out" ? s : "spent " + s}` : b; };
    return {
      title: `${y ? "End of year " + y : "Start"}, in ${real ? "today’s" : "plain"} dollars`,
      rows: [
        y ? "Balance · spent that year" : "Balance",
        ...CASES.map((c) => [c.name, cell(c), COLOR[c.color]]),
        ["Balance needed to keep up", money(real ? START : target)],
        y && real ? ["In plain dollars", money(target)] : null,
        y ? [`Inflation raised it in year ${y}${real ? " (plain $)" : ""}`, "+" + money(rise)] : null,
        y ? [`Raised since the start${real ? " (plain $)" : ""}`, "+" + money(target - START)] : null,
      ],
    };
  });

  chart($("#timing"), (width) => {
    const wide = width >= 640;
    // solid lines first, so the dashed and dotted ones draw on top where they cross
    const lines = [...CASES].sort((a, b) => !!a.dash - !!b.dash).map((c) => lineY(rows.filter((r) => r.key === c.key), {
      id: `t-${c.key}`, x: "y", y: "v", stroke: COLOR[c.color], strokeWidth: 2, ...(c.dash ? { strokeDasharray: c.dash } : {}),
    }));
    const ends = gone.flatMap((c) => [
      decorative(dot([{ x: c.gone, y: 0 }], { id: `gone-${c.key}`, x: "x", y: "y", r: 4, fill: COLOR[c.color], stroke: "var(--surface-raised)", strokeWidth: 1.5, key: () => c.key })),
      decorative(text([{ x: c.gone, y: 0, label: `Year ${c.gone}` }], { id: `gone-${c.key}-label`, x: "x", y: "y", text: "label", key: "label", anchor: "middle", dy: -10, fontSize: 12, fontWeight: 600, fill: "var(--ink)" })),
    ]);
    return defineChart({
      marks: [crosshair({ x: true, y: false }), ...lines, ...ends,
        ...(wide ? endLabels(right, { x: "y", y: "v", z: "key", domain: [0, hi], gap: hi * 0.055, format: (r) => r.label }) : [])],
      scales: {
        x: valueAxis({ domain: [0, YEARS], nice: false, grid: false, values: [0, 10, 20, 30, 40, 50], format: (y) => (y ? `Year ${y}` : "Start") }),
        y: valueAxis({ domain: [0, hi], nice: false, values: ticks, format: yTick }),
      },
      margin: { top: 16, right: wide ? 196 : 16, bottom: 28, left: 56 }, theme, focus: "group-x", tooltip: tip,
    });
  }, { height: 340 });

  figureData($("#timing-fig"), CASES.flatMap((c) => c.bal.slice(0, YEARS + 1).map((b, y) => ({ c, y, b, r: c.real[y] }))), [
    { key: (d) => d.c.name, label: "Drawn" }, { key: "y", label: "Year", numeric: true },
    { key: "b", label: "Balance, plain dollars", numeric: true, format: money },
    { key: "r", label: "Balance, today’s dollars", numeric: true, format: money },
  ], {
    caption: `Balance at the end of each year, compounded ${state.comp === "year" ? "yearly: 12% and 4%" : "monthly: 1% and ⅓%"}`, name: `spend-8-percent-${state.comp}ly`,
    csv: CASES.flatMap((c) => c.bal.slice(0, YEARS + 1).map((b, y) => ({ drawn: c.name, year: y, balance: Math.round(b), balance_todays_dollars: Math.round(c.real[y]) }))),
  });
}
draw();
