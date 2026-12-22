// "A lifetime at exactly 12% and 4%": Ramsey’s steady world (12% every year, 4% inflation every year, $40,000 from
// $500,000 raised each January), with the withdrawal taken at different times of year. Synthetic numbers only.
// Compounding: "year", 12% and 4% a year; or "month", 1% a month (12.68% a year) and 1/3% a month (4.07% a year).
// Either way the check is raised once a year, each January, as the book describes.
// Drawn with Bluebonnet 1.2: TanStack lines (one per plan, dashed where they share a color) through chart() with
// endLabels() and a group tooltip, segmented() for the switches, table() for the numbers, figureData() for the data.
import { crosshair, defineChart, dot, lineY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { $, money, monthlyRate } from "../common.js";
import { legend, theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  endLabels,
  figureData,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const START = 5e5;
const YEARS = 50; // on the chart
const LIMIT = 150; // each plan is followed this far, to see whether the money ever runs out

// growth is a month’s, inflation a year’s
const COMPOUNDING = {
  year: { growth: monthlyRate(0.12), inflation: 0.04 },
  month: { growth: 0.01, inflation: Math.pow(1 + 0.04 / 12, 12) - 1 },
};

// Paid at the end of each month, each dollar leaves on average early enough to miss 5.39% of growth by year end:
// ((1 + m)^12 - 1) / (12m) = 1.0539. The year-end break-even of 8% then becomes 8% / 1.0539 = 7.59%.
const m = COMPOUNDING.year.growth;
const MISSED_GROWTH = (Math.pow(1 + m, 12) - 1) / (12 * m);

// In the order they run out: January 1 first, then monthly at 8%, 7.69% and 7.59%, then December 31.
// first: the first year’s spending. lump: all of it at the start or end of the year; without it, a check a month.
const PLANS = [
  {
    key: "start",
    color: "var(--chart-2)",
    dash: "",
    name: "All on January 1, 8%",
    first: 0.08 * START,
    sub: "the year’s $40,000 out first, then a year’s growth on the rest",
    lump: "start",
  },
  {
    key: "m12",
    color: "var(--chart-1)",
    dash: "",
    name: "Monthly, 8%",
    first: 0.08 * START,
    sub: "$3,333 a month, the book’s 8% as a paycheck",
  },
  {
    key: "m769",
    color: "var(--chart-1)",
    dash: "8 5",
    name: "Monthly, 7.69%",
    first: (0.08 / 1.04) * START,
    sub: "$3,205 a month: 12% ÷ 4% inflation (1.12 ÷ 1.04), the real return",
  },
  {
    key: "m759",
    color: "var(--chart-1)",
    dash: "2 4",
    name: "Monthly, 7.59%",
    first: (0.08 / MISSED_GROWTH) * START,
    sub: "$3,163 a month, the most that lasts at 12% a year",
  },
  {
    key: "end",
    color: "var(--chart-3)",
    dash: "",
    name: "All on December 31, 8%",
    first: 0.08 * START,
    sub: "a year’s growth first, then the year’s $40,000 out",
    lump: "end",
  },
];
const LEGEND_SHAPE = { "": "line", "8 5": "dash", "2 4": "dots" };

// by compounding, then by dollars
const NOTE = {
  year: {
    plain:
      "The balance in plain dollars. To keep up with prices it has to grow 4% a year, to about $3.5 million after 50 years. Only two lines do: all on December 31 and the monthly 7.59%. Hover for each year.",
    real: "The balance after inflation. Keeping up means staying at $500,000 or above. Only two lines do: all on December 31, which stays exactly flat, and the monthly 7.59%. Hover for each year.",
  },
  month: {
    plain:
      "The balance in plain dollars, at 1% a month with prices rising a third of a percent a month. To keep up it has to grow 4.07% a year, to about $3.7 million after 50 years. Every line but January 1 does; all on January 1 still runs out, in year 40. Hover for each year.",
    real: "The balance after inflation, at 1% a month with prices rising a third of a percent a month. Keeping up means staying at $500,000 or above. Every line but January 1 does; all on January 1 still runs out, in year 40. Hover for each year.",
  },
};

// ---------- state
// dollars: "plain", or "real": today’s dollars, inflation taken out. compounding: how often 12% and 4% compound
const state = { dollars: "plain", compounding: "year" };
const inTodaysDollars = () => state.dollars === "real";
/** A run’s balances, in the dollars the reader picked. */
const shownBalances = (run) => (inTodaysDollars() ? run.realBalances : run.balances);

// ---------- the model
/** The balance at the end of a year that began with this balance and spends this much. */
function yearEnd(balance, spending, lump, growth) {
  if (lump === "start") return (balance - spending) * Math.pow(1 + growth, 12);
  if (lump === "end") return balance * Math.pow(1 + growth, 12) - spending;
  for (let month = 0; month < 12; month++) {
    balance = balance * (1 + growth) - spending / 12; // a month’s growth, then the check
  }
  return balance;
}

/** A plan with its balance at the end of every year, in plain and today’s dollars, and the year it ran out. */
function runPlan(plan, { growth, inflation }) {
  const balances = [START];
  const realBalances = [START];
  let balance = START;
  let spending = plan.first;
  let gone = null;
  for (let year = 1; year <= LIMIT && gone == null; year++) {
    balance = yearEnd(balance, spending, plan.lump, growth);
    if (balance <= 0) gone = year;
    balance = Math.max(0, balance);
    balances.push(balance);
    realBalances.push(balance / Math.pow(1 + inflation, year));
    spending *= 1 + inflation;
  }
  while (balances.length <= YEARS) {
    balances.push(0);
    realBalances.push(0);
  }
  return { ...plan, balances, realBalances, gone };
}

// ---------- formats
function shortMoney(v) {
  if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
  return v >= 1000 ? "$" + Math.round(v / 1000) + "K" : "$0";
}

/** Like shortMoney(), without trailing zeros: $1.5M */
function dollarTick(v) {
  if (!v) return "$0";
  return v >= 1e6 ? "$" + +(v / 1e6).toFixed(2) + "M" : "$" + Math.round(v / 1000) + "K";
}

// ---------- table
/** A short line in the plan’s color and dash. */
function lineKey({ color, dash }) {
  const dashes = dash.split(" ").map((n) => n * 0.6);
  const dashAttr = dash ? ` stroke-dasharray="${dashes.join(" ")}"` : "";
  return `<svg class="lkey" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:${color}" stroke-width="2.5"${dashAttr}/></svg>`;
}

function drawTable(runs) {
  const dollars = inTodaysDollars() ? "today’s" : "plain";
  timingTable.update(runs, {
    columns: [
      {
        key: "name",
        label: `Drawn <span class="bb-subline">(balances in ${dollars} dollars)</span>`,
        text: true,
        rowHeader: true,
        cell: (run) => `${lineKey(run)}${run.name}<span class="bb-subline">${run.sub}</span>`,
      },
      { key: "first", label: "First year", format: money },
      ...[10, 20, 30].map((year) => ({
        key: "y" + year,
        label: `After ${year} years`,
        value: (run) => shownBalances(run)[year],
        format: (v) => (v > 0 ? shortMoney(v) : "—"),
      })),
      {
        key: "gone",
        label: "Money runs out",
        cell: (run) => (run.gone ? `<b>Year ${run.gone}</b>` : "Never"),
      },
    ],
  });
}

// ---------- chart: one line per plan
/** The dollar axis: rounded up to a whole step, with at least a quarter of the start as headroom. */
function balanceScale(runs) {
  const highest = runs.map((run) => Math.max(...shownBalances(run).slice(0, YEARS + 1)));
  const max = Math.max(START * 1.25, ...highest);
  const steps = [START / 4, START / 2, START, START * 2, START * 4];
  const step = steps.find((s) => max / s <= 8) || START * 8;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + 1; v += step) ticks.push(v);
  return { top, ticks };
}

function planLine(run) {
  const lastYear = Math.min(run.gone || YEARS, YEARS);
  const points = shownBalances(run)
    .slice(0, lastYear + 1)
    .map((balance, year) => ({ year, balance }));
  return lineY(points, {
    id: `t-${run.key}`,
    x: "year",
    y: "balance",
    stroke: run.color,
    strokeWidth: 2,
    ...(run.dash ? { strokeDasharray: run.dash } : {}),
  });
}

/** A dot on the axis, labeled, where a plan runs out. */
function goneMarks(run) {
  const at = { year: run.gone, balance: 0 };
  return [
    decorative(
      dot([at], {
        id: `gone-${run.key}`,
        x: "year",
        y: "balance",
        r: 4,
        fill: run.color,
        stroke: "var(--surface-raised)",
        strokeWidth: 1.5,
        key: () => run.key,
      }),
    ),
    decorative(
      text([{ ...at, label: `Year ${run.gone}` }], {
        id: `gone-${run.key}-label`,
        x: "year",
        y: "balance",
        text: "label",
        key: "label",
        anchor: "middle",
        dy: -10,
        fontSize: 12,
        fontWeight: 600,
        fill: "var(--ink)",
      }),
    ),
  ];
}

/** The plans still going at year 50, named at the right edge and nudged apart where they meet. */
function planLabels(runs, top) {
  const ends = runs
    .filter((run) => !run.gone || run.gone > YEARS)
    .map((run) => ({
      key: run.key,
      year: YEARS,
      balance: shownBalances(run)[YEARS],
      label: run.gone ? `${run.name}, gone year ${run.gone}` : run.name,
    }));
  return endLabels(ends, {
    x: "year",
    y: "balance",
    z: "key",
    domain: [0, top],
    gap: top * 0.055,
    format: (end) => end.label,
  });
}

/** A plan’s balance at the end of a year, and what it spent during it. */
function balanceAndSpending(run, year, inflation) {
  const value = shownBalances(run)[year];
  const balance = value > 0 ? money(value) : "gone";
  if (!year || (run.gone && run.gone < year)) return balance;
  if (run.gone === year) return `${balance} · ran out`;
  const spent = inTodaysDollars() ? run.first : run.first * Math.pow(1 + inflation, year - 1);
  return `${balance} · spent ${money(spent)}`;
}

function yearTip(runs, year) {
  const { inflation } = COMPOUNDING[state.compounding];
  const real = inTodaysDollars();
  const needed = START * Math.pow(1 + inflation, year); // to keep up with prices, in plain dollars
  const rows = [
    year ? "Balance · spent that year" : "Balance",
    ...runs.map((run) => [run.name, balanceAndSpending(run, year, inflation), run.color]),
    ["Balance needed to keep up", money(real ? START : needed)],
  ];
  if (year) {
    const plain = real ? " (plain $)" : "";
    const raised = needed - needed / (1 + inflation);
    if (real) rows.push(["In plain dollars", money(needed)]);
    rows.push([`Inflation raised it in year ${year}${plain}`, "+" + money(raised)]);
    rows.push([`Raised since the start${plain}`, "+" + money(needed - START)]);
  }
  return {
    title: `${year ? "End of year " + year : "Start"}, in ${real ? "today’s" : "plain"} dollars`,
    rows,
  };
}

function drawChart(runs) {
  const { top, ticks } = balanceScale(runs);
  // solid lines first, so the dashed and dotted ones draw on top where they cross
  const solidFirst = [...runs].sort((a, b) => !!a.dash - !!b.dash);
  const ranOut = runs.filter((run) => run.gone && run.gone <= YEARS);

  const definition = (width) => {
    const wide = width >= 640;
    return defineChart({
      marks: [
        crosshair({ x: true, y: false }),
        ...solidFirst.map(planLine),
        ...ranOut.flatMap(goneMarks),
        ...(wide ? planLabels(runs, top) : []),
      ],
      scales: {
        x: valueAxis({
          domain: [0, YEARS],
          nice: false,
          grid: false,
          values: [0, 10, 20, 30, 40, 50],
          format: (year) => (year ? `Year ${year}` : "Start"),
        }),
        y: valueAxis({ domain: [0, top], nice: false, values: ticks, format: dollarTick }),
      },
      margin: { top: 16, right: wide ? 196 : 16, bottom: 28, left: 56 },
      theme,
      focus: "group-x",
      tooltip: tipRows((d) => yearTip(runs, d.year)),
    });
  };
  chart($("#timing"), definition, { height: 340 });
}

// ---------- the folded data table, and the PNG and CSV buttons
function drawData(runs) {
  const rows = runs.flatMap((run) =>
    run.balances.slice(0, YEARS + 1).map((balance, year) => ({
      name: run.name,
      year,
      balance,
      real: run.realBalances[year],
    })),
  );
  const columns = [
    { key: "name", label: "Drawn" },
    { key: "year", label: "Year", numeric: true },
    { key: "balance", label: "Balance, plain dollars", numeric: true, format: money },
    { key: "real", label: "Balance, today’s dollars", numeric: true, format: money },
  ];
  const rates = state.compounding === "year" ? "yearly: 12% and 4%" : "monthly: 1% and ⅓%";
  figureData($("#timing-fig"), rows, columns, {
    caption: `Balance at the end of each year, compounded ${rates}`,
    name: `spend-8-percent-${state.compounding}ly`,
    csv: rows.map((d) => ({
      drawn: d.name,
      year: d.year,
      balance: Math.round(d.balance),
      balance_todays_dollars: Math.round(d.real),
    })),
  });
}

function draw() {
  const runs = PLANS.map((plan) => runPlan(plan, COMPOUNDING[state.compounding]));
  switches.compounding.set(state.compounding);
  switches.dollars.set(state.dollars);
  $("#timing-note").textContent = NOTE[state.compounding][state.dollars];
  drawTable(runs);
  drawChart(runs);
  drawData(runs);
}

// ---------- controls
/** A row of buttons that sets one field of the state. */
const stateSwitch = (selector, field) =>
  segmented($(selector), {
    onChange: (value) => {
      state[field] = value;
      draw();
    },
  });
const switches = {
  compounding: stateSwitch("#timing-comp", "compounding"),
  dollars: stateSwitch("#timing-dollars", "dollars"),
};

// ---------- startup
legend(
  $("#timing-legend"),
  PLANS.map(({ name, color, dash }) => ({ label: name, color, shape: LEGEND_SHAPE[dash] })),
);
const timingTable = table($("#timing-table"), {
  columns: [],
  className: "bb-table--nums bb-table--compact",
});
draw();
