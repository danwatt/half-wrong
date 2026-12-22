// The balance over the whole plan, one line for every pair of saving and retirement. Drawn by hand: up to 600 lines,
// with the one nearest the pointer picked out (or bands, past that), and the pairs behind a picked bar picked out too.
import { $, csvButton, money, svgEl } from "../common.js";
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { figureData } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { floatingTip, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { balancePath, steadyPath } from "./model.js";
import {
  count,
  median,
  niceScale,
  nudgeApart,
  quantile,
  shortMoney,
  topOfMost,
  typedPct,
} from "./numbers.js";
import { COLORS, pairTip, SHORT_LABEL } from "./outcomes.js";

const MAX_LINES = 600; // more pairs than this are drawn as bands instead of one line each
const REACH = 30; // how near a line the pointer has to be, in pixels

const svg = $("#path");
const tip = floatingTip();

// what is on screen: { run, paths, frame, group, focus, hovered, onPick }. hovered is the pair under the pointer.
let drawn = null;

export const drawsLines = (run) => run.pairs.length <= MAX_LINES;

/** focus is what a click picked out, or null; onPick(focus) is called by a click here. */
export function drawBalances(run, focus, onPick) {
  svg.innerHTML = "";
  const paths = run.pairs.map((pair) => balancePath(run, pair));
  const steady = run.real ? null : steadyPath(run);
  const typical = paths[0].map((_, year) => median(paths.map((path) => path[year])));

  const frame = layOut(run, paths, steady);
  svg.setAttribute("viewBox", `0 0 ${frame.width} ${frame.height}`);
  svg.setAttribute("width", frame.width);
  svg.setAttribute("height", frame.height);
  drawAxes(run, frame);
  if (drawsLines(run)) drawLines(run, paths, frame);
  else drawBands(paths, frame);
  svgEl("path", { d: frame.line(typical), class: "med" }, null, svg);
  if (steady) svgEl("path", { d: frame.line(steady), class: "plan" }, null, svg);
  drawEndLabels(run, frame, typical, steady);

  const group = svgEl("g", {}, null, svg);
  const hovered = drawn?.run === run ? drawn.hovered : null; // the same run is drawn again after a resize
  drawn = { run, paths, frame, group, focus, hovered, onPick };
  drawLegend(run, steady);
  addHover();
  paintFocus();
  addData(run, paths, typical, steady);
}

export function clearBalances() {
  svg.innerHTML = "";
  drawn = null;
}

// ---------- drawing
/** Sizes and scales. x(year) and y(balance) are pixels; line(path) is a path’s d attribute. */
function layOut(run, paths, steady) {
  const width = Math.max(300, $("#path-plot").clientWidth || 1040);
  const narrow = width < 640;
  const height = narrow ? 300 : 380;
  const left = narrow ? 50 : 64;
  const right = narrow ? 80 : 120;
  const top = 16;
  const bottom = 34;

  // keep the scale on the bulk of the stretches when a few run far above the rest
  let highest = topOfMost(
    paths.map((path) => Math.max(...path)),
    1.1,
  );
  if (steady) highest = Math.max(highest, Math.min(Math.max(...steady), highest * 1.6));
  const scale = niceScale(highest);

  const years = run.savingYears + run.retirementYears;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (year) => left + (year / years) * plotWidth;
  const y = (v) => top + (1 - Math.min(v, scale.top * 1.04) / scale.top) * plotHeight;
  const point = (v, year) => `${x(year).toFixed(1)},${y(v).toFixed(1)}`;
  const line = (path) => path.map((v, year) => (year ? "L" : "M") + point(v, year)).join("");
  return {
    width,
    height,
    left,
    right,
    top,
    bottom,
    plotWidth,
    plotHeight,
    years,
    scale,
    x,
    y,
    point,
    line,
  };
}

function drawAxes(run, frame) {
  const { width, height, left, right, top, bottom, years, scale, x, y } = frame;
  for (let v = 0; v <= scale.top + 1e-6; v += scale.step) {
    const across = { x1: left, x2: width - right, y1: y(v), y2: y(v), class: v ? "grid" : "axis" };
    svgEl("line", across, null, svg);
    svgEl("text", { x: left - 8, y: y(v) + 4, "text-anchor": "end" }, shortMoney(v), svg);
  }

  const step = yearStep(frame);
  for (let year = 0; year <= years; year += step) {
    const at = { x: x(year), y: height - bottom + 18, "text-anchor": "middle" };
    svgEl("text", at, year === 0 ? "Start" : `Year ${year}`, svg);
  }

  const { savingYears } = run;
  if (!savingYears) return;
  const retire = x(savingYears);
  const down = { x1: retire, x2: retire, y1: top, y2: height - bottom, class: "ret-line" };
  svgEl("line", down, null, svg);
  svgEl("text", { x: retire + 5, y: top + 10, class: "note" }, "Retire", svg);
}

/** Years between the labels along the bottom, with room for each label. */
function yearStep({ years, plotWidth }) {
  const STEPS = [1, 2, 5, 10];
  let step = 1;
  if (years > 60) step = 10;
  else if (years > 30) step = 5;
  else if (years > 12) step = 2;
  while (step < years && plotWidth / (years / step) < 56) {
    step = STEPS.find((s) => s > step) ?? step * 2;
  }
  return step;
}

function drawLines(run, paths, frame) {
  const group = svgEl("g", {}, null, svg);
  const opacity = Math.max(0.12, Math.min(0.6, 6 / Math.sqrt(paths.length)));
  run.pairs.forEach(({ outcome }, i) => {
    const stroke = COLORS[outcome];
    const style = `opacity:${opacity}`;
    svgEl("path", { d: frame.line(paths[i]), class: "ln", stroke, style }, null, group);
  });
}

/** Two bands: every path, and the middle 80% of them. */
function drawBands(paths, frame) {
  const group = svgEl("g", {}, null, svg);
  const byYear = paths[0].map((_, year) => paths.map((path) => path[year]).sort((a, b) => a - b));
  const edge = (share) => byYear.map((balances) => quantile(balances, share));
  const band = (from, to, className) => {
    const back = edge(from).map((v, year) => "L" + frame.point(v, year));
    const d = frame.line(edge(to)) + back.reverse().join("") + "Z";
    svgEl("path", { class: className, d }, null, group);
  };
  band(0, 1, "band-outer");
  band(0.1, 0.9, "band-inner");
}

function drawEndLabels(run, { width, right, y }, typical, steady) {
  const labels = [{ text: "Typical", y: y(typical.at(-1)) + 4 }];
  if (steady) {
    labels.push({ text: `Steady ${typedPct(run.plan.steady)}`, y: y(steady.at(-1)) + 4 });
  }
  for (const label of nudgeApart(labels, 14)) {
    svgEl("text", { x: width - right + 8, y: label.y, class: "end" }, label.text, svg);
  }
}

function drawLegend(run, steady) {
  const lines = ["kept", "shrank", "out"].map((outcome) => ({
    label: SHORT_LABEL[outcome],
    color: COLORS[outcome],
    shape: "square",
  }));
  const bands = {
    label: `Middle 80% of ${count(run.pairs.length)} pairs, and the full range`,
    color: "color-mix(in srgb, var(--chart-1) 30%, transparent)",
    shape: "band",
  };
  const items = drawsLines(run) ? lines : [bands];
  items.push({ label: "Typical (median) each year", color: "var(--ink)", shape: "line" });
  if (steady) {
    const label = `Steady ${typedPct(run.plan.steady)} a year`;
    items.push({ label, color: "var(--ink)", shape: "dash" });
  }
  legend($("#path-legend"), items);
}

// ---------- picking out lines
/** The pair whose line is nearest the pointer, by index, or null when none is within reach. */
function nearestPair(e) {
  const { paths, frame } = drawn;
  const onScreen = svg.createSVGPoint();
  onScreen.x = e.clientX;
  onScreen.y = e.clientY;
  const pointer = onScreen.matrixTransform(svg.getScreenCTM().inverse());
  const along = Math.round(((pointer.x - frame.left) / frame.plotWidth) * frame.years);
  const year = Math.max(0, Math.min(frame.years, along));
  let nearest = null;
  let distance = Infinity;
  paths.forEach((path, i) => {
    const d = Math.abs(frame.y(path[year]) - pointer.y);
    if (d < distance) {
      distance = d;
      nearest = i;
    }
  });
  return distance > REACH ? null : nearest;
}

function addHover() {
  const { run, frame, onPick } = drawn;
  const { left, top, plotWidth, plotHeight } = frame;
  const area = { x: left, y: top, width: plotWidth, height: plotHeight, class: "hit" };
  const hit = svgEl("rect", area, null, svg);
  if (!drawsLines(run)) return;

  hit.addEventListener("mousemove", (e) => {
    const nearest = nearestPair(e);
    hover(nearest);
    if (nearest == null) tip.hide();
    else tip.show(tipContent(pairTip(run, run.pairs[nearest])), e.clientX, e.clientY);
  });
  hit.addEventListener("mouseleave", () => {
    hover(null);
    tip.hide();
  });
  hit.addEventListener("click", () => {
    if (drawn.hovered == null) return;
    const { saving, retirement } = run.pairs[drawn.hovered];
    onPick({ s: saving.start, t: retirement.start });
  });
}

const tipContent = ({ title, sub, status, rows, foot }) =>
  tipHTML({ title, sub, rows: [[status[0], "", status[1]], ...rows], lines: [foot] });

/** A passing highlight, on top of any focus that was clicked. */
function hover(index) {
  drawn.hovered = index;
  paintFocus();
}

/** Picks out the pairs in a focus: { s } a saving start, { t } a retirement start, { s, t } one pair, or null. */
export function showFocus(focus) {
  if (!drawn) return;
  drawn.focus = focus;
  paintFocus();
}

export const inFocus = ({ saving, retirement }, focus) =>
  (focus.s == null || saving.start === focus.s) &&
  (focus.t == null || retirement.start === focus.t);

/** Draws the picked lines again on top of the rest, and says what is picked in the bar above the chart. */
function paintFocus() {
  const { run, paths, frame, group, focus, hovered } = drawn;
  const focused = focus ? [...run.pairs.keys()].filter((i) => inFocus(run.pairs[i], focus)) : [];
  const picked = hovered != null ? [hovered] : focused;

  group.innerHTML = "";
  svg.classList.toggle("dimmed", picked.length > 0 && drawsLines(run));
  for (const i of picked.slice(0, 400)) {
    const stroke = COLORS[run.pairs[i].outcome];
    svgEl("path", { d: frame.line(paths[i]), class: "ln focus", stroke }, null, group);
  }
  drawFocusBar(focused.length);
}

function drawFocusBar(pairs) {
  const { run, focus, onPick } = drawn;
  const bar = $("#focus-bar");
  if (!focus) {
    bar.innerHTML = `<span>${drawsLines(run) ? "Point at a line for its details; click a line or a bar to pick it out." : "Click a bar below to pick out its stretches."}</span>`;
    return;
  }
  bar.innerHTML = `<b>Showing ${describeFocus(run, focus)}${pairs > 1 ? `: ${pairs} pairs` : ""}.</b><button type="button" class="bb-btn bb-btn--secondary bb-btn--sm" id="unfocus">Show all</button>`;
  $("#unfocus").onclick = () => onPick(null);
}

function describeFocus(run, { s, t }) {
  if (t == null) return `saving from ${s}`;
  if (s == null) return `retiring in ${t}`;
  return run.savingYears ? `saved from ${s}, retired ${t}` : `retired ${t}`;
}

// ---------- the data behind it
/** The table has the typical balance and the steady plan, year by year; the CSV has every pair, or the same as bands. */
function addData(run, paths, typical, steady) {
  const { savingYears, plan } = run;
  const yearName = (year) => {
    if (year === 0) return "Start";
    return year === savingYears ? `${year} (retire)` : String(year);
  };
  const rows = typical.map((v, year) => ({ year, typical: v, steady: steady && steady[year] }));
  const columns = [
    { key: "year", label: "Year of the plan", format: yearName },
    { key: "typical", label: "Typical (median)", numeric: true, format: money },
  ];
  if (steady) {
    const label = `Steady ${typedPct(plan.steady)}`;
    columns.push({ key: "steady", label, numeric: true, format: money });
  }
  figureData($("#path-fig"), rows, columns, {
    caption: `The typical balance${steady ? " and the steady plan" : ""}, year by year${run.real ? ", in start-year dollars" : ""}`,
    tools: false,
  });

  const yearRow = (row) => ({
    year: row.year,
    typical: Math.round(row.typical),
    ...(steady && { steady_plan: Math.round(row.steady) }),
  });
  const csvRows = drawsLines(run) ? pairRows(run, paths) : rows.map(yearRow);
  csvButton($("#path-fig"), csvRows, "calculator-balance");
}

const pairRows = (run, paths) =>
  run.pairs.map(({ saving, retirement, outcome }, i) => ({
    saved_from: run.savingYears ? saving.start : "",
    retired: retirement.start,
    outcome,
    ...Object.fromEntries(paths[i].map((v, year) => [`year_${year}`, Math.round(v)])),
  }));
