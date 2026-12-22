// Bluebonnet annotations and chart recipes for TanStack Charts (@tanstack/charts).
//
//   import { chart, valueAxis, yearAxis, yearTicks, monthPos, tipText, tipRows, refLine, span, callout, endLabels,
//            zeroLine, gapLine, pointLine, slots, capAbove, offScale, noteBadges, uncertainty, hatch, lineChart, barChart,
//            slopeChart, dumbbellChart, seriesRows, stackedColumns, seriesLines, scatterChart, scaleLog, scaleSqrt,
//            figureTools, figureData }
//            from "./bluebonnet-marks.js";
//
// Annotations return arrays of marks: spread them into `marks: [...]` after the data marks.
// They draw in the annotation tokens (line-strong rules, chart-band spans, ink-muted italic text),
// so commentary never takes a series color. Recipes return a whole chart definition.
//
// Annotation marks are wrapped in decorative(), so they set scales but never take tooltips or focus.
// Needs an import map for "@tanstack/charts", its scales, "@tanstack/charts/tooltip",
// "@tanstack/charts/export" and "@tanstack/charts/mark/decorative" (see templates/article.html).

import { areaY, barX, barY, colorLegend, crosshair, dot, defineChart, group, link, lineY, mountChart, rect, ruleX, ruleY, stack, text } from "@tanstack/charts";
import { renderChartImage } from "@tanstack/charts/export";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scalePoint } from "@tanstack/charts/scales/point";
import { tooltip } from "@tanstack/charts/tooltip";
import { dash, focus as focusColors, quantile, story, theme } from "./bluebonnet-charts.js";
import { dataTable, downloadCSV, esc } from "./bluebonnet-report.js";

// ---------- mounting ----------
const live = new WeakMap();

/**
 * Mount a chart into el (an element or its id), replacing the one already there. Call it again with a new
 * definition on every redraw: the old chart is destroyed first, so its pointer listeners and tooltip don't
 * pile up, which clearing the element alone leaves behind. A null definition just clears el.
 *   chart("chart-trend", defineChart({ ... }));                     // height from CSS, label from data-label
 *   chart(el, definition, { height: 320, label: "GW by year", onPick: (d) => setYear(d.year) });
 *   chart(el, (width) => defineChart({ ... width < 600 ? fewer ticks : more ... }), { height: (w) => (w < 600 ? 260 : 320) });
 * height defaults to el's own height (.bb-chart__plot sets it with --bb-plot-h), then 300. label (the
 * chart's aria-label) defaults to data-label, id (the idPrefix for the chart's ids) to el.id. onPick(datum)
 * answers a click, Enter or Space on a mark (onSelect gets the raw point, or null off the marks). Any other
 * option goes to mountChart. Returns the chart handle, or null.
 * A definition (or height) given as a function of el's width is built again when that width changes by more
 * than 40px, so ticks, labels and margins can follow the layout. Every chart is mounted again once the web
 * fonts load, since its margins are measured from the axis labels.
 */
export function chart(el, definition, opts = {}) {
  const box = typeof el === "string" ? document.getElementById(el) : el;
  if (!box) throw new Error(`Bluebonnet chart(): no element ${el}`);
  live.get(box)?.handle?.destroy();
  live.delete(box);
  box.textContent = "";
  if (!definition) return null;
  const width = box.clientWidth, sized = typeof definition === "function" || typeof opts.height === "function";
  const { height, label, id, onPick, ...host } = opts;
  const handle = mountChart(box, {
    definition: typeof definition === "function" ? definition(width) : definition,
    height: (typeof height === "function" ? height(width) : height) ?? (box.clientHeight || 300),
    ariaLabel: label ?? box.dataset.label ?? box.getAttribute("aria-label") ?? "Chart",
    idPrefix: id ?? (box.id || undefined),
    ...(onPick ? { onSelect: (p) => p?.datum && onPick(p.datum, p) } : {}),
    ...host,
  });
  live.set(box, { handle, definition, opts, width, sized });
  const fontsPending = document.fonts && document.fonts.status !== "loaded";
  if (fontsPending) mounted.add(box);
  if (sized && typeof ResizeObserver !== "undefined" && !watched.has(box)) {
    watched.add(box);
    let t;
    new ResizeObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => {
        const m = live.get(box);
        if (m?.sized && Math.abs(box.clientWidth - m.width) > 40) chart(box, m.definition, m.opts);
      }, 120);
    }).observe(box);
  }
  if (fontsPending && !fontsHooked) {
    fontsHooked = true;
    document.fonts.ready.then(() => {
      const boxes = [...mounted]; mounted.clear();
      for (const b of boxes) { const m = live.get(b); if (b.isConnected && m) chart(b, m.definition, m.opts); }
    });
  }
  return handle;
}
const mounted = new Set(), watched = new WeakSet();
let fontsHooked = false;

// ---------- Axes and tooltips ----------

const tidy = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
// TanStack escapes labels as strings; let formats return numbers.
const asText = (f) => f && ((...a) => String(f(...a) ?? ""));

/**
 * A linear value axis for scales.x or scales.y, with grid lines.
 *   y: valueAxis({ label: "GW", format: (v) => fmt.num(v) })
 *   y: valueAxis({ domain: [0, top], nice: 4, count: 4, format: tick })   // a fixed domain, rounded to about 4 ticks
 * Without a domain the axis runs to the data, rounded (nice). values fixes the ticks; count asks for about
 * that many; format labels them. grid: false for an x axis.
 */
export function valueAxis({ label, format, count, values, domain, nice = true, grid = true } = {}) {
  let scale = scaleLinear;
  if (domain) { scale = scaleLinear().domain(domain); if (nice) scale = typeof nice === "number" ? scale.nice(nice) : scale.nice(); }
  const ticks = tidy({ format: asText(format), count, values });
  const axis = tidy({ label, ticks: Object.keys(ticks).length ? ticks : undefined });
  return tidy({ scale, nice: domain ? undefined : nice || undefined, grid: grid || undefined, axis: Object.keys(axis).length ? axis : undefined });
}

/**
 * Whole years for ticks between from and to: every step years, on multiples of step. Without a step,
 * the smallest of 1, 2, 5, 10, 20, 25, 50 that gives about one label per `every` px of `width`
 * (or at most `max` labels when no width is known).
 */
export function yearTicks(from, to, { step, width, every = 44, max = 8 } = {}) {
  const span = Math.max(1, to - from + 1);
  const room = width ? Math.max(2, Math.floor(Math.max(120, width) / every)) : max;
  const s = step ?? [1, 2, 5, 10, 20, 25, 50, 100].find((k) => span / k <= room) ?? 100;
  const out = [];
  for (let y = Math.ceil(from / s) * s; y <= to; y += s) out.push(y);
  return out;
}

/**
 * A year axis on a linear scale, for line and area charts with a number year (or monthPos) on x.
 *   x: yearAxis(1895, 2026, { pad: 1 })
 *   chart: ({ width }) => ({ ..., scales: { x: yearAxis(from, to, { width: width - 80 }) } })
 * values or step fix the ticks (see yearTicks); format defaults to the whole year.
 */
export function yearAxis(from, to, { pad = 0, values, step, width, every, label, format = (v) => String(Math.round(v)) } = {}) {
  const lo = from === to && !pad ? from - 0.5 : from - pad, hi = from === to && !pad ? to + 0.5 : to + pad;
  return { scale: scaleLinear().domain([lo, hi]), axis: tidy({ label, ticks: { values: values ?? yearTicks(from, to, { step, width, every }), format } }) };
}

/** "2024-03" as a fractional year (2024.1667), so each January lands on a whole number on a year axis. */
export const monthPos = (month) => +month.slice(0, 4) + (+month.slice(5, 7) - 1) / 12;

/**
 * A one-line tooltip: tooltip: tipText((d) => `${d.year}: ${fmt.num(d.gw)} GW`). d is the datum under the pointer.
 */
