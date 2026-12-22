// Funds' rate vs saver’s rate: the four funds' yearly returns drawn twice, every year the same width (time-weighted)
// and every year as wide as the saver’s average balance in it (money-weighted). Reads FUNDS (../explainer-4/funds.js).
// Drawn with Bluebonnet 1.2: rect bars (TanStack Charts) through chart(), refLine() for each rate, figureData() for
// the folded data and the PNG and CSV buttons, segmented() for the length and table() for every run.
import { defineChart, rect, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { $, compoundRate, fourFundReturn, money, monthlyRate, pct, range } from "../common.js";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  refLine,
  tipRows,
  valueAxis,
  zeroLine,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const FIRST_YEAR = window.FUNDS.first;
const LAST_YEAR = window.FUNDS.last;
const DEPOSIT = 625; // at the start of every month
const BOOK_RATE = 0.12;

// ---------- state
let savingYears = 40;
let current = null; // the run on the charts
let picked = null; // the year outlined in both charts and read out below them

// ---------- the model
/** What the deposits become at one steady yearly rate. */
function steadyBalance(rate, years) {
  const monthly = monthlyRate(rate);
  let balance = 0;
  for (let month = 0; month < years * 12; month++) balance = (balance + DEPOSIT) * (1 + monthly);
  return balance;
}

/** The steady yearly rate between lo and hi that ends at this balance, found by halving the gap. */
function rateFor(target, years, lo, hi) {
  for (let i = 0; i < 80; i++) {
    const middle = (lo + hi) / 2;
    if (steadyBalance(middle, years) < target) lo = middle;
    else hi = middle;
  }
  return (lo + hi) / 2;
}

/**
 * One saver’s run: each year’s return, average balance and dollars gained, then the rates it comes to.
 * The funds’ rate is time-weighted (TWRR), the saver’s money-weighted (MWRR), and balanceGrowth is the CAGR.
 */
function runSaver(start, reversed, count) {
  const years = range(start, start + count - 1);
  if (reversed) years.reverse();
  let balance = 0;
  const rows = years.map((year, slot) => {
    const fundReturn = fourFundReturn(year);
    const monthly = monthlyRate(fundReturn);
    const before = balance;
    let sum = 0;
    for (let month = 0; month < 12; month++) {
      balance += DEPOSIT;
      sum += balance;
      balance *= 1 + monthly;
    }
    return { year, slot, fundReturn, average: sum / 12, gain: balance - before - DEPOSIT * 12 };
  });
  return {
    start,
    reversed,
    rows,
    balance,
    fundsRate: fundsRateOver(rows),
    saverRate: rateFor(balance, count, -0.5, 0.6),
    balanceGrowth: Math.pow(balance / DEPOSIT, 1 / count) - 1,
  };
}

const fundsRateOver = (rows) => compoundRate(rows.map((row) => row.fundReturn));
const reachedBook = (rate) => rate >= BOOK_RATE - 5e-5; // 12.00% as shown counts

// ---------- formats
const rateText = (v) => pct(v, 2);
const signedPct = (v) => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + "%";
const shortYear = (year) => "’" + String(year).slice(2);

/** Signed and short: +$2.35M, −$40K */
function signedShortMoney(v) {
  const size = Math.abs(v);
  const amount = size >= 1e6 ? (size / 1e6).toFixed(2) + "M" : Math.round(size / 1000) + "K";
  return (v >= 0 ? "+$" : "−$") + amount;
}

function percentTick(v) {
  const size = Math.round(Math.abs(v * 100)) + "%";
  if (v > 0) return "+" + size;
  return v < 0 ? "−" + size : size;
}

// ---------- charts: a bar per year from 0 to its return
/** The rate is labeled in the right margin, past the bars; narrow screens leave it to the number above the chart. */
const marginFor = (width) => ({ top: 16, right: width >= 600 ? 128 : 12, bottom: 28, left: 48 });

/** The years as bars side by side. weighted: each as wide as the average balance that year. */
function layOutBars(rows, weighted) {
  let x = 0;
  return rows.map((row) => {
    const width = weighted ? row.average : 1;
    const bar = { ...row, x1: x, x2: x + width, center: x + width / 2, width };
    x += width;
    return bar;
  });
}

/** Year labels: every bar wide enough, else every fifth year, skipping any that would overlap the last one. */
function yearAxis(bars, total, pxPerUnit) {
  const ticks = [];
  let lastEdge = -Infinity;
  for (const bar of bars) {
    const width = bar.width * pxPerUnit;
    const center = bar.center * pxPerUnit;
    const labeled = width >= 22 || (bar.year % 5 === 0 && width >= 6);
    if (labeled && center - 12 > lastEdge) {
      ticks.push(bar.center);
      lastEdge = center + 12;
    }
  }
  const yearAt = new Map(bars.map((bar) => [bar.center, bar.year]));
  return {
    scale: scaleLinear().domain([0, total]),
    axis: { ticks: { values: ticks, format: (v) => shortYear(yearAt.get(v)) } },
  };
}

/** A line every 10%, with a little room past the best and worst years. */
function returnAxis(rows) {
  const returns = rows.map((row) => row.fundReturn);
  const lo = Math.min(-0.1, Math.floor((Math.min(...returns) - 0.02) * 10) / 10);
  const hi = Math.max(0.1, Math.ceil((Math.max(...returns) + 0.02) * 10) / 10);
  const count = Math.round((hi - lo) * 10) + 1;
  return valueAxis({
    domain: [lo, hi],
    nice: false,
    values: Array.from({ length: count }, (_, i) => Math.round(lo * 10 + i) / 10),
    format: percentTick,
  });
}

const yearBars = (bars, options) =>
  rect(bars, { x1: "x1", x2: "x2", y1: () => 0, y2: "fundReturn", key: "year", ...options });

/** Dollars gained above the bars that rose, or lost below the ones that fell. */
const gainLabels = (bars, id, dy) =>
  decorative(
    text(bars, {
      id,
      x: "center",
      y: "fundReturn",
      text: (bar) => signedShortMoney(bar.gain),
      key: "year",
      anchor: "middle",
      dy,
      fontSize: 11,
      fontWeight: 600,
      fill: "var(--ink)",
    }),
  );

const barTip = (bar, reversed) => ({
  title: `${bar.year}${reversed ? `, year ${bar.slot + 1} of saving` : ""}`,
  rows: [
    ["Funds returned", signedPct(bar.fundReturn)],
    ["Average balance", money(bar.average)],
    [bar.gain >= 0 ? "Gained" : "Lost", money(Math.abs(bar.gain))],
  ],
});

/** One chart of a run. weighted: the saver’s, with bars as wide as the balance; else the funds’, all the same width. */
function returnsChart(run, weighted) {
  return (width) => {
    const margin = marginFor(width);
    const bars = layOutBars(run.rows, weighted);
    const total = bars.at(-1).x2;
    const pxPerUnit = (width - margin.left - margin.right) / total;
    const inset = pxPerUnit > 6 ? 1 : 0;
    const roomy = bars.filter((bar) => weighted && bar.width * pxPerUnit >= 46);
    const rate = weighted ? run.saverRate : run.fundsRate;
    const rateLabel = `${rateText(rate)}, ${weighted ? "saver’s" : "funds'"} rate`;
    const pickedBar = bars.filter((bar) => bar.year === picked);

    return defineChart({
      marks: [
        ...zeroLine(),
        yearBars(bars, {
          id: "years",
          inset,
          color: (bar) => (bar.fundReturn >= 0 ? "Gain" : "Loss"),
        }),
        decorative(
          yearBars(pickedBar, {
            id: "picked",
            inset,
            fill: "none",
            stroke: "var(--chart-15)",
            strokeWidth: 3,
          }),
        ),
        gainLabels(
          roomy.filter((bar) => bar.fundReturn >= 0),
          "gain-up",
          -6,
        ),
        gainLabels(
          roomy.filter((bar) => bar.fundReturn < 0),
          "gain-down",
          14,
        ),
        ...refLine(rate, {
          label: margin.right > 100 ? rateLabel : undefined,
          at: total,
          anchor: "start",
          dx: 6,
          dy: 4,
          strong: weighted,
        }),
      ],
      scales: { x: yearAxis(bars, total, pxPerUnit), y: returnAxis(run.rows) },
      color: { domain: ["Gain", "Loss"], range: ["var(--chart-1)", "var(--chart-3)"] },
      margin,
      theme,
      tooltip: tipRows((bar) => barTip(bar, run.reversed)),
    });
  };
}

function drawCharts() {
  const { rows, reversed, fundsRate, saverRate } = current;
  const span = `${rows[0].year}–${rows.at(-1).year}${reversed ? " in reverse" : ""}`;
  const options = { height: 260, onPick: (bar) => pick(bar.year) };
  chart($("#sr-funds"), returnsChart(current, false), {
    ...options,
    label: `Yearly returns of the four funds, ${span}, each year the same width; funds' rate ${rateText(fundsRate)}`,
  });
  chart($("#sr-saver"), returnsChart(current, true), {
    ...options,
    label: `Yearly returns of the four funds, ${span}, each year as wide as the saver’s average balance that year; saver’s rate ${rateText(saverRate)}`,
  });
}

/** Outlines a year in both charts and reads it out below them. */
function pick(year) {
  picked = year;
  const row = current.rows.find((r) => r.year === year);
  const place = current.reversed ? ` (year ${row.slot + 1} of saving)` : "";
  $("#sr-readout").innerHTML =
    `<span><b>${row.year}</b>${place}: the funds returned <b>${signedPct(row.fundReturn)}</b>. ` +
    `The saver had about <b>${money(row.average)}</b> in the funds on average that year, so it ${row.gain >= 0 ? "gained" : "lost"} <b>${money(Math.abs(row.gain))}</b>.</span>`;
  drawCharts();
}

// ---------- the text and the data tables
/** The counts and sums inside the page’s text and formulas that depend on the length: <span data-n="months">. */
function fillLengthText() {
  const months = savingYears * 12;
  const texts = {
    years: savingYears,
    months,
    months1: months + 1,
    put: money(months * DEPOSIT),
    rest: months - 1,
    restusd: money((months - 1) * DEPOSIT),
  };
  document.querySelectorAll("[data-n]").forEach((el) => {
    el.textContent = texts[el.dataset.n];
  });
}

function showRates({ fundsRate, saverRate, balance, balanceGrowth }) {
  $("#sr-twrr").textContent = rateText(fundsRate);
  $("#sr-mwrr").textContent = rateText(saverRate);
  $("#sr-balance").textContent = money(balance);
  $("#sr-cagr").textContent = rateText(balanceGrowth);
}

/** Why the two rates differ in this run. */
function explainRates({ rows, reversed, fundsRate, saverRate, balance }, best, worst) {
  const points = (saverRate - fundsRate) * 100;
  const firstFive = signedPct(fundsRateOver(rows.slice(0, 5)));
  const lastFive = signedPct(fundsRateOver(rows.slice(-5)));
  $("#sr-why").innerHTML =
    `The saver’s rate is ${Math.abs(points).toFixed(2)} points ${points >= 0 ? "above" : "below"} the funds' rate, and the balance ends at ${money(balance)}. ` +
    `The first five years, when there was little money in, grew ${firstFive} a year. The last five, when most of it was in, grew ${lastFive}. ` +
    `The best year in dollars was ${best.year}, at ${signedShortMoney(best.gain)}, and the worst was ${worst.year}, at ${signedShortMoney(worst.gain)}.` +
    (reversed ? " Reversed, the funds' rate is unchanged; only the saver’s rate moves." : "");
}

function drawData({ start, reversed, rows }) {
  const columns = [
    { key: "year", label: "Year" },
    { key: (row) => row.slot + 1, label: "Year of saving" },
    { key: "fundReturn", label: "Funds' return", numeric: true, format: signedPct },
    { key: "average", label: "Average balance", numeric: true, format: money },
    { key: "gain", label: "Gained or lost", numeric: true, format: money },
  ];
  const name = `saver-rate-${savingYears}y-${start}${reversed ? "-reversed" : ""}`;
  const span = `${savingYears} years from ${start}${reversed ? ", reversed" : ""}`;
  figureData($("#sr-funds-fig"), rows, columns.slice(0, 3), {
    caption: `Yearly returns, ${span}`,
    name,
  });
  figureData($("#sr-saver-fig"), rows, columns, { caption: `$625 a month, ${span}`, name });
}

/** Works out the run the controls ask for and redraws everything from it. */
function draw() {
  current = runSaver(+$("#sr-start").value, $("#sr-rev").checked, savingYears);
  const { rows } = current;
  const best = rows.reduce((a, b) => (b.gain > a.gain ? b : a));
  const worst = rows.reduce((a, b) => (b.gain < a.gain ? b : a));
  fillLengthText();
  showRates(current);
  explainRates(current, best, worst);
  drawData(current);
  runTableRedraws.forEach((redraw) => redraw());
  const stillThere = picked && rows.some((row) => row.year === picked);
  pick(stillThere ? picked : worst.year);
}

// ---------- every run of each length, in a table per length; picking a row loads it into the charts
const RUN_LENGTHS = [40, 30, 20];

/** A box for one length: its heading, how many runs reached 12%, and room for the table. */
function addRunBox(runs, years) {
  const byFunds = runs.filter((run) => reachedBook(run.fundsRate)).length;
  const bySaver = runs.filter((run) => reachedBook(run.saverRate)).length;
  const box = document.createElement("div");
  box.innerHTML = `<h3 id="runs-${years}">${years} years<small>${runs.length} runs</small></h3><p>Reached 12%: funds' rate in ${byFunds} of ${runs.length}, saver’s rate in ${bySaver}.</p><div class="bb-table-wrap" id="runs-${years}-table"></div>`;
  $("#sr-all").appendChild(box);
  return box;
}

const rateColumn = (key, label, sub) => ({
  key,
  label: `${label}<span class="bb-subline">${sub}</span>`,
  numeric: true,
  sort: false,
  format: rateText,
  cls: (rate) => (reachedBook(rate) ? "hit" : undefined),
});

/** The two rows under the real runs: a steady 12%, and the steady rate that ends at half of its balance. */
function steadyRows(years) {
  const bookBalance = steadyBalance(BOOK_RATE, years);
  const halfBalance = bookBalance / 2;
  const halfRate = rateText(rateFor(halfBalance, years, 0, BOOK_RATE));
  const row = (start, rate, balance) => ({
    position: "bottom",
    cells: { start, fundsRate: rate, saverRate: rate, balance: money(balance) },
  });
  return [row("Steady 12%", "12.00%", bookBalance), row("Half wrong", halfRate, halfBalance)];
}

/** Builds the table for one length. Returns a function that redraws it, to move the highlight. */
function buildRunTable(years) {
  const starts = range(FIRST_YEAR, LAST_YEAR - years + 1);
  const runs = starts.map((start) => runSaver(start, false, years));
  const box = addRunBox(runs, years);
  const runTable = table(box.querySelector(".bb-table-wrap"), {
    className: "bb-table--nums bb-table--compact",
    columns: [
      {
        key: "start",
        label: "Years",
        text: true,
        rowHeader: true,
        sort: false,
        format: (start) => `${start}–${start + years - 1}`,
      },
      rateColumn("fundsRate", "Funds' rate", "TWRR"),
      rateColumn("saverRate", "Saver’s rate", "MWRR"),
      { key: "balance", label: "Ending balance", numeric: true, sort: false, format: money },
    ],
    rowId: (run) => run.start,
    onRow: (run) => loadRun(run.start, years),
    highlight: (run) => current && years === savingYears && run.start === +$("#sr-start").value,
    total: steadyRows(years),
  });
  const redraw = () => runTable.update(runs);
  redraw();
  return redraw;
}

function loadRun(start, years) {
  setLength(years, start);
  $("#sr-rev").checked = false;
  draw();
  $("#h-two").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- controls
/** Changes the years of saving, and lists the start years that leave room for them. */
function setLength(years, start) {
  savingYears = years;
  picked = null;
  lengthSwitch.set(String(years));
  const lastStart = LAST_YEAR - years + 1;
  const options = range(FIRST_YEAR, lastStart).map((year) => {
    const option = document.createElement("option");
    option.value = year;
    option.textContent = `${year} (to ${year + years - 1})`;
    return option;
  });
  $("#sr-start").replaceChildren(...options);
  $("#sr-start").value = Math.min(start, lastStart);
}

const lengthSwitch = segmented($("#sr-len"), {
  onChange: (value) => {
    const years = +value;
    setLength(years, years === 20 ? 2000 : FIRST_YEAR);
    draw();
  },
});
$("#sr-start").addEventListener("change", () => {
  picked = null;
  draw();
});
$("#sr-rev").addEventListener("change", draw);

// ---------- startup
const runTableRedraws = RUN_LENGTHS.map(buildRunTable);
setLength(savingYears, FIRST_YEAR);
draw();
