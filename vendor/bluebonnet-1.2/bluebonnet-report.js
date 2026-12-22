// Bluebonnet report helpers. Plain ES module, no dependencies, no chart library.
//
//   import { fmt, esc, sparkline, bars, timeAxis, stackedBars, windowRows, niceTicks, tableHTML, dataTable, table, downloadCSV, urlState, segmented, yearRange,
//            copyLink, anchors, footnotes, printReady, floatingTip, tipHTML, tipRow, cssVar, combobox, chartNotes,
//            clickableRows, sourceCells, themeToggle, onThemeChange, player } from "./bluebonnet-report.js";
//
// Formatting, sparklines, HTML bar lists, data tables, CSV downloads, URL state for shareable views,
// wiring for the segmented control and year range, footnote numbering, print preparation, a
// floating tip for hand-drawn charts, a combobox (search field with suggestions) and the playback
// for a narrated explainer (.bb-player).
// Everything here works on GitHub Pages with no build step.

const MINUS = "−";
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const signed = (s, v, plus = true) => (v < 0 ? MINUS + s.replace(/^-/, "") : v > 0 && plus ? "+" + s : s);
const dash = "–";

function fixed(v, digits) {
  return Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
/** Three significant figures in compact form: 18.0B, 3.76B, 116M, 12.5K. */
function compact(v, { digits } = {}) {
  const a = Math.abs(v);
  const [div, suffix] = a >= 1e12 ? [1e12, "T"] : a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : a >= 1e4 ? [1e3, "K"] : [1, ""];
  const n = a / div;
  const d = digits ?? (suffix === "" ? 0 : n >= 100 ? 0 : n >= 10 ? 1 : 2);
  return fixed(n, d) + suffix;
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function toDate(d) {
  if (d instanceof Date) return d;
  if (typeof d === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(d)) { const [y, m, day] = d.split("-").map(Number); return new Date(y, m - 1, day || 1); }
  return new Date(d);
}

/**
 * Number formats for reports. Negative numbers use a true minus sign (−), changes carry a + sign,
 * missing values print as an en dash. Every function takes a number and returns a string.
 */
export const fmt = Object.freeze({
  /** 1,234 or 1,234.5 with `digits` decimals. */
  num(v, { digits = 0 } = {}) { return isNum(v) ? signed(fixed(v, digits), v, false) : dash; },
  /** 18.0B, 3.76B, 116M, 12.5K: three significant figures. */
  compact(v, opts) { return isNum(v) ? signed(compact(v, opts), v, false) : dash; },
  /** $18.0B, or $1,234 with { compact: false }. */
  money(v, { compact: c = true, digits } = {}) {
    if (!isNum(v)) return dash;
    const body = c ? compact(v, { digits }) : fixed(v, digits ?? 0);
    return (v < 0 ? MINUS : "") + "$" + body;
  },
  /** Axis ticks: the shortest compact form, trailing zeros dropped: $1.2B, $500M, 40K, 2.5K, 0. { unit: "$" } for money. */
  tick(v, { unit = "" } = {}) {
    if (!isNum(v)) return dash;
    const a = Math.abs(v);
    const [div, suffix] = a >= 1e12 ? [1e12, "T"] : a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : a >= 1e3 ? [1e3, "K"] : [1, ""];
    const n = a / div, body = String(+n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2)) + suffix;
    return (v < 0 ? MINUS : "") + (unit === "$" ? "$" : "") + body;
  },
  /** A ratio as a percent: 0.208 → 20.8%. Pass { from: "percent" } when the value is already 20.8. */
  pct(v, { digits = 1, from = "ratio" } = {}) { return isNum(v) ? signed(fixed(from === "ratio" ? v * 100 : v, digits), v, false) + "%" : dash; },
  /**
   * A signed change: +8, −1.2%, +$4.1M. unit is "", "%" (ratio in), "pp" (points in), "$", or any other
   * word to follow the number ("pts", "°F"). zero: the text for exactly 0 ("No change"); null prints 0.0.
   */
  change(v, { digits = 1, unit = "", zero = "No change" } = {}) {
    if (!isNum(v)) return dash;
    if (v === 0 && zero != null) return zero;
    if (unit === "%") return signed(fixed(v * 100, digits), v) + "%";
    if (unit === "$") return (v < 0 ? MINUS : "+") + "$" + compact(v);
    if (unit === "°F" || unit === "°C") return signed(fixed(v, digits), v) + unit;
    return signed(fixed(v, digits), v) + (unit ? " " + unit : "");
  },
  /** Percentage points: +1.4 pp. */
  pp(v, { digits = 1 } = {}) { return fmt.change(v, { digits, unit: "pp" }); },
  /** A value with its unit: 38.2 mi. */
  unit(v, unit, { digits = 1 } = {}) { return isNum(v) ? signed(fixed(v, digits), v, false) + " " + unit : dash; },
  /** A range with an en dash: 12–18%, $3.1B–$3.8B. Pass the formatter for both ends. */
  range(a, b, f = (x) => fmt.num(x)) { return f(a) + dash + f(b); },
  /** Mar 30, 2026 */
  date(d) { const x = toDate(d); return `${MONTHS[x.getMonth()]} ${x.getDate()}, ${x.getFullYear()}`; },
  /** Mar 2026 */
  month(d) { const x = toDate(d); return `${MONTHS[x.getMonth()]} ${x.getFullYear()}`; },
  /** FY2024 */
  fy(year) { return "FY" + year; },
  /** A school year from the year it ends: 2025 → 2024-25. */
  sy(year) { return year - 1 + "-" + String(year).slice(2); },
  /** A short year for tight axes: 2024 → ’24. */
  yy(year) { return "’" + String(year).slice(2); },
  /** A time of day from hours since midnight: 7.5 → 7:30 am, 12 → noon (or 12 pm with { noon: false }). */
  clock(h, { noon = true } = {}) {
    const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60);
    if (noon && hh === 12 && !mm) return "noon";
    return `${hh % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${hh < 12 ? "am" : "pm"}`;
  },
  /** A two-party margin as a ratio (Dem minus Rep share): 0.042 → D +4.2, −0.1 → R +10.0. */
  margin(v, { digits = 1, parties = ["D", "R"] } = {}) { return isNum(v) ? v === 0 ? "Even" : (v > 0 ? parties[0] : parties[1]) + " +" + fixed(v * 100, digits) : dash; },
  /** Capitalize the first letter: "federal share" → "Federal share". */
  cap(t) { t = String(t ?? ""); return t && t[0].toUpperCase() + t.slice(1); },
  /** Ordinals for ranks: 1st, 2nd, 23rd. */
  ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); },
});

/** Escape text for HTML: esc(name) in a template string. */
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/**
 * The numbered list under a chart that explains its noteBadges() (bluebonnet-marks.js): number,
 * bold date and title, a sentence, a source link. Hidden when empty. el is an <ol>.
 *   chartNotes(el, [{ n: 1, when: "Feb 2021", title: "Winter Storm Uri", text: "...", source: "FERC report", href: "..." }])
 */
export function chartNotes(el, notes, { label = "Notes on the chart" } = {}) {
  el.classList.add("bb-chartnotes");
  el.setAttribute("aria-label", label);
  el.hidden = !notes.length;
  el.innerHTML = notes.map((d) => '<li><span class="bb-chartnotes__n" aria-hidden="true">' + esc(d.n) + "</span><div>" +
    "<strong>" + (d.when ? esc(d.when) + ": " : "") + esc(d.title) + ".</strong> " + esc(d.text ?? "") +
    (d.href ? ' <a href="' + esc(d.href) + '" rel="noopener">' + esc(d.source || d.href) + "</a>" : "") + "</div></li>").join("");
  return el;
}

/**
 * A sparkline as an SVG string: <span>…${sparkline(values)}</span>. Colored with currentColor,
 * so set `color` on a parent (chart-1, or chart-focus for the story series).
 * Options: label (aria-label, required for meaning), min, max, dot (end dot, default true),
 * band: [lo, hi] shades a normal range, width/height in viewBox units.
 */
export function sparkline(values, { label = "", min, max, dot = true, band, width = 100, height = 24 } = {}) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => isNum(v));
  if (pts.length < 2) return "";
  const lo = min ?? Math.min(...pts.map((p) => p[1]), ...(band || [])), hi = max ?? Math.max(...pts.map((p) => p[1]), ...(band || []));
  const pad = 2, x = (i) => pad + (i / (values.length - 1)) * (width - pad * 2);
  const y = (v) => (hi === lo ? height / 2 : pad + (1 - (v - lo) / (hi - lo)) * (height - pad * 2));
  const d = pts.map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  const bandRect = band ? `<rect class="bb-spark__band" x="0" width="${width}" y="${y(band[1]).toFixed(1)}" height="${Math.max(0, y(band[0]) - y(band[1])).toFixed(1)}"/>` : "";
  const end = dot ? `<circle cx="${x(last[0]).toFixed(1)}" cy="${y(last[1]).toFixed(1)}" r="2.5" vector-effect="non-scaling-stroke"/>` : "";
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : `aria-hidden="true"`;
  return `<svg class="bb-spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" ${a11y}>${bandRect}<path d="${d}"/>${end}</svg>`;
}

const barPicks = new WeakMap();
/**
 * Labeled horizontal bars in plain HTML (.bb-bars). rows are objects; label, sub and value are keys or functions.
 * focus: a label (or array, or predicate) drawn in the story color with everything else in context gray.
 * est: predicate for estimated rows (hatched). max: shared maximum for small multiples. sub: a muted second line.
 * onPick(row) makes each row a button.
 * diverging: bars run left from a center line for values below zero and right for values above, on a scale of
 * ±max (default the largest value either way). mark: "dot" draws a dot in place of the bar. ends: what each side
 * means, [left, right] or [left, center, right]. colors: [below zero, above zero]. na: the text for a missing value.
 *   bars(el, races, { label: "race", value: "margin", format: (v) => fmt.margin(v), diverging: true,
 *     ends: ["More Republican", "More Democratic"], colors: ["var(--party-rep)", "var(--party-dem)"] })
 */
export function bars(el, rows, { label = "label", value = "value", diverging = false, format = diverging ? (v) => fmt.change(v) : (v) => fmt.num(v),
  focus, est, max, ariaLabel, sub, onPick, mark = "bar", ends, colors, na = "No data" } = {}) {
  const get = (k) => (typeof k === "function" ? k : (r) => r[k]);
  const L = get(label), V = get(value), S = sub == null ? () => null : get(sub);
  const top = max ?? Math.max(...rows.map(V).filter(isNum).map((v) => (diverging ? Math.abs(v) : v)));
  const isFocus = typeof focus === "function" ? focus : (r) => [].concat(focus ?? []).includes(L(r));
  el.classList.add("bb-bars");
  el.classList.toggle("bb-bars--focus", focus != null);
  el.classList.toggle("bb-bars--diverging", !!diverging);
  el.classList.toggle("bb-bars--dots", !!diverging && mark === "dot");
  if (colors) { el.style.setProperty("--bb-bars-neg", colors[0]); el.style.setProperty("--bb-bars-pos", colors[1]); }
  if (ariaLabel) el.setAttribute("aria-label", ariaLabel);
  // a pick usually redraws the list: put the keyboard focus back on the same row
  const held = onPick && el.contains(document.activeElement) ? document.activeElement.textContent : null;
  el.innerHTML = (diverging && ends ? `<li class="bb-bars__ends">${ends.map((t) => `<span>${esc(t)}</span>`).join("")}</li>` : "") + rows.map((r, i) => {
    const v = V(r), on = focus != null && isFocus(r), share = isNum(v) && top ? v / top : 0;
    const cls = [on ? "is-focus" : "", est && est(r) ? "is-est" : "", diverging && Math.abs(share) > 1 ? "is-over" : ""].filter(Boolean).join(" ");
    const s = S(r), name = esc(L(r)) + (s != null && s !== "" ? `<span class="bb-subline">${esc(s)}</span>` : "");
    return `<li${cls ? ` class="${cls}"` : ""} style="--v:${diverging ? Math.max(-1, Math.min(1, share)) : Math.max(0, share)}"${onPick ? ` data-i="${i}"` : ""}>` +
      (onPick ? `<button type="button" class="bb-bars__label"${on ? ' aria-current="true"' : ""}>${name}</button>` : `<span class="bb-bars__label">${name}</span>`) +
      (diverging && !isNum(v) ? `<span class="bb-bars__na">${esc(na)}</span>` : '<span class="bb-bars__bar" aria-hidden="true"></span>') +
      `<span class="bb-bars__value">${esc(format(v, r))}</span></li>`;
  }).join("");
  if (held != null) [...el.querySelectorAll("button.bb-bars__label")].find((b) => b.textContent === held)?.focus({ preventScroll: true });
  if (onPick && !barPicks.has(el)) el.addEventListener("click", (e) => {
    const li = e.target.closest("button.bb-bars__label")?.closest("li[data-i]"), st = barPicks.get(el);
    if (li && st.onPick) st.onPick(st.rows[+li.dataset.i]);
  });
  if (onPick || barPicks.has(el)) barPicks.set(el, { rows, onPick });
  return el;
}

/**
 * A time axis for .bb-timerows: turns dates into the numbers its custom properties take, and picks the ticks.
 *   const ax = timeAxis("2019", "2026", { today: true });
 *   el.innerHTML = `<ul class="bb-timerows" role="list" style="${ax.style}">${ax.html}` + rows.map((r) => `<li class="bb-timerows__row">
 *     <span class="bb-timerows__label">${esc(r.name)}</span><span class="bb-timerows__track">
 *     <span class="bb-timerows__bar" style="${ax.span(r.from, r.to)}">${r.from} to ${r.to}</span></span></li>`).join("") + "</ul>";
 * Dates are a year (1998 or "1998"), "2026-03", "2026-03-14" or a Date. An end that is a whole year, month or day runs
 * to its last moment, so span(1941, 1998) covers all of 1998. The numbers are years, so 2026.5 is the start of July.
 */
export function timeAxis(from, to, { count = 6, today = false, lines = [] } = {}) {
  const DAY = 864e5, utc = (y, m = 0, d = 1) => { const t = new Date(0); t.setUTCFullYear(y, m, d); return +t; };
  const year = (t) => { const y = new Date(t).getUTCFullYear(), a = utc(y); return +(y + (t - a) / (utc(y + 1) - a)).toFixed(6); };
  // [first moment, last moment], as UTC times made from the local calendar date
  const ends = (d) => {
    if (typeof d === "number" && !Number.isInteger(d)) { const y = Math.floor(d), t = utc(y) + (d - y) * (utc(y + 1) - utc(y)); return [t, t]; }
    if (/^\d{4}$/.test(d)) return [utc(+d), utc(+d + 1)];
    if (/^\d{4}-\d{2}$/.test(d)) { const [y, m] = d.split("-").map(Number); return [utc(y, m - 1), utc(y, m)]; }
    const x = toDate(d), t = utc(x.getFullYear(), x.getMonth(), x.getDate());
    return [t, t + DAY];
  };
  const t0 = ends(from)[0], t1 = ends(to)[1], start = year(t0), end = year(t1);
  const at = (d) => year(ends(d)[0]), span = (a, b) => `--bb-from:${at(a)};--bb-to:${year(ends(b)[1])}`;
  // the smallest step that gives no more than count ticks: days, then months, then years
  const days = (t1 - t0) / DAY, months = days / 30.44, a = new Date(t0), A = [a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()];
  const ticks = [], add = (t, label) => { if (t >= t0 && t < t1 + 1) ticks.push({ at: year(t), label }); };
  const pick = (steps, n) => steps.find((s) => n / s <= count + .5);
  let step, periods = false;
  if ((step = pick([1, 2, 7, 14], days))) {
    periods = step === 1;
    for (let i = 0; i <= days; i += step) { const x = new Date(utc(A[0], A[1], A[2] + i)); add(+x, `${MONTHS[x.getUTCMonth()]} ${x.getUTCDate()}`); }
  } else if ((step = pick([1, 2, 3, 6], months))) {
    periods = step === 1;
    for (let m = Math.ceil(A[1] / step) * step; m <= A[1] + months + 1; m += step) {
      const x = new Date(utc(A[0], m)), y = x.getUTCFullYear();
      add(+x, !ticks.length ? MONTHS[x.getUTCMonth()] + " " + y : x.getUTCMonth() ? MONTHS[x.getUTCMonth()] : String(y));
    }
  } else {
    const n = days / 365.25;
    step = pick([1, 2, 5, 10, 20, 25, 50, 100, 200, 500], n) ?? 1000;
    periods = step === 1;
    for (let y = Math.ceil(start / step - 1e-9) * step; y <= end; y += step) add(utc(y), String(y));
  }
  if (periods && ticks.at(-1)?.at >= end) ticks.pop(); // nothing after the last line to name
  const line = (d, label = "Today", color) => { const v = at(d); return v < start || v > end ? "" : `<li class="bb-timerows__line" style="--bb-at:${v}${color ? `;--bb-swatch:${esc(color)}` : ""}">${esc(label)}</li>`; };
  return {
    start, end, ticks, at, span, line, style: `--bb-start:${start};--bb-end:${end}`,
    html: `<li class="bb-timerows__axis${periods ? " bb-timerows__axis--periods" : ""}" aria-hidden="true">${ticks.map((t) => `<span style="--bb-at:${t.at}">${t.label}</span>`).join("")}</li>` +
      (today ? line(new Date(), today === true ? "Today" : today) : "") + lines.map((l) => line(l.at, l.label, l.color)).join(""),
  };
}

