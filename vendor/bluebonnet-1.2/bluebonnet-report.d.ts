// Types for bluebonnet-report.js (Bluebonnet 1.2). Plain ES module, no dependencies.

type Num = number | null | undefined;

/** Number, date and rank formats that match across a page. A missing number (null, undefined or NaN) prints as an en dash, and a minus is a real minus sign. */
export declare const fmt: Readonly<{
  /** A plain number with commas, and `digits` (0) decimals. */
  num(v: Num, opts?: { digits?: number }): string;
  /** Three figures and a K, M, B or T, from 10,000 up. */
  compact(v: Num, opts?: { digits?: number }): string;
  /** Dollars, shortened the same way. `{ compact: false }` writes them out. */
  money(v: Num, opts?: { compact?: boolean; digits?: number }): string;
  /** The shortest form, for the ticks of an axis. `{ unit: "$" }` for money. */
  tick(v: Num, opts?: { unit?: "" | "$" }): string;
  /** A ratio as a percent, with `digits` (1) decimals. `{ from: "percent" }` when the value is a percent already. */
  pct(v: Num, opts?: { digits?: number; from?: "ratio" | "percent" }): string;
  /** A change with its sign. `unit: "%"` takes a ratio, `"$"` shortens money, and any other word follows the number. A change of 0 says "No change"; `zero` sets other words, and null prints the number. */
  change(v: Num, opts?: { digits?: number; unit?: "" | "%" | "pp" | "$" | (string & {}); zero?: string | null }): string;
  /** A change in percentage points. */
  pp(v: Num, opts?: { digits?: number }): string;
  /** A number and its unit, for a sentence or a stat. In a table the unit goes in the head. */
  unit(v: Num, unit: string, opts?: { digits?: number }): string;
  /** Two values joined by an en dash. The third argument formats both. */
  range(a: Num, b: Num, f?: (x: Num) => string): string;
  /** A day. Takes a Date, a timestamp or "2026-03-30". */
  date(d: Date | string | number): string;
  /** A month. */
  month(d: Date | string | number): string;
  /** A fiscal year. */
  fy(year: number | string): string;
  /** A school year, from the year it ends. */
  sy(year: number): string;
  /** A short year, for a tight axis. */
  yy(year: number | string): string;
  /** A time of day, from hours since midnight. `{ noon: false }` writes 12 pm. */
  clock(h: number, opts?: { noon?: boolean }): string;
  /** A two-party margin, from the first party's share minus the second's. `parties` sets their letters. A tie is "Even". */
  margin(v: Num, opts?: { digits?: number; parties?: [string, string] }): string;
  /** The first letter as a capital. */
  cap(text: string): string;
  /** A place in a ranking. */
  ordinal(n: number): string;
}>;

/** A tiny line as an SVG string. null leaves the point out. Fewer than two values return an empty string. */
export declare function sparkline(values: Num[], opts?: {
  /** What a screen reader says. Leave it out only when the text beside it says the same. */
  label?: string;
  /** The bottom of the scale. Left out, the lowest value. Set it, and `max`, to compare lines in a table. */
  min?: number;
  /** The top of the scale. Left out, the highest value. */
  max?: number;
  /** A dot on the last value. Default true. */
  dot?: boolean;
  /** Shade a normal range: [low, high]. */
  band?: [number, number];
  /** Width of the drawing's own grid, not of the line on the page. Default 100. */
  width?: number;
  /** Height of the drawing's own grid. Default 24. */
  height?: number;
}): string;

type Key<R> = keyof R | ((row: R) => any);

/** Fills `el`, an `<ol>`, with labeled horizontal bars, one per row in the order given. Call it again to redraw. Returns `el`. */
export declare function bars<R>(el: HTMLElement, rows: R[], opts?: {
  /** The field with each row's name, or a function of the row. Default "label". */
  label?: Key<R>;
  /** The field with each row's number, or a function of the row. Default "value". */
  value?: Key<R>;
  /** The number as text. Default `fmt.num`, or `fmt.change` with `diverging`. */
  format?: (v: any, row: R) => string;
  /** The row the text is about: its label, a list of labels, or a test. It takes the story color and the rest turn gray. */
  focus?: string | string[] | ((row: R) => boolean);
  /** Which rows are estimates. Their bars are hatched. */
  est?: (row: R) => boolean;
  /** The value of a full-length bar. Default the largest value, so set it to give several lists one scale, or to end on a round number. */
  max?: number;
  /** A name for the list, for screen readers. */
  ariaLabel?: string;
  /** A muted second line under the name: a field, or a function of the row. */
  sub?: Key<R>;
  /** Makes each row a button and is called with the row picked. After a redraw the keyboard focus goes back to that row. */
  onPick?: (row: R) => void;
  /** Bars run from a center line: left below zero, right above, both on one scale that ends at `max`. */
  diverging?: boolean;
  /** With `diverging`: what each side means, `[left, right]`, or `[left, center, right]`. Drawn over the bars, with arrows. */
  ends?: [string, string] | [string, string, string];
  /** With `diverging`: the colors below and above zero. Default `["var(--chart-div-1)", "var(--chart-div-7)"]`. */
  colors?: [string, string];
  /** With `diverging`: `"dot"` puts a dot at the value in place of the bar. Default "bar". */
  mark?: "bar" | "dot";
  /** With `diverging`: what a row with no value says where its bar would be. Default "No data". */
  na?: string;
}): HTMLElement;

/** The numbers and markup `timeAxis()` returns. */
export interface TimeAxis {
  /** The `--bb-start` and `--bb-end` of the axis, as a `style` value for the `.bb-timerows`. */
  style: string;
  /** The axis `li`, then today's line and any others: the first children of the `.bb-timerows`. */
  html: string;
  /** The `--bb-from` and `--bb-to` of a bar, as a `style` value. An end that is a whole year, month or day runs to its last moment. */
  span(from: DateLike, to: DateLike): string;
  /** A date as a number for `--bb-at`. */
  at(date: DateLike): number;
  /** One more line, as an `li`. Empty when the date is off the axis. */
  line(date: DateLike, label?: string, color?: string): string;
  /** The ticks, as numbers for `--bb-at` and their labels. */
  ticks: { at: number; label: string }[];
  /** The number the axis starts at, in years. */
  start: number;
  /** The number the axis ends at, in years. */
  end: number;
}
/** A year (`1998` or `"1998"`), `"2026-03"`, `"2026-03-14"` or a Date. A number with decimals is a moment in that year. */
type DateLike = number | string | Date;
/** Turns dates into the numbers a `.bb-timerows` is placed with, and picks ticks for its axis: days, months or years, whichever fits. The axis runs from the start of `from` to the end of `to`. */
export declare function timeAxis(from: DateLike, to: DateLike, opts?: {
  /** The most ticks to draw. About 6 fit on a phone. Default 6. */
  count?: number;
  /** Draws a line at today's date: `true`, or the text for its label. Left out when today is off the axis. */
  today?: boolean | string;
  /** Other lines down the rows, each with its label and an optional color. */
  lines?: { at: DateLike; label: string; color?: string }[];
}): TimeAxis;

