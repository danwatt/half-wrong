// Types for bluebonnet-charts.js: chart colors for TanStack Charts, as CSS var() references.

export interface ColorMap { domain: string[]; range: string[]; legend?: unknown }

/** The eight categorical series colors, in their fixed order. */
export declare const palette: readonly string[];
/** All twelve series colors; slots 9–12 only in stacks and labeled lines. */
export declare const extendedPalette: readonly string[];
/** The neutral for an "Other" bucket. */
export declare const other: string;
/** Seven-step ramp for magnitude, low to high. */
export declare const sequential: readonly string[];
/** Seven-step ramp around a center; index 3 is the midpoint. */
export declare const diverging: readonly string[];
/** Pass as theme in defineChart. */
export declare const theme: { readonly palette: readonly string[] };

/** Fixed colors for named series. Throws past 8 (12 with extended). */
export declare function categorical(domain: string[], opts?: { other?: string; legend?: unknown; extended?: boolean }): ColorMap;
/** One to three focus series in chart-focus (then chart-1, chart-3); the rest in context gray. */
export declare function focus(domain: string[], keys: string | string[], opts?: { legend?: unknown }): ColorMap;

export declare const story: Readonly<{ focus: string; context: string; band: string; annotation: string; reference: string; ink: string }>;
export declare const dash: Readonly<{ projected: string; reference: string }>;

export type SwatchShape = "line" | "dash" | "dots" | "dot" | "square" | "band" | "ref" | "hatch" | "diamond" | "ring" | "hollow";
export interface LegendItem { label: string; color: string; faded?: boolean; line?: boolean; shape?: SwatchShape }
/** A .bb-legend__items list in el from a chart's { domain, range } or from items. Labels are text. */
export declare function legend(el: HTMLElement | string, colors: ColorMap | LegendItem[], opts?: { shape?: SwatchShape; line?: boolean }): HTMLElement;

/** The p quantile (0–1) of the finite values: sorted[floor((n - 1) * p)]. undefined when there are none. */
export declare function quantile(values: Array<number | null | undefined>, p: number): number | undefined;
/** A color-scale domain from the clip quantiles, so outliers can't stretch it. [0, 1] when there are no values. */
export declare function robustDomain(values: Array<number | null | undefined>, opts?: {
  /** [low, high] quantiles; one number p means [1 - p, p], or the magnitude quantile when symmetric. Default [0.02, 0.98]. */
  clip?: number | [number, number];
  /** [-m, m] around zero. */
  symmetric?: boolean;
  /** Round the ends outward to a multiple of step. */
  step?: number;
  /** Smallest m when symmetric. */
  min?: number;
}): [number, number];