export const tipText = (format, opts = {}) => ({ use: tooltip, ...opts, format: (p) => format(p.datum, p) });

/**
 * A tooltip with a title and label–value rows, for charts focused by group (every series at one x):
 *   tooltip: tipRows((d, points) => ({ title: d.year, rows: points.map((p) => [p.datum.type, fmt.num(p.datum.gw), color(p.datum.type)]) }))
 * A row is [label, value, color], { label, value, color }, or a string (a note with no value); null rows are
 * dropped. Return null for no tooltip. Extra options (sticky: false) go to the tooltip.
 */
export function tipRows(content, opts = {}) {
  const row = (r) => (Array.isArray(r) ? tidy({ label: String(r[0]), value: String(r[1] ?? "–"), color: r[2] || undefined }) : typeof r === "string" ? { label: r, value: "" } : r);
  return {
    use: tooltip, ...opts,
    content: (points) => {
      const d = points[0]?.datum;
      const out = d == null ? null : content(d, points);
      return out ? { title: String(out.title ?? ""), rows: (out.rows ?? []).filter(Boolean).map(row) } : { title: "", rows: [] };
    },
  };
}

let n = 0;
const nid = (kind) => `bb-annot-${kind}-${++n}`;
const NOTE = { fontSize: 12, fill: story.annotation };

/**
 * A reference line: a target, a threshold, an average. Dashed, in line-strong.
 *   refLine(4, { label: "Ramsey's 4%", at: 1930 })           horizontal, label at x = 1930
 *   refLine(2003, { axis: "x", label: "Book published", at: 11 })  vertical, label at y = 11
 *   refLine(t, { axis: "x", label: "Aug 2026", at: top, dy: 10, strong: true })  the picked month: solid ink, bold label
 */
export function refLine(value, { axis = "y", label, at, anchor = "start", dx = 4, dy = -6, strong = false } = {}) {
  const id = strong ? `bb-mark-ref-${++n}` : nid("ref");  // not bb-annot-: annotations are set in italic
  // strong: a solid ink rule with a bold ink label, for the picked month or year rather than a reference value
  const look = strong ? { stroke: story.ink, strokeWidth: 1.5 } : { stroke: story.reference, strokeDasharray: dash.reference, strokeWidth: 1 };
  const rule = (axis === "y" ? ruleY : ruleX)([value], { id, ...look });
  if (label == null || at == null) return [decorative(rule)];
  const d = axis === "y" ? { x: at, y: value, label } : { x: value, y: at, label };
  const font = strong ? { fontSize: 12, fontWeight: 600, fill: story.ink } : NOTE;
  return [rule, text([d], { id: id + "-label", x: "x", y: "y", text: "label", key: "label", anchor, dx, dy, ...font })].map(decorative);
}

/**
 * A shaded span: a recession, a policy period, a forecast window. Give the y extent of the plot
 * (usually the y domain) so the span runs top to bottom, and a label placed at y = labelAt.
 *   span(1973, 1975, { y: [-6, 12], label: "Oil shock", labelAt: 11.5 })
 */
export function span(from, to, { axis = "x", y, x, label, labelAt, fill = story.band } = {}) {
  const id = nid("span");
  const box = axis === "x"
    ? rect([{ x1: from, x2: to, y1: y[0], y2: y[1] }], { id, x1: "x1", x2: "x2", y1: "y1", y2: "y2", fill, key: () => id })
    : rect([{ y1: from, y2: to, x1: x[0], x2: x[1] }], { id, x1: "x1", x2: "x2", y1: "y1", y2: "y2", fill, key: () => id });
  if (label == null) return [decorative(box)];
  const d = axis === "x" ? { x: from, y: labelAt ?? y[1], label } : { x: labelAt ?? x[0], y: to, label };
  return [box, text([d], { id: id + "-label", x: "x", y: "y", text: "label", key: "label", anchor: "start", dx: 4, dy: axis === "x" ? 12 : -6, ...NOTE })].map(decorative);
}

/**
 * Call out one point: a ring on the point and a note beside it. With labelX/labelY (data units),
 * the note sits there and a thin line connects it to the point.
 *   callout({ year: 1980, rate: 13.5 }, { x: "year", y: "rate", text: "Inflation peaks at 13.5%" })
 */
export function callout(datum, { x, y, text: label, dx = 10, dy = -10, anchor = "start", labelX, labelY } = {}) {
  const id = nid("callout");
  const px = typeof x === "function" ? x(datum) : datum[x], py = typeof y === "function" ? y(datum) : datum[y];
  const marks = [dot([{ x: px, y: py }], { id, x: "x", y: "y", r: 4.5, fill: "var(--surface)", stroke: story.ink, strokeWidth: 1.5, key: () => id })];
  const at = labelX != null && labelY != null ? { x: labelX, y: labelY } : { x: px, y: py };
  if (labelX != null && labelY != null) {
    marks.unshift(link([{ x1: px, y1: py, x2: labelX, y2: labelY }], { id: id + "-line", x1: "x1", y1: "y1", x2: "x2", y2: "y2", stroke: story.annotation, strokeWidth: 1, key: () => id + "-line" }));
  }
  marks.push(text([{ ...at, label }], { id: id + "-label", x: "x", y: "y", text: "label", key: "label", anchor, dx: labelX != null ? (anchor === "end" ? -4 : 4) : dx, dy: labelX != null ? 4 : dy, ...NOTE }));
  return marks.map(decorative);
}

/**
 * Labels at the end of each line, nudged apart so close finishes don't overprint. rows are the
 * same rows as the lineY mark, in x order within each series. Give the chart a right margin.
 *   endLabels(rows, { x: "year", y: "value", z: "region", format: (r) => `${r.region} ${r.value}%` })
 * gap is in y data units (default 6% of the y range: of domain when given, else of the rows' values, so pass
 * domain when rows are only the labelled lines). focus names series to set in bold ink.
 * anchor: "end" with a negative dx labels the start of each line instead (slope charts).
 */
export function endLabels(rows, { x, y, z, gap, domain, format, focus: focusKeys, fontSize = 12, dx = 8, anchor = "start" } = {}) {
  const get = (k) => (typeof k === "function" ? k : (r) => r[k]);
  const X = get(x), Y = get(y), Z = get(z);
  const last = new Map();
  rows.forEach((r) => { if (Number.isFinite(Y(r))) last.set(Z(r), r); });
  const ys = rows.map(Y).filter(Number.isFinite);
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const g = gap ?? ((domain ? domain[1] - domain[0] : hi - lo) * 0.06);
  const ends = [...last.values()].map((r) => ({ x: X(r), y: Y(r), labelY: Y(r), z: Z(r), row: r })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i) e.labelY = Math.max(e.y, ends[i - 1].labelY + g); });
  const over = ends.length ? ends[ends.length - 1].labelY - Math.max(hi, ends[ends.length - 1].y) : 0;
  if (over > 0) for (let i = ends.length - 1; i >= 0; i--) {
    ends[i].labelY -= over;
    if (i && ends[i - 1].labelY > ends[i].labelY - g) ends[i - 1].labelY = ends[i].labelY - g; else if (i) break;
  }
  const on = new Set([].concat(focusKeys ?? []));
  ends.forEach((e) => { e.label = format ? format(e.row) : String(e.z); e.strong = on.has(e.z); });
  const id = `bb-label-${++n}`; // labels, not commentary: upright
  const base = { x: "x", y: "labelY", text: "label", key: "z", anchor, dx, fontSize };
  const plain = ends.filter((e) => !e.strong), strong = ends.filter((e) => e.strong);
  return [
    ...(plain.length ? [text(plain, { id: id + "-labels", ...base, fill: on.size ? story.annotation : story.ink, fontWeight: on.size ? 400 : 600 })] : []),
    ...(strong.length ? [text(strong, { id: id + "-focus", ...base, fill: story.ink, fontWeight: 700 })] : []),
  ].map(decorative);
}

