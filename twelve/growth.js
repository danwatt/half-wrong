// What $10,000 became: the target every year (Ramsey’s math) next to real stretches of the same length. A table of the
// middle, worst and best stretch, a chart of every stretch of one length, and a table of them by the year they ended.
// Dollars don’t depend on Measure: they are what the money did. The middle stretch is a real one, the median by ending
// balance.
import { defineChart, rect, ruleY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { $, money, pct, range } from "../common.js";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  refLine,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import {
  BOOK,
  FINANCIAL_PEACE,
  SP500,
  START,
  WINDOWS,
  hideTip,
  hyphenPct,
  rateColor,
  rateShade,
  showTip,
  state,
  tableRows,
  targetText,
  windowsOf,
  yearsText,
} from "./windows.js";

const LENGTH_WORDS = { 5: "five", 10: "ten", 20: "twenty", 30: "thirty", 40: "forty" };

// ---------- the model
const promisedAfter = (years) => START * Math.pow(1 + state.target, years);
const leastToMost = (stretches) => [...stretches].sort((a, b) => a.growth - b.growth);
const byYearEnded = (stretches) => [...stretches].sort((a, b) => a.last - b.last);
const middleOf = (sorted) => sorted[Math.floor(sorted.length / 2)];

/** Every stretch of one length, from least money to most, against what the target every year promises. */
function compareStretches(series, from, years) {
  const stretches = leastToMost(windowsOf(series, years, from));
  const promised = promisedAfter(years);
  const half = promised / 2;
  return {
    name: series === SP500 ? "S&P 500 index" : series.name,
    years,
    stretches,
    count: stretches.length,
    middle: middleOf(stretches),
    promised,
    reached: stretches.filter((s) => s.became >= promised).length,
    half,
    belowHalf: stretches.filter((s) => s.became < half).length,
    // "half wrong" is for the long stretches: ending with less than half of what Ramsey’s math promised
    showHalf: years >= 30,
    top: Math.max(promised, ...stretches.map((s) => s.became)) * 1.06,
    byYear: state.growthSort === "year",
  };
}

// ---------- formats
function shortMoney(v) {
  if (v >= 1e6) return "$" + +(v / 1e6).toFixed(2) + "M";
  if (v >= 1e3) return "$" + Math.round(v / 1e3) + "K";
  return money(v);
}

const stretchTipRows = (stretch, promised) => [
  ["$10,000 became", money(stretch.became)],
  [`At ${targetText()} every year`, money(promised)],
  ["Grew", `${pct(stretch.compounded)} a year`],
  ["Averaged", `${pct(stretch.averaged)} a year`],
];
const stretchTitle = (stretch, isMiddle) =>
  yearsText(stretch) + (isMiddle ? " (the middle stretch)" : "");

// ---------- drawing
let render; // redraws the whole page, given by setUpGrowth()
let seriesButtons;
let sortButtons;

export function drawGrowth() {
  const rows = tableRows();
  if (!rows.some((row) => row.name === state.growthSeries)) state.growthSeries = rows.at(-1).name;
  drawSeriesButtons(rows.map((row) => row.name));
  sortButtons.set(state.growthSort);

  const { series, from } = rows.find((row) => row.name === state.growthSeries);
  drawSummaryTable(series, from);
  const comparison = compareStretches(series, from, state.growthYears);
  writeChartTitle(comparison);
  drawChart(comparison);
  writeChartData(comparison);
  drawYearTable(comparison);
}

let buttonNames = ""; // as last drawn, so the buttons are only rebuilt when the rows change
function drawSeriesButtons(names) {
  if (names.join("|") !== buttonNames) {
    buttonNames = names.join("|");
    const box = $("#growth-series");
    box.innerHTML = names
      .map((name) => `<button type="button" data-value="${name}">${name}</button>`)
      .join("");
    seriesButtons = segmented(box, {
      onChange: (name) => {
        state.growthSeries = name;
        render();
      },
    });
  }
  seriesButtons.set(state.growthSeries);
}

// ---------- the summary table: the middle, worst and best stretch of each length
function drawSummaryTable(series, from) {
  const rows = WINDOWS.map((years) =>
    summaryRow(leastToMost(windowsOf(series, years, from)), years),
  );
  $("#growth").innerHTML =
    `<thead><tr><th>$10,000 over</th><th>At ${targetText()} every year<small>Ramsey’s math</small></th><th>Middle stretch</th><th>Worst stretch</th><th>Best stretch</th></tr></thead>` +
    `<tbody>${rows.join("")}</tbody>`;
}

function summaryRow(stretches, years) {
  const picked = years === state.growthYears;
  const button = `<button type="button" class="bb-link-btn" data-gw="${years}" aria-pressed="${picked}">${stretches.length} stretches</button>`;
  return (
    `<tr${picked ? ' class="is-highlight"' : ""}><th scope="row">${years} years<small>${button}</small></th>` +
    `<td>${money(promisedAfter(years))}<small><em>grew</em> ${targetText()} a year</small></td>` +
    [middleOf(stretches), stretches[0], stretches.at(-1)].map(summaryCell).join("") +
    "</tr>"
  );
}

function summaryCell(stretch) {
  const { averaged, compounded } = stretch;
  const grew =
    compounded < 0
      ? `<em>lost</em> ${pct(-compounded)} a year`
      : `<em>grew</em> ${pct(compounded)} a year`;
  return (
    `<td style="background:${rateShade(compounded)}">${money(stretch.became)}` +
    `<small>${grew}, <em>averaged</em> ${pct(averaged)}</small><small>${yearsText(stretch)}</small></td>`
  );
}

// ---------- the chart: every stretch of one length, with Ramsey’s math as a line across
const CHART_HEIGHT = 320;

/** The title says what the chart shows: how many stretches got to Ramsey’s math. */
function writeChartTitle(comparison) {
  const { name, years, count, reached, promised, showHalf, half, belowHalf, byYear } = comparison;
  $("#growth-title").textContent =
    `${reached} of ${count} ${LENGTH_WORDS[years]}-year stretches got to ${money(promised)}, what ${targetText()} every year gives`;
  const order = byYear ? "by the year it ended" : "from least money to most";
  const halfWrong = showHalf
    ? ` ${belowHalf} of ${count} fell below half of it, ${money(half)} (“half wrong”).`
    : "";
  $("#growth-sub").textContent =
    `${name}: every ${years}-year stretch, $10,000 each, ${order}.${halfWrong} The middle stretch is outlined.`;
}

function drawChart(comparison) {
  const { name, years, stretches, count, middle, promised, top, byYear } = comparison;
  // the middle stretch is the same one in either order
  const bars = (byYear ? byYearEnded(stretches) : stretches).map((stretch, i) => ({
    ...stretch,
    left: i,
    center: i + 0.5,
    right: i + 1,
    key: `${stretch.first}-${stretch.last}`,
    isMiddle: stretch === middle,
  }));
  const color = {
    domain: bars.map((bar) => bar.key),
    range: bars.map((bar) => rateColor(bar.compounded)),
  };
  const step = niceStep(top);
  const yTicks = range(0, Math.floor(top / step)).map((i) => i * step);

  const define = (width) => {
    const size = chartSize(width, comparison);
    return defineChart({
      marks: [
        ...barMarks(bars, comparison, size),
        ...levelMarks(comparison, size),
        ...(byYear ? bookMarks(bars, top, size) : endMarks(stretches)),
      ],
      scales: {
        x: { scale: scaleLinear().domain([0, count]), axis: byYear ? decadeAxis(bars) : bareAxis },
        y: valueAxis({ domain: [0, top], nice: false, values: yTicks, format: shortMoney }),
      },
      color,
      margin: size.margin,
      theme,
      tooltip: tipRows((bar) => ({
        title: `${name}, ${stretchTitle(bar, bar.isMiddle)}`,
        rows: stretchTipRows(bar, promised),
      })),
    });
  };
  const order = byYear ? "by the year it ended" : "by how much $10,000 became";
  chart($("#growth-chart"), define, {
    height: CHART_HEIGHT,
    label: `Every ${years}-year stretch of ${name}, lined up ${order}, with a line at what ${targetText()} every year would give`,
  });
}

/** A round step that puts at most six ticks on the axis. */
function niceStep(top) {
  const power = Math.pow(10, Math.floor(Math.log10(top / 5)));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => top / step <= 6);
}

