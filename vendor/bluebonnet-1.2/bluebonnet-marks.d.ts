// Types for bluebonnet-marks.js: mounting, axes, tooltips, annotations, recipes and figure tools for
// TanStack Charts. Marks, scales and definitions are TanStack's own objects, typed loosely here.

import type { ColorMap } from "./bluebonnet-charts";

type Mark = unknown;
type Definition = unknown;
type Key<R> = string | ((row: R) => unknown);
/** An axis: what `valueAxis()`, `yearAxis()` and `slots()` return, or one you write. */
export interface Scale {
  /** A TanStack scale, `scaleLog()` or `scaleSqrt()`. */
  scale: unknown;
  /** Round the ends of the axis. */
  nice?: boolean;
  /** Draw grid lines. */
  grid?: boolean;
  /** TanStack axis options: `{ label, ticks: { values, count, format } }`, or false for no axis. */
  axis?: unknown;
}
type AxisArg = Scale | ((ctx: { width: number; height: number }) => Scale);

// ---------- mounting ----------

/** Draw a chart in an element (or the element with that id), replacing the one already there. Call it again on every redraw.
 *  Pass null to clear it. The definition may be a function of the element's width; it is then built again when the width
 *  changes by more than 40px. */
export declare function chart(el: HTMLElement | string, definition: Definition | ((width: number) => Definition) | null, opts?: {
  /** Pixels, or a function of the width. Left out, the element's own height (`--bb-plot-h` on a `.bb-chart__plot`), then 300. */
  height?: number | ((width: number) => number);
  /** What a screen reader calls the chart. Left out, the element's `data-label`. */
  label?: string;
  /** Prefix for the ids inside the chart. Left out, the element's id. */
  id?: string;
  /** Called with the row behind a mark when a reader clicks it, or presses Enter or Space on it. */
  onPick?: (datum: any, point: unknown) => void;
  [option: string]: unknown;
}): { destroy(): void } | null;

// ---------- axes and tooltips ----------

/** A number axis with grid lines. Without `domain` it runs to the data, rounded. */
export declare function valueAxis(opts?: {
  /** The measure and its unit, written along the axis. */
  label?: string;
  /** Tick text: `(v) => fmt.tick(v)`. */
  format?: (v: number) => string;
  /** About this many ticks. */
  count?: number;
  /** Exactly these ticks. */
  values?: number[];
  /** Fixed ends: [0, 100]. */
  domain?: [number, number];
  /** Round the ends out to a tick. A number rounds to about that many ticks. Default true. */
  nice?: boolean | number;
  /** Grid lines. Default true. */
  grid?: boolean;
}): Scale;
/** Whole years for ticks, on multiples of the step. Without `step` it picks 1, 2, 5, 10, 20, 25, 50 or 100, whichever fits. */
export declare function yearTicks(from: number, to: number, opts?: {
  /** Years between ticks. */
  step?: number;
  /** The plot's width in pixels, to fit the labels to. */
  width?: number;
  /** Pixels each label needs. Default 44. */
  every?: number;
  /** The most labels when no width is given. Default 8. */
  max?: number;
}): number[];
/** A year axis for lines and areas, with a number (2024, or 2024.25 from `monthPos()`) on x. */
export declare function yearAxis(from: number, to: number, opts?: {
  /** Years of space at each end. Default 0. */
  pad?: number;
  /** Exactly these ticks. */
  values?: number[];
  /** Years between ticks. */
  step?: number;
  /** The plot's width in pixels, to fit the labels to. */
  width?: number;
  /** Pixels each label needs. Default 44. */
  every?: number;
  /** Text along the axis. Years rarely need it. */
  label?: string;
  /** Tick text. Left out, the whole year. */
  format?: (v: number) => string;
}): Scale;
/** A month as a part of a year, so each January sits on a whole number of a `yearAxis()`: `monthPos("2024-03")` is 2024.1667. */
export declare function monthPos(month: string): number;

export type TipRow = [string, string | number | null | undefined, string?] | { label: string; value: string | number; color?: string } | string;
/** A one-line tooltip. `format` gets the row under the pointer and returns text. Extra options go to TanStack's tooltip. */
export declare function tipText<D = any>(format: (d: D, point: unknown) => string, opts?: Record<string, unknown>): unknown;
/** A tooltip with a title and rows. `content` gets the row under the pointer and every point at that x, and returns `{ title, rows }`, or null for no tooltip. A row is `[label, value, color]`, `{ label, value, color }`, or a string for a note. Null rows are left out. */
export declare function tipRows<D = any>(content: (d: D, points: unknown[]) => { title?: string; rows?: Array<TipRow | null | undefined | false> } | null | undefined, opts?: Record<string, unknown>): unknown;