/**
 * A solid baseline at zero for bars and lines that go negative (net income, battery charging).
 * Drawn in line-strong, never takes the tooltip. Put it first in marks so the data draws over it.
 *   marks: [...zeroLine(), barY(rows, { x: "year", y: "net" })]
 */
export function zeroLine({ axis = "y" } = {}) {
  const id = nid("zero");
  const o = { id, stroke: story.reference, strokeOpacity: 1, strokeWidth: 1 };
  return [decorative(axis === "y" ? ruleY([0], o) : ruleX([0], o))];
}

/**
 * A line that breaks where a value is missing, with a dashed bridge across each break, so a
 * missing or left-out year reads as a gap rather than a straight run. rows hold only the points
 * to draw; `at` is a numeric position (default x) and a jump of more than `step` is a break.
 * Other options go to lineY (color, stroke, strokeWidth). bridge: false breaks without a dash.
 *   ...gapLine(rows, { x: "fy", y: "rev", z: "series", color: "series", at: "year" })
 */
export function gapLine(rows, { x, y, z, at = x, step = 1, bridge = true, id = nid("gapline"), strokeDasharray = dash.projected, ...line } = {}) {
  const get = (k) => (typeof k === "function" ? k : k == null ? () => "" : (r) => r[k]);
  const A = get(at), Y = get(y), Z = get(z);
  const groups = new Map();
  rows.forEach((r) => { if (!Number.isFinite(Y(r))) return; const k = Z(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  const runs = [], gaps = [];
  groups.forEach((g, k) => {
    let run = 0;
    g.forEach((r, i) => {
      if (i && A(r) - A(g[i - 1]) > step) { run++; gaps.push({ ...g[i - 1], bbGap: `${k}~${run}` }, { ...r, bbGap: `${k}~${run}` }); }
      runs.push({ ...r, bbRun: `${k}~${run}` });
    });
  });
  const marks = [lineY(runs, { ...line, id, x, y, z: "bbRun" })];
  if (bridge && gaps.length) marks.unshift(decorative(lineY(gaps, { ...line, id: id + "-gap", x, y, z: "bbGap", strokeDasharray })));
  return marks;
}

/**
 * A line with a dot on each point, over bars or on its own: expenses over a stacked revenue chart, a running
 * total. Breaks where a value is missing (gapLine, no bridge unless asked). r: the dot radius, a number or a
 * function of the row; 0 draws the line alone. dash: a stroke-dasharray for the line (a trend line).
 *   after: pointLine(rows, { x: "fy", y: "exp", at: "year", stroke: "var(--chart-2)", r: (d) => (d.short ? 5 : 3.5) })
 *   after: pointLine(trend, { x: "year", y: "t", stroke: "var(--chart-focus)", dash: "6 4", r: 0 })
 *   after: pointLine([peak], { x: "week", y: "reports", r: 3.5, fill: "var(--chart-1)", line: false })   a marked point
 */
export function pointLine(rows, { x, y, at = x, stroke = story.ink, strokeWidth = 2, r = 4, fill = stroke, dash: dashes, bridge = false, line = true, id = nid("pointline") } = {}) {
  const marks = !line ? []
    : dashes  // a dashed line has no breaks to show: draw it straight through
    ? [lineY(rows.filter((d) => Number.isFinite(typeof y === "function" ? y(d) : d[y])), tidy({ id, x, y, stroke, strokeWidth, strokeDasharray: dashes }))]
    : gapLine(rows, { id, x, y, at, bridge, stroke, strokeWidth });
  if (r) marks.push(dot(rows, { id: id + "-dots", x, y, r, fill, stroke: "var(--surface-raised)", strokeWidth: 2 }));
  return marks;
}

/**
 * A band scale that keeps every category in its slot, even one with no data, for scales.x or
 * scales.y. (Passing the scaleBand factory instead lets the chart infer the domain from the data,
 * so a missing year would close up.)
 *   scales: { x: slots(years.map(String)), y: { scale: scaleLinear, nice: true } }
 *   xAxis: slots(WEEKS, { point: true, padding: 0.05, axis: { ticks: { values } } })   points, for a line over categories
 */
export function slots(domain, { padding = 0.25, point = false, ...rest } = {}) {
  return { scale: (point ? scalePoint() : scaleBand()).domain(domain).padding(padding), ...rest };
}

/**
 * A y-axis cap for a series with one extreme value (a storm, a scarcity month) that would flatten
 * everything else: about `headroom` above the second-largest value, rounded. Returns null when the
 * largest value is under `ratio` times the next, so the axis can run to the data.
 *   const cap = capAbove(rows.map((r) => r.price));   // then clip: true and ...offScale(rows, { cap })
 */
export function capAbove(values, { ratio = 2.5, headroom = 1.15, round } = {}) {
  const v = values.filter(Number.isFinite).sort((a, b) => b - a);
  if (v.length < 2 || !(v[1] > 0) || v[0] <= ratio * v[1]) return null;
  const raw = v[1] * headroom;
  const step = round ?? 10 ** Math.floor(Math.log10(raw)) / 2;
  return Math.ceil(raw / step) * step;
}

/**
 * Values past a capped y axis: a small triangle at the top edge in the series color and the value
 * beside it, on whichever side has room (dx pixels away: widen it when the line comes back down
 * gently, as daily data does). rows are all the plotted rows; only those above cap draw.
 * Give the chart clip: true and a y domain ending at cap, so the line stops at the edge.
 *   ...offScale(rows, { x: "month", y: "price", cap, color: (d) => colors[d.series], format: (d) => d.label + ": $" + d.price })
 */
export function offScale(rows, { x, y, cap, color = story.ink, format, flipAt = 0.6, dx = 8, fontSize = 12 } = {}) {
  if (cap == null) return [];
  const get = (k) => (typeof k === "function" ? k : (r) => r[k]);
  const X = get(x), Y = get(y);
  const xs = rows.map(X).filter(Number.isFinite);
  const lo = Math.min(...xs), hi = Math.max(...xs);
  const over = rows.filter((r) => Y(r) > cap).map((r) => {
    const right = hi > lo && (X(r) - lo) / (hi - lo) > flipAt;
    return { x: X(r), y: cap, label: format ? format(r) : String(Y(r)), right, row: r };
  });
  if (!over.length) return [];
  const id = nid("offscale");
  const fill = typeof color === "function" ? (d) => color(d.row) : color;
  return [
    text(over, { id, x: "x", y: "y", text: () => "\u25B2", fill, fontSize: 10, dy: 5 }),
    text(over, { id: id + "-label", x: "x", y: "y", text: "label", anchor: (d) => (d.right ? "end" : "start"), dx: (d) => (d.right ? -dx : dx), dy: 6, fontSize, fontWeight: 600, fill: story.annotation }),
  ].map(decorative);
}

/**
 * Numbered badges on a chart, keyed to a list under it (chartNotes() in bluebonnet-report.js).
 * notes carry a number and an x/y point. With plot (a responsive chart's height, its locked top and
 * bottom margins and the y domain), each badge sits `lift` pixels above its point and stays inside
 * the plot; a point above the domain gets its badge just under the offScale() label. Without plot,
 * badges sit on their points. ground is the color behind the chart (the ring and the number).
 *   chart: ({ height }) => ({ marks: [..., ...noteBadges(notes, { x: "month", y: "price", plot: { height, margin, domain: [0, cap] } })], margin, clip: true })
 */
export function noteBadges(notes, { x, y, n = "n", plot, lift = 16, ground = "var(--surface)" } = {}) {
  const get = (k) => (typeof k === "function" ? k : (r) => r[k]);
  const X = get(x), Y = get(y), N = get(n);
  const badges = notes.filter((d) => Number.isFinite(X(d)) && Number.isFinite(Y(d))).map((d) => {
    let at = Y(d);
    if (plot) {
      const { height, margin, domain: [d0, d1] } = plot;
      const h = height - margin.top - margin.bottom;
      const py = (v) => margin.top + h * (1 - (Math.min(v, d1) - d0) / (d1 - d0));
      const px = at > d1 ? margin.top + 36 : Math.max(margin.top + 10, py(at) - lift);
      at = d0 + (d1 - d0) * (1 - (px - margin.top) / h);
    }
    return { x: X(d), y: at, n: String(N(d)) };
  });
  if (!badges.length) return [];
  const id = nid("badge").replace("bb-annot-", "bb-"); // badge numbers are labels, not italic commentary
  return [
    dot(badges, { id, x: "x", y: "y", r: 9, fill: story.ink, stroke: ground, strokeWidth: 2, key: "n" }),
    text(badges, { id: id + "-n", x: "x", y: "y", text: "n", key: "n", fontSize: 11, fontWeight: 700, fill: ground }),
  ].map(decorative);
}

/**
 * A shaded band for a range of plausible values (confidence interval, forecast range, min–max).
 * Draw the central line on top with lineY; draw projected stretches with strokeDasharray: dash.projected.
 *   uncertainty(rows, { x: "year", low: "lo", high: "hi" })
 */
export function uncertainty(rows, { x, low, high, z, fill = "var(--chart-1)", opacity = 0.12 } = {}) {
  return [decorative(areaY(rows, { id: nid("band"), x, y1: low, y2: high, z, fill, fillOpacity: opacity }))];
}

/**
 * A hatch pattern for estimated or preliminary bars and areas. Adds one hidden <svg> of pattern
 * defs to the page the first time; returns the fill to pass: barY(rows, { fill: (r) => r.est ? hatch() : undefined })
 */
export function hatch(color = "var(--chart-1)", id = "bb-hatch") {
  const pid = id + (color === "var(--chart-1)" ? "" : "-" + color.replace(/\W+/g, ""));
  if (!document.getElementById(pid)) {
    let defs = document.getElementById("bb-hatch-defs");
    if (!defs) {
      document.body.insertAdjacentHTML("beforeend", '<svg id="bb-hatch-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs></defs></svg>');
      defs = document.getElementById("bb-hatch-defs");
    }
    defs.querySelector("defs").insertAdjacentHTML("beforeend",
      `<pattern id="${pid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--surface)"/><rect width="2.5" height="6" style="fill:${color}"/></pattern>`);
  }
  return `url(#${pid})`;
}

// ---------- Recipes ----------

const uniq = (rows, key) => [...new Set(rows.map((r) => (typeof key === "function" ? key(r) : r[key])))];
const axisFor = (a, ctx) => (typeof a === "function" ? a(ctx) : a);
function define({ marks, x, y, color, margin, th, focus: f, tip, rest: { legend: key, ...rest } = {} }) {
  // legend: true (below the plot) or colorLegend() options: the color key drawn inside the chart
  if (key && color) color = { ...color, legend: colorLegend(key === true ? { placement: "bottom" } : key) };
  // marks, like the axes, may be a function of { width, height }, and so may any entry (before/after marks
  // that depend on the size), returning a mark or an array of marks
  const sized = (m) => typeof m === "function" && !m.type;
  const build = (ctx) => tidy({
    marks: [].concat(axisFor(marks, ctx)).flatMap((m) => (sized(m) ? [].concat(m(ctx)) : [m])),
    scales: { x: axisFor(x, ctx), y: axisFor(y, ctx) }, color, margin, theme: th,
  });
  const dynamic = typeof x === "function" || typeof y === "function" || typeof marks === "function" || marks.some(sized);
  return defineChart(tidy({ ...(dynamic ? { chart: build } : build()), focus: f, tooltip: tip, ...rest }));
}

/**
 * Line chart: one line per z, labeled at the right end when labels is set.
 *   chart("trend", lineChart(rows, { x: "year", y: "gw", z: "type", focus: "Gas", labels: (r) => `${r.type} ${r.gw}`,
 *     xAxis: yearAxis(2016, 2026), yAxis: valueAxis({ label: "GW" }), tip: tipText((d) => …) }))
 * color: a { domain, range } (categorical(), focus()); with focus and no color, focus() over the z values.
 * labels: true, a format function or endLabels() options. gaps: draw with gapLine (dashed over missing x).
 * stroke: one line's color (chart-1 when there is no z). crosshair: a vertical hover rule. emphasis: a z value drawn on top, a pixel heavier (the newest year).
 * xAxis/yAxis: scales, or functions of { width, height } for ticks that depend on size. before/after: extra
 * marks under or over the lines. Other options go to defineChart.
 */
export function lineChart(rows, {
  x = "x", y = "y", z, color, focus: focusKeys, labels, gaps = false, crosshair: hair = false, points, emphasis,
  strokeWidth = 2, stroke = z ? undefined : "var(--chart-1)", xAxis = { scale: scaleLinear }, yAxis = valueAxis(), tip = tooltip, before = [], after = [],
  margin, theme: th = theme, chartFocus = z ? "group-x" : "nearest-x", id = "line", ...rest
} = {}) {
  const series = z ? { z, color: z } : {};
  const colors = color ?? (focusKeys != null && z ? focusColors(uniq(rows, z), focusKeys) : undefined);
  const draw = (rs, k, w) => (gaps ? gapLine(rs, tidy({ id: k, x, y, ...series, stroke, strokeWidth: w, points })) : [lineY(rs, tidy({ id: k, x, y, ...series, stroke, strokeWidth: w, points }))]);
  // emphasis: one z value (the newest year, say) drawn last and a pixel heavier
  const heavy = emphasis != null && z ? (r) => String(r[z]) === String(emphasis) : null;
  const line = heavy
    ? [...draw(rows.filter((r) => !heavy(r)), id, strokeWidth), ...draw(rows.filter(heavy), `${id}-emphasis`, strokeWidth + 1)]
    : draw(rows, id, strokeWidth);
  const lab = labels ? endLabels(rows, { x, y, z, focus: focusKeys, ...(typeof labels === "function" ? { format: labels } : typeof labels === "object" ? labels : {}) }) : [];
  return define({
    marks: [...[].concat(before), ...(hair ? [crosshair({ x: true, y: false })] : []), ...line, ...lab, ...[].concat(after)],
    x: xAxis, y: yAxis, color: colors, margin: labels ? { right: 96, ...margin } : margin,
    th, focus: chartFocus, tip, rest,
  });
}

/**
 * Area chart, stacked by z (bottom first in stack order), with a crosshair and a group tooltip:
 *   chart("mix", areaChart(rows, { x: "t", y: "gwh", z: "fuel", stack: FUELS, color: categorical(FUELS),
 *     xAxis: yearAxis(2011, 2026), yAxis: valueAxis({ label: "TWh" }), tip: tipRows((d) => …) }))
 * stack: false overlaps the areas instead. Series are split by a thin surface-colored line.
 */
export function areaChart(rows, {
  x = "x", y = "y", z, stack: order = true, offset, color, fillOpacity = 0.88, stroke = "var(--surface)", strokeWidth = 1,
  crosshair: hair = true, xAxis = { scale: scaleLinear }, yAxis = valueAxis(), tip = tooltip, before = [], after = [],
  margin, theme: th = theme, chartFocus = "group-x", id = "area", ...rest
} = {}) {
  const mark = areaY(rows, tidy({
    id, x, y, z, color: z, fillOpacity, stroke, strokeWidth,
    layout: z && order ? stack(tidy({ order: Array.isArray(order) ? order : undefined, offset })) : undefined,
  }));
  return define({
    marks: [...[].concat(before), mark, ...(hair ? [crosshair({ x: true, y: false })] : []), ...[].concat(after)],
    x: xAxis, y: yAxis, color, margin, th, focus: chartFocus, tip, rest,
  });
}

/**
 * Bar chart: vertical by default, horizontal with horizontal: true. Categories keep the order of domain (or
 * of the rows) and every slot stays, even with no data. stack: true or the series order stacks by z.
 *   chart("cod", barChart(rows, { x: "year", y: "gw", z: "type", stack: TYPES, color: categorical(TYPES), domain: years,
 *     valueAxis: valueAxis({ label: "GW" }), tip: tipText((d) => …) }))
 *   chart("dist", barChart(rows, { x: "v", y: "name", horizontal: true, fill: (r) => r.hospital ? c1 : other }))
 * x and y name the category and value keys as the marks use them (category on y when horizontal).
 * offset: "diverging" stacks negatives below zero. zero: true draws the zero rule. fill: a fixed or per-bar
 * color instead of z. group: true (or a padding) sets the z series side by side in each band. labels: a format
 * (v, row) for values at the bar ends, or { format, filter, fontSize, fontWeight }. bandAxis / valueAxis replace the default scales (bandAxis may be a function of { width }).
 */
export function barChart(rows, {
  x = "x", y = "y", z, horizontal = false, stack: order, offset, group: grouped, domain, padding = 0.25, color, fill,
  radius = 2, valueAxis: vAxis = valueAxis(), bandAxis, labels, tip = tooltip, zero = false, before = [], after = [],
  margin, theme: th = theme, chartFocus, id = "bars", ...rest
} = {}) {
  const cat = horizontal ? y : x, val = horizontal ? x : y;
  const cats = domain ?? uniq(rows, cat);
  const band = bandAxis ?? slots(cats, { padding });
  const stacked = !!order && !!z && !grouped;
  const gpad = grouped === true ? 0.1 : grouped;
  const zs = grouped && z ? uniq(rows, z) : [];
  const mark = (horizontal ? barX : barY)(rows, tidy({
    id, x, y, z: grouped ? z : undefined, color: z, fill,
    layout: stacked ? stack(tidy({ order: Array.isArray(order) ? order : undefined, offset })) : zs.length > 1 ? group({ padding: gpad }) : undefined,
    stroke: stacked ? "var(--surface-raised)" : undefined, strokeWidth: stacked ? 1 : undefined,
    radius: radius ? { end: radius } : undefined,
  }));
  // labels: values at the bar ends. A format function, or { format, filter, fontSize }. Grouped bars are
  // labeled each in its own slot of the band.
  const lab = labels ? (typeof labels === "function" ? { format: labels } : labels) : null;
  const valueLabels = lab && (({ width, height }) => {
    const m = { top: 16, bottom: 30, left: 0, right: 0, ...margin }, pad = band.padding ?? padding;
    const plot = horizontal ? height - m.top - m.bottom : width - m.left - m.right;
    const bw = (plot / (cats.length + pad)) * (1 - pad), slot = zs.length > 1 ? bw / (zs.length + gpad) : 0;
    const shown = rows.filter((r) => r[val] != null && (!lab.filter || lab.filter(r)));
    const at = (r) => (zs.length > 1 ? (zs.indexOf(r[z]) - (zs.length - 1) / 2) * slot : 0);
    return [...new Set(shown.map(at))].map((off, k) => decorative(text(shown.filter((r) => at(r) === off), {
      id: `${id}-values-${k}`, x, y, text: (r) => lab.format(r[val], r), fontSize: lab.fontSize ?? 12, fontWeight: lab.fontWeight ?? 600, fill: story.ink,
      ...(horizontal ? { anchor: "start", dx: 6, dy: off } : { anchor: "middle", dy: -6, dx: off }),
    })));
  });
  const fixed = [...(zero ? zeroLine({ axis: horizontal ? "x" : "y" }) : []), ...[].concat(before), mark];
  return define({
    marks: valueLabels ? (ctx) => [...fixed, ...valueLabels(ctx), ...[].concat(after)] : [...fixed, ...[].concat(after)],
    x: horizontal ? vAxis : band, y: horizontal ? band : vAxis, color, margin, th,
    focus: chartFocus ?? (z ? (horizontal ? "group-y" : "group-x") : horizontal ? "nearest-y" : "nearest-x"), tip, rest,
  });
}

/**
 * Small multiples: one .bb-multiples__item per item in el (a .bb-multiples grid), each with a title, an optional
 * note and its own chart, all on whatever shared scale definition gives them. Replaces what el held.
 *   multiples("multiples", REGIONS, { title: (r) => r, note: (r) => `Peak ${peakOf(r).week}`, focus: (r, k) => k === 0,
 *     height: 150, definition: (r, k) => lineChart(rowsOf(r), { … }) })
 * title, note and label (each chart's aria-label) are text. Returns the chart handles.
 */
export function multiples(el, items, { title = String, note, focus: isFocus, label, definition, height = 150, id = "sm" } = {}) {
  const box = typeof el === "string" ? document.getElementById(el) : el;
  box.textContent = "";
  return items.map((it, k) => {
    const item = document.createElement("div");
    item.className = "bb-multiples__item" + (isFocus?.(it, k) ? " is-focus" : "");
    item.innerHTML = `<p class="bb-multiples__title">${esc(title(it, k))}</p>${note ? `<p class="bb-multiples__note">${esc(note(it, k))}</p>` : ""}<div class="bb-chart__plot"></div>`;
    box.append(item);
    return chart(item.querySelector(".bb-chart__plot"), definition(it, k), { height, label: label ? label(it, k) : title(it, k), id: `${id}${k}` });
  });
}

// ---------- Series-shaped data ----------

/**
 * Many pages keep a chart's data as series over shared x values:
 *   series = [{ key: "local", label: "Local", color: "var(--chart-1)", values: { 2016: 1.2e9, 2017: … } }]
 * seriesRows() turns that into long rows { x, i, key, label, value, color } (i: the index in xs; value null
 * when missing), and a
 * color scale in series order. values may also be an array in xs order.
 */
export function seriesRows(xs, series) {
  const val = (s, x, i) => (Array.isArray(s.values) ? s.values[i] : s.values[x]);
  const rows = series.flatMap((s) => xs.map((x, i) => {
    const v = val(s, x, i);
    return { x, i, key: s.key ?? s.id ?? s.label, label: s.label ?? String(s.key ?? s.id), value: v == null || !Number.isFinite(+v) ? null : +v, color: s.color };
  }));
  return { rows, color: { domain: series.map((s) => s.label ?? String(s.key ?? s.id)), range: series.map((s) => s.color ?? story.context) } };
}

// About one tick label per `every` px of width, always keeping the last x.
const thin = (xs, width, every) => {
  const k = Math.max(1, Math.ceil((xs.length * every) / Math.max(1, width)));
  return xs.filter((_, i) => (xs.length - 1 - i) % k === 0);
};
const niceTop = (v, count) => scaleLinear().domain([0, v || 1]).nice(count).domain()[1];

/**
 * Stacked columns over x (years, usually) from series-shaped data, with a group tooltip (every series,
 * top first, and a total) and an optional selected column drawn on a sunken band.
 *   chart("rev", stackedColumns(years, series, { selected: S.year, xFormat: (y) => "’" + String(y).slice(2),
 *     title: fyLabel, format: money, axisFormat: shortMoney }), { onPick: (d) => setYear(d.x) })
 * Negative and missing values are left out. total: false drops the total row. every: px per tick label.
 * stack: false draws one series as plain columns. Other options go to barChart.
 */
export function stackedColumns(xs, series, {
  selected, xFormat = String, title = xFormat, format = (v) => String(v), axisFormat = format, axisLabel, total = true,
  count = 4, every = 34, padding = 0.25, radius = 3, tip, ...rest
} = {}) {
  const { rows, color } = seriesRows(xs, series);
  const data = rows.filter((r) => r.value > 0);
  const sums = new Map();
  data.forEach((r) => sums.set(r.x, (sums.get(r.x) ?? 0) + r.value));
  const top = niceTop(Math.max(0, ...sums.values()), count);
  const band = selected != null && xs.includes(selected)
    ? [decorative(rect([{ x: selected, y1: 0, y2: top }], { id: nid("sel"), x1: "x", x2: "x", y1: "y1", y2: "y2", fill: "var(--surface-sunken)", inset: 0, key: () => "sel" }))]
    : [];
  return barChart(data, {
    x: "x", y: "value", z: "label", stack: color.domain, color, domain: xs, radius, padding,
    bandAxis: ({ width }) => slots(xs, { padding, axis: { ticks: { values: thin(xs, width, every), format: asText(xFormat) } } }),
    valueAxis: valueAxis({ domain: [0, top], nice: false, count, format: axisFormat, label: axisLabel }),
    before: band,
    tip: tip ?? tipRows((d) => {
      const at = rows.filter((r) => r.x === d.x && r.value != null).reverse();
      return { title: title(d.x), rows: [...at.map((r) => [r.label, format(r.value), r.color]), total && at.length > 1 ? ["Total", format(sums.get(d.x) ?? 0)] : null] };
    }),
    ...rest,
  });
}

/**
 * Lines from series-shaped data. Two forms:
 *  - a few named series, each in its own color (dash: true or a pattern for an estimate), with a crosshair
 *    tooltip listing every series at that x;
 *  - one of many: with focus (a series key), every other series is a thin context line, the focus series is
 *    drawn on top in chart-focus with points, and ref (one more series, e.g. the county, or an array of up to
 *    two: dashed, then dotted; `short` names it at the line's end) is drawn in ink-muted. Labels at
 *    the right end name the focus and ref lines; the tooltip names the nearest line, the focus, ref, and the
 *    highest and lowest at that x. Pick a context line to follow it: chart(el, def, { onPick: (d) => follow(d.key) }).
 *   chart("share", seriesLines(years, districts, { focus: S.focus, ref: county, xFormat, format: pct, axisFormat }))
 * domain: [lo, hi] fixes the value axis; min or max fixes one end (the low end defaults to 0 or below).
 * clip: a quantile (0.995) to scale to when a few tiny series swing wildly; lines past it run along the edge.
 * selected: an x drawn on a sunken band. gap: the end labels' spacing in value units (default 6% of the axis).
 */
export function seriesLines(xs, series, {
  focus: focusKey, ref, selected, xFormat = String, title = xFormat, format = (v) => String(v), axisFormat = format, axisLabel,
  domain, min, max, clip, count = 4, every = 40, points, labels = focusKey != null, gap, nameOf = (s) => String(s.label ?? s.key ?? s.id), tip, margin, ...rest
} = {}) {
  const refs = [].concat(ref ?? []).map((r, k) => ({ dash: k ? "2 3" : true, ...r }));
  const keyOf = (s) => s.key ?? s.id ?? s.label;
  const all = [...series, ...refs];
  const { rows } = seriesRows(xs, all);
  const vals = rows.map((r) => r.value).filter((v) => v != null);
  // clip: scale to that quantile of the values (but keep the focus and ref lines in view) and clip the rest
  const keep = clip ? rows.filter((r) => r.value != null && (r.key === focusKey || refs.some((q) => keyOf(q) === r.key))).map((r) => r.value) : [];
  const lo = domain?.[0] ?? min ?? Math.min(0, ...vals);
  const hi = domain?.[1] ?? max;
  const top = clip ? Math.max(quantile(vals, clip), ...keep) : Math.max(...vals, lo + 1e-9);
  const yDomain = hi != null ? [lo, hi] : scaleLinear().domain([lo, top]).nice(count).domain();
  // lines draw `plot` (clamped to the axis with clip); tooltips keep the real value
  rows.forEach((r) => { r.plot = clip && r.value != null ? Math.max(yDomain[0], Math.min(yDomain[1], r.value)) : r.value; });
  const idx = new Map(xs.map((x, i) => [x, i]));
  const refKeys = new Set(refs.map(keyOf));
  const byKey = new Map(all.map((s) => [keyOf(s), s]));
  const marks = [], under = [];
  if (selected != null && idx.has(selected)) {
    const i = idx.get(selected);
    under.push(decorative(rect([{ x1: i - 0.5, x2: i + 0.5, y1: yDomain[0], y2: yDomain[1] }], { id: nid("sel"), x1: "x1", x2: "x2", y1: "y1", y2: "y2", fill: "var(--surface-sunken)", inset: 0, key: () => "sel" })));
  }
  const line = (data, opts) => lineY(data, { x: "i", y: "plot", z: "key", ...opts });
  const group = (k) => rows.filter((r) => r.key === k);
  let chartFocus = "group-x", hair = true;
  if (focusKey != null) {
    chartFocus = "nearest"; hair = false;
    const others = rows.filter((r) => r.key !== focusKey && !refKeys.has(r.key));
    if (others.length) marks.push(line(others, { id: nid("context"), stroke: story.context, strokeWidth: 1.25 }));
    refs.forEach((r) => marks.push(line(group(keyOf(r)), { id: nid("ref"), stroke: "var(--ink-muted)", strokeWidth: 2, strokeDasharray: r.dash === true ? dash.projected : r.dash })));
    if (byKey.has(focusKey)) marks.push(line(group(focusKey), { id: nid("focus"), stroke: story.focus, strokeWidth: 2.5, points: true }));
  } else {
    all.forEach((s) => marks.push(line(group(keyOf(s)), tidy({
      id: nid("series"), stroke: s.color ?? story.focus, strokeWidth: 2, points: points ?? !s.dash,
      strokeDasharray: s.dash ? (s.dash === true ? dash.projected : s.dash) : undefined,
    }))));
  }
  const labelled = focusKey != null ? rows.filter((r) => r.key === focusKey || refKeys.has(r.key)) : rows;
  const short = (k) => { const s = byKey.get(k); return String(refKeys.has(k) ? s.short ?? nameOf(s) : nameOf(s)); };
  const lab = labels ? endLabels(labelled, { x: "i", y: "plot", z: "key", focus: focusKey, gap, domain: yDomain, format: (r) => short(r.key) }) : [];
  const fv = (v) => (v == null ? "–" : String(format(v)));
  const defaultTip = tipRows((d, pts) => {
    const here = rows.filter((r) => r.x === d.x);
    const get = (k) => here.find((r) => r.key === k)?.value;
    if (focusKey == null) return { title: title(d.x), rows: all.map((s) => [nameOf(s), fv(get(keyOf(s))), s.color]) };
    const near = pts[0]?.datum, nearOther = near && near.key !== focusKey && !refKeys.has(near.key);
    const ranked = here.filter((r) => r.value != null && !refKeys.has(r.key)).sort((a, b) => b.value - a.value);
    return { title: title(d.x), rows: [
      nearOther ? [nameOf(byKey.get(near.key)), fv(near.value), story.ink] : null,
      byKey.has(focusKey) ? [nameOf(byKey.get(focusKey)), fv(get(focusKey)), story.focus] : null,
      ...refs.map((r) => [nameOf(r), fv(get(keyOf(r))), "var(--ink-muted)"]),
      ranked.length > 2 ? ["Highest: " + nameOf(byKey.get(ranked[0].key)), fv(ranked[0].value)] : null,
      ranked.length > 2 ? ["Lowest: " + nameOf(byKey.get(ranked.at(-1).key)), fv(ranked.at(-1).value)] : null,
      nearOther ? "Click to follow " + nameOf(byKey.get(near.key)) : null,
    ] };
  });
  return define({
    marks: [...under, ...(hair ? [crosshair({ x: true, y: false })] : []), ...marks, ...lab],
    x: ({ width }) => ({ scale: scaleLinear().domain([-0.25, xs.length - 0.75]), axis: { ticks: { values: thin(xs, width - 60, every).map((x) => idx.get(x)), format: (i) => String(xFormat(xs[Math.round(i)])) } } }),
    y: valueAxis({ domain: yDomain, nice: false, count, format: axisFormat, label: axisLabel }),
    margin: labels ? { right: 96, ...margin } : margin, th: theme, focus: chartFocus, tip: tip ?? defaultTip,
    rest,
  });
}

// ---------- Log and square-root scales ----------
// TanStack ships linear, band, point, time and ordinal scales. These two follow the same contract (a copyable
// function with domain, range, clamp, invert and ticks), so they work as `scale:` in an axis.

function transformScale(fwd, inv, ticks) {
  return function make() {
    let domain = [1, 10], range = [0, 1], clamped = false;
    const f = () => [fwd(domain[0]), fwd(domain[1])];
    const s = (v) => {
      if (v == null || !Number.isFinite(+v)) return undefined;
      const [a, b] = f();
      let t = (fwd(+v) - a) / (b - a || 1);
      if (clamped) t = Math.max(0, Math.min(1, t));
      return range[0] + t * (range[1] - range[0]);
    };
    s.domain = (d) => (d === undefined ? [...domain] : ((domain = [+d[0], +d[d.length - 1]]), s));
    s.range = (r) => (r === undefined ? [...range] : ((range = [+r[0], +r[r.length - 1]]), s));
    s.clamp = (c) => (c === undefined ? clamped : ((clamped = !!c), s));
    s.invert = (y) => { const [a, b] = f(); return inv(a + ((y - range[0]) / (range[1] - range[0] || 1)) * (b - a)); };
    s.ticks = (n = 10) => ticks(domain, n);
    s.tickFormat = () => (v) => String(v);
    s.nice = () => s;
    s.copy = () => make().domain(domain).range(range).clamp(clamped);
    return s;
  };
}
const logTicks = ([lo, hi]) => {
  const out = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++)
    for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo && v <= hi) out.push(v); }
  return out;
};
/** A log scale for wealth, population and other values spread over decades: scaleLog().domain([2e4, 5e7]). */
export const scaleLog = transformScale(Math.log10, (v) => 10 ** v, logTicks);
/** A square-root scale: keeps zero at the bottom but spreads out the many small values. */
export const scaleSqrt = transformScale((v) => Math.sqrt(Math.max(0, v)), (v) => v * v, ([lo, hi], n) => scaleLinear().domain([lo, hi]).ticks(n));

