// "What if I'm half wrong?" — the book's couple saving $625 a month for 40 years (age 30 to 70), through every
// real 40-year stretch, against the book's $7,588,545, its "half wrong" $4 million and "six times wrong" (a sixth).
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
(function () {
  "use strict";
  const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
  const MONTHLY = 625, BOOK_SUM = 7588545, FROM = F.first, Y0 = 1926, LAST = H.last;
  const HALF = BOOK_SUM / 2; // $3,794,272.50
  // the book's own rate: the monthly growth that turns $625 at the start of each month for 40 years into $7,588,545
  // (about 1.0057% a month); a 30-year saver is measured against what that same rate gives over 30 years
  const mill = (v) => "$" + (v / 1e6).toFixed(2) + "M";
  const fv = (m, n) => (MONTHLY * (Math.pow(1 + m, n) - 1) / m) * (1 + m);
  const BOOK_M = (() => { let lo = 0.005, hi = 0.02; for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; fv(mid, 480) < BOOK_SUM ? (lo = mid) : (hi = mid); } return (lo + hi) / 2; })();
  // name: in sentences; label: beside its line on the chart
  const GOALSETS = {
    40: [
      { v: BOOK_SUM, label: "$7.59M, the book", name: "the book's $7.59 million" },
      { v: 4e6, label: "$4M, “half wrong”", name: "“half wrong”, $4 million", short: "$4 million" },
      { v: BOOK_SUM / 6, label: "$1.26M, “six times wrong”", name: "“six times wrong”, $1.26 million" },
    ],
    30: ((t) => [
      { v: t, label: `${mill(t)}, the book's math`, name: `the book's math for 30 years, ${mill(t)}` },
      { v: t / 2, label: `${mill(t / 2)}, half`, name: `half of that, ${mill(t / 2)}`, short: `half the book's math, ${mill(t / 2)}` },
      { v: t / 6, label: `${mill(t / 6)}, a sixth`, name: `a sixth of it, ${mill(t / 6)}` },
    ])(fv(BOOK_M, 360)),
  };
  let YEARS = 40, GOALS = GOALSETS[40];
  const SERIES = [
    { key: "four", name: "Four funds", long: "Ramsey's four funds, 25% each", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
    { key: "sp", name: "S&P 500 index", long: "the S&P 500 index (no costs)", first: Y0, r: (y) => H.stocks[y - H.first] },
    { key: "vf", name: "VFINX", long: "VFINX, Vanguard 500 Index Fund", first: F.first, r: (y) => F.compare.SP[y - F.first] },
  ];
  // raise: the deposit grows 4% each January, keeping up with the book's inflation
  // len: 40 years saving, age 30 to 70 (the book), or 30 years, age 35 to 65
  // goal: "book" measures against the book's figures; "custom" against a yearly rate the reader picks
  const state = { early: false, raise: false, len: 40, goal: "book", rate: 0.12 };
  const $ = (s) => document.querySelector(s);
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const pct = (r) => +(r * 100).toFixed(1) + "%";

  // Ramsey's investment calculator: the yearly rate split into twelve equal months, each deposit added at the end of
  // its month. $625 a month for 40 years gives $7,352,983 at 12% and $5,375,079 at 11%, within $3 of the calculator.
  // deposits: one monthly amount per year
  function calc(deposits, apr) {
    const m = apr / 12;
    let v = 0;
    for (let i = 0; i < deposits.length * 12; i++) v = v * (1 + m) + deposits[Math.floor(i / 12)];
    return v;
  }
  // the calculator rate that turns these deposits into this balance
  function calcRate(deposits, B) {
    let lo = -0.3, hi = 0.6;
    for (let k = 0; k < 50; k++) { const x = (lo + hi) / 2; calc(deposits, x) > B ? (hi = x) : (lo = x); }
    return (lo + hi) / 2;
  }
  const schedule = () => { const d = []; let D = MONTHLY; for (let i = 0; i < YEARS; i++) { d.push(D); if (state.raise) D *= 1.04; } return d; };
  // the goal lines for a rate the reader picks: what the calculator promises, half of it, and a sixth
  function customGoals() {
    const t = calc(schedule(), state.rate), p = pct(state.rate);
    return [
      { v: t, label: `${mill(t)}, ${p} a year`, name: `${mill(t)}, what ${p} a year promises`, short: `${p} a year, ${mill(t)}` },
      { v: t / 2, label: `${mill(t / 2)}, half`, name: `half of that, ${mill(t / 2)}`, short: `half of ${p}, ${mill(t / 2)}` },
      { v: t / 6, label: `${mill(t / 6)}, a sixth`, name: `a sixth of it, ${mill(t / 6)}` },
    ];
  }

  // one saver: $625 at the start of every month, each year's return spread evenly over its months
  function save(s, st) {
    let B = 0, P = 1, D = MONTHLY, put = 0;
    const deposits = [];
    for (let y = st; y < st + YEARS; y++) {
      const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { B = (B + D) * (1 + m); put += D; }
      deposits.push(D);
      P *= 1 + H.infl[y - H.first];
      if (state.raise) D *= 1.04;
    }
    // the steady yearly rate that would have turned the same deposits into the same balance
    let lo = -0.2, hi = 0.4;
    for (let k = 0; k < 60; k++) { const x = (lo + hi) / 2, mm = Math.pow(1 + x, 1 / 12) - 1; let v = 0; for (let i = 0; i < YEARS * 12; i++) v = (v + deposits[Math.floor(i / 12)]) * (1 + mm); v > B ? (hi = x) : (lo = x); }
    return { s, st, end: st + YEARS - 1, B, real: B / P, rate: (lo + hi) / 2, apr: calcRate(deposits, B), put, lastD: deposits[YEARS - 1] };
  }
  const reached = (o) => GOALS.filter((g) => o.B >= g.v).length; // 3 = the book's figure, 2 = half, 1 = a sixth

  const tip = $("#tip");
  function showTip(e, o) {
    const row = (k, v) => `<div class="t-row"><span>${k}</span><span>${v}</span></div>`;
    const n = reached(o);
    tip.innerHTML = `<b>${o.s.name}, saving ${o.st}–${o.end}</b><br><span class="muted">${state.raise ? `${money(MONTHLY)} a month, raised 4% a year to ${money(o.lastD)}; ${money(o.put)} in all` : `${money(MONTHLY)} a month for ${YEARS} years, ${money(o.put)} in all`}</span><br>` +
      `<span style="font-weight:600;color:var(${n >= 2 ? "--bluebonnet" : "--danger"})">${n === 3 ? `Reached ${GOALS[0].name}` : n === 2 ? `Reached ${GOALS[1].name}` : n === 1 ? `Reached only ${GOALS[2].name}` : `Short of even ${GOALS[2].name}`}</span>` +
      row(`At the end of ${o.end}`, money(o.B)) + row(`In ${o.st} dollars`, money(o.real)) + row("Grew at, a year", (100 * o.rate).toFixed(1) + "%") +
      (state.goal === "custom" ? row("As a calculator rate", (100 * o.apr).toFixed(1) + "%") : "");
    tip.hidden = false;
    const tx = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), ty = e.clientY + 14 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 14;
    tip.style.left = tx + "px"; tip.style.top = ty + "px";
  }

  const NS = "http://www.w3.org/2000/svg";
  const runCache = {}; // the stretches for one length, deposit and first year; the goal rate doesn't change them
  function draw() {
    YEARS = state.len;
    const custom = state.goal === "custom";
    GOALS = custom ? customGoals() : GOALSETS[YEARS];
    document.querySelectorAll("[data-goal]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.goal === state.goal)));
    $("#sv-rate-wrap").hidden = !custom;
    $("#sv-rate-out").textContent = pct(state.rate);
    const from = state.early ? Y0 : FROM, lastStart = LAST - YEARS + 1;
    document.querySelectorAll("[data-len]").forEach((b) => b.setAttribute("aria-checked", String(+b.dataset.len === YEARS)));
    document.querySelectorAll("[data-deposit]").forEach((b) => b.setAttribute("aria-checked", String((b.dataset.deposit === "raise") === state.raise)));
    const forty = YEARS === 40;
    const book = !custom;
    $("#sv-note-flat").hidden = $("#sv-verdict-flat").hidden = !book || !forty || state.raise;
    $("#sv-note-raise").hidden = $("#sv-verdict-raise").hidden = !book || !forty || !state.raise;
    $("#sv-note-30-flat").hidden = !book || forty || state.raise;
    $("#sv-note-30-raise").hidden = !book || forty || !state.raise;
    $("#sv-note-custom").hidden = book;
    const key = [YEARS, state.raise, from].join("|");
    if (!runCache[key]) {
      const r = {};
      SERIES.forEach((s) => { r[s.key] = []; for (let st = Math.max(s.first, from); st <= lastStart; st++) r[s.key].push(save(s, st)); });
      runCache[key] = r;
    }
    const runs = runCache[key];

    // ---------- tiles
    const count = (l, i) => l.filter((o) => o.B >= GOALS[i].v).length;
    const floor1 = (r) => Math.floor(r * 1000) / 10; // a rate, in percent, rounded down to a tenth
    $("#sv-tiles").innerHTML = SERIES.map((s) => {
      const l = runs[s.key];
      if (custom) {
        const lo = Math.min(...l.map((o) => o.apr)), hi = Math.max(...l.map((o) => o.apr));
        return `<div class="tile"><div class="label">${s.name}: reached ${GOALS[0].short}</div><div class="value">${count(l, 0)} of ${l.length}</div><div class="sub">${count(l, 1)} reached half. As a calculator rate, every stretch grew at least ${floor1(lo)}% a year, the best ${floor1(hi)}%. Saving from ${l[0].st}–${l[l.length - 1].st}.</div></div>`;
      }
      return `<div class="tile"><div class="label">${s.name}: reached ${GOALS[1].short}</div><div class="value">${count(l, 1)} of ${l.length}</div><div class="sub">${count(l, 0)} reached ${GOALS[0].name}; ${count(l, 2)} beat ${mill(GOALS[2].v).replace("M", " million")}. Saving from ${l[0].st}–${l[l.length - 1].st}.</div></div>`;
    }).join("");
    $("#sv-legend").innerHTML = SERIES.map((s) => `<span><i style="background:var(--sv-${s.key})"></i>${s.name}</span>`).join("") +
      `<span><i class="dash" style="border-top-color:var(--text-secondary)"></i>${custom ? `What ${pct(state.rate)} a year promises` : "The book's goals"}</span>`;
    if (custom) {
      const depo = state.raise ? `${money(MONTHLY)} a month, raised 4% a year,` : `${money(MONTHLY)} a month`;
      const nm = (s) => s.name.replace("S&P 500 index", "the S&P 500").replace("Four funds", "the four funds");
      const and = (l) => l.join(", ").replace(/, ([^,]*)$/, ", and $1");
      const reach = and(SERIES.map((s) => `${nm(s)} ${count(runs[s.key], 0)} of ${runs[s.key].length}`));
      const every = and(SERIES.map((s) => `${nm(s)} ${floor1(Math.min(...runs[s.key].map((o) => o.apr)))}%`));
      $("#sv-note-custom").innerHTML = `Figured the way Ramsey's investment calculator does it, with the yearly rate split into twelve equal months and each deposit added at the end of its month, ${depo} for ${YEARS} years at ${pct(state.rate)} a year comes to ${money(GOALS[0].v)}. Stretches that reached it: ${reach}. The highest rate every stretch reached: ${every}.`.replace(/&(?!amp;)/g, "&amp;");
    }

    // ---------- chart: one group of bars per start year, against the three goals
    const svg = $("#sv"); svg.innerHTML = "";
    const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
    const years = Array.from({ length: lastStart - from + 1 }, (_, i) => from + i);
    const W = 1040, Hh = 320, L = 64, R = 200, Tp = 14, B = 34;
    svg.setAttribute("aria-label", `What $625 a month for ${YEARS} years became, for every ${YEARS}-year stretch shown, against ${GOALS.map((g) => g.name).join(", ")}`);
    const hi = Math.ceil(Math.max(GOALS[0].v, ...Object.values(runs).flat().map((o) => o.B)) / 1e6) * 1e6;
    const slot = (W - L - R) / years.length, x = (y) => L + (y - from) * slot, yv = (v) => Tp + (1 - v / hi) * (Hh - Tp - B);
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    for (let n = 0; n <= hi; n += hi > 8e6 ? 2e6 : 1e6) {
      el("line", { x1: L, x2: W - R, y1: yv(n), y2: yv(n), class: n ? "grid" : "axis" });
      el("text", { x: L - 8, y: yv(n) + 4, "text-anchor": "end" }, n ? "$" + n / 1e6 + "M" : "$0");
    }
    const every = years.length > 20 ? 10 : years.length > 10 ? 5 : 1; // 30-year saving has 20 stretches: label every fifth
    years.forEach((y) => { if (y % every === 0 || every === 1) el("text", { x: x(y) + slot / 2, y: Hh - B + 18, "text-anchor": "middle" }, every === 1 ? `${y}–${y + YEARS - 1}` : String(y)); });
    years.forEach((y) => {
      const here = SERIES.filter((s) => runs[s.key].some((o) => o.st === y));
      const pad = Math.min(6, slot * 0.15), bw = (slot - 2 * pad) / here.length;
      here.forEach((s, i) => {
        const o = runs[s.key].find((r) => r.st === y), bx = x(y) + pad + i * bw, top = yv(o.B), h = yv(0) - top, rr = Math.min(3, bw / 2 - 0.5, h);
        const g = Math.min(1, bw * 0.15);
        const b = el("path", { class: "svbar", style: `fill:var(--sv-${s.key})`, d: `M${bx + g},${yv(0)}V${top + rr}Q${bx + g},${top} ${bx + g + rr},${top}H${bx + bw - g - rr}Q${bx + bw - g},${top} ${bx + bw - g},${top + rr}V${yv(0)}Z` });
        b.addEventListener("mousemove", (e) => { b.classList.add("on"); showTip(e, o); });
        b.addEventListener("mouseleave", () => { b.classList.remove("on"); tip.hidden = true; });
      });
    });
    GOALS.forEach((g, i) => {
      el("line", { x1: L, x2: W - R, y1: yv(g.v), y2: yv(g.v), class: "goal" + (i ? "" : " goal--book") });
      // the $4M label sits just above its line, to leave room for the true half just below it
      el("text", { x: W - R + 8, y: yv(g.v) + (i === 1 && forty && !custom ? -3 : 4), class: "tlabel" }, g.label);
    });
    // the book calls $4 million "half wrong", but half of its figure is $3.79 million
    if (forty && !custom) {
      el("line", { x1: L, x2: W - R, y1: yv(HALF), y2: yv(HALF), class: "goal goal--half" });
      el("text", { x: W - R + 8, y: yv(HALF) + 12, class: "tlabel half" }, "$3.79M, actually half");
    }
    el("text", { x: L, y: Hh - 2 }, every === 1 ? "Years saving" : "First year saving");
  }
  $("#sv-early").addEventListener("change", (e) => { state.early = e.target.checked; draw(); });
  // links in the text set the chart to what they describe, e.g. data-sv='{"goal":"custom","rate":9.1,"early":true}'
  document.querySelectorAll("[data-sv]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const v = JSON.parse(a.dataset.sv);
    if (v.rate != null) { state.rate = v.rate / 100; $("#sv-rate").value = v.rate; }
    for (const k of ["goal", "early", "len", "raise"]) if (k in v) state[k] = v[k];
    $("#sv-early").checked = state.early;
    draw();
    $("#h-results").scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  document.querySelectorAll("[data-goal]").forEach((b) => b.addEventListener("click", () => { state.goal = b.dataset.goal; draw(); }));
  $("#sv-rate").addEventListener("input", (e) => { state.rate = +e.target.value / 100; draw(); });
  document.querySelectorAll("[data-len]").forEach((b) => b.addEventListener("click", () => { state.len = +b.dataset.len; draw(); }));
  document.querySelectorAll("[data-deposit]").forEach((b) => b.addEventListener("click", () => { state.raise = b.dataset.deposit === "raise"; draw(); }));
  draw();
})();
