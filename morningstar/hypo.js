// Checking against Morningstar: renders reports.js (window.HYPO), which check_hypo.py --js writes from
// Morningstar Hypothetical Portfolio Illustrations. Each report carries the settings read off the PDF, the
// year-by-year table Morningstar printed, the same settings rerun from Yahoo daily prices (replicated), and the
// rerun with one rule at a time changed toward this site's model.
// Drawn with Bluebonnet 1.2: table() for the three tables (summary rows pick the report shown), factsHTML() for its
// settings, and a lineChart (TanStack Charts) with the rerun as a dashed pointLine(), legend() and figureData().
import { legend } from "../vendor/bluebonnet-1.2/bluebonnet-charts.js";
import { chart, figureData, lineChart, pointLine, tipRows, valueAxis } from "../vendor/bluebonnet-1.2/bluebonnet-marks.js";
import { factsHTML, table } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const D = window.HYPO || { reports: [] }, R = D.reports;
const $ = (s) => document.querySelector(s);
const usd = (v) => (v < 0 ? "−$" : "$") + Math.round(Math.abs(v)).toLocaleString("en-US");
const pct = (v, d = 2) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const date = (iso) => { const [y, m, d] = iso.split("-").map(Number); return d ? `${MON[m - 1]} ${d}, ${y}` : `${MON[m - 1]} ${y}`; };
const yearOf = (iso) => +iso.slice(0, 4);
const HOW = { 1: "a month", 3: "a quarter", 6: "twice a year", 12: "a year" };

// the settings, summed across holdings
const put = (r) => r.holdings.reduce((a, h) => a + h.invest, 0);
const invested = (r) => r.holdings.reduce((a, h) => a + h.invest * (1 - h.load), 0);
const draw = (r) => r.holdings.reduce((a, h) => a + (h.amount < 0 ? -h.amount * 12 / h.freq : 0), 0);
const funds = (r) => r.holdings.map((h) => h.ticker).join(" + ");
const loads = (r) => [...new Set(r.holdings.map((h) => pct(h.load)))].join(", ");
const freq = (r) => HOW[r.holdings[0].freq];