/**
 * Scatter plot: one dot per row in context gray (or fill), the focus row on top in chart-focus, labeled.
 *   chart("scatter", scatterChart(rows, { x: "wealth", y: "paid", id: "id", focus: S.focus, label: (r) => r.name,
 *     xAxis: { scale: scaleLog().domain([2e4, 5e7]), axis: { label: "…", ticks: { values, format } } }, tip }),
 *     { onPick: (r) => follow(r.id) })
 * fill: a color or a function of the row; focusFill when chart-focus would clash with it. z with color ({ domain, range }):
 * dots colored by a key (a temperature bin). r: dot radius (a number or a function of the row; the focus dot is
 * twice a number r, or r + 3 for a function, so big bubbles don't double); stroke, strokeWidth,
 * strokeOpacity ring each dot. chartFocus: the hover rule ("nearest-x" for a time series). before/after: extra marks.
 */
export function scatterChart(rows, {
  x = "x", y = "y", z, color, id = "id", focus: focusKey, fill = story.context, focusFill = story.focus, fillOpacity = 0.8, r = 3, label,
  stroke, strokeWidth, strokeOpacity, xAxis = { scale: scaleLinear, nice: true, grid: true }, yAxis = valueAxis(), tip = tooltip,
  before = [], after = [], margin, chartFocus = "nearest", ...rest
} = {}) {
  const key = typeof id === "function" ? id : (d) => d[id];
  const on = focusKey == null ? [] : rows.filter((d) => key(d) === focusKey);
  const off = focusKey == null ? rows : rows.filter((d) => key(d) !== focusKey);
  const ring = tidy({ stroke, strokeWidth, strokeOpacity });
  // z colors the dots through the color scale ({ domain, range }); otherwise TanStack takes one fill per dot
  // mark, so a fill function makes one mark per color
  const byFill = new Map();
  if (!z) off.forEach((d) => { const f = typeof fill === "function" ? fill(d) : fill; byFill.set(f, [...(byFill.get(f) ?? []), d]); });
  const marks = z
    ? [dot(off, tidy({ id: nid("dots"), x, y, r, color: z, fillOpacity, key, ...ring }))]
    : [...byFill].map(([f, data]) => dot(data, tidy({ id: nid("dots"), x, y, r, fill: f, fillOpacity, key, ...ring })));
  if (on.length) {
    const bigR = (d) => (typeof r === "function" ? r(d) + 3 : r * 2), clear = Math.max(9, ...on.map(bigR).filter(Number.isFinite).map((v) => v + 4));
    marks.push(dot(on, { id: nid("focus"), x, y, r: typeof r === "function" ? bigR : r * 2, fill: focusFill, stroke: "var(--surface-raised)", strokeWidth: 2, key }));
    if (label) marks.push(decorative(text(on.map((d) => ({ ...d, _label: String(label(d)) })), { id: `bb-label-${++n}-focus`, x, y, text: "_label", key: () => "focus", anchor: "start", dx: clear, dy: -6, fontSize: 12, fontWeight: 700, fill: story.ink })));
  }
  return define({ marks: [...[].concat(before), ...marks, ...[].concat(after)], x: xAxis, y: yAxis, color, margin, th: theme, focus: chartFocus, tip, rest });
}

