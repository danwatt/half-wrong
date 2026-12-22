// Types for bluebonnet-report.js (Bluebonnet 1.2). Plain ES module, no dependencies.

type Num = number | null | undefined;

export declare const fmt: Readonly<{
  /** 1,234 or 1,234.5 with `digits` decimals. Missing values print as an en dash. */
  num(v: Num, opts?: { digits?: number }): string;
  /** 18.0B, 3.76B, 116M, 12.5K: three significant figures. */
  compact(v: Num, opts?: { digits?: number }): string;
  /** $18.0B, or $1,234 with { compact: false }. */
  money(v: Num, opts?: { compact?: boolean; digits?: number }): string;
  /** Axis ticks: $1.2B, $500M, 40K, 2.5K, 0. */
  tick(v: Num, opts?: { unit?: "" | "$" }): string;
  /** A ratio as a percent: 0.208 → 20.8%. Pass { from: "percent" } when the value is already 20.8. */
  pct(v: Num, opts?: { digits?: number; from?: "ratio" | "percent" }): string;
  /** A signed change: +8, −1.2%, +$4.1M, +2.1 pts. unit "%" takes a ratio; any other word follows the number. zero: text for 0 (null prints the number). */
  change(v: Num, opts?: { digits?: number; unit?: "" | "%" | "pp" | "$" | (string & {}); zero?: string | null }): string;
  /** Percentage points: +1.4 pp. */
  pp(v: Num, opts?: { digits?: number }): string;
  /** A value with its unit: 38.2 mi. */
  unit(v: Num, unit: string, opts?: { digits?: number }): string;
  /** A range with an en dash: 12–18%. */
  range(a: Num, b: Num, f?: (x: Num) => string): string;
  /** Mar 30, 2026 */
  date(d: Date | string | number): string;
  /** Mar 2026 */
  month(d: Date | string | number): string;
  /** FY2024 */
  fy(year: number | string): string;
  /** A school year from the year it ends: 2025 → 2024-25. */
  sy(year: number): string;
  /** A short year for tight axes: 2024 → ’24. */
  yy(year: number | string): string;
  /** A time of day from hours since midnight: 7.5 → 7:30 am, 12 → noon (12 pm with { noon: false }). */
  clock(h: number, opts?: { noon?: boolean }): string;
  /** A two-party margin from a ratio: 0.042 → D +4.2. */
  margin(v: Num, opts?: { digits?: number; parties?: [string, string] }): string;
  /** Capitalize the first letter. */
  cap(text: string): string;
  /** 1st, 2nd, 23rd. */
  ordinal(n: number): string;
}>;

/** A sparkline as an SVG string, colored with currentColor. */
export declare function sparkline(values: Num[], opts?: {
  label?: string; min?: number; max?: number; dot?: boolean; band?: [number, number]; width?: number; height?: number;
}): string;

type Key<R> = keyof R | ((row: R) => any);

/** Labeled horizontal bars in plain HTML (.bb-bars). Returns el. */
export declare function bars<R>(el: HTMLElement, rows: R[], opts?: {
  label?: Key<R>; value?: Key<R>; format?: (v: any, row: R) => string;
  focus?: string | string[] | ((row: R) => boolean); est?: (row: R) => boolean; max?: number; ariaLabel?: string;
}): HTMLElement;

export interface Column<R = any> { key: Key<R>; label?: string; numeric?: boolean; format?: (v: any, row: R) => string }

/** The data behind a chart as HTML for a folded <details class="bb-chart__table">. */
export declare function dataTable<R>(rows: R[], cols: Column<R>[], opts?: { caption?: string; summary?: string }): string;
/** CSV text from rows. Without cols, every key of the first row. */
export declare function toCSV<R>(rows: R[], cols?: Column<R>[]): string;
/** Download rows as a CSV file. */
export declare function downloadCSV<R>(rows: R[], filename?: string, cols?: Column<R>[]): void;

