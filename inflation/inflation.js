// "Do prices rise 4% a year?": every year's inflation and every 5, 10, 30 and 40-year stretch against the book's 4%.
// Reads HIST (../data.js); the Share buttons open the share-card dialog (../social/share.js, cards.js, models.js).
// Drawn with Bluebonnet 1.2: TanStack rect bars through chart() for the years, lineChart() for the stretches,
// refLine() and span() for the 4%, the books and the hot stretches, tipRows() tooltips, figureData() for the folded
// data and the PNG and CSV buttons, stats() for the tiles, table() for the stretch lengths and segmented() for the years.
import { defineChart, link, lineY, rect, text } from "@tanstack/charts";
import { decorative } from "@tanstack/charts/mark/decorative";
import { theme } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, refLine, span, tipRows, valueAxis, yearAxis, zeroLine } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { segmented, stats, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const H = window.HIST, LAST = H.last, CLAIM = 0.04, BOOK = 2003 + 8.5 / 12, FIRST_BOOK = 1992; // September 2003; Financial Peace came out in 1992
const inf = (y) => H.infl[y - H.first];
const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
const cagr = (a, b) => { let p = 1; for (let y = a; y <= b; y++) p *= 1 + inf(y); return Math.pow(p, 1 / (b - a + 1)) - 1; };
const $ = (s) => document.querySelector(s);
const tile = (label, value, sub) => ({ label, value, compare: sub });
const list = (ys) => ys.length <= 2 ? ys.join(" and ") : ys.slice(0, -1).join(", ") + " and " + ys[ys.length - 1];
// runs of consecutive years, e.g. [1943..1951, 1970..1985] → "1943–1951, 1970–1985"
const runs = (ys) => { const out = []; ys.forEach((y) => { const r = out[out.length - 1]; if (r && y === r[1] + 1) r[1] = y; else out.push([y, y]); }); return out.map(([a, b]) => a === b ? String(a) : `${a}–${b}`); };

// stretches of n years that lie inside [y0, LAST], keyed by their last year
const windows = (n, y0) => { const out = []; for (let y = y0 + n - 1; y <= LAST; y++) out.push({ end: y, start: y - n + 1, v: cagr(y - n + 1, y) }); return out; };

// y range in whole steps that holds every value
const range = (vals, step) => [Math.floor(Math.min(0, ...vals) / step - 1e-9) * step, Math.ceil(Math.max(CLAIM, ...vals) / step + 1e-9) * step];
const steps = (lo, hi, step) => { const out = []; for (let v = lo; v <= hi + 1e-9; v += step) out.push(v); return out; };
const ticks = (Y0, width) => { const tick = Y0 < 1900 ? (width < 560 ? 40 : 20) : (width < 560 ? 20 : 10), out = []; for (let y = Math.ceil(Y0 / tick) * tick; y <= LAST; y += tick) out.push(y); return out; };

// colors: a year above the book's 4% in deep gold, at or below in azure (style.css --infl-high, --infl-low);
// the stretches: 5 years red, 10 azure, 30 teal, 40 indigo
const HIGH = "Above Ramsey’s 4%", LOW = "At or below Ramsey’s 4%";
const BAR = { domain: [HIGH, LOW], range: ["var(--infl-high)", "var(--infl-low)"] };
const ROLL = { 5: "var(--chart-5)", 10: "var(--chart-1)", 30: "var(--chart-3)", 40: "var(--chart-4)" };
const NARROW = 640;
const ink = { fill: "var(--ink)", fontSize: 13, fontWeight: 700 };

// a line in the legend, by hand so its labels can keep their italics
const sw = (kind, color) => `<span class="bb-legend__swatch bb-legend__swatch--${kind}"${color ? ` style="--bb-swatch:${color}"` : ""}></span>`;
const legendHTML = (items) => `<ul class="bb-legend__items">${items.map(([s, label]) => `<li class="bb-legend__item">${s}${label}</li>`).join("")}</ul>`;
const BOOKS = [[sw("ref"), "Book published, 2003"], [`${sw("ref")}`, "<span><em>Financial Peace</em> published, 1992</span>"]];
$("#years-legend").innerHTML = legendHTML([
  [sw("square", BAR.range[0]), "Year above 4%"], [sw("square", BAR.range[1]), "Year at or below 4%"],
  [sw("line", "var(--ink)"), "Average a year, before and since the book"], [sw("ref"), "Ramsey’s 4%"], ...BOOKS,
]);
$("#roll-legend").innerHTML = legendHTML([
  [sw("line", ROLL[5]), "5 years ending that year"], [sw("line", ROLL[10]), "10 years ending that year"],
  [sw("line", ROLL[30]), "30 years"], [sw("line", ROLL[40]), "40 years"], [sw("ref"), "Ramsey’s 4%"], ...BOOKS,
]);

// the stretch lengths, side by side
const lens = [[1, "1 year"], [5, "5 years"], [10, "10 years"], [30, "30 years, a retirement"], [40, "40 years, the book’s saving"]];
const html = (v) => v;
const sub = (main, small) => `${main}<span class="bb-subline">${small}</span>`;
const lensTable = table($("#windows"), {
  className: "bb-table--nums bb-table--compact",
  columns: [
    { key: "label", label: "Stretch", rowHeader: true, text: true, sort: false },
    { key: "above", label: "Above 4%", text: false, sort: false, format: html },
    { key: "pre", label: "Ending by 2002", text: false, sort: false, format: html },
    { key: "post", label: "All since 2003", text: false, sort: false, format: html },
    { key: "max", label: "Highest", text: false, sort: false, format: html },
    { key: "min", label: "Lowest", text: false, sort: false, format: html },
  ],
});

let Y0 = 1926;
function draw() {
  const years = Array.from({ length: LAST - Y0 + 1 }, (_, i) => Y0 + i);
  const above = years.filter((y) => inf(y) > CLAIM);
  const before = cagr(Y0, 2002), since = cagr(2003, LAST);
  document.querySelectorAll(".y0").forEach((e) => (e.textContent = Y0));
  const aboveSince = years.filter((y) => y >= 2003 && inf(y) > CLAIM);

  // ---------- every year
  $("#years-note").textContent = `Each bar is one year’s change in consumer prices. ${above.length} of the ${years.length} years ran above 4%; since the book, only ${list(aboveSince)}.` +
    (Y0 < 1926 ? " Before the 1930s, prices fell almost as often as they rose." : "");
  stats($("#year-tiles"), [
    tile(`All ${years.length} years, ${Y0}–${LAST}`, pct(cagr(Y0, LAST)), "a year, compounded"),
    tile(`Before the book, ${Y0}–2002`, pct(before), "the record a 2003 reader had"),
    tile("The 30 years before it, 1973–2002", pct(cagr(1973, 2002)), "the 1970s and early ’80s ran hot"),
    tile(`Since the book, 2003–${LAST}`, pct(since), `${aboveSince.length} of ${LAST - 2002} years above 4%`),
  ]);

  {
    const [lo, hi] = range(years.map(inf), 0.04);
    const rows = years.map((y) => ({ y, v: inf(y), x1: y - 0.5, x2: y + 0.5, high: inf(y) > CLAIM }));
    // averages before and since the book: a thick ink line over each span, labeled up top with a leader
    const avgs = [
      { a: Y0, b: 2002, v: before, label: `${Y0}–2002: ${pct(before)} a year`, lx: (Y0 < 1900 ? 1935 : 1953) - 0.5 },
      { a: 2003, b: LAST, v: since, label: `2003–${LAST}: ${pct(since)}`, lx: 2008 - 0.5 },
    ];
    chart($("#years"), (width) => {
      const wide = width >= NARROW;
      return defineChart({
        marks: [
          ...zeroLine(),
          // hover: one full-height column per year under its bar, so a short bar is as easy to point at as a tall one
          rect(rows, { id: "year-cols", x1: "x1", x2: "x2", y1: () => lo, y2: () => hi, key: "y", fill: "transparent" }),
          rect(rows, { id: "years", x1: "x1", x2: "x2", y1: () => 0, y2: "v", key: "y", inset: width / years.length > 6 ? 1 : 0.25, color: (d) => (d.high ? HIGH : LOW) }),
          ...refLine(CLAIM, { label: wide ? "Ramsey’s 4%" : undefined, at: LAST + 0.5, anchor: "start", dx: 6, dy: 4 }),
          decorative(lineY(avgs.flatMap((s) => [{ x: s.a - 0.5, v: s.v, s: s.a }, { x: s.b + 0.5, v: s.v, s: s.a }]), { id: "avg", x: "x", y: "v", z: "s", stroke: "var(--ink)", strokeWidth: 3.5 })),
          ...(wide ? [
            decorative(link(avgs, { id: "avg-leader", x1: "lx", x2: "lx", y1: () => hi, y2: "v", stroke: "var(--ink)", strokeWidth: 1, key: "a" })),
            decorative(text(avgs, { id: "avg-label", x: "lx", y: () => hi, text: "label", key: "a", anchor: "start", dx: 6, dy: 10, ...ink })),
          ] : []),
          ...refLine(BOOK - 0.5, { axis: "x", label: "The Total Money Makeover, Sept 2003", at: hi, anchor: "end", dx: -6, dy: -22 }),
          ...(FIRST_BOOK >= Y0 ? refLine(FIRST_BOOK, { axis: "x", label: "Financial Peace, 1992", at: hi, anchor: "end", dx: -6, dy: -8 }) : []),
        ],
        scales: {
          x: yearAxis(Y0, LAST, { pad: 0.5, values: ticks(Y0, width) }),
          y: valueAxis({ domain: [lo, hi], nice: false, values: steps(lo, hi, 0.04), format: (v) => pct(v, 0) }),
        },
        color: BAR, theme, focus: "nearest-x",
        margin: { top: 40, right: wide ? 96 : 12, bottom: 28, left: 44 },
        tooltip: tipRows((d) => ({
          title: String(d.y),
          rows: [
            [d.high ? "Above Ramsey’s 4%" : "At or below Ramsey’s 4%", "", d.high ? BAR.range[0] : BAR.range[1]],
            ["Prices that year", pct(d.v)],
            d.y - 4 >= Y0 ? [`${d.y - 4}–${d.y}, a year`, pct(cagr(d.y - 4, d.y))] : null,
            d.y - 9 >= Y0 ? [`${d.y - 9}–${d.y}, a year`, pct(cagr(d.y - 9, d.y))] : null,
          ],
        })),
      });
    }, { height: (w) => (w < NARROW ? 300 : 360), label: `US inflation each year from ${Y0} to ${LAST}, against Ramsey's 4%, with the average before and since the book` });
    // narrow screens leave the averages' labels out of the chart; this line under the title says them instead
    $("#years-avgs").textContent = `Thick lines: ${Y0}–2002 averaged ${pct(before)} a year, 2003–${LAST} ${pct(since)}.`;
    figureData($("#years-fig"), rows, [
      { key: "y", label: "Year" },
      { key: "v", label: "Prices that year", numeric: true, format: (v) => pct(v) },
      { key: (d) => (d.high ? "Above" : "At or below"), label: "Against 4%" },
    ], { caption: `US inflation each year, ${Y0}–${LAST}`, name: `inflation-${Y0}-${LAST}`, csv: rows.map((d) => ({ year: d.y, inflation: d.v })) });
  }

  // ---------- rolling 5, 10, 30 and 40 years
  const w5 = windows(5, Y0), w10 = windows(10, Y0), w30 = windows(30, Y0), w40 = windows(40, Y0);
  const a5 = w5.filter((w) => w.v > CLAIM), a10 = w10.filter((w) => w.v > CLAIM);
  const l5 = w5[w5.length - 1], l10 = w10[w10.length - 1];
  stats($("#roll-tiles"), [
    tile("5-year stretches above 4%", `${a5.length} of ${w5.length}`, `${Math.round((100 * a5.length) / w5.length)}% of them`),
    tile("10-year stretches above 4%", `${a10.length} of ${w10.length}`, `${Math.round((100 * a10.length) / w10.length)}%, none ending after ${a10.length ? a10[a10.length - 1].end : "—"}`),
    tile(`The last 5 years, ${l5.start}–${l5.end}`, pct(l5.v), "a year, compounded"),
    tile(`The last 10 years, ${l10.start}–${l10.end}`, pct(l10.v), "a year, compounded"),
  ]);

  {
    const [lo, hi] = range([...w5, ...w10].map((w) => w.v), 0.02);
    const LINES = [[5, w5], [10, w10], [30, w30], [40, w40]].map(([n, ws]) => ({ n, ws, name: `${n} years`, by: new Map(ws.map((w) => [w.end, w])), last: ws[ws.length - 1] }));
    const rows = LINES.flatMap((o) => o.ws.map((w) => ({ ...w, n: o.n, z: o.name })));
    const color = { domain: LINES.map((o) => o.name), range: LINES.map((o) => ROLL[o.n]) };
    // shade years that end a stretch above 4% (5 or 10 years)
    const hot = new Set([...a5, ...a10].map((w) => w.end));
    const shade = runs([...hot].sort((a, b) => a - b)).flatMap((r) => {
      const [a, b] = r.split("–").map(Number);
      return span(a - 0.5, (b || a) + 0.5, { y: [lo, hi] });
    });
    chart($("#roll"), (width) => lineChart(rows, {
      x: "end", y: "v", z: "z", color, strokeWidth: 2.5, crosshair: true,
      labels: { format: (r) => `${r.n} yr ${pct(r.v)}`, gap: (hi - lo) * 0.05, fontSize: 12.5 },
      before: [...shade, ...zeroLine()],
      after: [
        ...refLine(CLAIM),
        ...refLine(BOOK - 0.5, { axis: "x" }),
        ...(FIRST_BOOK >= Y0 ? refLine(FIRST_BOOK, { axis: "x" }) : []),
      ],
      xAxis: yearAxis(Y0, LAST, { pad: 0.5, values: ticks(Y0, width) }),
      yAxis: valueAxis({ domain: [lo, hi], nice: false, values: steps(lo, hi, 0.02), format: (v) => pct(v, 0) }),
      margin: { top: 16, right: 92, bottom: 28, left: 44 },
      tip: tipRows((d) => {
        const y = d.end;
        return {
          title: `Stretches ending ${y}`,
          rows: [
            ...LINES.map((o) => { const w = o.by.get(y); return w ? [`${o.n} years, ${w.start}–${w.end}`, pct(w.v), ROLL[o.n]] : [`${o.n} years`, "before the data"]; }),
            ["That year alone", pct(inf(y))],
          ],
        };
      }),
    }), { height: (w) => (w < NARROW ? 280 : 320), label: `Inflation over every 5, 10, 30 and 40-year stretch ending ${Y0 + 4} to ${LAST}, against Ramsey's 4%` });
    const ends = years.filter((y) => y >= Y0 + 4);
    figureData($("#roll-fig"), ends, [
      { key: (y) => y, label: "Ending" },
      ...LINES.map((o) => ({ key: (y) => o.by.get(y)?.v ?? null, label: o.name, numeric: true, format: (v) => (v == null ? "" : pct(v)) })),
    ], { caption: `Inflation a year over stretches ending ${Y0 + 4}–${LAST}`, name: `inflation-stretches-${Y0}-${LAST}`,
      csv: ends.map((y) => Object.assign({ end: y }, ...LINES.map((o) => ({ [`y${o.n}`]: o.by.get(y)?.v ?? "" })))) });
  }

  // ---------- every window length side by side
  lensTable.update(lens.map(([n, label]) => {
    const ws = windows(n, Y0), up = ws.filter((w) => w.v > CLAIM);
    const pre = ws.filter((w) => w.end <= 2002), post = ws.filter((w) => w.start >= 2003);
    const max = ws.reduce((a, b) => (b.v > a.v ? b : a)), min = ws.reduce((a, b) => (b.v < a.v ? b : a));
    const span = (w) => n === 1 ? String(w.end) : `${w.start}–${w.end}`;
    const share = (s) => s.length ? `${s.filter((w) => w.v > CLAIM).length} of ${s.length}` : "none yet";
    return { label, above: sub(`${up.length} of ${ws.length}`, `${Math.round((100 * up.length) / ws.length)}%`), pre: share(pre), post: share(post),
      max: sub(pct(max.v), span(max)), min: sub(pct(min.v), span(min)) };
  }), { caption: `How often prices beat 4%, by length of stretch, ${Y0}–${LAST}` });

  // ---------- the case for 4%
  const a30 = w30.filter((w) => w.v > CLAIM), a40 = w40.filter((w) => w.v > CLAIM), l40 = w40[w40.length - 1];
  $("#case").innerHTML = [
    `<li><b>A reader in 2003 had just lived through ${pct(cagr(1973, 2002))} a year.</b> That was the rate from 1973 to 2002. Every 30-year stretch ending ${runs(a30.map((w) => w.end)).join(", ")} ran above 4%, ${a30.length} in all. Assuming 4% was cautious against the record of the day, not careless.</li>`,
    `<li><b>Five-year stretches run hot often.</b> ${a5.length} of ${w5.length} ran above 4%, in ${runs(a5.map((w) => w.end)).length} spells: stretches ending ${runs(a5.map((w) => w.end)).join(", ")}. The latest, ${l5.start}–${l5.end}, ran ${pct(l5.v)} a year. A retiree whose raises follow prices feels those spells in full.</li>`,
    `<li><b>Over 40 years, 4% was often too low.</b> ${a40.length} of ${w40.length} forty-year stretches ran above 4%, every one ending ${runs(a40.map((w) => w.end)).join(", ")}. Each of those includes 1974 to 1978, when prices rose 5% to 12% a year. Forty years is the book’s saving example, $625 a month from age 30 to 70, so a saver in those years needed more than the book’s numbers to keep the same buying power. The latest, ${l40.start}–${l40.end}, ran ${pct(l40.v)} a year.</li>`,
    `<li><b>Guessing high costs less than guessing low.</b> If prices rise slower than planned, the check needs smaller raises and the nest egg has room to spare. If they rise faster, the check falls behind or the nest egg drains faster. Of the book’s numbers, this is the one the record supports.</li>`,
  ].join("");
}

// ---------- share buttons: the same picture as on the charts-to-share page, in a dialog
document.querySelectorAll("[data-share]").forEach((b) => b.addEventListener("click", () => {
  const card = window.CARDS.list.find((c) => c.id === b.dataset.share);
  window.ShareKit.open(card, location.href.split("#")[0]);
}));

// ---------- years shown
const pick = (from) => { Y0 = from; draw(); };
const seg = segmented($("#from"), { onChange: (v) => { const f = +v; history.replaceState(null, "", f === 1926 ? location.pathname : "#from=" + f); pick(f); } });
const start = /from=1872/.test(location.hash) ? 1872 : 1926;
seg.set(String(start));
pick(start);