/**
 * Slope chart: each entity's value at two moments, lines between, labeled at both ends.
 *   slopeChart(rows, { label: "county", before: "y2015", after: "y2024", names: ["2015", "2024"], focus: "Llano", format })
 * Without focus every line is chart-1; with focus the rest go to context gray.
 */
export function slopeChart(rows, { label = "label", before = "before", after = "after", names = ["Before", "After"], focus: focusKeys, format = (v) => String(v), margin = 150 } = {}) {
  const L = (r) => r[label];
  const long = rows.flatMap((r) => [{ k: L(r), t: names[0], v: r[before] }, { k: L(r), t: names[1], v: r[after] }]);
  const on = new Set([].concat(focusKeys ?? []));
  const colorOf = (k) => (!on.size ? "var(--chart-1)" : on.has(k) ? story.focus : story.context);
  const domain = rows.map(L);
  const ordered = [...domain].sort((a, b) => (on.has(a) ? 1 : 0) - (on.has(b) ? 1 : 0)); // focus drawn last, on top
  // labels are spaced by the whole axis, not by the values at their own end
  const vals = long.map((d) => d.v).filter(Number.isFinite);
  const axis = vals.length ? scaleLinear().domain([Math.min(...vals), Math.max(...vals)]).nice().domain() : undefined;
  return defineChart({
    marks: [
      lineY(long, { x: "t", y: "v", z: "k", strokeWidth: 2 }),
      dot(long, { x: "t", y: "v", z: "k", r: 3.5 }),
      ...endLabels(long.filter((d) => d.t === names[0]), { x: "t", y: "v", z: "k", focus: focusKeys, domain: axis, anchor: "end", dx: -10, format: (d) => `${d.k}  ${format(d.v)}` }),
      ...endLabels(long.filter((d) => d.t === names[1]), { x: "t", y: "v", z: "k", focus: focusKeys, domain: axis, dx: 10, format: (d) => `${format(d.v)}  ${d.k}` }),
    ],
    scales: {
      x: { scale: () => scalePoint().domain(names).padding(0), axis: { label: null } },
      y: { scale: scaleLinear, nice: true, axis: false },
    },
    color: { domain: ordered, range: ordered.map(colorOf) },
    margin: { left: margin, right: margin, top: 24, bottom: 28 },
    theme,
    tooltip,
  });
}
/**
 * Dumbbell: two values per entity on one line (before and after, men and women, plan and actual).
 *   dumbbellChart(rows, { label: "county", a: "plan", b: "actual", names: ["Plan", "Actual"], format })
 * a is drawn as a hollow context-gray dot, b as a filled chart-1 dot (chart-focus for focus rows).
 */