/**
 * Round ticks from min to past top: niceTicks(873, 4) → { min: 0, max: 1000, ticks: [0, 250, 500, 750, 1000] }.
 * Steps are 1, 2, 2.5 or 5 times a power of ten.
 */
export function niceTicks(top, count = 4, min = 0) {
  const nice = (v) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
  const step = nice((top - min) / count), lo = Math.floor(min / step + 1e-9) * step;
  const hi = lo + step * Math.max(1, Math.ceil((top - lo) / step - 1e-9));
  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(+v.toFixed(10));
  return { min: lo, max: hi, ticks };
}

/**
 * A long ranked list cut down to what a reader needs: the first and last `edge` rows and `around` rows either side
 * of the focus, with { gap: n } markers where rows were left out. Rows get rank (1-based place in sorted).
 * key: the field (or a function of the row) that focus matches; default "id". tail: rows kept at the end (default
 * edge). top: n keeps the first n and the focus only (a "top 15, plus yours" list).
 * Lists of `max` rows or fewer come back whole. Works for table rows too (render a gap as "⋯ n more").
 *   windowRows(sorted, "220905", { max: 36, edge: 8, around: 4 })
 */
export function windowRows(sorted, focus, { top, max = top ?? 36, edge = top ?? 8, tail = top != null ? 0 : edge, around = top != null ? 0 : 4, key = "id" } = {}) {
  const ranked = sorted.map((r, i) => Object.assign(r, { rank: i + 1 }));
  if (ranked.length <= max) return ranked;
  const keyOf = typeof key === "function" ? key : (r) => r[key];
  const fi = focus == null ? -1 : ranked.findIndex((r) => keyOf(r) === focus), keep = new Set();
  for (let i = 0; i < edge; i++) keep.add(i);
  for (let i = 0; i < tail; i++) keep.add(ranked.length - 1 - i);
  for (let i = fi - around; fi >= 0 && i <= fi + around; i++) if (i >= 0 && i < ranked.length) keep.add(i);
  const out = []; let last = -1;
  [...keep].sort((a, b) => a - b).forEach((i) => { if (i > last + 1) out.push({ gap: i - last - 1 }); out.push(ranked[i]); last = i; });
  return out;
}

const barState = new WeakMap();
let barTip;
/**
 * A Sankey diagram in an <svg> (or a .bb-sankey box, which gets one): nodes in columns, links between them.
 *   sankey(svgEl, {
 *     nodes: [{ id: "tax", label: "Property tax", col: 0, color: "var(--chart-3)" }, { id: "sys", col: 1, label: null }, …],
 *     links: [{ source: "tax", target: "sys", value: 816e6 }, …],
 *     columns: [210, 443, 676], width: 900, height: 430, format: (v) => fmt.money(v),
 *     tip: (d) => d.link ? tipHTML({ title: `${d.source.label} → ${d.target.label}` }) : tipHTML({ title: d.label }) })
 * Nodes keep the order given within their column; a node's value is the larger of what flows in and out.
 * Columns share one scale: the biggest column total, or max (a fixed scale across years).
 * link: "ribbon" draws filled bands (.bb-sankey__flow), "stroke" stroked links (.bb-sankey__link).
 * Node and link options: color (a link takes its source's), opacity (a multiplier), dim (.is-dim), and label: null
 * for no label. minSlot gives each node at least that much room so a two-line label fits beside it; spread adds up
 * to that much space between nodes when a column has room; align: "center" centers each column. labels:
 * "stacked" puts the value on a line under the name, "inline" beside it. value(n) is the value text (default
 * format(n.value)); labelIf(n) hides labels on thin nodes. header is a line at the top of the middle column.
 * fit: true trims the height to what's drawn. tip(d) is HTML for the shared floating tip: d is a node
 * ({ label, value, share of its column }) or a link ({ link: true, source, target, value, share of its source }).
 * Returns { nodes, links, totals, k } (k: pixels per unit).
 */
const sankeyState = new WeakMap();
export function sankey(target, {
  nodes = [], links = [], columns, width = 900, height = 430, nodeWidth = 14, gap = 12, minSlot = 0, spread = 0,
  align = "top", max, fit = false, minHeight = 260, link = "ribbon", labels = "stacked", labelIf, format = String,
  value, header, tip, label,
} = {}) {
  const NS = "http://www.w3.org/2000/svg";
  let svg = target instanceof SVGSVGElement ? target : target.querySelector(":scope > svg");
  if (!svg) { svg = document.createElementNS(NS, "svg"); target.append(svg); }
  const mk = (tag, attrs, parent = svg, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null && v !== "") e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    parent.append(e); return e;
  };
  const byId = new Map(nodes.map((n) => [n.id, { ...n, ins: [], outs: [], vin: 0, vout: 0 }]));
  const L = links.filter((l) => l.value > 0 && byId.has(l.source) && byId.has(l.target))
    .map((l) => ({ ...l, s: byId.get(l.source), t: byId.get(l.target) }));
  L.forEach((l) => { l.s.outs.push(l); l.s.vout += l.value; l.t.ins.push(l); l.t.vin += l.value; });
  const N = [...byId.values()].filter((n) => n.vin || n.vout);
  N.forEach((n) => { n.value = Math.max(n.vin, n.vout); });
  const ncol = Math.max(0, ...N.map((n) => n.col)) + 1, cols = Array.from({ length: ncol }, () => []);
  N.forEach((n) => cols[n.col].push(n));
  const X = columns ?? cols.map((_, i) => Math.round(width * 0.25 + (ncol > 1 ? (i * (width * 0.5 - nodeWidth)) / (ncol - 1) : 0)));
  const totals = cols.map((c) => c.reduce((t, n) => t + n.value, 0));
  const top = header ? 34 : 10, avail = height - top - 10, most = Math.max(1, ...cols.map((c) => c.length));
  const need = (c, k) => c.reduce((t, n) => t + Math.max(n.value * k, minSlot), 0) + gap * (c.length - 1);
  let k = (avail - gap * (most - 1)) / (max ?? Math.max(...totals, 1e-9));
  if (minSlot) while (k > 0 && cols.some((c) => need(c, k) > avail)) k *= 0.97;
  cols.forEach((c, ci) => {
    const extra = spread ? Math.max(0, Math.min(spread, (avail - need(c, k)) / Math.max(c.length - 1, 1))) : 0;
    let y = top;
    c.forEach((n) => {
      const slot = Math.max(n.value * k, minSlot);
      n.h = Math.max(n.value * k, 1); n.x = X[ci]; n.y = y + (slot - n.h) / 2; n.mid = y + slot / 2;
      n.share = totals[ci] ? n.value / totals[ci] : 0;
      y += slot + gap + extra;
    });
    if (align === "center" && c.length) { const shift = (avail - (y - gap - extra - top)) / 2; c.forEach((n) => { n.y += shift; n.mid += shift; }); }
  });
  N.forEach((n) => {
    n.outs.sort((a, b) => a.t.y - b.t.y); n.ins.sort((a, b) => a.s.y - b.s.y);
    let o = 0; n.outs.forEach((l) => { l.sy = n.y + o; o += l.value * k; });
    o = 0; n.ins.forEach((l) => { l.ty = n.y + o; o += l.value * k; });
  });
  L.forEach((l) => { l.share = l.s.vout ? l.value / l.s.vout : 0; });
  const bottom = Math.max(0, ...N.map((n) => Math.max(n.y + n.h, n.mid + (labels === "stacked" ? 18 : 6))));
  const H = fit ? Math.max(minHeight, Math.ceil(bottom + 12)) : height;
  svg.setAttribute("viewBox", `0 0 ${width} ${H}`);
  if (!svg.getAttribute("role")) svg.setAttribute("role", "img");
  if (label) svg.setAttribute("aria-label", label);
  [...svg.children].forEach((e) => { if (!["title", "desc"].includes(e.tagName)) e.remove(); });
  const items = [];
  const gl = mk("g", {});
  L.forEach((l) => {
    const x0 = l.s.x + nodeWidth, x1 = l.t.x, m = (x0 + x1) / 2, w = l.value * k, color = l.color ?? l.s.color ?? "var(--ink-muted)";
    const ribbon = link === "ribbon";
    const p = mk("path", {
      d: ribbon ? `M${x0},${l.sy}C${m},${l.sy} ${m},${l.ty} ${x1},${l.ty}L${x1},${l.ty + w}C${m},${l.ty + w} ${m},${l.sy + w} ${x0},${l.sy + w}Z`
        : `M${x0},${l.sy + w / 2}C${m},${l.sy + w / 2} ${m},${l.ty + w / 2} ${x1},${l.ty + w / 2}`,
      class: (ribbon ? "bb-sankey__flow" : "bb-sankey__link") + (l.dim ? " is-dim" : ""),
      "stroke-width": ribbon ? null : Math.max(1, w), "data-i": items.length,
    }, gl);
    p.style[ribbon ? "fill" : "stroke"] = color;
    if (l.opacity != null && !l.dim) p.style[ribbon ? "fillOpacity" : "strokeOpacity"] = ((ribbon ? 0.42 : 0.45) * l.opacity).toFixed(2);
    items.push({ link: true, ...l, source: l.s, target: l.t });
  });
  const valueText = (n) => (value ? value(n) : format(n.value));
  N.forEach((n) => {
    const r = mk("rect", { x: n.x, y: n.y, width: nodeWidth, height: n.h, rx: 2, class: n.dim ? "is-dim" : null, "data-i": items.length });
    r.style.fill = n.color ?? "var(--ink-muted)";
    if (n.opacity != null) r.style.fillOpacity = n.opacity;
    items.push(n);
    if (n.label == null || (labelIf && !labelIf(n))) return;
    const left = n.col === 0 && ncol > 1, tx = left ? n.x - (labels === "stacked" ? 8 : 6) : n.x + nodeWidth + (labels === "stacked" ? 8 : 6);
    const anchor = left ? "end" : "start", v = valueText(n), dim = n.dim ? " is-dim" : "";
    if (labels === "stacked") {
      mk("text", { x: tx, y: n.mid - 2, "text-anchor": anchor, class: "bb-sankey__label" + dim }, svg, n.label);
      if (v != null) mk("text", { x: tx, y: n.mid + 13, "text-anchor": anchor, class: "bb-sankey__value" + dim }, svg, v);
    } else {
      const t = mk("text", { x: tx, y: n.mid + 4, "text-anchor": anchor, class: "bb-sankey__label" + dim }, svg, n.label);
      if (v != null) mk("tspan", { class: "bb-sankey__value", dx: 6 }, t, v);
    }
  });
  if (header) mk("text", { x: X[Math.floor(ncol / 2)] + nodeWidth / 2, y: 16, "text-anchor": "middle", class: "bb-sankey__total" }, svg, header);
  const first = !sankeyState.has(svg);
  sankeyState.set(svg, { items, tip });
  if (first) {
    svg.addEventListener("mousemove", (e) => {
      const st = sankeyState.get(svg), i = e.target.closest?.("[data-i]")?.dataset.i;
      const html = st.tip && i != null && st.tip(st.items[+i]);
      if (!html) return barTip?.hide();
      barTip ??= floatingTip();
      barTip.show(html, e.clientX, e.clientY);
    });
    svg.addEventListener("mouseleave", () => barTip?.hide());
  }
  return { nodes: N, links: L, totals, k, height: H };
}

/**
 * Horizontal bars in HTML (.bb-bars--stacked) with an axis, for a ranked list of places: stacked by series, as
 * shares of 100%, or as a dumbbell (two values per row). Drawn into el (an element or its id); call again to redraw.
 *   stackedBars("fedBars", rows, { series, head: [countyRow], focus: S.focus, format: money, axisFormat: shortMoney,
 *     clip: 0.95, window: true, onPick: (id) => setFocus(id), label: "Federal money by district" })
 * rows: { id, label (HTML), values: { [series.key]: number } } (or from/to for variant "dumbbell"), and optionally
 *   title (tip title, default label), value (value-column HTML), extra (more tip HTML), na (text in place of a bar),
 *   pick: false (not a link), tip (row tip HTML, replacing the default). { gap: n } rows draw "⋯ n more".
 * head: total rows pinned above the list (.is-total, never picked). focus: the id drawn in the story color.
 * share: every bar to 100%. Scale: max, or clip (a quantile of scaleRows or the rows, so a few outliers don't
 *   flatten the rest; bars past it fade out), always taking in head and focus; domain [lo, hi] for dumbbells (0–1).
 * window: true or windowRows() options, to cut a long list around the focus; rank numbers show by default then.
 * columns: { label, value, labelSm, valueSm } in px; color: the dumbbell color. tip: false for none, or (row, total) => HTML.
 * onPick(id, row) makes the labels buttons. Returns el.
 */