export interface TableColumn<R = any> {
  key: string;
  /** Head text, HTML. Defaults to key. */
  label?: string;
  /** The cell's value; defaults to row[key]. Also what the column sorts by and what csv() writes. */
  value?: (row: R) => any;
  /** HTML for a non-null value; defaults to the value, escaped. */
  format?: (v: any, row: R) => string;
  /** HTML for the whole cell, null or not; replaces format. */
  cell?: (row: R, v: any) => string;
  /** Left-aligned text that sorts A to Z first. Defaults to true when the first non-null value is a string. */
  text?: boolean;
  /** Draw the cell as <th scope="row">. */
  rowHeader?: boolean;
  /** A .bb-cellbar scaled to the column's largest shown value. */
  bar?: boolean;
  /** Shade cells by --bb-heat between the clip and 1 − clip quantiles of the shown rows (with .bb-table--heat). */
  heat?: boolean | { clip?: number; color?: string };
  /** Extra classes on the cell, such as "bb-neg". */
  cls?: (v: any, row: R) => string | undefined;
  /** Classes on the column's head and every cell in it, such as a rule between groups of columns. */
  className?: string;
  /** More attributes on the cell, such as { tabindex: 0, "data-tip": "…" }; true writes a bare attribute, null and false leave it off. */
  attrs?: (v: any, row: R) => Record<string, string | number | boolean | null | undefined> | null | undefined;
  /** A data-src value, for sourceCells(). */
  src?: (row: R) => string | number | null | undefined;
  /** false: the head isn't a sort button. */
  sort?: boolean;
  /** Sort by this instead of value. */
  sortValue?: (row: R) => any;
  /** The data-label text for .bb-table--cards; default the label without its tags. */
  cardLabel?: string;
}
export interface TableTotal { cells?: Record<string, string>; position?: "top" | "bottom" }
export interface TableOptions<R = any> {
  columns: TableColumn<R>[];
  /** Sortable heads, starting here. Leave out for rows in the order given. */
  sort?: { key: string; asc: boolean };
  onSort?: (sort: { key: string; asc: boolean }) => void;
  firstAsc?: (key: string) => boolean;
  /** data-id on each row. */
  rowId?: (row: R) => string | number;
  /** Rows become .bb-table--rows with tab stops; Enter or Space clicks. */
  onRow?: (row: R, event: Event) => void;
  highlight?: (row: R) => boolean;
  rowClass?: (row: R) => string;
  total?: TableTotal | TableTotal[] | ((rows: R[]) => TableTotal | TableTotal[] | null);
  /** Rows drawn first through the columns as .is-total rows: unsorted, unshaded, not clickable. */
  pinned?: Array<R | null | false> | ((rows: R[]) => Array<R | null | false>);
  /** Keep the ends and the rows around focus (a rowId), with "⋯ n more" rows between. top: n keeps the first n and the focus. */
  window?: { focus?: unknown; max?: number; edge?: number; tail?: number; around?: number; top?: number; note?: string };
  /** A header row over the column heads. */
  groups?: Array<{ label?: string; span?: number }>;
  /** Merged header rows: rows that share by(row) are drawn together in their own <tbody>, under a
   *  <tr class="bb-group"><th scope="rowgroup" colspan="…"> row, in the order each key first appears (sorted within
   *  the section). A window is ignored. */
  sections?: {
    by: (row: R) => string | number;
    /** The merged row's HTML; default the key. A <span class="bb-group__note"> after the label is a lighter note. */
    label?: (key: any, rows: R[]) => string;
    /** A row drawn through the columns as an .is-total row closing the section. */
    total?: (key: any, rows: R[]) => R | null | undefined | false;
  };
  /** Show this many rows, and a "Show all N" button in more. */
  limit?: number;
  more?: HTMLButtonElement;
  /** HTML for a table with no rows. */
  empty?: string;
  caption?: string;
  /** Classes after "bb-table", such as "bb-table--compact bb-table--sticky". */
  className?: string;
  /** Shown for null values; default "–". */
  nullText?: string;
  /** data-label on each cell for .bb-table--cards; default true. */
  labels?: boolean;
}
/** A data table the page redraws: sortable heads, clickable rows, sources, cell bars, a total row, a row limit.
 *  el is a <table> to fill or a box to draw one into. */
export declare function table<R>(el: HTMLElement, opts: TableOptions<R>): {
  el: HTMLElement;
  /** Draw these rows (the page filters); next merges options. Keeps the sort. */
  update(rows: R[], next?: Partial<TableOptions<R>>): any;
  sort(key: string, asc?: boolean): any;
  /** The rows shown, in order. */
  rows(): R[];
  /** Download the sorted rows, raw values, as CSV. */
  csv(filename?: string): void;
};

/** One label–value line in a .bb-tip (label and value are HTML); color adds a swatch, total a rule above. */
/** Escape text for HTML. */
export declare function esc(text: unknown): string;

