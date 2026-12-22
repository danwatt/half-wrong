// "Was it really 8%?" — returns minus inflation over every real 20, 25, 30 and 40-year stretch, placed at the
// year it ended (so the book’s date splits what a reader could have known from what came after), against the
// book’s 12% − 4% = 8%. Two measures:
//   avg:  the book’s way, the simple average of each year’s return minus the simple average of each year’s inflation
//   grew: what the money actually grew at after inflation, (growth ÷ price rise) ^ (1/years) − 1
// Hover shows how a retirement over the same years did: $500,000, $40,000 the first year paid at the end of each
// month, raised each January by the past year’s inflation (retirement.js, the same model as "What actually happened").
// Drawn with Bluebonnet 1.2: lineChart (TanStack Charts) with span() for the stretches that ended before the book,
// refLine() for the 8% and the books, stats() for the tiles, segmented() for the switches, figureData() for the data,
// table() with a section for each length for the summary table.
import { ruleX, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { $, average, growth, inflation, pct, range } from "../common.js";
import { legend, story } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  refLine,
  span,
  tipRows,
  valueAxis,
  zeroLine,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { BOOK, FIRST_BOOK, LAST, LENGTHS, OUTCOME, retire, SERIES } from "./retirement.js";

const TARGET = 0.08;
// the site’s colors for these three: the four funds azure, the S&P 500 index deep gold, VFINX teal
const COLOR = { four: "var(--chart-1)", sp: "var(--chart-2)", vf: "var(--chart-3)" };

const state = { measure: "avg", length: 30 };

// ---------- the stretches
/** One stretch: its averages, its growth after inflation, and how a retirement over those years did. */
function stretch(series, start, length) {
  const end = start + length - 1;
  const years = range(start, end);
  const returns = years.map(series.returnIn);
  const rises = years.map(inflation);
  const total = (rates) => rates.reduce((sum, r) => sum + r, 0);
  const { outcome, ranOut } = retire(series, start, length);
  return {
    series,
    start,
    end,
    averageReturn: average(returns),
    averageInflation: average(rises),
    avg: (total(returns) - total(rises)) / length,
    grew: Math.pow(growth(returns) / growth(rises), 1 / length) - 1,
    outcome,
    ranOut,
  };
}

/** Every stretch in the record: a { length, series, stretches } for each length and series. */
const GROUPS = LENGTHS.flatMap((length) =>
  SERIES.map((series) => ({
    length,
    series,
    stretches: range(series.first, LAST - length + 1).map((start) =>
      stretch(series, start, length),
    ),
  })),
);

/** The middle one; of an even number, the higher of the two in the middle. */
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};
const reached8 = (stretches, measure) => stretches.filter((r) => r[measure] >= TARGET).length;
const middle = (stretches, measure) => median(stretches.map((r) => r[measure]));

const retirementText = (r) => (r.ranOut ? `Ran out in ${r.ranOut}` : OUTCOME[r.outcome]);

// ---------- tiles: how many stretches reached 8%, and the middle one
function fillTiles(groups) {
  const { measure, length } = state;
  const did = measure === "avg" ? "averaged" : "grew";
  const tiles = groups.map(({ series, stretches }) => ({
    label: `${series.name}: ${length}-year stretches that ${did} 8% or more over inflation`,
    value: `${reached8(stretches, measure)} of ${stretches.length}`,
    compare: `The middle one: ${pct(middle(stretches, measure))} a year.`,
  }));
  stats($("#sp-tiles"), tiles);
}

// ---------- chart
// x is the stretch’s last year, so a point at 2002 ended in December 2002. A book’s line sits between the last
// stretch that had ended when it came out and the first that hadn’t: Sept 2003 at 2002 + 8.5/12, and Financial
// Peace (month unknown) halfway through 1991–1992.
const BOOK_AT = BOOK - 1;
const FIRST_BOOK_AT = FIRST_BOOK - 0.5;