export function stackedBars(el, rows, {
  series = [], head = [], focus, share = false, variant = "stacked", format = (v) => fmt.num(v), axisFormat,
  value, max, clip, scaleRows, domain = [0, 1], ticks: tickCount, window: win, rank, columns, color, label = "",
  tip = true, total = "Total", onPick,
} = {}) {
  const box = typeof el === "string" ? document.getElementById(el) : el;
  const bell = variant === "dumbbell";
  const pos = (v) => Math.max(0, v || 0);
  const tot = (r) => series.reduce((a, s) => a + pos(r.values?.[s.key]), 0);
  const quant = (vals, p) => { const v = vals.filter(isNum).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) * p)] : 0; };
  const list = win ? windowRows(rows, focus, win === true ? {} : win) : rows;
  const body = list.filter((r) => !r.gap);
  const showRank = rank ?? !!win;
  const count = tickCount ?? (box.clientWidth && box.clientWidth < 520 ? 3 : 5);
  let lo = 0, hi = 1, tk;
  if (bell) { [lo, hi] = domain; tk = niceTicks(hi, 4, lo).ticks.filter((t) => t >= lo - 1e-9 && t <= hi + 1e-9); }
  else if (share) tk = [0, 0.25, 0.5, 0.75, 1];
  else {
    const base = (scaleRows ?? rows).filter((r) => !r.gap).map(tot);
    const fv = body.find((r) => r.id === focus);
    const top = max ?? Math.max(clip ? quant(base, clip) : Math.max(0, ...base), ...head.map(tot), fv ? tot(fv) : 0);
    ({ max: hi, ticks: tk } = niceTicks(top || 1, count));
  }
  const at = (v) => (v - lo) / (hi - lo || 1);
  const axisF = axisFormat ?? (share || bell ? (v) => fmt.pct(v, { digits: 0 }) : format);
  const grid = tk.map((t) => `<i class="bb-bars__grid" style="--at:${at(t)}"></i>`).join("");
  const all = [...head.map((r) => ({ r, total: true })), ...list.map((r) => ({ r }))];
  const real = [];
  const rowHTML = ({ r, total: isTotal }) => {
    if (r.gap) return `<li class="is-gap"><span class="bb-bars__label">⋯ ${r.gap} more</span></li>`;
    const i = real.push(r) - 1, t = bell ? r.to : tot(r);
    const over = !share && !bell && t > hi;
    const cls = [isTotal && "is-total", r.id != null && r.id === focus && "is-focus", over && "is-over"].filter(Boolean).join(" ");
    const name = `${showRank && r.rank && !isTotal ? `<span class="bb-bars__rank">${r.rank}</span>` : ""}${r.label ?? esc(r.id)}`;
    const btn = onPick && !isTotal && r.pick !== false;
    const lab = btn ? `<button type="button" class="bb-bars__label"${r.id != null && r.id === focus ? ' aria-current="true"' : ""}>${name}</button>` : `<span class="bb-bars__label">${name}</span>`;
    let track;
    if (r.na || (bell && (!isNum(r.from) || !isNum(r.to)))) track = `<span class="bb-bars__track"><span class="bb-bars__na">${r.na ?? "–"}</span></span>`;
    else if (bell) track = `<span class="bb-bars__track" style="--from:${at(r.from)}; --to:${at(r.to)}">${grid}<i class="bb-bars__link"></i><i class="bb-bars__from"></i><i class="bb-bars__to"></i></span>`;
    else {
      const segs = series.map((s) => [s, pos(r.values?.[s.key])]).filter(([, v]) => v > 0)
        .map(([s, v]) => `<i style="--v:${v / t}; --bb-swatch:${esc(s.color)}"></i>`).join("");
      track = `<span class="bb-bars__track">${grid}<span class="bb-bars__bar">${segs}</span></span>`;
    }
    const v = share ? (t ? 1 : 0) : bell ? 0 : Math.min(1, t / hi);
    const valueHTML = r.value ?? (value ? value(r, t) : isNum(t) ? format(t, r) : "–");
    return `<li${cls ? ` class="${cls}"` : ""}${bell ? "" : ` style="--v:${v}"`} data-i="${i}">${lab}${track}<span class="bb-bars__value">${valueHTML}</span></li>`;
  };
  const axis = `<li class="bb-bars__axis" aria-hidden="true"><span></span><span class="bb-bars__ticks">${tk.map((t) => `<span style="--at:${at(t)}">${axisF(t)}</span>`).join("")}</span><span></span></li>`;
  const c = columns ?? {};
  const style = [["label", c.label], ["value", c.value], ["label-sm", c.labelSm], ["value-sm", c.valueSm]]
    .filter(([, px]) => px != null).map(([k, px]) => `--bb-bars-${k}: ${typeof px === "number" ? px + "px" : px}`)
    .concat(color ? [`--bb-swatch: ${esc(color)}`] : []).join("; ");
  // a pick usually redraws the list: put the keyboard focus back on the same row
  const held = document.activeElement?.closest?.("li[data-i]"), heldId = held && box.contains(held) ? barState.get(box)?.real[+held.dataset.i]?.id : null;
  box.innerHTML = `<ol class="bb-bars bb-bars--stacked"${label ? ` aria-label="${esc(label)}"` : ""}${style ? ` style="${style}"` : ""}>${axis}${all.map(rowHTML).join("")}</ol>`;

  const tipFor = (r) => {
    if (typeof r.tip === "string") return r.tip;
    const t = bell ? r.to : tot(r);
    if (typeof tip === "function") return tip(r, t);
    if (bell) return tipHTML({ title: r.title ?? r.label, rows: [["From", format(r.from, r)], ["To", format(r.to, r)]] }) + (r.extra ?? "");
    const lines = series.slice().reverse().map((s) => [s.label, share ? fmt.pct(pos(r.values?.[s.key]) / (t || 1)) : format(r.values?.[s.key] || 0, r), s.color]);
    return tipHTML({ title: r.title ?? r.label, rows: [...lines, !share && total && { label: total, value: format(t, r), total: true }] }) + (r.extra ?? "");
  };
  const first = !barState.has(box);
  barState.set(box, { real, tipFor, onPick, tip });
  if (heldId != null) box.querySelector(`li[data-i="${real.findIndex((r) => r.id === heldId)}"] > button`)?.focus({ preventScroll: true });
  if (first) {
    const rowOf = (e) => { const li = e.target.closest?.("li[data-i]"); return li && box.contains(li) ? barState.get(box).real[+li.dataset.i] : null; };
    box.addEventListener("mousemove", (e) => {
      const st = barState.get(box), r = rowOf(e);
      if (!st.tip || !r) return barTip?.hide();
      barTip ??= floatingTip();
      barTip.show(st.tipFor(r), e.clientX, e.clientY);
    });
    box.addEventListener("mouseleave", () => barTip?.hide());
    box.addEventListener("focusin", (e) => {
      const st = barState.get(box), r = rowOf(e);
      if (!st.tip || !r || !e.target.matches(":focus-visible")) return;
      barTip ??= floatingTip();
      barTip.showFor(e.target.closest("li"), st.tipFor(r));
    });
    box.addEventListener("focusout", () => barTip?.hide());
    box.addEventListener("click", (e) => {
      const st = barState.get(box);
      if (!st.onPick || !e.target.closest("button.bb-bars__label")) return;
      const r = rowOf(e);
      if (r) st.onPick(r.id, r);
    });
  }
  return box;
}

/**
 * A static table as HTML, for a matrix the page has already formatted (years down, measures across, or a
 * statement with measures down and years across). head: column heads (HTML). rows: arrays of cells, or
 * { cells, cls } for a row class ("is-total", "is-muted", "bb-table__sub" for an indented line). A cell is HTML,
 * or { html, src, cls, style } (src becomes data-src, for sourceCells); null prints nullText. The first column is
 * text (a <th scope="row"> with rowHeader), the rest numbers.
 *   tableHTML(["$ millions", "FY2023", "FY2024"], [["Revenue", "1,204", "1,310"], { cells: ["Margin", "4%", "−1%"], cls: "is-muted" }],
 *     { className: "bb-table--compact", rowHeader: true })
 */