/** Round ticks from min to past top: niceTicks(873, 4) → { min: 0, max: 1000, ticks: [0, 250, 500, 750, 1000] }. */
export declare function niceTicks(top: number, count?: number, min?: number): { min: number; max: number; ticks: number[] };
/** A ranked list cut to its ends and the rows around the focus, with { gap: n } markers; rows get rank. */
export declare function windowRows<R extends Record<string, any>>(sorted: R[], focus: unknown, opts?: { max?: number; edge?: number; tail?: number; around?: number; top?: number; key?: string | ((row: R) => unknown) }): Array<(R & { rank: number }) | { gap: number }>;

export interface StackedBarRow {
  id?: string | number;
  /** HTML. */
  label?: string;
  values?: Record<string, number | null | undefined>;
  /** For variant "dumbbell". */
  from?: number | null; to?: number | null;
  /** Tip title (HTML); default label. */
  title?: string;
  /** Value-column HTML in place of the formatted total. */
  value?: string;
  /** More tip HTML after the default rows. */
  extra?: string;
  /** Text in place of a bar. */
  na?: string | null;
  /** false: not a button even with onPick. */
  pick?: boolean;
  /** Tip HTML for this row, replacing the default. */
  tip?: string;
  gap?: number;
  [k: string]: unknown;
}
/** Horizontal bars in HTML (.bb-bars--stacked) with an axis: stacked by series, as shares, or as a dumbbell. Returns el. */
export declare function stackedBars<R extends StackedBarRow>(el: HTMLElement | string, rows: R[], opts?: {
  series?: Array<{ key: string; label: string; color: string }>;
  head?: R[]; focus?: unknown; share?: boolean; variant?: "stacked" | "dumbbell";
  format?: (v: number, row: R) => string; axisFormat?: (v: number) => string; value?: (row: R, total: number) => string;
  max?: number; clip?: number; scaleRows?: R[]; domain?: [number, number]; ticks?: number;
  window?: boolean | { max?: number; edge?: number; around?: number }; rank?: boolean;
  columns?: { label?: number | string; value?: number | string; labelSm?: number | string; valueSm?: number | string };
  color?: string; label?: string;
  tip?: boolean | ((row: R, total: number) => string); total?: string | false;
  onPick?: (id: R["id"], row: R) => void;
}): HTMLElement;

export type TableHTMLCell = string | number | null | undefined | { html?: string | number | null; src?: string | number | null; cls?: string; style?: string };
/** A static table as HTML from formatted cells; the first column is text, the rest numbers. Rows may be { cells, cls }. */
export declare function tableHTML(head: TableHTMLCell[], rows: Array<TableHTMLCell[] | { cells: TableHTMLCell[]; cls?: string } | null | false>, opts?: { className?: string; rowHeader?: boolean; nullText?: string; caption?: string }): string;

export declare function tipRow(label: string, value: string | number | null | undefined, opts?: { color?: string; total?: boolean }): string;
/** The inside of a .bb-tip: bold title, large value, label–value rows, muted lines, italic note. All HTML, all optional. */
export declare function tipHTML(opts?: {
  title?: string; value?: string;
  /** A line under the value: what it counts. */
  sub?: string;
  rows?: Array<[string, string | number | null | undefined, string?] | { label: string; value: string | number | null | undefined; color?: string; total?: boolean } | null | false>;
  lines?: Array<string | null | undefined>; note?: string | false | null;
}): string;
export interface StatTile {
  /** Text. */
  label: string;
  /** HTML. */
  value: string | number;
  unit?: string;
  /** HTML; <b> for the figure being compared. */
  compare?: string;
  delta?: { dir?: "up" | "down"; text: string; tone?: "success" | "danger" };
  meter?: { v: number; ref?: number };
  /** sparkline() markup. */
  spark?: string;
  note?: string;
  focus?: boolean;
}
/** One .bb-stat as HTML. */
export declare function statHTML(tile: StatTile): string;
/** A row of stats in el (adds .bb-stats); falsy tiles are skipped. */
export declare function stats(el: HTMLElement, tiles: Array<StatTile | null | false | undefined>): HTMLElement;