export function dumbbellChart(rows, { label = "label", a = "a", b = "b", names = ["A", "B"], focus: focusKeys, format = (v) => String(v), axisLabel } = {}) {
  const on = new Set([].concat(focusKeys ?? []));
  const data = rows.map((r) => ({ k: r[label], a: r[a], b: r[b], hot: on.has(r[label]) }));
  return defineChart({
    marks: [
      link(data, { x1: "a", x2: "b", y1: "k", y2: "k", stroke: story.context, strokeWidth: 2, key: "k" }),
      dot(data, { x: "a", y: "k", r: 5, fill: "var(--surface)", stroke: story.context, strokeWidth: 2, key: "k" }),
      dot(data.filter((d) => !d.hot), { x: "b", y: "k", r: 5, fill: "var(--chart-1)", key: "k" }),
      dot(data.filter((d) => d.hot), { x: "b", y: "k", r: 5.5, fill: story.focus, key: "k" }),
    ],
    scales: {
      x: { scale: scaleLinear, nice: true, grid: true, axis: { label: axisLabel ?? `${names[0]} (open) to ${names[1]} (filled)`, ticks: { format } } },
      y: { scale: () => scaleBand().domain(data.map((d) => d.k)).padding(0.5) },
    },
    margin: { left: 120 },
    theme,
    tooltip,
  });
}

