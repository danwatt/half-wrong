// "Why the four funds lasted longer than VFINX": the yearly gap between Ramsey's four funds (25% each,
// rebalanced every January) and VFINX, 1977–2025, and a swap test that gives VFINX the four funds' returns
// in a few years to see how many retirements those years account for. Retirements use the same model as
// "What actually happened": $500,000, $40,000 the first year paid at the end of each month, raised each
// January by the past year's inflation.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
(function () {
  "use strict";
  const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker), F0 = F.first, LAST = F.last;
  const BOOK = 2003 + 8.5 / 12, START = 5e5, LOAD = 0.0575;
  const infl = (y) => H.infl[y - H.first];
  const vf = (y) => F.compare.SP[y - F0];
  const four = (y) => T.reduce((a, t) => a + F.returns[t][y - F0], 0) / T.length;
  const EARLY = [1977, 1978, 1979], CRASH = [2000, 2001, 2002];
  const $ = (s) => document.querySelector(s);
  const pct = (v, d = 1) => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(100 * v).toFixed(d) + "%";
  const plain = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";

  function retire(r, st, len, load = 0) {
    let B = START * (1 - load), W = 0.08 * START, P = 1;
    for (let y = st; y < st + len; y++) {
      const m = Math.pow(1 + r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) return "out"; B -= W / 12; }
      P *= 1 + infl(y); W *= 1 + infl(y);
    }
    return B / P >= START ? "kept" : "shrank";
  }
  const swap = (yrs) => (y) => (yrs.includes(y) ? four(y) : vf(y));
  const tally = (r, len, load) => { const o = []; for (let st = F0; st + len - 1 <= LAST; st++) o.push(retire(r, st, len, load)); return o; };

  // ---------- chart: four funds minus VFINX, a bar per year
  const NS = "http://www.w3.org/2000/svg", svg = $("#fourvf"), tip = $("#tip");
  const W = 1040, Hh = 300, L = 52, R = 20, Tp = 34, B = 34;
  const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  const n = LAST - F0 + 1, cw = (W - L - R) / n, x = (y) => L + (y - F0) * cw;
  const lo = -0.15, hi = 0.20, yv = (v) => Tp + ((hi - v) / (hi - lo)) * (Hh - Tp - B);
  svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
  [[EARLY, "1977–1979"], [CRASH, "2000–2002"]].forEach(([yrs, label]) => {
    el("rect", { x: x(yrs[0]), y: Tp, width: cw * yrs.length, height: Hh - Tp - B, class: "fv-band" });
    el("text", { x: x(yrs[0]) + 4, y: Tp + 12, class: "fv-band-label" }, label);
  });
  for (let v = lo; v <= hi + 1e-9; v += 0.05) {
    el("line", { x1: L, x2: W - R, y1: yv(v), y2: yv(v), class: Math.abs(v) < 1e-9 ? "axis" : "grid" });
    el("text", { x: L - 8, y: yv(v) + 4, "text-anchor": "end" }, Math.abs(v) < 1e-9 ? "Even" : pct(v, 0));
  }
  for (let y = 1980; y <= LAST; y += 10) el("text", { x: x(y) + cw / 2, y: Hh - B + 18, "text-anchor": "middle" }, y);
  el("text", { x: L, y: Hh - 2 }, "Above the line, the four funds did better that year; below it, VFINX did");
  const bx = x(Math.floor(BOOK)) + (BOOK % 1) * cw;
  el("line", { x1: bx, x2: bx, y1: 4, y2: Hh - B, class: "book" });
  el("text", { x: bx - 6, y: 12, "text-anchor": "end", class: "book-label" }, "The Total Money Makeover, Sept 2003");
  for (let y = F0; y <= LAST; y++) {
    const d = four(y) - vf(y), top = yv(Math.max(0, d)), h = Math.abs(yv(d) - yv(0));
    const r = el("rect", { x: x(y) + 1, y: top, width: Math.max(1, cw - 2), height: Math.max(0.5, h), rx: 1, class: d >= 0 ? "fv-bar fv-four" : "fv-bar fv-vf" });
    r.addEventListener("mousemove", (e) => {
      r.classList.add("on");
      tip.innerHTML = `<b>${y}</b><div class="t-grid"><span>Four funds</span><span>${plain(four(y))}</span><span>VFINX</span><span>${plain(vf(y))}</span><span>Difference</span><span>${pct(d)}</span></div>` +
        `<span class="muted">${Math.abs(d) < 0.0005 ? "About even." : (d > 0 ? "The four funds" : "VFINX") + " did better by " + Math.abs(100 * d).toFixed(1) + " points."}</span>`;
      tip.hidden = false;
      const tx = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), ty = e.clientY + 14 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 14;
      tip.style.left = tx + "px"; tip.style.top = ty + "px";
    });
    r.addEventListener("mouseleave", () => { r.classList.remove("on"); tip.hidden = true; });
  }

  // ---------- table: the swap test, finished retirements by length
  const ROWS = [
    ["VFINX as it happened", vf],
    ["VFINX with the four funds’ 2000–2002", swap(CRASH)],
    ["VFINX with the four funds’ 1977–1979", swap(EARLY)],
    ["VFINX with the four funds’ 1977–1979 and 2000–2002", swap([...EARLY, ...CRASH])],
    ["The four funds as they happened", four],
    ["The four funds, less a 5.75% sales charge up front", four, LOAD],
  ];
  const LENS = [20, 25, 30, 40];
  $("#fv-table").innerHTML = `<thead><tr><th scope="col">Retirements kept up</th>${LENS.map((l) => `<th scope="col">${l} years</th>`).join("")}</tr></thead><tbody>` +
    ROWS.map(([label, r, load]) => `<tr><th scope="row">${label}</th>${LENS.map((len) => { const o = tally(r, len, load); return `<td>${o.filter((k) => k === "kept").length} of ${o.length}</td>`; }).join("")}</tr>`).join("") + "</tbody>";

  // ---------- table: 30-year retirements that began after the book, as they stood at the end of the record
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const usd = (v) => "$" + (Math.round(v / 1000) * 1000).toLocaleString("en-US");
  function sofar(r, st) {
    let B = START, W = 0.08 * START, P = 1;
    for (let y = st; y <= LAST; y++) {
      const m = Math.pow(1 + r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) return { gone: true, y, j, lasted: (y - st) * 12 + j }; B -= W / 12; }
      P *= 1 + infl(y); W *= 1 + infl(y);
    }
    return { gone: false, B, real: B / P, outcome: B / P >= START ? "kept" : "shrank" };
  }
  const span = (mo) => { const y = Math.floor(mo / 12), m = mo % 12; return `${y} year${y === 1 ? "" : "s"}` + (m ? `, ${m} month${m === 1 ? "" : "s"}` : ""); };
  const cell = (o, st) => o.gone
    ? `<td class="fv-out"><i class="fv-dot" data-o="out"></i>Ran out in ${MONTHS[o.j]} ${o.y}<small>after ${span(o.lasted)}</small></td>`
    : `<td class="fv-${o.outcome}"><i class="fv-dot" data-o="${o.outcome}"></i>${usd(o.B)} today<small>${usd(o.real)} in ${st} dollars</small></td>`;
  // later is better: a balance beats running out, a bigger balance beats a smaller one, lasting longer beats running out sooner
  const score = (o) => (o.gone ? o.lasted : 1e6 + o.real);
  const rows = [];
  for (let st = 2003; st <= LAST; st++) {
    const a = sofar(four, st), b = sofar(vf, st), d = score(a) - score(b);
    const who = d > 0 ? "Four funds" : "VFINX";
    const lead = a.gone && b.gone ? (Math.abs(d) < 6 ? "About even<small>within a few months</small>" : `${who}<small>by ${span(Math.abs(d))}</small>`)
      : !a.gone && !b.gone ? (Math.abs(a.real - b.real) < 5000 ? "About even<small>within $5,000</small>" : `${who}<small>by ${usd(Math.abs(a.real - b.real))} in ${st} dollars</small>`) : a.gone ? "VFINX" : "Four funds";
    rows.push(`<tr><th scope="row">${st}</th>${cell(a, st)}${cell(b, st)}<td class="fv-lead">${lead}</td></tr>`);
  }
  $("#fv-after").innerHTML = `<thead><tr><th scope="col">Retired</th><th scope="col">Four funds</th><th scope="col">VFINX</th><th scope="col">Ahead</th></tr></thead><tbody>${rows.join("")}</tbody>`;
})();