function chartSize(width, { count, top }) {
  const wide = width >= 640; // room for labels in the right margin
  const margin = { top: 24, right: wide ? 200 : 12, bottom: 34, left: 56 };
  const barWidth = (width - margin.left - margin.right) / count;
  return {
    wide,
    margin,
    inset: barWidth > 6 ? 0.5 : 0,
    pixelsPerDollar: (CHART_HEIGHT - margin.top - margin.bottom) / top,
  };
}

/** The bars, with the middle stretch outlined and labeled. */
function barMarks(bars, { promised }, { inset, pixelsPerDollar }) {
  const middle = bars.find((bar) => bar.isMiddle);
  const place = {
    x1: (bar) => bar.left,
    x2: (bar) => bar.right,
    y1: () => 0,
    y2: "became",
    key: "key",
    inset,
  };
  const outline = { id: "middle", fill: "none", stroke: "var(--ink)", strokeWidth: 2 };

  // the label sits above its bar, lifted clear of the target line when the two are close together
  const nearTarget = Math.abs(middle.became - promised) * pixelsPerDollar < 16;
  const labelAt = nearTarget
    ? Math.max(middle.became, promised) + 10 / pixelsPerDollar
    : middle.became + 8 / pixelsPerDollar;
  return [
    rect(bars, { ...place, id: "stretches", color: "key" }),
    decorative(rect([middle], { ...place, ...outline })),
    textMark("middle-label", middle.center, labelAt, `Middle: ${money(middle.became)}`, {
      anchor: "middle",
      fontSize: 12,
      fontWeight: 600,
      fill: "var(--ink)",
    }),
  ];
}

