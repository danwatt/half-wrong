// "When does the 8% come out?" — Ramsey's steady world (12% every year, 4% inflation every year, $40,000 from
// $500,000 raised each January), with the withdrawal taken at different times of year. Synthetic numbers only.
// Compounding: "year", 12% and 4% a year; or "month", 1% a month (12.68% a year) and 1/3% a month (4.07% a year).
// Either way the check is raised once a year, each January, as the book describes.
(function () {
  "use strict";
  const START = 5e5, YEARS = 50, LIMIT = 150;
  const COMP = {
    year: { m: Math.pow(1.12, 1 / 12) - 1, infl: 0.04 }, // the monthly rate that makes 12% over a year
    month: { m: 0.01, infl: Math.pow(1 + 0.04 / 12, 12) - 1 },
  };
  // Paid at the end of each month, each dollar leaves on average early enough to miss 5.39% of growth by year end:
  // F = ((1+m)^12 - 1) / (12m). The year-end break-even of 8% then becomes 8% / F = 7.59%.
  const m12 = COMP.year.m, F = (Math.pow(1 + m12, 12) - 1) / (12 * m12);
  const CASES = [ // in the order they run out: January 1 first, then monthly at 8%, 7.69% and 7.59%, then December 31
    { key: "start", color: "start", dash: "", name: "All on January 1, 8%", first: 0.08 * START, sub: "the year's $40,000 out first, then a year's growth on the rest", lump: "start" },
    { key: "m12", color: "m", dash: "", name: "Monthly, 8%", first: 0.08 * START, sub: "$3,333 a month, the book's 8% as a paycheck" },
    { key: "m769", color: "m", dash: "8 5", name: "Monthly, 7.69%", first: 0.08 / 1.04 * START, sub: "$3,205 a month: 12% ÷ 4% inflation (1.12 ÷ 1.04), the real return" },
    { key: "m759", color: "m", dash: "2 4", name: "Monthly, 7.59%", first: (0.08 / F) * START, sub: "$3,163 a month, the most that lasts at 12% a year" },
    { key: "end", color: "end", dash: "", name: "All on December 31, 8%", first: 0.08 * START, sub: "a year's growth first, then the year's $40,000 out", lump: "end" },
  ];
  // each case: balance at the end of every year, in plain dollars (and today's), and the year it ran out
  let INFL;
  function compute(comp) {
    const { m } = COMP[comp];
    INFL = COMP[comp].infl;
    CASES.forEach((c) => {
      let B = START, W = c.first;
      c.bal = [START]; c.real = [START]; c.gone = null;
      for (let y = 1; y <= LIMIT && c.gone == null; y++) {
        if (c.lump === "start") B = (B - W) * Math.pow(1 + m, 12);
        else if (c.lump === "end") B = B * Math.pow(1 + m, 12) - W;
        else for (let k = 0; k < 12; k++) B = B * (1 + m) - W / 12; // a month's growth, then the check
        if (B <= 0) c.gone = y;
        B = Math.max(0, B);
        c.bal.push(B); c.real.push(B / Math.pow(1 + INFL, y));
        W *= 1 + INFL;
      }
      while (c.bal.length <= YEARS) { c.bal.push(0); c.real.push(0); }
    });
  }
  const $ = (s) => document.querySelector(s);
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const short = (v) => v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1000 ? "$" + Math.round(v / 1000) + "K" : "$0";
  // a short line in the case's color and dash, for the legend, table and tooltip
  const key = (c) => `<svg class="lkey" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:var(--t-${c.color})" stroke-width="2.5"${c.dash ? ` stroke-dasharray="${c.dash.split(" ").map((n) => n * 0.6).join(" ")}"` : ""}/></svg>`;

  // dollars: "plain", or "real": today's dollars, inflation taken out. comp: how often 12% and 4% compound
  const state = { dollars: "plain", comp: "year" };
  const NOTE = {
    year: {
      plain: "The balance in plain dollars. To keep up with prices it has to grow 4% a year, to about $3.5 million after 50 years. Only all on December 31 and the monthly 7.59% do. Hover for each year.",
      real: "The balance after inflation. Keeping up means staying at $500,000 or above. Only all on December 31, which stays exactly flat, and the monthly 7.59% do. Hover for each year.",
    },
    month: {
      plain: "The balance in plain dollars, at 1% a month with prices rising a third of a percent a month. To keep up it has to grow 4.07% a year, to about $3.7 million after 50 years. Every line but January 1 does; all on January 1 still runs out, in year 40. Hover for each year.",
      real: "The balance after inflation, at 1% a month with prices rising a third of a percent a month. Keeping up means staying at $500,000 or above. Every line but January 1 does; all on January 1 still runs out, in year 40. Hover for each year.",
    },
  };
  $("#timing-legend").innerHTML = CASES.map((c) => `<span>${key(c)}${c.name}</span>`).join("");
  const NS = "http://www.w3.org/2000/svg", svg = $("#timing"), tip = $("#tip");
  const W = 1040, Hh = 340, L = 64, R = 180, T = 16, B = 34;
  const x = (y) => L + (y / YEARS) * (W - L - R);

  function draw() {
    compute(state.comp);
    const real = state.dollars === "real", v = (c) => (real ? c.real : c.bal);
    document.querySelectorAll("[data-dollars]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.dollars === state.dollars)));
    document.querySelectorAll("[data-comp]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.comp === state.comp)));
    $("#timing-note").textContent = NOTE[state.comp][state.dollars];

    // ---------- table
    $("#timing-table").innerHTML = `<thead><tr><th scope="col">Drawn <small>(balances in ${real ? "today's" : "plain"} dollars)</small></th><th scope="col">First year</th>${[10, 20, 30].map((y) => `<th scope="col">After ${y} years</th>`).join("")}<th scope="col">Money runs out</th></tr></thead><tbody>` +
      CASES.map((c) => `<tr><th scope="row">${key(c)}${c.name}<small>${c.sub}</small></th><td>${money(c.first)}</td>${[10, 20, 30].map((y) => `<td>${v(c)[y] > 0 ? short(v(c)[y]) : "—"}</td>`).join("")}<td>${c.gone ? `<b>Year ${c.gone}</b>` : "Never"}</td></tr>`).join("") + "</tbody>";

    // ---------- chart: one line per case
    svg.innerHTML = "";
    // the scale rounds up to a whole step, with at least a quarter of the start as headroom
    const max = Math.max(START * 1.25, ...CASES.map((c) => Math.max(...v(c).slice(0, YEARS + 1))));
    const step = [START / 4, START / 2, START, START * 2, START * 4].find((s) => max / s <= 8) || START * 8;
    const hi = Math.ceil(max / step) * step;
    const yv = (n) => T + (1 - n / hi) * (Hh - T - B);
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
    for (let n = 0; n <= hi + 1; n += step) {
      el("line", { x1: L, x2: W - R, y1: yv(n), y2: yv(n), class: n ? "grid" : "axis" });
      el("text", { x: L - 8, y: yv(n) + 4, "text-anchor": "end" }, !n ? "$0" : n >= 1e6 ? "$" + +(n / 1e6).toFixed(2) + "M" : "$" + Math.round(n / 1000) + "K");
    }
    for (let y = 0; y <= YEARS; y += 10) el("text", { x: x(y), y: Hh - B + 18, "text-anchor": "middle" }, y ? `Year ${y}` : "Start");
    // solid lines first, so the dashed and dotted ones draw on top where they cross
    [...CASES].sort((a, b) => !!a.dash - !!b.dash).forEach((c) => {
      const last = Math.min(c.gone || YEARS, YEARS);
      el("path", { class: "tline", style: `stroke:var(--t-${c.color})`, ...(c.dash ? { "stroke-dasharray": c.dash } : {}), d: v(c).slice(0, last + 1).map((n, y) => `${y ? "L" : "M"}${x(y).toFixed(1)},${yv(n).toFixed(1)}`).join("") });
      if (c.gone && c.gone <= YEARS) {
        el("circle", { cx: x(c.gone), cy: yv(0), r: 4, style: `fill:var(--t-${c.color})`, class: "gone" });
        el("text", { x: x(c.gone), y: yv(0) - 9, "text-anchor": "middle", class: "tlabel" }, `Year ${c.gone}`);
      }
    });
    // the lines still going at year 50 are named at the right edge, nudged apart where they meet
    const right = CASES.filter((c) => !c.gone || c.gone > YEARS).map((c) => ({ c, y: yv(v(c)[YEARS]) + 4 })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < right.length; i++) right[i].y = Math.max(right[i].y, right[i - 1].y + 15);
    right.forEach((r) => el("text", { x: W - R + 8, y: r.y, class: "tlabel" }, r.c.gone ? `${r.c.name}, gone year ${r.c.gone}` : r.c.name));

    // ---------- hover: a crosshair per year
    const cross = el("line", { class: "cross", y1: T, y2: Hh - B, x1: -10, x2: -10 });
    const hit = el("rect", { x: L, y: T, width: W - L - R, height: Hh - T - B, class: "hit" });
    hit.addEventListener("pointermove", (e) => {
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(svg.getScreenCTM().inverse());
      const y = Math.max(0, Math.min(YEARS, Math.round(((q.x - L) / (W - L - R)) * YEARS)));
      cross.setAttribute("x1", x(y)); cross.setAttribute("x2", x(y));
      // spending during year y (raised 4% each January), and the balance needed at the end of it to keep up with prices
      const spent = (c) => !y ? "" : c.gone && c.gone < y ? "—" : c.gone === y ? "ran out" : money(real ? c.first : c.first * Math.pow(1 + INFL, y - 1));
      const target = START * Math.pow(1 + INFL, y), rise = y ? target - target / (1 + INFL) : 0;
      tip.innerHTML = `<b>${y ? "End of year " + y : "Start"}</b><br><span class="muted">in ${real ? "today's" : "plain"} dollars</span>` +
        `<div class="t-grid"><span></span><span>Balance</span><span>${y ? "Spent that year" : ""}</span>` +
        CASES.map((c) => `<span>${key(c)}${c.name}</span><span>${v(c)[y] > 0 ? money(v(c)[y]) : "gone"}</span><span>${spent(c)}</span>`).join("") + "</div>" +
        `<div class="t-row"><span>Balance needed to keep up</span><span>${money(real ? START : target)}</span></div>` +
        (y ? (real ? `<div class="t-row"><span>In plain dollars</span><span>${money(target)}</span></div>` : "") +
          `<div class="t-row"><span>Inflation raised it in year ${y}${real ? " (plain $)" : ""}</span><span>+${money(rise)}</span></div>` +
          `<div class="t-row"><span>Raised since the start${real ? " (plain $)" : ""}</span><span>+${money(target - START)}</span></div>` : "");
      tip.hidden = false;
      const tx = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), ty = e.clientY + 14 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 14;
      tip.style.left = tx + "px"; tip.style.top = ty + "px";
    });
    hit.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("x1", -10); cross.setAttribute("x2", -10); });
  }
  document.querySelectorAll("[data-dollars]").forEach((b) => b.addEventListener("click", () => { state.dollars = b.dataset.dollars; draw(); }));
  document.querySelectorAll("[data-comp]").forEach((b) => b.addEventListener("click", () => { state.comp = b.dataset.comp; draw(); }));
  draw();
})();