const short = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1e3)}K`);
const dot = (o) => `<i class="bb-dot bb-dot--square" data-o="${o}"></i>`;
const sub = (s) => `<span class="bb-subline">${s}</span>`;
// one outcome cell: a colored dot, then what happened, with detail on a second line; compact: $1.05M, $571K
function cell(o, start, compact) {
  const m = compact ? short : usd;
  if (!o) return "—";
  if (o.outcome === "out") {
    const yrs = (yearOf(o.ranOut) - yearOf(start)) * 12 + (+o.ranOut.slice(5, 7) - +start.slice(5, 7));
    return `${dot("out")}Ran out ${date(o.ranOut)}${sub(`year ${Math.floor(yrs / 12) + 1}`)}`;
  }
  return `${dot(o.outcome)}${m(o.final)} left${sub(`${m(o.real)} in ${yearOf(start)} dollars`)}`;
}
// Morningstar's printed result: the final value, or the year the balance hit zero
function msCell(r) {
  const m = r.morningstar;
  if (!m) return "—";
  if (m.ranOutYear) return `${dot("out")}Ran out in ${m.ranOutYear}${sub(`year ${m.ranOutYear - yearOf(r.start) + 1}`)}`;
  return `${dot(r.replicated.outcome)}${usd(m.final ?? m.years[m.years.length - 1].end)} left`;
}

const empty = !R.length;
document.querySelectorAll("[data-hy-empty]").forEach((e) => (e.hidden = !empty));
document.querySelectorAll("[data-hy-full]").forEach((e) => (e.hidden = empty));
if (D.built) $("#hy-built").textContent = date(D.built);
if (!empty) init();

function init() {
  const html = (v) => v;
  const col = (key, label, more) => ({ key, label, text: true, sort: false, format: html, ...more });
  const TABLE = "bb-table--compact hy";

  // ---------- every report: settings, then Morningstar's result next to the rerun
  // seven columns, so the table fits: settings two to a cell, detail on a second line
  const charge = (r) => r.holdings.some((h) => h.load) ? `${usd(invested(r))} after ${loads(r).replace(/\.00%/g, "%")} charge` : "no sales charge";
  const gap = (e) => (e < 0.0001 ? "under 0.01%" : pct(e));
  let cur = 0;
  const summary = table($("#hy-summary"), {
    className: TABLE,
    columns: [
      col("fund", "Fund", { rowHeader: true, value: (r) => `<span class="hy-pick">${funds(r)}</span>` }),
      col("start", "Retired", { value: (r) => `${date(r.start)}${sub(`${Math.round(r.length)} years, to ${yearOf(r.end)}`)}` }),
      col("put", "Put in", { value: (r) => `${usd(put(r))}${sub(charge(r))}` }),
      col("draw", "Withdrawals", { value: (r) => `${usd(draw(r))} ${freq(r)}${sub(`raised ${pct(r.raise, 0)} a year`)}` }),
      col("ms", "Morningstar", { value: msCell }),
      col("rep", "Rerun, same rules", { value: (r) => cell(r.replicated, r.start) }),
      col("gap", "Year-end gap", { value: (r) => (r.fit ? gap(r.fit.meanError) : "—") }),
    ],
    rowId: (r) => R.indexOf(r),
    highlight: (r) => R.indexOf(r) === cur,
    onRow: (r) => { show(R.indexOf(r)); $("#h-report").scrollIntoView({ behavior: "smooth", block: "start" }); },
  });

  // ---------- one rule at a time, every report
  const RULES = [
    { key: "morningstar", head: "Morningstar's rules", sub: "yearly, flat raise" },
    { key: "cpi", head: "Raised by inflation", sub: "not the flat raise" },
    { key: "monthly", head: "Paid monthly", sub: "not once a year" },
    { key: "both", head: "Monthly, raised by inflation", sub: "both changes" },
    { key: "site", head: "This site's model", sub: "both, from January" },
  ];
  table($("#hy-rules"), {
    className: TABLE,
    columns: [
      col("fund", "Fund, start", { rowHeader: true, value: (r) => `${funds(r)}${sub(date(r.start))}` }),
      ...RULES.map((c) => col(c.key, `${c.head}${sub(c.sub)}`, {
        value: (r) => { const o = r.rules.find((x) => x.key === c.key) || (c.key === "site" && r.rules.find((x) => x.key === "dec31")); return o ? cell(o, o.start, true) : "—"; } })),
    ],
  }).update(R);

  // ---------- one report, year by year
  const years = table($("#hy-years"), { className: "bb-table--nums bb-table--compact", columns: [] });
  const colors = { domain: ["Morningstar's report, end of each year", "Rerun from daily prices, same rules"], range: ["var(--chart-1)", "var(--chart-2)"] };
  legend($("#hy-legend"), [{ label: colors.domain[0], color: colors.range[0], shape: "dot" }, { label: colors.domain[1], color: colors.range[1], shape: "dash" }]);

  function show(i) {
    cur = i;
    const r = R[i], m = r.morningstar, rep = r.replicated.years;
    summary.update(R);
    $("#hy-choose").value = String(i);
    $("#hy-settings").innerHTML = factsHTML([
      ["Put in", `${usd(put(r))}, ${charge(r)}`],
      ["Withdrawals", `${usd(draw(r))} ${freq(r)}, raised ${pct(r.raise, 0)} a year`],
      ["Fund grew", Object.entries(r.compounded || {}).map(([t, v]) => `${t} ${pct(v)} a year`).join(", ") + ` over ${r.length} years, with no money in or out`],
      ["Prices rose", `about ${pct(r.inflation)} a year`],
      r.mostThatLasts && ["Most that lasted", `${usd(r.mostThatLasts.amount)} the first year (${pct(r.mostThatLasts.rate)}), same rules`],
    ]);

    // chart: Morningstar's year-end values as dots on a line, the rerun as a dashed line
    const yrs = Object.keys(rep).map(Number).filter((y) => !m || m.years.some((row) => row.year === y));
    const msv = m ? m.years.map((row) => [row.year, row.end]) : [];
    const top = Math.max(1, ...yrs.map((y) => rep[y]), ...msv.map((p) => p[1]));
    const step = Math.pow(10, Math.floor(Math.log10(top))) / 2, ymax = Math.ceil(top / step) * step;
    const y0 = yrs[0], y1 = yrs[yrs.length - 1];
    const yTicks = [];
    for (let v = 0; v <= ymax + 1; v += step * (ymax / step > 8 ? 2 : 1)) yTicks.push(v);
    const every = yrs.length > 24 ? 5 : yrs.length > 12 ? 2 : 1;
    const xTicks = yrs.filter((yr) => (yr - y0) % every === 0);
    const msRows = msv.map(([year, v]) => ({ year, v })), repRows = yrs.map((year) => ({ year, v: rep[year] }));
    const msAt = new Map(msRows.map((d) => [d.year, d.v])), repAt = new Map(repRows.map((d) => [d.year, d.v]));
    // Morningstar's last row can be a part year past the rerun's last full one: keep it on the axis
    const xEnd = Math.max(y1, ...msRows.map((d) => d.year));
    const dashed = pointLine(repRows, { x: "year", y: "v", stroke: "var(--chart-2)", strokeWidth: 2, dash: "7 5", r: 0, id: "rerun" });
    const label = `Year-end balance, Morningstar's report against the rerun, ${funds(r)} from ${yearOf(r.start)}`;
    chart($("#hy-chart"), lineChart(msRows.length ? msRows : repRows, {
      // drawn as the report was: Morningstar's line, the rerun dashed over it, then Morningstar's dots on top
      x: "year", y: "v", stroke: msRows.length ? "var(--chart-1)" : "var(--chart-2)", crosshair: true,
      after: msRows.length ? [...dashed, ...pointLine(msRows, { x: "year", y: "v", line: false, r: 4, fill: "var(--chart-1)", id: "ms-dots" })] : [],
      xAxis: valueAxis({ domain: [y0, xEnd], nice: false, grid: false, values: xTicks, format: (v) => String(v) }),
      yAxis: valueAxis({ domain: [0, ymax], nice: false, values: yTicks, format: (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : `$${Math.round(v / 1e3)}K`) }),
      tip: tipRows((d) => ({
        title: String(d.year),
        rows: [msAt.has(d.year) && ["Morningstar's report", usd(msAt.get(d.year)), colors.range[0]], repAt.has(d.year) && ["Rerun", usd(repAt.get(d.year)), colors.range[1]]],
      })),
    }), { height: 300, label });
    $("#hy-note").textContent = `${funds(r)}, retired ${date(r.start)}.`;
    figureData($("#hy-fig"), [...new Set([...msAt.keys(), ...repAt.keys()])].sort((a, b) => a - b).map((year) => ({ year })), [
      { key: "year", label: "Year" },
      { key: (d) => msAt.get(d.year), label: "Morningstar's report", numeric: true, format: (v) => (v == null ? "" : usd(v)) },
      { key: (d) => repAt.get(d.year), label: "Rerun", numeric: true, format: (v) => (v == null ? "" : usd(v)) },
    ], { caption: label, name: `morningstar-${funds(r).toLowerCase().replace(/\W+/g, "-")}-${yearOf(r.start)}` });

    // table: Morningstar's row for each year next to the rerun's year-end value
    if (m) {
      const rerun = (row) => rep[row.year] ?? (row.year === yearOf(r.end) ? r.replicated.final : null);
      years.update(m.years, {
        nullText: "—",
        columns: [
          { key: "year", label: "Year", rowHeader: true, text: true, sort: false },
          { key: "begin", label: "Start of year", sort: false, format: usd },
          { key: "added", label: "Added", sort: false, value: (row) => row.added || null, format: usd },
          { key: "withdrawn", label: "Taken out", sort: false, value: (row) => row.withdrawn || null, format: usd },
          { key: "end", label: "End of year", sort: false, format: usd },
          { key: "rerun", label: "Rerun", sort: false, value: rerun, format: usd },
          { key: "gap", label: "Gap", sort: false, value: (row) => { const o = rerun(row); return o == null || !row.end ? null : o / row.end - 1; }, format: (v) => pct(v) },
        ],
      });
    } else {
      years.update([{ note: "Entered by hand: no Morningstar table to compare." }], { columns: [{ key: "note", label: "", text: true, sort: false }] });
    }
  }

  // the dropdown above the chart, so another report is one click away without scrolling back to the table
  $("#hy-choose").innerHTML = R.map((r, i) => `<option value="${i}">${funds(r)}, ${date(r.start)} to ${date(r.end)}</option>`).join("");
  $("#hy-choose").addEventListener("change", (e) => show(+e.target.value));
  show(cur);
}