export interface Column<R = any> {
  /** A field, or a function of the row for a value worked out from it. */
  key: Key<R>;
  /** The column's name, as text. Default the key. */
  label?: string;
  /** Right-aligned. Default false. */
  numeric?: boolean;
  /** The value as text. A CSV file ignores it and takes the raw value. */
  format?: (v: any, row: R) => string;
}

/** The numbers behind a chart, as HTML: a compact table folded under a `<summary>`. Put it last in the `.bb-chart` figure. Everything in it is escaped. */
export declare function dataTable<R>(rows: R[], cols: Column<R>[], opts?: {
  /** A caption over the table. */
  caption?: string;
  /** The line to click. Default "Show data table". */
  summary?: string;
}): string;
/** CSV text from rows, with a header line. Without `cols`, every key of the first row. Values are written raw, not formatted. */
export declare function toCSV<R>(rows: R[], cols?: Column<R>[]): string;
/** Downloads rows as a CSV file, named `filename` ("data.csv" unless you say). `cols` picks, orders and labels the columns, as in `toCSV`. */
export declare function downloadCSV<R>(rows: R[], filename?: string, cols?: Column<R>[]): void;

export interface TableColumn<R = any> {
  /** The field to read from each row, and the column's name in `sort` and `total`. */
  key: string;
  /** The head, as HTML: `'Tax<span class="bb-unit">$ millions</span>'`. Default the key. */
  label?: string;
  /** The cell's raw value, when it isn't simply the field: a rate, a change. The column sorts by it and `csv()` writes it. */
  value?: (row: R) => any;
  /** The value as HTML: `(v) => fmt.num(v)`. Not called for a missing value. Without it the value is shown as is, escaped. */
  format?: (v: any, row: R) => string;
  /** The whole cell as HTML, missing values too. Replaces `format`; use it for a name with a dot, a link or a sparkline. */
  cell?: (row: R, v: any) => string;
  /** Text: left-aligned, and A to Z on the first click. Worked out from the first value that isn't missing, so set it only when that guess is wrong. */
  text?: boolean;
  /** This column names the row: its cells are `<th scope="row">`. Default false. */
  rowHeader?: boolean;
  /** A bar beside each number, scaled to the largest one shown. Default false. */
  bar?: boolean;
  /** Shade each cell by where it falls in the column. Needs `.bb-table--heat` in `className`. `clip` (0.05) is the share of rows at each end that get the lightest and darkest shade; `color` sets another hue. Default false. */
  heat?: boolean | { clip?: number; color?: string };
  /** Classes for one cell, from its value: `(v) => (v < 0 ? "bb-neg" : "")`. */
  cls?: (v: any, row: R) => string | undefined;
  /** Classes on the head and every cell of the column, such as a rule between groups or `bb-hide-sm`. */
  className?: string;
  /** More attributes on the cell: `{ tabindex: 0, "data-tip": "…" }`. true writes a bare attribute; null and false leave it off. */
  attrs?: (v: any, row: R) => Record<string, string | number | boolean | null | undefined> | null | undefined;
  /** The cell's `data-src`, for `sourceCells()`. */
  src?: (row: R) => string | number | null | undefined;
  /** false for a column that can't be sorted. Default true. */
  sort?: boolean;
  /** Sort by this instead of the value: a date behind a label, a name without its "The". */
  sortValue?: (row: R) => any;
  /** The column's name in a phone card. Default the label without its tags. */
  cardLabel?: string;
}
export interface TableTotal {
  /** The text of each cell, as HTML, by column key. */
  cells?: Record<string, string>;
  /** Over the rows or under them. Default "top". */
  position?: "top" | "bottom";
}
export interface TableOptions<R = any> {
  /** The columns, left to right. */
  columns: TableColumn<R>[];
  /** Makes the heads sort buttons, starting with this one. Leave it out to keep the rows in the order given. */
  sort?: { key: string; asc: boolean };
  /** Called when the reader sorts, to keep the choice in the address, say. */
  onSort?: (sort: { key: string; asc: boolean }) => void;
  /** Should a newly picked column start low to high? Text does and numbers don't, unless you say so. */
  firstAsc?: (key: string) => boolean;
  /** An id for each row, written as `data-id`. Needed for `window`, and for focus to return to a row after a redraw. */
  rowId?: (row: R) => string | number;
  /** Called when a row is clicked, or gets Enter or Space. Rows take a tab stop. */
  onRow?: (row: R, event: Event) => void;
  /** Which row to mark as picked (`.is-highlight`). */
  highlight?: (row: R) => boolean;
  /** Classes for a row, such as `is-prelim`. */
  rowClass?: (row: R) => string;
  /** One or more total rows, already formatted, or a function of all the rows that returns them. */
  total?: TableTotal | TableTotal[] | ((rows: R[]) => TableTotal | TableTotal[] | null);
  /** Raw rows drawn first, through the columns' own formats, as total rows. They stay put when the table is sorted. */
  pinned?: Array<R | null | false> | ((rows: R[]) => Array<R | null | false>);
  /** Cut a long ranking to its ends and the rows around `focus` (a `rowId`), with "⋯ n more" between. The other settings are those of `windowRows()`; `note` follows the count. Rows get a `rank`. */
  window?: { focus?: unknown; max?: number; edge?: number; tail?: number; around?: number; top?: number; note?: string };
  /** A row of names over groups of columns, left to right. Leave out `label` for a gap. */
  groups?: Array<{ label?: string; span?: number }>;
  /** Splits the rows into sections. Rows with the same `by(row)` go together under a merged header row, `label(key, rows)`,
   *  and sort within it; `total(key, rows)` returns a raw row that closes the section. Sections come in the order their
   *  keys first appear. Can't be combined with `window`. */
  sections?: {
    by: (row: R) => string | number;
    /** The merged row as HTML. */
    label?: (key: any, rows: R[]) => string;
    /** A raw row that closes the section. */
    total?: (key: any, rows: R[]) => R | null | undefined | false;
  };
  /** Show only this many rows until the reader asks for the rest. */
  limit?: number;
  /** The button that shows the rest. The table writes its label ("Show all 254") and hides it when there is no more. */
  more?: HTMLButtonElement;
  /** What to say when there are no rows, as HTML. */
  empty?: string;
  /** The table's caption, as HTML. */
  caption?: string;
  /** More classes on the table: "bb-table--compact bb-table--sticky". */
  className?: string;
  /** What a missing value shows. Default "–". */
  nullText?: string;
  /** Write a `data-label` on each cell, for `.bb-table--cards`. Default true. */
  labels?: boolean;
}
/** A data table the page redraws. `el` is a `<table>` to fill, or a box such as a `.bb-table-wrap` to draw one into. The page filters; the table sorts, formats and draws. */
export declare function table<R>(el: HTMLElement, opts: TableOptions<R>): {
  /** The element it draws into. */
  el: HTMLElement;
  /** Draw these rows, keeping the sort. `next` changes options at the same time. */
  update(rows: R[], next?: Partial<TableOptions<R>>): any;
  /** Sort from code. Low to high when `asc` is true. */
  sort(key: string, asc?: boolean): any;
  /** The rows on show, in order. */
  rows(): R[];
  /** Download every row in the current order as a CSV file, with raw values. */
  csv(filename?: string): void;
};

