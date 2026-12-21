// Did stocks grow 12%? Every rolling 5, 10, 20, 30 and 40-year window, for Ramsey’s four American Funds, an S&P 500
// index fund (1977-2025) and the S&P 500 itself, colored by whether it reached a target: 12% a year,
// Ramsey’s figure, unless the slider moves it (10% to 18%).
// Also each fund’s lifetime (since-inception) return at every year-end from 1998, five before the book.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
// On Bluebonnet 1.2: the window grid is still drawn by hand (a fixed layout of rows, book lines and filing links),
// with floatingTip() and figureData(); the $10,000 chart is TanStack rects through chart(); controls use segmented().
import { defineChart, rect, ruleY, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, refLine, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { downloadCSV, floatingTip, segmented, tipHTML } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";
import { spotter, walkthrough } from "../tour.js";

const H = window.HIST, F = window.FUNDS, WINDOWS = [5, 10, 20, 30, 40];
const state = { measure: "avg", target: 0.12, hideFunds: true, reach: 1, growth: "S&P 500 index, 1928–2025", growthW: 40, growthSort: "growth" };

// ---------- data: each series is { name, sub, first, r: [yearly returns] }
const byYear = (first, r) => ({ first, r });
const T = F.funds.map((f) => f.ticker);
const FUND_ROWS = [
  { name: "Four funds · 25% each", sub: "a quarter of the money in each, rebalanced every January", ...byYear(F.first, F.returns[T[0]].map((_, i) => T.reduce((a, t) => a + F.returns[t][i], 0) / T.length)) },
  ...F.funds.map((f) => ({ name: `${f.ticker} · ${f.role}`, sub: f.name, ...byYear(F.first, F.returns[f.ticker]) })),
  { name: "VFINX · S&P 500 index fund", sub: "Vanguard 500 Index Fund", ...byYear(F.first, F.compare.SP) },
];
// the four individual funds sit between the 25%-each row and VFINX, hidden unless asked for
const shownFunds = () => FUND_ROWS.filter((s, i) => !(state.hideFunds && i >= 1 && i <= T.length));
const SP = { name: "S&P 500", sub: "index, dividends reinvested", ...byYear(H.first, H.stocks) };
// the index in the funds chart: its windows reach back before the funds' record, so every year has a square
const SP_ROW = { ...SP, name: "S&P 500 index · no costs", sub: "the index itself, dividends reinvested; windows can start before 1977" };

// one window: the years' returns, averaged and compounded
function windowOf(s, i, w) {
  const r = s.r.slice(i, i + w), grow = r.reduce((g, v) => g * (1 + v), 1);
  const avg = r.reduce((a, v) => a + v, 0) / w, cagr = Math.pow(grow, 1 / w) - 1;
  return { y0: s.first + i, y1: s.first + i + w - 1, w, r, avg, cagr, grow, best: Math.max(...r), worst: Math.min(...r), v: state.measure === "avg" ? avg : cagr };
}
function windows(s, w, from) {
  const out = [], start = from == null ? 0 : from - s.first;
  for (let i = Math.max(0, start); i + w <= s.r.length; i++) out.push(windowOf(s, i, w));
  return out;
}

// ---------- color: below the target toward chart red, at or above toward chart blue, both from the raised surface
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
const hex = (h) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (c1, c2, u) => { const a = hex(c1), b = hex(c2); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",")})`; };
let PAL;
const readPalette = () => (PAL = { surface: css("surface-raised"), hit: css("chart-1"), miss: css("chart-5"), ink: css("ink") });
// 12 points below the line and 6 above (0% to 18% at a 12% target) span the full ramp; a floor of 0.4 keeps squares near the target clearly one side or the other.
// A span is [points below the target, points above] for full color.
const SPAN = [0.12, 0.06];
function color(v, span = SPAN) {
  const T = state.target;
  if (v >= T) return mix(PAL.surface, PAL.hit, 0.4 + 0.6 * Math.min(1, (v - T) / span[1]));
  return mix(PAL.surface, PAL.miss, 0.4 + 0.6 * Math.min(1, (T - v) / span[0]));
}

const pct = (v, d = 1) => (v * 100).toFixed(d) + "%";
const spct = (v) => (v >= 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + "%";
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
// the target as people would say it: 12%, 11.5%
const fmt = (v) => `${+(v * 100).toFixed(1)}%`.replace("-", "−"), tgt = () => fmt(state.target);
const label = () => (state.measure === "avg" ? "simple average" : "compound (CAGR)");
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };

// The Total Money Makeover came out in September 2003. The line sits at the start of 2003's column: every
// window to its left had already ended, the record a reader of the book could have checked.
const BOOK = 2003, FIRST_BOOK = 1992; // The Total Money Makeover; Financial Peace, Ramsey’s first book
// faint: a lighter, thinner line for a book other than the one being checked
function bookMark(svg, X, y1, y2, label, faint) {
  svg.appendChild(el("line", { x1: X, x2: X, y1, y2, stroke: PAL.ink, "stroke-width": faint ? 1.25 : 1.75, "stroke-dasharray": "4 3", opacity: faint ? 0.55 : 1, "pointer-events": "none" }));
  svg.appendChild(el("text", { x: X + 5, y: 12, "font-size": 11.5, style: `fill: var(--${faint ? "ink-muted" : "ink"}); font-weight: 700` }, label));
}

// ---------- tooltip
const tip = floatingTip();
const showAt = (e, html) => tip.show(html, e.clientX, e.clientY);
const status = (ok, yes, no) => `<span style="color:var(--${ok ? "chart-1" : "chart-5"});font-weight:600">${ok ? yes : no}</span>`;
function showTip(e, s, win) {
  // a single year has one return: average, compound, best and worst are all the same number
  const rows = win.w === 1 ? [["Return", spct(win.avg)], ["$10,000 became", money(10000 * win.grow)]] :
    [["Simple average", pct(win.avg)], ["Compound (CAGR)", pct(win.cagr)],
    ["$10,000 became", money(10000 * win.grow)], ["Best year", `${spct(win.best)} (${win.y0 + win.r.indexOf(win.best)})`], ["Worst year", `${spct(win.worst)} (${win.y0 + win.r.indexOf(win.worst)})`]];
  showAt(e, tipHTML({
    title: `${s.name}, ${win.w === 1 ? win.y0 : `${win.y0}–${win.y1}`}${win.w === 1 ? "" : ` (${win.w} years)`}`,
    sub: status(win.v >= state.target, "Reached " + tgt(), "Short of " + tgt()) + (win.grow < 1 ? ` · ${status(false, "", "lost money")}` : ""),
    rows,
  }));
}
const hideTip = () => tip.hide();

const lostW = (cw, g) => Math.max(1, Math.min(7, cw - 2 * g - 2));
// one row of squares: x(year) places each window by its first year
function drawRow(svg, s, w, from, y, h, x, cw, dot) {
  const ws = windows(s, w, from);
  ws.forEach((win) => {
    const g = cw < 8 ? 0.25 : 0.75; // narrow squares keep only a hairline between them
    const r = el("rect", { class: "cell", x: x(win.y1) + g, y, width: Math.max(1, cw - 2 * g), height: h, rx: Math.min(2, cw / 4), fill: color(win.v) });
    r.addEventListener("mousemove", (e) => showTip(e, s, win));
    r.addEventListener("mouseleave", hideTip);
    svg.appendChild(r);
    // a dash on squares where the money ended lower than it started, whichever measure is showing
    if (win.grow < 1) svg.appendChild(el("rect", { x: x(win.y1) + cw / 2 - lostW(cw, g) / 2, y: y + h / 2 - 1, width: lostW(cw, g), height: 2, fill: PAL.surface, "pointer-events": "none" }));
    // a mark on squares that reached the target, so it doesn’t rest on color alone
    else if (dot && win.v >= state.target) svg.appendChild(el("circle", { cx: x(win.y1) + cw / 2, cy: y + h / 2, r: 1.8, fill: PAL.surface, "pointer-events": "none" }));
  });
}

// ---------- the funds, F.first-2025: a block per window length, a row per fund
let view; // the grid as last drawn, for the walkthrough: { x, cw, h, W, blocks: { window length: { top, bottom } }, life }
function drawFunds() {
  const svg = document.getElementById("funds"); svg.innerHTML = "";
  const L = 150, R = 12, W = 940, n = F.last - F.first + 1, cw = (W - L - R) / n, h = 15, gap = 3, rowH = h + gap;
  const x = (y) => L + (y - F.first) * cw;
  let y = 22;
  view = { x, cw, h, W, blocks: {} };
  const axis = (yy) => [F.first, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025].forEach((yr) => svg.appendChild(el("text", { x: x(yr) + cw / 2, y: yy, "text-anchor": "middle" }, String(yr))));
  svg.appendChild(el("text", { x: L, y: 12 }, "Last year of the window"));
  axis(y + 4); y += 18;
  // single years first, so each year’s own return sits above the windows built from it
  [1, ...WINDOWS].forEach((w) => {
    svg.appendChild(el("text", { class: "group", x: 0, y: y + 14 }, w === 1 ? "Single years" : `${w}-year windows`));
    y += 22;
    view.blocks[w] = { top: y };
    shownFunds().forEach((s) => {
      const name = el("text", { class: "series", x: 0, y: y + h - 3 }, s.name);
      name.appendChild(el("title", {}, s.sub)); svg.appendChild(name);
      drawRow(svg, s, w, null, y, h, x, cw, true);
      y += rowH;
    });
    const spName = el("text", { class: "series", x: 0, y: y + h - 3 }, SP_ROW.name);
    spName.appendChild(el("title", {}, SP_ROW.sub)); svg.appendChild(spName);
    drawRow(svg, SP_ROW, w, F.first - w + 1, y, h, x, cw, true);
    view.blocks[w].bottom = y + h;
    y += rowH + 14;
  });
  view.life = { top: y };
  y = drawLife(svg, y, h, rowH, x, cw);
  view.life.bottom = y - 14;
  bookMark(svg, x(FIRST_BOOK), 16, y - 12, "Financial Peace, 1992", true);
  bookMark(svg, x(BOOK), 16, y - 12, "The Total Money Makeover, Sept 2003");
  axis(y + 2);
  svg.setAttribute("viewBox", `0 0 ${W} ${y + 10}`);
}

// ---------- lifetime returns: since each fund began, through the end of each year either side of the book.
// Each fund’s growth since it began comes from one figure it published (at net asset value, no sales charge),
// then rolls forward or back a year at a time with the yearly returns above. Spans are in years to Dec 31.
const SEC = "https://www.sec.gov/Archives/edgar/data/";
const LIFE = [
  { t: "AIVSX", since: "Jan 1, 1934", span: (Y) => Y - 1933, y: 2001, grow: 45258581 / 9425, src: SEC + "51931/0000051931-02-000003.txt", srcLabel: "ICA annual report for 2001: $10,000 became $45,258,581 after the 5.75% sales charge" },
  { t: "AGTHX", since: "Dec 1, 1973", span: (Y) => Y - 1973 + 31 / 365, y: 1999, cagr: 0.1847, src: SEC + "44201/0000044201-00-000010.txt", srcLabel: "Growth Fund of America prospectus, Oct 2000: 18.47% a year, lifetime to Dec 31, 1999" },
  { t: "CWGIX", since: "Mar 26, 1993", span: (Y) => Y - 1993 + 281 / 365, y: 2000, cagr: 0.1629, src: SEC + "894005/0000894005-01-000005.txt", srcLabel: "Capital World Growth and Income prospectus, Mar 2001: 16.29% a year, lifetime to Dec 31, 2000" },
  { t: "ANWPX", since: "Mar 13, 1973", span: (Y) => Y - 1973 + 294 / 365, y: 1999, cagr: 0.161, src: SEC + "71516/0000823620-00-000035.txt", srcLabel: "New Perspective prospectus, Nov 2000: 16.10% a year, lifetime to Dec 31, 1999" },
  { t: "VFINX", since: "Dec 31, 1976", span: (Y) => Y - 1976, y: 2001, grow: 234257 / 10000, src: SEC + "36405/0000932471-02-000460.txt", srcLabel: "Vanguard 500 Index annual report for 2001: $10,000 at the end of 1976 became $234,257" },
];
// The fund’s own lifetime figure for each year-end, where one was published: [file under SEC, filed, figure, with
// sales charge?]. Each American Funds prospectus prints the lifetime figure to the previous Dec 31: with and without
// the sales charge until 2009 (ICA’s 1998 table only with it), then with it. Vanguard published one 25-year figure.
const PUB = {
  AIVSX: { doc: "prospectus", y: {
    1998: ["51931/0000051931-99-000002.txt", "Feb 1999", "13.57", 1], 1999: ["51931/0000051931-00-000003.txt", "Mar 2000", "13.72"], 2000: ["51931/0000925950-01-000002.txt", "Mar 2001", "13.57"],
    2001: ["51931/0000051931-02-000001.txt", "Feb 2002", "13.28"], 2002: ["51931/0000051931-03-000003.txt", "Feb 2003", "12.82"], 2003: ["51931/0000051931-04-000002.txt", "Feb 2004", "13.00"],
    2004: ["51931/0000051931-05-000001.txt", "Feb 2005", "12.95"], 2005: ["51931/0000051931-06-000006.txt", "Feb 2006", "12.87"], 2006: ["51931/0000051931-07-000091.txt", "Feb 2007", "12.91"],
    2007: ["51931/0000051931-08-000099.txt", "Feb 2008", "12.81"], 2008: ["51931/000005193109000076/ica485b.htm", "Feb 2009", "11.90", 1], 2009: ["51931/000005193110000144/ica485b.htm", "Feb 2010", "12.09", 1],
    2010: ["51931/000001728311000005/ica485b.htm", "Feb 2011", "12.16"], 2011: ["51931/000005193112000144/ica485bpos.htm", "Feb 2012", "11.88", 1], 2012: ["51931/000005193113000212/ica485b.htm", "Feb 2013", "11.93", 1],
    2013: ["51931/000005193114000255/ica485b.htm", "Feb 2014", "12.17", 1], 2014: ["51931/000005193115000217/ica485b.htm", "Feb 2015", "12.17", 1], 2015: ["51931/000005193116002034/ica485b.htm", "Feb 2016", "11.99", 1],
    2016: ["51931/000005193117000349/ica485b.htm", "Feb 2017", "12.02", 1], 2017: ["51931/000005193118000215/ica485bpos.htm", "Feb 2018", "12.11", 1], 2018: ["51931/000005193119000200/ica485bpos.htm", "Feb 2019", "11.87", 1],
    2019: ["51931/000005193120000180/ica485bpos.htm", "Feb 2020", "12.01", 1], 2020: ["51931/000005193121000203/ck0000051931-20210217.htm", "Feb 2021", "12.04", 1], 2021: ["51931/000005193122000236/ck0000051931-20220216.htm", "Feb 2022", "12.18", 1],
    2022: ["51931/000005193123000195/ck0000051931-20230216.htm", "Feb 2023", "11.82", 1], 2023: ["51931/000005193124000257/ck0000051931-20240215.htm", "Feb 2024", "11.99", 1], 2024: ["51931/000005193125000243/ck0000051931-20250228.htm", "Feb 2025", "12.13", 1],
    2025: ["51931/000005193126000227/ck0000051931-20260227.htm", "Feb 2026", "12.22", 1],
  } },
  AGTHX: { doc: "prospectus", y: {
    1998: ["44201/0000044201-99-000007.txt", "Oct 1999", "17.50"], 1999: ["44201/0000044201-00-000010.txt", "Oct 2000", "18.47"], 2000: ["44201/0000044201-01-000001.txt", "Mar 2001", "18.05"],
    2001: ["44201/0000044201-02-000008.txt", "Oct 2002", "16.81"], 2002: ["44201/0000044201-03-000005.txt", "Oct 2003", "15.19"], 2003: ["44201/0000044201-04-000010.txt", "Nov 2004", "15.74"],
    2004: ["44201/0000044201-05-000016.txt", "Oct 2005", "15.62"], 2005: ["44201/0000044201-06-000006.txt", "Oct 2006", "15.58"], 2006: ["44201/0000044201-07-000003.txt", "Oct 2007", "15.43"],
    2007: ["44201/0000044201-08-000030.txt", "Oct 2008", "15.30"], 2008: ["44201/000004420109000025/gfa485b.htm", "Apr 2009", "13.03", 1], 2009: ["44201/000004420110000054/gfa485b.htm", "Oct 2010", "13.57", 1],
    2010: ["44201/000004420111000038/gfa485b.htm", "Oct 2011", "13.54", 1], 2011: ["44201/000004420112000030/gfa485b.htm", "Oct 2012", "13.01", 1], 2012: ["44201/000005193113000347/gfa485b.htm", "Apr 2013", "13.20", 1],
    2013: ["44201/000005193114000877/gfa485b.htm", "Aug 2014", "13.67", 1], 2014: ["44201/000005193115001117/gfa485b.htm", "Oct 2015", "13.56", 1], 2015: ["44201/000005193116003075/gfa485b.htm", "Oct 2016", "13.36", 1],
    2016: ["44201/000005193117000694/gfa485b.htm", "Apr 2017", "13.40"], 2017: ["44201/000005193118001154/gfa485b.htm", "Oct 2018", "13.52", 1], 2018: ["44201/000005193119000776/gfa485b.htm", "Oct 2019", "13.13", 1],
    2019: ["44201/000110465920119423/tm2034207-2_485bpos.htm", "Oct 2020", "13.44", 1], 2020: ["44201/000005193121000921/ck0000044201-20211101.htm", "Oct 2021", "13.91", 1], 2021: ["44201/000005193122001040/ck0000044201-20221014.htm", "Oct 2022", "14.02", 1],
    2022: ["44201/000005193123001170/ck0000044201-20231016.htm", "Oct 2023", "12.86", 1], 2023: ["44201/000005193124000996/ck0000044201-20240831.htm", "Oct 2024", "13.31", 1], 2024: ["44201/000005193125001201/ck0000044201-20251031.htm", "Oct 2025", "13.58", 1],
    2025: ["44201/000005193126001095/ck0000044201-20261030.htm", "Oct 2026", "13.70", 1],
  } },
  CWGIX: { doc: "prospectus", y: {
    1998: ["894005/0000894005-99-000002.txt", "Jan 1999", "17.24"], 1999: ["894005/0000894005-00-000003.txt", "Mar 2000", "18.68"], 2000: ["894005/0000894005-01-000005.txt", "Mar 2001", "16.29"],
    2001: ["894005/0000894005-02-000003.txt", "Feb 2002", "13.65"], 2002: ["894005/0000894005-03-000004.txt", "Jan 2003", "11.32"], 2003: ["894005/0000894005-04-000005.txt", "Jan 2004", "13.65"],
    2004: ["894005/0000894005-05-000001.txt", "Jan 2005", "14.12"], 2005: ["894005/0000894005-06-000002.txt", "Jan 2006", "14.17"], 2006: ["894005/0000894005-07-000002.txt", "Jan 2007", "14.75"],
    2007: ["894005/0000051931-08-000033.txt", "Jan 2008", "14.93"], 2008: ["894005/000089400509000002/wgi485b.htm", "Jan 2009", "10.06", 1], 2009: ["894005/000089400510000004/wgi485b.htm", "Jan 2010", "11.28", 1],
    2010: ["894005/000089400511000002/wgi485b.htm", "Jan 2011", "11.07", 1], 2011: ["894005/000005193112000059/wgi485bpos.htm", "Jan 2012", "9.99", 1], 2012: ["894005/000092595013000012/wgi485b.htm", "Jan 2013", "10.44", 1],
    2013: ["894005/000081196814000003/wgi485b.htm", "Jan 2014", "11.09", 1], 2014: ["894005/000081196815000012/wgi485b.htm", "Jan 2015", "10.76", 1], 2015: ["894005/000005193116001876/wgi485b.htm", "Jan 2016", "10.15", 1],
    2016: ["894005/000005193117000287/wgi485b.htm", "Jan 2017", "10.00", 1], 2017: ["894005/000005193118000124/wgi485b.htm", "Jan 2018", "10.55", 1], 2018: ["894005/000005193119000108/wgi485b.htm", "Jan 2019", "9.66", 1],
    2019: ["894005/000005193120000126/wgi485b.htm", "Jan 2020", "10.21", 1], 2020: ["894005/000005193121000116/ck0000894005-20210113.htm", "Jan 2021", "10.39", 1], 2021: ["894005/000005193122000113/ck0000894005-20220117.htm", "Jan 2022", "10.54", 1],
    2022: ["894005/000005193123000094/ck0000894005-20230118.htm", "Jan 2023", "9.47", 1], 2023: ["894005/000005193124000118/ck0000894005-20240117.htm", "Jan 2024", "9.82", 1], 2024: ["894005/000005193125000136/ck0000894005-20250131.htm", "Jan 2025", "9.95", 1],
    2025: ["894005/000005193126000093/ck0000894005-20260130.htm", "Jan 2026", "10.37", 1],
  } },
  ANWPX: { doc: "prospectus", y: {
    1998: ["71516/0000071516-99-000008.txt", "Dec 1999", "15.26"], 1999: ["71516/0000071516-00-000001.txt", "Mar 2000", "16.10"], 2000: ["71516/0000823620-01-500012.txt", "Nov 2001", "15.16"],
    2001: ["71516/0000071516-02-000007.txt", "Nov 2002", "14.26"], 2002: ["71516/0000071516-03-000007.txt", "Nov 2003", "13.08"], 2003: ["71516/0000071516-04-000009.txt", "Nov 2004", "13.78"],
    2004: ["71516/0000071516-05-000015.txt", "Dec 2005", "13.80"], 2005: ["71516/0000071516-06-000005.txt", "Nov 2006", "13.72"], 2006: ["71516/0000051931-07-000664.txt", "Nov 2007", "13.90"],
    2007: ["71516/0000071516-08-000007.txt", "Nov 2008", "13.96"], 2008: ["71516/000007151609000002/npf485b.htm", "Apr 2009", "11.86", 1], 2009: ["71516/000007151610000004/npf485b.htm", "Nov 2010", "12.49", 1],
    2010: ["71516/000005193111000862/npf485bpos.htm", "Nov 2011", "12.49", 1], 2011: ["71516/000007151612000007/npf485b.htm", "Nov 2012", "11.92", 1], 2012: ["71516/000005193113001180/npf485b.htm", "Nov 2013", "12.14", 1],
    2013: ["71516/000005193114000831/npf485b.htm", "Aug 2014", "12.48", 1], 2014: ["71516/000005193115001123/npf485b.htm", "Oct 2015", "12.24", 1], 2015: ["71516/000005193116003179/npf485b.htm", "Nov 2016", "12.08", 1],
    2016: ["71516/000005193117000696/npf485b.htm", "Apr 2017", "11.83", 1], 2017: ["71516/000005193118001224/npf485b.htm", "Nov 2018", "12.19", 1], 2018: ["71516/000005193119000886/npf485b.htm", "Nov 2019", "11.76", 1],
    2019: ["71516/000110465920119434/tm2034207-7_485bpos.htm", "Oct 2020", "12.12", 1], 2020: ["71516/000005193121001014/ck0000071516-20211115.htm", "Nov 2021", "12.53", 1], 2021: ["71516/000005193122001114/ck0000071516-20221115.htm", "Nov 2022", "12.64", 1],
    2022: ["71516/000005193123001244/ck0000071516-20231113.htm", "Nov 2023", "11.69", 1], 2023: ["71516/000005193124001066/ck0000071516-20240930.htm", "Nov 2024", "11.93", 1], 2024: ["71516/000005193125001321/ck0000071516-20251128.htm", "Nov 2025", "12.03", 1],
  } },
  VFINX: { doc: "annual report", y: {
    2001: ["36405/0000932471-02-000460.txt", "Mar 2002", "13.45"],
  } },
};
// the filing, opened at the figure where the browser supports text fragments
const pubOf = (t, Y) => {
  const P = PUB[t], e = P.y[Y];
  return e && { url: `${SEC}${e[0]}#:~:text=${encodeURIComponent(e[2] + "%")}`, filed: e[1], fig: e[2], load: !!e[3], doc: P.doc };
};
const LIFE_YEARS = Array.from({ length: F.last - 1998 + 1 }, (_, i) => 1998 + i);
function lifetime(L, Y) {
  const r = L.t === "VFINX" ? F.compare.SP : F.returns[L.t];
  let g = L.grow || Math.pow(1 + L.cagr, L.span(L.y));
  if (Y > L.y) for (let y = L.y + 1; y <= Y; y++) g *= 1 + r[y - F.first];
  else for (let y = Y + 1; y <= L.y; y++) g /= 1 + r[y - F.first];
  return { g, yrs: L.span(Y), v: Math.pow(g, 1 / L.span(Y)) - 1, vLoad: Math.pow(g * 0.9425, 1 / L.span(Y)) - 1 };
}
// the lifetime block at the bottom of the funds chart: a row per fund, a square per year-end from 1998,
// always compound, since that’s how funds report it. Squares with a published figure open the filing.
function drawLife(svg, y, h, rowH, x, cw) {
  const nameOf = (t) => FUND_ROWS.find((r) => r.name.startsWith(t + " ")).name, g = 0.75;
  svg.appendChild(el("text", { class: "group", x: 0, y: y + 14 }, "Lifetime, since each fund began (compound)"));
  y += 22;
  LIFE.forEach((L) => {
    svg.appendChild(el("text", { class: "series", x: 0, y: y + h - 3 }, nameOf(L.t)));
    svg.appendChild(el("text", { x: x(LIFE_YEARS[0]) - 8, y: y + h - 3, "font-size": 11.5, "text-anchor": "end" }, `since ${L.since.slice(-4)}`));
    LIFE_YEARS.forEach((Y) => {
      const o = lifetime(L, Y), hit = o.v >= state.target;
      const pub = pubOf(L.t, Y), host = pub ? el("a", { href: pub.url, target: "_blank", rel: "noopener", "aria-label": `${L.t} lifetime to ${Y}: ${pct(o.v, 2)}. Open the fund’s ${pub.doc}, ${pub.filed}` }) : svg;
      if (pub) svg.appendChild(host);
      const r = el("rect", { class: "cell" + (pub ? " linked" : ""), x: x(Y) + g, y, width: cw - 2 * g, height: h, rx: 2, fill: color(o.v) });
      r.addEventListener("mousemove", (e) => showAt(e, tipHTML({
        title: `${L.t}, ${L.since} – Dec 31, ${Y} (${o.yrs.toFixed(1)} years)`,
        sub: status(hit, "At or above " + tgt(), "Below " + tgt()),
        rows: [["Lifetime, compound", pct(o.v, 2)], ["$10,000 became", money(10000 * o.g)],
          L.t !== "VFINX" && ["With the 5.75% sales charge", pct(o.vLoad, 2)],
          pub && [`${pub.doc[0].toUpperCase() + pub.doc.slice(1)}, ${pub.filed}`, `${pub.fig}%${pub.load ? "*" : ""}`]],
        note: pub ? `${pub.load ? "*With the sales charge, the only lifetime figure it printed for this year. " : ""}Click to open the filing.`
          : L.t === "VFINX" ? "Vanguard published no lifetime figure for this year-end; worked out from its 2001 figure and the yearly returns." : "No prospectus with this year-end’s figure yet.",
      })));
      r.addEventListener("mouseleave", hideTip);
      host.appendChild(r);
      if (hit) host.appendChild(el("circle", { cx: x(Y) + cw / 2, cy: y + h / 2, r: 1.8, fill: PAL.surface, "pointer-events": "none" }));
    });
    y += rowH;
  });
  return y + 14;
}