// ---------- Figure tools: PNG with title and source, CSV ----------

function textOf(el) {
  if (!el) return "";
  return [...el.childNodes].map((n) => n.textContent).join("").replace(/\s+/g, " ").trim();
}
function wrap(ctx, s, width) {
  const words = s.split(" "), lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * A PNG of a .bb-chart figure with its title, note and source drawn in, ready to paste into a
 * slide or a post. Returns a Blob.
 */
export async function figurePNG(figure, { scale = 2 } = {}) {
  const plot = figure.querySelector(".bb-chart__plot");
  const css = getComputedStyle(document.documentElement);
  const tok = (n) => css.getPropertyValue(n).trim();
  const bg = tok("--surface") || "#fff";
  const img = await createImageBitmap(await renderChartImage(plot, { scale, background: bg }));
  const pad = 24 * scale, w = img.width + pad * 2;
  const measure = document.createElement("canvas").getContext("2d");
  const serif = tok("--font-display"), sans = tok("--font-ui");
  const label = figure.querySelector(".bb-chart__title") ? getComputedStyle(figure.querySelector(".bb-chart__title"), "::before").content : "";
  const fig = label && label !== "none" && label !== "normal" ? label.replace(/^"|"$/g, "") : "";
  const parts = [
    fig && { s: fig.toUpperCase(), font: `600 ${12 * scale}px ${sans}`, color: tok("--ink-muted"), lh: 18 * scale },
    { s: textOf(figure.querySelector(".bb-chart__title")), font: `600 ${22 * scale}px ${serif}`, color: tok("--ink"), lh: 28 * scale },
    { s: textOf(figure.querySelector(".bb-chart__note")), font: `400 ${15 * scale}px ${sans}`, color: tok("--ink-muted"), lh: 22 * scale },
  ].filter((p) => p && p.s);
  const source = textOf(figure.querySelector(".bb-chart__source"));
  const lay = (p) => { measure.font = p.font; return { ...p, lines: wrap(measure, p.s, w - pad * 2) }; };
  const head = parts.map(lay), foot = source ? [lay({ s: source, font: `400 ${13 * scale}px ${sans}`, color: tok("--ink-muted"), lh: 18 * scale })] : [];
  const hh = head.reduce((s, p) => s + p.lines.length * p.lh, 0) + 12 * scale;
  const fh = foot.reduce((s, p) => s + p.lines.length * p.lh, 0) + (foot.length ? 12 * scale : 0);
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: pad + hh + img.height + fh + pad });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = tok("--ink"); ctx.fillRect(pad, pad - 10 * scale, w - pad * 2, 2 * scale);
  let y = pad + 8 * scale;
  ctx.textBaseline = "top";
  for (const p of head) { ctx.font = p.font; ctx.fillStyle = p.color; for (const l of p.lines) { ctx.fillText(l, pad, y); y += p.lh; } }
  y += 12 * scale;
  ctx.drawImage(img, pad, y); y += img.height + 12 * scale;
  for (const p of foot) { ctx.font = p.font; ctx.fillStyle = p.color; for (const l of p.lines) { ctx.fillText(l, pad, y); y += p.lh; } }
  return new Promise((res) => canvas.toBlob(res, "image/png"));
}

