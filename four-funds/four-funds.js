// Ramsey’s four funds: a share-class switch (Class A or R-1..R-6), a year-by-year strip of returns (four funds,
// the 25% mix, an S&P 500 index fund), a table of compounded rates, and the same for the TSP’s funds.
// Data: ../explainer-4/funds.js (Class A, VFINX), r-shares.js (R classes) and tsp.js.
// Drawn with Bluebonnet 1.2: segmented() for the class switch, year-grid.js for the two year grids (with legend()),
// table() for the computed tables.
import { $, average, compoundRate, growth, money, pct, range } from "../common.js";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { esc, segmented, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import {
  CLASSES,
  className,
  classCode,
  EXPENSES,
  FEE_12B1,
  firstYearOf,
  fundPage,
  fundReturns,
  mixReturns,
  tickerIn,
  YEARS,
} from "./share-classes.js";
import { addGridData, drawYearGrid, outlineHoveredYear, scaleItems } from "./year-grid.js";

const { FUNDS, TSP } = window;
const BOOK = 2003;
const SALES_CHARGE = 0.0575;
const ROLES = {
  "growth and income": "Growth and income",
  growth: "Growth",
  international: "International",
  "aggressive growth": "Aggressive growth",
};
const YAHOO = "Yahoo Finance NAV and distributions";

// ---------- the model
/** The returns from one year to another, both included. first: the year the list starts. */
const stretch = (returns, from, to, first = FUNDS.first) =>
  returns.slice(from - first, to - first + 1);

/** New Perspective stands in for International before 1994. */
const isStandIn = (fund, year) => FUNDS.standIn[fund]?.years.includes(year) ?? false;

/** A row for each fund, the mix and the S&P 500 index fund. expense: percent a year. */
function fundRows(shareClass) {
  return [
    ...FUNDS.funds.map((fund, i) => ({
      key: fund.ticker,
      label: ROLES[fund.role],
      sub: tickerIn(fund.ticker, shareClass),
      name: fund.name,
      returns: fundReturns(fund.ticker, shareClass),
      expense: EXPENSES[shareClass][i],
    })),
    {
      key: "MIX",
      label: "Four-fund mix",
      sub: "25% each",
      name: "Four-fund mix, 25% each, rebalanced every January",
      returns: mixReturns(shareClass),
      expense: average(EXPENSES[shareClass]),
      gap: true,
    },
    {
      key: "SP",
      label: "S&P 500 index fund",
      sub: "VFINX",
      name: "Vanguard 500 Index Fund",
      returns: FUNDS.compare.SP,
    },
  ];
}

/** Where one year’s return came from. key: a row’s; i: the year’s place in YEARS. */
function returnSource(shareClass, key, i) {
  if (shareClass !== "A" && key !== "SP") return YAHOO;
  const code = FUNDS.yearSource[key === "SP" ? "VFINX" : key]?.[i];
  if (!code) return "";
  if (code.startsWith("YF:")) return YAHOO;
  if (code.startsWith("CG:")) return "Capital Group fund page";
  return FUNDS.sources[code] ? FUNDS.sources[code].label : code;
}

// ---------- formats and table parts
/** Points, two digits, with a sign: +0.35 */
function signedPoints(v) {
  const digits = Math.abs(100 * v).toFixed(2);
  if (v < 0) return "−" + digits;
  return v > 0 ? "+" + digits : digits;
}
const fileCode = (shareClass) => (shareClass === "A" ? "class-a" : shareClass.toLowerCase());

const TABLE = {
  className: "bb-table--nums bb-table--compact ff-table",
  rowClass: (row) => (row.isMix ? "ff-mix" : ""),
};
/** A column whose values are already HTML. */
const column = (key, label, more) => ({
  key,
  label,
  text: false,
  sort: false,
  format: (html) => html,
  ...more,
});
const fundColumn = (label = "Fund") => column("fund", label, { rowHeader: true, text: true });
const withSubline = (text, subline) => `${text}<span class="bb-subline">${subline}</span>`;
function fundHeading(row) {
  const name = row.key === "MIX" ? "" : `<span class="ff-nm"> · ${row.name}</span>`;
  return withSubline(esc(row.label), row.sub + name);
}

// ---------- the year-by-year strip
function drawStrip(shareClass, rows) {
  const isA = shareClass === "A";
  const first = firstYearOf(shareClass);
  const gridRows = rows.map((row) => ({
    ...row,
    isFaded: (i) => isA && isStandIn(row.key, YEARS[i]),
    note: (i) => (isA && isStandIn(row.key, YEARS[i]) ? " (New Perspective)" : ""),
  }));

  drawYearGrid($("#strip"), gridRows, YEARS, {
    label:
      "Yearly returns of the four funds, the four-fund mix and an S&P 500 index fund, 1977 to 2025",
    titleSuffix: isA ? "" : `, ${shareClass} shares`,
    sourceNote: (row, i) => {
      const source = returnSource(shareClass, row.key, i);
      return source ? `${row.sub} source: ${source}` : "";
    },
  });
  const caveat = isA
    ? {
        label: "International before 1994: New Perspective stands in",
        color: "var(--chart-div-6)",
        faded: true,
      }
    : {
        label: `Before ${shareClass} shares had a full year (${first})`,
        color: "var(--surface-sunken)",
      };
  legend($("#scale"), [...scaleItems(), caveat]);
  $("#strip-note").textContent = isA
    ? "Class A shares, at NAV."
    : `${shareClass} shares from ${first}, at NAV; the S&P 500 index fund is VFINX throughout.`;
  addGridData($("#strip-fig"), gridRows, YEARS, {
    caption: `Yearly returns, ${isA ? "Class A" : shareClass + " shares"}, ${FUNDS.first}–${FUNDS.last}`,
    name: `four-funds-${fileCode(shareClass)}`,
  });
}

// ---------- what each one earned: the rates table
const ratesTable = table($("#rates"), { ...TABLE, columns: [] });

/** Class A: before the book, since the book, all years, and the worst year. */
function fillClassATable(rows) {
  const spans = [
    { key: "before", label: "Before the book", from: FUNDS.first, to: BOOK - 1 },
    { key: "since", label: "Since the book", from: BOOK, to: FUNDS.last },
    { key: "all", label: "All years", from: FUNDS.first, to: FUNDS.last },
  ];
  const columns = [
    fundColumn(),
    ...spans.map(({ key, label, from, to }) => column(key, withSubline(label, `${from}–${to}`))),
    column("worst", "Worst year", { cls: () => "bb-neg" }),
  ];
  const body = rows.map((row) => {
    const worst = Math.min(...row.returns);
    const worstYear = YEARS[row.returns.indexOf(worst)];
    const cells = {
      isMix: row.key === "MIX",
      fund: fundHeading(row),
      worst: `${pct(worst)} <span class="bb-muted">(${worstYear})</span>`,
    };
    for (const { key, from, to } of spans) {
      cells[key] = pct(compoundRate(stretch(row.returns, from, to)));
    }
    return cells;
  });
  ratesTable.update(body, { columns });
}

/** An R class next to Class A, over the years both have. */
function fillRClassTable(shareClass, rows) {
  const from = firstYearOf(shareClass);
  const to = FUNDS.last;
  const columns = [
    fundColumn(withSubline("Fund", `${from}–${to}`)),
    column("classA", "Class A"),
    column("classR", shareClass),
    column("difference", withSubline("Difference", "points a year"), {
      cls: (v, row) => (row.isBehind ? "bb-neg" : undefined),
    }),
    column("expenses", withSubline("Yearly expenses", `Class A → ${shareClass}`)),
  ];
  const classARows = fundRows("A");
  const body = rows
    .filter((row) => row.key !== "SP")
    .map((row, i) => {
      const classA = classARows[i];
      const rateA = compoundRate(stretch(classA.returns, from, to));
      const rateR = compoundRate(stretch(row.returns, from, to));
      const difference = rateR - rateA;
      return {
        isMix: row.key === "MIX",
        isBehind: difference < 0,
        fund: fundHeading(row),
        classA: pct(rateA),
        classR: pct(rateR),
        difference: signedPoints(difference),
        expenses: `${classA.expense.toFixed(2)}% → ${row.expense.toFixed(2)}%`,
      };
    });
  ratesTable.update(body, { columns });
}

/** The paragraphs under an R class’s table: $10,000 in the mix, against Class A. */
function rClassText(shareClass) {
  const from = firstYearOf(shareClass);
  const to = FUNDS.last;
  const inClassA = stretch(mixReturns("A"), from, to);
  const inClassR = stretch(mixReturns(shareClass), from, to);
  const growthA = growth(inClassA);
  const balanceA = growthA * 1e4;
  const balanceR = growth(inClassR) * 1e4;
  const afterCharge = (1 - SALES_CHARGE) * growthA * 1e4;
  const indexRate = compoundRate(stretch(FUNDS.compare.SP, from, to));

  let charge = "";
  if (balanceR < balanceA) {
    charge =
      balanceR < afterCharge
        ? `That is less than Class A left even after its full 5.75% sales charge: ${money(afterCharge)}.`
        : `Class A after its full 5.75% sales charge came to ${money(afterCharge)}.`;
  }

  const difference = compoundRate(inClassR) - compoundRate(inClassA);
  const extraCost = average(EXPENSES[shareClass]) - average(EXPENSES.A);
  const why =
    Math.abs(difference) < 0.001
      ? `${shareClass} costs about what Class A does each year, so the two earned nearly the same.`
      : `${shareClass} ${difference < 0 ? "trailed" : "beat"} Class A by ${Math.abs(100 * difference).toFixed(2)} points a year, close to the ${Math.abs(extraCost).toFixed(2)} points ${extraCost > 0 ? "more" : "less"} it charges in yearly expenses.`;

  return (
    `<p>$10,000 put into the mix at the start of ${from} grew to <b>${money(balanceR)}</b> in ${shareClass} shares by the end of ${to}, against ${money(balanceA)} in Class A shares before any sales charge. ${charge} ${why}</p>` +
    `<p>The S&amp;P 500 index fund earned ${pct(indexRate)} a year over the same years. Returns are at NAV: fund expenses are taken out, sales charges are not, and plan-level fees a 401(k) may add on top are not either.</p>`
  );
}

// ---------- the TSP: C, S and I Funds and Ramsey Solutions’ two mixes
// Total expense ratios from tsp.gov’s fund pages, as of December 31, 2025. Percent a year.
const TSP_FUNDS = [
  { key: "C", label: "C Fund", sub: "S&P 500", expense: 0.035 },
  { key: "S", label: "S Fund", sub: "Smaller US companies", expense: 0.051 },
  { key: "I", label: "I Fund", sub: "International stocks", expense: 0.048 },
];
const TSP_FIRST = Math.max(TSP.first.S, TSP.first.I);
const TSP_LAST = Math.min(TSP.last, FUNDS.last);
const TSP_YEARS = range(TSP_FIRST, TSP_LAST);
const tspReturn = (fund, year) => TSP.funds[fund][year - TSP.first[fund]];

/** The C, S and I Funds’ values by their weights in a mix: { C: 0.8, S: 0.1, I: 0.1 } */
const weighted = (weights, valueOf) =>
  TSP_FUNDS.reduce((sum, fund) => sum + weights[fund.key] * valueOf(fund), 0);

function tspRows(shareClass) {
  return [
    ...TSP_FUNDS.map((fund) => ({
      ...fund,
      returns: TSP_YEARS.map((year) => tspReturn(fund.key, year)),
    })),
    ...Object.entries(TSP.mixes).map(([name, weights], i) => ({
      key: name,
      label: "TSP " + name,
      sub: i === 0 ? "Ramsey’s recommended mix" : "Ramsey’s alternative",
      returns: TSP_YEARS.map((year) => weighted(weights, (fund) => tspReturn(fund.key, year))),
      expense: weighted(weights, (fund) => fund.expense),
      gap: i === 0,
      isMix: true,
    })),
    {
      key: "FAM",
      label: "Four funds",
      sub: `${className(shareClass)}, 25% each`,
      returns: stretch(mixReturns(shareClass), TSP_FIRST, TSP_LAST),
      expense: average(EXPENSES[shareClass]),
      gap: true,
    },
  ];
}

function drawTspStrip(shareClass, rows) {
  const fourFundSource = shareClass === "A" ? "fund filings and Yahoo Finance" : YAHOO;
  drawYearGrid($("#tsp-strip"), rows, TSP_YEARS, {
    label:
      "Yearly returns of the TSP C, S and I Funds, Ramsey Solutions' two TSP mixes and the four American Funds, 2002 to 2025",
    sourceNote: (row) => {
      const source = row.key === "FAM" ? fourFundSource : "tsp.gov monthly and yearly returns";
      return `${row.label} source: ${source}`;
    },
  });
  const items = scaleItems();
  if (shareClass === "R-6") {
    items.push({
      label: "Before R-6 shares had a full year (2010)",
      color: "var(--surface-sunken)",
    });
  }
  legend($("#tsp-scale"), items);
  $("#tsp-note").textContent = `The four funds in ${className(shareClass)} shares, at NAV.`;
  addGridData($("#tsp-fig"), rows, TSP_YEARS, {
    caption: `Yearly returns, TSP funds and mixes and the four funds in ${className(shareClass)}, ${TSP_FIRST}–${TSP_LAST}`,
    name: `tsp-and-four-funds-${fileCode(shareClass)}`,
  });
  // on a narrow screen the strip scrolls sideways: start at the latest years
  const box = $("#tsp-strip").parentElement;
  box.scrollLeft = box.scrollWidth;
}

const tspTable = table($("#tsp-rates"), { ...TABLE, columns: [] });

function fillTspTable(rows) {
  const starts = [TSP_FIRST, BOOK, 2010];
  const columns = [
    fundColumn(),
    ...starts.map((from) => {
      const label = from === BOOK ? "Since the book" : `${from} on`;
      return column(`from${from}`, withSubline(label, `${from}–${TSP_LAST}`));
    }),
    column("grew", withSubline(`$10,000 in ${BOOK}`, `by the end of ${TSP_LAST}`)),
    column("expense", "Yearly expenses"),
  ];
  const body = rows.map((row) => {
    // a dash when the class doesn’t go back that far
    const cellFrom = (from, show) => {
      const returns = stretch(row.returns, from, TSP_LAST, TSP_FIRST);
      return returns.includes(null) ? "—" : show(returns);
    };
    const cells = {
      isMix: row.isMix,
      fund: withSubline(esc(row.label), esc(row.sub)),
      grew: cellFrom(BOOK, (returns) => money(growth(returns) * 1e4)),
      expense: `${row.expense.toFixed(row.expense < 0.1 ? 3 : 2)}%`,
    };
    for (const from of starts) {
      cells[`from${from}`] = cellFrom(from, (returns) => pct(compoundRate(returns)));
    }
    return cells;
  });
  tspTable.update(body, { columns });
}

// ---------- what each class costs
function fillExpenseTable() {
  const columns = [
    column("shareClass", "Class", { rowHeader: true, text: true, format: className }),
    ...FUNDS.funds.map((fund, i) =>
      column(fund.ticker, ROLES[fund.role], {
        value: ({ shareClass }) =>
          `<a href="${fundPage(fund.ticker, shareClass)}">${EXPENSES[shareClass][i].toFixed(2)}%</a>`,
      }),
    ),
    column("fee", "12b-1 fee", { value: ({ shareClass }) => FEE_12B1[shareClass] }),
  ];
  table($("#expense-table"), {
    className: "bb-table--nums bb-table--compact ff-expense",
    columns,
  }).update(CLASSES.map((shareClass) => ({ shareClass })));
}

// ---------- share-class switch
function classNote(shareClass) {
  const lowest = Math.min(...EXPENSES[shareClass]).toFixed(2);
  const highest = Math.max(...EXPENSES[shareClass]).toFixed(2);
  if (shareClass === "A") {
    return `Class A: a sales charge of up to 5.75% on each purchase, then ${lowest}–${highest}% a year. Returns back to 1977.`;
  }
  const fee = FEE_12B1[shareClass];
  const feeNote = fee === "none" ? "with no 12b-1 fee" : `${fee} of it a 12b-1 fee`;
  const lampo =
    shareClass === "R-6"
      ? ` The class <a href="#lampo">Ramsey Solutions’ own 401(k)</a> holds.`
      : "";
  return `${shareClass}: no sales charge; ${lowest}–${highest}% a year, ${feeNote}. First full year ${firstYearOf(shareClass)}.${lampo}`;
}

/** Redraws everything on the page that depends on the class. */
function showClass(shareClass) {
  const isA = shareClass === "A";
  const rows = fundRows(shareClass);
  classSwitch.set(shareClass);
  document.body.dataset.cls = isA ? "a" : "r"; // the page’s .only-a parts go by this
  $("#class-note").innerHTML = classNote(shareClass);
  for (const el of document.querySelectorAll("[data-fund-tick]")) {
    el.textContent = tickerIn(el.dataset.fundTick, shareClass);
  }

  drawStrip(shareClass, rows);
  const inTsp = tspRows(shareClass);
  drawTspStrip(shareClass, inTsp);
  fillTspTable(inTsp);
  // on a narrow screen the strip scrolls sideways: R classes only have recent years, so show those
  const box = $("#strip").parentElement;
  box.scrollLeft = isA ? 0 : box.scrollWidth;

  if (isA) fillClassATable(rows);
  else fillRClassTable(shareClass, rows);
  $("#rates-r").innerHTML = isA ? "" : rClassText(shareClass);
}

/** The class in the address: ?class=r6, and nothing for Class A. */
function classFromAddress() {
  const code = new URL(location.href).searchParams.get("class") || "";
  const shareClass = code.toUpperCase().replace(/^R(\d)$/, "R-$1");
  return CLASSES.includes(shareClass) ? shareClass : "A";
}
function putClassInAddress(shareClass) {
  const url = new URL(location.href);
  if (shareClass === "A") url.searchParams.delete("class");
  else url.searchParams.set("class", classCode(shareClass));
  history.replaceState(null, "", url);
}

function classButton(shareClass) {
  const label = shareClass === "A" ? `<span class="ff-long">Class&nbsp;</span>A` : shareClass;
  return `<button type="button" data-value="${shareClass}">${label}</button>`;
}

// ---------- startup
$("#class-seg").innerHTML = CLASSES.map(classButton).join("");
const classSwitch = segmented($("#class-seg"), {
  onChange: (shareClass) => {
    showClass(shareClass);
    putClassInAddress(shareClass);
  },
});
fillExpenseTable();
showClass(classFromAddress());
outlineHoveredYear($("#strip"));
outlineHoveredYear($("#tsp-strip"));