export function tableHTML(head, rows, { className = "", rowHeader = false, nullText = "–", caption } = {}) {
  const cell = (c, i, tag) => {
    const o = c != null && typeof c === "object" ? c : { html: c };
    const cls = [i === 0 ? "bb-txt" : "bb-num", o.cls].filter(Boolean).join(" ");
    const t = tag === "th" ? `th scope="${i === 0 && rowHeader ? "row" : "col"}"` : i === 0 && rowHeader ? 'th scope="row"' : "td";
    return `<${t} class="${cls}"${o.style ? ` style="${esc(o.style)}"` : ""}${o.src != null ? ` data-src="${esc(o.src)}"` : ""}>${o.html ?? nullText}</${t.slice(0, 2)}>`;
  };
  const body = rows.filter(Boolean).map((r) => {
    const o = Array.isArray(r) ? { cells: r } : r;
    return `<tr${o.cls ? ` class="${esc(o.cls)}"` : ""}>${o.cells.map((c, i) => cell(c, i, "td")).join("")}</tr>`;
  }).join("");
  return `<table class="bb-table${className ? " " + className : ""}">${caption ? `<caption>${caption}</caption>` : ""}<thead><tr>${head.map((h, i) => cell(h, i, "th")).join("")}</tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * The data behind a chart as a folded table: returns HTML for <details class="bb-chart__table">.
 * cols: [{ key, label, numeric, format }]. Put it at the end of the .bb-chart figure.
 */
export function dataTable(rows, cols, { caption = "", summary = "Show data table" } = {}) {
  const head = cols.map((c) => `<th scope="col"${c.numeric ? ' class="bb-num"' : ""}>${esc(c.label ?? c.key)}</th>`).join("");
  const body = rows.map((r) => "<tr>" + cols.map((c) => {
    const v = typeof c.key === "function" ? c.key(r) : r[c.key];
    return `<td${c.numeric ? ' class="bb-num"' : ""}>${esc(c.format ? c.format(v, r) : v)}</td>`;
  }).join("") + "</tr>").join("");
  return `<details class="bb-chart__table"><summary>${esc(summary)}</summary><div class="bb-table-wrap"><table class="bb-table bb-table--compact">${caption ? `<caption>${esc(caption)}</caption>` : ""}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div></details>`;
}

/** CSV text from rows. cols as in dataTable; without cols, every key of the first row. Raw values, not formatted. */
export function toCSV(rows, cols) {
  const list = cols ?? Object.keys(rows[0] ?? {}).map((key) => ({ key }));
  const cell = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [list.map((c) => cell(c.label ?? c.key)).join(","), ...rows.map((r) => list.map((c) => cell(typeof c.key === "function" ? c.key(r) : r[c.key])).join(","))].join("\n") + "\n";
}

const jsonLoads = new Map();
/**
 * Fetch and parse a JSON file, once: later calls for the same URL share the first promise (a failed load is
 * forgotten, so the next call retries). A non-2xx response rejects with the URL and status. cache: false skips
 * the memo.
 */
export function loadJSON(url, { cache = true } = {}) {
  if (cache && jsonLoads.has(url)) return jsonLoads.get(url);
  const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.json(); });
  if (cache) { jsonLoads.set(url, p); p.catch(() => jsonLoads.delete(url)); }
  return p;
}

/** Download rows as a CSV file. */
export function downloadCSV(rows, filename = "data.csv", cols) {
  const url = URL.createObjectURL(new Blob([toCSV(rows, cols)], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sortable column headers for a table the page redraws. Clicks are caught once on box, the element the
 * table is drawn into, so redrawing the table keeps them; focus returns to the clicked header after a redraw.
 *   const sorter = sortHeaders(box, { get: () => ({ key: S.sort, asc: S.asc }),
 *     set: ({ key, asc }) => { S.sort = key; S.asc = asc; draw(); }, firstAsc: (k) => k === "name" });
 *   box.innerHTML = `<table class="bb-table"><thead><tr>${cols.map((c) => sorter.th(c.key, c.label, c.num ? "bb-num" : "")).join("")}</tr>...`;
 * th() puts aria-sort on the sorted column only. label is HTML. A new column starts descending
 * unless firstAsc(key) says otherwise (text columns usually start A to Z).
 */
export function sortHeaders(box, { get, set, firstAsc = () => false }) {
  box.addEventListener("click", (e) => {
    const th = e.target.closest?.(".bb-sort")?.closest("th[data-k]");
    if (!th || !box.contains(th)) return;
    const k = th.dataset.k, s = get();
    set(s.key === k ? { key: k, asc: !s.asc } : { key: k, asc: !!firstAsc(k) });
    box.querySelector(`th[data-k="${CSS.escape(k)}"] .bb-sort`)?.focus();
  });
  return {
    th(key, label, cls = "") {
      const s = get();
      const sort = s.key === key ? ` aria-sort="${s.asc ? "ascending" : "descending"}"` : "";
      return `<th scope="col" data-k="${esc(key)}"${cls ? ` class="${esc(cls)}"` : ""}${sort}><button type="button" class="bb-sort">${label}<span class="bb-sort__icon" aria-hidden="true"></span></button></th>`;
    },
  };
}

/**
 * A data table the page redraws: sortable heads, clickable rows, sources, bars in cells, a total row and a
 * "Show all" limit. The page filters; table() sorts, formats and draws.
 *   const t = table(document.getElementById("schools"), {
 *     columns: [
 *       { key: "name", label: "School", text: true, rowHeader: true },
 *       { key: "enr", label: "Enrollment", format: (v) => fmt.num(v), bar: true },
 *       { key: "pp", label: "Per student", value: (r) => r.spend / r.enr, format: (v) => fmt.money(v, { compact: false }), src: (r) => r.srcId },
 *     ],
 *     sort: { key: "enr", asc: false }, onSort: (s) => view.set({ sort: s.key, asc: s.asc }),
 *     rowId: (r) => r.id, onRow: (r) => select(r.id), highlight: (r) => r.id === selected,
 *     className: "bb-table--compact bb-table--sticky", empty: "No schools match these filters.",
 *   });
 *   t.update(rows);                 // on every filter change; keeps the sort
 * Merged header rows, one section a year with its own total row:
 *   table(el, { columns, sections: { by: (r) => r.year, label: (y) => `Year ${y}`,
 *     total: (y, rows) => ({ month: `Year ${y}`, spent: rows.reduce((a, r) => a + r.spent, 0) }) } }).update(months);
 * el is a <table> to fill, or a box (a .bb-table-wrap) to draw a new <table class="bb-table …"> into.
 * Columns: key, label (HTML), value(r) (default r[key]), format(v, r) → HTML (default the value, escaped),
 * cell(r, v) → HTML (replaces format), text (left-aligned, sorts A to Z first; default: the first value is a
 * string), rowHeader (a <th scope="row">), bar (a .bb-cellbar scaled to the column's largest value), cls(v, r)
 * (extra classes on the cell, such as "bb-neg"), className (classes on the column's head and every cell in it, such
 * as a rule between groups of columns), attrs(v, r) (more attributes on the cell: { tabindex: 0, "data-tip": "…" };
 * true writes a bare attribute, null and false leave it off), src(r) (a data-src value for sourceCells), sort: false,
 * and sortValue(r) when the sort differs from the value, and cardLabel (the data-label text; default the label
 * without its tags). Nulls show as nullText ("–") and always sort last.
 * Options: sort ({ key, asc }; leave out for a fixed order), onSort(s), firstAsc(key), rowId(r) (data-id),
 * onRow(r, event) (rows become .bb-table--rows with keyboard access), highlight(r) (.is-highlight),
 * rowClass(r), total ({ cells: { key: HTML }, position: "top" | "bottom" }, or a function of the shown rows
 * that returns one, or an array of them), pinned (rows drawn first through the columns as .is-total rows, unsorted
 * and unshaded; or a function of the shown rows), limit and more (a button: "Show all N"), window ({ focus, max,
 * edge, around, note }: keep the ends and the rows around focus, a rowId, with "⋯ n more" rows between; rows get
 * rank), groups ([{ label, span }]: a header row over the column heads), sections ({ by(r), label(key, rows),
 * total(key, rows) }: rows that share a key drawn together in their own <tbody> under a merged header row,
 * <tr class="bb-group"><th scope="rowgroup" colspan="…">, in the order each key first appears, sorted within
 * their section; label is that row's HTML (default the key; a <span class="bb-group__note"> after the label is
 * a lighter note), total returns a row drawn through the columns as an .is-total row closing the section; a
 * window is ignored), empty, caption, className, labels (data-label on each cell, for .bb-table--cards;
 * default true).
 * A column's heat: true (or { clip: 0.05, color }) shades its cells by --bb-heat between the clip and 1 − clip
 * quantiles of the shown rows (add .bb-table--heat to the table); dark cells get .is-inv.
 * Returns { update(rows, opts), sort(key, asc), rows(), csv(filename), el }.
 */
// Extra cell attributes from a column's attrs(): true writes a bare attribute, null and false leave it off.
const attrsOf = (a) => (a ? Object.entries(a).map(([k, x]) => (x == null || x === false ? "" : x === true ? ` ${k}` : ` ${k}="${esc(x)}"`)).join("") : "");
export function table(el, opts = {}) {
  let o = { nullText: "–", labels: true, ...opts };
  let data = [], state = o.sort ? { ...o.sort } : null, showAll = false;
  const own = el.tagName !== "TABLE";
  const isText = (c) => {
    if (c.text != null) return c.text;
    const r = data.find((r) => val(c, r) != null);
    return r === undefined ? !!c.rowHeader : typeof val(c, r) === "string";
  };
  const val = (c, r) => (r == null ? null : c.value ? c.value(r) : r[c.key]);
  const plain = (h) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const sorter = state && sortHeaders(el, {
    get: () => state,
    set: (s) => { state = s; o.onSort?.(s); draw(); },
    firstAsc: (k) => (o.firstAsc ? o.firstAsc(k) : isText(o.columns.find((c) => c.key === k) || {})),
  });
  if (o.onRow) {
    el.addEventListener("click", (e) => {
      const tr = e.target.closest?.("tbody tr[data-row]");
      if (!tr || !el.contains(tr)) return;
      const r = shownRows[+tr.dataset.row];
      if (r) o.onRow(r, e);
    });
    clickableRows(el);
  }
  if (o.more) o.more.addEventListener("click", () => { showAll = true; draw(); });

  let shownRows = [];
  function sorted() {
    const list = data.slice();
    if (!state) return list;
    const c = o.columns.find((x) => x.key === state.key);
    if (!c) return list;
    const get = c.sortValue || ((r) => val(c, r));
    const dir = state.asc ? 1 : -1;
    return list.sort((a, b) => {
      const x = get(a), y = get(b);
      if (x == null || Number.isNaN(x)) return y == null || Number.isNaN(y) ? 0 : 1;
      if (y == null || Number.isNaN(y)) return -1;
      return dir * (typeof x === "string" ? x.localeCompare(y) : x < y ? -1 : x > y ? 1 : 0);
    });
  }
  function draw() {
    const cols = o.columns, text = cols.map(isText);
    const all = sorted();
    shownRows = o.limit && !showAll ? all.slice(0, o.limit) : all;
    let secs = null;
    if (o.sections) {
      const by = new Map();
      for (const r of shownRows) { const k = o.sections.by(r); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
      secs = [...by].map(([key, rows]) => ({ key, rows }));
      shownRows = secs.flatMap((x) => x.rows);
    }
    const max = cols.map((c) => (c.bar ? Math.max(0, ...shownRows.map((r) => +val(c, r) || 0)) || 1 : 0));
    const heat = cols.map((c) => {
      if (!c.heat) return null;
      const clip = c.heat.clip ?? 0.05, v = shownRows.map((r) => val(c, r)).filter(isNum).sort((a, b) => a - b);
      return v.length ? [v[Math.floor((v.length - 1) * clip)], v[Math.floor((v.length - 1) * (1 - clip))]] : null;
    });
    const win = o.window && o.rowId && !secs ? windowRows(shownRows, o.window.focus, { ...o.window, key: o.rowId }) : null;
    const lbl = (c) => (o.labels ? ` data-label="${esc(c.cardLabel ?? plain(c.label ?? c.key))}"` : "");
    const head = cols.map((c, i) => {
      const cls = [text[i] ? "bb-txt" : "bb-num", c.className].filter(Boolean).join(" ");
      return sorter && c.sort !== false ? sorter.th(c.key, c.label ?? esc(c.key), cls) : `<th scope="col" class="${cls}">${c.label ?? esc(c.key)}</th>`;
    }).join("");
    // The widest number in a bar column, in ch, so the bars start at the same place.
    const room = cols.map((c) => (c.bar ? Math.max(0, ...shownRows.map((r) => {
      const v = val(c, r), t = v == null ? "" : plain(c.cell ? c.cell(r, v) : c.format ? c.format(v, r) : v);
      return [...t].reduce((n, ch) => n + (/[.,'’:| ]/.test(ch) ? 0.45 : 1), 0);
    })) : 0));
    const cell = (c, i, r, pin) => {
      const v = val(c, r);
      let html = c.cell ? c.cell(r, v) : v == null ? o.nullText : c.format ? c.format(v, r) : esc(v);
      if (c.bar && v != null) html = `<span class="bb-cellbar" style="--v:${Math.max(0, +v || 0) / max[i]}; --bb-cellbar-value:${room[i].toFixed(1)}ch">${html}</span>`;
      let shade = "", inv = false;
      if (heat[i] && !pin && isNum(v)) {
        const [lo, hi] = heat[i], f = hi > lo ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 0;
        shade = `--bb-heat:${f.toFixed(3)}${c.heat.color ? `; --bb-heat-color:${esc(c.heat.color)}` : ""}`;
        inv = f > 0.6;
      }
      const cls = [text[i] ? "bb-txt" : "bb-num", c.className, inv && "is-inv", c.cls?.(v, r)].filter(Boolean).join(" ");
      const src = c.src ? c.src(r) : null;
      const tag = c.rowHeader ? 'th scope="row"' : "td";
      return `<${tag} class="${cls}"${lbl(c)}${shade ? ` style="${shade}"` : ""}${src != null ? ` data-src="${esc(src)}"` : ""}${attrsOf(c.attrs?.(v, r))}>${html}</${tag.slice(0, 2)}>`;
    };
    const rowTR = (r, n, pin) => {
      const cls = [pin && "is-total", !pin && o.highlight?.(r) ? "is-highlight" : "", o.rowClass?.(r) || ""].filter(Boolean).join(" ");
      const id = o.rowId && !pin ? ` data-id="${esc(o.rowId(r))}"` : "";
      return `<tr${pin ? "" : ` data-row="${n}"`}${id}${cls ? ` class="${cls}"` : ""}>${cols.map((c, i) => cell(c, i, r, pin)).join("")}</tr>`;
    };
    const gapTR = (g) => `<tr class="is-gap"><td colspan="${cols.length}">⋯${o.window.top != null ? "" : ` ${g.gap} more`}${o.window.note ? `, ${o.window.note}` : ""}</td></tr>`;
    const body = win
      ? win.map((r) => (r.gap ? gapTR(r) : rowTR(r, shownRows.indexOf(r)))).join("")
      : shownRows.map((r, n) => rowTR(r, n)).join("");
    const pins = typeof o.pinned === "function" ? o.pinned(all) : o.pinned;
    const pinRows = (pins || []).filter(Boolean).map((r) => rowTR(r, 0, true)).join("");
    const ts = [].concat((typeof o.total === "function" ? o.total(all) : o.total) || []).filter(Boolean);
    const totalTR = (t) => `<tr class="is-total">${cols.map((c, i) => `<td class="${[text[i] ? "bb-txt" : "bb-num", c.className].filter(Boolean).join(" ")}"${lbl(c)}>${t.cells?.[c.key] ?? ""}</td>`).join("")}</tr>`;
    const top = ts.filter((t) => t.position !== "bottom").map(totalTR).join(""), bottom = ts.filter((t) => t.position === "bottom").map(totalTR).join("");
    const empty = !all.length && o.empty ? `<tr><td colspan="${cols.length}">${o.empty}</td></tr>` : "";
    const rowsHTML = body ? top + pinRows + body + bottom : "";
    const groups = o.groups ? `<tr class="bb-table__groups">${o.groups.map((g) => `<th scope="colgroup"${g.span > 1 ? ` colspan="${g.span}"` : ""}>${g.label ?? ""}</th>`).join("")}</tr>` : "";
    let tbodies = `<tbody>${rowsHTML || empty || top + pinRows}</tbody>`;
    if (secs && secs.length) {
      let n = 0;
      const tb = (html) => (html ? `<tbody>${html}</tbody>` : "");
      tbodies = tb(top + pinRows) + secs.map(({ key, rows }) => {
        const t = o.sections.total?.(key, rows);
        return `<tbody><tr class="bb-group"><th scope="rowgroup" colspan="${cols.length}">${o.sections.label ? o.sections.label(key, rows) : esc(key)}</th></tr>` +
          rows.map((r) => rowTR(r, n++)).join("") + (t ? rowTR(t, 0, true) : "") + "</tbody>";
      }).join("") + tb(bottom);
    }
    const inner = `${o.caption ? `<caption>${o.caption}</caption>` : ""}<thead>${groups}<tr>${head}</tr></thead>${tbodies}`;
    const classes = ["bb-table", o.onRow ? "bb-table--rows" : "", o.className || ""].filter(Boolean).join(" ");
    if (own) {
      const wrap = el.scrollTop; // keep the place in a scrolling box across redraws
      el.innerHTML = `<table class="${classes}">${inner}</table>`;
      el.scrollTop = wrap;
    } else {
      el.classList.add(...classes.split(/\s+/).filter(Boolean));
      el.innerHTML = inner;
    }
    if (o.more) {
      o.more.hidden = showAll || !o.limit || all.length <= o.limit;
      o.more.textContent = `Show all ${all.length.toLocaleString("en-US")}`;
    }
  }
  return {
    el,
    update(rows, next) { data = rows || []; if (next) { o = { ...o, ...next }; if (next.sort) state = { ...next.sort }; if ("limit" in next) showAll = false; } draw(); return this; },
    sort(key, asc) { state = { key, asc: !!asc }; draw(); return this; },
    rows: () => shownRows.slice(),
    csv(filename = "data.csv") {
      downloadCSV(sorted(), filename, o.columns.map((c) => ({ key: (r) => val(c, r), label: plain(c.label ?? c.key) })));
    },
  };
}

/**
 * The current view in the URL, so a link reopens the same filters.
 *   const view = urlState({ year: 2024, county: "Llano", show: ["peak"] });
 *   view.get().year; view.set({ year: 2025 }); view.subscribe((s) => render(s));
 * Types follow the defaults: numbers, booleans, strings, arrays (comma-separated); parse: { key: fn } for others
 * (a null default reads as a string). Values equal to their default are left out of the URL.
 * Where it lives: the query string (default); hash: true for "#view=pop&county=48439"; path: ["view", "id"] for
 * "#county/220905" (segments in that order). names: { sel: "county" } when a URL name differs from the key.
 * The hash forms follow hashchange (a link or the back button), the query string popstate.
 * view.state is the live state object: read it anywhere; after changing it directly, call view.write(). write(patch)
 * also updates the URL without telling subscribers (for a page that redraws itself).
 * view.bind({ year: selectEl, mode: segEl, small: checkbox }) ties controls to keys both ways: a .bb-seg (buttons
 * with data-value), a group of radios, a <select> or an <input> (an element or its id). Controls show the state on
 * load and after every change, and changing one sets its key. A control api (yearRange, combobox) is only kept in
 * step: bind({ "from,to": range, county: picker }); its own onChange still calls view.set.
 */
export function urlState(defaults, { push = false, hash = false, path, names = {}, parse: parsers = {} } = {}) {
  const subs = new Set(), shows = [], keys = Object.keys(defaults);
  const param = (k) => names[k] ?? k;
  const read = (k, raw) => {
    const d = defaults[k];
    if (parsers[k]) return parsers[k](raw);
    return Array.isArray(d) ? (raw ? raw.split(",") : []) : typeof d === "number" ? (Number.isFinite(+raw) && raw !== "" ? +raw : d)
      : typeof d === "boolean" ? raw === "1" || raw === "true" || raw === true : raw;
  };
  const enc = (v) => (Array.isArray(v) ? v.join(",") : typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  const source = () => {
    if (path) {
      const seg = location.hash.slice(1).split("/").map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
      return new Map(path.map((k, i) => [k, seg[i]]).filter(([, v]) => v != null && v !== ""));
    }
    const q = new URLSearchParams(hash ? location.hash.slice(1) : location.search);
    return new Map(keys.filter((k) => q.has(param(k))).map((k) => [k, q.get(param(k))]));
  };
  const parseAll = () => { const m = source(), out = {}; for (const k of keys) out[k] = m.has(k) ? read(k, m.get(k)) : defaults[k]; return out; };
  const state = parseAll();
  const isDefault = (k) => { const d = defaults[k], v = state[k]; return v == null || v === "" || (Array.isArray(d) ? String(v) === String(d) : v === d); };
  const write = () => {
    let url;
    if (path) {
      const seg = path.map((k) => (state[k] == null ? "" : encodeURIComponent(enc(state[k]))));
      while (seg.length && seg[seg.length - 1] === "") seg.pop();
      url = location.pathname + location.search + (seg.length ? "#" + seg.join("/") : "");
    } else {
      // A section in the address ("#results", or "at") isn't a setting: it goes when one changes.
      const q = new URLSearchParams(!hash ? location.search : location.hash.includes("=") ? location.hash.slice(1) : "");
      if (hash && !keys.some((k) => param(k) === "at")) q.delete("at");
      for (const k of keys) { if (isDefault(k)) q.delete(param(k)); else q.set(param(k), enc(state[k])); }
      const str = q.toString();
      url = hash ? location.pathname + location.search + (str ? "#" + str : "") : location.pathname + (str ? "?" + str : "") + location.hash;
    }
    if (url !== location.pathname + location.search + location.hash) history[push ? "pushState" : "replaceState"](null, "", url);
  };
  const notify = () => { shows.forEach((f) => f()); subs.forEach((f) => f(state)); };
  addEventListener(hash || path ? "hashchange" : "popstate", () => { Object.assign(state, parseAll()); notify(); });
  const api = {
    state,
    get: () => ({ ...state }),
    set(patch) { Object.assign(state, patch); write(); notify(); return api; },
    write(patch) { if (patch) Object.assign(state, patch); write(); return api; }, // update the URL without telling subscribers
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    bind(controls) {
      const c = bindControls(state, controls, { read, onChange: (k, v) => api.set({ [k]: v }) });
      shows.push(c.show);
      return api;
    },
  };
  return api;
}

/** Put text on the clipboard, also where the clipboard API is blocked. True when it worked. */
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); return true; } catch {}
  const t = Object.assign(document.createElement("textarea"), { value }); t.style.cssText = "position:fixed;opacity:0";
  const had = document.activeElement;
  document.body.appendChild(t); t.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch {}
  t.remove(); had?.focus?.({ preventScroll: true });
  return ok;
}

/** Wire a "Copy link" button: copies the current URL (with its view state) and confirms in the label. */
export function copyLink(button, { url = () => location.href, done = "Link copied" } = {}) {
  const label = button.textContent;
  const live = document.createElement("span"); live.className = "bb-sr-only"; live.setAttribute("role", "status"); button.after(live);
  button.addEventListener("click", async () => {
    await copyText(url());
    button.textContent = done; live.textContent = done;
    setTimeout(() => { button.textContent = label; live.textContent = ""; }, 1500);
  });
}

/**
 * Call fn(width) after the window's width settles more than min px away from where it was (not on every
 * resize event, and not for a phone's toolbar sliding, which changes only the height). For HTML views laid out
 * by script; chart() handles its own charts. Returns a function that stops listening.
 *   onResize(() => renderAll());
 */
export function onResize(fn, { min = 40, delay = 150 } = {}) {
  let t, last = innerWidth;
  const h = () => { clearTimeout(t); t = setTimeout(() => { if (Math.abs(innerWidth - last) > min) { last = innerWidth; fn(innerWidth); } }, delay); };
  addEventListener("resize", h);
  return () => removeEventListener("resize", h);
}

/**
 * A seeded random number generator (mulberry32): rng(seed)() gives the same sequence of numbers in [0, 1) for the
 * same integer seed, so scattered dots or jittered points land in the same places on every redraw.
 */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Rings are flat [x0, y0, x1, y1, …] arrays or lists of [x, y] points; flat() gives the flat form.
const flatRing = (r) => (Array.isArray(r[0]) ? r.flat() : r);
/** Is (x, y) inside these rings? Even-odd, so holes stay out. */
export function insideRings(rings, x, y) {
  let c = false;
  for (const ring of rings) {
    const r = flatRing(ring);
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const yi = r[i + 1], yj = r[j + 1];
      if ((yi > y) !== (yj > y) && x < ((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]) c = !c;
    }
  }
  return c;
}
/** A ring's signed area (shoelace): positive when its points run counterclockwise in y-up coordinates. */
export function ringArea(ring) {
  const r = flatRing(ring);
  let s = 0;
  for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i] * r[j + 1] - r[j] * r[i + 1]; }
  return s / 2;
}
/** A ring's area centroid, as [x, y]. */
export function ringCentroid(ring) {
  const r = flatRing(ring);
  let a = 0, x = 0, y = 0;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, f = r[i] * r[j + 1] - r[j] * r[i + 1];
    a += f; x += (r[i] + r[j]) * f; y += (r[i + 1] + r[j + 1]) * f;
  }
  return [x / (3 * a), y / (3 * a)];
}

/** True when the page is dark: data-theme on <html>, or the OS setting when there is none (Auto). */
export const isDark = () => {
  const t = document.documentElement.getAttribute("data-theme");
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
};

/**
 * Call fn whenever the page's colors change: the OS light/dark setting, or data-theme, data-palette (or a class) on <html>,
 * which is what themeToggle() and anything else sets. For charts, canvases and 3D scenes that read colors once
 * and need repainting. Returns a function that stops listening.
 *   onThemeChange(() => { readColors(); draw(); });
 */
export function onThemeChange(fn) {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const key = () => { const r = document.documentElement; return r.getAttribute("data-theme") + r.getAttribute("data-palette") + mq.matches; };
  let last = key();
  const check = () => {
    const now = key();
    if (now !== last) { last = now; fn(); }
  };
  mq.addEventListener("change", check);
  const mo = new MutationObserver(check);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-palette", "class"] });
  return () => { mq.removeEventListener("change", check); mo.disconnect(); };
}

/**
 * Tie controls to the keys of a state object, both ways.
 *   const ctl = bindControls(S, { dist: "distSeg", metric: "metric", small: "showSmall" }, { onChange: (key) => draw(key) });
 *   ctl.show(); // after the state changed elsewhere
 * A control is an element, its id, or a radio group's name: a .bb-seg (buttons with data-value), a group of radios, a <select>,
 * a checkbox, or a text input (which sets its key as you type). A control api with set() (yearRange, combobox,
 * yearPicker) is only kept in step; "from,to" passes it [state.from, state.to]. Picked values take the type of the
 * key's current value (number, boolean, string) unless read(key, raw) is given. onChange(key, value, state) runs
 * after the state is set; without it nothing redraws.
 */
export function bindControls(state, controls, { onChange, read } = {}) {
  const enc = (v) => (Array.isArray(v) ? v.join(",") : typeof v === "boolean" ? (v ? "1" : "0") : v == null ? "" : String(v));
  const coerce = read ?? ((k, raw) => (typeof state[k] === "number" ? (raw === "" || !Number.isFinite(+raw) ? state[k] : +raw)
    : typeof state[k] === "boolean" ? raw === true || raw === "1" || raw === "true" : raw));
  const put = (k, v) => { if (onChange) onChange(k, v, state); };
  const set = (k, raw) => { const v = coerce(k, raw); state[k] = v; put(k, v); };
  const shows = [];
  const byName = (n) => document.querySelector(`input[type=radio][name="${CSS.escape(n)}"]`)?.closest("[role=radiogroup], fieldset, .bb-seg");
  for (const [k, ref] of Object.entries(controls)) {
    const el = typeof ref === "string" ? document.getElementById(ref) ?? byName(ref) : ref;
    if (!el) continue;
    let show;
    if (!(el instanceof Element)) { // a control api: kept in step, its own onChange sets the state
      const ks = k.split(",");
      show = () => { const v = ks.length > 1 ? ks.map((x) => state[x]) : state[k]; el.set(v === "" ? null : v); };
    } else if (el.matches("select, input, textarea")) {
      const box = el.type === "checkbox" || el.type === "radio";
      show = () => { if (box) el.checked = !!state[k]; else if (document.activeElement !== el || el.tagName === "SELECT") el.value = enc(state[k]); };
      const text = !box && el.tagName !== "SELECT" && !["range", "number", "date"].includes(el.type);
      el.addEventListener(text ? "input" : "change", () => set(k, box ? el.checked : el.value));
    } else if (el.querySelector("input[type=radio]")) {
      show = () => el.querySelectorAll("input[type=radio]").forEach((r) => { r.checked = r.value === enc(state[k]); });
      el.addEventListener("change", (e) => { if (e.target.type === "radio") set(k, e.target.value); });
    } else {
      const seg = segmented(el, { value: enc(state[k]), onChange: (v) => set(k, v) });
      show = () => seg.set(enc(state[k]));
    }
    shows.push(show); show();
  }
  return { show() { shows.forEach((f) => f()); } };
}

/**
 * A year control: a <select> (newest first) or a .bb-chips row of buttons (oldest first). ArrowLeft and
 * ArrowRight step the year from anywhere on the page but a field.
 *   const yp = yearPicker("yearSel", { years: Y, value: 2024, label: (y) => `FY${y}`, onChange: (y) => setYear(y) });
 *   yp.set(2025); yp.set(2025, otherYears) // a new list redraws the options
 * title(y) adds a tooltip to chips. keys: false leaves the arrow keys alone.
 */
export function yearPicker(root, { years = [], value, label = String, title, onChange, keys = true } = {}) {
  const el = typeof root === "string" ? document.getElementById(root) : root;
  const isSelect = el.tagName === "SELECT";
  let list = [], cur;
  const draw = () => {
    if (isSelect) { el.innerHTML = list.slice().reverse().map((y) => `<option value="${y}">${esc(label(y))}</option>`).join(""); return; }
    if (!el.getAttribute("role")) el.setAttribute("role", "group");
    el.innerHTML = list.map((y) => `<button type="button" class="bb-chip" data-value="${y}"${title ? ` title="${esc(title(y))}"` : ""}>${esc(label(y))}</button>`).join("");
  };
  const show = () => {
    if (isSelect) el.value = String(cur);
    else el.querySelectorAll("button[data-value]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === String(cur))));
  };
  const pick = (y) => { if (y === cur) return; cur = y; show(); onChange?.(y); };
  if (isSelect) el.addEventListener("change", () => pick(+el.value));
  else el.addEventListener("click", (e) => { const b = e.target.closest("button[data-value]"); if (b) pick(+b.dataset.value); });
  if (keys) document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, select, textarea, [contenteditable]")) return;
    const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0, next = list[list.indexOf(cur) + d];
    if (d && next != null) { e.preventDefault(); pick(next); }
  });
  const api = {
    get value() { return cur; },
    get years() { return list; },
    set(y, ys) { if (ys && ys.join() !== list.join()) { list = [...ys]; draw(); } cur = y; show(); return api; },
  };
  return api.set(value ?? years[years.length - 1], years);
}

/**
 * Tabs: the role="tab" buttons inside root (a .bb-tabs__list or any tablist). Sets aria-selected and a roving
 * tabindex, steps with the arrow keys, Home and End, and shows only the selected tab's panel (aria-controls).
 * A tab's value is its data-value (or its index).
 *   const t = tabs(document.querySelector(".bb-tabs__list"), { onChange: (v) => draw(v) }); t.set("2");
 */
export function tabs(root, { value, onChange } = {}) {
  const list = [...root.querySelectorAll('[role="tab"]')];
  if (!root.getAttribute("role")) root.setAttribute("role", "tablist");
  const val = (t) => t.dataset.value ?? String(list.indexOf(t));
  const api = {
    value: value ?? val(list.find((t) => t.getAttribute("aria-selected") === "true") || list[0]),
    set(v, fire = false) {
      api.value = String(v);
      for (const t of list) {
        const on = val(t) === api.value;
        t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
        const panel = t.getAttribute("aria-controls") && document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      }
      if (fire) onChange?.(api.value);
      return api;
    },
  };
  list.forEach((t, i) => {
    if (t.tagName === "BUTTON") t.type = "button";
    t.addEventListener("click", () => api.set(val(t), true));
    t.addEventListener("keydown", (e) => {
      const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
      if (n == null) return;
      e.preventDefault(); const next = list[(n + list.length) % list.length]; next.focus(); api.set(val(next), true);
    });
  });
  return api.set(api.value);
}

/**
 * On this page: fills a .bb-toc with a link to each section heading (unless it already has links) and marks the
 * section being read with aria-current as the page scrolls. The marked link stays in view in a list that scrolls, and
 * a link hides while its section does.
 *   toc(document.querySelector(".bb-toc"), { headings: "main h2[id]", offset: 56 });
 */
export function toc(el, { headings = "main h2[id]", root = document, offset = 0, scroller } = {}) {
  let list = el.querySelector("ul, ol");
  if (!list) list = el.appendChild(document.createElement("ul"));
  if (!list.querySelector("a[href]")) {
    list.innerHTML = [...root.querySelectorAll(headings)].map((h) =>
      `<li><a href="#${esc(h.id)}">${esc(h.dataset.toc || h.textContent.trim())}</a></li>`).join("");
  }
  const here = (url) => url.split("#")[0];
  const links = [...list.querySelectorAll('a[href*="#"]')].filter((a) => a.hash && here(a.href) === here(location.href));
  const target = (a) => document.getElementById(decodeURIComponent(a.hash.slice(1)));
  const page = document.documentElement;
  let current = null, picked = null, frame = 0;
  links.forEach((a) => a.removeAttribute("aria-current"));
  const mark = () => {
    frame = 0;
    const height = scroller ? scroller.clientHeight : innerHeight, top = scroller ? scroller.getBoundingClientRect().top : 0;
    // A section counts as reached once its top passes the reading line, or gets to where a jump to it stops.
    const line = Math.max(offset + Math.min(160, height * 0.25), (parseFloat(getComputedStyle(scroller ?? page).scrollPaddingTop) || 0) + 2);
    const shown = [];
    for (const a of links) {
      const t = target(a), drawn = !!t?.getClientRects().length && t.checkVisibility?.() !== false, fold = t?.closest("details:not([open])");
      const li = a.closest("li") ?? a, hide = !drawn && !fold?.getClientRects().length; // a jump opens a closed <details>
      if (li.hidden !== hide) li.hidden = hide;
      if (drawn) shown.push({ a, y: t.getBoundingClientRect().top - top });
    }
    // The lowest of the sections reached, wherever its link is in the list. Sections side by side share a top: the one
    // the reader jumped to, or the first. At the very end, sections too short to reach the line count too.
    const lowest = (set) => { const y = Math.max(...set.map((s) => s.y)); return set.filter((s) => s.y > y - 4); };
    let on = lowest(shown.filter((s) => s.y <= line));
    const y = scroller ? scroller.scrollTop : scrollY, below = shown.filter((s) => s.y > line);
    if (below.length && y > 0 && y + height >= (scroller ?? page).scrollHeight - 2) on = below.some((s) => s.a === picked) ? below : lowest(below);
    on = (on.find((s) => s.a === picked) ?? on[0])?.a ?? null;
    if (on === current) return;
    current?.removeAttribute("aria-current");
    on?.setAttribute("aria-current", "true");
    current = on;
    if (on) for (const box of [list, el]) {
      const a = on.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (box.scrollWidth > box.clientWidth && (a.left < b.left + 32 || a.right > b.right - 32)) box.scrollLeft += a.left - b.left - 40;
      if (box.scrollHeight > box.clientHeight && (a.top < b.top || a.bottom > b.bottom)) box.scrollTop += a.top - b.top - box.clientHeight / 3;
    }
    else for (const box of [list, el]) box.scrollLeft = box.scrollTop = 0; // above the first section: back to the first links
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(mark); };
  const jump = () => { picked = links.find((a) => a.hash === location.hash) ?? null; queue(); };
  const from = scroller ?? window, grown = new ResizeObserver(queue); // sections shown, hidden or drawn later
  from.addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  addEventListener("hashchange", jump);
  grown.observe(document.body);
  picked = links.find((a) => a.hash === location.hash) ?? null;
  mark();
  return {
    update: mark, get current() { return current?.hash.slice(1) ?? null; },
    destroy() { from.removeEventListener("scroll", queue); removeEventListener("resize", queue); removeEventListener("hashchange", jump); grown.disconnect(); },
  };
}

/**
 * A remembered page preference as a .bb-seg: renders the options into el, sets attr on <html> (removed for the
 * first option, the default look), keeps the choice in localStorage under key and calls onChange(value) after a pick.
 *   prefToggle(el, { key: "bluebonnet-density", attr: "data-density", label: "Density",
 *                    options: [["comfortable", "Comfortable"], ["compact", "Compact"]] });
 */
export function prefToggle(el, { key, attr, options, label, fallback = options[0][0], onChange } = {}) {
  const root = document.documentElement, values = options.map((o) => o[0]);
  let saved = fallback;
  try { saved = localStorage.getItem(key) || fallback; } catch (_) { /* storage blocked */ }
  if (!values.includes(saved)) saved = values.includes(fallback) ? fallback : values[0];
  const apply = (v) => (v === values[0] ? root.removeAttribute(attr) : root.setAttribute(attr, v));
  el.classList.add("bb-seg");
  if (label && !el.getAttribute("aria-label")) el.setAttribute("aria-label", label);
  if (!el.querySelector("button[data-value]")) el.innerHTML = options.map(([v, l]) => `<button type="button" data-value="${esc(v)}">${esc(l)}</button>`).join("");
  apply(saved);
  return segmented(el, {
    value: saved,
    onChange: (v) => { apply(v); try { localStorage.setItem(key, v); } catch (_) { /* storage blocked */ } onChange?.(v); },
  });
}

/**
 * Auto / Light / Dark switch: prefToggle on data-theme (removed for Auto), and onChange(theme) also runs when the
 * system theme flips while on Auto, so canvas or SVG drawn with resolved colors can redraw. Call it early, before
 * drawing, to avoid a flash, or draw the switch with bluebonnet-theme.js while the page parses.
 *   themeToggle(document.getElementById("theme"), { key: "tx-isd-theme", onChange: renderAll });
 */
export function themeToggle(el, { key = "bb-theme", onChange, fallback = el.dataset.bbThemeDefault || "auto" } = {}) {
  el.setAttribute("data-bb-theme-wired", ""); // bluebonnet-theme.js stops handling the buttons itself
  const seg = prefToggle(el, { key, attr: "data-theme", label: "Color theme", fallback, onChange,
    options: [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (seg.value === "auto") onChange?.("auto"); });
  return seg;
}

/**
 * Wire a .bb-seg of buttons: one pressed at a time, arrow keys move between them.
 * Returns { value, set(value) }. Each button needs data-value.
 */
export function segmented(root, { onChange, value } = {}) {
  const btns = [...root.querySelectorAll("button[data-value]")];
  if (!root.getAttribute("role")) root.setAttribute("role", "group");
  const api = {
    value: value ?? (btns.find((b) => b.getAttribute("aria-pressed") === "true") || btns[0])?.dataset.value,
    set(v, fire = false) {
      api.value = v;
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === v)));
      if (fire && onChange) onChange(v);
    },
  };
  btns.forEach((b, i) => {
    b.type = "button";
    b.addEventListener("click", () => api.set(b.dataset.value, true));
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault(); const n = btns[(i + d + btns.length) % btns.length]; n.focus(); api.set(n.dataset.value, true);
    });
  });
  api.set(api.value);
  return api;
}

/**
 * A from–to year range on one track. Builds the markup inside root (a .bb-range).
 *   yearRange(el, { min: 2000, max: 2025, from: 2010, to: 2025, label: "Years", onChange: ([a, b]) => … })
 * play: true adds a play button that slides the range a step at a time to max, keeping its width (a single
 * year when from equals to), every interval ms. From the end it starts over at min. Moving either thumb, or
 * pressing the button again, stops it. The returned api also has play(), stop() and playing.
 */
export function yearRange(root, { min, max, from = min, to = max, step = 1, label = "Years", onChange, play = false, interval = 700 } = {}) {
  root.classList.add("bb-range");
  root.classList.toggle("bb-range--play", !!play);
  root.innerHTML = `<output class="bb-range__out" aria-live="polite"></output><div class="bb-range__track"><span class="bb-range__fill"></span>
    <input class="bb-slider" type="range" min="${min}" max="${max}" step="${step}" value="${from}" aria-label="${esc(label)}, from">
    <input class="bb-slider" type="range" min="${min}" max="${max}" step="${step}" value="${to}" aria-label="${esc(label)}, to"></div>` +
    (play ? `<button type="button" class="bb-btn bb-btn--sm bb-range__play" aria-label="Play through the years"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="bb-range__icon-play" d="M4 2.5v11l9-5.5z"/><path class="bb-range__icon-pause" d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg></button>` : "");
  const [a, b] = root.querySelectorAll("input"), out = root.querySelector("output"), track = root.querySelector(".bb-range__track");
  const btn = root.querySelector(".bb-range__play");
  const sync = (moved) => {
    if (+a.value > +b.value) { if (moved === a) b.value = a.value; else a.value = b.value; }
    const span = max - min || 1;
    track.style.setProperty("--from", (a.value - min) / span);
    track.style.setProperty("--to", (b.value - min) / span);
    out.textContent = a.value === b.value ? a.value : a.value + dash + b.value;
  };
  let timer = null;
  const emit = () => onChange?.([+a.value, +b.value]);
  const stop = () => {
    if (!timer) return;
    clearInterval(timer); timer = null;
    root.classList.remove("is-playing"); out.setAttribute("aria-live", "polite");
    btn?.setAttribute("aria-label", "Play through the years");
  };
  const tick = () => {
    if (+b.value + step > max) return stop();
    a.value = +a.value + step; b.value = +b.value + step; sync(); emit();
    if (+b.value + step > max) stop();
  };
  const start = () => {
    if (timer || max - min < step) return;
    if (+b.value + step > max) { const w = +b.value - +a.value; a.value = min; b.value = min + w; sync(); emit(); }
    root.classList.add("is-playing"); out.setAttribute("aria-live", "off");  // don't read out every step
    btn?.setAttribute("aria-label", "Pause");
    timer = setInterval(tick, interval);
  };
  const fire = (e) => { stop(); sync(e.target); emit(); };
  a.addEventListener("input", fire); b.addEventListener("input", fire);
  btn?.addEventListener("click", () => (timer ? stop() : start()));
  sync();
  return {
    get: () => [+a.value, +b.value], set([x, y]) { a.value = x; b.value = y; sync(); },
    play: start, stop, get playing() { return !!timer; },
  };
}

// The address as the page was opened. A page that keeps its view after the # may rewrite it before anchors() runs.
const OPENED_AT = typeof location === "undefined" ? "" : location.hash;
const decoded = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
/** The section named after the #: "#results", or the at in "#year=2024&at=results". */
const sectionIn = (hash) => (hash.includes("=") ? new URLSearchParams(hash.slice(1)).get("at") : decoded(hash.slice(1))) || "";

/**
 * Give every heading, figure and table in a report a link to itself: a small icon after its title. A click puts the link
 * in the address and copies it.
 *   anchors();
 * Each one's own id is used, or its .bb-table-wrap's; one with none gets an id made from its title, which changes when the
 * title does, so write ids for links people will keep. Titles and tables a script redraws get their link back.
 * When the settings of the page live after the # (urlState with hash: true), the link keeps them: #year=2024&at=results.
 */
export function anchors(root = document.querySelector(".bb-report") || document.body, {
  select = "h2, h3, h4, figure, .bb-chart, table", skip = "dialog, [data-no-anchor]", label = "Copy link to", done = "Link copied",
} = {}) {
  const live = document.createElement("span"); live.className = "bb-sr-only"; live.setAttribute("role", "status"); document.body.append(live);
  const FIGURE = "figure, .bb-chart";
  const text = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const hrefOf = (id) => {
    const at = encodeURIComponent(id);
    if (!location.hash.includes("=")) return "#" + at;
    const q = new URLSearchParams(location.hash.slice(1)); q.delete("at");
    return `#${q}&at=${at}`;
  };
  // Where the icon goes: after the heading, the figure's title, the table's caption or its first column head.
  const spot = (el) =>
    el.matches("table") ? el.caption || el.tHead?.querySelector("tr:last-child > th")
      : el.matches(FIGURE) ? el.querySelector(".bb-chart__title, figcaption, .bb-chart__note") : el;
  const idOf = (el, title) => {
    if (el.id) return el.id;
    const box = el.parentElement;
    if (box?.id && (el.matches("table") ? box.matches(".bb-table-wrap") || box.children.length === 1 : box.matches("section") && box.firstElementChild === el)) return box.id;
    const base = title.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60);
    if (!base) return "";
    let id = base, n = 2;
    while (document.getElementById(id)) id = `${base}-${n++}`;
    return (el.id = id);
  };
  const add = () => {
    for (const el of root.querySelectorAll(select)) {
      if (el.closest(skip)) continue;
      // A figure's title and data table belong to the figure's link.
      const figure = el.parentElement?.closest(FIGURE);
      if (figure && root.contains(figure) && figure.matches(select)) continue;
      const at = spot(el);
      if (!at || at.querySelector(".bb-anchor")) continue;
      const title = text(at), bare = at.matches("th");
      if (!title && !bare) continue;
      const id = idOf(el, bare ? "" : title);
      if (!id) continue;
      const a = document.createElement("a");
      a.className = "bb-anchor"; a.href = hrefOf(id); a.dataset.id = id;
      a.setAttribute("aria-label", `${label} ${bare ? "this table" : `“${title}”`}`);
      at.append(a);
      document.getElementById(id)?.classList.add("bb-anchored");
    }
  };
  add();
  const watch = new MutationObserver(add);
  watch.observe(root, { childList: true, subtree: true });

  // Nothing moves for a reader who has already started scrolling.
  let moved = false;
  const stay = () => { moved = true; };
  const go = (id) => {
    const el = id && document.getElementById(id);
    if (!el) return false;
    for (let d = el.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
    el.scrollIntoView({ block: "start", behavior: "instant" });
    return true;
  };
  const stops = ["wheel", "touchstart", "pointerdown", "keydown"];
  const opened = sectionIn(OPENED_AT);
  const arrive = () => {
    if (moved || !go(opened)) return;
    if (sectionIn(location.hash) !== opened) history.replaceState(history.state, "", hrefOf(opened));
  };
  if (opened) {
    stops.forEach((s) => addEventListener(s, stay, { once: true, passive: true, capture: true }));
    arrive();
    // Again once late charts, tables and fonts have their height.
    const settle = () => { arrive(); document.fonts?.ready.then(() => requestAnimationFrame(arrive)); };
    if (document.readyState === "complete") settle(); else addEventListener("load", settle, { once: true });
  }
  const onHash = () => go(sectionIn(location.hash));

  // The settings may have changed since the link was drawn: bring it up to date before it is opened, dragged or copied.
  const freshen = (e) => { const a = e.target.closest?.(".bb-anchor"); if (a) a.href = hrefOf(a.dataset.id); };
  let timer;
  const onClick = async (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.("a[href^='#']");
    if (!a) return;
    if (!a.matches(".bb-anchor")) {
      // The page's own jump links: a plain one would wipe the settings out of the address.
      const id = sectionIn(a.getAttribute("href"));
      if (!location.hash.includes("=") || a.getAttribute("href").includes("=") || !document.getElementById(id)) return;
      e.preventDefault();
      history.pushState(history.state, "", hrefOf(id));
      go(id);
      return;
    }
    if (!root.contains(a)) return;
    e.preventDefault(); e.stopPropagation();
    a.href = hrefOf(a.dataset.id);
    history.replaceState(history.state, "", a.href);
    const copied = await copyText(a.href);
    root.querySelectorAll(".bb-anchor[data-done]").forEach((x) => x.removeAttribute("data-done"));
    if (!copied) return;
    a.dataset.done = done; live.textContent = done;
    clearTimeout(timer);
    timer = setTimeout(() => { a.removeAttribute("data-done"); live.textContent = ""; }, 1500);
  };
  root.addEventListener("pointerover", freshen);
  root.addEventListener("focusin", freshen);
  document.addEventListener("click", onClick, true);
  addEventListener("hashchange", onHash);
  return {
    destroy() {
      watch.disconnect(); live.remove(); clearTimeout(timer);
      root.querySelectorAll(".bb-anchor").forEach((a) => a.remove());
      root.removeEventListener("pointerover", freshen); root.removeEventListener("focusin", freshen);
      document.removeEventListener("click", onClick, true); removeEventListener("hashchange", onHash);
      stops.forEach((s) => removeEventListener(s, stay, { capture: true }));
    },
  };
}