/** Makes text safe to put in HTML: `&`, `<`, `>` and double quotes are escaped, and a missing value becomes "". Use it for every name or note that goes into a template string. */
export declare function esc(text: unknown): string;

/** Round ticks from min (0) to at or just past `top`, about `count` (4) of them. `niceTicks(873)` gives `{ min: 0, max: 1000, ticks: [0, 250, 500, 750, 1000] }`. */
export declare function niceTicks(top: number, count?: number, min?: number): {
  /** The first tick: the bottom of the axis. */
  min: number;
  /** The last tick: the top of the axis. */
  max: number;
  /** Every tick. */
  ticks: number[];
};
/** A long ranking cut to its ends and the rows around one of them. Takes rows already sorted, gives each a `rank` (written on the row itself), and puts `{ gap: n }` where n rows were left out. */
export declare function windowRows<R extends Record<string, any>>(sorted: R[], focus: unknown, opts?: {
  /** A list this long or shorter comes back whole. Default 36. */
  max?: number;
  /** Rows kept at each end. Default 8. */
  edge?: number;
  /** Rows kept at the bottom, when that should differ from `edge`. */
  tail?: number;
  /** Rows kept on each side of the focus. Default 4. */
  around?: number;
  /** Keep the first n rows and the focus, and nothing else: a "top 10, plus yours" list. */
  top?: number;
  /** The field `focus` is matched against, or a function of the row. Default "id". */
  key?: string | ((row: R) => unknown);
}): Array<(R & { rank: number }) | { gap: number }>;

export interface StackedBarRow {
  /** What `focus` and `onPick` know the row by. */
  id?: string | number;
  /** The row's name, as HTML. Default the id. */
  label?: string;
  /** Stacked: a number for each series key. Missing and negative values draw nothing. */
  values?: Record<string, number | null | undefined>;
  /** Dumbbell: the start. */
  from?: number | null;
  /** Dumbbell: the end. */
  to?: number | null;
  /** The tip's title, as HTML. Default the label. */
  title?: string;
  /** What the value column shows, as HTML, in place of the formatted total. */
  value?: string;
  /** More HTML at the end of the tip. */
  extra?: string;
  /** Words in place of a bar: "not reported". */
  na?: string | null;
  /** false: this row can't be picked. Default true. */
  pick?: boolean;
  /** The whole tip for this row, as HTML. */
  tip?: string;
  /** Instead of everything above: draws "⋯ n more". */
  gap?: number;
  [k: string]: unknown;
}
/** Bars on a shared axis, in HTML: stacked by series, as shares of 100%, or two values per row. Draws into `el` (an element or its id); call it again to redraw. Returns `el`. */
export declare function stackedBars<R extends StackedBarRow>(el: HTMLElement | string, rows: R[], opts?: {
  /** The parts of each bar, left to right: the key in `values`, a name and a color. */
  series?: Array<{ key: string; label: string; color: string }>;
  /** Total or reference rows held at the top. They can't be picked. */
  head?: R[];
  /** The id of the row being followed. */
  focus?: unknown;
  /** Draw every bar to 100%. Default false. */
  share?: boolean;
  /** Parts of a whole, or two values joined by a line. Default "stacked". */
  variant?: "stacked" | "dumbbell";
  /** A value as text, in the value column and the tip. Default `fmt.num`. */
  format?: (v: number, row: R) => string;
  /** A tick as text. Without it ticks use `format`, or percents when the axis is a share or a dumbbell's. */
  axisFormat?: (v: number) => string;
  /** The value column as HTML, when it isn't the total. */
  value?: (row: R, total: number) => string;
  /** The end of the axis, rounded up to a tick. Set it to give several lists one scale. */
  max?: number;
  /** End the axis at this quantile (.9, say) so a few very large rows don't flatten the rest. Their bars run past it and fade. `head` rows and the focus always fit. */
  clip?: number;
  /** The rows to take the scale from, when `rows` is a filtered part of them. */
  scaleRows?: R[];
  /** Dumbbell: the values at the two ends of the axis. Default [0, 1]. */
  domain?: [number, number];
  /** About how many ticks. Default 5, or 3 when the list is under 520px wide. */
  ticks?: number;
  /** Cut a long list around the focus: true, or the options of `windowRows()`. Default false. */
  window?: boolean | { max?: number; edge?: number; around?: number };
  /** Show each row's `rank` before its name. On by itself with `window`. */
  rank?: boolean;
  /** Column widths, as pixels or CSS lengths. `labelSm` and `valueSm` apply under 520px. */
  columns?: { label?: number | string; value?: number | string; labelSm?: number | string; valueSm?: number | string };
  /** Dumbbell: the color of the end dot. Default `var(--chart-1)`. */
  color?: string;
  /** A name for the list, for screen readers. */
  label?: string;
  /** The floating tip: false for none, or a function that returns its HTML. Default true. */
  tip?: boolean | ((row: R, total: number) => string);
  /** The name of the tip's last line, or false to leave it out. Default "Total". */
  total?: string | false;
  /** Makes each name a button, and is called with the row that was pressed. */
  onPick?: (id: R["id"], row: R) => void;
}): HTMLElement;

export interface TableHTMLCellSpec {
  /** What the cell shows. */
  html?: string | number | null;
  /** Its `data-src`, for `sourceCells()`. */
  src?: string | number | null;
  /** Classes on the cell. */
  cls?: string;
  /** Inline style, such as `--bb-heat:.6`. */
  style?: string;
}
export type TableHTMLCell = string | number | null | undefined | TableHTMLCellSpec;
/** A table that won't be redrawn, as HTML, from cells the page has already formatted. The first column is text and the rest are numbers. A row is an array of cells, or `{ cells, cls }` to give it a class such as `is-total`; a cell is HTML, or an object like the one below. */
export declare function tableHTML(head: Array<string | number | null | undefined | TableHTMLCellSpec>, rows: Array<TableHTMLCell[] | { cells: TableHTMLCell[]; cls?: string } | null | false>, opts?: {
  /** More classes on the table. */
  className?: string;
  /** The first cell of each row is its `<th scope="row">`. Default false. */
  rowHeader?: boolean;
  /** What a missing value shows. Default "–". */
  nullText?: string;
  /** A caption, as HTML. */
  caption?: string;
}): string;

