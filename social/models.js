// Every number on the social cards, computed from the same data and the same rules as ../inflation/, ../averages/
// and ../year-one/. Reads HIST (../data.js). Nothing here is typed in by hand except the book’s own figures
// (12%, 4%, 8%, $500,000, $40,000).
// Runs in the browser (window.MODELS) and in Node (module.exports) so check.js can print every figure. That makes it
// a classic script with its own copies of the helpers in common.js.
(function (root) {
  "use strict";
  const { HIST } = root;
  const FIRST = 1926; // the S&P 500’s record starts here
  const LAST = HIST.last;
  const BOOK = { year: 2003, inflation: 0.04, draw: 0.08, nestEgg: 5e5, firstYearPay: 4e4 };
  const YEARLY_GROWTH = 1.12; // the book’s 12%; written whole because 1 + 0.12 isn’t quite 1.12 in floating point

  const stockReturn = (year) => HIST.stocks[year - HIST.first];
  const inflationIn = (year) => HIST.infl[year - HIST.first];

  // ---------- arithmetic
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const sum = (values) => values.reduce((total, v) => total + v, 0);
  /** What $1 becomes after a run of yearly returns. */
  const growth = (rates) => rates.reduce((product, r) => product * (1 + r), 1);
  /** The steady yearly rate that ends in the same place as these returns. */
  const compoundRate = (rates) => Math.pow(growth(rates), 1 / rates.length) - 1;

  // ---------- inflation
  const inflationRate = (from, to) => compoundRate(range(from, to).map(inflationIn));
  const aboveBook = (year) => inflationIn(year) > BOOK.inflation;
  /** Every stretch of n years since 1926, placed at the year it ends. */
  const inflationStretches = (n) =>
    range(FIRST + n - 1, LAST).map((end) => {
      const start = end - n + 1;
      return { start, end, rate: inflationRate(start, end) };
    });

  const inflation = {
    years: range(FIRST, LAST).map((year) => ({ year, rate: inflationIn(year) })),
    century: inflationRate(FIRST, LAST),
    before: inflationRate(FIRST, BOOK.year - 1),
    since: inflationRate(BOOK.year, LAST),
    seventies: inflationRate(1973, BOOK.year - 1),
    above: range(FIRST, LAST).filter(aboveBook),
    aboveSince: range(BOOK.year, LAST).filter(aboveBook),
    stretches: Object.fromEntries([5, 10, 30, 40].map((n) => [n, inflationStretches(n)])),
  };

  // ---------- returns: simple average against compounded
  function stockStretch(from, to) {
    const yearly = range(from, to).map(stockReturn);
    return {
      years: yearly.length,
      average: sum(yearly) / yearly.length,
      compounded: compoundRate(yearly),
      growth: growth(yearly),
    };
  }
  const before = stockStretch(FIRST, BOOK.year - 1);
  const returns = {
    before,
    since: stockStretch(BOOK.year, LAST),
    // $10,000 from 1926 through 2002: at what it compounded, and at a steady simple average
    tenThousand: {
      actual: 1e4 * before.growth,
      atAverage: 1e4 * Math.pow(1 + before.average, before.years),
    },
  };

  // ---------- the perfect world: 12% and 4% every year, $40,000 from $500,000 raised 4% each January
  const monthlyRate = Math.pow(YEARLY_GROWTH, 1 / 12) - 1;
  // a dollar a year paid monthly, at the start of each month, costs the balance this much by December 31
  const monthlyFactor =
    ((1 + monthlyRate) * (Math.pow(1 + monthlyRate, 12) - 1)) / (12 * monthlyRate);
  const safeRate = BOOK.draw / monthlyFactor;

  /** A year of twelve checks, each paid at the start of its month. */
  function spendMonthly(balance, pay) {
    for (let month = 0; month < 12; month++) balance = (balance - pay / 12) * (1 + monthlyRate);
    return balance;
  }
  const spendInJanuary = (balance, pay) => (balance - pay) * YEARLY_GROWTH;

  /**
   * A retirement in the perfect world. spendYear(balance, pay) returns the balance a year later. real: the balance
   * after inflation, at the start and at the end of each year. gone: the year the money runs out, or null
   * if it lasts 150.
   */
  function retire(firstYearPay, spendYear) {
    let balance = BOOK.nestEgg;
    let pay = firstYearPay;
    let gone = null;
    const real = [balance];
    for (let year = 1; year <= 150 && gone == null; year++) {
      balance = spendYear(balance, pay);
      if (balance <= 0) {
        gone = year;
        balance = 0;
      }
      real.push(balance / Math.pow(1 + BOOK.inflation, year));
      pay *= 1 + BOOK.inflation;
    }
    return { firstYearPay, real, gone };
  }

  // ---------- when in the year the money leaves
  // Everything in the perfect world scales by 1.04 a year, so a plan keeps up forever exactly when year one ends at
  // $520,000. A payment made `t` of a year before December 31 would have grown 1.12^t by then; the factor is the
  // average over the year’s payments, and the most you can spend is 8% ÷ factor. (12% − 4% = 8% is exact for a
  // December 31 draw.)

  /** One year of month ends as [month, balance], with drops where payments leave. times: years before December 31. */
  function yearPath(times, balance, pay) {
    const path = [[0, balance]];
    for (let month = 0; month <= 12; month++) {
      const due = times.filter((t) => Math.abs(t - (12 - month) / 12) < 1e-9).length;
      if (due) {
        balance -= (due * pay) / times.length;
        path.push([month, balance]);
      }
      if (month < 12) {
        balance *= 1 + monthlyRate;
        path.push([month + 1, balance]);
      }
    }
    return path;
  }

  function describeTiming({ key, name, times }) {
    const factor = sum(times.map((t) => Math.pow(YEARLY_GROWTH, t))) / times.length;
    const spendYear = (balance, pay) => yearPath(times, balance, pay).at(-1)[1];
    return {
      key,
      name,
      times,
      factor,
      safeRate: BOOK.draw / factor,
      // after year one with the book’s $40,000
      yearOneEnd: BOOK.nestEgg * YEARLY_GROWTH - BOOK.firstYearPay * factor,
      yearOnePath: yearPath(times, BOOK.nestEgg, BOOK.firstYearPay),
      // to take $40,000 this way and still end the year up 4%
      nestEggNeeded: BOOK.nestEgg * factor,
      // how long the book’s 8% lasts this way, raised 4% a year
      gone: retire(BOOK.firstYearPay, spendYear).gone,
    };
  }

  // what each month’s check would have grown by December 31 (the bars behind the 1.0639)
  const missedGrowth = range(1, 12).map((month) => Math.pow(1 + monthlyRate, 13 - month) - 1);

  const perfectWorld = {
    monthlyRate,
    monthlyFactor,
    safeRate,
    monthly: retire(BOOK.firstYearPay, spendMonthly),
    january: retire(BOOK.firstYearPay, spendInJanuary),
    safe: retire(safeRate * BOOK.nestEgg, spendMonthly),
    nestEggNeeded: BOOK.firstYearPay / safeRate,
    firstYearGrowth: spendMonthly(BOOK.nestEgg, BOOK.firstYearPay) / BOOK.nestEgg - 1, // about 3.5%, not 4%
    yearOneTarget: BOOK.nestEgg * (1 + BOOK.inflation),
    timings: [
      { key: "december", name: "All on December 31", times: [0] },
      { key: "monthly", name: "Monthly", times: range(1, 12).map((month) => (13 - month) / 12) },
      { key: "january", name: "All on January 1", times: [1] },
    ].map(describeTiming),
    missedGrowth,
    averageMissed: sum(missedGrowth) / 12,
  };

  const MODELS = { BOOK, FIRST, LAST, inflation, returns, perfectWorld };
  if (typeof module !== "undefined") module.exports = MODELS;
  else root.MODELS = MODELS;
})(typeof window !== "undefined" ? window : globalThis);