/**
 * Number footnote markers by the source they point to. Markup:
 *   <sup class="bb-fn"><a href="#src-bls"></a></sup> … <ol class="bb-sources"><li id="src-bls">…</li></ol>
 * Each marker gets the number of its source in the list and an id; each source gets a back link
 * to its first marker.
 */
export function footnotes(root = document) {
  const seen = new Map();
  root.querySelectorAll(".bb-fn a[href^='#']").forEach((a, i) => {
    const target = root.querySelector(a.getAttribute("href"));
    if (!target || !target.parentElement) return;
    const n = [...target.parentElement.children].indexOf(target) + 1;
    a.textContent = n; a.id ||= `ref-${i + 1}`;
    a.setAttribute("aria-label", `Source ${n}`);
    if (!seen.has(target)) seen.set(target, a.id);
  });
  seen.forEach((refId, li) => {
    if (li.querySelector(".bb-sources__back")) return;
    li.insertAdjacentHTML("beforeend", ` <a class="bb-sources__back" href="#${refId}" aria-label="Back to text">↩</a>`);
  });
}

/** Open every <details> before printing (methods, data tables) and close them again after. */
export function printReady(root = document) {
  let opened = [];
  addEventListener("beforeprint", () => {
    opened = [...root.querySelectorAll("details:not([open])")];
    opened.forEach((d) => (d.open = true));
  });
  addEventListener("afterprint", () => { opened.forEach((d) => (d.open = false)); opened = []; });
}