/** One line in a tip: the label left, the value right in bold. Both are HTML, so `esc()` names from data. */
export declare function tipRow(label: string, value: string | number | null | undefined, opts?: {
  /** A color swatch before the label. */
  color?: string;
  /** A rule above, for a total. Default false. */
  total?: boolean;
}): string;
/** The inside of a tip, as HTML. Every part is optional. Each is HTML, so `esc()` names from data. */
export declare function tipHTML(opts?: {
  /** What the mark is, in bold. */
  title?: string;
  /** Its number, large. */
  value?: string;
  /** A line under the value: what it counts. */
  sub?: string;
  /** Lines of label and value: `[label, value, color]` or `{ label, value, color, total }`. null is left out. */
  rows?: Array<[string, string | number | null | undefined, string?] | { label: string; value: string | number | null | undefined; color?: string; total?: boolean } | null | false>;
  /** Plain sentences, muted. */
  lines?: Array<string | null | undefined>;
  /** A last line in italics, such as "Click to follow this county". */
  note?: string | false | null;
}): string;
export interface StatTile {
  /** The name of the measure. Plain text. */
  label: string;
  /** The number, already formatted. HTML. A missing value prints as –. */
  value: string | number;
  /** The unit, smaller and muted after the number. Plain text. */
  unit?: string;
  /** What the number is compared to. HTML: put the compared figure in `<b>`. */
  compare?: string;
  /** The change since last time. `dir` adds the arrow and the word a screen reader hears, `text` is HTML, and `tone` says whether the change is good or bad. */
  delta?: { dir?: "up" | "down"; text: string; tone?: "success" | "danger" };
  /** A bar filled to `v` with a tick at `ref`, both from 0 to 1. */
  meter?: { v: number; ref?: number };
  /** The markup from `sparkline()`. Drawn in the story color when `focus` is on. */
  spark?: string;
  /** A muted line at the bottom. HTML. */
  note?: string;
  /** Draws the meter and the sparkline in the story color. For one stat per page. */
  focus?: boolean;
}
/** One stat as an HTML string, for a figure that stands alone beside text or in a panel. */
export declare function statHTML(tile: StatTile): string;
/** Fills el with a row of stats and gives it the class `bb-stats`. False and null tiles are skipped, so a tile can depend on a condition. Returns el. */
export declare function stats(el: HTMLElement, tiles: Array<StatTile | null | false | undefined>): HTMLElement;

export interface KvRow {
  /** The name, as HTML. */
  label: string;
  /** The value, as HTML. A missing one shows an en dash. */
  value?: string | number | null;
  /** A muted second line under the name, as HTML. */
  sub?: string;
  /** Classes on the value, such as `bb-neg`. */
  cls?: string;
  /** Makes the row a button, when the list has an `onPick`. */
  key?: string | number;
  /** `data-*` attributes for the row: `{ id: 48439 }` writes `data-id`. */
  data?: Record<string, string | number>;
}
export type KvItem = [string, string | number | null | undefined] | KvRow;
export interface Fact {
  /** The name, as HTML. */
  label: string;
  /** The value, as HTML. A missing one shows an en dash. */
  value?: string | number | null;
  /** A line under the value, as HTML. */
  note?: string;
  /** A color for a dot before the name. */
  swatch?: string;
  /** The dot's shape. Default "square". */
  shape?: "square" | "diamond" | "ring";
}
export type FactItem = [string, string | number | null | undefined] | Fact;
/** A `.bb-facts` grid as HTML. An item is `[name, value]` or an object; null and false items are skipped, so `cond && [...]` works. */
export declare function factsHTML(items: Array<[string, string | number | null | undefined] | Fact | null | false | undefined>, opts?: {
  /** More classes on the list. */
  className?: string;
}): string;
/** A `.bb-kv` list as HTML. An item is `[name, value]` or an object; null and false items are skipped, so `cond && [...]` works. */
export declare function kvHTML(items: Array<[string, string | number | null | undefined] | KvRow | null | false | undefined>, opts?: {
  /** A small heading over the list, as HTML. */
  title?: string;
  /** A hairline under each row. Default false. */
  ruled?: boolean;
  /** Write rows that have a `key` as buttons. `kvList()` turns this on when it has an `onPick`. Default false. */
  interactive?: boolean;
  /** More classes on the list. */
  className?: string;
}): string;
/** Draws the same list into `el`. Call it again to redraw. Returns `el`. */
export declare function kvList(el: HTMLElement, items: Array<[string, string | number | null | undefined] | KvRow | null | false | undefined>, opts?: {
  /** A small heading over the list, as HTML. */
  title?: string;
  /** A hairline under each row. Default false. */
  ruled?: boolean;
  /** More classes on the list. */
  className?: string;
  /** Called with a row's `key` when it is clicked, or gets Enter or Space. */
  onPick?: (key: string, item: KvItem | undefined) => void;
}): HTMLElement;

/** A token's current value, for a canvas or a library that can't read `var()`. Takes `"--ink"` or `"ink"`. `el` is where to read it (the page), which matters inside a section with its own palette. */
export declare function cssVar(name: string, el?: Element): string;

