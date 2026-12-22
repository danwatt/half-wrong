// The four funds in each share class, Class A and R-1 to R-6: tickers, yearly costs and calendar-year returns.
// The returns are in ../explainer-4/funds.js (Class A) and r-shares.js (the R classes), which the page loads first as
// classic scripts.
import { average, range } from "../common.js";

const { FUNDS, RSHARES } = window;

export const YEARS = range(FUNDS.first, FUNDS.last);
export const CLASSES = ["A", ...RSHARES.classes.map((c) => c.id)];

// ---------- what each class costs, copied by hand from the fund pages
// Expense ratios (gross = net) from each class’s Capital Group fund page, as of its latest prospectus:
// ICA 3/1/2026, GFA 11/1/2026, WGI 2/1/2026, NPF 12/1/2025. Percent a year, in the order of FUNDS.funds.
export const EXPENSES = {
  A: [0.55, 0.58, 0.73, 0.71],
  "R-1": [1.33, 1.37, 1.51, 1.49],
  "R-2": [1.36, 1.38, 1.51, 1.49],
  "R-3": [0.91, 0.93, 1.06, 1.05],
  "R-4": [0.61, 0.63, 0.76, 0.75],
  "R-5": [0.32, 0.34, 0.46, 0.45],
  "R-6": [0.27, 0.29, 0.41, 0.4],
};
/** The 12b-1 fee, which is part of the expense ratio. */
export const FEE_12B1 = {
  A: "0.24%",
  "R-1": "1.00%",
  "R-2": "0.75%",
  "R-3": "0.50%",
  "R-4": "0.25%",
  "R-5": "none",
  "R-6": "none",
};

// ---------- names and links
const CAPITAL_GROUP = "https://www.capitalgroup.com/individual/investments/mutual-funds/details/";
const FUND_CODES = { AIVSX: "ica", AGTHX: "gfa", CWGIX: "wgi", ANWPX: "npf" };

/** "Class A", but plain "R-6". */
export const className = (shareClass) => (shareClass === "A" ? "Class A" : shareClass);
/** R-6 is r6 in addresses, Capital Group’s and this page’s own. */
export const classCode = (shareClass) => shareClass.replace("-", "").toLowerCase();
/** A fund’s ticker in a share class. Funds go by their Class A ticker everywhere else. */
export const tickerIn = (fund, shareClass) =>
  shareClass === "A" ? fund : RSHARES.tickers[shareClass][fund];
export const fundPage = (fund, shareClass) =>
  `${CAPITAL_GROUP}${FUND_CODES[fund]}-${classCode(shareClass)}`;

// ---------- returns, lined up with YEARS
/** The first full year of a class’s record. */
export const firstYearOf = (shareClass) =>
  shareClass === "A" ? FUNDS.first : RSHARES.classes.find((c) => c.id === shareClass).first;

/** One fund’s yearly returns in one class: null before the class’s first full year. */
export function fundReturns(fund, shareClass) {
  if (shareClass === "A") return FUNDS.returns[fund];
  const first = firstYearOf(shareClass);
  return YEARS.map((y) => (y < first ? null : RSHARES.returns[shareClass][fund][y - first]));
}

/** The four-fund mix: 25% in each, rebalanced every January. */
export function mixReturns(shareClass) {
  const funds = FUNDS.funds.map((fund) => fundReturns(fund.ticker, shareClass));
  return YEARS.map((_, i) => {
    const returns = funds.map((fund) => fund[i]);
    return returns.includes(null) ? null : average(returns);
  });
}