export type KvItem = [string, string | number | null | undefined] | {
  label: string; value?: string | number | null; sub?: string; cls?: string;
  /** Makes the row a button in an interactive list. */
  key?: string | number;
  /** data-* attributes. */
  data?: Record<string, string | number>;
};
export type FactItem = [string, string | number | null | undefined] | {
  label: string; value?: string | number | null; note?: string;
  /** A .bb-dot before the label in this color. */
  swatch?: string; shape?: "square" | "diamond" | "ring";
};
/** A .bb-facts grid of figures as HTML. Labels, values and notes are HTML. */
export declare function factsHTML(items: Array<FactItem | null | false | undefined>, opts?: { className?: string }): string;
/** A .bb-kv list as HTML. Labels and values are HTML. */
export declare function kvHTML(items: Array<KvItem | null | false | undefined>, opts?: { title?: string; ruled?: boolean; interactive?: boolean; className?: string }): string;
/** kvHTML() into el; with onPick, rows with a key answer click, Enter and Space. */
export declare function kvList(el: HTMLElement, items: Array<KvItem | null | false | undefined>, opts?: { title?: string; ruled?: boolean; className?: string; onPick?: (key: string, item: KvItem | undefined) => void }): HTMLElement;

/** A token's computed value ("--ink" or "ink"), for libraries that can't read var(). */
export declare function cssVar(name: string, el?: Element): string;

/** The current view in the URL. Types follow the defaults. */
/** Sortable column headers: clicks caught once on box (the table may be redrawn); th() builds each header cell (label is HTML). */
export declare function sortHeaders(box: Element, opts: {
  get(): { key: string; asc: boolean };
  set(sort: { key: string; asc: boolean }): void;
  /** A newly picked column starts ascending when this returns true; otherwise descending. */
  firstAsc?: (key: string) => boolean;
}): { th(key: string, label: string, cls?: string): string };
/** Tie controls (element, id, or radio-group name; or a control api with set()) to keys of a state object. */
export declare function bindControls<S extends Record<string, any>>(state: S, controls: Record<string, Element | string | { set(v: any): void }>, opts?: {
  onChange?: (key: string, value: unknown, state: S) => void;
  read?: (key: string, raw: string | boolean) => unknown;
}): { show(): void };
/** A year <select> (newest first) or .bb-chips buttons; ArrowLeft/ArrowRight step it from anywhere but a field. */
export declare function yearPicker(root: Element | string, opts?: {
  years?: number[]; value?: number; label?: (y: number) => string; title?: (y: number) => string;
  onChange?: (y: number) => void; keys?: boolean;
}): { readonly value: number; readonly years: number[]; set(y: number, years?: number[]): any };
/** role="tab" buttons: aria-selected, roving tabindex, arrow keys, aria-controls panels. */
export declare function tabs(root: Element, opts?: { value?: string; onChange?: (value: string) => void }): { value: string; set(v: string | number, fire?: boolean): any };
export interface SankeyNode { id: string; col: number; label?: string | null; color?: string; opacity?: number; dim?: boolean; [k: string]: unknown }
export interface SankeyLink { source: string; target: string; value: number; color?: string; opacity?: number; dim?: boolean; [k: string]: unknown }
/** A Sankey diagram in an <svg> or a .bb-sankey box. */
export declare function sankey(target: Element, opts: {
  nodes: SankeyNode[]; links: SankeyLink[]; columns?: number[]; width?: number; height?: number; nodeWidth?: number; gap?: number;
  minSlot?: number; spread?: number; align?: "top" | "center"; max?: number; fit?: boolean; minHeight?: number;
  link?: "ribbon" | "stroke"; labels?: "stacked" | "inline"; labelIf?: (n: any) => boolean; format?: (v: number) => string;
  value?: (n: any) => string | null; header?: string; label?: string; tip?: (d: any) => string | null | undefined | false;
}): { nodes: any[]; links: any[]; totals: number[]; k: number; height: number };
/** A remembered preference .bb-seg that sets attr on <html> (removed for the first option). */
export declare function prefToggle(el: Element, opts: { key: string; attr: string; options: Array<[string, string]>; label?: string; fallback?: string; onChange?: (v: string) => void }): { value: string; set(v: string, fire?: boolean): void };
/** fn(width) once the window width settles over min px from where it was. Returns a stop function. */
export declare function onResize(fn: (width: number) => void, opts?: { min?: number; delay?: number }): () => void;
/** True when the page is dark: data-theme on <html>, else the OS setting. */
export declare function isDark(): boolean;
/** Fetch and parse JSON once per URL (a failure is forgotten); rejects on a non-2xx status. */
export declare function loadJSON<T = any>(url: string, opts?: { cache?: boolean }): Promise<T>;
/** A seeded random number generator (mulberry32): the same sequence in [0, 1) for the same integer seed. */
export declare function rng(seed: number): () => number;
/** Rings are flat [x0, y0, x1, y1, …] arrays or lists of [x, y] points. Even-odd. */
export declare function insideRings(rings: (ArrayLike<number> | [number, number][])[], x: number, y: number): boolean;
/** Signed shoelace area. */
export declare function ringArea(ring: ArrayLike<number> | [number, number][]): number;
export declare function ringCentroid(ring: ArrayLike<number> | [number, number][]): [number, number];
/** A .bb-alert with its icon (info, warning, danger, success). title and body are HTML. */
export declare function alertHTML(opts: { tone?: string; title?: string; body?: string; role?: string; className?: string }): string;
export interface UrlState<S> {
  /** The live state object (shared, not a copy). */
  state: S;
  get(): S;
  set(patch: Partial<S>): UrlState<S>;
  /** Write the URL (after a patch) without telling subscribers. */
  write(patch?: Partial<S>): UrlState<S>;
  subscribe(f: (state: S) => void): () => boolean;
  /** Tie controls to keys: a .bb-seg, a radio group, a select, an input (element or id), or a control api ("from,to": yearRange). */
  bind(controls: Record<string, Element | string | { set(v: any): void }>): UrlState<S>;
}
export declare function urlState<S extends Record<string, number | boolean | string | string[] | null>>(defaults: S, opts?: {
  push?: boolean;
  /** Keep the state in the hash as "#a=1&b=2" instead of the query string. */
  hash?: boolean;
  /** Keep these keys in the hash as path segments: ["view", "id"] reads "#county/220905". */
  path?: Array<keyof S & string>;
  /** URL names for keys that differ: { sel: "county" }. */
  names?: Partial<Record<keyof S & string, string>>;
  /** Parsers for keys whose default doesn't give the type (a null default reads as a string). */
  parse?: Partial<Record<keyof S & string, (raw: string) => unknown>>;
}): UrlState<S>;

