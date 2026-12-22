// Small helpers shared by the page scripts: lookups into the yearly records, the arithmetic every model repeats,
// number formats, and a few DOM helpers. Page-specific math stays with its page.
import { downloadCSV } from "./vendor/bluebonnet-1.2/bluebonnet-report.js";

export const $ = (selector) => document.querySelector(selector);

// ---------- yearly records, as decimals: 0.12 is 12%
// They read HIST (data.js) and FUNDS (explainer-4/funds.js), which the page loads first as classic scripts.
export const stockReturn = (year) => window.HIST.stocks[year - window.HIST.first];
export const inflation = (year) => window.HIST.infl[year - window.HIST.first];
/** VFINX, Vanguard’s S&P 500 index fund. */
export const vfinxReturn = (year) => window.FUNDS.compare.SP[year - window.FUNDS.first];
/** Ramsey’s four funds, a quarter of the money in each, rebalanced every January. */
export function fourFundReturn(year) {
  const { funds, returns, first } = window.FUNDS;
  return funds.reduce((sum, fund) => sum + returns[fund.ticker][year - first], 0) / funds.length;
}

// ---------- arithmetic
/** Whole numbers from one to the other, both included. */
export const range = (from, to) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
export const average = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
/** What $1 becomes after a run of yearly returns. */
export const growth = (returns) => returns.reduce((product, r) => product * (1 + r), 1);
/** The steady yearly rate that ends in the same place as these returns. */
export const compoundRate = (returns) => Math.pow(growth(returns), 1 / returns.length) - 1;
/** A yearly rate spread evenly over twelve months. */
export const monthlyRate = (yearly) => Math.pow(1 + yearly, 1 / 12) - 1;

// ---------- formats, with a true minus sign
const minus = (v) => (v < 0 ? "−" : "");
/** Whole dollars: $40,000 */
export const money = (v) => minus(v) + "$" + Math.round(Math.abs(v)).toLocaleString("en-US");
/** A decimal as a percentage: 0.119 is 11.9% */
export const pct = (v, digits = 1) => minus(v) + Math.abs(100 * v).toFixed(digits) + "%";

// ---------- DOM
/** A new SVG element, added to parent when there is one. */
export function svgEl(tag, attrs = {}, text, parent) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  if (text != null) el.textContent = text;
  parent?.appendChild(el);
  return el;
}

/**
 * Gives a hand-drawn figure a CSV button, or new rows for the one it has. (The buttons figureData() adds include a
 * PNG one, which needs a TanStack chart.)
 */
export function csvButton(figure, rows, name, cols) {
  let tools = figure.querySelector(".bb-chart__tools");
  if (!tools) {
    tools = document.createElement("div");
    tools.className = "bb-chart__tools bb-noprint";
    const above =
      figure.querySelector(".bb-chart__source") || figure.querySelector(".bb-chart__plot");
    above.after(tools);
  }
  let button = tools.querySelector(".bb-download");
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.className = "bb-download";
    button.textContent = "CSV";
    button.setAttribute("aria-label", "Download the data for this chart");
    button.addEventListener("click", () => {
      downloadCSV(button.csvRows, button.csvName + ".csv", button.csvCols);
    });
    tools.appendChild(button);
  }
  Object.assign(button, { csvRows: rows, csvName: name, csvCols: cols });
}
