// Checking against Morningstar: renders reports.js (window.HYPO), which check_hypo.py --js writes from
// Morningstar Hypothetical Portfolio Illustrations. Each report carries the settings read off the PDF, the
// year-by-year table Morningstar printed, the same settings rerun from Yahoo daily prices (replicated), and the
// rerun with one rule at a time changed toward this site's model.
(function () {
  "use strict";
  const D = window.HYPO || { reports: [] }, R = D.reports;
  const $ = (s) => document.querySelector(s);
  const usd = (v) => (v < 0 ? "−$" : "$") + Math.round(Math.abs(v)).toLocaleString("en-US");
  const pct = (v, d = 2) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const date = (iso) => { const [y, m, d] = iso.split("-").map(Number); return d ? `${MON[m - 1]} ${d}, ${y}` : `${MON[m - 1]} ${y}`; };
  const yearOf = (iso) => +iso.slice(0, 4);
  const HOW = { 1: "a month", 3: "a quarter", 6: "twice a year", 12: "a year" };
  const OUT = { kept: "Kept up with inflation", shrank: "Lasted, but shrank", out: "Ran out of money" };

  // the settings, summed across holdings
  const put = (r) => r.holdings.reduce((a, h) => a + h.invest, 0);
  const invested = (r) => r.holdings.reduce((a, h) => a + h.invest * (1 - h.load), 0);
  const draw = (r) => r.holdings.reduce((a, h) => a + (h.amount < 0 ? -h.amount * 12 / h.freq : 0), 0);
  const funds = (r) => r.holdings.map((h) => h.ticker).join(" + ");
  const loads = (r) => [...new Set(r.holdings.map((h) => pct(h.load)))].join(", ");
  const freq = (r) => HOW[r.holdings[0].freq];

  const short = (v) => (v >= 1e6 ? `$${(v / 1e6).toFixed(2)}M` : `$${Math.round(v / 1e3)}K`);
  // one outcome cell: a colored dot, then what happened, with detail on a second line; compact: $1.05M, $571K
  function cell(o, start, compact) {
    const m = compact ? short : usd;
    if (!o) return "—";
    if (o.outcome === "out") {
      const yrs = (yearOf(o.ranOut) - yearOf(start)) * 12 + (+o.ranOut.slice(5, 7) - +start.slice(5, 7));
      return `<i class="hy-dot" data-o="out"></i>Ran out ${date(o.ranOut)}<small>year ${Math.floor(yrs / 12) + 1}</small>`;
    }
    return `<i class="hy-dot" data-o="${o.outcome}"></i>${m(o.final)} left<small>${m(o.real)} in ${yearOf(start)} dollars</small>`;
  }
  // Morningstar's printed result: the final value, or the year the balance hit zero
  function msCell(r) {
    const m = r.morningstar;
    if (!m) return "—";
    if (m.ranOutYear) return `<i class="hy-dot" data-o="out"></i>Ran out in ${m.ranOutYear}<small>year ${m.ranOutYear - yearOf(r.start) + 1}</small>`;
    return `<i class="hy-dot" data-o="${r.replicated.outcome}"></i>${usd(m.final ?? m.years[m.years.length - 1].end)} left`;
  }

  const empty = !R.length;
  document.querySelectorAll("[data-hy-empty]").forEach((e) => (e.hidden = !empty));
  document.querySelectorAll("[data-hy-full]").forEach((e) => (e.hidden = empty));
  if (D.built) $("#hy-built").textContent = date(D.built);
  if (empty) return;

  // ---------- every report: settings, then Morningstar's result next to the rerun
  // seven columns, so the table fits the card: settings two to a cell, detail on a second line
  const charge = (r) => r.holdings.some((h) => h.load) ? `${usd(invested(r))} after ${loads(r).replace(/\.00%/g, "%")} charge` : "no sales charge";
  const gap = (e) => (e < 0.0001 ? "under 0.01%" : pct(e));
  $("#hy-summary").innerHTML =
    `<thead><tr><th scope="col">Fund</th><th scope="col">Retired</th><th scope="col">Put in</th><th scope="col">Withdrawals</th>` +
    `<th scope="col">Morningstar</th><th scope="col">Rerun, same rules</th><th scope="col">Year-end gap</th></tr></thead><tbody>` +
    R.map((r, i) => `<tr data-i="${i}"><th scope="row"><button class="hy-pick" type="button" data-i="${i}">${funds(r)}</button></th>` +
      `<td>${date(r.start)}<small>${Math.round(r.length)} years, to ${yearOf(r.end)}</small></td>` +
      `<td>${usd(put(r))}<small>${charge(r)}</small></td>` +
      `<td>${usd(draw(r))} ${freq(r)}<small>raised ${pct(r.raise, 0)} a year</small></td>` +
      `<td>${msCell(r)}</td><td>${cell(r.replicated, r.start)}</td>` +
      `<td>${r.fit ? gap(r.fit.meanError) : "—"}</td></tr>`).join("") + "</tbody>";

  // ---------- one rule at a time, every report
  const RULES = [
    { key: "morningstar", head: "Morningstar's rules", sub: "yearly, flat raise" },
    { key: "cpi", head: "Raised by inflation", sub: "not the flat raise" },
    { key: "monthly", head: "Paid monthly", sub: "not once a year" },
    { key: "both", head: "Monthly, raised by inflation", sub: "both changes" },
    { key: "site", head: "This site's model", sub: "both, from January" },
  ];
  $("#hy-rules").innerHTML =
    `<thead><tr><th scope="col">Fund, start</th>${RULES.map((c) => `<th scope="col">${c.head}<small>${c.sub}</small></th>`).join("")}</tr></thead><tbody>` +
    R.map((r) => `<tr><th scope="row">${funds(r)}<small>${date(r.start)}</small></th>` +
      RULES.map((c) => { const o = r.rules.find((x) => x.key === c.key) || (c.key === "site" && r.rules.find((x) => x.key === "dec31")); return `<td>${o ? cell(o, o.start, true) : "—"}</td>`; }).join("") + "</tr>").join("") + "</tbody>";

  // ---------- one report, year by year
  const NS = "http://www.w3.org/2000/svg", svg = $("#hy-chart");
  const W = 1040, Hh = 300, L = 70, Rm = 20, Tp = 16, B = 30;
  let cur = 0;

  function show(i) {
    cur = i;
    const r = R[i], m = r.morningstar, rep = r.replicated.years;
    document.querySelectorAll("#hy-summary tbody tr").forEach((tr) => tr.classList.toggle("on", +tr.dataset.i === i));
    $("#hy-choose").value = String(i);
    $("#hy-settings").innerHTML = [
      ["Put in", `${usd(put(r))}, ${charge(r)}`],
      ["Withdrawals", `${usd(draw(r))} ${freq(r)}, raised ${pct(r.raise, 0)} a year`],
      ["Fund grew", Object.entries(r.compounded || {}).map(([t, v]) => `${t} ${pct(v)} a year`).join(", ") + ` over ${r.length} years, with no money in or out`],
      ["Prices rose", `about ${pct(r.inflation)} a year`],
      r.mostThatLasts && ["Most that lasted", `${usd(r.mostThatLasts.amount)} the first year (${pct(r.mostThatLasts.rate)}), same rules`],
    ].filter(Boolean).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");

    // chart: Morningstar's year-end values as dots on a line, the rerun as a dashed line
    const years = Object.keys(rep).map(Number).filter((y) => !m || m.years.some((row) => row.year === y));
    const msv = m ? m.years.map((row) => [row.year, row.end]) : [];
    const top = Math.max(1, ...years.map((y) => rep[y]), ...msv.map((p) => p[1]));
    const step = Math.pow(10, Math.floor(Math.log10(top))) / 2, ymax = Math.ceil(top / step) * step;
    const y0 = years[0], y1 = years[years.length - 1];
    const x = (y) => L + (W - L - Rm) * (y1 > y0 ? (y - y0) / (y1 - y0) : 0.5), y = (v) => Tp + (Hh - Tp - B) * (1 - v / ymax);
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    svg.innerHTML = "";
    const el = (tag, a, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
    for (let v = 0; v <= ymax + 1; v += step * (ymax / step > 8 ? 2 : 1)) {
      el("line", { x1: L, x2: W - Rm, y1: y(v), y2: y(v), class: v ? "grid" : "axis" });
      el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, v >= 1e6 ? `$${(v / 1e6).toFixed(v % 1e6 ? 1 : 0)}M` : `$${Math.round(v / 1e3)}K`);
    }
    const every = years.length > 24 ? 5 : years.length > 12 ? 2 : 1;
    years.forEach((yr) => { if ((yr - y0) % every === 0) el("text", { x: x(yr), y: Hh - 8, "text-anchor": "middle" }, yr); });
    const path = (pts) => pts.map(([a, b], k) => `${k ? "L" : "M"}${x(a).toFixed(1)},${y(b).toFixed(1)}`).join("");
    if (msv.length) el("path", { d: path(msv), class: "tline hy-ms" });
    el("path", { d: path(years.map((yr) => [yr, rep[yr]])), class: "tline hy-rep" });
    msv.forEach(([a, b]) => el("circle", { cx: x(a), cy: y(b), r: 4, class: "hy-ms-dot" }));
    svg.setAttribute("aria-label", `Year-end balance, Morningstar's report against the rerun, ${funds(r)} from ${yearOf(r.start)}`);

    // table: Morningstar's row for each year next to the rerun's year-end value
    $("#hy-years").innerHTML = m
      ? `<thead><tr><th scope="col">Year</th><th scope="col">Start of year</th><th scope="col">Added</th><th scope="col">Taken out</th><th scope="col">End of year</th><th scope="col">Rerun</th><th scope="col">Gap</th></tr></thead><tbody>` +
        m.years.map((row) => { const o = rep[row.year] ?? (row.year === yearOf(r.end) ? r.replicated.final : null); return `<tr><th scope="row">${row.year}</th><td>${usd(row.begin)}</td><td>${row.added ? usd(row.added) : "—"}</td><td>${row.withdrawn ? usd(row.withdrawn) : "—"}</td><td>${usd(row.end)}</td>` +
          `<td>${o == null ? "—" : usd(o)}</td><td>${o == null || !row.end ? "—" : pct(o / row.end - 1)}</td></tr>`; }).join("") + "</tbody>"
      : `<tbody><tr><td>Entered by hand: no Morningstar table to compare.</td></tr></tbody>`;
  }

  // the dropdown above the chart, so another report is one click away without scrolling back to the table
  $("#hy-choose").innerHTML = R.map((r, i) => `<option value="${i}">${funds(r)}, ${date(r.start)} to ${date(r.end)}</option>`).join("");
  $("#hy-choose").addEventListener("change", (e) => show(+e.target.value));
  document.addEventListener("click", (e) => { const b = e.target.closest(".hy-pick"); if (b) { show(+b.dataset.i); $("#h-report").scrollIntoView({ behavior: "smooth", block: "start" }); } });
  $("#hy-legend").innerHTML = `<span><i class="hy-ms-key"></i>Morningstar's report, end of each year</span><span><i class="dash hy-rep-key"></i>Rerun from daily prices, same rules</span>`;
  show(cur);
})();