// ---------- annotations (each returns marks to spread into marks: [...]) ----------

/** A dashed line at a value, for an average, a target or a threshold. The label draws only when `at` is given. */
export declare function refLine(value: number, opts?: {
  /** "y" is a level line, "x" an upright one. Default "y". */
  axis?: "x" | "y";
  /** What the line is. */
  label?: string;
  /** Where the label sits along the line, in the other axis's units. */
  at?: unknown;
  /** Which end of the label sits there. Default "start". */
  anchor?: "start" | "middle" | "end";
  /** Pixels to move the label right. Default 4. */
  dx?: number;
  /** Pixels to move the label down. Default -6. */
  dy?: number;
  /** A solid ink line with a bold label, for the month or year the reader picked. Default false. */
  strong?: boolean;
}): Mark[];
/** Shading behind a period or a range. Give it the other axis's ends, so it fills the plot. */
export declare function span(from: unknown, to: unknown, opts?: {
  /** "x" shades from left to right between two dates, "y" between two values. Default "x". */
  axis?: "x" | "y";
  /** The y axis's [low, high]. Needed when axis is "x". */
  y?: [unknown, unknown];
  /** The x axis's [low, high]. Needed when axis is "y". */
  x?: [unknown, unknown];
  /** What the period is. */
  label?: string;
  /** Where the label sits on the other axis. Left out, the top of an x span or the left of a y span. */
  labelAt?: unknown;
  /** The shading. Default `var(--chart-band)`. */
  fill?: string;
}): Mark[];
/** A ring on one point and a note beside it. With `labelX` and `labelY` the note sits there, tied to the point by a thin line. */
export declare function callout<R>(datum: R, opts?: {
  /** The row's x: a key or a function. */
  x?: string | ((row: R) => unknown);
  /** The row's y: a key or a function. */
  y?: string | ((row: R) => unknown);
  /** The note. */
  text?: string;
  /** Pixels from the point to the note. Default 10. */
  dx?: number;
  /** Pixels down from the point. Default -10. */
  dy?: number;
  /** Which end of the note sits there. Default "start". */
  anchor?: "start" | "middle" | "end";
  /** Where to put the note, in x units. */
  labelX?: unknown;
  /** Where to put the note, in y units. */
  labelY?: unknown;
}): Mark[];
/** A name at the end of each line, moved apart so close finishes don't overprint. Rows run in x order within each series. Give the chart a right margin. */
export declare function endLabels<R>(rows: R[], opts?: {
  /** The x key or function, as in the line. */
  x?: string | ((row: R) => unknown);
  /** The y key or function, as in the line. */
  y?: string | ((row: R) => unknown);
  /** The series key or function. */
  z?: string | ((row: R) => unknown);
  /** Label text. Left out, the series name. */
  format?: (row: R) => string;
  /** The series to set in bold ink. The others go muted. */
  focus?: string | string[];
  /** The least distance between labels, in y units. Left out, 6% of the axis. */
  gap?: number;
  /** The y axis's [low, high], for working out `gap` when `rows` are only some of the lines. */
  domain?: [number, number];
  /** Pixels from the line's end. Default 8. */
  dx?: number;
  /** "end" with a negative `dx` puts the labels left of the point. Default "start". */
  anchor?: "start" | "end";
  /** Text size in pixels. Default 12. */
  fontSize?: number;
}): Mark[];
/** A solid line at zero, for values that go negative. Put it before the data so the data draws over it. */
export declare function zeroLine(opts?: {
  /** "y" for upright bars and lines, "x" for bars that run sideways. Default "y". */
  axis?: "x" | "y";
}): Mark[];
/** A line that breaks where a value is missing, with a dashed bridge over the break. Other options go to TanStack's `lineY`. */
export declare function gapLine<R>(rows: R[], opts?: {
  /** The x key. */
  x?: string;
  /** The y key. */
  y?: string;
  /** The series key. */
  z?: string;
  /** A key with a number to measure gaps by, when x is text. Left out, x. */
  at?: string;
  /** A jump longer than this is a gap. Default 1. */
  step?: number;
  /** Dash across the gap. false leaves it empty. Default true. */
  bridge?: boolean;
  /** The bridge's dash pattern. Default "5 4". */
  strokeDasharray?: string;
  /** The mark's id. */
  id?: string;
  [option: string]: unknown;
}): Mark[];
/** A line with a dot on each point, for a second measure over bars, a projection, or (with `line: false`) one marked point. */
export declare function pointLine<R>(rows: R[], opts?: {
  /** The x key. */
  x?: string;
  /** The y key or function. */
  y?: string | ((d: R) => number);
  /** A key with a number to measure gaps by, when x is text. Left out, x. */
  at?: string;
  /** The line's color. Default `var(--ink)`. */
  stroke?: string;
  /** Pixels. Default 2. */
  strokeWidth?: number;
  /** The dots' radius, or a function of the row. 0 draws the line alone. Default 4. */
  r?: number | ((d: R) => number);
  /** The dots' color. Left out, the line's. */
  fill?: string;
  /** A dash pattern such as `dash.projected`. A dashed line runs straight through gaps. */
  dash?: string;
  /** Dash across gaps in a solid line. Default false. */
  bridge?: boolean;
  /** false draws only the dots. Default true. */
  line?: boolean;
  /** The mark's id. */
  id?: string;
}): Mark[];
/** A category axis that keeps a place for every name in `domain`, even one with no data. Other options, such as `axis`, are passed along. */
export declare function slots(domain: string[], opts?: {
  /** Space between bands, as a share of a band. Default 0.25. */
  padding?: number;
  /** Points instead of bands, for a line over categories. Default false. */
  point?: boolean;
  [option: string]: unknown;
}): Scale;
/** Where to stop a y axis when one value towers over the rest: just above the second largest. Returns null when no value does. */
export declare function capAbove(values: number[], opts?: {
  /** The largest value must be this many times the next. Default 2.5. */
  ratio?: number;
  /** Space above the second largest. Default 1.15. */
  headroom?: number;
  /** Round the cap up to a multiple of this. Left out, half a power of ten. */
  round?: number;
}): number | null;
/** A triangle and the value for each point past a capped axis. Give the chart `clip: true` and an axis that ends at the cap. */
export declare function offScale<R>(rows: R[], opts?: {
  /** The x key or function. */
  x?: string | ((row: R) => unknown);
  /** The y key or function. */
  y?: string | ((row: R) => unknown);
  /** Where the axis stops, from `capAbove()`. null draws nothing. */
  cap?: number | null;
  /** The triangle's color, or a function of the row. Default `var(--ink)`. */
  color?: string | ((row: R) => string);
  /** Label text from the row. Left out, the value. */
  format?: (row: R) => string;
  /** Past this share of the width the label goes on the left. Default 0.6. */
  flipAt?: number;
  /** Pixels between the triangle and its label. Default 8. */
  dx?: number;
  /** Text size in pixels. Default 12. */
  fontSize?: number;
}): Mark[];
/** Numbered dots over points, for notes listed under the chart with `chartNotes()`. */
export declare function noteBadges<R>(notes: R[], opts?: {
  /** The note's x: a key or a function. */
  x?: string | ((note: R) => unknown);
  /** The note's y: a key or a function. */
  y?: string | ((note: R) => unknown);
  /** The key with its number. Default "n". */
  n?: string | ((note: R) => unknown);
  /** The plot's height, fixed margins and y domain, so badges sit above their points and stay inside. Left out, they sit on the points. */
  plot?: { height: number; margin: { top: number; bottom: number }; domain: [number, number] };
  /** Pixels above the point, with `plot`. Default 16. */
  lift?: number;
  /** The color behind the chart, for the ring and the number. Default `var(--surface)`. */
  ground?: string;
}): Mark[];
/** Shading between a low and a high value, for a range you can't pin down. Draw the middle line over it. */
export declare function uncertainty<R>(rows: R[], opts?: {
  /** The x key. */
  x?: string;
  /** The key with the low end. */
  low?: string;
  /** The key with the high end. */
  high?: string;
  /** A series key, for one band per series. */
  z?: string;
  /** The band's color. Default `var(--chart-1)`. */
  fill?: string;
  /** How strong it is, 0 to 1. Default 0.12. */
  opacity?: number;
}): Mark[];
/** A striped fill for estimated bars and areas. Returns `url(#…)`; pass it as `fill`. The first argument is the color of the stripes, chart-1 if left out. */
export declare function hatch(color?: string, id?: string): string;

