// What the parts of this page share: the settings, the series and their windows, the lifetime returns, the colors and
// the formats. Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js), which the page loads first.
import {
  average,
  compoundRate,
  fourFundReturn,
  growth,
  pct,
  range,
  stockReturn,
  vfinxReturn,
} from "../common.js";
import { cssVar, floatingTip } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { LIFETIMES } from "./filings.js";

const { HIST, FUNDS } = window;

export const WINDOWS = [5, 10, 20, 30, 40];
export const START = 10000; // the dollars each window begins with
export const FINANCIAL_PEACE = 1992; // Ramsey’s first book
// The Total Money Makeover came out in September 2003. In the grid its line sits at the start of 2003’s column: every
// window to its left had already ended, the record a reader of the book could have checked.
export const BOOK = 2003;

// ---------- settings
export const state = {
  measure: "avg", // or "cagr"
  target: 0.12,
  hideFunds: true,
  reach: 1, // the share of windows the safe rate has to hold for
  growthSeries: `S&P 500 index, 1928–${HIST.last}`,
  growthYears: 40,
  growthSort: "growth", // or "year"
};

// ---------- the series: returns holds one yearly return after another, from the first year on
const fundSeries = (name, sub, returnIn, ticker) => ({
  name,
  sub,
  ticker,
  first: FUNDS.first,
  returns: range(FUNDS.first, FUNDS.last).map(returnIn),
});
export const FOUR_FUNDS = fundSeries(
  "Four funds · 25% each",
  "a quarter of the money in each, rebalanced every January",
  fourFundReturn,
);
const EACH_FUND = FUNDS.funds.map(({ ticker, role, name }) =>
  fundSeries(
    `${ticker} · ${role}`,
    name,
    (year) => FUNDS.returns[ticker][year - FUNDS.first],
    ticker,
  ),
);
const VFINX = fundSeries(
  "VFINX · S&P 500 index fund",
  "Vanguard 500 Index Fund",
  vfinxReturn,
  "VFINX",
);
export const SP500 = {
  name: "S&P 500",
  first: HIST.first,
  returns: range(HIST.first, HIST.last).map(stockReturn),
};

/** The series with a single fund’s ticker. */
export const seriesOf = (ticker) => [...EACH_FUND, VFINX].find((s) => s.ticker === ticker);

/** The fund rows on show: the four individual funds stay hidden unless asked for. */
export const shownFunds = () =>
  state.hideFunds ? [FOUR_FUNDS, VFINX] : [FOUR_FUNDS, ...EACH_FUND, VFINX];

/** The rows of the summary tables: a series, and the first year its windows can start. */
export const tableRows = () => [
  ...shownFunds().map((series) => ({ series, from: series.first, name: series.name })),
  { series: SP500, from: FUNDS.first, name: `S&P 500 index, ${FUNDS.first}–${HIST.last}` },
  { series: SP500, from: 1928, name: `S&P 500 index, 1928–${HIST.last}` },
];

// ---------- windows
/** One window: the years’ returns, averaged and compounded. value is the one Measure picks. */
export function windowFrom(series, first, years) {
  const returns = series.returns.slice(first - series.first, first - series.first + years);
  const averaged = average(returns);
  const compounded = compoundRate(returns);
  const grew = growth(returns);
  return {
    first,
    last: first + years - 1,
    years,
    returns,
    averaged,
    compounded,
    growth: grew,
    became: START * grew,
    best: Math.max(...returns),
    worst: Math.min(...returns),
    value: state.measure === "avg" ? averaged : compounded,
  };
}

/** Every window of a length, the earliest starting in from or in the series’ first year, whichever is later. */
export function windowsOf(series, years, from = series.first) {
  const lastStart = series.first + series.returns.length - years;
  return range(Math.max(series.first, from), lastStart).map((first) =>
    windowFrom(series, first, years),
  );
}

export const reachedTarget = (win) => win.value >= state.target;