/** Wire a "Copy link" button. */
/** A link after every heading, figure and table (.bb-anchor) that copies the address of that part of the page. */
export declare function anchors(root?: Element, opts?: { select?: string; skip?: string; label?: string; done?: string }): { destroy(): void };
export declare function copyLink(button: HTMLButtonElement, opts?: { url?: () => string; done?: string }): void;

/** Wire a .bb-seg of buttons with data-value. */
/** Auto / Light / Dark switch as a .bb-seg; sets data-theme on <html> and remembers the choice under key. */
export declare function themeToggle(el: HTMLElement, opts?: { key?: string; onChange?: (theme: "auto" | "light" | "dark") => void; /** before the reader picks; defaults to el's data-bb-theme-default, else "auto" */ fallback?: "auto" | "light" | "dark" }): {
  value: string;
  set(v: string, fire?: boolean): void;
};
export declare function segmented(root: HTMLElement, opts?: { onChange?: (value: string) => void; value?: string }): {
  value: string | undefined;
  set(value: string, fire?: boolean): void;
};

/** A from–to year range on one track, built inside root. play adds a button that slides the range to max. */
export declare function yearRange(root: HTMLElement, opts: {
  min: number; max: number; from?: number; to?: number; step?: number; label?: string; onChange?: (range: [number, number]) => void;
  /** Add a play button that steps the range, keeping its width, to max. */
  play?: boolean;
  /** Milliseconds between steps while playing. Default 700. */
  interval?: number;
}): { get(): [number, number]; set(range: [number, number]): void; play(): void; stop(): void; readonly playing: boolean };

/** Number .bb-fn footnote markers by the source they point to. */
export declare function footnotes(root?: ParentNode): void;
/** Open every <details> before printing and close them again after. */
export declare function printReady(root?: ParentNode): void;

/** Call fn when the OS light/dark setting or data-theme on <html> changes. Returns a function that stops listening. */
export declare function onThemeChange(fn: () => void): () => void;
export interface SourceSpec { title: string; lines?: string[]; links?: { href: string; label: string }[] }
/** Numbers that open their source: hover/focus preview, click/Enter dialog with links. Cells get .bb-src and a tab stop. */
export declare function sourceCells(lookup: (el: Element) => SourceSpec | null | undefined, opts?: { root?: Document | Element; selector?: string; note?: string; closeLabel?: string }): { open(el: Element): void; hide(): void };
/** Tab stops and Enter/Space for the rows of every .bb-table--rows under root, including rows rendered later.
 *  Skips .is-gap and .is-total rows; if a pick re-renders the table, focus returns to the row with the same first data-* value. */
