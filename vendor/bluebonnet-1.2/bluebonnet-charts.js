// Bluebonnet chart colors for TanStack Charts (@tanstack/charts). Plain ES module, no dependencies.
//
//   import { theme, categorical, sequential, diverging, focus, story, dash, legend, quantile, robustDomain } from "./bluebonnet-charts.js";
//
// Every value is a CSS var() reference to a token in dist/bluebonnet.css, so a chart follows the
// page's light or dark theme without being rebuilt. Hand-maintained: keep in step with tokens.json.

const v = (name) => `var(--${name})`;
const steps = (prefix, n) => Object.freeze(Array.from({ length: n }, (_, i) => v(`${prefix}-${i + 1}`)));

/** The eight categorical series colors, in their fixed order. Assign in order; never skip or cycle. */
export const palette = steps("chart", 8);

/**
 * All twelve series colors. Slots 9–12 are opt-in: each sits close to one of the first eight, so use
 * them only in stacked bars and areas or in line charts with direct labels, never in scatterplots or maps.
 */
export const extendedPalette = steps("chart", 12);

/** The neutral for an "Other" bucket. */
export const other = v("chart-other");

/** Seven-step bluebonnet ramp for magnitude, low to high. */
export const sequential = steps("chart-seq", 7);

/** Seven-step paintbrush–gray–bluebonnet ramp for values around a meaningful center. Index 3 is the midpoint. */
export const diverging = steps("chart-div", 7);

/** Pass as `theme` in defineChart so automatic color uses all eight slots. Text and grid follow currentColor. */
export const theme = Object.freeze({ palette });

/**
 * Fixed color mapping for named series: `color: categorical(["Hill Country", "Coastal Bend"])`.
 * Colors follow the entity, not its rank, so keep the domain in the same order when data is filtered.
 * Name an `other` key to paint that series with the neutral. Past eight named series it throws, unless
 * you pass `extended: true` (up to twelve, with direct labels or a table). Past that, fold the rest into
 * "Other" or split the chart into small multiples.
 */
export function categorical(domain, { other: otherKey, legend, extended = false } = {}) {
  const colors = extended ? extendedPalette : palette;
  const named = domain.filter((d) => d !== otherKey);
  if (named.length > colors.length) {
    const hint = extended ? "" : " Pass extended: true for up to 12 in stacked bars or labeled lines,";
    throw new RangeError(`Bluebonnet has ${colors.length} series colors here; got ${named.length}.${hint} or fold the rest into "Other" or use small multiples.`);
  }
  let i = 0;
  const range = domain.map((d) => (d === otherKey ? other : colors[i++]));
  return legend ? { domain, range, legend } : { domain, range };
}

/** Story colors: one focus series in paintbrush, everything else context gray, plus spans and annotations. */
export const story = Object.freeze({
  focus: v("chart-focus"),
  context: v("chart-context"),
  band: v("chart-band"),
  annotation: v("chart-annotation"),
  reference: v("line-strong"),
  ink: v("ink"),
});

/** Dash patterns: projected or estimated lines, and reference lines. Pass as strokeDasharray. */
export const dash = Object.freeze({ projected: "5 4", reference: "3 3" });

/**
 * Highlight the series a chart is about: `color: focus(domain, "Llano")`. The focus keys (one, or an
 * array of up to three) take chart-focus; every other series takes chart-context. Use it whenever the
 * text talks about one series against the rest. Label the focus series directly.
 */
export function focus(domain, keys, { legend } = {}) {
  const on = new Set([].concat(keys));
  if (on.size > 3) throw new RangeError("Bluebonnet: focus() takes at most three series; use categorical() to color more.");
  const extra = [v("chart-1"), v("chart-3")];
  let k = 0;
  const range = domain.map((d) => (on.has(d) ? (k++ === 0 ? v("chart-focus") : extra[k - 2]) : v("chart-context")));
  return legend ? { domain, range, legend } : { domain, range };
}

const escHTML = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/**
 * A .bb-legend__items list in el (an element or its id) that matches the chart's colors:
 *   legend("legend-mix", categorical(TYPES))                       // the { domain, range } a chart's color takes
 *   legend(el, [{ label: "2025", color, line: true }, { label: "2015 (faded)", color, faded: true }])
 * shape: "line", "dash", "dots", "dot", "square", "diamond", "ring", "band" or "ref" for every swatch (or per item); line: true is shape "line".
 * Labels are text. Returns el.
 */
export function legend(el, colors, { shape, line } = {}) {
  const box = typeof el === "string" ? document.getElementById(el) : el;
  const items = Array.isArray(colors) ? colors : colors.domain.map((label, i) => ({ label, color: colors.range[i] }));
  box.innerHTML = '<ul class="bb-legend__items">' + items.map((it) => {
    const kind = it.shape ?? (it.line ? "line" : null) ?? shape ?? (line ? "line" : null);
    const cls = `bb-legend__swatch${kind ? ` bb-legend__swatch--${kind}` : ""}${it.faded ? " is-faded" : ""}`;
    return `<li class="bb-legend__item"><span class="${cls}"${it.color ? ` style="--bb-swatch:${escHTML(it.color)}"` : ""}></span>${escHTML(it.label)}</li>`;
  }).join("") + "</ul>";
  return box;
}

/** The p quantile (0–1) of the finite values, lower value at a tie (sorted[floor((n - 1) * p)]). */
export function quantile(values, p) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  return v.length ? v[Math.floor((v.length - 1) * Math.min(1, Math.max(0, p)))] : undefined;
}

/**
 * A color-scale domain that a few outliers can't stretch: the clip quantiles of the values, for continuous().
 *   continuous(robustDomain(vals, { clip: [0.03, 0.97] }))
 *   continuous(robustDomain(change, { symmetric: true, clip: 0.98, step: 0.5, min: 0.5 }), { scheme: "diverging" })
 * clip: [low, high] quantiles, or one number for the high end of the magnitudes when symmetric. symmetric:
 * [-m, m] around zero, m at least min. step rounds the ends outward. No values: [0, 1].
 */
export function robustDomain(values, { clip = [0.02, 0.98], symmetric = false, step, min } = {}) {
  const up = (v) => (step ? Math.ceil(v / step - 1e-9) * step : v);
  const down = (v) => (step ? Math.floor(v / step + 1e-9) * step : v);
  if (symmetric) {
    const p = Array.isArray(clip) ? clip[1] : clip;
    let m = up(quantile(values.map(Math.abs), p) ?? 0);
    if (min != null) m = Math.max(min, m);
    return [-(m || 1), m || 1];
  }
  const [a, b] = Array.isArray(clip) ? clip : [1 - clip, clip];
  const qa = quantile(values, a), qb = quantile(values, b);
  if (qa == null) return [0, 1];
  const lo = down(qa), hi = up(qb);
  return hi > lo ? [lo, hi] : [lo, lo + 1];
}
