// Ramsey’s four funds: a share-class switch (Class A or R-1..R-6), a year-by-year strip of returns (four funds,
// the 25% mix, an S&P 500 index fund) and a table of compounded rates.
// Data: ../explainer-4/funds.js (Class A, VFINX) and r-shares.js (R classes).
// Drawn with Bluebonnet 1.2: segmented() for the class switch, heatStrip() for the two year grids (with legend(),
// tipHTML() tips, dataTable() for the folded data and a CSV button), table() for the computed tables.
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { dataTable, downloadCSV, esc, heatStrip, segmented, table, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const F = window.FUNDS, RS = window.RSHARES, BOOK = 2003, LOAD = 0.0575;
const KEYS = F.funds.map((f) => f.ticker);
const YEARS = Array.from({ length: F.last - F.first + 1 }, (_, i) => F.first + i);
const standIn = (k, y) => !!(F.standIn[k] && F.standIn[k].years.includes(y));
const ROLE = { "growth and income": "Growth and income", growth: "Growth", international: "International", "aggressive growth": "Aggressive growth" };
const CLASSES = ["A", ...RS.classes.map((c) => c.id)];
const firstOf = (c) => (c === "A" ? F.first : RS.classes.find((x) => x.id === c).first);

// Expense ratios (gross = net) from each class’s Capital Group fund page, as of its latest prospectus:
// ICA 3/1/2026, GFA 11/1/2026, WGI 2/1/2026, NPF 12/1/2025. Percent a year.
const CG = "https://www.capitalgroup.com/individual/investments/mutual-funds/details/";
const CODE = { AIVSX: "ica", AGTHX: "gfa", CWGIX: "wgi", ANWPX: "npf" };
const EXPENSE = {
  A: [0.55, 0.58, 0.73, 0.71], "R-1": [1.33, 1.37, 1.51, 1.49], "R-2": [1.36, 1.38, 1.51, 1.49],
  "R-3": [0.91, 0.93, 1.06, 1.05], "R-4": [0.61, 0.63, 0.76, 0.75], "R-5": [0.32, 0.34, 0.46, 0.45], "R-6": [0.27, 0.29, 0.41, 0.40],
};
const TWELVE_B1 = { A: "0.24%", "R-1": "1.00%", "R-2": "0.75%", "R-3": "0.50%", "R-4": "0.25%", "R-5": "none", "R-6": "none" };
const cgUrl = (k, c) => CG + CODE[k] + "-" + (c === "A" ? "a" : c.replace("-", "").toLowerCase());
const ticker = (k, c) => (c === "A" ? k : RS.tickers[c][k]);
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;

// yearly returns for one fund in one class, aligned to YEARS (null before the class’s first full year)
const series = (k, c) => (c === "A" ? F.returns[k] : YEARS.map((y) => (y < firstOf(c) ? null : RS.returns[c][k][y - firstOf(c)])));
const mixOf = (c) => YEARS.map((_, i) => { const v = KEYS.map((k) => series(k, c)[i]); return v.includes(null) ? null : avg(v); });

function rows(c) {
  return [
    ...F.funds.map((f) => ({ key: f.ticker, label: ROLE[f.role], sub: ticker(f.ticker, c), name: f.name, r: series(f.ticker, c) })),
    { key: "MIX", label: "Four-fund mix", sub: "25% each", name: "Four-fund mix, 25% each, rebalanced every January", r: mixOf(c), gap: true },
    { key: "SP", label: "S&P 500 index fund", sub: "VFINX", name: "Vanguard 500 Index Fund", r: F.compare.SP },
  ];
}

const pct1 = (v) => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(100 * v).toFixed(1) + "%";
const rate = (v) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(1) + "%";
const pts = (v) => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(100 * v).toFixed(2);
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
const cagr = (a) => Math.pow(a.reduce((p, r) => p * (1 + r), 1), 1 / a.length) - 1;
const grow = (a) => a.reduce((p, r) => p * (1 + r), 1);
const slice = (a, from, to) => a.slice(from - F.first, to - F.first + 1);

// color buckets: gains on the Big Sky diverging blues (div-5..7), losses in the site’s loss red (chart-5), deeper
// for bigger losses, so "blue years gained, red years lost" holds
const lossRed = (p) => `color-mix(in srgb, var(--chart-5) ${p}%, var(--surface-raised))`;
const BUCKETS = [
  { max: -0.2, c: "var(--chart-5)", label: "−20% or worse" },
  { max: -0.1, c: lossRed(65), label: "−20 to −10%" },
  { max: 0, c: lossRed(35), label: "−10 to 0%" },
  { max: 0.1, c: "var(--chart-div-5)", label: "0 to 10%" },
  { max: 0.25, c: "var(--chart-div-6)", label: "10 to 25%" },
  { max: Infinity, c: "var(--chart-div-7)", label: "25% or better" },
];
const bucket = (r) => BUCKETS.find((b) => r < b.max || b.max === Infinity);
const fill = (r) => bucket(r).c;
const faded = (c) => `color-mix(in srgb, ${c} 45%, transparent)`;

// ---- year grids: one cell per fund per year (heatStrip), the fund’s ticker under its name ----
let cls = "A", ROWS = [];

// draws rows ({label, sub, r: returns aligned to years, null = no data, fade(i)}) into el; hover outlines the
// year in every row and shows every row’s return that year
function grid(el, rows, years, o) {
  heatStrip(el, {
    rows: rows.map((row) => ({ ...row, values: row.r })),
    start: years[0], ticks: years.filter((y) => y % 5 === 0), label: o.label,
    color: (v, row, i) => (row.fade && row.fade(i) ? faded(fill(v)) : fill(v)),
    tip: (row, i) => {
      const s = row.r[i] != null && o.source ? o.source(row, i) : "";
      return tipHTML({
        title: `${years[i]}${o.title ? o.title : ""}`,
        rows: rows.map((r) => [`${esc(r.label)}${r.note ? r.note(i) : ""}`, r.r[i] == null ? "not yet" : pct1(r.r[i])]),
        lines: [s ? `${o.srcName ? o.srcName(row) : row.sub} source: ${s}` : ""],
      });
    },
  });
  el.querySelectorAll(".bb-heatstrip__label").forEach((n, j) => { n.innerHTML = `${esc(rows[j].label)}<span class="bb-subline">${esc(rows[j].sub)}</span>`; });
  // the book’s year: a dashed rule through every row, and its label above the first
  el.querySelector(".ff-book")?.remove();
  const bi = years.indexOf(BOOK);
  if (bi >= 0) {
    el.querySelectorAll(".bb-heatstrip__cells").forEach((svg) => svg.insertAdjacentHTML("beforeend", `<line class="ff-book-rule" x1="${bi}" x2="${bi}" y1="0" y2="1"/>`));
    el.insertAdjacentHTML("beforeend", `<div class="ff-book" style="--at:${bi / years.length}" aria-hidden="true"><span>The book, 2003</span></div>`);
  }
  // outline the hovered year in every row, drawn last so neighbors don’t cover the outline
  if (!el._ffHot) {
    el._ffHot = true;
    let hot = [];
    const hide = () => { hot.forEach((n) => n.classList.remove("is-hot")); hot = []; };
    el.addEventListener("pointermove", (e) => {
      const svg = e.target.closest(".bb-heatstrip__cells");
      hide();
      if (!svg) return;
      const box = svg.getBoundingClientRect(), n = svg.viewBox.baseVal.width, i = Math.floor(((e.clientX - box.left) / box.width) * n);
      hot = [...el.querySelectorAll(`.bb-heatstrip__cells rect[x="${i}"]`)];
      hot.forEach((r) => { r.classList.add("is-hot"); r.parentNode.appendChild(r); });
    });
    el.addEventListener("pointerleave", hide);
  }
}
const scaleItems = (extra) => [...BUCKETS.map((b) => ({ label: b.label, color: b.c })), ...extra];
const dataCols = (rows) => [{ key: "year", label: "Year" }, ...rows.map((r, j) => ({ key: (d) => d.v[j], label: `${r.label} (${r.sub})`, numeric: true, format: (v) => (v == null ? "" : pct1(v)) }))];
const dataRows = (rows, years) => years.map((year, i) => ({ year, v: rows.map((r) => r.r[i]) }));
// the folded data table (dataTable(), kept open across redraws) and a CSV button; no PNG button, since
// figureData()'s PNG export needs a TanStack chart and these are heatStrip() grids
function stripData(fig, rows, years, caption, name) {
  const cols = dataCols(rows), data = dataRows(rows, years);
  const old = fig.querySelector(":scope > .bb-chart__table"), tmp = document.createElement("div");
  tmp.innerHTML = dataTable(data, cols, { caption });
  const next = tmp.firstElementChild;
  if (old) { next.open = old.open; old.replaceWith(next); } else fig.appendChild(next);
  const tools = fig.querySelector(".bb-chart__tools");
  if (!tools.firstChild) tools.innerHTML = `<button type="button" class="bb-download" aria-label="Download the data for ${esc(fig.querySelector(".bb-chart__title").textContent)}">CSV</button>`;
  tools.firstChild.onclick = () => downloadCSV(data, name + ".csv", cols);
}

const srcLabel = (k, i) => {
  if (cls !== "A" && k !== "SP") return "Yahoo Finance NAV and distributions";
  const code = F.yearSource[k === "SP" ? "VFINX" : k]?.[i];
  if (!code) return "";
  if (code.startsWith("YF:")) return "Yahoo Finance NAV and distributions";
  if (code.startsWith("CG:")) return "Capital Group fund page";
  return F.sources[code] ? F.sources[code].label : code;
};
function drawStrip() {
  const rows = ROWS.map((row) => ({ ...row,
    fade: (i) => cls === "A" && standIn(row.key, YEARS[i]),
    note: (i) => (cls === "A" && standIn(row.key, YEARS[i]) ? " (New Perspective)" : "") }));
  grid(document.getElementById("strip"), rows, YEARS, { title: cls === "A" ? "" : ", " + cls + " shares", source: (row, i) => srcLabel(row.key, i),
    label: "Yearly returns of the four funds, the four-fund mix and an S&P 500 index fund, 1977 to 2025" });
  legend(document.getElementById("scale"), scaleItems(cls === "A"
    ? [{ label: "International before 1994: New Perspective stands in", color: "var(--chart-div-6)", faded: true }]
    : [{ label: `Before ${cls} shares had a full year (${firstOf(cls)})`, color: "var(--surface-sunken)" }]));
  document.getElementById("strip-note").textContent = cls === "A" ? "Class A shares, at NAV." : `${cls} shares from ${firstOf(cls)}, at NAV; the S&P 500 index fund is VFINX throughout.`;
  stripData(document.getElementById("strip-fig"), rows, YEARS, `Yearly returns, ${cls === "A" ? "Class A" : cls + " shares"}, ${F.first}–${F.last}`, `four-funds-${cls === "A" ? "class-a" : cls.toLowerCase()}`);
}

// ---- rates table ----
const worst = (a) => { const v = a.filter((r) => r != null), m = Math.min(...v); return [m, YEARS[a.indexOf(m)]]; };
const rowHead = (row) => `${esc(row.label)}<span class="bb-subline">${row.sub}${row.key === "MIX" ? "" : `<span class="ff-nm"> · ${row.name}</span>`}</span>`;
const html = (v) => v;
const sub = (label, s) => `${label}<span class="bb-subline">${s}</span>`;
const TABLE = { className: "bb-table--nums bb-table--compact ff-table", rowClass: (r) => (r.mix ? "ff-mix" : "") };
const ratesTable = table(document.getElementById("rates"), { ...TABLE, columns: [] });

function tableA() {
  const SPANS = [[F.first, BOOK - 1, "Before the book"], [BOOK, F.last, "Since the book"], [F.first, F.last, "All years"]];
  const columns = [{ key: "fund", label: "Fund", rowHeader: true, text: true, sort: false, format: html },
    ...SPANS.map(([a, b, l], s) => ({ key: "s" + s, label: sub(l, `${a}–${b}`), text: false, sort: false, format: html })),
    { key: "worst", label: "Worst year", text: false, sort: false, format: html, cls: () => "bb-neg" }];
  const body = ROWS.map((row) => {
    const [m, wy] = worst(row.r);
    return { mix: row.key === "MIX", fund: rowHead(row),
      ...Object.fromEntries(SPANS.map(([a, b], s) => ["s" + s, rate(cagr(slice(row.r, a, b)))])),
      worst: `${rate(m)} <span class="bb-muted">(${wy})</span>` };
  });
  ratesTable.update(body, { columns });
}

function tableR() {
  const a = firstOf(cls), b = F.last, A = rows("A");
  const columns = [{ key: "fund", label: sub("Fund", `${a}–${b}`), rowHeader: true, text: true, sort: false, format: html },
    { key: "ra", label: "Class A", text: false, sort: false, format: html }, { key: "rr", label: cls, text: false, sort: false, format: html },
    { key: "d", label: sub("Difference", "points a year"), text: false, sort: false, format: html, cls: (v, row) => (row.neg ? "bb-neg" : undefined) },
    { key: "e", label: sub("Yearly expenses", `Class A → ${cls}`), text: false, sort: false, format: html }];
  const body = ROWS.filter((r) => r.key !== "SP").map((row, j) => {
    const ra = cagr(slice(A[j].r, a, b)), rr = cagr(slice(row.r, a, b)), d = rr - ra;
    const ea = row.key === "MIX" ? avg(EXPENSE.A) : EXPENSE.A[j], er = row.key === "MIX" ? avg(EXPENSE[cls]) : EXPENSE[cls][j];
    return { mix: row.key === "MIX", neg: d < 0, fund: rowHead(row), ra: rate(ra), rr: rate(rr), d: pts(d), e: `${ea.toFixed(2)}% → ${er.toFixed(2)}%` };
  });
  ratesTable.update(body, { columns });
}

function rText() {
  const a = firstOf(cls), A = mixOf("A"), M = mixOf(cls);
  const ga = grow(slice(A, a, F.last)), gr = grow(slice(M, a, F.last)), sp = cagr(slice(F.compare.SP, a, F.last));
  const d = cagr(slice(M, a, F.last)) - cagr(slice(A, a, F.last)), de = avg(EXPENSE[cls]) - avg(EXPENSE.A);
  const loaded = (1 - LOAD) * ga * 1e4;
  const vsLoad = gr * 1e4 < loaded
    ? `That is less than Class A left even after its full 5.75% sales charge: ${money(loaded)}.`
    : `Class A after its full 5.75% sales charge came to ${money(loaded)}.`;
  const why = Math.abs(d) < 0.001
    ? `${cls} costs about what Class A does each year, so the two earned nearly the same.`
    : `${cls} ${d < 0 ? "trailed" : "beat"} Class A by ${Math.abs(100 * d).toFixed(2)} points a year, close to the ${Math.abs(de).toFixed(2)} points ${de > 0 ? "more" : "less"} it charges in yearly expenses.`;
  return `<p>$10,000 put into the mix at the start of ${a} grew to <b>${money(gr * 1e4)}</b> in ${cls} shares by the end of ${F.last}, against ${money(ga * 1e4)} in Class A shares before any sales charge. ${gr * 1e4 < ga * 1e4 ? vsLoad : ""} ${why}</p>` +
    `<p>The S&amp;P 500 index fund earned ${rate(sp)} a year over the same years. Returns are at NAV: fund expenses are taken out, sales charges are not, and plan-level fees a 401(k) may add on top are not either.</p>`;
}

// ---- TSP: C, S and I Funds and Ramsey Solutions' two mixes ----
// Total expense ratios from tsp.gov’s fund pages, as of December 31, 2025. Percent a year.
const TS = window.TSP, TSP_EXP = { C: 0.035, S: 0.051, I: 0.048 };
const TFIRST = Math.max(TS.first.S, TS.first.I), TLAST = Math.min(TS.last, F.last);
const TYEARS = Array.from({ length: TLAST - TFIRST + 1 }, (_, i) => TFIRST + i);
const tsp = (k, y) => TS.funds[k][y - TS.first[k]];
const TNAME = { C: "C Fund", S: "S Fund", I: "I Fund" };
const TSUB = { C: "S&P 500", S: "Smaller US companies", I: "International stocks" };
const mixTSP = (w) => TYEARS.map((y) => w.C * tsp("C", y) + w.S * tsp("S", y) + w.I * tsp("I", y));
const mixExp = (w) => w.C * TSP_EXP.C + w.S * TSP_EXP.S + w.I * TSP_EXP.I;
const at = (arr, years, y) => arr[years.indexOf(y)];

function tspRows() {
  const fam = mixOf(cls);
  return [
    ...["C", "S", "I"].map((k) => ({ key: k, label: TNAME[k], sub: TSUB[k], r: TYEARS.map((y) => tsp(k, y)), exp: TSP_EXP[k] })),
    ...Object.entries(TS.mixes).map(([n, w], j) => ({ key: n, label: "TSP " + n, sub: j ? "Ramsey’s alternative" : "Ramsey’s recommended mix", r: mixTSP(w), exp: mixExp(w), gap: j === 0, mix: true })),
    { key: "FAM", label: "Four funds", sub: cls === "A" ? "Class A, 25% each" : cls + ", 25% each", r: TYEARS.map((y) => at(fam, YEARS, y)), exp: avg(EXPENSE[cls]), gap: true },
  ];
}
const tspTable = table(document.getElementById("tsp-rates"), { ...TABLE, columns: [] });
function drawTSP() {
  const rows = tspRows();
  grid(document.getElementById("tsp-strip"), rows, TYEARS, { srcName: (row) => row.label, source: (row) => (row.key === "FAM" ? (cls === "A" ? "fund filings and Yahoo Finance" : "Yahoo Finance NAV and distributions") : "tsp.gov monthly and yearly returns"),
    label: "Yearly returns of the TSP C, S and I Funds, Ramsey Solutions' two TSP mixes and the four American Funds, 2002 to 2025" });
  legend(document.getElementById("tsp-scale"), scaleItems(cls === "R-6" ? [{ label: "Before R-6 shares had a full year (2010)", color: "var(--surface-sunken)" }] : []));
  document.getElementById("tsp-note").textContent = `The four funds in ${cls === "A" ? "Class A" : cls} shares, at NAV.`;
  stripData(document.getElementById("tsp-fig"), rows, TYEARS, `Yearly returns, TSP funds and mixes and the four funds in ${cls === "A" ? "Class A" : cls}, ${TFIRST}–${TLAST}`, `tsp-and-four-funds-${cls === "A" ? "class-a" : cls.toLowerCase()}`);
  const SPANS = [[TFIRST, TLAST], [BOOK, TLAST], [2010, TLAST]];
  const columns = [{ key: "fund", label: "Fund", rowHeader: true, text: true, sort: false, format: html },
    ...SPANS.map(([a, b], s) => ({ key: "s" + s, label: sub(a === BOOK ? "Since the book" : a + " on", `${a}–${b}`), text: false, sort: false, format: html })),
    { key: "grew", label: sub(`$10,000 in ${BOOK}`, `by the end of ${TLAST}`), text: false, sort: false, format: html },
    { key: "exp", label: "Yearly expenses", text: false, sort: false, format: html }];
  const body = rows.map((row) => {
    const part = (a, b) => row.r.slice(TYEARS.indexOf(a), TYEARS.indexOf(b) + 1);
    const cell = (a, b) => { const p = part(a, b); return p.includes(null) ? "—" : rate(cagr(p)); };
    const since = part(BOOK, TLAST);
    return { mix: row.mix, fund: sub(esc(row.label), esc(row.sub)), ...Object.fromEntries(SPANS.map(([a, b], s) => ["s" + s, cell(a, b)])),
      grew: since.includes(null) ? "—" : money(grow(since) * 1e4), exp: `${row.exp.toFixed(row.exp < 0.1 ? 3 : 2)}%` };
  });
  tspTable.update(body, { columns });
  const box = document.getElementById("tsp-strip").parentElement;
  box.scrollLeft = box.scrollWidth;
}

// ---- share-class switch ----
const seg = document.getElementById("class-seg"), note = document.getElementById("class-note");
seg.innerHTML = CLASSES.map((c) => `<button type="button" data-value="${c}">${c === "A" ? `<span class="ff-long">Class&nbsp;</span>A` : c}</button>`).join("");
table(document.getElementById("expense-table"), {
  className: "bb-table--nums bb-table--compact ff-expense",
  columns: [{ key: "c", label: "Class", rowHeader: true, text: true, sort: false, format: (c) => (c === "A" ? "Class A" : c) },
    ...KEYS.map((k, j) => ({ key: k, label: ROLE[F.funds[j].role], text: false, sort: false, value: (c) => c, format: (c) => `<a href="${cgUrl(k, c.c)}">${EXPENSE[c.c][j].toFixed(2)}%</a>` })),
    { key: "b1", label: "12b-1 fee", text: false, sort: false, value: (c) => TWELVE_B1[c.c] }],
}).update(CLASSES.map((c) => ({ c })));

function set(c, push) {
  cls = c;
  ROWS = rows(c);
  classSeg.set(c);
  document.body.dataset.cls = c === "A" ? "a" : "r";
  const e = EXPENSE[c];
  note.innerHTML = c === "A"
    ? `Class A: a sales charge of up to 5.75% on each purchase, then ${Math.min(...e).toFixed(2)}–${Math.max(...e).toFixed(2)}% a year. Returns back to 1977.`
    : `${c}: no sales charge; ${Math.min(...e).toFixed(2)}–${Math.max(...e).toFixed(2)}% a year, ${TWELVE_B1[c] === "none" ? "with no 12b-1 fee" : `${TWELVE_B1[c]} of it a 12b-1 fee`}. First full year ${firstOf(c)}.${c === "R-6" ? ` The class <a href="#lampo">Ramsey Solutions’ own 401(k)</a> holds.` : ""}`;
  document.querySelectorAll("[data-fund-tick]").forEach((n) => { n.textContent = ticker(n.dataset.fundTick, c); });
  drawStrip();
  drawTSP();
  // on a narrow screen the strip scrolls sideways: R classes only have recent years, so show those
  const box = document.getElementById("strip").parentElement;
  box.scrollLeft = c === "A" ? 0 : box.scrollWidth;
  if (c === "A") tableA(); else tableR();
  document.getElementById("rates-r").innerHTML = c === "A" ? "" : rText();
  if (push) {
    const u = new URL(location.href);
    if (c === "A") u.searchParams.delete("class"); else u.searchParams.set("class", c.replace("-", "").toLowerCase());
    history.replaceState(null, "", u);
  }
}
const classSeg = segmented(seg, { onChange: (c) => set(c, true) });
const q = (new URL(location.href).searchParams.get("class") || "").toUpperCase().replace(/^R(\d)$/, "R-$1");
set(CLASSES.includes(q) ? q : "A", false);