export declare function clickableRows(root?: Document | Element): void;

/** A floating .bb-tip for hand-drawn SVG charts. */
export declare function floatingTip(opts?: { offset?: number; margin?: number }): {
  el: HTMLDivElement;
  /** yAbove: the y to flip above when there is no room below (defaults to y). */
  show(html: string, x: number, y: number, yAbove?: number): void;
  showFor(el: Element, html: string): void;
  /** Move a showing tip to follow the pointer, keeping what it shows. */
  move(x: number, y: number, yAbove?: number): void;
  hide(): void;
};

export interface ComboboxOptions<T> {
  /** Everything that can be picked, in the order matches should appear. An array or a function that returns one. */
  items?: T[] | (() => T[]);
  /** The text shown and matched for an item. Default String(item). */
  label?: (item: T) => string;
  /** Plain text at the right of each suggestion ("4.8M people"). */
  meta?: (item: T) => string | number | null | undefined;
  /** Called when the reader picks an item (click, or Enter). Not called by set(). */
  onPick?: (item: T) => void;
  /** Called when the choice is cleared (× button, or Enter on an empty field). */
  onClear?: () => void;
  /** Most suggestions to show. Default 10. */
  limit?: number;
  /** What focus on an empty field lists. Default the first `limit` items. */
  defaults?: T[] | (() => T[]);
  /** Runs on the trimmed, lowercased query before matching, e.g. (q) => q.replace(/ county$/, ""). */
  normalize?: (query: string) => string;
  /** Text when nothing matches. Default "No matches". */
  empty?: string;
  /** aria-label and title of the clear button, when combobox() creates it. Default "Clear". */
  clearLabel?: string;
  /** false when something is always picked, so the × button never shows. Default true. */
  clearable?: boolean;
}

export interface Combobox<T> {
  input: HTMLInputElement;
  list: HTMLUListElement;
  /** The current choice, or null. */
  readonly value: T | null;
  /** Show item (or null) as the choice without calling onPick or onClear. */
  set(item: T | null): void;
  /** Clear the choice and call onClear. */
  clear(): void;
  open(): void;
  close(): void;
}

/**
 * A search field with its own suggestion list (.bb-combobox): starts-with matches first, then contains,
 * matched part bolded, up/down/Enter/Escape, role=combobox with aria-activedescendant, and a clear button.
 */
export declare function combobox<T>(input: HTMLInputElement, opts?: ComboboxOptions<T>): Combobox<T>;

/** One row of a heat strip. */
export interface HeatStripRow {
  key: string;
  label: string;
  /** One value per period, starting at `start`; null for none. */
  values: (number | null)[];
  /** "lg" for a taller summary row. */
  size?: "lg";
  /** Space above this row. */
  gap?: boolean;
  [extra: string]: unknown;
}
/** Rows of colored cells, one per period, on one time axis. Labels are buttons when onSelect is given. */
export declare function heatStrip(el: HTMLElement, opts: {
  rows: HeatStripRow[];
  /** The period of values[0], e.g. the first year. */
  start?: number;
  /** Axis labels, in the same units as start. */
  ticks?: number[];
  /** Cell color; null leaves it empty. */
  color: (value: number, row: HeatStripRow, index: number) => string | null;
  /** HTML for the floating tip over a cell; "" for none. */
  tip?: (row: HeatStripRow, index: number) => string;
  selected?: string;
  onSelect?: (key: string) => void;
  /** Accessible name for the group. */
  label?: string;
}): HTMLElement;

/** Numbered notes under a chart, keyed to noteBadges() in bluebonnet-marks.js. Adds .bb-chartnotes to el (an <ol>). */
export declare function chartNotes(
  el: HTMLElement,
  notes: { n: number | string; title: string; when?: string; text?: string; source?: string; href?: string }[],
  opts?: { label?: string },
): HTMLElement;