/** Sort buttons for a table the page writes itself. Clicks are caught once on `box`, the element the table is drawn into, so it can be redrawn freely; focus goes back to the head that was pressed. The page keeps the sort and orders its own rows. */
export declare function sortHeaders(box: Element, opts: {
  /** Returns the current sort. */
  get(): { key: string; asc: boolean };
  /** Called with the new sort. Save it and redraw. */
  set(sort: { key: string; asc: boolean }): void;
  /** Should a newly picked column start low to high? Return true for text. Without it every column starts high to low. */
  firstAsc?: (key: string) => boolean;
}): {
  /** One head cell as HTML, with `aria-sort` when it is the sorted one. `label` is HTML and `cls` goes on the `th`. */
  th(key: string, label: string, cls?: string): string;
};
/** Ties controls to the keys of a plain object, both ways. A control is an element, its id, or the name of a radio group: a `.bb-seg`, radios, a select, a checkbox, or an input. An object with a `set()`, such as the one `yearPicker()` returns, is only kept in step; its own `onChange` sets the state. */
export declare function bindControls<S extends Record<string, any>>(state: S, controls: Record<string, Element | string | { set(v: any): void }>, opts?: {
  /** Called after a control has set its key. Redraw here. */
  onChange?: (key: string, value: unknown, state: S) => void;
  /** Turns a control's raw value into the state's. Without it a picked value takes the type the key already has: number, boolean or string. */
  read?: (key: string, raw: string | boolean) => unknown;
}): {
  /** Put the controls back in step after the state changed elsewhere. */
  show(): void;
};
/** Fills a `<select>` with years, newest first, or a `.bb-chips` box with one chip a year, oldest first. `root` is the element or its id. ArrowLeft and ArrowRight step the year from anywhere on the page but a field. */
export declare function yearPicker(root: Element | string, opts?: {
  /** The years to offer, oldest first. Gaps are fine. */
  years?: number[];
  /** The year picked at the start. Without it, the last of `years`. */
  value?: number;
  /** The text for a year, such as `fmt.fy` for FY2024. Default `String`. */
  label?: (y: number) => string;
  /** A tooltip for each chip. Not used on a `<select>`. */
  title?: (y: number) => string;
  /** Called when the reader picks or steps to another year. Not called by `set()`. */
  onChange?: (y: number) => void;
  /** `false` leaves the arrow keys alone, for a second picker or a page that uses them. Default `true`. */
  keys?: boolean;
}): {
  readonly value: number;
  readonly years: number[];
  /** Move to a year without calling `onChange`. Pass a new list of years to redraw the options. */
  set(y: number, years?: number[]): any;
};
/** Wires the `role="tab"` buttons in `root`: marks the picked one, shows only its `aria-controls` panel, makes the row one tab stop, and moves with the arrow keys, Home and End. A tab's value is its `data-value`, or its position from "0". */
export declare function tabs(root: Element, opts?: {
  /** The tab picked at the start. Without it, the one marked `aria-selected="true"`, or the first. */
  value?: string;
  /** Called when the reader picks a tab: draw a panel here if drawing it is slow. */
  onChange?: (value: string) => void;
}): {
  /** The picked tab. */
  value: string;
  /** Pick a tab. `fire` also calls `onChange`. */
  set(v: string | number, fire?: boolean): any;
};
/** Fills a `.bb-toc` with links to the page's section headings, unless it already has links, and marks the section being read with `aria-current` as the page scrolls. In a list that scrolls, the marked link stays in view. A link hides while its section is hidden. */
export declare function toc(el: Element, opts?: {
  /** Selector for the headings to list; each needs an `id`. A `data-toc` attribute on one gives a shorter link text. Default "main h2[id]". */
  headings?: string;
  /** Where to look for them. Default the document. */
  root?: ParentNode;
  /** Height in pixels of anything pinned at the top, so a section counts as reached when it clears it. Not needed when the page sets `scroll-padding-top` for it, which `toc()` reads. Default 0. */
  offset?: number;
  /** The element that scrolls, when it isn't the page: the main pane of an app with a fixed frame. */
  scroller?: Element;
}): {
  /** Check again now. It runs by itself when the page scrolls, resizes or changes height. */
  update(): void;
  /** The id of the section being read, or null above the first. */
  readonly current: string | null;
  /** Stop listening. */
  destroy(): void;
};
/** A block in one column. Its size is the larger of what flows in and out. */
export interface SankeyNode {
  /** What links point at. */
  id: string;
  /** Its column, from 0. */
  col: number;
  /** Its name. null for no label. */
  label?: string | null;
  /** The block's color. Left out, muted ink. */
  color?: string;
  /** 0 to 1. */
  opacity?: number;
  /** Fade it, when the reader picked something else. */
  dim?: boolean;
  [k: string]: unknown;
}
/** A band between two nodes. */
export interface SankeyLink {
  /** The id of the node it leaves. */
  source: string;
  /** The id of the node it reaches. */
  target: string;
  /** How much. Zero and less isn't drawn. */
  value: number;
  /** Left out, its source's color. */
  color?: string;
  /** Multiplies the band's own strength, 0 to 1. */
  opacity?: number;
  /** Fade it, when the reader picked something else. */
  dim?: boolean;
  [k: string]: unknown;
}
/** Draw flows between columns, in a `.bb-sankey` box or an `<svg>`. Call it again to redraw. */
export declare function sankey(target: Element, opts: {
  /** The blocks. They keep this order within their column. */
  nodes: SankeyNode[];
  /** The bands between them. */
  links: SankeyLink[];
  /** Each column's left edge, in drawing units. Left out, spread over the middle half. */
  columns?: number[];
  /** Width of the drawing. It scales to its box. Default 900. */
  width?: number;
  /** Height of the drawing. Default 430. */
  height?: number;
  /** Width of the blocks. Default 14. */
  nodeWidth?: number;
  /** Space between blocks in a column. Default 12. */
  gap?: number;
  /** The least room each block gets, so a two-line label fits beside a thin one. 24 suits stacked labels. Default 0. */
  minSlot?: number;
  /** Up to this much more space between blocks, when a column has room. Default 0. */
  spread?: number;
  /** "center" centers short columns. Default "top". */
  align?: "top" | "center";
  /** The total that fills the height. Fix it to compare years. Left out, the biggest column's total. */
  max?: number;
  /** Trim the height to what is drawn. Default false. */
  fit?: boolean;
  /** The least height with `fit`. Default 260. */
  minHeight?: number;
  /** "ribbon" fills each band; "stroke" draws one curve as wide as its value. Default "ribbon". */
  link?: "ribbon" | "stroke";
  /** "stacked" puts the value under the name, "inline" beside it. Default "stacked". */
  labels?: "stacked" | "inline";
  /** Return false to leave out a node's label, such as on thin ones. */
  labelIf?: (n: any) => boolean;
  /** Text for values. */
  format?: (v: number) => string;
  /** Text for one node's value, in place of `format`. The node has `value` and `share`, its part of the column. */
  value?: (n: any) => string | null;
  /** A line over the middle column, such as the total. */
  header?: string;
  /** What a screen reader calls the diagram. Say what flows where. */
  label?: string;
  /** HTML for the tip, from `tipHTML()`. It gets a node, or a link with `link: true`, `source`, `target` and `share` (its part of the source). */
  tip?: (d: any) => string | null | undefined | false;
}): { nodes: any[]; links: any[]; totals: number[]; k: number; height: number };
/** A `.bb-seg` for a page preference that is remembered between visits. It draws the options, sets an attribute on `<html>` and saves the choice. `themeToggle()` is one of these. */
export declare function prefToggle(el: Element, opts: {
  /** The `localStorage` key the choice is saved under. */
  key: string;
  /** The attribute to set on `<html>`, such as "data-density". The first option removes it. */
  attr: string;
  /** `[value, label]` pairs. The first is the page's normal look. */
  options: Array<[string, string]>;
  /** The group's accessible name. */
  label?: string;
  /** What to use before the reader picks. Without it, the first option. */
  fallback?: string;
  /** Called after the reader picks. */
  onChange?: (v: string) => void;
}): {
  /** The picked option. */
  value: string;
  /** Press a button. Only `fire: true` sets the attribute and saves it. */
  set(v: string, fire?: boolean): void;
};
/** Calls `fn(width)` once the window's width has settled somewhere new. It ignores small changes and a phone's toolbar sliding away. Returns a function that stops listening. */
export declare function onResize(fn: (width: number) => void, opts?: {
  /** The smallest change that counts, in pixels. Default 40. */
  min?: number;
  /** How long the width has to hold still, in milliseconds. Default 150. */
  delay?: number;
}): () => void;
/** Is the page dark now? Looks at `data-theme` on `<html>`, then at the system setting when there is none. */
export declare function isDark(): boolean;
/** Fetches and parses a JSON file once: later calls with the same address share the first load. Rejects with the address and status when the server answers with an error, and forgets a failed load so the next call tries again. */
export declare function loadJSON<T = any>(url: string, opts?: {
  /** false fetches again on every call. Default true. */
  cache?: boolean;
}): Promise<T>;
/** A random number generator that repeats: call the function it returns for the next number from 0 up to 1. The same whole-number seed gives the same numbers, so scattered dots land in the same places on every redraw. */
export declare function rng(seed: number): () => number;
/** Is a point inside an area? The area is a list of rings; a ring inside another is a hole. */
export declare function insideRings(rings: (ArrayLike<number> | [number, number][])[], x: number, y: number): boolean;
/** A ring's area, in square units of its coordinates. Positive or negative by the direction it was drawn, so take `Math.abs()` for a size. */
export declare function ringArea(ring: ArrayLike<number> | [number, number][]): number;
/** A ring's center of area, as `[x, y]`. In a bent or hollow shape it can fall outside; check with `insideRings()` before you put a label there. */
export declare function ringCentroid(ring: ArrayLike<number> | [number, number][]): [number, number];
/** An alert as an HTML string, with the icon for its tone. */
export declare function alertHTML(opts: {
  /** `info`, `success`, `warning` or `danger`, each with an icon. Any other `bb-alert--` modifier works too, with no icon. Default "info". */
  tone?: string;
  /** One sentence that makes sense alone. HTML. */
  title?: string;
  /** What to do next. HTML. */
  body?: string;
  /** The ARIA role. When left out it is `alert` for `danger`, which screen readers announce at once, and `note` for the rest. */
  role?: string;
  /** Extra classes. */
  className?: string;
}): string;
export interface UrlState<S> {
  /** The live state. Read it anywhere. After changing it directly, call `write()`. */
  state: S;
  /** A copy of the state. */
  get(): S;
  /** Change some keys, write the address and tell the subscribers. */
  set(patch: Partial<S>): UrlState<S>;
  /** Change some keys and write the address, without telling the subscribers. For a page that redraws itself. */
  write(patch?: Partial<S>): UrlState<S>;
  /** Call a function after every change, including the back button. Returns a function that stops it. */
  subscribe(f: (state: S) => void): () => boolean;
  /** Tie controls to keys, both ways, as `bindControls()` does. `"from,to"` gives a control such as `yearRange()` both values. */
  bind(controls: Record<string, Element | string | { set(v: any): void }>): UrlState<S>;
}
/** Keeps the view (filters, sort, the picked row) in the address, so a link opens the same view. Each key takes its type from its default: number, true or false, text, or a list of text. A key that equals its default is left out of the address. */
export declare function urlState<S extends Record<string, number | boolean | string | string[] | null>>(defaults: S, opts?: {
  /** Add each change to the browser's history, so the back button undoes it. Default false. */
  push?: boolean;
  /** Keep the state after the `#`, as `#year=2024&county=48439`, instead of after the `?`. For links to its own sections on such a page, call `anchors()`. Default false. */
  hash?: boolean;
  /** Keep these keys after the `#` as parts of a path, in this order: `["view", "id"]` reads `#county/48439`. */
  path?: Array<keyof S & string>;
  /** Shorter or clearer names in the address: `{ sel: "county" }`. */
  names?: Partial<Record<keyof S & string, string>>;
  /** Turns the text in the address into a value, for keys whose default doesn't show the type. A null default reads as text. */
  parse?: Partial<Record<keyof S & string, (raw: string) => unknown>>;
}): UrlState<S>;

