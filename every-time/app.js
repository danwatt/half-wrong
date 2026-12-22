// $50 a month at 12%, every time? The Complete Guide to Money’s promise, run against every stretch of history:
// a fixed amount every month (or every year) for some years, then left to grow until a later year, next to the book’s
// math. Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). Choices live in the address
// (#freq=year&amt=2000&pay=18&total=18).
// Drawn with Bluebonnet 1.2: segmented() for the switches, fields.js for the number fields; both charts are TanStack
// marks through chart() (a rect per stretch, shaded by its share of the promise, with ruled goals labelled in the right
// margin; the picked stretch as lines month by month, with refLine() at the last deposit); figureData() for their data,
// PNG and CSV; table() for the spread.
import { defineChart, dot, crosshair, lineY, rect, ruleY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import {
  $,
  average,
  compoundRate,
  fourFundReturn,
  money,
  monthlyRate,
  pct,
  range,
} from "../common.js";
import { clampField, isMoney, parseNumber, peekBar, showField, stepMoney } from "../fields.js";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  refLine,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { copyLink, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { HIST, FUNDS } = window;

// the quote at the top, the book’s year marked on the chart, and the plan it describes, which Reset goes back to
const QUOTES = {
  cgtm: {
    year: 2011,
    book: "The Complete Guide to Money",
    short: "CGM",
    plan: { freq: "month", amt: 50, pay: 50, total: 50 },
    text: "“If you invest $50 a month at the stock market average of 12 percent, every month, from age twenty to age seventy, you will end up with $1,952,920—EVERY TIME! Not if you get lucky. Not if you pick the right numbers. Not if you score on a scratcher. EVERY TIME!”",
  },
  smsk: {
    year: 2014,
    book: "Smart Money Smart Kids",
    short: "SMSK",
    plan: { freq: "year", amt: 2000, pay: 18, total: 18 },
    text: "“If you start that account when your child is born and the mutual fund grows at 12 percent per year (about what the market has averaged), you, yourself, will have put in only $2,000 for eighteen years, totaling $36,000, but the account will have grown to about $126,000.”",
  },
};

const SERIES = [
  {
    key: "sp1928",
    name: "S&P 500, 1928–2025",
    first: 1928,
    returns: HIST.stocks.slice(1928 - HIST.first),
  },
  { key: "sp1872", name: "S&P 500, 1872–2025", first: HIST.first, returns: HIST.stocks },
  {
    key: "four",
    name: "Ramsey’s four funds, 1977–2025",
    first: FUNDS.first,
    returns: range(FUNDS.first, FUNDS.last).map(fourFundReturn),
  },
  {
    key: "vfinx",
    name: "VFINX index fund, 1977–2025",
    first: FUNDS.first,
    returns: FUNDS.compare.SP,
  },
];
const shortName = (series) => series.name.split(",")[0];

// ---------- state
// The keys are the names used in the address, so they can’t change without breaking links. The plan is freq ("month" or
// "year"), amt (dollars each time), pay (years of deposits) and total (years until the end). q is the quote, s the
// series, sort the order of the bars, and pick the first year of the picked stretch.
const DEFAULTS = {
  q: "cgtm",
  freq: "month",
  amt: 50,
  pay: 50,
  total: 50,
  s: "sp1928",
  sort: "year",
  pick: null,
};
const PLAN_NUMBERS = ["amt", "pay", "total"];
const state = { ...DEFAULTS };
let currentSurvey = null; // every stretch of the series shown, from surveyHistory(); null when none fits

const yearly = () => state.freq === "year";
// a series with too few years for one stretch is greyed out; the choice is kept, and comes back once the years fit
const fits = (series) => series.returns.length >= state.total;
const chosenSeries = () => {
  const chosen = SERIES.find((series) => series.key === state.s) || SERIES[0];
  return fits(chosen) ? chosen : SERIES[0];
};

// ---------- the model
// Monthly: a deposit at the end of each month for pay years (the timing The Complete Guide to Money’s figure uses), and
// the promise is 1% every month. Yearly: a deposit at the start of each year (the day the child is born, in Smart Money
// Smart Kids), and the promise is 12% a year. Either way the balance then grows alone until total years. All of it runs
// month by month; years and months count from 0.
const TWELVE_A_YEAR = monthlyRate(0.12);
const promisedRate = (plan) => (plan.freq === "year" ? TWELVE_A_YEAR : 0.01);

const depositCount = (plan) => plan.pay * (plan.freq === "year" ? 1 : 12);
const totalPutIn = (plan) => plan.amt * depositCount(plan);
const depositIn = (plan, year, month) =>
  year < plan.pay && (plan.freq === "month" || month === 0) ? plan.amt : 0;

/** The balance a month later, at a monthly rate. */
function advance(plan, balance, rate, year, month) {
  const deposit = depositIn(plan, year, month);
  return plan.freq === "year" ? (balance + deposit) * (1 + rate) : balance * (1 + rate) + deposit;
}

/** What the plan ends with when every month earns the same rate. */
function endAtSteadyRate(plan, rate) {
  let balance = 0;
  for (let year = 0; year < plan.total; year++) {
    for (let month = 0; month < 12; month++) balance = advance(plan, balance, rate, year, month);
  }
  return balance;
}
const promised = (plan) => endAtSteadyRate(plan, promisedRate(plan));

/** One stretch of history, from the series’ year at index: each year’s return is spread evenly over its months. */
function followStretch(plan, series, index) {
  const returns = series.returns.slice(index, index + plan.total);
  let balance = 0;
  returns.forEach((r, year) => {
    const rate = monthlyRate(r);
    for (let month = 0; month < 12; month++) balance = advance(plan, balance, rate, year, month);
  });
  return {
    first: series.first + index,
    last: series.first + index + plan.total - 1,
    balance,
    averaged: average(returns),
    grew: compoundRate(returns),
  };
}

/** Every stretch the series has room for, and how they did against the promise. */
function surveyHistory(plan, series) {
  const stretches = range(0, series.returns.length - plan.total).map((index) =>
    followStretch(plan, series, index),
  );
  const sorted = [...stretches].sort((a, b) => a.balance - b.balance);
  const promise = promised(plan);
  return {
    series,
    stretches,
    sorted,
    promise,
    middle: sorted[Math.floor(sorted.length / 2)],
    reached: stretches.filter((o) => o.balance >= promise).length,
    reachedHalf: stretches.filter((o) => o.balance >= promise / 2).length,
  };
}

/**
 * One stretch month by month: what the money held, what the promise and a true 12% a year would hold, and what went in.
 * Month 0 is the start, before any deposit.
 */
function followMonths(plan, series, stretch) {
  const promiseRate = promisedRate(plan);
  let balance = 0;
  let promise = 0;
  let twelve = 0;
  let putIn = 0;
  const points = [{ month: 0, balance, promise, twelve, putIn }];
  for (let year = 0; year < plan.total; year++) {
    const rate = monthlyRate(series.returns[stretch.first - series.first + year]);
    for (let month = 0; month < 12; month++) {
      balance = advance(plan, balance, rate, year, month);
      promise = advance(plan, promise, promiseRate, year, month);
      twelve = advance(plan, twelve, TWELVE_A_YEAR, year, month);
      putIn += depositIn(plan, year, month);
      points.push({ month: points.length, balance, promise, twelve, putIn });
    }
  }
  return points;
}

// ---------- formats and wording
const share = (v) => Math.round(v * 100) + "%";
const years = (n) => `${n} year${n === 1 ? "" : "s"}`;
const yearSpan = (stretch) => `${stretch.first}–${stretch.last}`;
function shortMoney(v) {
  if (v >= 1e6) return "$" + +(v / 1e6).toFixed(2) + "M";
  if (v >= 1e3) return "$" + Math.round(v / 1e3) + "K";
  return money(v);
}

const perPeriod = () => (yearly() ? "a year" : "a month");
const promiseName = () => (yearly() ? "12% a year" : "1% a month");
/** "$50 a month for 50 years" */
const planName = () => `${money(state.amt)} ${perPeriod()} for ${years(state.pay)}`;

// ---------- color: at or above the promise toward chart-1 (azure), below toward chart-3 (red)
const HIT = "var(--chart-1)";
const MISS = "var(--chart-3)";
const INK = "var(--ink)";
const FAINT = "var(--ink-muted)";

// The bars are shaded between the surface and those two, so the tokens are read as rgb and mixed here; render() reads
// them again on a theme change.
let palette;
const probe = document.createElement("span");
function tokenRGB(name) {
  probe.style.color = `var(--${name})`;
  document.body.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number);
}
function readPalette() {
  palette = {
    surface: tokenRGB("surface-raised"),
    hit: tokenRGB("chart-1"),
    miss: tokenRGB("chart-3"),
  };
}
const mix = (from, to, amount) =>
  `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * amount)).join(",")})`;
/** A bar’s color from its share of the promise: full color at a quarter of it, or at half again above it. */
function shade(ratio) {
  return ratio >= 1
    ? mix(palette.surface, palette.hit, 0.4 + 0.6 * Math.min(1, (ratio - 1) / 0.5))
    : mix(palette.surface, palette.miss, 0.4 + 0.6 * Math.min(1, (1 - ratio) / 0.75));
}

// ---------- chart pieces shared by both charts
// in a narrow chart the right-margin labels go, and their figures move to the note
const isWide = (width) => width >= 640;
const margins = (width) => ({ top: 30, right: isWide(width) ? 210 : 14, bottom: 44, left: 62 });
/** A y value in pixels, for labels pushed apart in the right margin (the chart’s height and margins are fixed). */
const pixels = (height, margin, top) => (v) =>
  margin.top + (height - margin.top - margin.bottom) * (1 - v / top);

/** Two-line labels in the right margin, at x: a title over its figure, pushed 30px apart when the lines sit close. */
function sideLabels(labels, x, y) {
  const placed = labels
    .map((label) => ({ ...label, labelY: y(label.value) }))
    .sort((a, b) => a.labelY - b.labelY);
  for (let k = 1; k < placed.length; k++) {
    placed[k].labelY = Math.max(placed[k].labelY, placed[k - 1].labelY + 30);
  }
  const line = (id, label, words, dy, style) =>
    decorative(
      text([{ x, y: label.value, words }], {
        id,
        x: "x",
        y: "y",
        text: "words",
        key: "words",
        anchor: "start",
        dx: 12,
        dy: label.labelY - y(label.value) + dy,
        fontSize: 12,
        ...style,
      }),
    );
  return placed.flatMap((label, k) => [
    line(`side-t${k}`, label, label.title, -4, {
      fontWeight: label.bold ? 600 : 400,
      fill: label.color || INK,
    }),
    line(`side-s${k}`, label, label.sub, 12, { fill: FAINT }),
  ]);
}

/** A round step that splits the axis into six parts or fewer. */
function niceStep(top) {
  const power = Math.pow(10, Math.floor(Math.log10(top / 5)));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => top / step <= 6);
}
function moneyAxis(top) {
  const step = niceStep(top);
  const values = [];
  for (let v = 0; v <= top; v += step) values.push(v);
  return valueAxis({ domain: [0, top], nice: false, values, format: shortMoney });
}
/** How many years apart to label an axis that covers this many. */
function yearStep(count) {
  if (count > 30) return 10;
  return count > 12 ? 5 : 1;
}

