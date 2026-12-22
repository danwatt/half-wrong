// “Check my math somewhere else”: the same plan on Portfolio Visualizer, one half at a time. Its links carry a whole
// backtest. What it can’t do: start before 1972, raise a payment by a set percent (only by inflation), take cents, or
// stop deposits partway.
import { $, inflation, money, range, stockReturn } from "../common.js";
import { LAST, saveFrom } from "./model.js";
import { median, plural, shortMoney } from "./numbers.js";

const ADDRESS = "https://www.portfoliovisualizer.com/backtest-asset-class-allocation";
const FIRST = 1972; // where its data starts
const ITS_YEARS = LAST - FIRST + 1;
const DEPOSIT = 1; // its codes for what a payment does
const WITHDRAW = 2;

// the years picked in the two lists: when to start saving, and when to retire
const picked = { s: null, t: null };

/** Runs redraw() when another year is picked in either list. */
export function onYearPicked(redraw) {
  for (const key of ["s", "t"]) {
    $("#ck-" + key).addEventListener("change", (e) => {
      picked[key] = Number(e.target.value);
      redraw();
    });
  }
}

export function drawCheck(run, focus) {
  const saving = savingTest(run, focus);
  const retirement = retirementTest(run, focus);
  showTest($("#ck-save"), saving, () => describeSaving(saving));
  showTest($("#ck-ret"), retirement, () => describeRetirement(run, retirement));

  const any = saving.runs || retirement.runs;
  $("#ck-rows").hidden = !any;
  $("#ck-intro").innerHTML = any
    ? `Portfolio Visualizer is a separate tool with its own market data, going back to ${FIRST}. These links open it with your plan filled in, one half at a time, no account needed. It will ask you to accept its terms first.`
    : `I’d link your plan to Portfolio Visualizer, a separate tool with its own market data, but there’s nothing it can run. Its data starts in ${FIRST}, so a plan needs a starting balance or deposits, and has to fit between then and ${LAST}.`;
  const notes = any ? notesOn(run, saving, retirement) : [];
  $("#ck-notes").innerHTML = notes.length
    ? `<ul>${notes.map((note) => `<li>${note}</li>`).join("")}</ul>`
    : "";
}

// ---------- the two halves, as backtests it can run
// { runs, from, years, start, payment, operation, withInflation, yearly }: runs says whether there is anything to run

function savingTest(run, focus) {
  const { plan, savingYears } = run;
  const depositYears = Math.min(plan.cy, savingYears);
  const payment = depositYears ? Math.round(plan.amt) : 0;
  const years = payment ? depositYears : savingYears; // deposits that stop early: check the years they were going in
  const start = Math.round(plan.bal + (payment ? plan.amt : 0)); // the first deposit is there on day one
  const from = pickYear("s", start > 0 ? years : 0, focus);
  return {
    runs: from != null,
    from,
    years,
    start,
    payment,
    operation: DEPOSIT,
    withInflation: payment > 0 && plan.craise && plan.cg > 0,
    yearly: plan.freq === "year",
  };
}

function retirementTest(run, focus) {
  const { plan, savingYears, retirementYears } = run;
  const from = pickYear("t", retirementYears, focus);
  // that retirement’s own saving years, or in the mix the picked stretch’s
  const savedFrom = run.continuous ? from - savingYears : focus?.s;
  const start = from == null ? 0 : Math.round(balanceToRetireOn(run, savedFrom));
  const payment = Math.round((start * plan.pay) / 1200);
  return {
    runs: from != null && start > 0,
    from,
    savedFrom,
    years: retirementYears,
    start,
    payment,
    operation: WITHDRAW,
    withInflation: payment > 0 && plan.praise && plan.pg > 0,
    yearly: false,
  };
}

function balanceToRetireOn({ plan, savingYears, savings }, savedFrom) {
  if (!savingYears) return plan.bal;
  if (savedFrom != null) return saveFrom(plan, savedFrom).balance;
  return median(savings.map((saving) => saving.balance)); // a typical one
}

/**
 * Fills a list with the years its data has room for, and returns the one picked: the year in focus on the charts, or
 * the last pick, or the latest year. Null when there are none.
 */
function pickYear(key, years, focus) {
  const starts = years ? range(FIRST, LAST - years + 1) : [];
  if (focus && starts.includes(focus[key])) picked[key] = focus[key];
  if (!starts.includes(picked[key])) picked[key] = starts.at(-1) ?? null;
  $("#ck-" + key).innerHTML = starts
    .map((year) => `<option${year === picked[key] ? " selected" : ""}>${year}</option>`)
    .join("");
  return picked[key];
}

