// Types for bluebonnet-marks.js: mounting, axes, tooltips, annotations, recipes and figure tools for
// TanStack Charts. Marks, scales and definitions are TanStack's own objects, typed loosely here.

import type { ColorMap } from "./bluebonnet-charts";

type Mark = unknown;
type Definition = unknown;
type Key<R> = string | ((row: R) => unknown);
export interface Scale { scale: unknown; nice?: boolean; grid?: boolean; axis?: unknown }
type AxisArg = Scale | ((ctx: { width: number; height: number }) => Scale);

// ---------- mounting ----------

/** Mount a chart into el (or the element with that id), destroying the one already there. null clears.
 *  A definition or height given as a function of el's width is rebuilt when that width changes by over 40px;
 *  every chart is mounted again once the web fonts load. */
export declare function chart(el: HTMLElement | string, definition: Definition | ((width: number) => Definition) | null, opts?: {
  /** Default: el's own height (--bb-plot-h), then 300. */
  height?: number | ((width: number) => number);
  /** aria-label; default el's data-label. */
  label?: string;
  /** idPrefix; default el.id. */
  id?: string;
  /** A click, Enter or Space on a mark, with that mark's datum. */
  onPick?: (datum: any, point: unknown) => void;
  [option: string]: unknown;
}): { destroy(): void } | null;

// ---------- axes and tooltips ----------

/** A linear value axis with grid lines. Without domain it runs to the data, rounded. */
export declare function valueAxis(opts?: { label?: string; format?: (v: number) => string; count?: number; values?: number[]; domain?: [number, number]; nice?: boolean | number; grid?: boolean }): Scale;
/** Whole-year ticks every step years (on multiples of step), or a step that fits width / every. */
export declare function yearTicks(from: number, to: number, opts?: { step?: number; width?: number; every?: number; max?: number }): number[];
/** A linear year axis from from - pad to to + pad. */
export declare function yearAxis(from: number, to: number, opts?: { pad?: number; values?: number[]; step?: number; width?: number; every?: number; label?: string; format?: (v: number) => string }): Scale;
/** "2024-03" as a fractional year. */
export declare function monthPos(month: string): number;

export type TipRow = [string, string | number | null | undefined, string?] | { label: string; value: string | number; color?: string } | string;
/** A one-line tooltip from the datum under the pointer. */
export declare function tipText<D = any>(format: (d: D, point: unknown) => string, opts?: Record<string, unknown>): unknown;
/** A title-and-rows tooltip. Return null for none; null rows are dropped; a string row is a note. */
export declare function tipRows<D = any>(content: (d: D, points: unknown[]) => { title?: string; rows?: Array<TipRow | null | undefined | false> } | null | undefined, opts?: Record<string, unknown>): unknown;

// ---------- annotations (each returns marks to spread into marks: [...]) ----------

/** A reference rule with an italic label; strong: a solid ink rule with a bold label (a focus marker). */
export declare function refLine(value: number, opts?: { axis?: "x" | "y"; label?: string; at?: unknown; anchor?: "start" | "middle" | "end"; dx?: number; dy?: number; strong?: boolean }): Mark[];
export declare function span(from: unknown, to: unknown, opts?: { axis?: "x" | "y"; x?: [unknown, unknown]; y?: [unknown, unknown]; label?: string; labelAt?: unknown; fill?: string }): Mark[];
export declare function callout<R>(datum: R, opts?: { x?: string; y?: string; text?: string; dx?: number; dy?: number; anchor?: "start" | "middle" | "end"; labelX?: unknown; labelY?: unknown }): Mark[];
export declare function endLabels<R>(rows: R[], opts?: { x?: string; y?: string; z?: string; gap?: number; domain?: [number, number]; format?: (row: R) => string; focus?: string | string[]; fontSize?: number; dx?: number; anchor?: "start" | "end" }): Mark[];
export declare function zeroLine(opts?: { axis?: "x" | "y" }): Mark[];
/** A line dashed across missing x values. */
export declare function gapLine<R>(rows: R[], opts?: { x?: string; y?: string; z?: string; at?: string; step?: number; bridge?: boolean; id?: string; strokeDasharray?: string; [option: string]: unknown }): Mark[];
/** A line (gapLine, or straight through when dashed) with dots on its points; line: false gives the dots alone. */
export declare function pointLine<R>(rows: R[], opts?: { x?: string; y?: string | ((d: R) => number); at?: string; stroke?: string; strokeWidth?: number; r?: number | ((d: R) => number); fill?: string; dash?: string; bridge?: boolean; line?: boolean; id?: string }): Mark[];
/** A band scale that keeps every category's slot; point: true gives a point scale (centers, no bands). */
export declare function slots(domain: string[], opts?: { padding?: number; point?: boolean; [option: string]: unknown }): Scale;
/** A y cap above one extreme value, or null when there is none. */
export declare function capAbove(values: number[], opts?: { ratio?: number; headroom?: number; round?: number }): number | null;
/** Labels for points above a capped axis. */
export declare function offScale<R>(rows: R[], opts?: { x?: string; y?: string; cap?: number; color?: string; format?: (v: number) => string; flipAt?: number; dx?: number; fontSize?: number }): Mark[];
/** Numbered note badges over points. */
export declare function noteBadges<R>(notes: R[], opts?: { x?: string; y?: string; n?: string; plot?: unknown; lift?: number; ground?: string }): Mark[];
/** A shaded band between low and high. */
export declare function uncertainty<R>(rows: R[], opts?: { x?: string; low?: string; high?: string; z?: string; fill?: string; opacity?: number }): Mark[];
/** A hatch fill (url(#…)) for estimated bars and areas. */
export declare function hatch(color?: string, id?: string): string;