/** One scene of a narrated explainer. Give length, or start (seconds on the timeline). */
export interface PlayerScene {
  /** Caption title (.bb-player__title) and, without chapter, the chapter label. */
  title?: string;
  /** Label in the chapter list. Default: title. */
  chapter?: string;
  /** Seconds. */
  length?: number;
  /** Seconds on the timeline. Default: where the scene before ends. */
  start?: number;
  /** Caption line as text. */
  caption?: string;
  /** Caption line as HTML. */
  html?: string;
  /** Caption lines timed to the narration, in seconds into the scene. */
  cues?: { start: number; text: string; end?: number }[];
  /** URL of a narration clip that starts with the scene. */
  audio?: string;
  /** Seconds into the scene where its move ends: paused or stepped to, the clock still runs there. */
  settle?: number;
  [extra: string]: unknown;
}

export interface PlayerInfo {
  /** Index of the scene drawn. */
  index: number;
  /** Its start and length, in seconds. */
  start: number;
  length: number;
  /** Seconds on the timeline, and its length. */
  time: number;
  total: number;
  playing: boolean;
  /** False while a start button shows the poster. */
  started: boolean;
  /** prefers-reduced-motion: reduce. */
  reduced: boolean;
  /** Why this frame is drawn: the clock ran, the reader sought (scrub, setScenes), stepped or picked a chapter, or draw(). */
  cause: "tick" | "seek" | "jump" | "draw";
}

export interface PlayerOptions<S extends PlayerScene = PlayerScene> {
  scenes: S[];
  /** Draw the explainer at t seconds into scene. */
  render: (t: number, scene: S, info: PlayerInfo) => void;
  /** One narration clip for the whole timeline: a URL or an <audio>. */
  audio?: string | HTMLMediaElement | null;
  /** Timeline length when the last scene gives a start and no length. */
  duration?: number;
  /** The chapter list. Default: a .bb-player__chapters right after the player, or inside it. */
  chapters?: HTMLElement | null;
  /** Caption kicker. Default "Chapter 2 of 8"; null leaves it alone. */
  kicker?: ((scene: S, index: number, count: number) => string) | null;
  /** Chapter numbers: start times (default) or 1, 2, 3. */
  numbers?: "time" | "index";
  /** Caption line before the first play, when there is a start button. */
  idle?: string;
  /** Seconds on the timeline drawn under the start button before the first play. */
  poster?: number;
  /** Start playing at once (not under reduced motion). */
  autoplay?: boolean;
  /** What prev/next and the arrow keys do: step a scene, or seek this many seconds. */
  step?: "scene" | number;
  /** Prev goes back to the start of the current scene when further in than this (seconds). */
  restartAfter?: number | null;
  /** A chapter click also starts playback. Default true. */
  chapterPlays?: boolean;
  /** Where Space, K and the arrow keys are heard. Default "document". */
  keys?: "document" | "player" | false;
  /** Speeds the rate button cycles through. */
  rates?: number[];
  /** Seconds the clock may drift from the narration before it is re-synced. Default 0.25. */
  drift?: number;
  onScene?: (scene: S, index: number) => void;
  onEnd?: () => void;
  /** A clip failed to load or play; narration is now off. */
  onAudioError?: (error: unknown) => void;
}

export interface Player<S extends PlayerScene = PlayerScene> {
  play(): void;
  pause(): void;
  toggle(): void;
  /** Seconds on the timeline. */
  seek(t: number): void;
  /** Jump to the start of scene i. */
  go(i: number): void;
  prev(): void;
  next(): void;
  setRate(rate: number): void;
  setMuted(muted: boolean): void;
  /** Redraw at the current time (resize, theme change). */
  draw(): void;
  /** New scenes; keep: true (default) stays at the same point in the current scene. */
  setScenes(scenes: S[], opts?: { keep?: boolean }): void;
  /** Narration on or off. */
  audio: boolean;
  readonly time: number;
  readonly total: number;
  readonly index: number;
  readonly playing: boolean;
  readonly started: boolean;
  readonly scenes: { scene: S; start: number; length: number }[];
  destroy(): void;
}

/**
 * Playback for a .bb-player: a clock, play/pause/replay, prev/next, time, scrub and ticks, chapters, caption,
 * Space/K and arrow keys, and narration clips that drive the clock. Buttons: data-bb-player="play | prev | next
 * | mute | captions | rate"; icons: data-bb-icon="play | pause | replay | sound | muted"; data-bb-label for a visible label.
 */
export declare function player<S extends PlayerScene = PlayerScene>(root: HTMLElement, opts: PlayerOptions<S>): Player<S>;
