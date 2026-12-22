// Checking against Morningstar: renders reports.js (window.HYPO), which check_hypo.py --js writes from
// Morningstar Hypothetical Portfolio Illustrations. Each report carries the settings read off the PDF, the
// year-by-year table Morningstar printed, the same settings rerun from Yahoo daily prices (replicated), and the
// rerun with one rule at a time changed toward this site’s timing. Every run keeps Morningstar’s flat yearly raise.
// Drawn with Bluebonnet 1.2: table() for the three tables (summary rows pick the report shown), factsHTML() for its
// settings, and a lineChart (TanStack Charts) with the rerun as a dashed pointLine(), legend() and figureData().
import { $, money, pct } from "../common.js";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  pointLine,
  tipRows,
  valueAxis,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { factsHTML, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { reports: REPORTS, built: BUILT } = window.HYPO || { reports: [] };
let shown = 0; // the report in the chart and the year table, by its place in REPORTS

// ---------- dates and money
const MONTH_NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** 2003-10-31 is Oct 31, 2003, and 2003-10 is Oct 2003. */
function dateText(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const name = MONTH_NAMES[month - 1];
  return day ? `${name} ${day}, ${year}` : `${name} ${year}`;
}
const yearOf = (iso) => +iso.slice(0, 4);
const monthOf = (iso) => +iso.slice(5, 7);

/** $1.05M, $571K */
const shortMoney = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1e3)}K`);
/** For the axis: $1M, $1.5M, $500K */
const tickMoney = (v) =>
  v >= 1e6 ? `$${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : `$${Math.round(v / 1e3)}K`;

// ---------- a report’s settings, summed across its holdings
const EVERY = { 1: "a month", 3: "a quarter", 6: "twice a year", 12: "a year" }; // by months between withdrawals

const sumHoldings = (report, valueOf) =>
  report.holdings.reduce((sum, holding) => sum + valueOf(holding), 0);
const putIn = (report) => sumHoldings(report, (h) => h.invest);
const afterCharge = (report) => sumHoldings(report, (h) => h.invest * (1 - h.load));
/** The first year’s withdrawals. They are negative in a report. */
const yearlyDraw = (report) =>
  sumHoldings(report, (h) => (h.amount < 0 ? (-h.amount * 12) / h.freq : 0));

const fundsText = (report) => report.holdings.map((h) => h.ticker).join(" + ");
const drawText = (report) => `${money(yearlyDraw(report))} ${EVERY[report.holdings[0].freq]}`;
const raiseText = (report) => `raised ${pct(report.raise, 0)} a year`;
function chargeText(report) {
  if (!report.holdings.some((h) => h.load)) return "no sales charge";
  const charges = [...new Set(report.holdings.map((h) => pct(h.load, 2)))].join(", ");
  return `${money(afterCharge(report))} after ${charges.replace(/\.00%/g, "%")} charge`;
}

// ---------- table cells
const TABLE_CLASS = "bb-table--compact hy";
/** A column whose values are already HTML. */
const column = (key, label, more) => ({
  key,
  label,
  text: true,
  sort: false,
  format: (html) => html,
  ...more,
});
const subline = (html) => `<span class="bb-subline">${html}</span>`;
const dot = (outcome) => `<i class="bb-dot bb-dot--square" data-o="${outcome}"></i>`;

/** What happened in one run: a dot in the outcome’s color, then the balance left or when it ran out. */
function outcomeCell(run, start, formatMoney = money) {
  if (!run) return "—";
  if (run.outcome === "out") {
    const months =
      (yearOf(run.ranOut) - yearOf(start)) * 12 + (monthOf(run.ranOut) - monthOf(start));
    const year = Math.floor(months / 12) + 1;
    return `${dot("out")}Ran out ${dateText(run.ranOut)}${subline(`year ${year}`)}`;
  }
  return `${dot(run.outcome)}${formatMoney(run.final)} left`;
}

/** Morningstar’s printed result: the final value, or the year the balance hit zero. */
function morningstarCell({ morningstar, replicated, start }) {
  if (!morningstar) return "—";
  const { ranOutYear, final, years } = morningstar;
  if (ranOutYear) {
    return `${dot("out")}Ran out in ${ranOutYear}${subline(`year ${ranOutYear - yearOf(start) + 1}`)}`;
  }
  return `${dot(replicated.outcome)}${money(final ?? years.at(-1).end)} left`;
}

function gapCell({ fit }) {
  if (!fit) return "—";
  return fit.meanError < 0.0001 ? "under 0.01%" : pct(fit.meanError, 2);
}

// ---------- every report: settings, then Morningstar’s result next to the rerun
// seven columns, so the table fits: settings two to a cell, detail on a second line
const summaryTable = table($("#hy-summary"), {
  className: TABLE_CLASS,
  columns: [
    column("fund", "Fund", {
      rowHeader: true,
      value: (r) => `<span class="hy-pick">${fundsText(r)}</span>`,
    }),
    column("start", "Retired", {
      value: (r) =>
        dateText(r.start) + subline(`${Math.round(r.length)} years, to ${yearOf(r.end)}`),
    }),
    column("putIn", "Put in", { value: (r) => money(putIn(r)) + subline(chargeText(r)) }),
    column("draw", "Withdrawals", { value: (r) => drawText(r) + subline(raiseText(r)) }),
    column("morningstar", "Morningstar", { value: morningstarCell }),
    column("rerun", "Rerun, same rules", { value: (r) => outcomeCell(r.replicated, r.start) }),
    column("gap", "Year-end gap", { value: gapCell }),
  ],
  rowId: (report) => REPORTS.indexOf(report),
  highlight: (report) => REPORTS.indexOf(report) === shown,
  onRow: (report) => {
    showReport(REPORTS.indexOf(report));
    $("#h-report").scrollIntoView({ behavior: "smooth", block: "start" });
  },
});

// ---------- one rule at a time, every report
const RULES = [
  { key: "morningstar", label: "Morningstar’s rules", sub: "once a year, from the report’s date" },
  { key: "monthly", label: "Paid monthly", sub: "not once a year" },
  { key: "site", label: "Monthly, from January", sub: "this site’s timing" },
];

function fillRulesTable() {
  const runUnder = (report, key) => report.rules.find((run) => run.key === key);
  const ruleCell = (report, key) => {
    const run = runUnder(report, key) || (key === "site" && runUnder(report, "dec31"));
    return run ? outcomeCell(run, run.start, shortMoney) : "—";
  };
  table($("#hy-rules"), {
    className: TABLE_CLASS,
    columns: [
      column("fund", "Fund, start", {
        rowHeader: true,
        value: (r) => fundsText(r) + subline(dateText(r.start)),
      }),
      ...RULES.map(({ key, label, sub }) =>
        column(key, label + subline(sub), { value: (r) => ruleCell(r, key) }),
      ),
    ],
  }).update(REPORTS);
}

// ---------- one report: its settings
function settingsHTML(report) {
  const growth = Object.entries(report.compounded || {})
    .map(([fund, rate]) => `${fund} ${pct(rate, 2)} a year`)
    .join(", ");
  const most = report.mostThatLasts;
  return factsHTML([
    ["Put in", `${money(putIn(report))}, ${chargeText(report)}`],
    ["Withdrawals", `${drawText(report)}, ${raiseText(report)}`],
    ["Fund grew", `${growth} over ${report.length} years, with no money in or out`],
    most && [
      "Most that lasted",
      `${money(most.amount)} the first year (${pct(most.rate, 2)}), same rules`,
    ],
  ]);
}

// ---------- one report: the chart, Morningstar’s year-end values as dots on a line and the rerun as a dashed line
const PRINTED_COLOR = "var(--chart-1)";
const RERUN_COLOR = "var(--chart-2)";

/** Year-end balances as { year, balance }: the ones Morningstar printed, and the rerun’s for the same years. */
function yearEndBalances({ morningstar, replicated }) {
  const printed = (morningstar?.years ?? []).map(({ year, end }) => ({ year, balance: end }));
  const rerun = Object.entries(replicated.years)
    .map(([year, balance]) => ({ year: Number(year), balance }))
    .filter(({ year }) => !morningstar || printed.some((row) => row.year === year));
  return { printed, rerun };
}

function balanceAxis(balances) {
  const highest = Math.max(1, ...balances);
  const step = Math.pow(10, Math.floor(Math.log10(highest))) / 2;
  const top = Math.ceil(highest / step) * step;
  const tickStep = step * (top / step > 8 ? 2 : 1);
  const values = [];
  for (let v = 0; v <= top + 1; v += tickStep) values.push(v);
  return valueAxis({ domain: [0, top], nice: false, values, format: tickMoney });
}

function reportYearAxis(printed, rerun) {
  const years = rerun.map((row) => row.year);
  // Morningstar’s last row can be a part year past the rerun’s last full one: keep it on the axis
  const last = Math.max(years.at(-1), ...printed.map((row) => row.year));
  let every = 1;
  if (years.length > 12) every = 2;
  if (years.length > 24) every = 5;
  return valueAxis({
    domain: [years[0], last],
    nice: false,
    grid: false,
    values: years.filter((year) => (year - years[0]) % every === 0),
    format: (year) => String(year),
  });
}

/** Drawn as the report was: Morningstar’s line, the rerun dashed over it, then Morningstar’s dots on top. */
function balanceMarks(printed, rerun) {
  const xy = { x: "year", y: "balance" };
  if (!printed.length) return { rows: rerun, stroke: RERUN_COLOR, after: [] };
  const dashed = pointLine(rerun, {
    ...xy,
    stroke: RERUN_COLOR,
    strokeWidth: 2,
    dash: "7 5",
    r: 0,
    id: "rerun",
  });
  const dots = pointLine(printed, { ...xy, line: false, r: 4, fill: PRINTED_COLOR, id: "ms-dots" });
  return { rows: printed, stroke: PRINTED_COLOR, after: [...dashed, ...dots] };
}

function drawBalances(report) {
  const { printed, rerun } = yearEndBalances(report);
  const printedIn = new Map(printed.map((row) => [row.year, row.balance]));
  const rerunIn = new Map(rerun.map((row) => [row.year, row.balance]));
  const label = `Year-end balance, Morningstar’s report against the rerun, ${fundsText(report)} from ${yearOf(report.start)}`;

  const { rows, stroke, after } = balanceMarks(printed, rerun);
  const lines = lineChart(rows, {
    x: "year",
    y: "balance",
    stroke,
    crosshair: true,
    after,
    xAxis: reportYearAxis(printed, rerun),
    yAxis: balanceAxis([...rerun, ...printed].map((row) => row.balance)),
    tip: tipRows(({ year }) => ({
      title: String(year),
      rows: [
        printedIn.has(year) && ["Morningstar’s report", money(printedIn.get(year)), PRINTED_COLOR],
        rerunIn.has(year) && ["Rerun", money(rerunIn.get(year)), RERUN_COLOR],
      ],
    })),
  });
  chart($("#hy-chart"), lines, { height: 300, label });
  $("#hy-note").textContent = `${fundsText(report)}, retired ${dateText(report.start)}.`;

  const years = [...new Set([...printedIn.keys(), ...rerunIn.keys()])].sort((a, b) => a - b);
  const balanceColumn = (columnLabel, balanceIn) => ({
    key: ({ year }) => balanceIn.get(year),
    label: columnLabel,
    numeric: true,
    format: (v) => (v == null ? "" : money(v)),
  });
  const columns = [
    { key: "year", label: "Year" },
    balanceColumn("Morningstar’s report", printedIn),
    balanceColumn("Rerun", rerunIn),
  ];
  const fundCode = fundsText(report).toLowerCase().replace(/\W+/g, "-");
  figureData(
    $("#hy-fig"),
    years.map((year) => ({ year })),
    columns,
    { caption: label, name: `morningstar-${fundCode}-${yearOf(report.start)}` },
  );
}

// ---------- one report: Morningstar’s row for each year next to the rerun’s year-end value
const yearTable = table($("#hy-years"), {
  className: "bb-table--nums bb-table--compact",
  columns: [],
});

function fillYearTable({ morningstar, replicated, end }) {
  if (!morningstar) {
    yearTable.update([{ note: "Entered by hand: no Morningstar table to compare." }], {
      columns: [{ key: "note", label: "", text: true, sort: false }],
    });
    return;
  }
  // the last row can be a part year: the rerun’s final balance goes with it
  const rerun = ({ year }) =>
    replicated.years[year] ?? (year === yearOf(end) ? replicated.final : null);
  const gap = (row) => {
    const balance = rerun(row);
    return balance == null || !row.end ? null : balance / row.end - 1;
  };
  const moneyColumn = (key, label, more) => ({ key, label, sort: false, format: money, ...more });
  yearTable.update(morningstar.years, {
    nullText: "—",
    columns: [
      { key: "year", label: "Year", rowHeader: true, text: true, sort: false },
      moneyColumn("begin", "Start of year"),
      moneyColumn("added", "Added", { value: (row) => row.added || null }),
      moneyColumn("withdrawn", "Taken out", { value: (row) => row.withdrawn || null }),
      moneyColumn("end", "End of year"),
      moneyColumn("rerun", "Rerun", { value: rerun }),
      { key: "gap", label: "Gap", sort: false, value: gap, format: (v) => pct(v, 2) },
    ],
  });
}

// ---------- picking a report: a row of the summary table, or the dropdown above the chart
function showReport(i) {
  shown = i;
  const report = REPORTS[i];
  summaryTable.update(REPORTS); // moves the highlight
  $("#hy-choose").value = String(i);
  $("#hy-settings").innerHTML = settingsHTML(report);
  drawBalances(report);
  fillYearTable(report);
}

function fillDropdown() {
  const options = REPORTS.map(
    (r, i) =>
      `<option value="${i}">${fundsText(r)}, ${dateText(r.start)} to ${dateText(r.end)}</option>`,
  );
  $("#hy-choose").innerHTML = options.join("");
  $("#hy-choose").addEventListener("change", (e) => showReport(+e.target.value));
}

// ---------- startup
const isEmpty = !REPORTS.length;
for (const el of document.querySelectorAll("[data-hy-empty]")) el.hidden = !isEmpty;
for (const el of document.querySelectorAll("[data-hy-full]")) el.hidden = isEmpty;
if (BUILT) $("#hy-built").textContent = dateText(BUILT);
if (!isEmpty) {
  fillRulesTable();
  legend($("#hy-legend"), [
    { label: "Morningstar’s report, end of each year", color: PRINTED_COLOR, shape: "dot" },
    { label: "Rerun from daily prices, same rules", color: RERUN_COLOR, shape: "dash" },
  ]);
  fillDropdown();
  showReport(shown);
}