const textMark = (id, x, y, label, look) =>
  decorative(text([{ x, y, label }], { id, x: "x", y: "y", text: "label", key: "label", ...look }));

/** The lines across: Ramsey’s math, half of it for the long stretches, and what went in. */
function levelMarks(comparison, { wide, pixelsPerDollar }) {
  const { count, promised, reached, half, belowHalf, showHalf } = comparison;
  const line = (level, id, look) =>
    decorative(
      ruleY([level], { id, strokeDasharray: "6 4", strokeWidth: 1.75, strokeOpacity: 1, ...look }),
    );
  // labels go in the right margin, when there is one
  const label = (level, title, detail, color = "var(--ink)") => {
    if (!wide) return [];
    const look = { anchor: "start", dx: 12 };
    const titleLook = { ...look, dy: detail ? -4 : 4, fontSize: 12, fontWeight: 600, fill: color };
    const detailLook = { ...look, dy: 12, fontSize: 11, fill: "var(--ink-muted)" };
    return [
      textMark(`l1-${title}`, count, level, title, titleLook),
      ...(detail ? [textMark(`l2-${title}`, count, level, detail, detailLook)] : []),
    ];
  };

  const marks = [
    line(promised, "target", { stroke: "var(--ink)" }),
    ...label(
      promised,
      `At ${targetText()} every year`,
      `${money(promised)} · ${reached} of ${count} got there`,
    ),
  ];
  if (showHalf) {
    const detail = `${money(half)} · ${belowHalf} of ${count} fell below`;
    marks.push(
      line(half, "half", { stroke: "var(--chart-5)" }),
      ...label(half, "Half wrong", detail, "var(--chart-5)"),
    );
  }
  // what went in, when it’s far enough off the floor to read
  if (START * pixelsPerDollar > 10) {
    const faint = {
      stroke: "var(--ink)",
      strokeDasharray: "2 3",
      strokeWidth: 1,
      strokeOpacity: 0.6,
    };
    marks.push(line(START, "put-in", faint), ...label(START, "$10,000 put in"));
  }
  return marks;
}

/** The books, where they fall among the end years: the first labeled to the left of its line, the other to the right. */
function bookMarks(bars, top, { wide }) {
  const firstEnd = bars[0].last;
  const lastEnd = bars.at(-1).last;
  const inView = (year) => year >= firstEnd && year <= lastEnd + 1;
  const marks = [];
  if (inView(FINANCIAL_PEACE)) {
    const label = wide ? "Financial Peace, 1992" : "FP, 1992";
    const look = { axis: "x", label, at: top, anchor: "end", dx: -5, dy: 4 };
    marks.push(...refLine(FINANCIAL_PEACE - firstEnd + 0.5, look));
  }
  if (inView(BOOK)) {
    const label = wide ? "The Total Money Makeover, Sept 2003" : "TMMO, 2003";
    const look = { axis: "x", label, at: top, anchor: "start", dx: 5, dy: 4, strong: true };
    marks.push(...refLine(BOOK - firstEnd + 8.5 / 12, look));
  }
  return marks;
}