/** Gives every heading, figure and table in a report a link to itself: a small icon after its title. A click puts the link in the address and copies it. Titles and tables that a script redraws get theirs back. On a page that keeps its settings after the `#`, the link keeps them, as `#year=2024&at=results`. A page opened from such a link goes to that part, and opens a `<details>` around it. */
export declare function anchors(root?: Element, opts?: {
  /** What gets a link. A figure's own title and data table don't get a second one. Default "h2, h3, h4, figure, .bb-chart, table". */
  select?: string;
  /** What to leave alone, with everything in it. Default "dialog, [data-no-anchor]". */
  skip?: string;
  /** The start of each link's name for screen readers; the title follows. Default "Copy link to". */
  label?: string;
  /** The words shown once the link is copied. Default "Link copied". */
  done?: string;
}): {
  /** Take the links away and stop listening. */
  destroy(): void;
};
/** Makes a button copy a link to the page as it is now. The label says it worked for a second and a half, and a screen reader hears it. */
export declare function copyLink(button: HTMLButtonElement, opts?: {
  /** What to copy, read at the click. Without it, the page's address. */
  url?: () => string;
  /** What the button says once it has copied. Default "Link copied". */
  done?: string;
}): void;

/** Draws the Auto, Light and Dark buttons, or takes over the ones `bluebonnet-theme.js` drew. Sets `data-theme` on `<html>` (removed for Auto) and remembers the choice. */
export declare function themeToggle(el: HTMLElement, opts?: {
  /** The `localStorage` key. Use the same one as `data-bb-theme-key`. Default "bb-theme". */
  key?: string;
  /** Called after a pick, and when the system's setting flips while on Auto. For things drawn with resolved colors. */
  onChange?: (theme: "auto" | "light" | "dark") => void;
  /** The theme before the reader picks. Without it, the element's `data-bb-theme-default`, or Auto. */
  fallback?: "auto" | "light" | "dark";
}): {
  /** The picked theme: "auto", "light" or "dark". */
  value: string;
  /** Press a button. Only `fire: true` changes the theme and saves it. */
  set(v: string, fire?: boolean): void;
};
/** Wires a `.bb-seg` of `<button data-value>`s: one pressed at a time, and the arrow keys move between them. */
export declare function segmented(root: HTMLElement, opts?: {
  /** Called with the `data-value` the reader picks. */
  onChange?: (value: string) => void;
  /** The option pressed at the start. Without it, the one marked `aria-pressed="true"`, or the first. */
  value?: string;
}): {
  /** The picked option. */
  value: string | undefined;
  /** Press an option. `fire` also calls `onChange`. */
  set(value: string, fire?: boolean): void;
};