/**
 * A floating tip for hand-drawn SVG charts, styled by .bb-tip. Returns { show(html, x, y), showFor(el, html), hide() }.
 * x/y are viewport coordinates (event.clientX/Y); the tip flips to stay on screen. showFor() places it under a
 * focused element, for keyboard users.
 */
export function floatingTip({ offset = 14, margin = 8 } = {}) {
  const el = document.createElement("div");
  el.className = "bb-tip"; el.hidden = true; el.setAttribute("role", "status");
  document.body.append(el);
  // yAbove: where to flip to when there's no room below (showFor passes the element's top, so the tip doesn't cover it)
  const place = (x, y, yAbove = y) => {
    el.style.left = el.style.top = "0px"; // measure at full width, not squeezed against the edge where it last was
    const r = el.getBoundingClientRect();
    let left = x + offset, top = y + offset;
    if (left + r.width > innerWidth - margin) left = x - r.width - offset;
    if (top + r.height > innerHeight - margin) top = yAbove - r.height - offset;
    el.style.left = `${Math.max(margin, left)}px`; el.style.top = `${Math.max(margin, top)}px`;
  };
  let target = null; // the element showFor() was given, while its tip is up
  const show = (html, x, y, yAbove = y) => { target = null; el.innerHTML = html; el.hidden = false; place(x, y, yAbove); };
  const placeFor = (b) => place(b.left + b.width / 2, b.bottom, b.top);
  const showFor = (node, html) => { target = node; el.innerHTML = html; el.hidden = false; placeFor(node.getBoundingClientRect()); };
  // follow the pointer without re-rendering what's in the tip
  const move = (x, y, yAbove = y) => { if (!el.hidden) place(x, y, yAbove); };
  const hide = () => { target = null; el.hidden = true; };
  // Tabbing to a mark can scroll the page, so a tip on the focused mark moves with it. Any other tip goes away.
  addEventListener("scroll", () => {
    const b = target && target === document.activeElement ? target.getBoundingClientRect() : null;
    if (b && b.bottom > 0 && b.top < innerHeight) placeFor(b); else hide();
  }, { passive: true });
  return { el, show, showFor, move, hide };
}

/**
 * One label–value line in a tip, the label left and the value right in bold: tipRow("Wind", "31%", { color: "var(--chart-2)" }).
 * color puts a swatch before the label; total: true rules a line above it (a total, or the start of a second group).
 * label and value are HTML.
 */
export function tipRow(label, value, { color, total = false } = {}) {
  const sw = color ? `<i class="bb-tip__swatch" style="--bb-swatch:${esc(color)}"></i>` : "";
  return `<p class="bb-tip__kv${total ? " bb-tip__kv--total" : ""}"><span>${sw}${label}</span><b>${value ?? "–"}</b></p>`;
}

/**
 * The inside of a .bb-tip, for floatingTip().show(), basemap({ tip }) or heatStrip({ tip }). sub is a line under
 * the value (what it counts); rows are label–value pairs, lines plain lines, note a muted line at the end:
 *   tipHTML({ title: "Llano County", value: "+1.8°F",
 *             rows: [["2016–2025", "66.1°F"], { label: "Total", value: "12 GW", total: true }],
 *             lines: ["Peak Mar 27"], note: "Click to chart this county" })
 * title is bold, value large, rows go through tipRow() ([label, value, color] or { label, value, color, total }),
 * lines are muted sentences and note is the italic line at the end. Every part is optional; all are HTML.
 */
export function tipHTML({ title, value, sub, rows = [], lines = [], note } = {}) {
  const row = (r) => (Array.isArray(r) ? tipRow(r[0], r[1], { color: r[2] }) : tipRow(r.label, r.value, r));
  return (title != null && title !== "" ? `<p class="bb-tip__title">${title}</p>` : "") +
    (value != null && value !== "" ? `<p class="bb-tip__value">${value}</p>` : "") +
    (sub ? `<p class="bb-tip__row">${sub}</p>` : "") +
    rows.filter(Boolean).map(row).join("") +
    lines.filter((l) => l != null && l !== "").map((l) => `<p class="bb-tip__row">${l}</p>`).join("") +
    (note ? `<p class="bb-tip__note">${note}</p>` : "");
}

const ALERT_ICON = {
  info: "M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4.2a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2ZM11.2 14H8.8v-1.4h.6V10h-.6V8.8h1.8v3.8h.6Z",
  warning: "M10 2.2 1.6 17h16.8ZM10.9 14.6H9.1v-1.8h1.8Zm0-3H9.1V7.4h1.8Z",
  danger: "M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm.9 12.6H9.1v-1.8h1.8Zm0-3.2H9.1V5.6h1.8Z",
  success: "M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm-1.2 11.4L5.6 10.2l1.3-1.3 1.9 1.9 4.3-4.3 1.3 1.3Z",
};
/**
 * A .bb-alert with its icon: alertHTML({ tone: "warning", title: "Short year", body: "FY2021 covers 9 months." }).
 * tone: info, warning, danger, success (an icon each), or any other .bb-alert modifier (no icon). role defaults to
 * "note" ("alert" for danger, so screen readers announce it); className adds classes. title and body are HTML.
 */
export function alertHTML({ tone = "info", title, body = "", role = tone === "danger" ? "alert" : "note", className = "" } = {}) {
  const icon = ALERT_ICON[tone] ? `<svg class="bb-alert__icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="${ALERT_ICON[tone]}"/></svg>` : "";
  return `<div class="bb-alert bb-alert--${tone}${className ? " " + className : ""}" role="${role}">${icon}<div>${title ? `<p class="bb-alert__title">${title}</p>` : ""}<div class="bb-alert__body">${body}</div></div></div>`;
}

/**
 * One .bb-stat: a figure with its comparison. label and unit are text; value, compare and delta.text are HTML.
 *   statHTML({ label: "In the queue", value: fmt.num(466), unit: "GW", compare: "<b>5.3×</b> the record peak" })
 *   statHTML({ label: "Gas", value: "94", unit: "GW", focus: true, delta: { dir: "up", text: "6.3× since Nov 2023" },
 *              spark: sparkline(values, { label }) })
 *   statHTML({ label: "Signed", value: "120", meter: { v: 0.26, ref: 0.45 }, compare: "<b>26%</b> of the queue" })
 * delta.dir "up" or "down" adds the arrow and the words for screen readers; delta.tone "success" or "danger" colors
 * it. spark is sparkline() markup, drawn in the focus color on a focus stat. note is a muted line under it all.
 */
export function statHTML({ label, value, unit, compare, delta, meter, spark, note, focus = false } = {}) {
  const arrow = delta?.dir === "up" ? '<span aria-hidden="true">▲</span><span class="bb-sr-only">Up </span>'
    : delta?.dir === "down" ? '<span aria-hidden="true">▼</span><span class="bb-sr-only">Down </span>' : "";
  return `<div class="bb-stat${focus ? " is-focus" : ""}">` +
    `<p class="bb-stat__label">${esc(label)}</p>` +
    `<p class="bb-stat__value">${value ?? "–"}${unit ? `<span class="bb-stat__unit">${esc(unit)}</span>` : ""}</p>` +
    (meter ? `<span class="bb-stat__meter" style="--v:${+meter.v || 0}${meter.ref != null ? `; --ref:${+meter.ref}` : ""}" aria-hidden="true"></span>` : "") +
    (delta ? `<span class="bb-stat__delta${delta.tone ? ` bb-stat__delta--${delta.tone}` : ""}">${arrow}${delta.text ?? ""}</span>` : "") +
    (compare ? `<p class="bb-stat__compare">${compare}</p>` : "") +
    (spark ? `<span class="bb-stat__spark"${focus ? ' style="color:var(--chart-focus)"' : ""}>${spark}</span>` : "") +
    (note ? `<p class="bb-stat__note">${note}</p>` : "") +
    "</div>";
}
/** A row of stats in el (adds .bb-stats). Falsy tiles are skipped. Returns el. */
export function stats(el, tiles) {
  el.classList.add("bb-stats");
  el.innerHTML = tiles.filter(Boolean).map(statHTML).join("");
  return el;
}

/**
 * A .bb-facts grid of figures (a map panel's summary), as HTML. Each item is [label, value] or
 * { label, value, note, swatch, shape }: label, value and note are HTML; swatch puts a .bb-dot in that color
 * before the label (shape "square", "diamond", "ring"; default square).
 *   factsHTML([["Capacity", "4.2 GW"], { label: "Solar", value: "1.1 GW", swatch: "var(--chart-1)" }])
 */
export function factsHTML(items, { className = "" } = {}) {
  const dotHTML = (it) => (it.swatch ? `<i class="bb-dot bb-dot--${it.shape ?? "square"}" style="--bb-swatch:${esc(it.swatch)}"></i>` : "");
  return `<dl class="bb-facts${className ? " " + className : ""}">` + items.filter(Boolean).map((it) => {
    const o = Array.isArray(it) ? { label: it[0], value: it[1] } : it;
    return `<div><dt>${dotHTML(o)}${o.label}</dt><dd>${o.value ?? dash}</dd>${o.note ? `<dd class="bb-facts__note">${o.note}</dd>` : ""}</div>`;
  }).join("") + "</dl>";
}

/**
 * A .bb-kv list of label–value pairs, as HTML. Each item is [label, value] or { label, value, sub, cls, key, data }:
 * label and value are HTML, sub a .bb-subline under the label, cls classes on the value. With interactive, rows
 * that have a key become buttons (data-key, tab stop, role=button) for kvList()'s onPick; data adds data-* attributes.
 *   kvHTML([["Students", "1,204"], { label: "Margin", value: "−4%", cls: "bb-neg" }], { title: "FY2024", ruled: true })
 */