/**
 * Add "PNG" and "CSV" buttons to a .bb-chart figure. They go in .bb-chart__tools if the figure has
 * one, otherwise after the source line.
 *   figureTools(fig, { rows, cols, name: "bloom-by-week" })
 */
const tooled = new WeakMap();
export function figureTools(figure, { rows, cols, name = "chart" } = {}) {
  // A second call on the same figure (a redraw) updates what the buttons download instead of adding more.
  const known = tooled.get(figure);
  if (known && known.btns.every((b) => b.isConnected)) { Object.assign(known.state, { rows, cols, name }); return known.tools; }
  const state = { rows, cols, name };
  let tools = figure.querySelector(".bb-chart__tools");
  if (!tools) {
    tools = Object.assign(document.createElement("div"), { className: "bb-chart__tools" });
    tools.style.marginTop = "var(--space-2)";
    (figure.querySelector(".bb-chart__source") || figure.querySelector(".bb-chart__plot")).after(tools);
  }
  const btns = [];
  const btn = (labelText, aria, fn) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "bb-download", textContent: labelText });
    btns.push(b);
    b.setAttribute("aria-label", aria);
    b.addEventListener("click", fn);
    tools.appendChild(b);
  };
  const title = textOf(figure.querySelector(".bb-chart__title")) || name;
  btn("PNG", `Download ${title} as an image`, async () => {
    const blob = await figurePNG(figure);
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: state.name + ".png" });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  if (rows) btn("CSV", `Download the data for ${title}`, () => downloadCSV(state.rows, state.name + ".csv", state.cols));
  tools.style.gap = "var(--space-4)";
  tooled.set(figure, { state, tools, btns });
  return tools;
}

/**
 * The data behind a .bb-chart figure: a folded data table (dataTable()) plus PNG and CSV buttons
 * (figureTools()). Call it on every redraw: the table is replaced (kept open if it was) and the buttons
 * download the new rows.
 *   figureData("fig-cod", rows, [{ key: "year", label: "Year" }, { key: "gw", label: "GW", numeric: true, format }],
 *     { caption: "Capacity by year", name: "ercot-queue-by-year" })
 * csv: other rows for the CSV (raw values, more columns), with csvCols. tools: false for the table alone.
 */
export function figureData(figure, rows, cols, { caption, summary, name = "chart", csv, csvCols, tools = true } = {}) {
  const fig = typeof figure === "string" ? document.getElementById(figure) : figure;
  const old = fig.querySelector(":scope > .bb-chart__table");
  const tmp = document.createElement("div");
  tmp.innerHTML = dataTable(rows, cols, { caption, summary });
  const next = tmp.firstElementChild;
  if (old) { next.open = old.open; old.replaceWith(next); } else fig.appendChild(next);
  if (tools) figureTools(fig, { rows: csv ?? rows, cols: csv ? csvCols : cols, name });
  return next;
}