// ---------- recipes (each returns a chart definition for chart()) ----------

/** Marks, or a function of the plot size for marks that need it (badges, labels placed in pixels). */
export type MarkArg = Mark | Mark[] | ((size: { width: number; height: number }) => Mark | Mark[]);
export interface RecipeOptions {
  tip?: unknown;
  before?: MarkArg | MarkArg[];
  after?: MarkArg | MarkArg[];
  margin?: { top?: number; right?: number; bottom?: number; left?: number };
  theme?: unknown;
  /** TanStack focus mode; the recipe picks one by default. */
  chartFocus?: string;
  id?: string;
  /** Anything else goes to defineChart. */
  [option: string]: unknown;
}
/** One line per z, with end labels when labels is set. */
export declare function lineChart<R>(rows: R[], opts?: RecipeOptions & {
  x?: string; y?: string; z?: string;
  color?: ColorMap;
  /** Focus keys: their lines take chart-focus, the rest context gray (unless color is given). */
  focus?: string | string[];
  labels?: boolean | ((row: R) => string) | { gap?: number; format?: (row: R) => string; dx?: number; fontSize?: number };
  gaps?: boolean;
  crosshair?: boolean;
  points?: boolean;
  strokeWidth?: number;
  /** One line's color; chart-1 when there is no z. */
  stroke?: string;
  /** A z value drawn on top, a pixel heavier (the newest year). */
  emphasis?: string | number;
  xAxis?: AxisArg;
  yAxis?: AxisArg;
}): Definition;
/** Stacked areas by z (bottom first in stack order), with a crosshair and a group tooltip. */
export declare function areaChart<R>(rows: R[], opts?: RecipeOptions & {
  x?: string; y?: string; z?: string;
  /** true, the series order, or false to overlap. */
  stack?: boolean | string[];
  offset?: string;
  color?: ColorMap;
  fillOpacity?: number; stroke?: string; strokeWidth?: number;
  crosshair?: boolean;
  xAxis?: AxisArg;
  yAxis?: AxisArg;
}): Definition;
/** Vertical or horizontal bars; stacked by z with stack. Every category keeps its slot. */
export declare function barChart<R>(rows: R[], opts?: RecipeOptions & {
  x?: string; y?: string; z?: string;
  horizontal?: boolean;
  /** true, or the series order. */
  stack?: boolean | string[];
  offset?: "diverging" | string;
  /** Category order; default the order in rows. */
  domain?: string[];
  padding?: number;
  color?: ColorMap | Record<string, unknown>;
  fill?: string | ((row: R) => string);
  radius?: number;
  valueAxis?: Scale;
  bandAxis?: AxisArg;
  zero?: boolean;
  /** z series side by side in each band: true, or the padding between them. */
  group?: boolean | number;
  /** Values at the bar ends. */
  labels?: ((value: number, row: R) => string) | { format: (value: number, row: R) => string; filter?: (row: R) => boolean; fontSize?: number; fontWeight?: number };
}): Definition;
/** Small multiples: one titled .bb-multiples__item and chart per item in el. Returns the chart handles. */
export declare function multiples<T>(el: string | HTMLElement, items: T[], opts: {
  definition: (item: T, index: number) => Definition;
  title?: (item: T, index: number) => string;
  note?: (item: T, index: number) => string;
  focus?: (item: T, index: number) => boolean;
  label?: (item: T, index: number) => string;
  height?: number;
  id?: string;
}): unknown[];
// ---------- series-shaped data ----------

export interface Series {
  key?: string | number; id?: string | number; label?: string; color?: string;
  /** By x, or an array in xs order. */
  values: Record<string | number, number | null | undefined> | Array<number | null | undefined>;
  /** seriesLines: dashed (true or a pattern). */
  dash?: boolean | string;
  /** seriesLines ref: the name at the line's end. */
  short?: string;
}
export interface SeriesRow<X = any> { x: X; i: number; key: string | number; label: string; value: number | null; color?: string }
/** Long rows and a color scale from series over shared x values. */
export declare function seriesRows<X>(xs: X[], series: Series[]): { rows: SeriesRow<X>[]; color: { domain: string[]; range: string[] } };