/** Builds a range with two thumbs on one track inside `root`, for years or any other whole steps. */
export declare function yearRange(root: HTMLElement, opts: {
  /** The first year on the track. */
  min: number;
  /** The last year on the track. */
  max: number;
  /** Where the left thumb starts. Without it, `min`. */
  from?: number;
  /** Where the right thumb starts. Without it, `max`. */
  to?: number;
  /** Years between stops. Default 1. */
  step?: number;
  /** What the range is of. A screen reader hears it on each thumb: "Years, from". Default "Years". */
  label?: string;
  /** Called with `[from, to]` as a thumb moves and at each step while playing. Not called by `set()`. */
  onChange?: (range: [number, number]) => void;
  /** Adds a play button that slides the range a step at a time to `max`, keeping its width. From the end it starts over. Default `false`. */
  play?: boolean;
  /** Milliseconds between steps while playing. Default 700. */
  interval?: number;
}): {
  get(): [number, number];
  /** Move both thumbs without calling `onChange`. */
  set(range: [number, number]): void;
  /** Start playing. */
  play(): void;
  /** Stop playing. */
  stop(): void;
  readonly playing: boolean;
};

/** Numbers every `.bb-fn` marker in root by its source's place in the list, and adds a ↩ link from each source back to the first marker that uses it. Call it once, after the page's text is in place. */
export declare function footnotes(root?: ParentNode): void;
/** Opens every closed `<details>` in root before the page prints and closes them again after, so methods and data tables reach the paper. Call it once. */
export declare function printReady(root?: ParentNode): void;

/** Call fn when the OS light/dark setting or data-theme on <html> changes. Returns a function that stops listening. */
export declare function onThemeChange(fn: () => void): () => void;
export interface SourceSpec {
  /** What the document is: "Parkland Health, audited statements, FY2024". */
  title: string;
  /** Where in it: the page, the table, the line. One string per line, as text. */
  lines?: string[];
  /** Links to the document, shown in the dialog. */
  links?: { href: string; label: string }[];
}
/** Lets numbers show where they come from: a preview on hover or focus, and a dialog with the links on click, Enter or Space. Works on every matching element on the page, including ones drawn later. `lookup` is given the element and returns its source, or null for none. Call it once. */
export declare function sourceCells(lookup: (el: Element) => SourceSpec | null | undefined, opts?: {
  /** Look only inside this element. Default the page. */
  root?: Document | Element;
  /** Which elements have a source. Default "[data-src]". */
  selector?: string;
  /** The hint at the foot of the preview; "" for none. Default "Click the number (or press Enter) for the source links." */
  note?: string;
  /** The dialog's button. Default "Close". */
  closeLabel?: string;
}): {
  /** Open the dialog for an element from code. */
  open(el: Element): void;
  /** Hide the preview. */
  hide(): void;
};
/** Gives the rows of every `.bb-table--rows` under `root` a tab stop, and makes Enter and Space click them, so one click handler is enough. Covers rows drawn later. Skips gap, total and section rows. When the click redraws the table, focus goes back to the row whose first `data-*` value is the same. Call it once. `table()` does this for its own rows. */
export declare function clickableRows(root?: Document | Element): void;

/** Add one `.bb-tip` to the page, for marks you draw yourself. Make one and use it for every mark. It hides when the page scrolls, unless `showFor` put it on a mark that has keyboard focus. */
export declare function floatingTip(opts?: {
  /** Pixels from the pointer. Default 14. */
  offset?: number;
  /** The least distance from the edge of the window, in pixels. Default 8. */
  margin?: number;
}): {
  /** The tip itself. */
  el: HTMLDivElement;
  /** Show it beside a point, in window coordinates (`event.clientX`, `event.clientY`). `yAbove` is where to flip to when there is no room below. */
  show(html: string, x: number, y: number, yAbove?: number): void;
  /** Show it under an element, for a mark reached with the keyboard. */
  showFor(el: Element, html: string): void;
  /** Move it with the pointer without drawing it again. */
  move(x: number, y: number, yAbove?: number): void;
  /** Hide it. */
  hide(): void;
};

export interface ComboboxOptions<T> {
  /** Everything that can be picked, in the order matches should appear. An array or a function that returns one. */
  items?: T[] | (() => T[]);
  /** The text shown and matched for an item. Default `String`. */
  label?: (item: T) => string;
  /** Plain text at the right of each suggestion, such as "4.8M people". */
  meta?: (item: T) => string | number | null | undefined;
  /** Called when the reader picks an item, by a click or Enter. Not called by `set()`. */
  onPick?: (item: T) => void;
  /** Called when the choice is cleared (× button, or Enter on an empty field). */
  onClear?: () => void;
  /** Most suggestions to show. Default 10. */
  limit?: number;
  /** What an empty field lists when it takes focus. Without it, the first `limit` items. */
  defaults?: T[] | (() => T[]);
  /** Changes the trimmed, lowercased query before matching: `(q) => q.replace(/ county$/, "")`. */
  normalize?: (query: string) => string;
  /** Text when nothing matches. Default "No matches". */
  empty?: string;
  /** The clear button's accessible name and tooltip, such as "Show all counties". Default "Clear". */
  clearLabel?: string;
  /** `false` when something is always picked, so the × button never shows. Default `true`. */
  clearable?: boolean;
}

export interface Combobox<T> {
  /** The input. */
  input: HTMLInputElement;
  /** The suggestion list. */
  list: HTMLUListElement;
  /** The current choice, or null. */
  readonly value: T | null;
  /** Show an item (or null) as the choice, without calling `onPick` or `onClear`. For a choice made elsewhere, such as a table row or the address. */
  set(item: T | null): void;
  /** Clear the choice and call `onClear`. */
  clear(): void;
  /** Open the list. */
  open(): void;
  /** Close the list. */
  close(): void;
}

/**
 * Gives an input its own suggestion list and a clear button. Labels that start with what was typed come first, then labels
 * that contain it, each in the order of `items`, with the matched part in bold.
 */
export declare function combobox<T>(input: HTMLInputElement, opts?: ComboboxOptions<T>): Combobox<T>;

/** One row of a heat strip. */
export interface HeatStripRow {
  /** What `selected` and `onSelect` use. */
  key: string;
  /** The name at the left. Keep it short: it has 6rem, 4.25rem on phones. */
  label: string;
  /** One value per period, starting at `start`. null for none. */
  values: (number | null)[];
  /** "lg" for a taller row, for the summary at the top. */
  size?: "lg";
  /** Space above this row. Default false. */
  gap?: boolean;
  [extra: string]: unknown;
}
/** Draw rows of colored cells, one per period, on one time axis. Call it again to redraw. */
export declare function heatStrip(el: HTMLElement, opts: {
  /** The rows, top first. */
  rows: HeatStripRow[];
  /** The period of the first value, such as the first year. Default 0. */
  start?: number;
  /** Which periods to label under the strip, in the same units as `start`. */
  ticks?: number[];
  /** A cell's color, from `continuous()` or `bins()`. null leaves it empty. */
  color: (value: number, row: HeatStripRow, index: number) => string | null;
  /** HTML for the tip over a cell, from `tipHTML()`. "" for none. */
  tip?: (row: HeatStripRow, index: number) => string;
  /** The key of the picked row. */
  selected?: string;
  /** Called with a row's key when its label is pressed. With it the labels are buttons. */
  onSelect?: (key: string) => void;
  /** What a screen reader calls the strip. Say what the colors mean. */
  label?: string;
}): HTMLElement;

