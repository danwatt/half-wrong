// The retirement model behind both charts on this page, realworld.js and spread.js: $500,000 in one investment, paying
// a check at the end of each month and raising it every January. The rules are laid out on model/.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js) through common.js.
import {
  fourFundReturn,
  inflation,
  monthlyRate,
  range,
  stockReturn,
  vfinxReturn,
} from "../common.js";

export const NEST_EGG = 5e5;
export const BOOK_DRAW = 0.08 * NEST_EGG; // the book’s 8%: $40,000 the first year
export const LENGTHS = [20, 25, 30, 40];
export const LAST = window.HIST.last;

/** When the books came out: The Total Money Makeover in September 2003, and Financial Peace, Ramsey’s first. */
export const BOOK = 2003 + 8.5 / 12;
export const FIRST_BOOK = 1992;

export const SERIES = [
  {
    key: "sp",
    name: "S&P 500 index",
    long: "the S&P 500 index (no costs)",
    first: 1926,
    returnIn: stockReturn,
  },
  {
    key: "vf",
    name: "VFINX",
    long: "VFINX, Vanguard 500 Index Fund",
    first: window.FUNDS.first,
    returnIn: vfinxReturn,
  },
  {
    key: "four",
    name: "Four funds",
    long: "Ramsey’s four funds, 25% each",
    first: window.FUNDS.first,
    returnIn: fourFundReturn,
  },
];

export const OUTCOME = {
  kept: "Kept up with inflation",
  shrank: "Lasted, but shrank",
  out: "Ran out of money",
};

/**
 * One retirement: the first year’s pay in twelve checks at the end of each month, the rest growing at that year’s
 * return spread evenly over its months. Each January the check is raised by the past year’s inflation, or by a flat
 * rate when raise is set. Keeping up is always judged against actual prices.
 * One that hasn’t finished yet (underway) runs through the last year of data and is judged as it stands.
 */
export function retire(series, start, length, { draw = BOOK_DRAW, raise } = {}) {
  const planned = start + length - 1;
  let balance = NEST_EGG;
  let pay = draw;
  let prices = 1; // what $1 of goods in the first January costs now
  let paid = 0;
  let ranOut = null; // the year the money ran out
  const path = []; // year by year, as each one ended

  for (const year of range(start, Math.min(planned, LAST))) {
    const rate = monthlyRate(series.returnIn(year));
    const paidBefore = paid;
    for (let month = 0; month < 12; month++) {
      balance *= 1 + rate; // a month’s growth, then the check
      if (balance < pay / 12) {
        paid += balance;
        balance = 0;
        ranOut = year;
        break;
      }
      balance -= pay / 12;
      paid += pay / 12;
    }
    const rise = inflation(year);
    path.push({
      year,
      returned: series.returnIn(year),
      inflation: rise,
      paid: paid - paidBefore,
      balance,
      needed: NEST_EGG * prices * (1 + rise), // to have kept pace with prices
      real: balance / (prices * (1 + rise)), // in dollars of the first year
    });
    if (ranOut) break;
    prices *= 1 + rise;
    pay *= 1 + (raise ?? rise);
  }

  const real = balance / prices;
  const lasted = real >= NEST_EGG ? "kept" : "shrank";
  return {
    series,
    start,
    length,
    underway: planned > LAST,
    ranOut,
    balance,
    real,
    paid,
    path,
    outcome: ranOut ? "out" : lasted,
  };
}