// ---------- recipes (each returns a chart definition for chart()) ----------

/** Marks, or a function of the plot size for marks that need it (badges, labels placed in pixels). */
export type MarkArg = Mark | Mark[] | ((size: { width: number; height: number }) => Mark | Mark[]);
/** Options every recipe takes, besides its own. Anything not listed goes to TanStack's `defineChart`. */
export interface RecipeOptions {
  /** The tooltip, from `tipText()` or `tipRows()`. Left out, TanStack's own. */
  tip?: unknown;
  /** Marks under the data: `span()`, `refLine()`. */
  before?: MarkArg | MarkArg[];
  /** Marks over the data: `callout()`, `pointLine()`. */
  after?: MarkArg | MarkArg[];
  /** Pixels around the plot. Left out, measured from the labels. */
  margin?: { top?: number; right?: number; bottom?: number; left?: number };
  /** true draws the color key under the plot, inside the chart. TanStack `colorLegend()` options work too. */
  legend?: boolean | Record<string, unknown>;
  /** What the pointer picks: "nearest", "nearest-x", "nearest-y", "group-x" or "group-y". The recipe chooses one that suits it. */
  chartFocus?: string;
  /** A TanStack theme. Left out, Bluebonnet's. */
  theme?: unknown;
  /** Prefix for the marks' ids. */
  id?: string;
  [option: string]: unknown;
}
/** What `lineChart()` takes, besides the options every recipe has. */
export interface LineChartOptions<R = any> {
  /** The key on the x axis. Default "x". */
  x?: string;
  /** The key with the value. Default "y". */
  y?: string;
  /** The key that names each line. Leave it out for one line. */
  z?: string;
  /** From `categorical()`, or a `{ domain, range }` of your own. */
  color?: ColorMap;
  /** The series the chart is about: story color, with the rest in context gray (unless `color` is set). */
  focus?: string | string[];
  /** Names at the line ends: true, a function of the last row, or `endLabels()` options. Adds a right margin of 96px. */
  labels?: boolean | ((row: R) => string) | { gap?: number; format?: (row: R) => string; dx?: number; fontSize?: number };
  /** Break the line where an x is missing and dash across. Needs a number on x. Default false. */
  gaps?: boolean;
  /** A dot on every point. Use it with `gaps`, or a point with a gap on both sides can't be seen. */
  points?: boolean;
  /** An upright line at the pointer. Default false. */
  crosshair?: boolean;
  /** A series drawn on top and a pixel heavier, such as the newest year. */
  emphasis?: string | number;
  /** The color of a single line. Default `var(--chart-1)`. */
  stroke?: string;
  /** Pixels. Default 2. */
  strokeWidth?: number;
  /** The x axis, or a function of `{ width, height }` that returns one. Left out, a plain number axis. */
  xAxis?: AxisArg;
  /** The y axis, or a function of `{ width, height }`. Left out, `valueAxis()`. */
  yAxis?: AxisArg;
}
/** One line per series, over numbers, years or categories. Returns a definition for `chart()`. */
export declare function lineChart<R>(rows: R[], opts?: LineChartOptions<R> & RecipeOptions): Definition;
/** What `areaChart()` takes, besides the options every recipe has. */
export interface AreaChartOptions {
  /** The key on the x axis. Default "x". */
  x?: string;
  /** The key with the value. Default "y". */
  y?: string;
  /** The key that names each area. */
  z?: string;
  /** The stacking order, bottom first. true stacks in the order of the rows; false lets the areas overlap. Default true. */
  stack?: boolean | string[];
  /** A TanStack stack offset. */
  offset?: string;
  /** From `categorical()`, or a `{ domain, range }` of your own. */
  color?: ColorMap;
  /** How solid the areas are, 0 to 1. Default 0.88. */
  fillOpacity?: number;
  /** The thin line between areas. Default `var(--surface)`. */
  stroke?: string;
  /** Its width in pixels. Default 1. */
  strokeWidth?: number;
  /** An upright line at the pointer. Default true. */
  crosshair?: boolean;
  /** The x axis, or a function of `{ width, height }` that returns one. Left out, a plain number axis. */
  xAxis?: AxisArg;
  /** The y axis, or a function of `{ width, height }`. Left out, `valueAxis()`. */
  yAxis?: AxisArg;
}
/** Areas stacked by series. Returns a definition for `chart()`. */
export declare function areaChart<R>(rows: R[], opts?: AreaChartOptions & RecipeOptions): Definition;
/** What `barChart()` takes, besides the options every recipe has. */
export interface BarChartOptions<R = any> {
  /** The key drawn across: the category for upright bars, the value for sideways ones. Default "x". */
  x?: string;
  /** The key drawn up: the value for upright bars, the category for sideways ones. Default "y". */
  y?: string;
  /** The key that names each part of a stack or a group. */
  z?: string;
  /** Bars that run sideways. Default false. */
  horizontal?: boolean;
  /** The order of the parts, from the axis out. true uses the order of the rows. */
  stack?: boolean | string[];
  /** "diverging" stacks negative parts below zero. */
  offset?: "diverging" | string;
  /** Set the parts side by side instead: true, or the space between them. */
  group?: boolean | number;
  /** Every category, in order. Each keeps its place even with no data. Left out, the order of the rows. */
  domain?: string[];
  /** Space between bars, as a share of a bar. Default 0.25. */
  padding?: number;
  /** From `categorical()`, a `{ domain, range }` of your own, or a TanStack color scale. */
  color?: ColorMap | Record<string, unknown>;
  /** One color for every bar, or a function of the row. Use it in place of `z` and `color`. */
  fill?: string | ((row: R) => string);
  /** Rounding at the value end, in pixels. Default 2. */
  radius?: number;
  /** A line at zero, for values that go negative. Default false. */
  zero?: boolean;
  /** Values at the bar ends: a format function, or `{ format, filter, fontSize, fontWeight }` to label only some. */
  labels?: ((value: number, row: R) => string) | { format: (value: number, row: R) => string; filter?: (row: R) => boolean; fontSize?: number; fontWeight?: number };
  /** The number axis. Left out, `valueAxis()`. */
  valueAxis?: Scale;
  /** The category axis, or a function of `{ width, height }`. Left out, `slots(domain)`. */
  bandAxis?: AxisArg;
}
/** Upright or sideways bars: plain, stacked or side by side. Returns a definition for `chart()`. */
export declare function barChart<R>(rows: R[], opts?: BarChartOptions<R> & RecipeOptions): Definition;
/** Fill a `.bb-multiples` element with one titled chart per item. Returns the chart handles. */
export declare function multiples<T>(el: string | HTMLElement, items: T[], opts: {
  /** The chart for one item, from a recipe or `defineChart`. Give every item the same axes. */
  definition: (item: T, index: number) => Definition;
  /** The item's heading. Left out, the item as text. */
  title?: (item: T, index: number) => string;
  /** A line under the heading. */
  note?: (item: T, index: number) => string;
  /** true for the panel the text is about: a rule in the story color. */
  focus?: (item: T, index: number) => boolean;
  /** What a screen reader calls each chart. Left out, its title. */
  label?: (item: T, index: number) => string;
  /** Each chart's height in pixels. Default 150. */
  height?: number;
  /** Prefix for ids. Set it when a page has two sets. Default "sm". */
  id?: string;
}): unknown[];
// ---------- series-shaped data ----------

