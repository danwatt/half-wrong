// Saving, then spending: one plan for both halves of retirement, run through every stretch of the S&P 500 record.
// One continuous run: each stretch saves for some real years, then retires through the ones that follow.
// Mix and match: every saving stretch (from one year on) is paired with every retirement stretch (from another).
//
// This file has the controls, and draws everything again when the plan changes. The rest:
//   plan.js      the settings, and keeping them in the address
//   model.js     the math; reads HIST (../data.js)
//   results.js   the tiles, the summary and the table
//   balance-chart.js, bar-charts.js   the three charts; outcomes.js has the colors, labels and tips they share
//   portfolio-visualizer.js   checking the plan on another site
//   walkthrough.js   the steps of “How to read these charts”
//   numbers.js   statistics, formats and chart scales
import { $ } from "../common.js";
import { isMoney, parseNumber, peekBar, showField, stepMoney } from "../fields.js";
import { walkthrough } from "../tour.js";
import { copyLink, onResize, segmented } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { clearBalances, drawBalances, inFocus, showFocus } from "./balance-chart.js";
import { clearBars, drawRetirementBars, drawSavingBars } from "./bar-charts.js";
import { runHistory } from "./model.js";
import { plural } from "./numbers.js";
import { readColors } from "./outcomes.js";
import { inputs, plan, readAddress, resetPlan, setMode, setNumber, writeAddress } from "./plan.js";
import { drawCheck, onYearPicked } from "./portfolio-visualizer.js";
import {
  clearTable,
  drawHistoryNote,
  drawNothingFits,
  drawSummary,
  drawTable,
  drawTiles,
  shortAnswer,
} from "./results.js";
import { chartSteps } from "./walkthrough.js";

// ---------- state, besides the plan
let run = null; // the plan’s results, from runHistory()
let focus = null; // the pairs picked out: { s } a saving start, { t } a retirement start, or { s, t } one pair

const peek = peekBar($("#h-out"));

// ---------- drawing
let queued = false;
/** Draws once per frame, however many settings change in it. */
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    render();
  });
}

function render() {
  showPlan();
  writeAddress();
  run = runHistory(plan);
  peek(shortAnswer(run));

  const none = !run.pairs.length;
  document.querySelectorAll(".cx-res, .cx-rt").forEach((el) => (el.hidden = none));
  $("#empty").hidden = !none;
  if (none) {
    clearResults();
    return;
  }
  if (focus && !run.pairs.some((pair) => inFocus(pair, focus))) focus = null;
  drawHistoryNote(run);
  drawTiles(run);
  drawSummary(run);
  drawBalances(run, focus, toggleFocus);
  drawBars();
  drawTable(run);
  drawCheck(run, focus);
}

function drawBars() {
  drawSavingBars(run, focus, toggleFocus);
  drawRetirementBars(run, focus, toggleFocus);
}

function clearResults() {
  drawNothingFits(run);
  document.querySelectorAll(".cx-sv").forEach((el) => (el.hidden = true));
  clearBalances();
  clearBars();
  clearTable();
}

// ---------- picking out stretches
/** Picks pairs out on all three charts, or none of them for null. */
function setFocus(next) {
  focus = next;
  showFocus(focus);
  drawBars(); // they outline the picked stretch
}

/** What a click does: a second one on the same stretch lets go. */
function toggleFocus(next) {
  const again = next && focus && next.s === focus.s && next.t === focus.t;
  setFocus(again ? null : next);
  drawCheck(run, focus);
}

// ---------- controls
const change = (key) => (value) => {
  plan[key] = value;
  schedule();
};
const switches = {
  freq: segmented($("#seg-freq"), { onChange: change("freq") }),
  mode: segmented($("#seg-mode"), {
    onChange: (mode) => {
      setMode(mode);
      schedule();
    },
  }),
  dollars: segmented($("#seg-dollars"), { onChange: change("dollars") }),
};

/** Shows the plan in the controls. The field being typed in is left alone, unless all is true. */
function showPlan(all = false) {
  for (const input of inputs) {
    const value = plan[input.dataset.k];
    if (input.type === "checkbox") input.checked = value;
    else if (all || document.activeElement !== input) showField(input, value);
  }
  for (const [key, control] of Object.entries(switches)) control.set(plan[key]);
  $("[data-k=cg]").disabled = !plan.craise;
  $("[data-k=pg]").disabled = !plan.praise;
  $("#l-amt").textContent = plan.freq === "year" ? "Each year" : "Each month";
  document
    .querySelectorAll("[data-for]")
    .forEach((el) => (el.hidden = el.dataset.for !== plan.mode));
  $("#cy-hint").textContent = contributionHint();
}

function contributionHint() {
  if (plan.cy > plan.ny) return `Only the ${plan.ny} years before retiring count`;
  if (plan.cy < plan.ny) {
    return `Then ${plural(plan.ny - plan.cy, "year")} of growth with nothing added`;
  }
  return "";
}

function wireField(input) {
  const key = input.dataset.k;
  if (input.type === "checkbox") {
    input.addEventListener("change", () => change(key)(input.checked));
    return;
  }
  const edit = (value) => {
    setNumber(key, value);
    schedule();
  };
  input.addEventListener("input", () => {
    const value = parseNumber(input.value);
    if (isFinite(value)) edit(value);
  });
  input.addEventListener("change", () => showField(input, plan[key]));
  if (isMoney(input)) stepMoney(input, () => plan[key], edit);
}

/** Draws a plan that didn’t come from the fields. */
function startOver() {
  focus = null;
  showPlan(true);
  render();
}

inputs.forEach(wireField);
copyLink($("#copy"));
onYearPicked(() => drawCheck(run, focus));
$("#reset").addEventListener("click", () => {
  resetPlan();
  startOver();
});
// a shared link opened while the page is already up changes only the hash
window.addEventListener("hashchange", () => {
  readAddress();
  startOver();
});
window.addEventListener("themechange", () => {
  readColors();
  render();
});
onResize(() => {
  if (run.pairs.length) drawBalances(run, focus, toggleFocus);
});

// ---------- startup
readAddress();
readColors();
render();

walkthrough($("#tour"), () => {
  const before = focus;
  const pick = (next) => () => {
    if (focus !== next) setFocus(next);
  };
  return { steps: chartSteps(run, pick), end: pick(before) };
});
