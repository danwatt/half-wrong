// "Same years, different order": $100,000 over five years, two orders side by side, with nothing moving,
// $8,000 out each January, or $8,000 in. Used twice on the page: made-up years that average 12% (good years first
// against the same years backward), and two real five-year stretches of the S&P 500 from ../data.js.
(function () {
  "use strict";
  const START = 1e5, FLOW = 8000, YEARS = 5;
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const pct = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v * 100)) + "%";
  const pct1 = (v) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(1) + "%";
  const key = (o) => `<svg class="lkey" viewBox="0 0 22 10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:var(--${o.color})" stroke-width="2.5"${o.dash ? ` stroke-dasharray="${o.dash.split(" ").map((n) => n * 0.6).join(" ")}"` : ""}/></svg>`;
  const NS = "http://www.w3.org/2000/svg", tip = document.getElementById("tip");

  // one demo inside `box`: buttons [data-flow], #<id>-note, -legend, -chart, -table
  function demo(box, cfg) {
    const $ = (s) => box.querySelector(s), ORDERS = cfg.orders, state = { flow: "none" };
    // the balance at the start and at the end of each year; money moves on January 1, then the year's return
    const run = (o) => {
      const d = state.flow === "out" ? -FLOW : state.flow === "in" ? FLOW : 0, bal = [START];
      let B = START;
      o.r.forEach((r) => { B = (B + d) * (1 + r); bal.push(B); });
      return bal;
    };
    $(".legend").innerHTML = ORDERS.map((o) => `<span>${key(o)}${o.name} <span class="muted">(${o.r.map(pct).join(", ")})</span></span>`).join("");
    const svg = $("svg.chart");
    const W = 1040, Hh = 300, L = 64, R = 190, T = 16, B = 34;
    const x = (y) => L + (y / YEARS) * (W - L - R);

    function draw() {
      box.querySelectorAll("[data-flow]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.flow === state.flow)));
      const bals = ORDERS.map(run);
      $(".seq-note").innerHTML = cfg.note(state.flow, bals.map((l) => l[YEARS]), money);

      // ---------- table: each year's return and the balance at its end, side by side
      // a stretch of real years gets its own Year column inside its group
      const real = ORDERS.some((o) => o.years), cols = (o) => (o.years ? 3 : 2);
      const yr = (o, i) => (o.years ? `<td class="yr">${i == null ? "" : o.years[i]}</td>` : "");
      $("table").innerHTML = `<thead><tr><th scope="col" rowspan="2">${real ? "" : "Year"}</th>${ORDERS.map((o) => `<th scope="colgroup" colspan="${cols(o)}" class="seq-group">${key(o)}${o.name}</th>`).join("")}</tr>` +
        `<tr>${ORDERS.map((o) => `${o.years ? `<th scope="col" class="yr">Year</th>` : ""}<th scope="col">Return</th><th scope="col">Balance</th>`).join("")}</tr></thead><tbody>` +
        `<tr><th scope="row">Start</th>${ORDERS.map((o) => `${yr(o)}<td></td><td>${money(START)}</td>`).join("")}</tr>` +
        ORDERS[0].r.map((_, i) => `<tr><th scope="row">${real ? "Year " : ""}${i + 1}</th>${ORDERS.map((o, k) => `${yr(o, i)}<td>${pct(o.r[i])}</td><td>${i === YEARS - 1 ? `<b>${money(bals[k][i + 1])}</b>` : money(bals[k][i + 1])}</td>`).join("")}</tr>`).join("") +
        `</tbody>` + (cfg.foot ? `<tfoot>${cfg.foot.map(([label, f]) => `<tr><th scope="row">${label}</th>${ORDERS.map((o) => `${yr(o)}<td>${f(o)}</td><td></td>`).join("")}</tr>`).join("")}</tfoot>` : "");

      // ---------- chart: one line per order, a dot at each year end
      svg.innerHTML = "";
      const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
      const step = 50000, hi = Math.ceil(Math.max(...bals.flat()) / step) * step, yv = (n) => T + (1 - n / hi) * (Hh - T - B);
      svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
      for (let n = 0; n <= hi; n += step) {
        el("line", { x1: L, x2: W - R, y1: yv(n), y2: yv(n), class: n ? "grid" : "axis" });
        el("text", { x: L - 8, y: yv(n) + 4, "text-anchor": "end" }, n ? "$" + n / 1000 + "K" : "$0");
      }
      for (let y = 0; y <= YEARS; y++) el("text", { x: x(y), y: Hh - B + 18, "text-anchor": "middle" }, y ? `Year ${y}` : "Start");
      ORDERS.forEach((o, k) => {
        el("path", { class: "tline", style: `stroke:var(--${o.color})`, ...(o.dash ? { "stroke-dasharray": o.dash } : {}), d: bals[k].map((n, y) => `${y ? "L" : "M"}${x(y).toFixed(1)},${yv(n).toFixed(1)}`).join("") });
        bals[k].forEach((n, y) => el("circle", { cx: x(y), cy: yv(n), r: 4, class: "seq-dot", style: `fill:var(--${o.color})` }));
      });
      // names at the right edge, nudged apart when the two end together
      const right = ORDERS.map((o, k) => ({ o, v: bals[k][YEARS], y: yv(bals[k][YEARS]) + 4 })).sort((a, c) => a.y - c.y);
      if (right[1].y - right[0].y < 15) right[1].y = right[0].y + 15;
      right.forEach((r) => el("text", { x: W - R + 10, y: r.y, class: "tlabel" }, `${r.o.name}, ${money(r.v)}`));

      // ---------- hover: a crosshair per year
      const cross = el("line", { class: "cross", y1: T, y2: Hh - B, x1: -10, x2: -10 });
      const hit = el("rect", { x: L - 20, y: T, width: W - L - R + 40, height: Hh - T - B, class: "hit" });
      hit.addEventListener("pointermove", (e) => {
        const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
        const q = p.matrixTransform(svg.getScreenCTM().inverse());
        const y = Math.max(0, Math.min(YEARS, Math.round(((q.x - L) / (W - L - R)) * YEARS)));
        cross.setAttribute("x1", x(y)); cross.setAttribute("x2", x(y));
        const moved = y && state.flow !== "none" ? `<br><span class="muted">${money(FLOW)} ${state.flow === "out" ? "taken out" : "put in"} on January 1, then the year's return</span>` : "";
        tip.innerHTML = `<b>${y ? "End of year " + y : "Start"}</b>${moved}<div class="t-grid"><span></span><span>${y ? "Return" : ""}</span><span>Balance</span>` +
          ORDERS.map((o, k) => `<span>${key(o)}${o.years ? (y ? o.years[y - 1] : o.name) : o.name}</span><span>${y ? pct(o.r[y - 1]) : ""}</span><span>${money(bals[k][y])}</span>`).join("") + "</div>";
        tip.hidden = false;
        const tx = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), ty = e.clientY + 14 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 14;
        tip.style.left = tx + "px"; tip.style.top = ty + "px";
      });
      hit.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("x1", -10); cross.setAttribute("x2", -10); });
    }
    box.querySelectorAll("[data-flow]").forEach((b) => b.addEventListener("click", () => { state.flow = b.dataset.flow; draw(); }));
    if (cfg.flow) state.flow = cfg.flow;
    draw();
  }

  // ---------- 1. made-up years that average 12%, like the book, in two orders
  const GOOD = [0.4, 0.25, 0.1, 0, -0.15];
  demo(document.getElementById("seq-made"), {
    orders: [
      { name: "Good years first", color: "series-1", dash: "", r: GOOD },
      { name: "Bad years first", color: "series-2", dash: "8 5", r: [...GOOD].reverse() },
    ],
    note: (flow, [g, b], money) => ({
      none: `Both end at <b>${money(g)}</b>. With no money moving in or out, the order changes nothing.`,
      out: `Now <b>$8,000 comes out</b> each January, 8% of the start, as the book describes for a retiree. Good years first ends at <b>${money(g)}</b>; bad years first ends at <b>${money(b)}</b>, ${money(Math.abs(g - b))} less, from the very same years.`,
      in: `Now <b>$8,000 goes in</b> each January, like a saver. This time bad years first comes out ahead: <b>${money(b)}</b> against <b>${money(g)}</b>, ${money(Math.abs(g - b))} more.`,
    })[flow],
  });

  // ---------- 2. two real stretches of the S&P 500 with nearly the same average, the crash at opposite ends
  const H = window.HIST, A = 1998, Bk = 2007;
  const years = (a) => Array.from({ length: YEARS }, (_, i) => a + i);
  const rets = (a) => years(a).map((y) => H.stocks[y - H.first]);
  const avg = (r) => r.reduce((t, v) => t + v, 0) / r.length;
  const cagr = (r) => Math.pow(r.reduce((p, v) => p * (1 + v), 1), 1 / r.length) - 1;
  const ra = rets(A), rb = rets(Bk);
  const span = (a) => `${a}–${a + YEARS - 1}`;
  demo(document.getElementById("seq-real"), {
    flow: "out",
    orders: [
      { name: span(A), color: "series-1", dash: "", r: ra, years: years(A) },
      { name: span(Bk), color: "series-2", dash: "8 5", r: rb, years: years(Bk) },
    ],
    foot: [["Simple average", (o) => pct1(avg(o.r))], ["Compounded", (o) => pct1(cagr(o.r))]],
    note: (flow, [a, b], money) => ({
      none: `With nothing in or out, ${span(Bk)} ends a little ahead, <b>${money(b)}</b> against <b>${money(a)}</b>: its years averaged ${pct1(avg(rb))} to ${pct1(avg(ra))} and compounded ${pct1(cagr(rb))} to ${pct1(cagr(ra))}.`,
      out: `Take <b>$8,000 out</b> each January and the order takes over. ${span(A)} had its good years first and ends at <b>${money(a)}</b>. ${span(Bk)} had its crash in year two, while the withdrawals kept coming, and ends at <b>${money(b)}</b>, ${money(Math.abs(a - b))} less, though its years averaged more.`,
      in: `Put <b>$8,000 in</b> each January and it flips again: ${span(Bk)} buys in after the crash and ends at <b>${money(b)}</b>, ${money(Math.abs(a - b))} more than ${span(A)}’s <b>${money(a)}</b>.`,
    })[flow],
  });
})();