/** One series, with its values over the x values it shares with the others. */
export interface Series {
  /** What picks it out: for `focus`, and in the row `onPick` gets. */
  key?: string | number;
  /** The same as `key`, for data that calls it id. */
  id?: string | number;
  /** Its name. Left out, the key. */
  label?: string;
  /** Its color. */
  color?: string;
  /** Its values: an array in the order of `xs`, or an object keyed by x. null is a gap. */
  values: Record<string | number, number | null | undefined> | Array<number | null | undefined>;
  /** Draw the line dashed: true, or a dash pattern. `seriesLines()` only. */
  dash?: boolean | string;
  /** A shorter name for the end of a `ref` line. `seriesLines()` only. */
  short?: string;
}
export interface SeriesRow<X = any> { x: X; i: number; key: string | number; label: string; value: number | null; color?: string }
/** Turn series into one row per value, `{ x, i, key, label, value, color }`, and a color map. Use the rows for the data table and the CSV. */
export declare function seriesRows<X>(xs: X[], series: Series[]): { rows: SeriesRow<X>[]; color: { domain: string[]; range: string[] } };

/** Options `stackedColumns()` and `seriesLines()` share. */
export interface SeriesChartOptions<X> {
  /** The x the reader picked, drawn on a sunken band. */
  selected?: X | null;
  /** Text for the x labels. */
  xFormat?: (x: X) => string | number;
  /** The tooltip's title. Left out, the x label. */
  title?: (x: X) => string | number;
  /** Text for values in the tooltip. */
  format?: (v: number) => string | number;
  /** Text for the value axis. Left out, `format`. */
  axisFormat?: (v: number) => string | number;
  /** The measure and its unit, written along the value axis. */
  axisLabel?: string;
  /** About this many ticks on the value axis. Default 4. */
  count?: number;
  /** Pixels each x label needs; labels are thinned to fit. 34 for columns, 40 for lines. */
  every?: number;
  /** A tooltip of your own, in place of the one it writes. */
  tip?: unknown;
  [option: string]: unknown;
}
/** What `stackedColumns()` takes, besides the options it shares with `seriesLines()`. */
export interface StackedColumnsOptions {
  /** A total in the tooltip. Default true. */
  total?: boolean;
  /** Space between columns, as a share of a column. Default 0.25. */
  padding?: number;
  /** Rounding at the top, in pixels. Default 3. */
  radius?: number;
}
/** Stacked columns from series over shared x values, with a tooltip that lists every series and the total. Zero, negative and missing values are left out. */
export declare function stackedColumns<X>(xs: X[], series: Series[], opts?: StackedColumnsOptions & SeriesChartOptions<X>): Definition;
/** What `seriesLines()` takes, besides the options it shares with `stackedColumns()`. */
export interface SeriesLinesOptions {
  /** The key of the series the chart is about. Every other line goes thin and gray. */
  focus?: string | number;
  /** One or two more series to compare with, such as a median: dashed, then dotted. */
  ref?: Series | Series[];
  /** Fixed ends for the value axis. */
  domain?: [number, number];
  /** Fix only the low end. Left out, 0 or the lowest value. */
  min?: number;
  /** Fix only the high end. */
  max?: number;
  /** Scale to this quantile, such as 0.995, when a few lines swing far out. They run along the edge. */
  clip?: number;
  /** Dots on the lines. Without `focus`, on unless a series is dashed. */
  points?: boolean;
  /** Names at the line ends. On with `focus`, off without. */
  labels?: boolean;
  /** The least distance between end labels, in value units. Left out, 6% of the axis. */
  gap?: number;
  /** A series' name in labels and the tooltip. Left out, its label. */
  nameOf?: (s: Series) => string;
}
/** Lines from series over shared x values: a few named ones, or, with `focus`, one among many. */
export declare function seriesLines<X>(xs: X[], series: Series[], opts?: SeriesLinesOptions & SeriesChartOptions<X>): Definition;

