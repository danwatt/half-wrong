// "Do prices rise 4% a year?": every year’s inflation and every 5, 10, 30 and 40-year stretch against the book’s 4%.
// Reads HIST (../data.js); the Share buttons open the share-card dialog (../social/share.js, cards.js, models.js).
// Drawn with Bluebonnet 1.2: TanStack rect bars through chart() for the years, lineChart() for the stretches,
// refLine() and span() for the 4%, the books and the hot stretches, tipRows() tooltips, figureData() for the folded
// data and the PNG and CSV buttons, stats() for the tiles, table() for the stretch lengths and segmented() for the years.
import { defineChart, rect, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { $, compoundRate, inflation, pct, range } from "../common.js";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import {
  chart,
  figureData,
  lineChart,
  refLine,
  span,
  tipRows,
  valueAxis,
  yearAxis,
  zeroLine,
} from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const LAST = window.HIST.last;
const CLAIM = 0.04;
const BOOK_YEAR = 2003;
// where the books go on a year axis: The Total Money Makeover came out in September 2003, Financial Peace in 1992
const BOOK = BOOK_YEAR + 8.5 / 12;
const FIRST_BOOK = 1992;
const LENGTHS = [5, 10, 30, 40]; // the stretches drawn, in years
const NARROW = 640;

// colors: a year above the book’s 4% in teal (the 30-year line’s --chart-3; red would read as a loss), at or below
// in azure (style.css --infl-low); the stretches: 5 years red, 10 azure, 30 teal, 40 indigo
const HIGH = "Above Ramsey’s 4%";
const LOW = "At or below Ramsey’s 4%";
const YEAR_COLORS = { [HIGH]: "var(--chart-3)", [LOW]: "var(--infl-low)" };
const STRETCH_COLORS = {
  5: "var(--chart-5)",
  10: "var(--chart-1)",
  30: "var(--chart-3)",
  40: "var(--chart-4)",
};

// ---------- the model
/** The steady yearly rate prices rose from the start of one year to the end of another. */
const rateOver = (from, to) => compoundRate(range(from, to).map(inflation));
const isAbove = ({ rate }) => rate > CLAIM;

/** Every stretch of n years inside [firstYear, LAST], in order. */
const stretchesOf = (n, firstYear) =>
  range(firstYear + n - 1, LAST).map((end) => {
    const start = end - n + 1;
    return { end, start, rate: rateOver(start, end) };
  });

/** One line of the second chart: all the stretches of one length. */
function stretchLine(n, firstYear) {
  const all = stretchesOf(n, firstYear);
  return {
    n,
    name: `${n} years`,
    all,
    above: all.filter(isAbove),
    latest: all.at(-1),
    byEnd: new Map(all.map((s) => [s.end, s])),
  };
}

/** Consecutive years as [first, last] pairs. */
function yearRuns(years) {
  const runs = [];
  for (const year of years) {
    const run = runs.at(-1);
    if (run && year === run[1] + 1) run[1] = year;
    else runs.push([year, year]);
  }
  return runs;
}

// ---------- formats
const share = (part, whole) => `${Math.round((100 * part) / whole)}%`;
const listYears = (years) =>
  years.length <= 2 ? years.join(" and ") : `${years.slice(0, -1).join(", ")} and ${years.at(-1)}`;
const yearSpan = ({ start, end }) => (start === end ? String(end) : `${start}–${end}`);
/** The years stretches end, with consecutive ones joined: "1943–1951, 1970–1985". */
const listEnds = (stretches) =>
  yearRuns(stretches.map((s) => s.end))
    .map(([start, end]) => yearSpan({ start, end }))
    .join(", ");
const tile = (label, value, compare) => ({ label, value, compare });

// ---------- axes
/** The lowest and highest whole steps that hold zero, the 4% and every value. */
const axisRange = (values, step) => [
  Math.floor(Math.min(0, ...values) / step - 1e-9) * step,
  Math.ceil(Math.max(CLAIM, ...values) / step + 1e-9) * step,
];

function rateAxis([low, high], step) {
  const values = [];
  for (let v = low; v <= high + 1e-9; v += step) values.push(v);
  return valueAxis({ domain: [low, high], nice: false, values, format: (v) => pct(v, 0) });
}

/** Years on the x axis: every 10, or 20 for the long record, and half as many on a narrow chart. */
function yearsAxis(firstYear, width) {
  const step = (firstYear < 1900 ? 20 : 10) * (width < 560 ? 2 : 1);
  const values = [];
  for (let y = Math.ceil(firstYear / step) * step; y <= LAST; y += step) values.push(y);
  return yearAxis(firstYear, LAST, { pad: 0.5, values });
}

// ---------- legends, by hand so their labels can keep their italics
const swatch = (kind, color) => {
  const style = color ? ` style="--bb-swatch:${color}"` : "";
  return `<span class="bb-legend__swatch bb-legend__swatch--${kind}"${style}></span>`;
};
function showLegend(el, items) {
  const rows = items.map(([key, label]) => `<li class="bb-legend__item">${key}${label}</li>`);
  el.innerHTML = `<ul class="bb-legend__items">${rows.join("")}</ul>`;
}

function showLegends() {
  const references = [
    [swatch("ref"), "Ramsey’s 4%"],
    [swatch("ref"), "Book published, 2003"],
    [swatch("ref"), "<span><cite>Financial Peace</cite> published, 1992</span>"],
  ];
  showLegend($("#years-legend"), [
    [swatch("square", YEAR_COLORS[HIGH]), "Year above 4%"],
    [swatch("square", YEAR_COLORS[LOW]), "Year at or below 4%"],
    ...references,
  ]);
  showLegend($("#roll-legend"), [
    [swatch("line", STRETCH_COLORS[5]), "5 years ending that year"],
    [swatch("line", STRETCH_COLORS[10]), "10 years ending that year"],
    [swatch("line", STRETCH_COLORS[30]), "30 years"],
    [swatch("line", STRETCH_COLORS[40]), "40 years"],
    ...references,
  ]);
}

// ---------- every year
function describeYears(years) {
  const firstYear = years[0];
  const above = years.filter((y) => inflation(y) > CLAIM);
  const aboveSince = above.filter((y) => y >= BOOK_YEAR);
  $("#years-note").textContent =
    `Each bar is one year’s change in consumer prices. ${above.length} of the ${years.length} years ran above 4%; since the book, only ${listYears(aboveSince)}.` +
    (firstYear < 1926 ? " Before the 1930s, prices fell almost as often as they rose." : "");
  stats($("#year-tiles"), [
    tile(
      `All ${years.length} years, ${firstYear}–${LAST}`,
      pct(rateOver(firstYear, LAST)),
      "a year, compounded",
    ),
    tile(
      `Before the book, ${firstYear}–2002`,
      pct(rateOver(firstYear, BOOK_YEAR - 1)),
      "the record a 2003 reader had",
    ),
    tile(
      "The 30 years before it, 1973–2002",
      pct(rateOver(1973, BOOK_YEAR - 1)),
      "the 1970s and early ’80s ran hot",
    ),
    tile(
      `Since the book, 2003–${LAST}`,
      pct(rateOver(BOOK_YEAR, LAST)),
      `${aboveSince.length} of ${LAST - BOOK_YEAR + 1} years above 4%`,
    ),
  ]);
}

function drawYears(years) {
  const firstYear = years[0];
  const rows = years.map((year) => ({
    year,
    rate: inflation(year),
    left: year - 0.5,
    right: year + 0.5,
    side: inflation(year) > CLAIM ? HIGH : LOW,
  }));
  const domain = axisRange(years.map(inflation), 0.04);

  const define = (width) => {
    const wide = width >= NARROW;
    return defineChart({
      marks: yearMarks(rows, domain, width),
      scales: { x: yearsAxis(firstYear, width), y: rateAxis(domain, 0.04) },
      color: { domain: Object.keys(YEAR_COLORS), range: Object.values(YEAR_COLORS) },
      theme,
      focus: "nearest-x",
      margin: { top: 40, right: wide ? 96 : 12, bottom: 28, left: 44 },
      tooltip: tipRows((d) => yearTip(d, firstYear)),
    });
  };
  chart($("#years"), define, {
    height: (w) => (w < NARROW ? 300 : 360),
    label: `US inflation each year from ${firstYear} to ${LAST}, against Ramsey’s 4%`,
  });

  const columns = [
    { key: "year", label: "Year" },
    { key: "rate", label: "Prices that year", numeric: true, format: (v) => pct(v) },
    { key: (d) => (d.side === HIGH ? "Above" : "At or below"), label: "Against 4%" },
  ];
  figureData($("#years-fig"), rows, columns, {
    caption: `US inflation each year, ${firstYear}–${LAST}`,
    name: `inflation-${firstYear}-${LAST}`,
    csv: rows.map((d) => ({ year: d.year, inflation: d.rate })),
  });
}

function yearMarks(rows, [low, high], width) {
  const columns = { x1: "left", x2: "right", key: "year" };
  const bookLabel = { axis: "x", at: high, anchor: "end", dx: -6 };
  const showFirstBook = FIRST_BOOK >= rows[0].year;
  return [
    ...zeroLine(),
    // hover: one full-height column per year under its bar, so a short bar is as easy to point at as a tall one
    rect(rows, {
      id: "year-cols",
      ...columns,
      y1: () => low,
      y2: () => high,
      fill: "transparent",
    }),
    rect(rows, {
      id: "years",
      ...columns,
      y1: () => 0,
      y2: "rate",
      inset: width / rows.length > 6 ? 1 : 0.25,
      color: "side",
    }),
    ...refLine(CLAIM, {
      label: width >= NARROW ? "Ramsey’s 4%" : undefined,
      at: LAST + 0.5,
      anchor: "start",
      dx: 6,
      dy: 4,
    }),
    ...refLine(BOOK - 0.5, {
      ...bookLabel,
      label: "The Total Money Makeover, Sept 2003",
      dy: -22,
    }),
    ...(showFirstBook
      ? refLine(FIRST_BOOK, { ...bookLabel, label: "Financial Peace, 1992", dy: -8 })
      : []),
  ];
}

function yearTip({ year, rate, side }, firstYear) {
  /** The n years ending in this one, once the chart goes back that far. */
  const yearsTo = (n) => {
    const start = year - n + 1;
    return start >= firstYear ? [`${start}–${year}, a year`, pct(rateOver(start, year))] : null;
  };
  return {
    title: String(year),
    rows: [[side, "", YEAR_COLORS[side]], ["Prices that year", pct(rate)], yearsTo(5), yearsTo(10)],
  };
}

// ---------- every 5, 10, 30 and 40-year stretch
function describeStretches([five, ten]) {
  const lastHot = ten.above.length ? ten.above.at(-1).end : "—";
  stats($("#roll-tiles"), [
    tile(
      "5-year stretches above 4%",
      `${five.above.length} of ${five.all.length}`,
      `${share(five.above.length, five.all.length)} of them`,
    ),
    tile(
      "10-year stretches above 4%",
      `${ten.above.length} of ${ten.all.length}`,
      `${share(ten.above.length, ten.all.length)}, none ending after ${lastHot}`,
    ),
    tile(`The last 5 years, ${yearSpan(five.latest)}`, pct(five.latest.rate), "a year, compounded"),
    tile(`The last 10 years, ${yearSpan(ten.latest)}`, pct(ten.latest.rate), "a year, compounded"),
  ]);
}

function drawStretches(lines, firstYear) {
  const [five, ten] = lines;
  const rows = lines.flatMap(({ name, all }) => all.map((s) => ({ ...s, line: name })));
  const domain = axisRange(
    [...five.all, ...ten.all].map((s) => s.rate),
    0.02,
  );
  const [low, high] = domain;

  // shade the years that end a 5 or 10-year stretch above 4%
  const hotEnds = new Set([...five.above, ...ten.above].map((s) => s.end));
  const shading = yearRuns([...hotEnds].sort((a, b) => a - b)).flatMap(([from, to]) =>
    span(from - 0.5, to + 0.5, { y: domain }),
  );

  const define = (width) =>
    lineChart(rows, {
      x: "end",
      y: "rate",
      z: "line",
      color: {
        domain: lines.map((line) => line.name),
        range: lines.map((line) => STRETCH_COLORS[line.n]),
      },
      strokeWidth: 2.5,
      crosshair: true,
      before: [...shading, ...zeroLine()],
      after: [
        ...refLine(CLAIM),
        ...refLine(BOOK - 0.5, { axis: "x" }),
        ...(FIRST_BOOK >= firstYear ? refLine(FIRST_BOOK, { axis: "x" }) : []),
        ...stretchLabels(lines, { gap: (high - low) * 0.05, top: high }),
      ],
      xAxis: yearsAxis(firstYear, width),
      yAxis: rateAxis(domain, 0.02),
      margin: { top: 16, right: 92, bottom: 28, left: 44 },
      tip: tipRows((d) => stretchTip(d.end, lines)),
    });
  chart($("#roll"), define, {
    height: (w) => (w < NARROW ? 280 : 320),
    label: `Inflation over every 5, 10, 30 and 40-year stretch ending ${firstYear + 4} to ${LAST}, against Ramsey’s 4%`,
  });
  tabulateStretches(lines, firstYear);
}

function stretchTip(end, lines) {
  const rows = lines.map(({ n, byEnd }) => {
    const stretch = byEnd.get(end);
    if (!stretch) return [`${n} years`, "before the data"];
    return [`${n} years, ${yearSpan(stretch)}`, pct(stretch.rate), STRETCH_COLORS[n]];
  });
  return {
    title: `Stretches ending ${end}`,
    rows: [...rows, ["That year alone", pct(inflation(end))]],
  };
}

/**
 * The labels at the lines’ right ends, spaced like Bluebonnet’s endLabels() (lowest first, each at least `gap` above
 * the last, pulled back down if the highest one runs past `top`), but drawn here so each label can wear its line’s
 * color. Teal is too light for small text on the light page (3.5:1), so its label is mixed a quarter of the way to ink
 * (5.2:1, 7.0:1 dark).
 */
function stretchLabels(lines, { gap, top }) {
  const labels = lines
    .map(({ n, name, latest }) => ({
      n,
      name,
      year: latest.end,
      rate: latest.rate,
      y: latest.rate,
      label: `${n} yr ${pct(latest.rate)}`,
    }))
    .sort((a, b) => a.rate - b.rate);
  labels.forEach((label, i) => {
    if (i) label.y = Math.max(label.rate, labels[i - 1].y + gap);
  });

  const highest = labels.at(-1);
  const over = highest.y - Math.max(top, highest.rate);
  if (over > 0) {
    for (let i = labels.length - 1; i >= 0; i--) {
      labels[i].y -= over;
      const below = labels[i - 1];
      if (!below || below.y <= labels[i].y - gap) break;
      below.y = labels[i].y - gap;
    }
  }

  const ink = (n) => {
    const color = STRETCH_COLORS[n];
    return n === 30 ? `color-mix(in srgb, ${color} 75%, var(--ink))` : color;
  };
  return labels.map((label) =>
    decorative(
      text([label], {
        id: `roll-label-${label.n}`,
        x: "year",
        y: "y",
        text: "label",
        key: "name",
        anchor: "start",
        dx: 8,
        fontSize: 12.5,
        fontWeight: 600,
        fill: ink(label.n),
      }),
    ),
  );
}

/** The data behind the lines: a row for each year a stretch ends, a column for each length. */
function tabulateStretches(lines, firstYear) {
  const ends = range(firstYear + 4, LAST);
  const columns = [
    { key: (end) => end, label: "Ending" },
    ...lines.map(({ name, byEnd }) => ({
      key: (end) => byEnd.get(end)?.rate ?? null,
      label: name,
      numeric: true,
      format: (v) => (v == null ? "" : pct(v)),
    })),
  ];
  const csvRow = (end) => {
    const rates = lines.map(({ n, byEnd }) => [`y${n}`, byEnd.get(end)?.rate ?? ""]);
    return { end, ...Object.fromEntries(rates) };
  };
  figureData($("#roll-fig"), ends, columns, {
    caption: `Inflation a year over stretches ending ${firstYear + 4}–${LAST}`,
    name: `inflation-stretches-${firstYear}-${LAST}`,
    csv: ends.map(csvRow),
  });
}

// ---------- the stretch lengths, side by side
const LENGTH_ROWS = [
  [1, "1 year"],
  [5, "5 years"],
  [10, "10 years"],
  [30, "30 years, a retirement"],
  [40, "40 years, the book’s saving"],
];
const lengthColumn = (key, label) => ({
  key,
  label,
  text: false,
  sort: false,
  format: (html) => html,
});
const lengthTable = table($("#windows"), {
  className: "bb-table--nums bb-table--compact",
  columns: [
    { key: "label", label: "Stretch", rowHeader: true, text: true, sort: false },
    lengthColumn("above", "Above 4%"),
    lengthColumn("before", "Ending by 2002"),
    lengthColumn("since", "All since 2003"),
    lengthColumn("highest", "Highest"),
    lengthColumn("lowest", "Lowest"),
  ],
});

function compareLengths(firstYear) {
  const withNote = (main, note) => `${main}<span class="bb-subline">${note}</span>`;
  const rateAndYears = (stretch) => withNote(pct(stretch.rate), yearSpan(stretch));
  const countAbove = (stretches) =>
    stretches.length ? `${stretches.filter(isAbove).length} of ${stretches.length}` : "none yet";
  const rows = LENGTH_ROWS.map(([n, label]) => {
    const all = stretchesOf(n, firstYear);
    return {
      label,
      above: withNote(countAbove(all), share(all.filter(isAbove).length, all.length)),
      before: countAbove(all.filter((s) => s.end < BOOK_YEAR)),
      since: countAbove(all.filter((s) => s.start >= BOOK_YEAR)),
      highest: rateAndYears(all.reduce((a, b) => (b.rate > a.rate ? b : a))),
      lowest: rateAndYears(all.reduce((a, b) => (b.rate < a.rate ? b : a))),
    };
  });
  lengthTable.update(rows, {
    caption: `How often prices beat 4%, by length of stretch, ${firstYear}–${LAST}`,
  });
}

// ---------- the case for 4%
function makeTheCase([five, , thirty, forty]) {
  const spells = yearRuns(five.above.map((s) => s.end)).length;
  $("#case").innerHTML = [
    `<li><b>Prices rose ${pct(rateOver(1973, 2002))} a year over the 30 years before the book.</b> That was 1973 to 2002. A reader in their 50s had paid those prices their whole adult life. A 25-year-old, an adult only since 1996, had seen ${pct(rateOver(1996, 2002))} a year and might have thought 4% was high. Every 30-year stretch ending ${listEnds(thirty.above)} ran above 4%, ${thirty.above.length} in all. The book’s 4% sat between what those two readers had seen, and above the ${pct(rateOver(1926, 2002))} average from 1926 to 2002.</li>`,
    `<li><b>5-year stretches run hot often.</b> ${five.above.length} of ${five.all.length} ran above 4%, in ${spells} spells: stretches ending ${listEnds(five.above)}. The latest, ${yearSpan(five.latest)}, ran ${pct(five.latest.rate)} a year. A retiree feels those spells in full if the check rises with prices.</li>`,
    `<li><b>Over 40 years, 4% was often too low.</b> ${forty.above.length} of ${forty.all.length} 40-year stretches ran above 4%, every one ending ${listEnds(forty.above)}. Each of those includes 1974 to 1978, when prices rose 5% to 12% a year. Forty years is the book’s saving example, $625 a month from age 30 to 70, so a saver in those years needed more than the book’s numbers to keep the same buying power. The latest, ${yearSpan(forty.latest)}, ran ${pct(forty.latest.rate)} a year.</li>`,
    `<li><b>It costs less to guess high than to guess low.</b> If prices rise slower than planned, the check needs smaller raises, and the nest egg has room to spare. If they rise faster, the check falls behind, or the nest egg drains faster. Of the book’s numbers, this is the one the record supports.</li>`,
  ].join("");
}

// ---------- the whole page, from a first year
function draw(firstYear) {
  const years = range(firstYear, LAST);
  const lines = LENGTHS.map((n) => stretchLine(n, firstYear));
  for (const el of document.querySelectorAll(".y0")) el.textContent = firstYear;
  describeYears(years);
  drawYears(years);
  describeStretches(lines);
  drawStretches(lines, firstYear);
  compareLengths(firstYear);
  makeTheCase(lines);
}

// ---------- share buttons: the same picture as on the charts-to-share page, in a dialog
for (const button of document.querySelectorAll("[data-share]")) {
  button.addEventListener("click", () => {
    const card = window.CARDS.list.find((c) => c.id === button.dataset.share);
    window.ShareKit.open(card);
  });
}

// ---------- years shown, kept in the address: #from=1872 for the long record
const yearSwitch = segmented($("#from"), {
  onChange: (value) => {
    const firstYear = Number(value);
    const address = firstYear === 1926 ? location.pathname : "#from=" + firstYear;
    history.replaceState(null, "", address);
    draw(firstYear);
  },
});
const startYear = /from=1872/.test(location.hash) ? 1872 : 1926;
yearSwitch.set(String(startYear));
showLegends();
draw(startYear);