document.getElementById("life-src").innerHTML = LIFE.map((L) => `<li><a href="${L.src}">${L.srcLabel}</a></li>`).join("");

// ---------- the summary table
// rows of both summary tables: [series, first start year (null: its own first year), label]
const RATE_ROWS = () => [...shownFunds().map((s) => [s, null, s.name]),
  [SP, F.first, `S&P 500 index, ${F.first}–${H.last}`], [SP, 1928, `S&P 500 index, 1928–${H.last}`]];

function drawRates() {
  const rows = RATE_ROWS();
  // shaded by the share that reached the target: blue past half, red short of it, deeper the further from half
  const shade = (q) => mix(PAL.surface, q >= 0.5 ? PAL.hit : PAL.miss, 0.08 + 0.42 * Math.min(1, Math.abs(q - 0.5) / 0.5));
  const cell = (s, from, w) => { const ws = windows(s, w, from), k = ws.filter((v) => v.v >= state.target).length, q = k / ws.length; return `<td style="background:${shade(q)}">${Math.round(100 * q)}%<small>${k}/${ws.length}</small></td>`; };
  // lifetime: the year-ends since 1998 where a single fund’s return since it began was at the target; only single funds have one
  const lifeCell = (s) => {
    const L = LIFE.find((L) => s.name.startsWith(L.t + " "));
    if (!L) return `<td class="bb-muted">—</td>`;
    const k = LIFE_YEARS.filter((Y) => lifetime(L, Y).v >= state.target).length, q = k / LIFE_YEARS.length;
    return `<td style="background:${shade(q)}">${Math.round(100 * q)}%<small>${k}/${LIFE_YEARS.length}</small></td>`;
  };
  document.getElementById("rates").innerHTML = `<thead><tr><th>Reached ${tgt()} a year, ${label()}</th>${WINDOWS.map((w) => `<th>${w} years</th>`).join("")}<th>Lifetime</th></tr></thead><tbody>` +
    rows.map(([s, from, name]) => `<tr><th scope="row">${name}</th>${WINDOWS.map((w) => cell(s, from, w)).join("")}${lifeCell(s)}</tr>`).join("") + "</tbody>";
  const whole = (s, from) => windows(s, s.r.length - (from - s.first), from)[0];
  const sp28 = whole(SP, 1928), sp81 = whole(SP, F.first), four = whole(FUND_ROWS[0], F.first);
  drawSafe(rows);
  document.getElementById("rates-note").innerHTML = `Over each whole stretch, the S&amp;P 500 <em>averaged</em> ${pct(sp28.avg)} a year from 1928 and <em>grew</em> at ${pct(sp28.cagr)}, and from ${F.first} it <em>averaged</em> ${pct(sp81.avg)} and <em>grew</em> at ${pct(sp81.cagr)}. The four funds <em>averaged</em> ${pct(four.avg)} from ${F.first} and <em>grew</em> at ${pct(four.cagr)}.`;
}