export function kvHTML(items, { title, ruled = false, interactive = false, className = "" } = {}) {
  const rows = items.filter(Boolean).map((it) => {
    const o = Array.isArray(it) ? { label: it[0], value: it[1] } : it;
    const data = Object.entries(o.data ?? {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join("");
    const btn = interactive && o.key != null ? ` data-key="${esc(o.key)}" tabindex="0" role="button"` : "";
    return `<div${btn}${data}><dt>${o.label}${o.sub ? `<span class="bb-subline">${o.sub}</span>` : ""}</dt><dd${o.cls ? ` class="${esc(o.cls)}"` : ""}>${o.value ?? "–"}</dd></div>`;
  }).join("");
  const cls = ["bb-kv", ruled && "bb-kv--ruled", interactive && "bb-kv--interactive", className].filter(Boolean).join(" ");
  return `${title ? `<p class="bb-kv__title">${title}</p>` : ""}<dl class="${cls}">${rows}</dl>`;
}
/**
 * kvHTML() into el, and with onPick, rows with a key answer click, Enter and Space: onPick(key, item).
 * The listeners are set once on el, so call it again to redraw. Returns el.
 */
const kvPicks = new WeakMap();
export function kvList(el, items, { onPick, ...opts } = {}) {
  const list = items.filter(Boolean);
  el.innerHTML = kvHTML(list, { interactive: !!onPick, ...opts });
  if (onPick) {
    const first = !kvPicks.has(el);
    kvPicks.set(el, { onPick, list });
    if (first) {
      const act = (e) => {
        const row = e.target.closest("[data-key]");
        if (!row || !el.contains(row)) return;
        if (e.type === "keydown") { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); }
        const st = kvPicks.get(el), key = row.dataset.key;
        st.onPick(key, st.list.find((it) => !Array.isArray(it) && String(it.key) === key));
      };
      el.addEventListener("click", act);
      el.addEventListener("keydown", act);
    }
  }
  return el;
}

/**
 * A token's computed value, for libraries that can't read var(): cssVar("--ink") → "rgb(…)" or "#1b2a3a".
 * Read it again after a theme change (onThemeChange). el defaults to <html>.
 */
export function cssVar(name, el = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name.startsWith("--") ? name : "--" + name).trim();
}

/**
 * Numbers that open their source. Every element matching selector (default [data-src]) under root, now and
 * whenever the page renders more, gets .bb-src and a tab stop. Hover or focus shows a preview in a floating tip;
 * click or Enter opens a dialog with the links. lookup(el) returns the source for an element, or null:
 *   { title: "Audited financial statements", lines: ["Parkland Health.", "PDF page 41, line “Property tax”."],
 *     links: [{ href: "https://…", label: "Audited statements FY2024, page 41" }] }
 *   sourceCells((el) => SOURCES[el.dataset.src]);
 * Clicks are caught before the page's own handlers, so a sourced cell in a .bb-table--rows row opens its source
 * rather than the row. Returns { open(el), hide() }.
 */
export function sourceCells(lookup, { root = document, selector = "[data-src]", note = "Click the number (or press Enter) for the source links.", closeLabel = "Close" } = {}) {
  const tip = floatingTip();
  const tipId = `bb-src-tip-${Math.random().toString(36).slice(2, 8)}`;
  tip.el.id = tipId; tip.el.setAttribute("role", "tooltip");
  const dlg = document.createElement("dialog");
  dlg.className = "bb-dialog bb-src-dialog";
  dlg.setAttribute("aria-labelledby", tipId + "-title");
  dlg.innerHTML = `<div class="bb-dialog__head"><h2 class="bb-dialog__title" id="${tipId}-title"></h2></div><div class="bb-dialog__body"></div>` +
    `<form method="dialog" class="bb-dialog__foot"><button class="bb-btn bb-btn--secondary">${esc(closeLabel)}</button></form>`;
  document.body.append(dlg);
  const mark = () => root.querySelectorAll(selector).forEach((el) => {
    if (!el.classList.contains("bb-src")) el.classList.add("bb-src");
    if (!el.hasAttribute("tabindex")) el.tabIndex = 0;
  });
  mark();
  new MutationObserver(mark).observe(root === document ? document.documentElement : root, { childList: true, subtree: true });
  const find = (t) => t?.closest?.(selector);
  let popFor = null, skipFocus = false;
  const show = (el) => {
    const s = lookup(el);
    if (!s) return;
    popFor = el;
    tip.showFor(el, `<p class="bb-tip__title">${esc(s.title)}</p>${(s.lines || []).map((l) => `<p class="bb-tip__row">${esc(l)}</p>`).join("")}` +
      (note ? `<p class="bb-tip__note">${esc(note)}</p>` : ""));
    el.setAttribute("aria-describedby", tipId);
  };
  const hide = () => { tip.hide(); popFor?.removeAttribute("aria-describedby"); popFor = null; };
  const open = (el) => {
    const s = lookup(el);
    if (!s) return;
    hide();
    dlg.querySelector(".bb-dialog__title").textContent = s.title;
    dlg.querySelector(".bb-dialog__body").innerHTML = (s.lines || []).map((l) => `<p>${esc(l)}</p>`).join("") +
      ((s.links || []).length ? `<ul>${s.links.map((l) => `<li><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join("")}</ul>` : "");
    skipFocus = true; // focus comes back to the cell when the dialog closes: don't pop the preview over it again
    dlg.showModal();
  };
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // a click on the backdrop
  // The tip hides itself on scroll; a focused cell keeps it (tabbing to a cell off screen scrolls the page).
  addEventListener("scroll", () => { if (popFor && popFor === document.activeElement) show(popFor); }, { passive: true });
  root.addEventListener("mouseover", (e) => { const el = find(e.target); if (el) show(el); });
  root.addEventListener("mouseout", (e) => { if (find(e.target)) hide(); });
  root.addEventListener("focusin", (e) => {
    if (dlg.open) return; // focus moving inside the dialog
    const el = find(e.target);
    if (el && !skipFocus) show(el); else hide();
    skipFocus = false;
  });
  root.addEventListener("click", (e) => { const el = find(e.target); if (el) { e.stopPropagation(); open(el); } }, true);
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hide();
    const el = find(e.target);
    if ((e.key === "Enter" || e.key === " ") && el && e.target === el) { e.stopPropagation(); e.preventDefault(); open(el); }
  }, true);
  return { open, hide };
}

/**
 * Keyboard access for .bb-table--rows: rows under root (except .is-gap) get tabindex="0", now and whenever the
 * page re-renders them, and Enter or Space on a focused row clicks it, so the page's click handler serves both.
 * Call it once per page; classic scripts can load it with import().
 *   clickableRows(document);
 */
export function clickableRows(root = document) {
  const sel = ".bb-table--rows tbody tr:not(.is-gap, .is-total, .bb-group, [tabindex])";
  const mark = () => root.querySelectorAll(sel).forEach((tr) => { tr.tabIndex = 0; });
  mark();
  new MutationObserver(mark).observe(root === document ? document.documentElement : root, { childList: true, subtree: true });
  root.addEventListener("keydown", (e) => {
    const tr = e.target;
    if ((e.key !== "Enter" && e.key !== " ") || !tr.matches?.(".bb-table--rows tbody tr")) return;
    e.preventDefault();
    // A pick often re-renders the table: put the focus back on the new copy of the row, found by its
    // first data-* attribute (data-id, data-fips…), inside the same .bb-table-wrap (or the table's parent).
    const host = tr.closest(".bb-table-wrap") || tr.closest("table")?.parentElement;
    const [k, v] = Object.entries(tr.dataset)[0] || [];
    tr.click();
    if (!host || k == null) return;
    requestAnimationFrame(() => {
      if (tr.isConnected) return;
      [...host.querySelectorAll("tbody tr")].find((r) => r.dataset[k] === v)?.focus({ preventScroll: true });
    });
  });
}

/**
 * A heat strip: rows of colored cells, one per period (a year, a month), sharing one time axis. Use it for
 * a long run of one measure split a few ways (the whole year and each season, each month), where a line
 * chart would be a tangle. Builds the markup inside el (a .bb-heatstrip) and re-renders on each call.
 *   heatStrip(el, {
 *     start: 1895, ticks: [1900, 1950, 2000],                       // values[0] is 1895
 *     rows: [{ key: "year", label: "Whole year", values, size: "lg" }, { key: "summer", label: "Summer", values }],
 *     color: (v, row) => ramp.color(v - row.base),                  // null leaves the cell empty
 *     tip: (row, i) => `<p class="bb-tip__title">${row.label} ${1895 + i}</p>…`,
 *     selected: "summer", onSelect: (key) => view.set({ season: key }), label: "Texas temperature by season, 1895–2025",
 *   });
 * Row labels are buttons when onSelect is given (aria-pressed on the selected row), so the strip doubles as
 * a picker. Rows take size "lg" (a taller summary row) and gap: true (space above). Cells aren't keyboard
 * stops: give the same values in a table or a chart.
 */
export function heatStrip(el, { rows = [], start = 0, ticks = [], color = () => null, tip, selected, onSelect, label = "" } = {}) {
  const n = Math.max(0, ...rows.map((r) => r.values.length));
  el.classList.add("bb-heatstrip");
  el.innerHTML = `<div class="bb-heatstrip__rows" role="group" aria-label="${esc(label)}">${rows.map((r) => {
    const cls = `bb-heatstrip__row${r.size === "lg" ? " bb-heatstrip__row--lg" : ""}${r.gap ? " bb-heatstrip__row--gap" : ""}`;
    const on = r.key === selected;
    const head = onSelect
      ? `<button type="button" class="bb-heatstrip__label${on ? " is-on" : ""}" data-key="${esc(r.key)}" aria-pressed="${on}">${esc(r.label)}</button>`
      : `<span class="bb-heatstrip__label">${esc(r.label)}</span>`;
    const cells = r.values.map((v, i) => { const c = v == null ? null : color(v, r, i); return c ? `<rect x="${i}" y="0" width="1.04" height="1" fill="${c}"/>` : ""; }).join("");
    return `<div class="${cls}">${head}<svg class="bb-heatstrip__cells" data-key="${esc(r.key)}" viewBox="0 0 ${n} 1" preserveAspectRatio="none" aria-hidden="true">${cells}${on ? `<rect class="bb-heatstrip__sel" width="${n}" height="1"/>` : ""}</svg></div>`;
  }).join("")}</div>
  <div class="bb-heatstrip__axis" aria-hidden="true">${ticks.map((t) => `<span style="left:${((t - start + 0.5) / n) * 100}%">${esc(String(t))}</span>`).join("")}</div>`;
  const state = el._bbHeat || (el._bbHeat = {});
  Object.assign(state, { rows: Object.fromEntries(rows.map((r) => [r.key, r])), n, tip, onSelect });
  if (!state.wired) {
    state.wired = true;
    const ft = floatingTip();
    el.addEventListener("pointermove", (e) => {
      const svg = e.target.closest(".bb-heatstrip__cells");
      if (!svg || !state.tip) return ft.hide();
      const box = svg.getBoundingClientRect(), i = Math.floor(((e.clientX - box.left) / box.width) * state.n);
      const html = i >= 0 && i < state.n ? state.tip(state.rows[svg.dataset.key], i) : "";
      html ? ft.show(html, e.clientX, e.clientY) : ft.hide();
    });
    el.addEventListener("pointerleave", () => ft.hide());
    el.addEventListener("click", (e) => { const b = e.target.closest("button[data-key]"); if (b) state.onSelect?.(b.dataset.key); });
  }
  return el;
}

let comboboxCount = 0;
/**
 * A search field with its own suggestion list, styled by .bb-combobox. Use it instead of a <datalist>, which
 * many browsers never show. Wraps the input in a .bb-combobox if it isn't in one, and adds the list and a
 * clear (×) button when the markup lacks them. Returns { value, set(item), clear(), open(), close(), input, list }.
 *   const pick = combobox(input, { items: counties, label: (c) => c.name, meta: (c) => fmt.compact(c.pop) + " people",
 *                                  onPick: (c) => show(c), onClear: () => show(null) });
 *   pick.set(county);  // show a choice made elsewhere (a table row, the URL) without calling onPick
 * Matching ignores case: labels that start with the query come first, then labels that contain it, each in the
 * order of items, with the matched part bolded. With the field empty, or still showing the current choice, focus
 * lists `defaults` (the first `limit` items). Up/down move, Enter picks, Escape closes the list and then leaves
 * the field; Enter on an empty field clears the choice. Leaving the field puts the current choice's label back.
 * items and defaults may be arrays or functions that return one. normalize(query) runs on the lowercased query
 * (strip " county", say). meta(item) is plain text shown at the right of each suggestion.
 */
export function combobox(input, { items = [], label = String, meta, onPick, onClear, limit = 10, defaults, normalize = (q) => q,
  empty = "No matches", clearLabel = "Clear", clearable = true } = {}) {
  const all = () => (typeof items === "function" ? items() : items);
  const dflt = () => (typeof defaults === "function" ? defaults() : defaults ?? all()).slice(0, limit);
  const L = (it) => String(label(it));
  let box = input.closest(".bb-combobox");
  if (!box) { box = document.createElement("div"); box.className = "bb-combobox"; input.before(box); box.append(input); }
  const id = input.id || (input.id = `bb-combobox-${++comboboxCount}`);
  let list = box.querySelector(".bb-combobox__list");
  if (!list) { list = document.createElement("ul"); list.className = "bb-combobox__list"; list.hidden = true; box.append(list); }
  let clearBtn = box.querySelector(".bb-combobox__clear");
  if (!clearBtn) {
    clearBtn = Object.assign(document.createElement("button"), { className: "bb-combobox__clear", textContent: "×", title: clearLabel });
    clearBtn.setAttribute("aria-label", clearLabel); list.before(clearBtn);
  }
  clearBtn.type = "button";
  if (!clearable) clearBtn.hidden = true; // something is always picked: nothing to clear
  list.id ||= `${id}-list`;
  list.setAttribute("role", "listbox");
  const lab = input.labels?.[0];
  if (lab && !list.hasAttribute("aria-label") && !list.hasAttribute("aria-labelledby")) { lab.id ||= `${id}-label`; list.setAttribute("aria-labelledby", lab.id); }
  for (const [k, v] of Object.entries({ role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": list.id, autocomplete: "off", spellcheck: "false" })) input.setAttribute(k, v);

  let current = null, matches = [], active = -1;
  const query = () => normalize(input.value.trim().toLowerCase());
  const showsCurrent = (q) => !q || (current != null && q === L(current).toLowerCase());
  const highlight = () => {
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === active)));
    if (active >= 0) { input.setAttribute("aria-activedescendant", `${list.id}-${active}`); list.children[active]?.scrollIntoView({ block: "nearest" }); }
    else input.removeAttribute("aria-activedescendant");
  };
  const draw = (q) => {
    list.innerHTML = matches.map((it, i) => {
      const text = L(it), at = q ? text.toLowerCase().indexOf(q) : -1;
      const name = at < 0 ? esc(text) : esc(text.slice(0, at)) + `<mark>${esc(text.slice(at, at + q.length))}</mark>` + esc(text.slice(at + q.length));
      const m = meta ? meta(it) : null;
      return `<li role="option" id="${list.id}-${i}" data-i="${i}" aria-selected="false"><span>${name}</span>${m == null || m === "" ? "" : `<span class="bb-combobox__meta">${esc(m)}</span>`}</li>`;
    }).join("") || `<li role="option" aria-disabled="true" aria-selected="false"><span class="bb-combobox__meta">${esc(empty)}</span></li>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    highlight();
  };
  const open = () => {
    const q = query();
    if (showsCurrent(q)) { matches = dflt(); active = -1; draw(""); return; }
    const starts = [], has = [];
    for (const it of all()) { const s = L(it).toLowerCase(); if (s.startsWith(q)) starts.push(it); else if (s.includes(q)) has.push(it); }
    matches = [...starts, ...has].slice(0, limit);
    active = matches.length ? 0 : -1;
    draw(q);
  };
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };
  const restore = () => { input.value = current == null ? "" : L(current); };
  const api = {
    input, list,
    get value() { return current; },
    /** Show item (or null) as the choice without calling onPick or onClear. */
    set(it) { current = it ?? null; restore(); clearBtn.hidden = !clearable || current == null; },
    /** Clear the choice and call onClear. */
    clear() { close(); api.set(null); onClear?.(); },
    open, close,
  };
  const pick = (it) => { close(); api.set(it); onPick?.(it); input.blur(); };

  input.addEventListener("input", open);
  input.addEventListener("focus", () => { input.select(); open(); });
  input.addEventListener("blur", () => { close(); restore(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const down = e.key === "ArrowDown";
      if (list.hidden) open();
      if (!matches.length) return;
      active = active < 0 ? (down ? 0 : matches.length - 1) : (active + (down ? 1 : -1) + matches.length) % matches.length;
      highlight();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const q = query();
      if (!list.hidden && matches[active]) return pick(matches[active]);
      if (!q) { if (current != null) { api.clear(); input.blur(); } return; }
      const exact = all().find((it) => L(it).toLowerCase() === q);
      if (exact) pick(exact);
      else if (showsCurrent(q)) { close(); input.blur(); }
    } else if (e.key === "Escape") {
      if (!list.hidden) { e.preventDefault(); close(); restore(); } else input.blur();
    }
  });
  list.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus in the field
  list.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) pick(matches[+li.dataset.i]); });
  clearBtn.addEventListener("click", () => api.clear());
  api.set(null);
  return api;
}