export interface SeriesChartOptions<X> {
  /** An x drawn on a sunken band. */
  selected?: X | null;
  /** Tick labels. */
  xFormat?: (x: X) => string | number;
  /** Tooltip title; default xFormat. */
  title?: (x: X) => string | number;
  /** Tooltip values. */
  format?: (v: number) => string | number;
  /** Value-axis ticks; default format. */
  axisFormat?: (v: number) => string | number;
  /** About this many value ticks. Default 4. */
  count?: number;
  /** px per x tick label. */
  every?: number;
  tip?: unknown;
  [option: string]: unknown;
}
/** Stacked columns over x with a group tooltip (top series first, then a total). Pick with chart(…, { onPick: (d) => d.x }). */
export declare function stackedColumns<X>(xs: X[], series: Series[], opts?: SeriesChartOptions<X> & { total?: boolean; padding?: number; radius?: number }): Definition;
/** Lines over x: a few named series, or one of many (focus key, context lines, dashed/dotted refs, end labels). */
export declare function seriesLines<X>(xs: X[], series: Series[], opts?: SeriesChartOptions<X> & {
  focus?: string | number;
  /** One reference series or up to two (dashed, then dotted). */
  ref?: Series | Series[];
  domain?: [number, number]; min?: number; max?: number;
  /** Scale to this quantile; outlying lines run along the edge. */
  clip?: number;
  points?: boolean;
  labels?: boolean;
  /** End-label spacing in value units (default 6% of the axis). */
  gap?: number;
  nameOf?: (s: Series) => string;
}): Definition;

/** Log and square-root scales for an axis's `scale:` (TanStack has neither). */
export declare function scaleLog(): ScaleFn;
export declare function scaleSqrt(): ScaleFn;
export interface ScaleFn { (v: number): number | undefined; domain(d?: number[]): any; range(r?: number[]): any; clamp(c?: boolean): any; ticks(n?: number): number[]; copy(): ScaleFn }

/** Scatter: context dots, the focus row on top and labeled. Pick with chart(…, { onPick }). */
export declare function scatterChart<R>(rows: R[], opts?: {
  x?: string; y?: string; id?: string | ((d: R) => unknown);
  focus?: unknown; label?: (d: R) => string;
  fill?: string | ((d: R) => string); focusFill?: string; fillOpacity?: number; r?: number | ((d: R) => number);
  /** Color by a key through a color scale (one dot mark), as in barChart. */
  z?: string; color?: { domain: unknown[]; range: string[] };
  /** A ring on each dot. */
  stroke?: string; strokeWidth?: number; strokeOpacity?: number;
  /** The chart's focus mode for tooltips: nearest (default) or nearest-x. */
  chartFocus?: string;
  xAxis?: Scale; yAxis?: Scale; tip?: unknown; before?: Mark[]; after?: Mark[]; margin?: Record<string, number>;
  /** Any recipe: true (or colorLegend options) puts the color legend in the chart. */
  legend?: boolean | Record<string, unknown>;
  [option: string]: unknown;
}): Definition;

export declare function slopeChart<R>(rows: R[], opts?: { label?: string; before?: string; after?: string; names?: [string, string]; focus?: string | string[]; format?: (v: number) => string; margin?: number }): Definition;
export declare function dumbbellChart<R>(rows: R[], opts?: { label?: string; a?: string; b?: string; names?: [string, string]; focus?: string | string[]; format?: (v: number) => string; axisLabel?: string }): Definition;

// ---------- figure tools ----------

export interface FigureColumn<R = any> { key: Key<R>; label?: string; numeric?: boolean; format?: (v: any, row: R) => string }
/** A PNG of a .bb-chart figure with its title, note and source. */
export declare function figurePNG(figure: HTMLElement, opts?: { scale?: number }): Promise<Blob>;
/** PNG and CSV buttons for a figure. A second call on the same figure updates what they download. */
export declare function figureTools<R>(figure: HTMLElement, opts?: { rows?: R[]; cols?: FigureColumn<R>[]; name?: string }): HTMLElement;
/** The folded data table and the PNG/CSV buttons; safe to call on every redraw. */
export declare function figureData<R, C = R>(figure: HTMLElement | string, rows: R[], cols: FigureColumn<R>[], opts?: {
  caption?: string; summary?: string; name?: string;
  /** Other rows for the CSV, with csvCols (default every key). */
  csv?: C[]; csvCols?: FigureColumn<C>[];
  /** false: the table without buttons. */
  tools?: boolean;
}): HTMLDetailsElement;