/** Fill an `<ol>` with the notes that `noteBadges()` numbers on the chart. With no notes it hides. A note is `{ n, title, when, text, source, href }`. */
export declare function chartNotes(
  el: HTMLElement,
  notes: { n: number | string; title: string; when?: string; text?: string; source?: string; href?: string }[],
  opts?: {
    /** What a screen reader calls the list. Default "Notes on the chart". */
    label?: string;
  },
): HTMLElement;

/** One scene of a narrated explainer. Give length, or start (seconds on the timeline). */
export interface PlayerScene {
  /** The scene's title, for the caption and the chapter list. */
  title?: string;
  /** Its label in the chapter list, when the title is too long for one. */
  chapter?: string;
  /** How long the scene lasts, in seconds. */
  length?: number;
  /** When it starts, in seconds on the timeline. Without one, it starts where the scene before ends. */
  start?: number;
  /** The caption line, as text. */
  caption?: string;
  /** The caption line, as HTML. */
  html?: string;
  /** Caption lines timed to the narration, in seconds into the scene. */
  cues?: { start: number; text: string; end?: number }[];
  /** URL of a narration clip that starts with the scene. */
  audio?: string;
  /** Seconds into the scene where its move ends. When the reader pauses or steps to the scene, the clock still runs to there. */
  settle?: number;
  /** Anything else the page needs. `render()` gets the whole scene. */
  [extra: string]: unknown;
}

export interface PlayerInfo {
  /** The scene drawn, from 0. */
  index: number;
  /** When it starts, in seconds. */
  start: number;
  /** How long it lasts, in seconds. */
  length: number;
  /** Seconds on the timeline. */
  time: number;
  /** The length of the timeline, in seconds. */
  total: number;
  /** Whether it is playing. */
  playing: boolean;
  /** False while the start button covers the poster. */
  started: boolean;
  /** Whether the reader asks for less motion. */
  reduced: boolean;
  /** Why this frame is drawn: the clock ran (`tick`), the reader moved the slider (`seek`), stepped or picked a chapter (`jump`), or the page called `draw()`. */
  cause: "tick" | "seek" | "jump" | "draw";
}

export interface PlayerOptions<S extends PlayerScene = PlayerScene> {
  /** The scenes, in order. */
  scenes: S[];
  /** Draws the picture at `t` seconds into the scene, from those numbers alone. */
  render: (t: number, scene: S, info: PlayerInfo) => void;
  /** One narration clip for the whole timeline: a URL or an `<audio>`. For a clip per scene, set `audio` on the scenes. */
  audio?: string | HTMLMediaElement | null;
  /** The length of the timeline in seconds, when the last scene has a start and no length. */
  duration?: number;
  /** The chapter list. Without it, a `.bb-player__chapters` right after the player or inside it. */
  chapters?: HTMLElement | null;
  /** Writes the line above the title, such as "Chapter 2 of 8", which is what it writes by itself. `null` leaves it alone. */
  kicker?: ((scene: S, index: number, count: number) => string) | null;
  /** What a chapter button starts with: its start time, or 1, 2, 3. Default `"time"`. */
  numbers?: "time" | "index";
  /** The caption line before the first play, when there is a start button. */
  idle?: string;
  /** Which moment to draw under the start button, in seconds. Default 0. */
  poster?: number;
  /** Start playing at once. Never when the reader asks for less motion. Default false. */
  autoplay?: boolean;
  /** What the previous and next buttons and the arrow keys do: move a scene, or this many seconds. Default `"scene"`. */
  step?: "scene" | number;
  /** When the reader is more than this many seconds into a scene, previous goes to its start first. */
  restartAfter?: number | null;
  /** Whether picking a chapter also starts playing. Default true. */
  chapterPlays?: boolean;
  /** Where Space, K and the arrow keys work: anywhere on the page, only while focus is in the player, or nowhere. Default `"document"`. */
  keys?: "document" | "player" | false;
  /** The speeds the rate button goes through. Default `[1, 1.25, 1.5, 0.75]`. */
  rates?: number[];
  /** How far the clock may drift from the narration before it is set right, in seconds. Default 0.25. */
  drift?: number;
  /** Runs when a scene starts, and on the first draw. */
  onScene?: (scene: S, index: number) => void;
  /** Runs when the timeline has played to its end. */
  onEnd?: () => void;
  /** Runs when a clip fails to load or play. Narration is off from then on. */
  onAudioError?: (error: unknown) => void;
}

export interface Player<S extends PlayerScene = PlayerScene> {
  /** Plays, from the start if it had ended. */
  play(): void;
  /** Pauses. */
  pause(): void;
  /** Plays or pauses. */
  toggle(): void;
  /** Goes to a time, in seconds. */
  seek(t: number): void;
  /** Goes to the start of a scene, from 0. */
  go(i: number): void;
  /** Goes back a step. */
  prev(): void;
  /** Goes on a step. */
  next(): void;
  /** Sets the speed. 1 is normal. */
  setRate(rate: number): void;
  /** Turns the sound off or on. */
  setMuted(muted: boolean): void;
  /** Draws the current moment again, after a resize or a theme change. */
  draw(): void;
  /** Swaps in other scenes and stays at the same point in the current one. `keep: false` starts over. */
  setScenes(scenes: S[], opts?: { keep?: boolean }): void;
  /** Set it to false to turn narration off. The clock then runs alone. */
  audio: boolean;
  /** Seconds on the timeline. */
  readonly time: number;
  /** The length of the timeline, in seconds. */
  readonly total: number;
  /** The current scene, from 0. */
  readonly index: number;
  /** Whether it is playing. */
  readonly playing: boolean;
  /** Whether it has been played or moved yet. */
  readonly started: boolean;
  /** The scenes with the start and length the player worked out. */
  readonly scenes: { scene: S; start: number; length: number }[];
  /** Stops it and takes its keys off the page. */
  destroy(): void;
}

/** Runs a `.bb-player`: one clock drives the picture, the caption, the chapters, the slider, the buttons, the keys and any narration. */
export declare function player<S extends PlayerScene = PlayerScene>(root: HTMLElement, opts: PlayerOptions<S>): Player<S>;