/** A log scale, for populations, wealth and other values spread over powers of ten. Ticks fall on 1, 2 and 5. Use it as an axis's `scale`: `scaleLog().domain([1e4, 1e7])`. The domain can't reach zero. */
export declare function scaleLog(): ScaleFn;
/** A square-root scale. Use it for a dot's radius, so its area follows the value: `scaleSqrt().domain([0, top]).range([0, 20])`. */
export declare function scaleSqrt(): ScaleFn;
/** Call it with a value to get a position. */
export interface ScaleFn {
  (v: number): number | undefined;
  /** Set the lowest and highest value. */
  domain(d?: number[]): any;
  /** Set where those two land, in pixels. An axis sets this for you. */
  range(r?: number[]): any;
  /** Keep values outside the domain at its ends. */
  clamp(c?: boolean): any;
  /** Round values across the domain. */
  ticks(n?: number): number[];
  /** A copy to change on its own. */
  copy(): ScaleFn;
}

/** What `scatterChart()` takes, besides the options every recipe has. */
export interface ScatterChartOptions<R = any> {
  /** The key across. Default "x". */
  x?: string;
  /** The key up. Default "y". */
  y?: string;
  /** The key, or a function, that tells rows apart. Default "id". */
  id?: string | ((d: R) => unknown);
  /** The id of the row the chart is about: drawn on top, larger, in the story color. */
  focus?: unknown;
  /** The focus row's label. */
  label?: (d: R) => string;
  /** The dots' radius, or a function of the row. Size a dot with `scaleSqrt()`. Default 3. */
  r?: number | ((d: R) => number);
  /** The dots' color, or a function of the row. Default `var(--chart-context)`. */
  fill?: string | ((d: R) => string);
  /** The focus dot's color. Default `var(--chart-focus)`. */
  focusFill?: string;
  /** How solid the dots are, 0 to 1. Default 0.8. */
  fillOpacity?: number;
  /** A key to color dots by, with `color`. Three groups at most. */
  z?: string;
  /** Colors for `z`: from `categorical()`, or a `{ domain, range }` of your own. */
  color?: { domain: unknown[]; range: string[] };
  /** A ring around each dot. */
  stroke?: string;
  /** The ring's width in pixels. */
  strokeWidth?: number;
  /** How solid the ring is, 0 to 1. */
  strokeOpacity?: number;
  /** The x axis. Left out, a number axis with grid lines. */
  xAxis?: AxisArg;
  /** The y axis. Left out, `valueAxis()`. */
  yAxis?: AxisArg;
}
/** One dot per row, with the row the chart is about on top. Returns a definition for `chart()`. */
export declare function scatterChart<R>(rows: R[], opts?: ScatterChartOptions<R> & RecipeOptions): Definition;