function linkTo({ from, years, start, payment, operation, withInflation, yearly }) {
  const query = new URLSearchParams({
    s: "y",
    mode: 2,
    timePeriod: 4,
    startYear: from,
    firstMonth: 1,
    endYear: from + years - 1,
    lastMonth: 12,
    calendarAligned: true,
    includeYTD: false,
    initialAmount: start,
    annualOperation: payment ? operation : 0,
    annualAdjustment: payment,
    inflationAdjusted: withInflation,
    annualPercentage: "0.0",
    frequency: yearly ? 4 : 2,
    rebalanceType: 1,
    portfolio1: "Custom",
    asset1: "LargeCapBlend",
    allocation1_1: 100,
  });
  return `${ADDRESS}?${query}`;
}

/**
 * My answer on its terms: payments at the end of each month (or year), following prices month by month if they are
 * raised. ranOut is the calendar year the money ran out, or null.
 */
function onItsTerms({ from, years, start, payment, operation, withInflation, yearly }) {
  const sign = operation === DEPOSIT ? 1 : -1;
  let balance = start;
  let due = payment;
  for (const year of range(from, from + years - 1)) {
    const monthGrowth = Math.pow(1 + stockReturn(year), 1 / 12);
    const monthInflation = withInflation ? Math.pow(1 + inflation(year), 1 / 12) : 1;
    for (let month = 1; month <= 12; month++) {
      balance *= monthGrowth;
      due *= monthInflation;
      if (yearly && month < 12) continue;
      if (operation === WITHDRAW && balance < due) return { balance: 0, ranOut: year };
      balance += sign * due;
    }
  }
  return { balance, ranOut: null };
}

// ---------- the words
/** Fills a row with what the test does and a link that runs it, or hides the row. */
function showTest(row, test, describe) {
  row.hidden = !test.runs;
  if (!test.runs) return;
  row.querySelector(".ck-text").innerHTML = describe();
  row.querySelector("a").href = linkTo(test);
}

const risingText = (test) => (test.withInflation ? ", rising with inflation," : "");

function describeSaving(test) {
  const { from, years, start, payment, yearly } = test;
  const what = payment
    ? `${money(payment)} a ${yearly ? "year" : "month"}${risingText(test)}`
    : `${money(start)} left alone`;
  return `${what} through ${from + years - 1}. I get <b>${shortMoney(onItsTerms(test).balance)}</b>.`;
}

function describeRetirement({ savingYears }, test) {
  const { years, start, savedFrom, payment } = test;
  const typical = savingYears > 0 && savedFrom == null;
  let balance = shortMoney(start);
  if (typical) balance += ", the typical balance";
  else if (savingYears) {
    balance = `the ${balance} saved from ${savedFrom} to ${savedFrom + savingYears - 1}`;
  }
  const pay = payment
    ? `${typical ? "," : ""} and take ${money(payment)} a month${risingText(test)}`
    : ", take nothing out, and wait";
  const answer = onItsTerms(test);
  const result = answer.ranOut
    ? `I have it running out in <b>${answer.ranOut}</b>`
    : `I get <b>${shortMoney(answer.balance)}</b> left`;
  return `Start with ${balance}${pay} for ${plural(years, "year")}. ${result}.`;
}

function notesOn(run, saving, retirement) {
  const { savingYears, retirementYears } = run;
  const notes = [
    `<b>Look at End Balance.</b> $0.00 means the money ran out, and the last year under Annual Returns is when. Skip its CAGR, which counts deposits as growth and withdrawals as losses.`,
    `<b>Expect it to be close, not equal.</b> For most years it uses a real S&amp;P 500 index fund, costs included, so it usually ends lower than mine. Small gaps add up over decades, most of all for retirements that start in the 1970s.`,
  ];
  if (saving.withInflation || retirement.withInflation) {
    notes.push(raisesNote(run.plan, saving, retirement));
  }
  if (saving.runs && saving.payment && saving.years < savingYears) {
    notes.push(
      `<b>Only the deposit years.</b> It can’t stop deposits partway, so the saving link covers the ${plural(saving.years, "year")} they were going in.`,
    );
  }
  if (saving.start > 0 && saving.years > ITS_YEARS) {
    notes.push(
      `<b>No link for the saving.</b> Its data covers ${ITS_YEARS} years, and your saving takes ${saving.years}.`,
    );
  }
  if (retirementYears > ITS_YEARS) {
    notes.push(
      `<b>No link for the retirement.</b> Its data covers ${ITS_YEARS} years, and your retirement takes ${retirementYears}.`,
    );
  }
  if (run.real) {
    notes.push(`<b>Plain dollars.</b> The numbers in this section aren’t adjusted for inflation.`);
  }
  return notes;
}

function raisesNote(plan, saving, retirement) {
  const raised = [];
  const rates = new Set();
  if (saving.withInflation) {
    raised.push("deposits");
    rates.add(`${plan.cg}%`);
  }
  if (retirement.withInflation) {
    raised.push("pay");
    rates.add(`${plan.pg}%`);
  }
  return `<b>Raises follow inflation here.</b> It can’t raise ${raised.join(" or ")} by a set percent, so I worked out my numbers above the same way. They won’t match the charts, which use your ${[...rates].join(" and ")}.`;
}
