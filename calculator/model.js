// The math: saving, then retiring, through every stretch of the record the plan allows. No drawing here.
import { compoundRate, inflation, monthlyRate, range, stockReturn } from "../common.js";

const FIRST = window.HIST.first;
export const LAST = window.HIST.last;
export const RECORD_YEARS = LAST - FIRST + 1;

/**
 * Saving through a run of yearly returns. Monthly contributions go in at the start of each month, a yearly one on
 * January 1, raised each January from the second year. balances and priceLevels start on day one, then have an entry
 * for the end of each year.
 */
function save(plan, returns, inflations) {
  const raise = plan.craise ? plan.cg / 100 : 0;
  let balance = plan.bal;
  let putIn = plan.bal;
  let prices = 1;
  const balances = [balance];
  const priceLevels = [prices];

  returns.forEach((r, i) => {
    const deposit = i < plan.cy ? plan.amt * Math.pow(1 + raise, i) : 0;
    if (plan.freq === "year") {
      balance = (balance + deposit) * (1 + r);
      putIn += deposit;
    } else {
      const monthly = monthlyRate(r);
      for (let month = 0; month < 12; month++) balance = (balance + deposit) * (1 + monthly);
      putIn += 12 * deposit;
    }
    prices *= 1 + inflations[i];
    balances.push(balance);
    priceLevels.push(prices);
  });

  const rate = returns.length ? compoundRate(returns) : null;
  return { balance, putIn, prices, balances, priceLevels, rate };
}

/**
 * Retirement from a balance of 1, since everything scales with the balance. The first year’s pay is a percent of it, in
 * twelve checks at the end of each month, raised each January. ranOut is the year of the retirement (1, 2, …) when the
 * balance couldn’t cover a check, or null; rate is the return over the full years before that.
 */
function retire(plan, returns, inflations) {
  const raise = plan.praise ? plan.pg / 100 : 0;
  let left = 1;
  let pay = plan.pay / 100;
  let paid = 0;
  let prices = 1;
  let ranOut = null;
  const balances = [left];
  const priceLevels = [prices];

  returns.forEach((r, i) => {
    const monthly = monthlyRate(r);
    for (let month = 0; month < 12 && !ranOut; month++) {
      left *= 1 + monthly;
      if (left < pay / 12) {
        paid += left;
        left = 0;
        ranOut = i + 1;
      } else {
        left -= pay / 12;
        paid += pay / 12;
      }
    }
    pay *= 1 + raise;
    prices *= 1 + inflations[i];
    balances.push(left);
    priceLevels.push(prices);
  });

  const fullYears = ranOut ? ranOut - 1 : returns.length;
  const rate = fullYears ? compoundRate(returns.slice(0, fullYears)) : null;
  return { left, paid, prices, ranOut, balances, priceLevels, rate };
}

// ---------- the two halves, through real years
/** Saving that began in January of a year. */
export function saveFrom(plan, start) {
  const years = range(start, start + plan.ny - 1);
  return { start, ...save(plan, years.map(stockReturn), years.map(inflation)) };
}

/** A retirement that began in January of a year, with how it turned out: "kept" up with prices, "shrank" or ran "out". */
function retireFrom(plan, start) {
  const years = range(start, start + plan.ry - 1);
  const retirement = retire(plan, years.map(stockReturn), years.map(inflation));
  return { start, outcome: outcomeOf(retirement), ...retirement };
}

function outcomeOf({ ranOut, left, prices }) {
  if (ranOut) return "out";
  return left / prices >= 1 - 1e-9 ? "kept" : "shrank";
}

/** The same plan at a steady rate, with no inflation. */
function runSteady(plan) {
  const steady = (years) => Array(years).fill(plan.steady / 100);
  const none = (years) => Array(years).fill(0);
  const saving = save(plan, steady(plan.ny), none(plan.ny));
  const retirement = retire(plan, steady(plan.ry), none(plan.ry));
  return {
    saving,
    retirement,
    pay: (saving.balance * plan.pay) / 100,
    end: saving.balance * retirement.left,
  };
}

// ---------- every stretch
/**
 * Runs the plan through history. In one continuous run, savings[i] and retirements[i] make pairs[i]; in the mix, every
 * saving stretch is paired with every retirement. shown(amount, prices) is an amount in the dollars picked.
 */
export function runHistory(plan) {
  const savingYears = plan.ny;
  const retirementYears = plan.ry;
  const continuous = plan.mode === "run";
  const real = plan.dollars === "real";
  const shown = (amount, prices) => (real ? amount / prices : amount);

  const { savingStarts, retirementStarts } = startYears(plan, continuous);
  const savings = savingStarts.map((start) => saveFrom(plan, start));
  const retirements = retirementStarts.map((start) => retireFrom(plan, start));
  const pair = (saving, retirement) => pairUp(plan, shown, saving, retirement);
  const pairs = continuous
    ? savings.map((saving, i) => pair(saving, retirements[i]))
    : savings.flatMap((saving) => retirements.map((retirement) => pair(saving, retirement)));

  return {
    plan,
    savingYears,
    retirementYears,
    continuous,
    real,
    shown,
    savings,
    retirements,
    pairs,
    steady: runSteady(plan),
  };
}

/** The years that saving and retirement can start in and still finish by the end of the record. */
function startYears(plan, continuous) {
  if (continuous) {
    const savingStarts = range(Math.max(FIRST, plan.from), LAST - plan.ny - plan.ry + 1);
    return { savingStarts, retirementStarts: savingStarts.map((start) => start + plan.ny) };
  }
  const savingStarts = range(Math.max(FIRST, plan.sfrom), LAST - plan.ny + 1);
  return {
    // with no saving years, every saving stretch is the same
    savingStarts: plan.ny ? savingStarts : savingStarts.slice(0, 1),
    retirementStarts: range(Math.max(FIRST, plan.rfrom), LAST - plan.ry + 1),
  };
}

/** One saving stretch and one retirement, with the plan’s amounts in the dollars picked. */
function pairUp(plan, shown, saving, retirement) {
  const pay = (saving.balance * plan.pay) / 100;
  const pricesAtEnd = saving.prices * retirement.prices;
  return {
    saving,
    retirement,
    outcome: retirement.outcome,
    start: shown(saving.balance, saving.prices), // the balance on the day of retiring
    pay: shown(pay, saving.prices),
    monthlyPay: shown(pay / 12, saving.prices),
    paid: shown(saving.balance * retirement.paid, pricesAtEnd),
    end: shown(saving.balance * retirement.left, pricesAtEnd),
  };
}

// ---------- the balance year by year, from the start of saving to the end of retirement
export function balancePath(run, { saving, retirement }) {
  const whileSaving = saving.balances.map((balance, i) =>
    run.shown(balance, saving.priceLevels[i]),
  );
  const whileRetired = retirement.balances.map((share, i) =>
    run.shown(saving.balance * share, saving.prices * retirement.priceLevels[i]),
  );
  return [...whileSaving, ...whileRetired.slice(1)];
}

export function steadyPath({ steady }) {
  const whileRetired = steady.retirement.balances.map((share) => share * steady.saving.balance);
  return [...steady.saving.balances, ...whileRetired.slice(1)];
}