// the color key: span is how far from the target the ramp reaches full color
function rampHTML(span, lost) {
  const T = state.target, [b, a] = span, lo = T - b, hi = T + a, at = (v) => ((v - lo) / (hi - lo)) * 100;
  const stops = [lo, T - b / 2, T - 0.0001, T, T + a / 2, hi].map((v) => `${color(v, span)} ${at(v)}%`).join(", ");
  // ticks sit at their real place on the bar, since the two sides can differ in length
  // and a side’s middle tick only shows when that side has room for it
  const room = (len) => len / (a + b) >= 0.4;
  const ticks = [lo, room(b) && T - b / 2, T, room(a) && T + a / 2].filter((v) => v !== false)
    .map((v) => `<span style="--at:${at(v)}%">${fmt(v)}</span>`).join("") + `<span style="--at:100%">${fmt(hi)}+</span>`;
  const sw = (bg, label, cls = "") => `<span class="bb-legend__item"><span class="bb-legend__swatch ${cls}" style="--bb-swatch:${bg}"></span>${label}</span>`;
  return sw(color(T - b / 2, span), `Short of ${tgt()}`) +
    `<span class="bb-ramp" aria-hidden="true"><span class="bb-ramp__bar" style="background:linear-gradient(90deg, ${stops})"></span><span class="bb-ramp__ticks">${ticks}</span></span>` +
    sw(color(T + a / 2, span), `${tgt()} or more`) +
    (lost ? sw(color(-1, span), "Lost money", "lost") : "");
}

