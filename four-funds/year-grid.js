// A grid of yearly returns: a row for each fund, a colored cell for each year. Built on Bluebonnet’s heatStrip(), with
// the fund’s ticker under its name, the book’s year marked, and the year under the pointer outlined in every row.
//
// A row is { key, label, sub, returns, gap, isFaded(i), note(i) }: returns line up with the grid’s years and are null
// where there is no data; isFaded and note, both optional, mark cells that need a caveat.
import {
  dataTable,
  downloadCSV,
  esc,
  heatStrip,
  tipHTML,
} from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const BOOK = 2003;

// ---------- colors
// Gains on the Big Sky diverging blues (div-5..7), losses in the site’s loss red (chart-5), deeper for bigger losses,
// so "blue years gained, red years lost" holds.
const lossRed = (percent) =>
  `color-mix(in srgb, var(--chart-5) ${percent}%, var(--surface-raised))`;
const BUCKETS = [
  { below: -0.2, color: "var(--chart-5)", label: "−20% or worse" },
  { below: -0.1, color: lossRed(65), label: "−20 to −10%" },
  { below: 0, color: lossRed(35), label: "−10 to 0%" },
  { below: 0.1, color: "var(--chart-div-5)", label: "0 to 10%" },
  { below: 0.25, color: "var(--chart-div-6)", label: "10 to 25%" },
  { below: Infinity, color: "var(--chart-div-7)", label: "25% or better" },
];
const colorOf = (r) => BUCKETS.find((bucket) => r < bucket.below).color;
const faded = (color) => `color-mix(in srgb, ${color} 45%, transparent)`;

/** The color scale as legend() items. */
export const scaleItems = () => BUCKETS.map(({ label, color }) => ({ label, color }));

// ---------- format
const plus = (v) => (v > 0 ? "+" : "");
const signedPct = (v) => (v < 0 ? "−" : plus(v)) + Math.abs(100 * v).toFixed(1) + "%";

// ---------- the grid
/**
 * Draws rows into el. The tip shows every row’s return in the year under the pointer.
 * titleSuffix: follows the year in the tip’s title. sourceNote(row, i): the tip’s last line, or "".
 */
export function drawYearGrid(el, rows, years, { label, titleSuffix = "", sourceNote }) {
  heatStrip(el, {
    rows: rows.map((row) => ({ ...row, values: row.returns })),
    start: years[0],
    ticks: years.filter((y) => y % 5 === 0),
    label,
    color: (r, row, i) => (row.isFaded?.(i) ? faded(colorOf(r)) : colorOf(r)),
    tip: (hovered, i) =>
      tipHTML({
        title: `${years[i]}${titleSuffix}`,
        rows: rows.map((row) => [
          esc(row.label) + (row.note?.(i) ?? ""),
          row.returns[i] == null ? "not yet" : signedPct(row.returns[i]),
        ]),
        lines: [hovered.returns[i] == null ? "" : sourceNote(hovered, i)],
      }),
  });
  el.querySelectorAll(".bb-heatstrip__label").forEach((labelEl, i) => {
    labelEl.innerHTML = `${esc(rows[i].label)}<span class="bb-subline">${esc(rows[i].sub)}</span>`;
  });
  markBook(el, years);
}

/** The book’s year: a dashed rule through every row, and its label above the first. */
function markBook(el, years) {
  const column = years.indexOf(BOOK);
  for (const cells of el.querySelectorAll(".bb-heatstrip__cells")) {
    cells.insertAdjacentHTML(
      "beforeend",
      `<line class="ff-book-rule" x1="${column}" x2="${column}" y1="0" y2="1"/>`,
    );
  }
  el.insertAdjacentHTML(
    "beforeend",
    `<div class="ff-book" style="--at:${column / years.length}" aria-hidden="true"><span>The book, 2003</span></div>`,
  );
}

/** Outlines the year under the pointer in every row. Call it once for a grid: it goes on working after redraws. */
export function outlineHoveredYear(el) {
  let outlined = [];
  const clear = () => {
    outlined.forEach((cell) => cell.classList.remove("is-hot"));
    outlined = [];
  };
  el.addEventListener("pointermove", (e) => {
    clear();
    const cells = e.target.closest(".bb-heatstrip__cells");
    if (!cells) return;
    const box = cells.getBoundingClientRect();
    const columns = cells.viewBox.baseVal.width;
    const column = Math.floor(((e.clientX - box.left) / box.width) * columns);
    outlined = [...el.querySelectorAll(`.bb-heatstrip__cells rect[x="${column}"]`)];
    for (const cell of outlined) {
      cell.classList.add("is-hot");
      cell.parentNode.appendChild(cell); // drawn last, so its neighbors don’t cover the outline
    }
  });
  el.addEventListener("pointerleave", clear);
}

// ---------- the data behind it
/**
 * The folded data table, left open across redraws, and a CSV button. No PNG button: figureData()’s PNG export needs a
 * TanStack chart, and this is a heatStrip().
 */
export function addGridData(figure, rows, years, { caption, name }) {
  const data = years.map((year, i) => ({ year, returns: rows.map((row) => row.returns[i]) }));
  const columns = [
    { key: "year", label: "Year" },
    ...rows.map((row, i) => ({
      key: (d) => d.returns[i],
      label: `${row.label} (${row.sub})`,
      numeric: true,
      format: (v) => (v == null ? "" : signedPct(v)),
    })),
  ];

  const template = document.createElement("div");
  template.innerHTML = dataTable(data, columns, { caption });
  const details = template.firstElementChild;
  const previous = figure.querySelector(":scope > .bb-chart__table");
  if (previous) {
    details.open = previous.open;
    previous.replaceWith(details);
  } else {
    figure.appendChild(details);
  }

  const tools = figure.querySelector(".bb-chart__tools");
  if (!tools.firstChild) {
    const title = figure.querySelector(".bb-chart__title").textContent;
    tools.innerHTML = `<button type="button" class="bb-download" aria-label="Download the data for ${esc(title)}">CSV</button>`;
  }
  tools.firstChild.onclick = () => downloadCSV(data, name + ".csv", columns);
}
