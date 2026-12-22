// Number helpers for the calculator: statistics, short formats for tiles and axes, and the sizing of chart scales.

// ---------- statistics
export function median(values) {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The value a share of the way (0 to 1) through a sorted list, in between two of them where it has to be. */
export function quantile(sorted, share) {
  const at = (sorted.length - 1) * share;
  const below = Math.floor(at);
  const above = Math.ceil(at);
  return sorted[below] + (sorted[above] - sorted[below]) * (at - below);
}

// ---------- formats
function shorten(size) {
  if (size >= 1e9) return +(size / 1e9).toFixed(size >= 1e10 ? 1 : 2) + "B";
  if (size >= 1e6) return +(size / 1e6).toFixed(size >= 1e7 ? 1 : 2) + "M";
  if (size >= 1e3) return Math.round(size / 1e3) + "K";
  return String(Math.round(size));
}
/** Dollars to about three digits: $40K, $1.25M */
export const shortMoney = (v) => (v < 0 ? "−" : "") + "$" + shorten(Math.abs(v));
/** A multiple: 2.5×, 14× */
export const times = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(2).replace(/0$/, "")) + "×";
/** A percentage as it was typed, to two places at most: 4 is 4%, 7.25 is 7.25% */
export const typedPct = (v) => `${+v.toFixed(2)}%`;
export const count = (n) => n.toLocaleString("en-US");
export const plural = (n, one, many = one + "s") => `${count(n)} ${n === 1 ? one : many}`;

// ---------- chart scales
/** About five round steps up to max: { step, top }. */
export function niceScale(max) {
  if (!(max > 0)) return { step: 1, top: 1 };
  const raw = max / 5;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = ([1, 2, 2.5, 5].find((m) => raw / power <= m) ?? 10) * power;
  return { step, top: Math.ceil(max / step - 1e-9) * step };
}

/** The highest value to make room for: the largest, unless a few run far above the rest and would flatten them. */
export function topOfMost(values, headroom) {
  const sorted = [...values].sort((a, b) => a - b);
  const largest = sorted.at(-1);
  const p95 = quantile(sorted, 0.95);
  return largest > 2.5 * p95 ? p95 * headroom : largest;
}

/** Labels { y, … } from the top down, each moved so it sits at least gap below the one before. */
export function nudgeApart(labels, gap) {
  const sorted = [...labels].sort((a, b) => a.y - b.y);
  sorted.forEach((label, i) => {
    if (i && label.y - sorted[i - 1].y < gap) label.y = sorted[i - 1].y + gap;
  });
  return sorted;
}