function drawChart(groups) {
  const { measure, length } = state;
  const rows = groups.flatMap(({ series, stretches }) =>
    stretches.map((r) => ({ name: series.name, end: r.end, value: r[measure] })),
  );
  const firstEnd = SERIES[0].first + length - 1;
  const values = rows.map((r) => r.value);
  const low = Math.min(0, Math.floor(Math.min(...values) / 0.02) * 0.02);
  const high = Math.max(0.12, Math.ceil(Math.max(...values) / 0.02) * 0.02);

  const beforeBook = () =>
    span(firstEnd, BOOK_AT, {
      y: [low, high],
      label: "Ended before the book came out",
      labelAt: high,
    });
  const target = (wide) =>
    refLine(TARGET, {
      label: wide ? "The book’s 8%" : undefined,
      at: LAST,
      dx: 6,
      dy: 4,
      strong: true,
    });

  const definition = (width) => {
    const wide = width >= 640;
    $("#sp-note").innerHTML =
      `Placed at the year each stretch ended.${wide ? "" : " The dashed lines are <cite>Financial Peace</cite> (<cite>FP</cite>) and <cite>TMMO</cite>; the solid line is the book’s 8%."}`;
    return lineChart(rows, {
      x: "end",
      y: "value",
      z: "name",
      crosshair: true,
      color: { domain: SERIES.map((s) => s.name), range: SERIES.map((s) => COLOR[s.key]) },
      before: [...(BOOK_AT > firstEnd ? beforeBook() : []), ...(low < 0 ? zeroLine() : [])],
      after: [...target(wide), ...bookLines(firstEnd, wide, high)],
      xAxis: endYearAxis(firstEnd),
      yAxis: rateAxis(low, high),
      margin: { top: 34, right: wide ? 110 : 16, left: 48, bottom: 44 },
      tip: tipRows((d) => tipContent(groups, d.end)),
    });
  };
  chart($("#spread"), definition, { height: 360 });
}

/** The books: dashed ink rules, each labeled to the left of its line, a row apart. */
function bookLines(firstEnd, wide, top) {
  const books = [
    {
      at: FIRST_BOOK_AT,
      label: wide ? "Financial Peace, 1992" : "FP, 1992",
      dy: -8,
      rule: { strokeWidth: 1.25, strokeOpacity: 0.55 },
      fill: "var(--ink-muted)",
    },
    {
      at: BOOK_AT,
      label: wide ? "The Total Money Makeover, Sept 2003" : "TMMO, 2003",
      dy: -22,
      rule: { strokeWidth: 1.75, strokeOpacity: 1 },
      fill: "var(--ink)",
    },
  ];
  return books
    .filter(({ at }) => at >= firstEnd)
    .flatMap(({ at, label, dy, rule, fill }, i) => {
      const id = `sp-book-${i}`;
      return [
        ruleX([at], { id, stroke: "var(--ink)", strokeDasharray: "4 3", ...rule }),
        text([{ x: at, y: top, label }], {
          id: `bb-annot-book-${i}`, // bb-annot: Bluebonnet sets these in italic, as book titles should be
          x: "x",
          y: "y",
          text: "label",
          key: "label",
          anchor: "end",
          dx: -6,
          dy,
          fontSize: 11.5,
          fontWeight: 700,
          fill,
        }),
      ].map(decorative);
    });
}

const endYearAxis = (firstEnd) =>
  valueAxis({
    domain: [firstEnd, LAST],
    nice: false,
    grid: false,
    values: range(firstEnd, LAST).filter((year) => year % 10 === 0),
    format: String,
    label: "Year the stretch ended",
  });

function rateAxis(low, high) {
  const ticks = [];
  for (let v = low; v <= high + 1e-9; v += 0.02) ticks.push(v);
  return valueAxis({
    domain: [low, high],
    nice: false,
    values: ticks,
    format: (v) => pct(v, 0),
  });
}