/** The worst and best stretch, named under the first and last bar. */
function endMarks(stretches) {
  const look = { dy: 16, fontSize: 11, fill: "var(--ink-muted)" };
  const least = `${yearsText(stretches[0])}: the least`;
  const most = `${yearsText(stretches.at(-1))}: the most`;
  return [
    textMark("least", 0, 0, least, { ...look, anchor: "start" }),
    textMark("most", stretches.length, 0, most, { ...look, anchor: "end" }),
  ];
}

const bareAxis = { label: undefined, ticks: { values: [], format: () => "" } };
function decadeAxis(bars) {
  const decades = new Map(
    bars.filter((bar) => bar.last % 10 === 0).map((bar) => [bar.center, String(bar.last)]),
  );
  return {
    label: "Year the stretch ended",
    ticks: { values: [...decades.keys()], format: (v) => decades.get(v) ?? "" },
  };
}

function writeChartData({ name, years, stretches }) {
  const rows = byYearEnded(stretches);
  const columns = [
    { key: yearsText, label: "Years" },
    { key: "became", label: "$10,000 became", numeric: true, format: money },
    { key: "compounded", label: "Grew, a year", numeric: true, format: hyphenPct },
    { key: "averaged", label: "Averaged, a year", numeric: true, format: hyphenPct },
  ];
  figureData($("#growth-fig"), rows, columns, {
    caption: `$10,000 over every ${years}-year stretch, ${name}`,
    name: `ten-thousand-${years}y`,
    csv: rows.map((stretch) => ({
      first_year: stretch.first,
      last_year: stretch.last,
      became: Math.round(stretch.became),
      cagr: +stretch.compounded.toFixed(5),
      average: +stretch.averaged.toFixed(5),
    })),
  });
}

// ---------- the same stretches by the year each one ended: a row per decade, a column per year
let yearCells = []; // each cell’s stretch, for the tip

function drawYearTable({ years, stretches, middle, promised }) {
  const byEnd = new Map(stretches.map((stretch) => [stretch.last, stretch]));
  const decadeOf = (year) => Math.floor(year / 10) * 10;
  const firstDecade = decadeOf(Math.min(...byEnd.keys()));
  const lastDecade = decadeOf(Math.max(...byEnd.keys()));

  yearCells = [];
  const cell = (stretch) => {
    if (!stretch) return "<td></td>";
    yearCells.push(stretch);
    return `<td data-g="${yearCells.length - 1}" class="${stretch === middle ? "mid" : ""}" style="background:${rateShade(stretch.compounded)}">${shortMoney(stretch.became)}</td>`;
  };
  const digits = range(0, 9);
  let body = "";
  for (let decade = firstDecade; decade <= lastDecade; decade += 10) {
    const cells = digits.map((digit) => cell(byEnd.get(decade + digit)));
    body += `<tr><th scope="row">${decade}s</th>${cells.join("")}</tr>`;
  }

  $("#growth-years-cap").innerHTML =
    `What $10,000 became over each ${years}-year stretch, by the year it ended. At <span class="tgt">${targetText()}</span> every year it would be ${money(promised)}. The outlined one is the middle stretch.`;
  const table = $("#growth-years");
  const heads = digits.map((digit) => `<th>…${digit}</th>`).join("");
  table.innerHTML = `<thead><tr><th>Ended in</th>${heads}</tr></thead><tbody>${body}</tbody>`;
  table.dataset.exp = promised;
}

function showYearTip(event) {
  const cell = event.target.closest("td[data-g]");
  if (!cell) return hideTip();
  const stretch = yearCells[+cell.dataset.g];
  const title = stretchTitle(stretch, cell.classList.contains("mid"));
  const promised = +event.currentTarget.dataset.exp;
  showTip(event, tipHTML({ title, rows: stretchTipRows(stretch, promised) }));
}

// ---------- controls
/** Wires this section’s controls; renderPage redraws the page after a change. */
export function setUpGrowth(renderPage) {
  render = renderPage;
  sortButtons = segmented($("#growth-sort"), {
    onChange: (order) => {
      state.growthSort = order;
      render();
    },
  });
  $("#growth").addEventListener("click", (event) => {
    const button = event.target.closest("[data-gw]");
    if (!button) return;
    state.growthYears = +button.dataset.gw;
    render();
  });
  $("#growth-years").addEventListener("mousemove", showYearTip);
  $("#growth-years").addEventListener("mouseleave", hideTip);
}
