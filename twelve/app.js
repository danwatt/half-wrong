// Did stocks grow 12%? Every rolling 5, 10, 20, 30 and 40-year window, for Ramsey’s four American Funds, an S&P 500
// index fund (1977-2025) and the S&P 500 itself, colored by whether it reached a target: 12% a year, Ramsey’s figure,
// unless the slider moves it (10% to 18%).
//
// windows.js has the settings, the windows and the colors; filings.js the lifetime returns the funds published;
// grid.js draws the window grid and growth.js the $10,000 section. This file has the color key, the two summary tables
// and the controls, and draws the page.
import { $, pct } from "../common.js";
import { segmented, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { LIFETIMES } from "./filings.js";
import { drawGrid, setUpWalkthrough, writeGridData } from "./grid.js";
import { drawGrowth, setUpGrowth } from "./growth.js";
import {
  FOUR_FUNDS,
  FULL_COLOR,
  LIFETIME_YEARS,
  SP500,
  WINDOWS,
  hideTip,
  lifetime,
  lifetimeOf,
  measureName,
  plainRate,
  rateColor,
  rateShade,
  reachedTarget,
  readPalette,
  shareShade,
  showTip,
  state,
  tableRows,
  targetText,
  windowFrom,
  windowsOf,
  yearsText,
} from "./windows.js";

const REACH = {
  1: "every window",
  0.9: "9 in 10 windows",
  0.75: "3 in 4 windows",
  0.5: "half the windows",
};

// ---------- the color key
function drawColorKey() {
  const { target } = state;
  const { below, above } = FULL_COLOR;
  const low = target - below;
  const high = target + above;
  const at = (v) => ((v - low) / (high - low)) * 100;

  const stops = [low, target - below / 2, target - 0.0001, target, target + above / 2, high]
    .map((v) => `${rateColor(v)} ${at(v)}%`)
    .join(", ");
  // Ticks sit at their real place on the bar, since the two sides can differ in length, and a side’s middle tick only
  // shows when that side has room for it.
  const hasRoom = (length) => length / (above + below) >= 0.4;
  const ticks = [low];
  if (hasRoom(below)) ticks.push(target - below / 2);
  ticks.push(target);
  if (hasRoom(above)) ticks.push(target + above / 2);
  const tick = (v, label) => `<span style="--at:${at(v)}%">${label}</span>`;
  const tickHTML =
    ticks.map((v) => tick(v, plainRate(v))).join("") +
    `<span style="--at:100%">${plainRate(high)}+</span>`;

  const swatch = (color, label, className = "") =>
    `<span class="bb-legend__item"><span class="bb-legend__swatch ${className}" style="--bb-swatch:${color}"></span>${label}</span>`;
  $("#ramp").innerHTML =
    swatch(rateColor(target - below / 2), `Short of ${targetText()}`) +
    `<span class="bb-ramp" aria-hidden="true"><span class="bb-ramp__bar" style="background:linear-gradient(90deg, ${stops})"></span><span class="bb-ramp__ticks">${tickHTML}</span></span>` +
    swatch(rateColor(target + above / 2), `${targetText()} or more`) +
    swatch(rateColor(-1), "Lost money", "lost");
}

// ---------- how often each reached the target
const windowHeads = WINDOWS.map((years) => `<th>${years} years</th>`).join("");

function drawRates() {
  const rows = tableRows().map(({ series, from, name }) => {
    const cells = WINDOWS.map((years) => {
      const windows = windowsOf(series, years, from);
      return shareCell(windows.filter(reachedTarget).length, windows.length);
    });
    return `<tr><th scope="row">${name}</th>${cells.join("")}${lifetimeCell(series)}</tr>`;
  });
  $("#rates").innerHTML =
    `<thead><tr><th>Reached ${targetText()} a year, ${measureName()}</th>${windowHeads}<th>Lifetime</th></tr></thead>` +
    `<tbody>${rows.join("")}</tbody>`;
}

function shareCell(count, total) {
  const share = count / total;
  return `<td style="background:${shareShade(share)}">${Math.round(100 * share)}%<small>${count}/${total}</small></td>`;
}

/** The year-ends since 1998 where a fund’s return since it began was at the target; only single funds have one. */
function lifetimeCell(series) {
  const fund = lifetimeOf(series);
  if (!fund) return `<td class="bb-muted">—</td>`;
  const reached = LIFETIME_YEARS.filter((year) => lifetime(fund, year).rate >= state.target);
  return shareCell(reached.length, LIFETIME_YEARS.length);
}

function writeRatesNote() {
  const first = FOUR_FUNDS.first;
  const wholeStretch = (series, from) =>
    windowFrom(series, from, series.first + series.returns.length - from);
  const index1928 = wholeStretch(SP500, 1928);
  const index1977 = wholeStretch(SP500, first);
  const four = wholeStretch(FOUR_FUNDS, first);
  $("#rates-note").innerHTML =
    `Over each whole stretch, the S&amp;P 500 <em>averaged</em> ${pct(index1928.averaged)} a year from 1928 and <em>grew</em> at ${pct(index1928.compounded)}, ` +
    `and from ${first} it <em>averaged</em> ${pct(index1977.averaged)} and <em>grew</em> at ${pct(index1977.compounded)}. ` +
    `The four funds <em>averaged</em> ${pct(four.averaged)} from ${first} and <em>grew</em> at ${pct(four.compounded)}.`;
}

// ---------- the safe rate: the most that every window of a length reached (its worst window’s rate), or, with the
// "Reached by" choice, the most that 9 in 10, 3 in 4 or half of them reached
let safeCells = []; // each cell’s windows, for the tip

function drawSafeRates() {
  safeCells = [];
  const rows = tableRows().map(({ series, from, name }) => {
    const cells = WINDOWS.map((years) => safeCell(name, years, windowsOf(series, years, from)));
    return `<tr><th scope="row">${name}</th>${cells.join("")}</tr>`;
  });
  $("#safe").innerHTML =
    `<thead><tr><th>Reached by ${REACH[state.reach]}, ${measureName()}</th>${windowHeads}</tr></thead>` +
    `<tbody>${rows.join("")}</tbody>`;
  for (const el of document.querySelectorAll(".reach-who")) el.textContent = REACH[state.reach];
}

function safeCell(name, years, windows) {
  const sorted = [...windows].sort((a, b) => a.value - b.value);
  // at least the chosen share of windows reached the value at this rank
  const pick = sorted[Math.floor(windows.length * (1 - state.reach) + 1e-9)];
  safeCells.push({ name, years, windows, sorted, pick });
  return `<td data-i="${safeCells.length - 1}" style="background:${rateShade(pick.value)}">${pct(pick.value)}<small>${yearsText(pick)}</small></td>`;
}

function showSafeTip(event) {
  const td = event.target.closest("td[data-i]");
  if (!td) return hideTip();
  const cell = safeCells[+td.dataset.i];
  const { name, years, windows, sorted, pick } = cell;
  const count = windows.length;
  const head = tipHTML({
    title: `${name}, ${years}-year windows (${count}, ${measureName()})`,
    sub: `Dashed line: ${pct(pick.value)}, reached by ${REACH[state.reach]}. Faint line: ${targetText()}.`,
  });
  const rateRow = (label, win) => [label, `${pct(win.value)} <small>${yearsText(win)}</small>`];
  const summary = tipHTML({
    rows: [
      ["ends " + windows[0].last, "ends " + windows.at(-1).last],
      rateRow("Worst", sorted[0]),
      rateRow("Median", sorted[Math.floor((count - 1) / 2)]),
      rateRow("Best", sorted.at(-1)),
    ],
  });
  // short records get every window listed, lowest first
  const list = count <= 12 ? windowList(cell) : "";
  showTip(event, head + safeTipChart(cell) + summary + list);
}

/** Every window as a bar, placed by its last year, with the cell’s value and the target as lines. */
function safeTipChart({ windows, pick }) {
  const width = 260;
  const height = 80;
  // The scale hugs the windows and the target, so close values still look different; bars grow from the bottom of the
  // scale, or from 0% when some windows lost money.
  const values = windows.map((win) => win.value);
  const top = Math.max(state.target, ...values);
  const bottom = Math.min(state.target, ...values);
  const pad = (top - bottom) * 0.25 || 0.01;
  const high = top + pad * 0.4;
  const low = bottom < 0 ? bottom - pad * 0.4 : Math.max(0, bottom - pad);
  const base = bottom < 0 ? 0 : low;
  const y = (v) => 4 + (height - 8) * (1 - (v - low) / (high - low));

  const column = width / windows.length;
  const barWidth = Math.max(1, column - (column > 4 ? 1 : 0)).toFixed(1);
  const bars = windows.map((win, i) => {
    const barTop = Math.min(y(win.value), y(base)).toFixed(1);
    const barHeight = Math.max(1, Math.abs(y(win.value) - y(base))).toFixed(1);
    const outline = win === pick ? ' stroke="var(--ink)" stroke-width="1.5"' : "";
    return `<rect x="${(i * column).toFixed(1)}" y="${barTop}" width="${barWidth}" height="${barHeight}" fill="${rateColor(win.value)}"${outline}/>`;
  });
  const line = (v, opacity, dash = "") =>
    `<line x1="0" x2="${width}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--ink)" stroke-width="1" opacity="${opacity}" ${dash}/>`;
  const lines = line(state.target, 0.45) + line(pick.value, 1, 'stroke-dasharray="3 3"');
  return `<svg class="tw-mini" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${bars.join("")}${lines}</svg>`;
}

function windowList({ sorted, pick }) {
  const items = sorted.map((win) => {
    const bold = win === pick ? ' style="font-weight:700"' : "";
    return `<div${bold}>${yearsText(win)}: ${pct(win.value)}</div>`;
  });
  return `<div class="tw-mini-list">${items.join("")}</div>`;
}

// ---------- the address holds the settings, so a view can be shared
function readAddress() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get("m") === "cagr") state.measure = "cagr";
  const target = +params.get("t");
  if (target >= 10 && target <= 18) state.target = Math.round(target * 10) / 1000;
  if (params.get("f") === "all") state.hideFunds = false;
  const reach = +params.get("r") / 100;
  if (REACH[reach]) state.reach = reach;
}