/** Both measures for the stretches that ended in one year, and how a retirement over the same years did. */
function tipContent(groups, end) {
  const { length } = state;
  const here = groups.map(({ stretches }) => stretches.find((r) => r.end === end)).filter(Boolean);
  return {
    title: `${length} years ending ${end}, retired January ${end - length + 1}`,
    rows: [
      "Averaged · grew, over inflation",
      ...here.map((r) => [r.series.name, `${pct(r.avg)} · ${pct(r.grew)}`, COLOR[r.series.key]]),
      "Retirement over the same years",
      ...here.map((r) => [r.series.name, retirementText(r)]),
      `Averaged: ${pct(here[0].averageInflation)} average inflation taken from each one’s average return. Grew: what the money grew at after inflation.`,
    ],
  };
}

// ---------- the figure’s data: every stretch of the length shown
function fillFigureData(groups) {
  const { length } = state;
  const list = groups.flatMap(({ stretches }) => stretches);
  const columns = [
    { key: (r) => r.series.name, label: "Invested in" },
    { key: (r) => `${r.start}–${r.end}`, label: "Years" },
    { key: "avg", label: "Averaged over inflation", numeric: true, format: (v) => pct(v) },
    { key: "grew", label: "Grew over inflation", numeric: true, format: (v) => pct(v) },
    { key: retirementText, label: "Retirement" },
  ];
  const rounded = (v) => Number(v.toFixed(5));
  figureData($("#sp-fig"), list, columns, {
    caption: `Returns minus inflation, every ${length}-year stretch`,
    name: `returns-minus-inflation-${length}y`,
    csv: list.map((r) => ({
      series: r.series.name,
      first_year: r.start,
      last_year: r.end,
      average_return: rounded(r.averageReturn),
      average_inflation: rounded(r.averageInflation),
      averaged: rounded(r.avg),
      grew: rounded(r.grew),
      retirement: r.outcome,
      ran_out: r.ranOut ?? "",
    })),
  });
}

// ---------- table: every length, both measures, a section for each length
function fillSummaryTable() {
  const measureColumns = (measure) => [
    {
      key: `${measure}Hit`,
      label: "8% or more",
      value: (group) => reached8(group.stretches, measure),
    },
    {
      key: `${measure}Mid`,
      label: "Middle",
      value: (group) => middle(group.stretches, measure),
      format: (v) => pct(v),
    },
  ];
  table($("#sp-table"), {
    columns: [
      {
        key: "series",
        label: "Invested in",
        value: (group) => group.series.name,
        text: true,
        rowHeader: true,
      },
      { key: "n", label: "Stretches", value: (group) => group.stretches.length },
      ...measureColumns("avg"),
      ...measureColumns("grew"),
    ],
    groups: [
      { span: 2 },
      { label: "Averaged over inflation", span: 2 },
      { label: "Grew over inflation", span: 2 },
    ],
    sections: { by: (group) => group.length, label: (length) => `${length} years` },
    labels: false,
  }).update(GROUPS);
}

// ---------- everything the switches change
function draw() {
  const { measure, length } = state;
  const groups = GROUPS.filter((group) => group.length === length);
  const how = measure === "avg" ? "averaged the book’s way" : "what the money grew at";
  $("#sp-title").textContent = `Returns minus inflation, ${how}, every ${length}-year stretch`;
  fillTiles(groups);
  drawChart(groups);
  fillFigureData(groups);
}

// ---------- controls
segmented($("#sp-measure"), {
  value: state.measure,
  onChange: (value) => {
    state.measure = value;
    draw();
  },
});
segmented($("#sp-len"), {
  value: String(state.length),
  onChange: (value) => {
    state.length = Number(value);
    draw();
  },
});

// ---------- startup
legend($("#sp-legend"), [
  ...SERIES.map((s) => ({ label: s.name, color: COLOR[s.key], shape: "line" })),
  { label: "Ended before the book came out", color: story.band, shape: "band" },
]);
fillSummaryTable();
draw();
