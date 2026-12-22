// Types for bluebonnet-charts.js: chart colors for TanStack Charts, as CSS var() references.

/** What a chart's `color` takes: which name gets which color. `categorical()` and `focus()` return one. */
export interface ColorMap {
  /** Series names, in order. */
  domain: string[];
  /** A color for each name, in the same order. */
  range: string[];
  /** A TanStack `colorLegend()`, to draw the key inside the chart. */
  legend?: unknown;
}

/** The eight series colors, `var(--chart-1)` to `var(--chart-8)`, in their fixed order. */
export declare const palette: readonly string[];
/** All twelve series colors. Slots 9 to 12 are only for stacks and for lines with labels. */
export declare const extendedPalette: readonly string[];
/** `var(--chart-other)`, the gray for an "Other" series. */
export declare const other: string;
/** Seven-step ramp for amounts, low to high: `var(--chart-seq-1)` to `var(--chart-seq-7)`. */
export declare const sequential: readonly string[];
/** Seven-step ramp around a center, `var(--chart-div-1)` to `var(--chart-div-7)`. Index 3 is the gray midpoint. */
export declare const diverging: readonly string[];
/** Pass as `theme` when you call TanStack's `defineChart` yourself, so it uses all eight series colors. The recipes already do. */
export declare const theme: {
  /** The eight series colors. */
  readonly palette: readonly string[];
};

/** Series colors for a fixed list of names, in order. Throws past 8 names, or past 12 with `extended`. */
export declare function categorical(domain: string[], opts?: {
  /** The name in `domain` that gets the gray. It doesn't use up a series color. */
  other?: string;
  /** Allow slots 9 to 12. Only for stacks and for lines with labels. Default false. */
  extended?: boolean;
  /** A TanStack `colorLegend()`, passed through. */
  legend?: unknown;
}): ColorMap;
/** Colors for a chart about one series: `keys` in the story color, every other name in context gray. A second and third key take chart-1 and chart-3; a fourth throws. */
export declare function focus(domain: string[], keys: string | string[], opts?: {
  /** A TanStack `colorLegend()`, passed through. */
  legend?: unknown;
}): ColorMap;

/** The colors that aren't series colors, for marks you draw yourself. */
export declare const story: Readonly<{
  /** The series the chart is about: `var(--chart-focus)`. */
  focus: string;
  /** Every other series: `var(--chart-context)`. */
  context: string;
  /** The shading behind a period: `var(--chart-band)`. */
  band: string;
  /** Notes written on the chart: `var(--chart-annotation)`. */
  annotation: string;
  /** Reference and zero lines: `var(--line-strong)`. */
  reference: string;
  /** Labels and picked marks: `var(--ink)`. */
  ink: string;
}>;
/** Dash patterns for `strokeDasharray`. */
export declare const dash: Readonly<{
  /** A projected or estimated stretch of a line: `"5 4"`. */
  projected: string;
  /** A reference line: `"3 3"`. */
  reference: string;
}>;

export type SwatchShape = "line" | "dash" | "dots" | "dot" | "square" | "band" | "ref" | "hatch" | "diamond" | "ring" | "hollow";
/** One entry in a legend. */
export interface LegendItem {
  /** Text. */
  label: string;
  /** The mark's color. */
  color: string;
  /** Fade the swatch, for a series that is switched off or drawn faint. */
  faded?: boolean;
  /** The same as shape: "line". */
  line?: boolean;
  /** The swatch's shape: "line", "dash", "dots", "dot", "square", "diamond", "ring", "band", "hatch", "ref" or "hollow". Leave it out for a filled square. */
  shape?: SwatchShape;
}
/** Write a chart's key into an element (or the element with that id), from the same color map the chart uses or from a list of items. */
export declare function legend(el: HTMLElement | string, colors: ColorMap | LegendItem[], opts?: {
  /** One shape for every swatch. An item's own shape wins. */
  shape?: SwatchShape;
  /** The same as shape: "line". */
  line?: boolean;
}): HTMLElement;

/** The value a share `p` (0 to 1) of the way up the sorted values: `quantile(values, 0.5)` is the median. Missing values are skipped. It returns a value from the list, the lower one at a tie, and undefined when there are none. */
export declare function quantile(values: Array<number | null | undefined>, p: number): number | undefined;
/** The ends of a color scale that a few outliers can't stretch. Pass the result to `continuous()`. Returns [0, 1] when there are no values. */
export declare function robustDomain(values: Array<number | null | undefined>, opts?: {
  /** Which quantiles to stop at, as [low, high]. One number p means [1 - p, p]. With `symmetric` only the high one counts, measured on the size of the values. Default [0.02, 0.98]. */
  clip?: number | [number, number];
  /** The same distance either side of zero, for a diverging ramp. Default false. */
  symmetric?: boolean;
  /** Round the ends outward to a multiple of this. */
  step?: number;
  /** With `symmetric`, the shortest distance either side of zero. */
  min?: number;
}): [number, number];
