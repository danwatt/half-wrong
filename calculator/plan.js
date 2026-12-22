// The plan: every setting on the page, kept in the address so a plan can be shared.
import { clampField } from "../fields.js";

// Each key is the setting’s name in the address (#ny=25&pay=5) and in its field’s data-k, so shared links depend on them.
const DEFAULTS = {
  bal: 0, // starting balance
  amt: 625, // each contribution
  freq: "month",
  cy: 30, // years of contributions
  craise: false, // raise contributions every year?
  cg: 4, // by this percent
  ny: 30, // years until retirement
  ry: 30, // years in retirement
  pay: 8, // the first year’s pay, as a percent of the balance
  praise: true, // raise the pay every year?
  pg: 4, // by this percent
  steady: 12, // the steady rate to compare with, percent
  mode: "run", // one continuous run, or "mix" and match
  from: 1926, // the first year to start saving, in one continuous run
  // The mix’s first years to start saving and to retire. An address leaves out defaults, so older links rely on 1977.
  sfrom: 1977,
  rfrom: 1977,
  dollars: "plain", // or "real", start-year dollars
};
const CHOICES = { freq: ["month", "year"], mode: ["run", "mix"], dollars: ["plain", "real"] };
const WHOLE = ["cy", "ny", "ry", "from", "sfrom", "rfrom"];
const UNUSED = { run: ["sfrom", "rfrom"], mix: ["from"] }; // left out of the address

export const plan = { ...DEFAULTS };
export const inputs = [...document.querySelectorAll("input[data-k]")];

// contributions run right up to retirement until they are given a length of their own
let contributeToTheEnd = true;

/** A number the setting’s field would accept. */
function clamp(key, value) {
  const input = inputs.find((i) => i.dataset.k === key);
  const clamped = clampField(input, value);
  return WHOLE.includes(key) ? Math.round(clamped) : clamped;
}

export function resetPlan() {
  Object.assign(plan, DEFAULTS);
  contributeToTheEnd = true;
}

/** Changes one of the number settings. */
export function setNumber(key, value) {
  plan[key] = clamp(key, value);
  if (key === "cy") contributeToTheEnd = plan.cy === plan.ny;
  if (key === "ny" && contributeToTheEnd) plan.cy = plan.ny;
}

/** Switching how years are used keeps the start year, so the switch alone changes the answer. */
export function setMode(mode) {
  if (mode === plan.mode) return;
  if (mode === "mix") {
    plan.sfrom = plan.from;
    plan.rfrom = plan.from;
  } else {
    plan.from = plan.sfrom;
  }
  plan.mode = mode;
}

// ---------- the address
/** A setting from the address, or its default if the text makes no sense. */
function parseSetting(key, text) {
  const fallback = DEFAULTS[key];
  if (typeof fallback === "boolean") return text === "1";
  if (typeof fallback === "number") {
    const number = parseFloat(text);
    return isFinite(number) ? clamp(key, number) : fallback;
  }
  return CHOICES[key].includes(text) ? text : fallback;
}

export function readAddress() {
  Object.assign(plan, DEFAULTS);
  const query = new URLSearchParams(location.hash.slice(1));
  for (const key of Object.keys(DEFAULTS)) {
    if (query.has(key)) plan[key] = parseSetting(key, query.get(key));
  }
  contributeToTheEnd = plan.cy === plan.ny;
}

/** Puts the settings that differ from the defaults in the address. */
export function writeAddress() {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(plan)) {
    if (value === DEFAULTS[key] || UNUSED[plan.mode].includes(key)) continue;
    query.set(key, typeof value === "boolean" ? Number(value) : value);
  }
  const hash = query.toString();
  history.replaceState(null, "", hash ? "#" + hash : location.pathname + location.search);
}