/** Each row's value at two moments, joined by a line and labeled at both ends. */
export declare function slopeChart<R>(rows: R[], opts?: {
  /** The key with the row's name. Default "label". */
  label?: string;
  /** The key with the first value. Default "before". */
  before?: string;
  /** The key with the second value. Default "after". */
  after?: string;
  /** What to call the two moments. */
  names?: [string, string];
  /** The rows the chart is about. The others go gray. Without it every line is chart-1. */
  focus?: string | string[];
  /** Text for the values. */
  format?: (v: number) => string;
  /** Room for the labels on each side, in pixels. Default 150. */
  margin?: number;
}): Definition;
/** Two values per row on one line: an open dot for the first, a filled one for the second. */
export declare function dumbbellChart<R>(rows: R[], opts?: {
  /** The key with the row's name. Default "label". */
  label?: string;
  /** The key with the first value, the open dot. Default "a". */
  a?: string;
  /** The key with the second value, the filled dot. Default "b". */
  b?: string;
  /** What to call the two values. */
  names?: [string, string];
  /** The rows the chart is about: their second dot takes the story color. */
  focus?: string | string[];
  /** Text for the axis. */
  format?: (v: number) => string;
  /** Text along the axis. Left out, it says which dot is which: "2015 (open) to 2025 (filled)". */
  axisLabel?: string;
}): Definition;