// ---------- the promise, in words
function drawPromise() {
  const quote = QUOTES[state.q];
  for (const el of document.querySelectorAll(".h-amt")) el.textContent = money(state.amt);
  for (const el of document.querySelectorAll(".h-per")) {
    el.textContent = yearly() ? "year" : "month";
  }
  document.title = `${money(state.amt)} ${perPeriod()} at 12%, every time? · What if I am Half-Wrong?`;
  $("#q-from").innerHTML =
    `From <cite>${quote.book}</cite> (<cite>${quote.short}</cite>, ${quote.year}):`;
  $("#q-text").textContent = quote.text;
  $("#amt-label").textContent = yearly() ? "Each year" : "Each month";
  switches.freq.set(state.freq);
  $("#promise-note").innerHTML = yearly() ? yearlyPromise() : monthlyPromise();
}

/** The end of the sentence on deposits: how long the money then sits, if it does. */
function leftAlone() {
  const after = state.total - state.pay;
  return after > 0
    ? `, then left alone for ${after} more year${after === 1 ? "" : "s"}, ${years(state.total)} from the first deposit.`
    : ".";
}

function monthlyPromise() {
  const count = depositCount(state).toLocaleString("en-US");
  return (
    `${planName()} is ${count} deposits, ${money(totalPutIn(state))} in all${leftAlone()}` +
    ` At 1% every month, the book’s math, that becomes <b>${money(promised(state))}</b>. At 12% a year it becomes ${money(endAtSteadyRate(state, TWELVE_A_YEAR))}.`
  );
}

