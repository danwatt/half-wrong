// The two bar charts, one bar for every start year: the balance each saving stretch reached, and what each retirement
// had left. TanStack rects through chart(), with the rates to compare with as lines labelled in the right margin.
import { defineChart, rect } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { $, money, pct, range } from "../common.js";
import { legend, story, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  refLine,
  tipRows,
  valueAxis,
  yearAxis,
  zeroLine,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import {
  niceScale,
  nudgeApart,
  plural,
  shortMoney,
  times,
  topOfMost,
  typedPct,
} from "./numbers.js";
import { COLORS, LABEL, pairTip, ranOutText, SHORT_LABEL, yearRanOut } from "./outcomes.js";

const HEIGHT = 250;

// ---------- any bar chart
/**
 * Draws items { year, v, kind, ranOut } as bars. A bar past the top of the scale stops just above it; a retirement
 * that ran out is a short stub under the baseline.
 *   refs: lines across the chart, { v, label, short, strong }, short being the label on a narrow screen
 *   isPicked(item), tip(item), onPick(item): the bars to outline, what a bar’s tip says, and what a click does
 */
function drawBars(el, items, { format, refs, isPicked, tip, onPick }) {
  const from = items[0].year;
  const to = items.at(-1).year;
  const scale = barScale(items, refs);

  const define = (width) => {
    const narrow = width < 640;
    const margin = { top: 14, right: narrow ? 44 : 110, bottom: 30, left: 56 };
    const rows = barRows(items, scale, (width - margin.left - margin.right) / (to - from + 1));
    const box = { x1: "x1", x2: "x2", y1: "y1", y2: "y2", key: "year" };
    const outline = { fill: "none", stroke: "var(--ink)", strokeWidth: 2 };
    return defineChart({
      marks: [
        rect(rows, { id: "bars", ...box, color: (d) => d.kind }),
        decorative(rect(rows.filter(isPicked), { id: "picked", ...box, ...outline })),
        ...zeroLine(),
        ...refLines(refs, scale, { narrow, margin, at: to + 0.5 }),
      ],
      scales: {
        x: yearAxis(from, to, { pad: 0.5, values: yearTicks(from, to, narrow) }),
        y: valueAxis({ domain: [scale.low, scale.cap], nice: false, values: scale.ticks, format }),
      },
      color: {
        domain: ["kept", "shrank", "out", "saving"],
        range: [COLORS.kept, COLORS.shrank, COLORS.out, COLORS.saving],
      },
      margin,
      theme,
      tooltip: tipRows((d) => tipContent(tip(d))),
    });
  };
  chart(el, define, { height: HEIGHT, onPick });
}

/** { top, cap, low, ticks }: the top tick, the height tall bars stop at, the bottom of the chart, and every tick. */
function barScale(items, refs) {
  const values = items.map((item) => item.v);
  let highest = topOfMost(values, 1.15);
  for (const { v } of refs) {
    if (v < highest * 1.6) highest = Math.max(highest, v);
  }
  const { step, top } = niceScale(highest || 1);
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const low = items.some((item) => item.ranOut) ? -top * 0.08 : 0;
  return { top, cap: top * 1.05, low, ticks };
}

/** The items with the corners of their bars. space is the width for each year, in pixels. */
function barRows(items, { top, cap }, space) {
  const barWidth = Math.max(1, Math.min(18, space - (space > 4 ? 1.5 : 0.4)));
  const half = barWidth / space / 2;
  return items.map((item) => ({
    ...item,
    x1: item.year - half,
    x2: item.year + half,
    y1: item.ranOut ? -top * 0.065 : 0,
    y2: item.ranOut ? -top * 0.015 : Math.min(item.v, cap),
  }));
}

/** The lines to compare with, their labels nudged apart in pixels. */
function refLines(refs, { cap, low }, { narrow, margin, at }) {
  const plotHeight = HEIGHT - margin.top - margin.bottom;
  const yOf = (v) => margin.top + ((cap - Math.min(v, cap)) / (cap - low)) * plotHeight;
  const labels = nudgeApart(
    refs.map((ref) => ({ ref, y: yOf(ref.v) + 4 })),
    13,
  );
  return labels.flatMap(({ ref, y }) =>
    refLine(Math.min(ref.v, cap), {
      label: narrow ? ref.short : ref.label,
      at,
      anchor: "start",
      dx: 8,
      dy: y - yOf(ref.v),
      strong: ref.strong,
    }),
  );
}

function yearTicks(from, to, narrow) {
  const span = to - from + 1;
  let step = 2;
  if (span > 80) step = 20;
  else if (span > 40) step = 10;
  else if (span > 16) step = 5;
  const first = Math.ceil(from / step) * step;
  const spacing = narrow && step < 20 ? step * 2 : step;
  return range(first, to).filter((year) => (year - first) % spacing === 0);
}

const tipContent = ({ title, sub, status, rows, foot }) => ({
  title,
  rows: [sub, status && [status[0], "", status[1]], ...rows, foot],
});

/** The steady plan as a line across a chart, and as an item in its legend. */
const steadyRef = ({ plan }, v) => ({
  v,
  label: `Steady ${typedPct(plan.steady)}`,
  short: typedPct(plan.steady),
});
const steadyLegend = ({ plan }, result) => ({
  label: `Steady ${typedPct(plan.steady)} a year: ${result}`,
  color: story.reference,
  shape: "ref",
});

export function clearBars() {
  chart($("#sv"), null);
  chart($("#rt"), null);
}

// ---------- saving
/** focus is what a click picked out, or null: { s } a saving start, { t } a retirement start, or both, one pair. */
export function drawSavingBars(run, focus, onPick) {
  const { savingYears, savings, pairs, continuous, real, steady } = run;
  document.querySelectorAll(".cx-sv").forEach((el) => (el.hidden = !savingYears));
  if (!savingYears) return;

  // in one continuous run each saving stretch belongs to one pair, which gives the bar its color and its tip
  const items = savings.map((saving, i) => ({
    year: saving.start,
    saving,
    v: run.shown(saving.balance, saving.prices),
    kind: continuous ? pairs[i].outcome : "saving",
    pair: continuous ? pairs[i] : null,
  }));
  drawBars($("#sv"), items, {
    format: shortMoney,
    refs: real ? [] : [steadyRef(run, steady.saving.balance)],
    isPicked: (item) => focus?.s != null && item.year === focus.s,
    onPick: ({ year }) => onPick(continuous ? { s: year, t: year + savingYears } : { s: year }),
    tip: (item) => (item.pair ? pairTip(run, item.pair) : savingTip(run, item.saving)),
  });
  drawSavingLegend(run);
  $("#sv-note").innerHTML = savingNote(run);
  addSavingData(run, items);
}

function savingTip(run, saving) {
  const { plan, savingYears } = run;
  const pay = (saving.balance * plan.pay) / 100;
  const inflationRate = Math.pow(saving.prices, 1 / savingYears) - 1;
  return {
    title: `Saved ${saving.start}–${saving.start + savingYears - 1}`,
    sub: `Retiring January ${saving.start + savingYears}`,
    rows: [
      ["Put in", money(saving.putIn)],
      ["Returns, compounded", `${pct(saving.rate)} a year`],
      ["Prices rose", `${pct(inflationRate)} a year`],
      ["Balance at retirement", money(saving.balance)],
      [`In ${saving.start} dollars`, money(saving.balance / saving.prices)],
      ["First year’s pay", money(run.shown(pay, saving.prices))],
    ],
    foot: `Click to pick out its ${run.retirements.length} retirements`,
  };
}

function drawSavingLegend(run) {
  const items = run.continuous
    ? [
        { label: "Then kept up", color: COLORS.kept },
        { label: "Then lasted, but shrank", color: COLORS.shrank },
        { label: "Then ran out", color: COLORS.out },
      ]
    : [{ label: "Balance at retirement", color: COLORS.saving }];
  if (!run.real) items.push(steadyLegend(run, shortMoney(run.steady.saving.balance)));
  legend($("#sv-legend"), items, { shape: "square" });
}

function savingNote({ plan, savingYears, savings, real, continuous }) {
  const depositYears = Math.min(plan.cy, savingYears);
  const first = plan.bal ? `${money(plan.bal)} to start, then ` : "";
  const raise = plan.craise && plan.cg ? `, raised ${typedPct(plan.cg)} a year,` : "";
  const deposits = `${money(plan.amt)} ${plan.freq === "year" ? "a year" : "a month"}${raise} for ${plural(depositYears, "year")}`;
  const growing =
    depositYears < savingYears
      ? `, then ${plural(savingYears - depositYears, "more year")} of growth`
      : "";
  return (
    `${first}${deposits}${growing}: ${money(savings[0].putIn)} put in. ` +
    `Each bar is one ${savingYears}-year stretch, placed at the year saving began${real ? ", in dollars of that year" : ""}.` +
    (continuous ? " The color is how the retirement that followed turned out." : "")
  );
}

function addSavingData({ savingYears, continuous }, items) {
  const dollars = { numeric: true, format: money };
  const columns = [
    { key: ({ year }) => `${year}–${year + savingYears - 1}`, label: "Saved" },
    { key: ({ saving }) => saving.putIn, label: "Put in", ...dollars },
    { key: ({ saving }) => saving.balance, label: "Balance at retirement", ...dollars },
    {
      key: ({ saving }) => saving.balance / saving.prices,
      label: "In start-year dollars",
      ...dollars,
    },
  ];
  if (continuous) columns.push({ key: ({ kind }) => SHORT_LABEL[kind], label: "Then" });
  figureData($("#sv-fig"), items, columns, {
    caption: `Balance at retirement, each ${savingYears}-year saving stretch`,
    name: `calculator-saving-${savingYears}y`,
  });
}

// ---------- retirement
export function drawRetirementBars(run, focus, onPick) {
  const { savingYears, retirements, pairs, continuous, real, steady } = run;
  const items = retirements.map((retirement, i) => ({
    year: retirement.start,
    retirement,
    v: run.shown(retirement.left, retirement.prices),
    ranOut: retirement.ranOut != null,
    kind: retirement.outcome,
    pair: continuous ? pairs[i] : null,
  }));
  const startedWith = real ? "Kept up (1×)" : "Started with (1×)";
  const refs = [{ v: 1, label: startedWith, short: "1×", strong: true }];
  if (steadyLasts(run)) refs.push(steadyRef(run, steady.retirement.left));

  drawBars($("#rt"), items, {
    format: times,
    refs,
    isPicked: (item) => focus?.t != null && item.year === focus.t,
    onPick: ({ year }) => onPick(continuous ? { s: year - savingYears, t: year } : { t: year }),
    tip: (item) => (item.pair ? pairTip(run, item.pair) : retirementTip(run, item.retirement)),
  });
  drawRetirementLegend(run);
  $("#rt-note").innerHTML = retirementNote(run);
  addRetirementData(run, items);
}

/** Whether there is a steady plan to compare the retirements with: only in plain dollars, and if it didn’t run out. */
const steadyLasts = ({ real, steady }) => !real && !steady.retirement.ranOut;

function retirementTip(run, retirement) {
  const { start, left, paid, prices, ranOut, rate, outcome } = retirement;
  const { retirementYears } = run;
  const inflationRate = Math.pow(prices, 1 / retirementYears) - 1;
  const lasted = left / prices >= 1 ? LABEL.kept : LABEL.shrank;
  const leftRows = [
    ["Left at the end", `${times(left)} the start`],
    [`In ${start} dollars`, `${times(left / prices)} the start`],
  ];
  return {
    title: `Retired January ${start}`,
    sub: `${retirementYears} years, through ${start + retirementYears - 1}`,
    status: [ranOut ? ranOutText(run, retirement) : lasted, COLORS[outcome]],
    rows: [
      rate != null && ["Returns, compounded", `${pct(rate)} a year`],
      ["Prices rose", `${pct(inflationRate)} a year`],
      ["Paid out", `${times(paid)} the start`],
      ...(ranOut ? [] : leftRows),
    ],
    foot: `Click to pick out its ${run.savings.length} saving stretches`,
  };
}

function drawRetirementLegend(run) {
  const items = [
    { label: "Kept up with prices", color: COLORS.kept },
    { label: "Lasted, but shrank", color: COLORS.shrank },
    { label: "Ran out (below the line)", color: COLORS.out },
  ];
  if (steadyLasts(run)) items.push(steadyLegend(run, times(run.steady.retirement.left)));
  legend($("#rt-legend"), items, { shape: "square" });
}

function retirementNote({ plan, retirementYears, retirements, real, steady }) {
  const raise =
    plan.praise && plan.pg ? `, raised ${typedPct(plan.pg)} each year` : ", never raised";
  const pay = `${typedPct(plan.pay)} of the balance the first year${raise}`;
  const ranOut = retirements.filter((r) => r.ranOut).length;
  const steadyRanOut = steady.retirement.ranOut;
  return (
    `Spending ${pay}, for ${retirementYears} years. Each bar is one retirement, placed at the year it began, and shows the balance at the end as a multiple of the balance on the day of retiring${real ? ", after inflation" : ""}. ` +
    `Of ${plural(retirements.length, "retirement")}, ${ranOut || "none"} ran out of money.` +
    (!real && steadyRanOut
      ? ` At a steady ${typedPct(plan.steady)} the money runs out in year ${steadyRanOut}.`
      : "")
  );
}

function addRetirementData({ retirementYears }, items) {
  const multiple = { numeric: true, format: (v) => (v == null ? "–" : times(v)) };
  const columns = [
    { key: ({ year }) => `${year}–${year + retirementYears - 1}`, label: "Retired" },
    { key: ({ retirement }) => retirement.paid, label: "Paid out, × the start", ...multiple },
    {
      key: ({ ranOut, retirement }) => (ranOut ? null : retirement.left),
      label: "Left at the end, × the start",
      ...multiple,
    },
    {
      key: ({ ranOut, retirement }) => (ranOut ? null : retirement.left / retirement.prices),
      label: "After inflation",
      ...multiple,
    },
    {
      key: ({ ranOut, retirement, kind }) =>
        ranOut ? `Ran out in ${yearRanOut(retirement)}` : SHORT_LABEL[kind],
      label: "Outcome",
    },
  ];
  figureData($("#rt-fig"), items, columns, {
    caption: `Each ${retirementYears}-year retirement: what was paid out and left, as a multiple of the balance on the day of retiring`,
    name: `calculator-retirement-${retirementYears}y`,
  });
}