const PLAYER_SKIP = "input, select, textarea, [contenteditable], .bb-seg, [role=radiogroup], [role=slider], [role=listbox], [role=combobox], [role=menu], [role=tablist]";
const mmss = (s) => { s = Math.max(0, Math.floor(s + 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/**
 * Playback for a .bb-player: one clock (seconds) runs the whole explainer, and every frame is drawn from it by
 * render(t, scene, info), so seeking, scrubbing and chapters just move the clock. The player fills in the time,
 * the scrub and its ticks, the chapter list (aria-current), the caption (kicker, title, line or timed cues) and
 * wires play/pause/replay, prev/next, mute, captions and speed buttons, Space (or K) and the arrow keys.
 *   const p = player(document.querySelector(".bb-player"), {
 *     scenes: [{ title: "The first blue", length: 48, caption: "…", audio: "audio/1.mp3" }, …],
 *     render: (t, scene, info) => draw(t, scene),   // t: seconds into the scene
 *   });
 * A scene has a title, a length (seconds) or a start (seconds on the timeline), and a caption: caption (text),
 * html, or cues [{ start, text }] (seconds into the scene) for a line that follows the narration. Optional:
 * chapter (its label in the chapter list, default title), audio (a clip that starts with the scene) and settle
 * (seconds into the scene where its move ends: paused or stepped to, the clock still runs there).
 * Narration: a clip per scene, or one clip for the whole timeline (options.audio, a URL or an <audio>). While a
 * clip plays it drives the clock (re-synced when they drift apart), and holds a scene until it has finished
 * talking; past its end the clock runs alone. Where the clip can't be put at the clock's place (a server
 * without range requests), it stays quiet until the next clip and the clock runs alone. A clip that fails to
 * load turns narration off and calls onAudioError.
 * Buttons are found by data-bb-player="play | prev | next | mute | captions | rate" inside the player. In the
 * play and mute buttons, [data-bb-icon="play | pause | replay"] and [data-bb-icon="sound | muted"] icons are
 * swapped with the hidden attribute, and a [data-bb-label] child gets the state ("Pause", "Unmute"); without
 * one, aria-label does. With a .bb-player__start button, the stage shows the poster time until the first play.
 * Reduced motion: no autoplay, and a settle move jumps to its end; info.reduced tells render.
 */
export function player(root, {
  scenes = [], render = () => {}, audio = null, duration,
  chapters = root.nextElementSibling?.matches(".bb-player__chapters") ? root.nextElementSibling : root.querySelector(".bb-player__chapters"),
  kicker = (scene, k, n) => `Chapter ${k + 1} of ${n}`, numbers = "time", idle = "", poster = 0,
  autoplay = false, step = "scene", restartAfter = null, chapterPlays = true, keys = "document",
  rates = [1, 1.25, 1.5, 0.75], drift = 0.25, onScene, onEnd, onAudioError,
} = {}) {
  const q = (s) => root.querySelector(s), btn = (n) => q(`[data-bb-player="${n}"]`);
  const startBtn = q(".bb-player__start"), timeEl = q(".bb-player__time"), scrub = q(".bb-player__scrub input"), ticksEl = q(".bb-player__ticks");
  const captionEl = q(".bb-player__caption"), kickerEl = q(".bb-player__kicker"), titleEl = q(".bb-player__title"), lineEl = q(".bb-player__line");
  const playBtn = btn("play"), prevBtn = btn("prev"), nextBtn = btn("next"), muteBtn = btn("mute"), ccBtn = btn("captions"), rateBtn = btn("rate");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const main = typeof audio === "string" ? Object.assign(new Audio(audio), { preload: "auto" }) : audio;
  const clips = new Map(); // src → <audio>, one per scene clip, made when needed (and one scene ahead)
  let TL = [], total = 0, time = 0, k = -1, playing = false, started = !startBtn, raf = 0, last = 0, until = -1;
  let rate = rates[0] ?? 1, muted = false, voice = true, cur = null, synced = false, scrubbing = false, wasPlaying = false, lineKey = null;

  const icons = (b, on) => b?.querySelectorAll("[data-bb-icon]").forEach((i) => i.toggleAttribute("hidden", i.dataset.bbIcon !== on));
  const label = (b, text) => { if (!b) return; const l = b.querySelector("[data-bb-label]"); if (l) l.textContent = text; else b.setAttribute("aria-label", text); };
  function playState(s) {
    label(playBtn, s);
    icons(playBtn, s === "Replay" && !playBtn?.querySelector('[data-bb-icon="replay"]') ? "play" : s.toLowerCase());
  }

  function build(list) {
    let at = 0;
    TL = list.map((scene) => { const start = scene.start ?? at; at = start + (scene.length ?? 0); return { scene, start }; });
    TL.forEach((e, i) => { const end = TL[i + 1]?.start ?? (e.scene.length != null ? e.start + e.scene.length : duration ?? e.start); e.length = end - e.start; });
    const lastE = TL[TL.length - 1];
    total = Math.max(duration ?? 0, lastE ? lastE.start + lastE.length : 0);
    if (lastE) lastE.length = total - lastE.start;
    if (scrub) { scrub.min = 0; scrub.max = total.toFixed(2); scrub.step = "0.01"; }
    if (ticksEl) ticksEl.innerHTML = TL.slice(1).map((e) => `<i style="left: ${((100 * e.start) / (total || 1)).toFixed(2)}%"></i>`).join("");
    if (chapters) {
      chapters.innerHTML = TL.map((e, i) => `<li><button type="button" data-k="${i}" aria-current="false"><span class="bb-player__n">${numbers === "index" ? i + 1 : mmss(e.start)}</span>${esc(e.scene.chapter ?? e.scene.title)}</button></li>`).join("");
    }
  }
  const sceneAt = (t) => { let i = 0; while (i < TL.length - 1 && TL[i + 1].start <= t + 1e-6) i++; return i; };

  function enter(i) {
    k = i; lineKey = null;
    const s = TL[i].scene;
    if (kickerEl && kicker) kickerEl.textContent = kicker(s, i, TL.length);
    if (titleEl) titleEl.textContent = s.title ?? "";
    chapters?.querySelectorAll("button[data-k]").forEach((b) => b.setAttribute("aria-current", String(+b.dataset.k === i)));
    if (step === "scene") {
      if (prevBtn) prevBtn.disabled = i === 0 && restartAfter == null;
      if (nextBtn) nextBtn.disabled = i === TL.length - 1;
    }
    clipAt(i); clipAt(i + 1); // start loading this scene's clip and the next
    onScene?.(s, i);
  }

  function caption(local) {
    const s = TL[k].scene;
    let text = "", html = null;
    if (!started) text = idle;
    else if (s.cues) { for (const c of s.cues) if (local >= c.start - 0.05) text = c.text; }
    else if (s.html != null) html = s.html;
    else text = s.caption ?? "";
    const key = html != null ? "h" + html : "t" + text;
    if (key === lineKey || !lineEl) return;
    lineKey = key;
    if (html != null) lineEl.innerHTML = html; else lineEl.textContent = text || "\u00a0";
  }

  // draw the explainer at t on the clock
  function show(t, cause) {
    if (!TL.length) return;
    time = Math.max(0, Math.min(total, t));
    const i = sceneAt(time);
    if (i !== k || cause === "jump") enter(i);
    const e = TL[k], local = time - e.start;
    const pt = started ? time : Math.max(0, Math.min(total, poster)), pi = started ? k : sceneAt(pt), pe = TL[pi];
    render(pt - pe.start, pe.scene, { index: pi, start: pe.start, length: pe.length, time: pt, total, playing, started, reduced: motion.matches, cause });
    caption(local);
    if (timeEl) timeEl.textContent = `${mmss(time)} / ${mmss(total)}`;
    if (scrub) {
      if (!scrubbing) scrub.value = time.toFixed(2);
      scrub.setAttribute("aria-valuetext", `${mmss(time)} of ${mmss(total)}, ${e.scene.chapter ?? e.scene.title ?? ""}`);
    }
  }
  function begin() {
    if (startBtn) startBtn.hidden = true; // also after a replay shows it again (onEnd)
    if (started) return;
    started = true;
    lineKey = null;
  }

  // ---------- narration ----------
  function clip(src) {
    if (typeof src !== "string") return src;
    let el = clips.get(src);
    if (!el) {
      el = Object.assign(new Audio(), { preload: "auto", src });
      el.addEventListener("error", () => failed(el.error));
      clips.set(src, el);
    }
    return el;
  }
  function clipAt(i) {
    if (!voice || !TL[i]) return null;
    if (main) return { el: main, at: 0, scene: false };
    const src = TL[i].scene.audio;
    return src ? { el: clip(src), at: TL[i].start, scene: true } : null;
  }
  const canSeek = (el, s) => { const r = el.seekable; for (let i = 0; i < r.length; i++) if (r.start(i) <= s && s <= r.end(i)) return true; return false; };
  // put the narration where the clock is
  function sync() {
    const c = k >= 0 ? clipAt(k) : null;
    for (const el of clips.values()) if (el !== c?.el) el.pause();
    cur = c; synced = false;
    if (!c) return;
    const el = c.el, s = time - c.at;
    if (!playing || (el.duration && s >= el.duration - 0.05)) { el.pause(); return; } // past its end the clock runs alone
    if (Math.abs(el.currentTime - s) >= 0.3) {
      if (s < 0.3) { try { el.currentTime = s; } catch (e) {} }
      else if (el.readyState < 1) { el.pause(); el.addEventListener("loadedmetadata", () => { if (cur?.el === el) sync(); }, { once: true }); return; }
      else if (canSeek(el, s)) { try { el.currentTime = s; } catch (e) {} }
      else { el.pause(); return; } // the server can't seek inside the clip: the clock runs alone
    }
    synced = true;
    el.muted = muted; el.playbackRate = rate;
    if (el.paused) el.play().catch((e) => {
      if (e?.name === "AbortError") return;                                // a newer seek or clip took over
      if (e?.name === "NotAllowedError") { if (playing) pause(); return; } // the browser blocked sound before a click
      failed(e);
    });
  }
  function hush() { for (const el of clips.values()) el.pause(); main?.pause(); cur = null; synced = false; }
  function failed(err) {
    if (!voice) return;
    voice = false; hush();
    onAudioError?.(err);
  }
  main?.addEventListener("error", () => failed(main.error));

  // ---------- clock ----------
  function tick(now) {
    raf = 0;
    if (!playing && time >= until) return;
    let nt = time + (Math.min(1000, Math.max(0, now - last)) / 1000) * (playing ? rate : 1); // a long gap (hidden tab) counts as 1 s
    last = now;
    if (!playing) nt = Math.min(nt, until);
    else if (cur && synced && !cur.el.paused && !cur.el.ended) {
      const vt = cur.at + cur.el.currentTime;
      if (Math.abs(vt - nt) > drift) nt = vt;                                   // follow the narration if it drifts or stalls
      if (cur.scene) nt = Math.min(nt, TL[k].start + TL[k].length - 0.001);    // and don't leave the scene while it is still talking
    }
    if (playing && nt >= total) { show(total, "tick"); pause("Replay", false); onEnd?.(); return; }
    const was = k;
    show(nt, "tick");
    if (k !== was) sync();
    raf = requestAnimationFrame(tick);
  }
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  // paused, the clock still runs to the end of the scene's move (its settle time)
  function settle() {
    const e = TL[k], s = e?.scene.settle;
    if (s == null) return;
    until = e.start + Math.min(s + 1e-6, e.length); // a hair past, so render sees t >= settle
    if (time >= until) return;
    if (motion.matches) show(until, "tick"); else run();
  }

  function play() {
    if (!TL.length) return;
    const fresh = !started;
    begin();
    if (time >= total - 0.05) { k = -1; show(0, "seek"); } else if (fresh) show(time, "tick");
    playing = true; until = -1;
    playState("Pause");
    sync();
    run();
  }
  function pause(state = "Play", finish = true) {
    playing = false;
    cancelAnimationFrame(raf); raf = 0;
    hush();
    playState(state);
    if (finish) settle();
  }
  // a seek the reader asked for: the picture, then the narration, follow it
  function seek(t) { begin(); until = -1; show(t, "seek"); sync(); }
  function go(i) {
    if (!TL.length) return;
    begin();
    show(TL[Math.max(0, Math.min(TL.length - 1, i))].start, "jump");
    sync();
    if (!playing) settle();
  }
  function prev() {
    if (step !== "scene") return seek(time - step);
    const back = restartAfter != null && time - TL[k].start > restartAfter;
    if (back || k > 0) go(back ? k : k - 1);
    else if (restartAfter != null) go(0);
  }
  function next() {
    if (step !== "scene") return seek(time + step);
    if (k < TL.length - 1) go(k + 1);
  }
  const toggle = () => (playing ? pause() : play());

  // ---------- controls ----------
  startBtn?.addEventListener("click", play);
  playBtn?.addEventListener("click", toggle);
  prevBtn?.addEventListener("click", prev);
  nextBtn?.addEventListener("click", next);
  chapters?.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]");
    if (!b) return;
    go(+b.dataset.k);
    if (chapterPlays && !playing) play();
  });
  if (scrub) {
    // dragging the scrub pauses, then picks up again where it was let go
    scrub.addEventListener("pointerdown", () => { scrubbing = true; wasPlaying = playing; until = -1; if (playing) pause("Play", false); });
    scrub.addEventListener("input", () => seek(+scrub.value));
    const end = () => { if (!scrubbing) return; scrubbing = false; if (wasPlaying) play(); };
    scrub.addEventListener("pointerup", end);
    scrub.addEventListener("change", end);
  }
  function setMuted(m) {
    muted = !!m;
    for (const el of clips.values()) el.muted = muted;
    if (main) main.muted = muted;
    if (muteBtn) { muteBtn.setAttribute("aria-pressed", String(muted)); icons(muteBtn, muted ? "muted" : "sound"); label(muteBtn, muted ? "Unmute" : "Mute"); }
  }
  muteBtn?.addEventListener("click", () => setMuted(!muted));
  ccBtn?.addEventListener("click", () => {
    const on = ccBtn.getAttribute("aria-pressed") === "false";
    ccBtn.setAttribute("aria-pressed", String(on));
    captionEl?.classList.toggle("is-off", !on);
  });
  function setRate(r) {
    rate = r;
    if (cur) cur.el.playbackRate = r;
    if (rateBtn) rateBtn.textContent = `${r}×`;
  }
  rateBtn?.addEventListener("click", () => setRate(rates[(rates.indexOf(rate) + 1) % rates.length]));

  const onKey = (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !TL.length) return;
    const t = e.target;
    if (t.closest?.(PLAYER_SKIP)) return; // fields, sliders and segmented controls keep their keys
    if (e.key === " " || e.key === "k") {
      if (e.key === " " && t.closest?.("button, a, summary")) return; // Space presses the focused button
      e.preventDefault(); toggle();
    } else if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  };
  const keyTarget = keys === "document" ? document : keys === "player" ? root : null;
  keyTarget?.addEventListener("keydown", onKey);

  build(scenes);
  playState("Play");
  if (muteBtn) setMuted(muteBtn.getAttribute("aria-pressed") === "true");
  if (ccBtn) captionEl?.classList.toggle("is-off", ccBtn.getAttribute("aria-pressed") === "false");
  show(0, "seek");
  if (autoplay && !motion.matches) play(); else if (started) settle(); // under a start button the clock waits for it

  return {
    play, pause: () => pause(), toggle, seek, go, prev, next, setRate, setMuted,
    /** Redraw at the current time, after a resize or a theme change. */
    draw: () => show(time, "draw"),
    /**
     * Swap in new scenes (another season, narration on or off). keep: true stays at the same point in the
     * current scene; false starts over.
     */
    setScenes(list, { keep = true } = {}) {
      const i = Math.max(0, k), o = TL[i] ? time - TL[i].start : 0;
      build(list);
      k = -1;
      const j = Math.min(i, TL.length - 1);
      show(keep && TL[j] ? TL[j].start + Math.min(o, Math.max(0, TL[j].length - 0.001)) : 0, "seek");
      sync();
      if (!playing) settle();
    },
    /** Narration on or off; off, the clock runs alone. */
    set audio(on) { voice = !!on; if (voice) sync(); else hush(); },
    get audio() { return voice; },
    get time() { return time; },
    get total() { return total; },
    get index() { return k; },
    get playing() { return playing; },
    get started() { return started; },
    get scenes() { return TL.map((e) => ({ ...e })); },
    destroy() { pause("Play", false); keyTarget?.removeEventListener("keydown", onKey); },
  };
}