// ---------- lifetime returns: since each fund began, through the end of each year either side of the book
export const LIFETIME_YEARS = range(1998, FUNDS.last);
const AFTER_CHARGE = 0.9425; // what the 5.75% sales charge leaves to invest

/** A fund’s lifetime return to the end of a year, rolled there from the one figure it published. */
export function lifetime(fund, year) {
  const { first, returns } = seriesOf(fund.ticker);
  let grew = fund.growth || Math.pow(1 + fund.rate, fund.yearsTo(fund.knownAt));
  for (let y = fund.knownAt + 1; y <= year; y++) grew *= 1 + returns[y - first];
  for (let y = year + 1; y <= fund.knownAt; y++) grew /= 1 + returns[y - first];

  const years = fund.yearsTo(year);
  return {
    years,
    became: START * grew,
    rate: Math.pow(grew, 1 / years) - 1,
    rateAfterCharge: Math.pow(grew * AFTER_CHARGE, 1 / years) - 1,
  };
}

/** A single fund’s lifetime record, or undefined for the 25%-each row and the index. */
export const lifetimeOf = (series) => LIFETIMES.find((fund) => fund.ticker === series.ticker);

// ---------- colors: below the target toward chart red, at or above toward chart blue, both from the raised surface
export const palette = {};
/** Reads the theme’s colors, again after each theme change. */
export function readPalette() {
  palette.surface = cssVar("surface-raised");
  palette.reached = cssVar("chart-1");
  palette.short = cssVar("chart-5");
  palette.ink = cssVar("ink");
}

const channels = (hex) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** The raised surface, tinted: 0 is the surface, 1 the full color. */
function tint(hex, strength) {
  const to = channels(hex);
  const mixed = channels(palette.surface).map((v, i) => Math.round(v + (to[i] - v) * strength));
  return `rgb(${mixed.join(",")})`;
}

// How far from the target the color is full: 12 points below and 6 above, so 0% to 18% at a 12% target.
export const FULL_COLOR = { below: 0.12, above: 0.06 };
/** 0 at the target, 1 where the color is full. */
const distance = (rate) =>
  rate >= state.target
    ? Math.min(1, (rate - state.target) / FULL_COLOR.above)
    : Math.min(1, (state.target - rate) / FULL_COLOR.below);
const sideColor = (reached) => (reached ? palette.reached : palette.short);

/** The color of a square or bar. It starts at 0.4, so one near the target is still clearly on one side or the other. */
export const rateColor = (rate) =>
  tint(sideColor(rate >= state.target), 0.4 + 0.6 * distance(rate));

/** A table cell’s shade, lighter than the charts so the numbers stay readable. */
const cellShade = (reached, strength) => tint(sideColor(reached), 0.08 + 0.42 * strength);
export const rateShade = (rate) => cellShade(rate >= state.target, distance(rate));
/** For a share of windows: blue from half up, red below, deeper the further from half. */
export const shareShade = (share) =>
  cellShade(share >= 0.5, Math.min(1, Math.abs(share - 0.5) / 0.5));

// ---------- formats
/** A rate as people would say it: 12%, 11.5% */
export const plainRate = (v) => `${+(v * 100).toFixed(1)}%`.replace("-", "−");
export const targetText = () => plainRate(state.target);
export const measureName = () => (state.measure === "avg" ? "simple average" : "compound (CAGR)");
export const yearsText = (win) => `${win.first}–${win.last}`;
/** Like pct(), but with a hyphen for a minus sign, as the grid’s tip and the data tables print it. */
export const hyphenPct = (v) => (v * 100).toFixed(1) + "%";
/** With its sign, up or down: +31.5% */
export const signedPct = (v) => (v >= 0 ? "+" : "") + pct(v);

// ---------- the tip every part of the page shows under the pointer
const tip = floatingTip();
export const showTip = (event, html) => tip.show(html, event.clientX, event.clientY);
export const hideTip = () => tip.hide();
