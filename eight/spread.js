// "Was it really 8%?" — returns minus inflation over every real 20, 25, 30 and 40-year stretch, placed at the
// year it started, against the book's 12% − 4% = 8%. Two measures:
//   avg:  the book's way, the simple average of each year's return minus the simple average of each year's inflation
//   grew: what the money actually grew at after inflation, (growth ÷ price rise) ^ (1/years) − 1
// Hover shows how a retirement over the same years did: $500,000, $40,000 the first year paid at the end of each
// month, raised each January by the past year's inflation (the same model as "What actually happened").
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js).
(function () {
  "use strict";
  const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
  const Y0 = 1926, LAST = H.last, BOOK = 2003 + 8.5 / 12, FIRST_BOOK = 1992, TARGET = 0.08, START = 5e5;
  const infl = (y) => H.infl[y - H.first];
  const SERIES = [
    { key: "sp", name: "S&P 500 index", first: Y0, r: (y) => H.stocks[y - H.first] },
    { key: "vf", name: "VFINX", first: F.first, r: (y) => F.compare.SP[y - F.first] },
    { key: "four", name: "Four funds", first: F.first, r: (y) => T.reduce((a, t) => a + F.returns[t][y - F.first], 0) / T.length },
  ];
  const state = { measure: "avg", len: 30 };
  const $ = (s) => document.querySelector(s);
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
  const LABEL = { kept: "Kept up with inflation", shrank: "Lasted, but shrank", out: "Ran out of money" };

  // one stretch: its averages, its growth after inflation, and how a retirement over those years did
  function stretch(s, st, len) {
    let ar = 0, ai = 0, gr = 1, gi = 1;
    for (let y = st; y < st + len; y++) { ar += s.r(y); ai += infl(y); gr *= 1 + s.r(y); gi *= 1 + infl(y); }
    let B = START, W = 0.08 * START, P = 1, gone = null;
    for (let y = st; y < st + len && !gone; y++) {
      const m = Math.pow(1 + s.r(y), 1 / 12) - 1;
      for (let j = 0; j < 12; j++) { B *= 1 + m; if (B < W / 12) { gone = y; break; } B -= W / 12; }
      if (gone) break;
      P *= 1 + infl(y); W *= 1 + infl(y);
    }
    return { s, st, end: st + len - 1, avgR: ar / len, avgI: ai / len, avg: (ar - ai) / len, grew: Math.pow(gr / gi, 1 / len) - 1, gone, outcome: gone ? "out" : B / P >= START ? "kept" : "shrank" };
  }
  const list = (s, len) => { const out = []; for (let st = s.first; st + len - 1 <= LAST; st++) out.push(stretch(s, st, len)); return out; };
  const median = (a) => { const v = [...a].sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
  const key = (s) => `<svg class="lkey" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:var(--sp-${s.key})" stroke-width="2.5"/></svg>`;

  const NS = "http://www.w3.org/2000/svg", svg = $("#spread"), tip = $("#tip");
  const W = 1040, Hh = 340, L = 52, R = 110, Tp = 30, B = 34;

  function draw() {
    const m = state.measure, len = state.len;
    document.querySelectorAll("[data-sp-measure]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.spMeasure === m)));
    document.querySelectorAll("[data-sp-len]").forEach((b) => b.setAttribute("aria-checked", String(+b.dataset.spLen === len)));
    const data = SERIES.map((s) => ({ s, rows: list(s, len) }));

    // ---------- tiles: how many stretches reached 8%, and the middle one
    $("#sp-tiles").innerHTML = data.map(({ s, rows }) => {
      const hit = rows.filter((r) => r[m] >= TARGET).length;
      return `<div class="tile"><div class="label">${s.name}: ${len}-year stretches that ${m === "avg" ? "averaged" : "grew"} 8% or more over inflation</div><div class="value">${hit} of ${rows.length}</div>` +
        `<div class="sub">The middle one: ${pct(median(rows.map((r) => r[m])))} a year.</div></div>`;
    }).join("");
    $("#sp-legend").innerHTML = SERIES.map((s) => `<span>${key(s)}${s.name}</span>`).join("") + `<span><i class="sp-before"></i>Ended before the book came out</span>`;

    // ---------- chart
    svg.innerHTML = "";
    const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
    const lastStart = LAST - len + 1;
    const x = (y) => L + ((y - Y0) / (lastStart - Y0)) * (W - L - R);
    const all = data.flatMap((d) => d.rows.map((r) => r[m]));
    const lo = Math.min(0, Math.floor(Math.min(...all) / 0.02) * 0.02), hi = Math.max(0.12, Math.ceil(Math.max(...all) / 0.02) * 0.02);
    const yv = (v) => Tp + ((hi - v) / (hi - lo)) * (Hh - Tp - B);
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);

    // stretches that had ended by the time the book came out: started by 2002 − len + 1
    const lastBefore = 2002 - len + 1;
    if (lastBefore >= Y0) {
      el("rect", { x: L, y: Tp, width: x(lastBefore + 0.5) - L, height: Hh - Tp - B, class: "sp-before" });
      el("text", { x: L + 6, y: Tp + 14 }, "Ended before the book came out");
    }
    for (let v = lo; v <= hi + 1e-9; v += 0.02) {
      el("line", { x1: L, x2: W - R, y1: yv(v), y2: yv(v), class: Math.abs(v) < 1e-9 ? "axis" : "grid" });
      el("text", { x: L - 8, y: yv(v) + 4, "text-anchor": "end" }, pct(v, 0));
    }
    for (let y = 1930; y <= lastStart; y += 10) el("text", { x: x(y), y: Hh - B + 18, "text-anchor": "middle" }, y);
    el("text", { x: L, y: Hh - 2 }, "Year retired, the first year of the stretch");
    // the book's 8%
    el("line", { x1: L, x2: W - R, y1: yv(TARGET), y2: yv(TARGET), class: "claim" });
    el("text", { x: W - R + 6, y: yv(TARGET) + 4, class: "claim-label" }, "The book’s 8%");
    // one line per series
    data.forEach(({ s, rows }) => el("path", { class: "tline", style: `stroke:var(--sp-${s.key})`, d: rows.map((r, i) => `${i ? "L" : "M"}${x(r.st).toFixed(1)},${yv(r[m]).toFixed(1)}`).join("") }));
    // the books, by the year a retiree would have started; labeled to the left of their lines, a row apart
    [[FIRST_BOOK, "Financial Peace, 1992", "book book--first", "book-label book-label--first", 26], [BOOK, "The Total Money Makeover, Sept 2003", "book", "book-label", 12]]
      .filter(([yr]) => yr <= lastStart).forEach(([yr, label, cls, lcls, ty]) => {
        el("line", { x1: x(yr), x2: x(yr), y1: ty + 4, y2: Hh - B, class: cls });
        el("text", { x: x(yr) - 6, y: ty, "text-anchor": "end", class: lcls }, label);
      });

    // ---------- hover: a crosshair per start year
    const cross = el("line", { class: "cross", y1: Tp, y2: Hh - B, x1: -10, x2: -10 });
    const hit = el("rect", { x: L, y: Tp, width: W - L - R, height: Hh - Tp - B, class: "hit" });
    hit.addEventListener("pointermove", (e) => {
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(svg.getScreenCTM().inverse());
      const st = Math.max(Y0, Math.min(lastStart, Math.round(Y0 + ((q.x - L) / (W - L - R)) * (lastStart - Y0))));
      cross.setAttribute("x1", x(st)); cross.setAttribute("x2", x(st));
      const rows = data.map(({ s, rows }) => rows.find((r) => r.st === st)).filter(Boolean);
      tip.innerHTML = `<b>Retired January ${st}, ${len} years to ${st + len - 1}</b>` +
        `<div class="t-grid sp-grid"><span></span><span>Averaged</span><span>Grew</span><span>Retirement</span>` +
        rows.map((r) => `<span>${key(r.s)}${r.s.name}</span><span>${pct(r.avg)}</span><span>${pct(r.grew)}</span><span style="color:var(${r.outcome === "kept" ? "--bluebonnet" : "--danger"})">${r.gone ? "Ran out in " + r.gone : LABEL[r.outcome]}</span>`).join("") + "</div>" +
        `<span class="muted">Averaged: ${pct(rows[0].avgI)} average inflation taken from each one's average return. Grew: what the money grew at after inflation.</span>`;
      tip.hidden = false;
      const tx = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), ty = e.clientY + 14 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 14;
      tip.style.left = tx + "px"; tip.style.top = ty + "px";
    });
    hit.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("x1", -10); cross.setAttribute("x2", -10); });

    // ---------- table: every length, both measures
    $("#sp-table").innerHTML = `<thead><tr><th scope="col" rowspan="2">Length</th><th scope="col" rowspan="2">Invested in</th><th scope="col" rowspan="2">Stretches</th><th scope="colgroup" colspan="2" class="seq-group">Averaged over inflation</th><th scope="colgroup" colspan="2" class="seq-group">Grew over inflation</th></tr>` +
      `<tr><th scope="col">8% or more</th><th scope="col">Middle</th><th scope="col">8% or more</th><th scope="col">Middle</th></tr></thead>` +
      [20, 25, 30, 40].map((n) => "<tbody>" + SERIES.map((s, i) => {
        const rows = list(s, n), c = (k) => rows.filter((r) => r[k] >= TARGET).length;
        return `<tr>${i ? "" : `<th scope="rowgroup" rowspan="${SERIES.length}">${n} years</th>`}<th scope="row">${s.name}</th><td>${rows.length}</td><td>${c("avg")}</td><td>${pct(median(rows.map((r) => r.avg)))}</td><td>${c("grew")}</td><td>${pct(median(rows.map((r) => r.grew)))}</td></tr>`;
      }).join("") + "</tbody>").join("");
  }
  document.querySelectorAll("[data-sp-measure]").forEach((b) => b.addEventListener("click", () => { state.measure = b.dataset.spMeasure; draw(); }));
  document.querySelectorAll("[data-sp-len]").forEach((b) => b.addEventListener("click", () => { state.len = +b.dataset.spLen; draw(); }));
  draw();
})();