function writeAddress() {
  let hash = `#m=${state.measure}`;
  if (state.target !== 0.12) hash += `&t=${(state.target * 100).toFixed(1)}`;
  if (!state.hideFunds) hash += "&f=all";
  if (state.reach !== 1) hash += `&r=${state.reach * 100}`;
  history.replaceState(null, "", hash);
}

// ---------- controls
const measureButtons = segmented($("#measure"), {
  onChange: (measure) => {
    state.measure = measure;
    render();
  },
});
const reachButtons = segmented($("#reach"), {
  onChange: (reach) => {
    state.reach = +reach;
    render();
  },
});
$("#hide-funds").addEventListener("change", (event) => {
  state.hideFunds = event.target.checked;
  render();
});
$("#target").addEventListener("input", (event) => {
  state.target = Math.round(+event.target.value * 10) / 1000;
  render();
});
$("#safe").addEventListener("mousemove", showSafeTip);
$("#safe").addEventListener("mouseleave", hideTip);

function showSettings() {
  measureButtons.set(state.measure);
  reachButtons.set(String(state.reach));
  $("#hide-funds").checked = state.hideFunds;
  $("#target").value = (state.target * 100).toFixed(1);
  $("#o-target").textContent = targetText();
  for (const el of document.querySelectorAll(".tgt")) el.textContent = targetText();
}

function render() {
  readPalette();
  showSettings();
  drawColorKey();
  drawGrid();
  writeGridData();
  drawRates();
  writeRatesNote();
  drawSafeRates();
  drawGrowth();
  writeAddress();
}

// ---------- startup
$("#life-src").innerHTML = LIFETIMES.map(
  (fund) => `<li><a href="${fund.source}">${fund.sourceLabel}</a></li>`,
).join("");
readAddress();
setUpGrowth(render);
window.addEventListener("themechange", render);
render();
setUpWalkthrough(render);
