// Ramsey's four funds: a share-class switch (Class A or R-1..R-6), a year-by-year strip of returns (four funds,
// the 25% mix, an S&P 500 index fund) and a table of compounded rates.
// Data: ../explainer-4/funds.js (Class A, VFINX) and r-shares.js (R classes).
(function () {
  "use strict";
  const F = window.FUNDS, RS = window.RSHARES, NS = "http://www.w3.org/2000/svg", BOOK = 2003, LOAD = 0.0575;
  const KEYS = F.funds.map((f) => f.ticker);
  const YEARS = Array.from({ length: F.last - F.first + 1 }, (_, i) => F.first + i);
  const standIn = (k, y) => !!(F.standIn[k] && F.standIn[k].years.includes(y));
  const ROLE = { "growth and income": "Growth and income", growth: "Growth", international: "International", "aggressive growth": "Aggressive growth" };
  const CLASSES = ["A", ...RS.classes.map((c) => c.id)];
  const firstOf = (c) => (c === "A" ? F.first : RS.classes.find((x) => x.id === c).first);

  // Expense ratios (gross = net) from each class's Capital Group fund page, as of its latest prospectus:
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

  // yearly returns for one fund in one class, aligned to YEARS (null before the class's first full year)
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

  // color buckets on the Bluebonnet diverging scale (div-4, the neutral middle, is skipped: 0–10% is a gain)
  const BUCKETS = [
    { max: -0.2, c: "--chart-div-1", label: "−20% or worse" },
    { max: -0.1, c: "--chart-div-2", label: "−20 to −10%" },
    { max: 0, c: "--chart-div-3", label: "−10 to 0%" },
    { max: 0.1, c: "--chart-div-5", label: "0 to 10%" },
    { max: 0.25, c: "--chart-div-6", label: "10 to 25%" },
    { max: Infinity, c: "--chart-div-7", label: "25% or better" },
  ];
  const fill = (r) => `var(${BUCKETS.find((b) => r < b.max || b.max === Infinity).c})`;

  // ---- year grids: one square per fund per year ----
  const tip = document.getElementById("tip");
  const L = 178, T = 46, CW = 18, CH = 36, GAP = 12, R = 18, B = 6;
  let cls = "A", ROWS = [];

  // draws rows ({label, sub, r: returns aligned to years, null = no data, fade(i)}) into svg; hover shows every row's year
  function grid(svg, rows, years, o) {
    const x = (i) => L + i * CW;
    const el = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      svg.appendChild(n);
      return n;
    };
    svg.textContent = "";
    const rowY = [];
    let y = T;
    rows.forEach((row) => { if (row.gap) y += GAP; rowY.push(y); y += CH; });
    const H = y + B;
    const W = L + years.length * CW + R;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.maxWidth = W + "px";  // never scale a short grid up past its drawn size
    svg.style.minWidth = Math.min(760, W) + "px";
    years.forEach((yr, i) => { if (yr % 5 === 0) el("text", { x: x(i) + CW / 2, y: T - 8, "text-anchor": "middle" }, yr); });
    rows.forEach((row, j) => {
      el("text", { class: "row-label", x: 0, y: rowY[j] + 15 }, row.label);
      el("text", { class: "row-label sub", x: 0, y: rowY[j] + 30 }, row.sub);
      row.r.forEach((r, i) => {
        const a = { x: x(i), y: rowY[j], width: CW, height: CH - 2, rx: 2, "data-i": i, "data-j": j };
        if (r == null) el("rect", { ...a, class: "cell none", x: x(i) + 0.5, y: rowY[j] + 0.5, width: CW - 1, height: CH - 3 });
        else el("rect", { ...a, class: "cell" + (row.fade && row.fade(i) ? " stand-in" : ""), fill: fill(r) });
      });
    });
    const bi = years.indexOf(BOOK);
    if (bi >= 0) {
      el("line", { class: "book", x1: x(bi), x2: x(bi), y1: T - 30, y2: H - 2 });
      el("text", { x: x(bi) + 5, y: T - 28, "text-anchor": "start", style: "fill: var(--text-primary)" }, "The book, 2003");
    }
    let hot = [];
    const hide = () => { tip.hidden = true; hot.forEach((n) => n.classList.remove("hot")); hot = []; };
    svg.onpointermove = (ev) => {
      const c = ev.target.closest(".cell");
      if (!c) return hide();
      const i = +c.dataset.i, row = rows[+c.dataset.j];
      hot.forEach((n) => n.classList.remove("hot"));
      hot = [...svg.querySelectorAll(`.cell[data-i="${i}"]`)];
      hot.forEach((n) => { n.classList.add("hot"); svg.appendChild(n); });  // last drawn = on top, so neighbors don't cover the outline
      const s = row.r[i] != null && o.source ? o.source(row, i) : "";
      tip.innerHTML = `<b>${years[i]}${o.title ? o.title : ""}</b>` + rows.map((r) =>
        `<div class="t-row"><span>${r.label}${r.note ? r.note(i) : ""}</span><b>${r.r[i] == null ? "not yet" : pct1(r.r[i])}</b></div>`).join("") +
        (s ? `<div class="t-row" style="margin-top:4px"><span>${o.srcName ? o.srcName(row) : row.sub} source: ${s}</span></div>` : "");
      tip.hidden = false;
      const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
      let tx = ev.clientX + pad, ty = ev.clientY + pad;
      if (tx + w > innerWidth - 8) tx = ev.clientX - w - pad;
      if (ty + h > innerHeight - 8) ty = ev.clientY - h - pad;
      tip.style.left = tx + "px"; tip.style.top = ty + "px";
    };
    svg.onpointerleave = hide;
    hide();
  }
  const scaleHTML = (extra) => BUCKETS.map((b) => `<span><i style="background: var(${b.c})"></i>${b.label}</span>`).join("") + extra;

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
    grid(document.getElementById("strip"), rows, YEARS, { title: cls === "A" ? "" : ", " + cls + " shares", source: (row, i) => srcLabel(row.key, i) });
    document.getElementById("scale").innerHTML = scaleHTML(cls === "A"
      ? `<span><i style="background: var(--chart-div-6); opacity: .45"></i>International before 1994: New Perspective stands in</span>`
      : `<span><i class="none"></i>Before ${cls} shares had a full year (${firstOf(cls)})</span>`);
  }

  // ---- rates table ----
  const worst = (a) => { const v = a.filter((r) => r != null), m = Math.min(...v); return [m, YEARS[a.indexOf(m)]]; };
  const rowHead = (row) => `<th scope="row">${row.label}<small>${row.sub}${row.key === "MIX" ? "" : `<span class="nm"> · ${row.name}</span>`}</small></th>`;

  function tableA() {
    const SPANS = [[F.first, BOOK - 1, "Before the book"], [BOOK, F.last, "Since the book"], [F.first, F.last, "All years"]];
    const head = `<thead><tr><th scope="col">Fund</th>${SPANS.map(([a, b, l]) => `<th scope="col">${l}<small>${a}–${b}</small></th>`).join("")}<th scope="col">Worst year</th></tr></thead>`;
    const body = ROWS.map((row) => {
      const [m, wy] = worst(row.r);
      return `<tr${row.key === "MIX" ? ' class="mix"' : ""}>${rowHead(row)}` +
        SPANS.map(([a, b]) => `<td>${rate(cagr(slice(row.r, a, b)))}</td>`).join("") +
        `<td class="neg">${rate(m)} <small>(${wy})</small></td></tr>`;
    }).join("");
    return head + `<tbody>${body}</tbody>`;
  }

  function tableR() {
    const a = firstOf(cls), b = F.last, A = rows("A");
    const head = `<thead><tr><th scope="col">Fund<small>${a}–${b}</small></th><th scope="col">Class A</th><th scope="col">${cls}</th>` +
      `<th scope="col">Difference<small>points a year</small></th><th scope="col">Yearly expenses<small>Class A → ${cls}</small></th></tr></thead>`;
    const body = ROWS.filter((r) => r.key !== "SP").map((row, j) => {
      const ra = cagr(slice(A[j].r, a, b)), rr = cagr(slice(row.r, a, b)), d = rr - ra;
      const ea = row.key === "MIX" ? avg(EXPENSE.A) : EXPENSE.A[j], er = row.key === "MIX" ? avg(EXPENSE[cls]) : EXPENSE[cls][j];
      return `<tr${row.key === "MIX" ? ' class="mix"' : ""}>${rowHead(row)}<td>${rate(ra)}</td><td>${rate(rr)}</td>` +
        `<td class="${d < 0 ? "neg" : ""}">${pts(d)}</td><td>${ea.toFixed(2)}% → ${er.toFixed(2)}%</td></tr>`;
    }).join("");
    return head + `<tbody>${body}</tbody>`;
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
    return `<p class="note">$10,000 put into the mix at the start of ${a} grew to <b>${money(gr * 1e4)}</b> in ${cls} shares by the end of ${F.last}, against ${money(ga * 1e4)} in Class A shares before any sales charge. ${gr * 1e4 < ga * 1e4 ? vsLoad : ""} ${why}</p>` +
      `<p class="note">The S&amp;P 500 index fund earned ${rate(sp)} a year over the same years. Returns are at NAV: fund expenses are taken out, sales charges are not, and plan-level fees a 401(k) may add on top are not either.</p>`;
  }

  // ---- TSP: C, S and I Funds and Ramsey Solutions' two mixes ----
  // Total expense ratios from tsp.gov's fund pages, as of December 31, 2025. Percent a year.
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
  function drawTSP() {
    const rows = tspRows();
    grid(document.getElementById("tsp-strip"), rows, TYEARS, { srcName: (row) => row.label, source: (row) => (row.key === "FAM" ? (cls === "A" ? "fund filings and Yahoo Finance" : "Yahoo Finance NAV and distributions") : "tsp.gov monthly and yearly returns") });
    document.getElementById("tsp-scale").innerHTML = scaleHTML(cls === "R-6" ? `<span><i class="none"></i>Before R-6 shares had a full year (2010)</span>` : "");
    const SPANS = [[TFIRST, TLAST], [BOOK, TLAST], [2010, TLAST]];
    const head = `<thead><tr><th scope="col">Fund</th>${SPANS.map(([a, b]) => `<th scope="col">${a === BOOK ? "Since the book" : a + " on"}<small>${a}–${b}</small></th>`).join("")}` +
      `<th scope="col">$10,000 in ${BOOK}<small>by the end of ${TLAST}</small></th><th scope="col">Yearly expenses</th></tr></thead>`;
    const body = rows.map((row) => {
      const part = (a, b) => row.r.slice(TYEARS.indexOf(a), TYEARS.indexOf(b) + 1);
      const cell = (a, b) => { const p = part(a, b); return p.includes(null) ? "<td>—</td>" : `<td>${rate(cagr(p))}</td>`; };
      const since = part(BOOK, TLAST);
      return `<tr${row.mix ? ' class="mix"' : ""}><th scope="row">${row.label}<small>${row.sub}</small></th>` + SPANS.map(([a, b]) => cell(a, b)).join("") +
        `<td>${since.includes(null) ? "—" : money(grow(since) * 1e4)}</td><td>${row.exp.toFixed(row.exp < 0.1 ? 3 : 2)}%</td></tr>`;
    }).join("");
    document.getElementById("tsp-rates").innerHTML = head + `<tbody>${body}</tbody>`;
    const box = document.getElementById("tsp-strip").parentElement;
    box.scrollLeft = box.scrollWidth;
  }

  // ---- share-class switch ----
  const seg = document.getElementById("class-seg"), note = document.getElementById("class-note");
  seg.innerHTML = CLASSES.map((c) => `<button class="bb-btn bb-btn--secondary bb-btn--sm" type="button" role="radio" data-class="${c}">${c === "A" ? `<span class="long">Class </span>A` : c}</button>`).join("");
  document.getElementById("expense-table").innerHTML =
    `<thead><tr><th scope="col">Class</th>${F.funds.map((f) => `<th scope="col">${ROLE[f.role]}</th>`).join("")}<th scope="col">12b-1 fee</th></tr></thead><tbody>` +
    CLASSES.map((c) => `<tr><th scope="row">${c === "A" ? "Class A" : c}</th>` +
      KEYS.map((k, j) => `<td><a href="${cgUrl(k, c)}">${EXPENSE[c][j].toFixed(2)}%</a></td>`).join("") + `<td>${TWELVE_B1[c]}</td></tr>`).join("") + `</tbody>`;

  function set(c, push) {
    cls = c;
    ROWS = rows(c);
    seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.class === c)));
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
    document.getElementById("rates").innerHTML = c === "A" ? tableA() : tableR();
    document.getElementById("rates-r").innerHTML = c === "A" ? "" : rText();
    if (push) {
      const u = new URL(location.href);
      if (c === "A") u.searchParams.delete("class"); else u.searchParams.set("class", c.replace("-", "").toLowerCase());
      history.replaceState(null, "", u);
    }
  }
  seg.addEventListener("click", (ev) => { const b = ev.target.closest("button[data-class]"); if (b) set(b.dataset.class, true); });
  seg.addEventListener("keydown", (ev) => {
    if (!["ArrowLeft", "ArrowRight"].includes(ev.key)) return;
    const i = CLASSES.indexOf(cls) + (ev.key === "ArrowRight" ? 1 : -1);
    if (i < 0 || i >= CLASSES.length) return;
    set(CLASSES[i], true);
    seg.querySelector(`[data-class="${CLASSES[i]}"]`).focus();
  });
  const q = (new URL(location.href).searchParams.get("class") || "").toUpperCase().replace(/^R(\d)$/, "R-$1");
  set(CLASSES.includes(q) ? q : "A", false);
})();
