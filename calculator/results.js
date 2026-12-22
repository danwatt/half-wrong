// The answer in words and numbers: the tiles, the sentence under them, the table of every pair, and the message when no
// stretch of history fits.
import { $, money, pct } from "../common.js";
import { stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { drawsLines } from "./balance-chart.js";
import { LAST, RECORD_YEARS } from "./model.js";
import { count, median, plural, shortMoney, typedPct } from "./numbers.js";
import { yearRanOut } from "./outcomes.js";

const MAX_ROWS = 1500;

const lastedIn = (run) => run.pairs.filter((pair) => !pair.retirement.ranOut);
/** “1926 to 1966”: the years a list of stretches began. */
const startSpan = (stretches) => `${stretches[0].start} to ${stretches.at(-1).start}`;

/** One line for the bar at the bottom of a small screen. */
export function shortAnswer(run) {
  const all = run.pairs.length;
  if (!all) return "No stretch of history fits this plan";
  const lasted = lastedIn(run).length;
  return `Lasted all ${run.retirementYears} years in <b>${count(lasted)} of ${count(all)}</b> (${pct(lasted / all, 0)})`;
}

// ---------- the tiles
export function drawTiles(run) {
  const { savingYears, savings, real } = run;
  // with no saving years, every stretch retires on the same balance
  const balances = (savingYears ? savings : savings.slice(0, 1)).map((saving) =>
    run.shown(saving.balance, saving.prices),
  );
  stats($("#tiles"), [
    lastedTile(run),
    savingYears && balanceTile(balances),
    payTile(balances.map((balance) => (balance * run.plan.pay) / 100)),
    leftTile(run),
    !real && steadyTile(run),
  ]);
}

function lastedTile(run) {
  const all = run.pairs.length;
  const lasted = lastedIn(run).length;
  const kept = run.pairs.filter((pair) => pair.outcome === "kept").length;
  const color = lasted === all ? "chart-1" : "danger";
  return {
    label: `Lasted all ${run.retirementYears} years`,
    value: `<span style="color:var(--${color})">${lasted}</span>`,
    unit: `of ${count(all)}`,
    note: `${pct(lasted / all, 0)}; ${kept} kept up with prices`,
  };
}

const lowToHigh = (values) =>
  `${shortMoney(Math.min(...values))} to ${shortMoney(Math.max(...values))}`;

const balanceTile = (balances) => ({
  label: "Balance at retirement",
  value: shortMoney(median(balances)),
  note: `typical; ${lowToHigh(balances)}`,
});

function payTile(pays) {
  const typical = median(pays);
  const monthly = `${shortMoney(typical / 12)} a month`;
  return {
    label: "First year’s pay",
    value: shortMoney(typical),
    note: pays.length > 1 ? `typical, ${monthly}; ${lowToHigh(pays)}` : monthly,
  };
}

function leftTile(run) {
  const ends = lastedIn(run).map((pair) => pair.end);
  const ranOut = run.pairs.map((pair) => pair.retirement.ranOut).filter(Boolean);
  return {
    label: `Left after ${run.retirementYears} years`,
    value: ends.length ? shortMoney(median(ends)) : "—",
    note: ranOut.length
      ? `typical of those that lasted; ${ranOut.length} ran out, the soonest in year ${Math.min(...ranOut)}`
      : "typical; none ran out",
  };
}

function steadyTile({ plan, steady }) {
  const { ranOut } = steady.retirement;
  return {
    label: `Steady ${typedPct(plan.steady)} a year`,
    value: shortMoney(steady.saving.balance),
    note: ranOut
      ? `at retirement; runs out in year ${ranOut}`
      : `at retirement, ${shortMoney(steady.pay)} the first year, ${shortMoney(steady.end)} left at the end`,
  };
}

// ---------- the summary
export function drawSummary(run) {
  const { plan, savingYears, retirementYears, savings, continuous, real, steady } = run;
  const lasted = lastedIn(run).length;
  let html = `Out of ${describeStretches(run)}, the money lasted all ${retirementYears} years in <b>${lasted}</b> and ran out in <b>${run.pairs.length - lasted}</b>. `;
  if (savingYears && !real) {
    const target = steady.saving.balance;
    const reached = savings.filter((saving) => saving.balance >= target).length;
    html += `${reached} of the ${savings.length} saving stretches reached the steady ${typedPct(plan.steady)} plan’s ${shortMoney(target)}. `;
  }
  if (savingYears && !continuous) {
    html +=
      "Since the pay is a share of the balance, whether it lasted depends only on the retirement years; the saving years set how many dollars that was.";
  }
  $("#summary").innerHTML = html;
}

function describeStretches(run) {
  const { savingYears, retirementYears, savings, retirements, continuous } = run;
  const all = run.pairs.length;
  if (continuous) {
    return `the ${plural(all, "continuous stretch", "continuous stretches")} of ${savingYears + retirementYears} years that began from ${startSpan(savings)}`;
  }
  const retired = `${plural(retirements.length, "retirement")} of ${retirementYears} years`;
  if (!savingYears) return `the ${retired} that began from ${startSpan(retirements)}`;
  const saved = `${plural(savings.length, "saving stretch", "saving stretches")} of ${savingYears} years`;
  return `${plural(all, "pair")}: ${saved}, from ${startSpan(savings)}, each paired with ${retired}, beginning from ${startSpan(retirements)}`;
}

/** The hint under the year fields: how many stretches the plan leaves. */
export function drawHistoryNote(run) {
  $("#hist-note").innerHTML = run.continuous ? stretchesThatFit(run) : pairsThatFit(run);
}

function stretchesThatFit({ savingYears, retirementYears, savings }) {
  const last = savings.at(-1).start;
  const unfinished = last < LAST - savingYears ? `; later ones haven’t finished by ${LAST}` : "";
  return `${plural(savings.length, "stretch", "stretches")} of ${savingYears + retirementYears} years fit, saving from ${savings[0].start} through ${last}${unfinished}.`;
}

function pairsThatFit(run) {
  const { savings, retirements, pairs } = run;
  const bands = " That many are drawn as bands rather than one line each.";
  return `${plural(savings.length, "saving stretch", "saving stretches")} × ${plural(retirements.length, "retirement")} = ${plural(pairs.length, "pair")}.${drawsLines(run) ? "" : bands}`;
}

/** What to say when no stretch fits, and what to change. */
export function drawNothingFits({ plan, continuous }) {
  $("#empty").innerHTML = `<span>${continuous ? noRunFits(plan) : noPairFits(plan)}</span>`;
  $("#hist-note").textContent = "";
}

function noRunFits(plan) {
  const years = plan.ny + plan.ry;
  const advice =
    years > RECORD_YEARS
      ? `The record has only ${RECORD_YEARS} years;`
      : `Start from ${LAST - years + 1} or earlier, or`;
  return `No continuous stretch fits: ${years} years starting from ${plan.from} would end after ${LAST}. ${advice} switch to <b>Mix and match</b>.`;
}

function noPairFits(plan) {
  const saving = plan.ny ? `saving ${plan.ny} years from ${plan.sfrom} or ` : "";
  return `No stretch fits: ${saving}retiring ${plan.ry} years from ${plan.rfrom} would end after ${LAST}.`;
}

// ---------- every pair, in a table
const rowsTable = table($("#rows"), { className: "bb-table--nums bb-table--compact", columns: [] });

export function drawTable(run) {
  const { pairs, real } = run;
  rowsTable.update(pairs.slice(0, MAX_ROWS), { columns: tableColumns(run) });
  const cut =
    pairs.length > MAX_ROWS ? `The first ${count(MAX_ROWS)} of ${count(pairs.length)} pairs. ` : "";
  $("#rows-note").textContent =
    cut + (real ? "In dollars of the year saving began." : "In plain dollars.");
}

export const clearTable = () => rowsTable.update([]);

function tableColumns({ savingYears, retirementYears }) {
  const saved = {
    key: "saved",
    label: "Saved",
    text: true,
    rowHeader: true,
    value: ({ saving }) => `${saving.start}–${saving.start + savingYears - 1}`,
  };
  const retired = {
    key: "retired",
    label: "Retired",
    text: true,
    rowHeader: !savingYears,
    value: ({ retirement }) => `${retirement.start}–${retirement.start + retirementYears - 1}`,
  };
  const balance = {
    key: "bal",
    label: "Balance at retirement",
    text: false,
    value: (pair) => money(pair.start),
  };
  const amounts = [
    { key: "pay", label: "First year’s pay", text: false, value: (pair) => money(pair.pay) },
    { key: "paid", label: "Paid out in all", text: false, value: (pair) => money(pair.paid) },
    {
      key: "end",
      label: "At the end",
      text: false,
      value: ({ retirement, end }) =>
        retirement.ranOut ? `ran out ${yearRanOut(retirement)}` : money(end),
      cls: (_, { retirement }) => (retirement.ranOut ? "out" : undefined),
    },
  ];
  return savingYears ? [saved, retired, balance, ...amounts] : [retired, ...amounts];
}