// ---------- the safe rate: the most that every window of a length reached (its worst window’s rate),
// or, with the "Reached by" choice, the most that 9 in 10, 3 in 4 or half of them reached
const REACH = { 1: "every window", 0.9: "9 in 10 windows", 0.75: "3 in 4 windows", 0.5: "half the windows" };
const signed = (v) => (v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(1) + "%";
let SAFE = []; // each cell’s windows, for the hover
function rankOf(ws) {
  const sorted = ws.slice().sort((a, b) => a.v - b.v);
  // at least that share of windows reached the value at this rank
  return { sorted, pick: sorted[Math.floor(ws.length * (1 - state.reach) + 1e-9)] };
}
function drawSafe(rows) {
  // shaded against the target like the charts, but lighter so the numbers stay readable
  const shade = (v) => mix(PAL.surface, v >= state.target ? PAL.hit : PAL.miss, 0.08 + 0.42 * Math.min(1, Math.abs(v - state.target) / (v >= state.target ? SPAN[1] : SPAN[0])));
  SAFE = [];
  const cell = (s, from, w, name) => {
    const ws = windows(s, w, from), { sorted, pick } = rankOf(ws);
    SAFE.push({ name, w, ws, sorted, pick });
    return `<td data-i="${SAFE.length - 1}" style="background:${shade(pick.v)}">${signed(pick.v)}<small>${pick.y0}–${pick.y1}</small></td>`;
  };
  document.getElementById("safe").innerHTML = `<thead><tr><th>Reached by ${REACH[state.reach]}, ${label()}</th>${WINDOWS.map((w) => `<th>${w} years</th>`).join("")}</tr></thead><tbody>` +
    rows.map(([s, from, name]) => `<tr><th scope="row">${name}</th>${WINDOWS.map((w) => cell(s, from, w, name)).join("")}</tr>`).join("") + "</tbody>";
  document.querySelectorAll(".reach-who").forEach((e) => (e.textContent = REACH[state.reach]));
  segs.reach.set(String(state.reach));
}
// hover a cell: every window of that length as a bar, placed by its last year, with the cell’s value as a line
function safeTip(e) {
  const td = e.target.closest("td[data-i]");
  if (!td) return hideTip();
  const c = SAFE[+td.dataset.i], ws = c.ws, n = ws.length;
  // the scale hugs the windows and the target, so close values still look different; bars grow from the
  // bottom of the scale, or from 0% when some windows lost money
  const vs = ws.map((o) => o.v), top = Math.max(state.target, ...vs), bot = Math.min(state.target, ...vs), pad = (top - bot) * 0.25 || 0.01;
  const W = 260, Hh = 80, hi = top + pad * 0.4, lo = bot < 0 ? bot - pad * 0.4 : Math.max(0, bot - pad), base = bot < 0 ? 0 : lo;
  const y = (v) => 4 + (Hh - 8) * (1 - (v - lo) / (hi - lo)), bw = W / n;
  const bars = ws.map((o, k) => `<rect x="${(k * bw).toFixed(1)}" y="${Math.min(y(o.v), y(base)).toFixed(1)}" width="${Math.max(1, bw - (bw > 4 ? 1 : 0)).toFixed(1)}" height="${Math.max(1, Math.abs(y(o.v) - y(base))).toFixed(1)}" fill="${color(o.v)}"${o === c.pick ? ' stroke="var(--ink)" stroke-width="1.5"' : ""}/>`).join("");
  const line = (v, dash, op) => `<line x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--ink)" stroke-width="1" opacity="${op}" ${dash ? 'stroke-dasharray="3 3"' : ""}/>`;
  const svg = `<svg class="tw-mini" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}">${bars}${line(state.target, false, 0.45)}${line(c.pick.v, true, 1)}</svg>`;
  const med = c.sorted[Math.floor((n - 1) / 2)], best = c.sorted[n - 1], worst = c.sorted[0];
  // short records get every window listed, lowest first
  const list = n <= 12 ? `<div class="tw-mini-list">${c.sorted.map((o) => `<div${o === c.pick ? ' style="font-weight:700"' : ""}>${o.y0}–${o.y1}: ${signed(o.v)}</div>`).join("")}</div>` : "";
  showAt(e, tipHTML({ title: `${c.name}, ${c.w}-year windows (${n}, ${label()})`, sub: `Dashed line: ${signed(c.pick.v)}, reached by ${REACH[state.reach]}. Faint line: ${tgt()}.` }) +
    svg + tipHTML({ rows: [["ends " + ws[0].y1, "ends " + ws[n - 1].y1], ...[["Worst", worst], ["Median", med], ["Best", best]].map(([k, o]) => [k, `${signed(o.v)} <small>${o.y0}–${o.y1}</small>`])] }) + list);
}

function drawRamp() {
  document.getElementById("ramp").innerHTML = rampHTML(SPAN, true);
  segs.measure.set(state.measure);
}

// ---------- what $10,000 became: the target every year (Ramsey’s math) next to the median, worst and best real stretch.
// Dollars don’t depend on Measure: they are what the money did. The median is a real stretch, the middle one by ending balance.
let growthSeries = ""; // the series buttons drawn last, so they’re only rebuilt when the rows change
function drawGrowth() {
  const rows = RATE_ROWS();
  if (!rows.some((r) => r[2] === state.growth)) state.growth = rows[rows.length - 1][2];
  const names = rows.map((r) => r[2]).join("|");
  if (names !== growthSeries) {
    growthSeries = names;
    const box = document.getElementById("growth-series");
    box.innerHTML = rows.map(([, , name]) => `<button type="button" data-value="${name}">${name}</button>`).join("");
    segs.growth = segmented(box, { onChange: (v) => { state.growth = v; render(); } });
  }
  segs.growth.set(state.growth);
  const [s, from] = rows.find((r) => r[2] === state.growth);
  const shade = (v) => mix(PAL.surface, v >= state.target ? PAL.hit : PAL.miss, 0.08 + 0.42 * Math.min(1, Math.abs(v - state.target) / (v >= state.target ? SPAN[1] : SPAN[0])));
  const rate = (v) => (v < 0 ? `<em>lost</em> ${pct(-v)} a year` : `<em>grew</em> ${pct(v)} a year`);
  const cell = (win) => `<td style="background:${shade(win.cagr)}">${money(10000 * win.grow)}<small>${rate(win.cagr)}, <em>averaged</em> ${win.avg < 0 ? "−" : ""}${pct(Math.abs(win.avg))}</small><small>${win.y0}–${win.y1}</small></td>`;
  document.getElementById("growth").innerHTML = `<thead><tr><th>$10,000 over</th><th>At ${tgt()} every year<small>Ramsey’s math</small></th><th>Middle stretch</th><th>Worst stretch</th><th>Best stretch</th></tr></thead><tbody>` +
    WINDOWS.map((w) => {
      const ws = windows(s, w, from).sort((a, b) => a.grow - b.grow);
      return `<tr${w === state.growthW ? ' class="is-highlight"' : ""}><th scope="row">${w} years<small><button type="button" class="bb-link-btn" data-gw="${w}" aria-pressed="${w === state.growthW}">${ws.length} stretches</button></small></th><td>${money(10000 * Math.pow(1 + state.target, w))}<small><em>grew</em> ${tgt()} a year</small></td>` +
        cell(ws[Math.floor(ws.length / 2)]) + cell(ws[0]) + cell(ws[ws.length - 1]) + "</tr>";
    }).join("") + "</tbody>";
  drawGrowthChart(s, from, state.growthW);
}

// every stretch of one length, lined up from least money to most, with Ramsey’s math as a line across
const niceStep = (span) => { const p = Math.pow(10, Math.floor(Math.log10(span / 5))); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((st) => span / st <= 6); };
const shortMoney = (v) => (v >= 1e6 ? "$" + +(v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + Math.round(v / 1e3) + "K" : money(v));
const WORDS = { 5: "five", 10: "ten", 20: "twenty", 30: "thirty", 40: "forty" };
const GROWTH_H = 320;
function drawGrowthChart(s, from, w) {
  const ws = windows(s, w, from).sort((a, b) => a.grow - b.grow), n = ws.length, mid = Math.floor(n / 2);
  const exp = 10000 * Math.pow(1 + state.target, w), top = Math.max(exp, ...ws.map((o) => 10000 * o.grow)) * 1.06;
  const step = niceStep(top);
  // by growth (least to most) or by the year each stretch ended; the median is the same stretch either way
  const byYear = state.growthSort === "year", order = byYear ? ws.slice().sort((a, b) => a.y1 - b.y1) : ws;
  segs.sort.set(state.growthSort);
  const name = s.name === "S&P 500" ? "S&P 500 index" : s.name;
  const above = ws.filter((o) => 10000 * o.grow >= exp).length;
  const half = exp / 2, below = ws.filter((o) => 10000 * o.grow < half).length;
  // the title says what the chart shows: how many stretches got to Ramsey’s math
  document.getElementById("growth-title").textContent = `${above} of ${n} ${WORDS[w]}-year stretches got to ${money(exp)}, what ${tgt()} every year gives`;
  document.getElementById("growth-sub").textContent = `${name}: every ${w}-year stretch, $10,000 each, ${byYear ? "by the year it ended" : "from least money to most"}.` +
    (w >= 30 ? ` ${below} of ${n} fell below half of it, ${money(half)} (“half wrong”).` : "") + " The middle stretch is outlined.";
  const bars = order.map((o, i) => ({ ...o, i, x1: i, x2: i + 1, cx: i + 0.5, v: 10000 * o.grow, key: `${o.y0}-${o.y1}`, mid: o === ws[mid] }));
  const colors = { domain: bars.map((b) => b.key), range: bars.map((b) => color(b.cagr)) };
  const mb = bars.find((b) => b.mid);

  chart(document.getElementById("growth-chart"), (width) => {
    const wide = width >= 640, M = { top: 24, right: wide ? 200 : 12, bottom: 34, left: 56 };
    const px = (GROWTH_H - M.top - M.bottom) / top; // pixels per dollar
    const gap = (width - M.left - M.right) / n > 6 ? 1 : 0;
    const label = (v, t1, t2, color = "var(--ink)") => wide ? [
      decorative(text([{ x: n, y: v, t: t1 }], { id: `l1-${t1}`, x: "x", y: "y", text: "t", key: "t", anchor: "start", dx: 12, dy: t2 ? -4 : 4, fontSize: 12, fontWeight: 600, fill: color })),
      ...(t2 ? [decorative(text([{ x: n, y: v, t: t2 }], { id: `l2-${t1}`, x: "x", y: "y", text: "t", key: "t", anchor: "start", dx: 12, dy: 12, fontSize: 11, fill: "var(--ink-muted)" }))] : []),
    ] : [];
    const rule = (v, id, stroke, dash, sw = 1.75, opacity = 1) => decorative(ruleY([v], { id, stroke, strokeDasharray: dash, strokeWidth: sw, strokeOpacity: opacity }));
    // the median, labeled above its bar, lifted clear of the target line when the two sit close together
    const my = Math.abs(mb.v - exp) * px < 16 ? Math.max(mb.v, exp) + 10 / px : mb.v + 8 / px;
    const marks = [
      rect(bars, { id: "stretches", x1: (b) => b.x1, x2: (b) => b.x2, y1: () => 0, y2: "v", key: "key", color: "key", inset: gap / 2 }),
      decorative(rect([mb], { id: "middle", x1: (b) => b.x1, x2: (b) => b.x2, y1: () => 0, y2: "v", key: "key", inset: gap / 2, fill: "none", stroke: "var(--ink)", strokeWidth: 2 })),
      decorative(text([{ x: mb.cx, y: my, t: `Middle: ${money(mb.v)}` }], { id: "middle-label", x: "x", y: "y", text: "t", key: "t", anchor: "middle", fontSize: 12, fontWeight: 600, fill: "var(--ink)" })),
      // Ramsey’s math as a dashed line across, labeled in the right margin
      rule(exp, "target", "var(--ink)", "6 4"), ...label(exp, `At ${tgt()} every year`, `${money(exp)} · ${above} of ${n} got there`),
      // "half wrong" for the long stretches: ending with less than half of what Ramsey’s math promised
      ...(w >= 30 ? [rule(half, "half", "var(--chart-5)", "6 4"), ...label(half, "Half wrong", `${money(half)} · ${below} of ${n} fell below`, "var(--chart-5)")] : []),
      // what went in, when it’s far enough off the floor to read
      ...(10000 * px > 10 ? [rule(10000, "put-in", "var(--ink)", "2 3", 1, 0.6), ...label(10000, "$10,000 put in")] : []),
    ];
    let ticks = [], fmtTick = () => "";
    if (byYear) {
      // the books, where they fall among the end years: Financial Peace labeled to the left of its line, the book to the right
      const atYear = (Y) => Y - order[0].y1, inView = (Y) => Y >= order[0].y1 && Y <= order[n - 1].y1 + 1;
      if (inView(FIRST_BOOK)) marks.push(...refLine(atYear(FIRST_BOOK) + 0.5, { axis: "x", label: "Financial Peace, 1992", at: top, anchor: "end", dx: -5, dy: 4 }));
      if (inView(BOOK)) marks.push(...refLine(atYear(BOOK) + 8.5 / 12, { axis: "x", label: "The Total Money Makeover, Sept 2003", at: top, anchor: "start", dx: 5, dy: 4, strong: true }));
      const at = new Map();
      bars.forEach((b) => { if (b.y1 % 10 === 0) { ticks.push(b.cx); at.set(b.cx, String(b.y1)); } });
      fmtTick = (v) => at.get(v) ?? "";
    } else {
      // the ends, labeled under the first and last bar
      marks.push(decorative(text([{ x: 0, t: `${ws[0].y0}–${ws[0].y1}: the least` }], { id: "least", x: "x", y: () => 0, text: "t", key: "t", anchor: "start", dy: 16, fontSize: 11, fill: "var(--ink-muted)" })),
        decorative(text([{ x: n, t: `${ws[n - 1].y0}–${ws[n - 1].y1}: the most` }], { id: "most", x: "x", y: () => 0, text: "t", key: "t", anchor: "end", dy: 16, fontSize: 11, fill: "var(--ink-muted)" })));
    }
    return defineChart({
      marks,
      scales: {
        x: { scale: scaleLinear().domain([0, n]), axis: { label: byYear ? "Year the stretch ended" : undefined, ticks: { values: ticks, format: fmtTick } } },
        y: valueAxis({ domain: [0, top], nice: false, values: Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step), format: shortMoney }),
      },
      color: colors, margin: M, theme,
      tooltip: tipRows((b) => ({
        title: `${name}, ${b.y0}–${b.y1}${b.mid ? " (the middle stretch)" : ""}`,
        rows: [["$10,000 became", money(b.v)], [`At ${tgt()} every year`, money(exp)],
          ["Grew", `${b.cagr < 0 ? "−" : ""}${pct(Math.abs(b.cagr))} a year`], ["Averaged", `${b.avg < 0 ? "−" : ""}${pct(Math.abs(b.avg))} a year`]],
      })),
    });
  }, { height: GROWTH_H, label: `Every ${w}-year stretch of ${name}, lined up ${byYear ? "by the year it ended" : "by how much $10,000 became"}, with a line at what ${tgt()} every year would give` });
  figureData(document.getElementById("growth-fig"), ws.slice().sort((a, b) => a.y1 - b.y1), [
    { key: (o) => `${o.y0}–${o.y1}`, label: "Years" },
    { key: (o) => 10000 * o.grow, label: "$10,000 became", numeric: true, format: money },
    { key: "cagr", label: "Grew, a year", numeric: true, format: (v) => pct(v) },
    { key: "avg", label: "Averaged, a year", numeric: true, format: (v) => pct(v) },
  ], { caption: `$10,000 over every ${w}-year stretch, ${name}`, name: `ten-thousand-${w}y`,
    csv: ws.slice().sort((a, b) => a.y1 - b.y1).map((o) => ({ first_year: o.y0, last_year: o.y1, became: Math.round(10000 * o.grow), cagr: +o.cagr.toFixed(5), average: +o.avg.toFixed(5) })) });
  drawGrowthYears(s, ws, ws[mid], exp, w);
}

// the same stretches by the year each one ended: a row per decade, a column per year
let GROWTH_YEARS = [];
function drawGrowthYears(s, ws, median, exp, w) {
  const shade = (v) => mix(PAL.surface, v >= state.target ? PAL.hit : PAL.miss, 0.08 + 0.42 * Math.min(1, Math.abs(v - state.target) / (v >= state.target ? SPAN[1] : SPAN[0])));
  const byEnd = new Map(ws.map((o) => [o.y1, o]));
  const ends = ws.map((o) => o.y1), d0 = Math.floor(Math.min(...ends) / 10) * 10, d1 = Math.floor(Math.max(...ends) / 10) * 10;
  GROWTH_YEARS = [];
  let body = "";
  for (let d = d0; d <= d1; d += 10) {
    body += `<tr><th scope="row">${d}s</th>`;
    for (let k = 0; k < 10; k++) {
      const o = byEnd.get(d + k);
      if (!o) { body += "<td></td>"; continue; }
      GROWTH_YEARS.push(o);
      body += `<td data-g="${GROWTH_YEARS.length - 1}" class="${o === median ? "mid" : ""}" style="background:${shade(o.cagr)}">${shortMoney(10000 * o.grow)}</td>`;
    }
    body += "</tr>";
  }
  document.getElementById("growth-years-cap").innerHTML = `What $10,000 became over each ${w}-year stretch, by the year it ended. At <span class="tgt">${tgt()}</span> every year it would be ${money(exp)}. The outlined one is the middle stretch.`;
  const gy = document.getElementById("growth-years");
  gy.innerHTML = `<thead><tr><th>Ended in</th>${[...Array(10).keys()].map((k) => `<th>…${k}</th>`).join("")}</tr></thead><tbody>${body}</tbody>`;
  gy.dataset.exp = exp;
}

// the window grid’s data, for its folded table and CSV
function gridData() {
  const rows = [];
  [1, ...WINDOWS].forEach((w) => [...shownFunds(), SP_ROW].forEach((s) => windows(s, w, s === SP_ROW ? F.first - w + 1 : null).forEach((o) =>
    rows.push({ series: s.name, w, years: w === 1 ? String(o.y0) : `${o.y0}–${o.y1}`, avg: o.avg, cagr: o.cagr, grow: o.grow, hit: o.v >= state.target }))));
  const gridCSV = rows.map((r) => ({ series: r.series, years: r.w, window: r.years, average: +r.avg.toFixed(5), cagr: +r.cagr.toFixed(5), ten_thousand_became: Math.round(10000 * r.grow), reached_target: r.hit }));
  csvButton(document.getElementById("funds-fig"), gridCSV, "twelve-windows");
  figureData(document.getElementById("funds-fig"), rows, [
    { key: "series", label: "Series" }, { key: "w", label: "Years", numeric: true }, { key: "years", label: "Window" },
    { key: "avg", label: "Simple average", numeric: true, format: (v) => pct(v) }, { key: "cagr", label: "Compound", numeric: true, format: (v) => pct(v) },
    { key: (r) => (r.hit ? "Reached" : "Short"), label: `${tgt()}, ${label()}` },
  ], { caption: `Every window, ${label()}, against ${tgt()}`, tools: false });
  document.getElementById("funds-title").textContent = `Every window, colored by whether it ${state.measure === "avg" ? "averaged" : "grew at"} ${tgt()} a year`;
}

const segs = {};
function render() {
  readPalette();
  const slider = document.getElementById("target");
  document.getElementById("hide-funds").checked = state.hideFunds;
  slider.value = (state.target * 100).toFixed(1); document.getElementById("o-target").textContent = tgt();
  document.querySelectorAll(".tgt").forEach((e) => (e.textContent = tgt()));
  drawRamp(); drawFunds(); gridData(); drawRates(); drawGrowth();
  history.replaceState(null, "", `#m=${state.measure}` + (state.target !== 0.12 ? `&t=${(state.target * 100).toFixed(1)}` : "") + (state.hideFunds ? "" : "&f=all") + (state.reach === 1 ? "" : `&r=${state.reach * 100}`));
}
// settings from the address, so a view can be shared
const p = new URLSearchParams(location.hash.slice(1));
if (p.get("m") === "cagr") state.measure = "cagr";
const t = +p.get("t");
if (t >= 10 && t <= 18) state.target = Math.round(t * 10) / 1000;
if (p.get("f") === "all") state.hideFunds = false;
if (REACH[+p.get("r") / 100]) state.reach = +p.get("r") / 100;
segs.measure = segmented(document.getElementById("measure"), { onChange: (v) => { state.measure = v; render(); } });
segs.reach = segmented(document.getElementById("reach"), { onChange: (v) => { state.reach = +v; render(); } });
segs.sort = segmented(document.getElementById("growth-sort"), { onChange: (v) => { state.growthSort = v; render(); } });
const gy = document.getElementById("growth-years");
gy.addEventListener("mousemove", (e) => {
  const td = e.target.closest("td[data-g]"); if (!td) return hideTip();
  const o = GROWTH_YEARS[+td.dataset.g];
  showAt(e, tipHTML({
    title: `${o.y0}–${o.y1}${td.classList.contains("mid") ? " (the middle stretch)" : ""}`,
    rows: [["$10,000 became", money(10000 * o.grow)], [`At ${tgt()} every year`, money(+gy.dataset.exp)],
      ["Grew", `${o.cagr < 0 ? "−" : ""}${pct(Math.abs(o.cagr))} a year`], ["Averaged", `${o.avg < 0 ? "−" : ""}${pct(Math.abs(o.avg))} a year`]],
  }));
});
gy.addEventListener("mouseleave", hideTip);
document.getElementById("growth").addEventListener("click", (e) => { const b = e.target.closest("[data-gw]"); if (b) { state.growthW = +b.dataset.gw; render(); } });
const safeTable = document.getElementById("safe");
safeTable.addEventListener("mousemove", safeTip);
safeTable.addEventListener("mouseleave", hideTip);
document.getElementById("hide-funds").addEventListener("change", (e) => { state.hideFunds = e.target.checked; render(); });
document.getElementById("target").addEventListener("input", (e) => { state.target = Math.round(+e.target.value * 10) / 1000; render(); });
window.addEventListener("themechange", render);
render();

// ---------- walkthrough of the window grid. One step flips Measure, so the squares change color as it’s explained; the
// reader’s own setting is put back after it.
walkthrough(document.getElementById("tour"), () => {
  const { x, cw, h, W, blocks, life } = view, mine = state.measure, four = FUND_ROWS[0];
  const { spot, attach, remove } = spotter(document.getElementById("funds"));
  const measure = (m) => { if (state.measure !== m) { state.measure = m; segs.measure.set(m); render(); attach(); } };
  const right = x(F.last + 1), rows = (w, a, b) => spot(a, blocks[w].top, b - a, blocks[w].bottom - blocks[w].top);
  const w30 = windows(four, 30), first = F.first + 19, thirty = rows(30, 0, right);
  const steps = [
    { el: spot(x(first), blocks[20].top, cw, h), title: "One square, one window",
      text: `This is Ramsey’s four funds over the 20 years from ${F.first} to ${first}. It sits at ${first}, the year the window ended. Hover over any square for its numbers.` },
    { el: rows(10, x(F.first), right), title: "Blue reached the target",
      text: `A blue square with a dot reached ${tgt()} a year. Red fell short. The stronger the color, the further it was from ${tgt()}. A dash means the money ended up lower than it started.` },
    { el: thirty, title: "Longer windows start later",
      text: `Each block going down is a longer window. My record of the funds starts in ${F.first}, so their first 30-year window ends in ${F.first + 29}. The S&P 500 index goes back further, so its row is full.` },
    { el: rows(30, x(F.first), x(BOOK)), title: "What a reader could have checked", measure: "avg",
      text: "The dashed line is September 2003, when The Total Money Makeover came out. Everything to the left of it had already ended. For 30-year windows, that’s only the S&P 500 index. The fainter line is Financial Peace, in 1992." },
    { el: thirty, title: "Averaged, or grew?", measure: "cagr",
      text: `Measure just switched to Compound (CAGR), what the money actually grew at. The four funds averaged ${tgt()} or more in ${w30.filter((o) => o.avg >= state.target).length} of ${w30.length} 30-year windows. They grew at ${tgt()} or more in ${w30.filter((o) => o.cagr >= state.target).length}.` },
    { el: spot(0, life.top, right, life.bottom - life.top), title: "Lifetime returns",
      text: "Each fund’s return from the day it started to the end of each year since 1998. It’s always compound, because that’s how funds report it. Where a fund printed the figure, clicking the square opens the filing." },
    { el: document.querySelector(".tw-controls"), title: "Now try it", text: "Slide the target, switch Measure, or show the four funds one at a time. The squares change as you go." },
  ];
  return { steps: steps.map((s) => ({ ...s, enter: () => measure(s.measure || mine) })), end: () => { measure(mine); remove(); } };
}, { cover: document.querySelector(".tw-controls") });

// figureData()'s PNG button needs a TanStack chart, and this figure is drawn by hand: it gets a CSV button only
function csvButton(fig, rows, name, cols) {
  let tools = fig.querySelector(".bb-chart__tools");
  if (!tools) { tools = Object.assign(document.createElement("div"), { className: "bb-chart__tools bb-noprint" }); (fig.querySelector(".bb-chart__source") || fig.querySelector(".bb-chart__plot")).after(tools); }
  let b = tools.querySelector(".bb-download");
  if (!b) {
    b = Object.assign(document.createElement("button"), { type: "button", className: "bb-download", textContent: "CSV" });
    b.setAttribute("aria-label", "Download the data for this chart");
    b.addEventListener("click", () => downloadCSV(b.csvRows, b.csvName + ".csv", b.csvCols));
    tools.appendChild(b);
  }
  Object.assign(b, { csvRows: rows, csvName: name, csvCols: cols });
}