// ---------- figure tools ----------

/** One column of a figure's data table or CSV. */
export interface FigureColumn<R = any> {
  /** The row's key, or a function of the row. */
  key: Key<R>;
  /** The heading. Left out, the key. */
  label?: string;
  /** Right-align it. */
  numeric?: boolean;
  /** Text for the table. The CSV keeps the raw value. */
  format?: (v: any, row: R) => string;
}
/** A picture of a TanStack figure with its number, title, note and source drawn in. For a preview or a share button of your own. */
export declare function figurePNG(figure: HTMLElement, opts?: {
  /** Pixels per CSS pixel. Default 2. */
  scale?: number;
}): Promise<Blob>;
/** The PNG and CSV buttons alone, in `.bb-chart__tools` or under the source line. Call it again to change what they download. */
export declare function figureTools<R>(figure: HTMLElement, opts?: {
  /** Rows for the CSV. Without them there is no CSV button. */
  rows?: R[];
  /** The CSV's columns. Left out, every key. */
  cols?: FigureColumn<R>[];
  /** File name, without the ending. Default "chart". */
  name?: string;
}): HTMLElement;
/** The folded data table under a figure, with PNG and CSV buttons. Call it on every redraw: it replaces the table and keeps it open if it was. */
export declare function figureData<R, C = R>(figure: HTMLElement | string, rows: R[], cols: FigureColumn<R>[], opts?: {
  /** The table's caption. */
  caption?: string;
  /** The text to click. Default "Show data table". */
  summary?: string;
  /** File name for the downloads, without the ending. Default "chart". */
  name?: string;
  /** Other rows for the CSV, such as raw values or every month. */
  csv?: C[];
  /** Columns for those rows. Left out, every key. */
  csvCols?: FigureColumn<C>[];
  /** The PNG and CSV buttons. Default true. */
  tools?: boolean;
}): HTMLDetailsElement;