function yearlyPromise() {
  const count = depositCount(state);
  const deposits = `${count.toLocaleString("en-US")} deposit${count === 1 ? "" : "s"}`;
  // the same yearly amount split into monthly deposits at 1% a month, which is where a round "about" figure can come
  // from
  const split = { ...state, amt: state.amt / 12, freq: "month" };
  const splitAmount = Math.round(split.amt * 100) / 100;
  const splitText = splitAmount.toLocaleString("en-US", {
    minimumFractionDigits: splitAmount % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return (
    `${planName()} is ${deposits}, each on the first day of the year, ${money(totalPutIn(state))} in all${leftAlone()}` +
    ` At 12% every year, the book’s math, that becomes <b>${money(promised(state))}</b>. Split into $${splitText} a month at 1% a month, it would become ${money(endAtSteadyRate(split, 0.01))}.`
  );
}

// ---------- the stretches
function drawStretches() {
  const series = chosenSeries();
  drawSeriesList(series);
  switches.sort.set(state.sort);

  const survey = surveyHistory(state, series);
  currentSurvey = survey.stretches.length ? survey : null;
  if (!currentSurvey) {
    peek("No stretch of history fits this plan");
    $("#count").innerHTML =
      `There’s no ${state.total}-year stretch in ${series.name}. Try fewer years, or the S&amp;P 500 back to 1872.`;
    chart($("#chart"), null);
    spreadTable.update([]);
    return;
  }
  drawCount(survey);
  drawStretchChart(survey);
  addStretchData(survey);
  spreadTable.update(spreadRows(survey));
}

/** The list of series, with the ones too short for the plan greyed out. */
function drawSeriesList(chosen) {
  for (const option of seriesList.options) {
    const series = SERIES.find((o) => o.key === option.value);
    option.disabled = !fits(series);
    option.textContent = fits(series) ? series.name : `${series.name} (too short)`;
  }
  seriesList.value = chosen.key;
  const tooShort = SERIES.filter((series) => !fits(series));
  $("#series-hint").textContent = tooShort.length
    ? `${tooShort.map(shortName).join(" and ")}: ${tooShort[0].returns.length} years on record, too few for a ${state.total}-year stretch.`
    : "";
}

function drawCount({ stretches, promise, middle, reached, reachedHalf }) {
  const count = stretches.length;
  $("#count").innerHTML =
    `<b>${reached} of the ${count}</b> stretches of ${years(state.total)} reached the promised ${money(promise)}. ` +
    `<b>${reachedHalf} of ${count}</b> reached half of it (${money(promise / 2)}). The middle one, ${yearSpan(middle)}, ended with ${money(middle.balance)}, ${share(middle.balance / promise)} of the promise.`;
  peek(`<b>${reached} of ${count}</b> stretches reached ${shortMoney(promise)}`);
}

// ---------- their chart
// A bar per stretch, in the order picked, against the promise, half of it, 12% a year and what went in.
const STRETCH_HEIGHT = 340;

function drawStretchChart(survey) {
  const { series, stretches, sorted, promise, middle } = survey;
  const count = stretches.length;
  const byYear = state.sort === "year";
  const name = shortName(series);
  const bars = (byYear ? stretches : sorted).map((stretch, i) => ({
    i,
    left: i,
    right: i + 1,
    center: i + 0.5,
    balance: stretch.balance,
    color: shade(stretch.balance / promise),
    stretch,
  }));
  const middleBar = bars.find((bar) => bar.stretch === middle);
  const pickedBar = bars.find((bar) => bar.stretch.first === state.pick);
  const goals = goalLines(survey);
  const top = Math.max(promise, sorted.at(-1).balance) * 1.06;
  const colors = [...new Set(bars.map((bar) => bar.color))];

  $("#chart-title").textContent =
    `Every ${state.total}-year stretch of ${name}, ${planName()}, ${byYear ? "by the year it ended" : "from least money to most"}`;
  const definition = (width) => {
    const wide = isWide(width);
    const margin = margins(width);
    const barWidth = (width - margin.left - margin.right) / count;
    const y = pixels(STRETCH_HEIGHT, margin, top);
    const shownGoals = goals.filter((goal) => y(0) - y(goal.value) > 4);
    $("#chart-note").textContent = stretchNote(goals, wide);
    return defineChart({
      marks: [
        ...barMarks(bars, middleBar, pickedBar, barWidth),
        ...goalMarks(shownGoals),
        ...(wide ? sideLabels(shownGoals, count, y) : []),
        middleLabel(middleBar, promise, y),
        ...(wide && !byYear ? endLabels(sorted) : []),
        ...(byYear ? bookYearMark(stretches, top, barWidth, wide) : []),
      ],
      scales: { x: stretchAxis(bars, sorted, byYear, wide), y: moneyAxis(top) },
      color: { domain: colors, range: colors },
      margin,
      theme,
      focus: "nearest-x",
      tooltip: tipRows(({ stretch }) => stretchTip(stretch, survey)),
    });
  };
  chart($("#chart"), definition, {
    height: STRETCH_HEIGHT,
    label: `Every ${state.total}-year stretch of ${name}: the ending balance of ${planName()}, against the promised ${money(promise)} and half of it`,
    onPick: (bar) => togglePick(bar.stretch),
  });
}

/** The dashed lines across the chart, each with its label for the right margin. */
function goalLines({ stretches, promise, reached, reachedHalf }) {
  const count = stretches.length;
  const twelve = endAtSteadyRate(state, TWELVE_A_YEAR);
  const putIn = totalPutIn(state);
  const main = { width: 1.75, dash: "6 4", bold: true };
  return [
    {
      ...main,
      value: promise,
      title: `The promise, ${promiseName()}`,
      sub: `${money(promise)} · ${reached} of ${count} got there`,
      stroke: INK,
    },
    {
      ...main,
      value: promise / 2,
      title: "Half wrong",
      sub: `${money(promise / 2)} · ${count - reachedHalf} of ${count} fell below`,
      stroke: MISS,
      color: MISS,
    },
    // when the deposits are yearly, 12% a year is the promise itself
    ...(yearly()
      ? []
      : [
          {
            value: twelve,
            title: "12% a year",
            sub: money(twelve),
            stroke: FAINT,
            width: 1,
            dash: "3 3",
          },
        ]),
    { value: putIn, title: "Put in", sub: money(putIn), stroke: FAINT, width: 1, dash: "2 3" },
  ];
}

function stretchNote(goals, wide) {
  const bars =
    "Each bar is one stretch, shaded by its share of the promise: blue at or above it, red below. ";
  if (!wide) return bars + goals.map((goal) => `${goal.title}: ${goal.sub}`).join(". ") + ".";
  const faint = (yearly() ? "" : "12% a year and ") + "what went in.";
  return bars + "Dashed lines mark the promise and half of it; fainter ones, " + faint;
}

/** The bars, an outline around the middle one, and a caret above the picked one. */
function barMarks(bars, middleBar, pickedBar, barWidth) {
  const shape = {
    x1: "left",
    x2: "right",
    y1: () => 0,
    y2: "balance",
    key: "i",
    inset: barWidth > 6 ? 0.5 : 0.2,
  };
  const outline = { fill: "none", stroke: INK, strokeWidth: 1.5 };
  const caret = {
    id: "picked",
    x: "center",
    y: "balance",
    text: () => "▼",
    key: "i",
    anchor: "middle",
    dy: -6,
    fontSize: 12,
    fill: INK,
  };
  return [
    rect(bars, { id: "stretches", ...shape, color: "color" }),
    decorative(rect([middleBar], { id: "middle", ...shape, ...outline })),
    ...(pickedBar ? [decorative(text([pickedBar], caret))] : []),
  ];
}

const goalMarks = (goals) =>
  goals.map((goal, k) =>
    decorative(
      ruleY([goal.value], {
        id: `goal-${k}`,
        stroke: goal.stroke,
        strokeWidth: goal.width,
        strokeDasharray: goal.dash,
      }),
    ),
  );

/** The middle stretch’s balance, above its bar, moved up past any reference line it would sit on. */
function middleLabel(bar, promise, y) {
  const values = [promise, promise / 2];
  if (!yearly()) values.push(endAtSteadyRate(state, TWELVE_A_YEAR));
  let labelY = y(bar.balance) - 8;
  for (const ruleAt of values.map(y).sort((a, b) => b - a)) {
    if (ruleAt > labelY - 13 && ruleAt < labelY + 4) labelY = ruleAt - 5;
  }
  const label = { x: bar.center, y: bar.balance, words: `Middle: ${money(bar.balance)}` };
  return decorative(
    text([label], {
      id: "mid-label",
      x: "x",
      y: "y",
      text: "words",
      key: "words",
      anchor: "middle",
      dy: labelY - y(bar.balance),
      fontSize: 12,
      fontWeight: 600,
      fill: INK,
      stroke: "var(--surface-raised)",
      strokeWidth: 4,
      paintOrder: "stroke",
    }),
  );
}

const leastName = (sorted) => `${yearSpan(sorted[0])}: the least`;
const mostName = (sorted) => `${yearSpan(sorted.at(-1))}: the most`;

/** Sorted by balance, the two ends are named under the axis, flush with the plot’s edges. */
function endLabels(sorted) {
  const ends = [
    { x: 0, words: leastName(sorted), anchor: "start" },
    { x: sorted.length, words: mostName(sorted), anchor: "end" },
  ];
  return ends.map(({ x, words, anchor }, k) =>
    decorative(
      text([{ x, y: 0, words }], {
        id: `end-${k}`,
        x: "x",
        y: "y",
        text: "words",
        key: "words",
        anchor,
        dy: 18,
        fontSize: 12,
        fill: FAINT,
      }),
    ),
  );
}

/** A line at the year the book came out, when a stretch ended that year, labeled on whichever side has room. */
function bookYearMark(stretches, top, barWidth, wide) {
  const { book, short, year } = QUOTES[state.q];
  const firstEnd = stretches[0].last;
  if (year < firstEnd || year > stretches.at(-1).last) return [];
  const at = year - firstEnd + 0.5;
  const nearRightEdge = at > stretches.length - (wide ? 240 : 90) / barWidth; // the label’s width, with some to spare
  return refLine(at, {
    axis: "x",
    label: `${wide ? book : short}, ${year}`,
    at: top,
    ...(nearRightEdge ? { anchor: "end", dx: -5 } : { dx: 5 }),
    dy: -10,
  });
}

function stretchAxis(bars, sorted, byYear, wide) {
  const step = yearStep(bars.length);
  const ticks = byYear ? bars.filter((bar) => bar.stretch.last % step === 0) : [];
  let label;
  if (byYear) label = "Year the stretch ended";
  else if (!wide) label = `${leastName(sorted)} · ${mostName(sorted)}`;
  return {
    scale: scaleLinear().domain([0, bars.length]),
    axis: {
      label,
      ticks: {
        values: ticks.map((bar) => bar.center),
        format: (v) => String(bars[Math.floor(v)].stretch.last),
      },
    },
  };
}

function stretchTip(stretch, { series, promise, middle }) {
  return {
    title: `${shortName(series)}, ${yearSpan(stretch)}${stretch === middle ? " (the middle stretch)" : ""}`,
    rows: [
      ["Ended with", money(stretch.balance)],
      ["The promise", money(promise)],
      ["Share of the promise", share(stretch.balance / promise)],
      ["Put in", money(totalPutIn(state))],
      ["Years averaged", `${pct(stretch.averaged)} a year`],
      ["Years grew", `${pct(stretch.grew)} a year`],
    ],
  };
}

/** Clicking a bar opens its stretch below; clicking it again closes it. */
function togglePick(stretch) {
  state.pick = state.pick === stretch.first ? null : stretch.first;
  render();
  if (state.pick != null) {
    $("#pick-fig").scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

function addStretchData({ series, stretches, promise }) {
  const columns = [
    { key: yearSpan, label: "Stretch" },
    { key: "balance", label: "Ended with", numeric: true, format: money },
    {
      key: (o) => o.balance / promise,
      label: "Share of the promise",
      numeric: true,
      format: share,
    },
    { key: "averaged", label: "Years averaged", numeric: true, format: (v) => pct(v) },
    { key: "grew", label: "Years grew", numeric: true, format: (v) => pct(v) },
  ];
  figureData($("#chart-fig"), stretches, columns, {
    caption: `${planName()}, every ${state.total}-year stretch of ${shortName(series)}; the promise is ${money(promise)}`,
    name: `every-time-${state.freq}-${state.amt}-${state.pay}-${state.total}-${series.key}`,
    csv: stretches.map((o) => ({
      first_year: o.first,
      last_year: o.last,
      deposit: state.amt,
      every: state.freq,
      years_paying: state.pay,
      put_in: Math.round(totalPutIn(state)),
      balance: Math.round(o.balance),
      promise: Math.round(promise),
      yearly_average: +o.averaged.toFixed(5),
      yearly_growth: +o.grew.toFixed(5),
    })),
  });
}

// ---------- the spread, in a table
const boldIf = (row, words) => (row.bold ? `<b>${words}</b>` : words);
const spreadTable = table($("#dist"), {
  columns: [
    {
      key: "label",
      label: "",
      rowHeader: true,
      sort: false,
      cell: (row) =>
        boldIf(row, row.label) + (row.sub ? `<span class="bb-subline">${row.sub}</span>` : ""),
    },
    {
      key: "balance",
      label: "Ending balance",
      numeric: true,
      sort: false,
      format: (v, row) => boldIf(row, money(v)),
    },
    {
      key: "share",
      label: "Share of the promise",
      numeric: true,
      sort: false,
      format: (v, row) => boldIf(row, share(v)),
    },
  ],
  className: "bb-table--nums bb-table--compact",
});

function spreadRows({ sorted, promise, middle }) {
  const row = (label, balance, sub) => ({ label, sub, balance, share: balance / promise });
  const stretchRow = (label, stretch) => row(label, stretch.balance, yearSpan(stretch));
  // the balance this far up the sorted stretches: 0.9 beats nine in ten
  const at = (quantile) => sorted[Math.round(quantile * (sorted.length - 1))].balance;
  const enough = sorted.length >= 10; // too few stretches to speak of 1 in 10

  const rows = [
    { ...row("The promise", promise, yearly() ? "12% every year" : "1% every month"), bold: true },
  ];
  if (!yearly()) {
    rows.push(row("12% a year", endAtSteadyRate(state, TWELVE_A_YEAR), "about 0.95% a month"));
  }
  rows.push(stretchRow("Best", sorted.at(-1)));
  if (enough) {
    rows.push(row("1 in 10 did better than", at(0.9)), row("1 in 4 did better than", at(0.75)));
  }
  rows.push(stretchRow("Middle", middle));
  if (enough) {
    rows.push(row("1 in 4 did worse than", at(0.25)), row("1 in 10 did worse than", at(0.1)));
  }
  rows.push(stretchRow("Worst", sorted[0]), row("Put in", totalPutIn(state), "no growth at all"));
  return rows;
}

// ---------- one picked stretch, month by month
const PICK_HEIGHT = 320;

function drawPick() {
  const stretch = currentSurvey?.stretches.find((o) => o.first === state.pick);
  $("#pick-cap").hidden = !stretch;
  $("#pick-fig").hidden = !stretch;
  $("#pick-hint").hidden = Boolean(stretch) || !currentSurvey;
  if (!stretch) {
    state.pick = null;
    chart($("#pick-chart"), null);
    return;
  }
  const { series, promise } = currentSurvey;
  const months = followMonths(state, series, stretch);
  const picked = {
    stretch,
    promise,
    months,
    // each December, for the hover points and the data table
    yearEnds: range(stretch.first, stretch.last).map((year, i) => ({
      i,
      year,
      r: series.returns[year - series.first],
      ...months[12 * (i + 1)],
    })),
    name: `${shortName(series)}, ${yearSpan(stretch)}`,
    reached: stretch.balance >= promise,
  };
  drawPickCaption(picked);
  drawPickChart(picked);
  addPickData(picked);
}

const lastDepositYear = (stretch) => stretch.first + state.pay - 1;

function drawPickCaption({ stretch, promise, months, name }) {
  const stop = months[12 * state.pay];
  const atLastDeposit =
    state.pay < state.total
      ? `At the end of ${lastDepositYear(stretch)}, the last year money went in, it held ${money(stop.balance)}, against ${money(stop.promise)} at ${promiseName()}. `
      : "";
  $("#pick-cap").innerHTML =
    `<b>${name}.</b> ${planName()} ended with <b>${money(stretch.balance)}</b>, ${share(stretch.balance / promise)} of the promised ${money(promise)}. ` +
    atLastDeposit +
    `Its years <em>averaged</em> ${pct(stretch.averaged)} and <em>grew</em> ${pct(stretch.grew)} a year. <button class="bb-btn bb-btn--quiet bb-btn--sm" type="button" id="pick-close">Close</button>`;
  $("#pick-close").addEventListener("click", () => {
    state.pick = null;
    render();
  });
  $("#pick-title").textContent = `${name}: ${planName()}, month by month`;
}

function drawPickChart(picked) {
  const { stretch, months, yearEnds, name, reached } = picked;
  const color = reached ? HIT : MISS;
  const lastMonth = months.length - 1;
  const top = Math.max(months.at(-1).promise, ...months.map((p) => p.balance)) * 1.06;
  const labels = pickLabels(picked, color);

  const definition = (width) => {
    const wide = isWide(width);
    const margin = margins(width);
    $("#pick-note").textContent = pickNote(labels, reached, wide);
    return defineChart({
      marks: [
        ...pickLines(months, color),
        ...(state.pay < state.total ? lastDepositMark(stretch, top) : []),
        ...(wide ? sideLabels(labels, lastMonth, pixels(PICK_HEIGHT, margin, top)) : []),
        crosshair({ x: true, y: false }),
        // invisible: the hover points
        dot(yearEnds, {
          id: "years",
          x: "month",
          y: "balance",
          key: "i",
          r: 4,
          fill: color,
          fillOpacity: 0,
          strokeOpacity: 0,
        }),
      ],
      scales: { x: monthAxis(stretch, lastMonth, wide), y: moneyAxis(top) },
      margin,
      theme,
      focus: "nearest-x",
      tooltip: tipRows((point) => pickTip(point, stretch, color)),
    });
  };
  chart($("#pick-chart"), definition, {
    height: PICK_HEIGHT,
    label: `${name}, month by month: what the money held, what ${promiseName()}${yearly() ? "" : " and 12% a year"} would hold, and what went in`,
  });
}

/** The four lines’ labels, for the right margin or the note. */
function pickLabels({ stretch, promise, months }, color) {
  const end = months.at(-1);
  const twelve = { value: end.twelve, title: "12% a year", sub: money(end.twelve) };
  return [
    {
      value: end.promise,
      title: `The promise, ${promiseName()}`,
      sub: money(end.promise),
      bold: true,
    },
    ...(yearly() ? [] : [twelve]),
    {
      value: end.balance,
      title: "What it actually held",
      sub: `${money(end.balance)} · ${share(stretch.balance / promise)}`,
      bold: true,
      color,
    },
    { value: end.putIn, title: "Put in", sub: money(end.putIn) },
  ];
}

function pickNote(labels, reached, wide) {
  const ends = labels.map((label) => `${label.title}, ${label.sub}`).join("; ");
  return (
    `The solid line is what the money held, ${reached ? "blue: it reached" : "red: it fell short of"} the promise. Dashed: the promise, ${promiseName()}` +
    (yearly() ? "" : "; finer dashes, 12% a year") +
    "; dotted, what went in." +
    (wide ? "" : ` At the end: ${ends}.`)
  );
}

function pickLines(months, color) {
  const line = (id, y, style) => decorative(lineY(months, { id, x: "month", y, ...style }));
  const faint = { stroke: FAINT, strokeWidth: 1 };
  return [
    line("put", "putIn", { ...faint, strokeDasharray: "2 3" }),
    ...(yearly() ? [] : [line("y12", "twelve", { ...faint, strokeDasharray: "3 3" })]),
    line("prom", "promise", { stroke: INK, strokeWidth: 1.75, strokeDasharray: "6 4" }),
    line("bal", "balance", { stroke: color, strokeWidth: 2.5 }),
  ];
}

/** Where money stops going in: at the start of the last paying year when it’s yearly, at its end when it’s monthly. */
function lastDepositMark(stretch, top) {
  return refLine(yearly() ? 12 * (state.pay - 1) : 12 * state.pay, {
    axis: "x",
    label: `Last deposit, ${yearly() ? "Jan" : "Dec"} ${lastDepositYear(stretch)}`,
    at: top,
    dy: -10,
    dx: 5,
  });
}

function monthAxis({ first, last }, lastMonth, wide) {
  // the first year, then the round ones that leave it room
  const step = yearStep(state.total);
  const labeled = (year) =>
    year === first || (year % step === 0 && year - first >= Math.max(2, step / 2));
  return {
    scale: scaleLinear().domain([0, lastMonth]),
    axis: {
      label: wide
        ? `Each month, from the first deposit in January ${first} to the end of December ${last}`
        : `Each month, January ${first} to December ${last}`,
      ticks: {
        values: range(first, last)
          .filter(labeled)
          .map((year) => 12 * (year - first)),
        format: (v) => String(first + v / 12),
      },
    },
  };
}

const pickTip = (point, stretch, color) => ({
  title: `End of ${point.year} (year ${point.year - stretch.first + 1} of ${state.total})`,
  rows: [
    ["That year’s return", pct(point.r)],
    ["Held", money(point.balance), color],
    [`At ${promiseName()}`, money(point.promise)],
    ["Share of that", share(point.balance / point.promise)],
    yearly() ? null : ["At 12% a year", money(point.twelve)],
    ["Put in so far", money(point.putIn)],
  ],
});

function addPickData({ stretch, months, yearEnds, name }) {
  const dollars = { numeric: true, format: money };
  const columns = [
    { key: (p) => String(p.year), label: "Year" },
    { key: "r", label: "Return", numeric: true, format: (v) => pct(v) },
    { key: "balance", label: "Held at the end", ...dollars },
    { key: "promise", label: `At ${promiseName()}`, ...dollars },
    ...(yearly() ? [] : [{ key: "twelve", label: "At 12% a year", ...dollars }]),
    { key: "putIn", label: "Put in so far", ...dollars },
  ];
  figureData($("#pick-fig"), yearEnds, columns, {
    caption: `${name}: ${planName()}, at the end of each year`,
    name: `every-time-${stretch.first}-${stretch.last}-${state.freq}-${state.amt}-${state.pay}`,
    csv: months.map((p) => ({
      month: p.month,
      year: stretch.first + Math.floor(Math.max(0, p.month - 1) / 12),
      held: +p.balance.toFixed(2),
      promise: +p.promise.toFixed(2),
      at_12_a_year: +p.twelve.toFixed(2),
      put_in: p.putIn,
    })),
  });
}

function render() {
  readPalette();
  drawPromise();
  drawStretches();
  drawPick();
  writeHash();
}

// ---------- the number fields
const inputs = { amt: $("#in-amt"), pay: $("#in-pay"), total: $("#in-total") };
const syncInputs = (except) => {
  for (const key in inputs) if (key !== except) showField(inputs[key], state[key]);
};

// Putting money in can’t run past the end, so whichever was changed pulls the other along. While a number is being
// typed, each keystroke starts again from the plan as it was before the edit: typing 40 passes through 4 on the way,
// and the 4 must not leave the other field cut down to 4.
let beforeEdit = null;
const rememberPlan = () => {
  beforeEdit = Object.fromEntries(PLAN_NUMBERS.map((key) => [key, state[key]]));
};
function setNumber(key, raw) {
  if (beforeEdit) Object.assign(state, beforeEdit);
  const value = parseNumber(raw);
  if (!Number.isFinite(value)) return;
  state[key] = Math.round(clampField(inputs[key], value));
  if (key === "pay" && state.pay > state.total) state.total = state.pay;
  if (key === "total" && state.total < state.pay) state.pay = state.total;
}

function wireInput(key) {
  const input = inputs[key];
  input.addEventListener("focus", rememberPlan);
  input.addEventListener("input", () => {
    setNumber(key, input.value);
    syncInputs(key);
    render();
  });
  // the edit is finished
  input.addEventListener("change", () => {
    syncInputs();
    rememberPlan();
  });
  if (!isMoney(input)) return;
  stepMoney(
    input,
    () => state[key],
    (value) => {
      state[key] = value;
      rememberPlan();
      render();
    },
  );
}

// ---------- the address
function writeHash() {
  const params = new URLSearchParams();
  for (const key in DEFAULTS) if (state[key] !== DEFAULTS[key]) params.set(key, state[key]);
  history.replaceState(null, "", params.toString() ? "#" + params : location.pathname);
}

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  beforeEdit = null;
  Object.assign(state, DEFAULTS);
  for (const key of PLAN_NUMBERS) if (params.has(key)) setNumber(key, params.get(key));
  if (SERIES.some((series) => series.key === params.get("s"))) state.s = params.get("s");
  if (Object.hasOwn(QUOTES, params.get("q") || "")) state.q = params.get("q");
  if (params.get("freq") === "year") state.freq = "year";
  if (params.get("sort") === "growth") state.sort = "growth";
  if (/^\d{4}$/.test(params.get("pick") || "")) state.pick = +params.get("pick");
  rememberPlan();
  syncInputs();
}

// ---------- the other controls
const peek = peekBar($("#h-real"));

const seriesList = $("#series");
seriesList.innerHTML = SERIES.map((o) => `<option value="${o.key}">${o.name}</option>`).join("");
seriesList.addEventListener("change", () => {
  state.s = seriesList.value;
  render();
});

$("#reset").addEventListener("click", () => {
  Object.assign(state, DEFAULTS, { q: state.q }, QUOTES[state.q].plan);
  syncInputs();
  rememberPlan();
  render();
});
copyLink($("#copy"));

/** A segmented switch that sets one key of the state. */
const wireSwitch = (key) =>
  segmented($("#" + key), {
    onChange: (value) => {
      state[key] = value;
      render();
    },
  });
const switches = { freq: wireSwitch("freq"), sort: wireSwitch("sort") };

// ---------- startup
readHash();
for (const key in inputs) wireInput(key);
// a shared link opened while the page is already up changes only the hash
window.addEventListener("hashchange", () => {
  readHash();
  render();
});
window.addEventListener("themechange", render);
render();
