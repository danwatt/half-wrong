// $50 a month at 12%, every time? The Complete Guide to Money's promise, run against every stretch of history:
// a fixed amount every month (or every year) for some years, then left to grow until a later year, next to the book's math.
// Reads HIST (../data.js) and FUNDS (../explainer-4/funds.js). Choices live in the address (#freq=year&amt=2000&pay=18&total=18).
(function () {
  "use strict";
  const H = window.HIST, F = window.FUNDS, T = F.funds.map((f) => f.ticker);
  // the quote at the top, and the book's year marked on the chart
  const QUOTES = {
    cgtm: { year: 2011, book: "The Complete Guide to Money",
      text: "“If you invest $50 a month at the stock market average of 12 percent, every month, from age twenty to age seventy, you will end up with $1,952,920—EVERY TIME! Not if you get lucky. Not if you pick the right numbers. Not if you score on a scratcher. EVERY TIME!”" },
    smsk: { year: 2014, book: "Smart Money Smart Kids",
      text: "“If you start that account when your child is born and the mutual fund grows at 12 percent per year (about what the market has averaged), you, yourself, will have put in only $2,000 for eighteen years, totaling $36,000, but the account will have grown to about $126,000.”" },
  };
  const DEF = { q: "cgtm", freq: "month", amt: 50, pay: 50, total: 50, s: "sp1928", sort: "year", pick: null };
  const state = { ...DEF };
  const yearly = () => state.freq === "year";
  const per = () => (yearly() ? "a year" : "a month");

  const SERIES = [
    { key: "sp1928", name: "S&P 500, 1928–2025", first: 1928, r: H.stocks.slice(1928 - H.first) },
    { key: "sp1872", name: "S&P 500, 1872–2025", first: H.first, r: H.stocks },
    { key: "four", name: "Ramsey’s four funds, 1977–2025", first: F.first, r: F.returns[T[0]].map((_, i) => T.reduce((a, t) => a + F.returns[t][i], 0) / T.length) },
    { key: "vfinx", name: "VFINX index fund, 1977–2025", first: F.first, r: F.compare.SP },
  ];
  // a series with too few years for one stretch is greyed out; the choice is kept, and comes back once the years fit
  const fits = (s) => s.r.length >= state.total;
  const series = () => { const s = SERIES.find((o) => o.key === state.s) || SERIES[0]; return fits(s) ? s : SERIES[0]; };

  // ---------- the math
  // Monthly: a deposit at the end of each month for pay years (the timing The Complete Guide to Money's figure uses), and the
  // promise is 1% every month. Yearly: a deposit at the start of each year (the day the child is born, in Smart Money Smart Kids),
  // and the promise is 12% a year. Either way the balance then grows alone until total years. All of it runs month by month.
  const M12 = Math.pow(1.12, 1 / 12) - 1;
  // one month: rate m, in year y, month k
  const advance = (bal, m, y, k) => {
    const dep = y < state.pay ? state.amt : 0;
    return yearly() ? (bal + (k === 0 ? dep : 0)) * (1 + m) : bal * (1 + m) + dep;
  };
  const deposited = (y, k) => (y < state.pay && (!yearly() || k === 0) ? state.amt : 0);
  const steady = (m) => { let bal = 0; for (let y = 0; y < state.total; y++) for (let k = 0; k < 12; k++) bal = advance(bal, m, y, k); return bal; };
  const PROM_M = () => (yearly() ? M12 : 0.01);
  const promise = () => steady(PROM_M());
  const yearly12 = () => steady(M12);
  const promName = () => (yearly() ? "12% a year" : "1% a month");
  const deposits = () => state.pay * (yearly() ? 1 : 12);
  const putIn = () => state.amt * deposits();
  // one stretch of history: each year's return spread evenly over its months
  function stretch(s, i) {
    let bal = 0, avg = 0, grow = 1;
    for (let y = 0; y < state.total; y++) {
      const r = s.r[i + y], m = Math.pow(1 + r, 1 / 12) - 1;
      for (let k = 0; k < 12; k++) bal = advance(bal, m, y, k);
      avg += r; grow *= 1 + r;
    }
    return { y0: s.first + i, y1: s.first + i + state.total - 1, bal, avg: avg / state.total, cagr: Math.pow(grow, 1 / state.total) - 1 };
  }
  const stretches = (s) => { const out = []; for (let i = 0; i + state.total <= s.r.length; i++) out.push(stretch(s, i)); return out; };
  // the same stretch month by month: what the money held, what the promise and a true 12% a year would hold, and what went in
  function path(s, i) {
    const pts = [{ bal: 0, prom: 0, y12: 0, put: 0 }], pm = PROM_M();
    let bal = 0, prom = 0, y12 = 0, put = 0;
    for (let y = 0; y < state.total; y++) {
      const m = Math.pow(1 + s.r[i + y], 1 / 12) - 1;
      for (let k = 0; k < 12; k++) { bal = advance(bal, m, y, k); prom = advance(prom, pm, y, k); y12 = advance(y12, M12, y, k); put += deposited(y, k); pts.push({ bal, prom, y12, put }); }
    }
    return pts;
  }

  // ---------- formatting
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const shortMoney = (v) => (v >= 1e6 ? "$" + +(v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + Math.round(v / 1e3) + "K" : money(v));
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
  const share = (v) => Math.round(v * 100) + "%";
  const years = (n) => `${n} year${n === 1 ? "" : "s"}`;
  const niceStep = (span) => { const p = Math.pow(10, Math.floor(Math.log10(span / 5))); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((st) => span / st <= 6); };

  // ---------- color: at or above the promise toward bluebonnet, below toward danger
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
  const hex = (h) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (c1, c2, u) => { const a = hex(c1), b = hex(c2); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",")})`; };
  let PAL;
  const readPalette = () => (PAL = { surface: css("surface-raised"), hit: css("bluebonnet"), miss: css("danger"), ink: css("ink") });
  // full color at a quarter of the promise below it, or half again above it
  const color = (ratio) => ratio >= 1 ? mix(PAL.surface, PAL.hit, 0.4 + 0.6 * Math.min(1, (ratio - 1) / 0.5)) : mix(PAL.surface, PAL.miss, 0.4 + 0.6 * Math.min(1, (1 - ratio) / 0.75));

  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const tip = document.getElementById("tip");
  const hideTip = () => (tip.hidden = true);
  function placeTip(e) {
    tip.hidden = false;
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), y = e.clientY + 14 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 14;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }

  // ---------- the promise, in words
  function drawPromise() {
    const after = state.total - state.pay;
    const Q = QUOTES[state.q], n = deposits();
    document.querySelectorAll(".h-amt").forEach((e) => (e.textContent = money(state.amt)));
    document.querySelectorAll(".h-per").forEach((e) => (e.textContent = yearly() ? "year" : "month"));
    document.title = `${money(state.amt)} ${per()} at 12%, every time? · What if I am Half-Wrong?`;
    document.getElementById("q-from").innerHTML = `From <cite>${Q.book}</cite> (${Q.year}):`;
    document.getElementById("q-text").textContent = Q.text;
    document.getElementById("amt-label").textContent = yearly() ? "Each year" : "Each month";
    document.querySelectorAll("[data-freq]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.freq === state.freq)));
    const tail = after > 0 ? `, then left alone for ${after} more year${after === 1 ? "" : "s"}, ${years(state.total)} from the first deposit.` : ".";
    // the same yearly amount split into monthly deposits at 1% a month, which is where a round "about" figure can come from
    const cents = (v) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
    const split = () => { const keep = state.amt, f = state.freq; state.amt = keep / 12; state.freq = "month"; const v = steady(0.01); state.amt = keep; state.freq = f; return v; };
    document.getElementById("promise-note").innerHTML = yearly()
      ? `${money(state.amt)} a year for ${years(state.pay)} is ${n.toLocaleString("en-US")} deposit${n === 1 ? "" : "s"}, each on the first day of the year, ${money(putIn())} in all` + tail +
        ` At 12% every year, the book’s math, that becomes <b>${money(promise())}</b>. Split into ${cents(Math.round(state.amt / 12 * 100) / 100)} a month at 1% a month, it would become ${money(split())}.`
      : `${money(state.amt)} a month for ${years(state.pay)} is ${n.toLocaleString("en-US")} deposits, ${money(putIn())} in all` + tail +
        ` At 1% every month, the book’s math, that becomes <b>${money(promise())}</b>. At 12% a year it becomes ${money(yearly12())}.`;
  }

  // ---------- the stretches
  function drawReal() {
    const s = series(), ws = stretches(s), n = ws.length, P = promise();
    const svg = document.getElementById("chart"), dist = document.getElementById("dist"), count = document.getElementById("count");
    svg.innerHTML = ""; dist.innerHTML = ""; CUR = null;
    document.querySelectorAll("[data-series]").forEach((b) => {
      const o = SERIES.find((x) => x.key === b.dataset.series), ok = fits(o);
      b.setAttribute("aria-checked", String(b.dataset.series === s.key));
      b.disabled = !ok;
      b.title = ok ? "" : `${o.r.length} years of data, too few for a ${state.total}-year stretch`;
    });
    document.querySelectorAll("[data-sort]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.sort === state.sort)));
    if (!n) { count.innerHTML = `There’s no ${state.total}-year stretch in ${s.name}. Try fewer years, or the S&amp;P 500 back to 1872.`; svg.setAttribute("viewBox", "0 0 1040 1"); drawPick(); return; }
    CUR = { s, ws, P };

    const sorted = ws.slice().sort((a, b) => a.bal - b.bal), mid = sorted[Math.floor(n / 2)];
    const at = (q) => sorted[Math.min(n - 1, Math.max(0, Math.round(q * (n - 1))))];
    const reached = ws.filter((o) => o.bal >= P).length, half = ws.filter((o) => o.bal >= P / 2).length;
    count.innerHTML = `<b>${reached} of the ${n}</b> stretches of ${years(state.total)} reached the promised ${money(P)}. ` +
      `<b>${half} of ${n}</b> reached half of it (${money(P / 2)}). The middle one, ${mid.y0}–${mid.y1}, ended with ${money(mid.bal)}, ${share(mid.bal / P)} of the promise.`;

    // chart
    const W = 1040, Hh = 320, L = 70, R = 210, Tp = 40, B = 40;
    const top = Math.max(P, sorted[n - 1].bal) * 1.06, y = (v) => Tp + (Hh - Tp - B) * (1 - v / top), bw = (W - L - R) / n, gap = bw > 6 ? 1 : 0.4;
    const step = niceStep(top);
    for (let v = 0; v <= top; v += step) {
      svg.appendChild(el("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
      svg.appendChild(el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, shortMoney(v)));
    }
    const byYear = state.sort === "year", order = byYear ? ws : sorted;
    order.forEach((o, i) => {
      const x = L + i * bw;
      const r = el("rect", { class: "cell" + (o === mid ? " on" : ""), x: x + gap / 2, y: y(o.bal), width: Math.max(0.5, bw - gap), height: Math.max(1, y(0) - y(o.bal)), fill: color(o.bal / P) });
      if (o === mid) r.setAttribute("style", "stroke: var(--text-primary); stroke-width: 1.5");
      r.style.cursor = "pointer";
      r.addEventListener("click", () => { state.pick = state.pick === o.y0 ? null : o.y0; hideTip(); render(); if (state.pick != null) document.getElementById("pick").scrollIntoView({ block: "nearest", behavior: "smooth" }); });
      // the picked stretch: a caret above its bar
      if (o.y0 === state.pick) svg.appendChild(el("path", { d: `M${x + bw / 2 - 6},${y(o.bal) - 12} h12 l-6,8 z`, fill: "var(--text-primary)", "pointer-events": "none" }));
      r.addEventListener("mousemove", (e) => {
        tip.innerHTML = `<b>${s.name.split(",")[0]}, ${o.y0}–${o.y1}</b>${o === mid ? " (the middle stretch)" : ""}<br>` +
          `<div class="t-row"><span>Ended with</span><span><b>${money(o.bal)}</b></span></div>` +
          `<div class="t-row"><span>The promise</span><span>${money(P)}</span></div>` +
          `<div class="t-row"><span>Share of the promise</span><span>${share(o.bal / P)}</span></div>` +
          `<div class="t-row"><span>Put in</span><span>${money(putIn())}</span></div>` +
          `<div class="t-row"><span>Years averaged</span><span>${pct(o.avg)} a year</span></div>` +
          `<div class="t-row"><span>Years grew</span><span>${pct(o.cagr)} a year</span></div>`;
        placeTip(e);
      });
      r.addEventListener("mouseleave", hideTip);
      svg.appendChild(r);
    });
    // the middle one, labeled above its bar
    const mx = L + order.indexOf(mid) * bw + bw / 2;
    // (moved up past any reference line it would sit on)
    let my = y(mid.bal) - 8;
    [P, P / 2, ...(yearly() ? [] : [yearly12()])].map(y).sort((a, b) => b - a).forEach((ry) => { if (ry > my - 13 && ry < my + 4) my = ry - 5; });
    svg.appendChild(el("text", { class: "tlabel", x: mx, y: my, "text-anchor": "middle", style: "paint-order: stroke; stroke: var(--surface-raised); stroke-width: 4px; stroke-linejoin: round" }, `Middle: ${money(mid.bal)}`));

    // reference lines across, labeled in the right margin; labels pushed apart when the lines sit close
    const lines = [
      { v: P, title: `The promise, ${promName()}`, sub: `${money(P)} · ${reached} of ${n} got there`, stroke: PAL.ink, w: 1.75, dash: "6 4" },
      { v: P / 2, title: "Half wrong", sub: `${money(P / 2)} · ${n - half} of ${n} fell below`, stroke: PAL.miss, w: 1.75, dash: "6 4" },
      { v: yearly12(), title: "12% a year", sub: money(yearly12()), stroke: PAL.ink, w: 1, dash: "3 3", faint: true, skip: yearly() },
      { v: putIn(), title: "Put in", sub: money(putIn()), stroke: PAL.ink, w: 1, dash: "2 3", faint: true },
    ].filter((l) => !l.skip && y(0) - y(l.v) > 4).map((l) => ({ ...l, ly: y(l.v) })).sort((a, b) => a.ly - b.ly);
    lines.forEach((l, k) => { if (k && l.ly < lines[k - 1].ly + 30) l.ly = lines[k - 1].ly + 30; });
    lines.forEach((l) => {
      svg.appendChild(el("line", { x1: L, x2: W - R + 6, y1: y(l.v), y2: y(l.v), stroke: l.stroke, "stroke-width": l.w, "stroke-dasharray": l.dash, opacity: l.faint ? 0.6 : 1, "pointer-events": "none" }));
      svg.appendChild(el("text", { class: l.faint ? "" : "tlabel", x: W - R + 12, y: l.ly - 4 }, l.title));
      svg.appendChild(el("text", { x: W - R + 12, y: l.ly + 12 }, l.sub));
    });

    svg.appendChild(el("text", { class: "tlabel", x: L, y: 16 }, `Every ${state.total}-year stretch of ${s.name.split(",")[0]}, ${money(state.amt)} ${per()} for ${years(state.pay)}, ${byYear ? "by the year it ended" : "from least money to most"}`));
    if (byYear) {
      const Q = QUOTES[state.q], BOOK = Q.year;
      if (BOOK >= ws[0].y1 && BOOK <= ws[n - 1].y1) {
        const X = L + (BOOK - ws[0].y1) * bw + bw / 2, left = X > W - R - 240;
        svg.appendChild(el("line", { x1: X, x2: X, y1: Tp - 12, y2: y(0), stroke: PAL.ink, "stroke-width": 1.5, "stroke-dasharray": "4 3", "pointer-events": "none" }));
        svg.appendChild(el("text", { x: left ? X - 5 : X + 5, y: Tp - 4, "text-anchor": left ? "end" : "start", "font-size": 11.5, style: "fill: var(--text-primary); font-weight: 700" }, `${Q.book}, ${Q.year}`));
      }
      const every = n > 30 ? 10 : n > 12 ? 5 : 1;
      ws.forEach((o, i) => { if (o.y1 % every === 0) svg.appendChild(el("text", { x: L + i * bw + bw / 2, y: Hh - 22, "text-anchor": "middle" }, String(o.y1))); });
      svg.appendChild(el("text", { x: L, y: Hh - 4 }, "Year the stretch ended"));
    } else {
      svg.appendChild(el("text", { x: L, y: Hh - 12 }, `${sorted[0].y0}–${sorted[0].y1}: the least`));
      svg.appendChild(el("text", { x: W - R, y: Hh - 12, "text-anchor": "end" }, `${sorted[n - 1].y0}–${sorted[n - 1].y1}: the most`));
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);

    // the spread, in a table
    const span = (o) => `<small>${o.y0}–${o.y1}</small>`;
    const row = (label, v, o, cls = "") => `<tr class="${cls}"><th scope="row">${label}${o ? span(o) : ""}</th><td>${money(v)}</td><td>${share(v / P)}</td></tr>`;
    const rows = [
      row(`The promise<small>${yearly() ? "12% every year" : "1% every month"}</small>`, P, null, "promise"),
      ...(yearly() ? [] : [row("12% a year<small>about 0.95% a month</small>", yearly12())]),
      row("Best", sorted[n - 1].bal, sorted[n - 1]),
    ];
    if (n >= 10) rows.push(row("1 in 10 did better than", at(0.9).bal), row("1 in 4 did better than", at(0.75).bal));
    rows.push(row("Middle", mid.bal, mid));
    if (n >= 10) rows.push(row("1 in 4 did worse than", at(0.25).bal), row("1 in 10 did worse than", at(0.1).bal));
    rows.push(row("Worst", sorted[0].bal, sorted[0]), row("Put in<small>no growth at all</small>", putIn()));
    dist.innerHTML = `<thead><tr><th scope="col"></th><th scope="col">Ending balance</th><th scope="col">Share of the promise</th></tr></thead><tbody>${rows.join("")}</tbody>`;
  }

  // ---------- one picked stretch, month by month
  let CUR = null;
  function drawPick() {
    const box = document.getElementById("pick"), svg = document.getElementById("pick-chart"), hint = document.getElementById("pick-hint");
    const o = CUR && CUR.ws.find((w) => w.y0 === state.pick);
    if (!o) { state.pick = null; box.hidden = true; hint.hidden = !CUR; svg.innerHTML = ""; return; }
    box.hidden = false; hint.hidden = true; svg.innerHTML = "";
    const { s, P } = CUR, pts = path(s, o.y0 - s.first), N = pts.length - 1, last = pts[N];
    const lastDep = o.y0 + state.pay - 1, stop = pts[12 * state.pay], lastAt = yearly() ? 12 * (state.pay - 1) : 12 * state.pay;
    document.getElementById("pick-cap").innerHTML =
      `<b>${s.name.split(",")[0]}, ${o.y0}–${o.y1}.</b> ${money(state.amt)} ${per()} for ${years(state.pay)} ended with <b>${money(o.bal)}</b>, ${share(o.bal / P)} of the promised ${money(P)}. ` +
      (state.pay < state.total ? `At the end of ${lastDep}, the last year money went in, it held ${money(stop.bal)}, against ${money(stop.prom)} at ${promName()}. ` : "") +
      `Its years <em>averaged</em> ${pct(o.avg)} and <em>grew</em> ${pct(o.cagr)} a year. <button class="linkish" type="button" id="pick-close">Close</button>`;
    document.getElementById("pick-close").addEventListener("click", () => { state.pick = null; render(); });

    const W = 1040, Hh = 300, L = 70, R = 210, Tp = 34, B = 40;
    const top = Math.max(last.prom, ...pts.map((p) => p.bal)) * 1.06;
    const x = (m) => L + (W - L - R) * m / N, y = (v) => Tp + (Hh - Tp - B) * (1 - v / top);
    const step = niceStep(top);
    for (let v = 0; v <= top; v += step) {
      svg.appendChild(el("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
      svg.appendChild(el("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, shortMoney(v)));
    }
    const every = state.total > 30 ? 10 : state.total > 12 ? 5 : 1;
    for (let Y = o.y0; Y <= o.y1; Y++) if (Y === o.y0 || (Y % every === 0 && Y - o.y0 >= Math.max(2, every / 2))) svg.appendChild(el("text", { x: x(12 * (Y - o.y0)), y: Hh - 22, "text-anchor": Y === o.y0 ? "start" : "middle" }, String(Y)));
    svg.appendChild(el("text", { x: L, y: Hh - 4 }, "Each month, from the first deposit in January " + o.y0 + " to the end of December " + o.y1));
    // the last deposit, when money stops going in before the end
    if (state.pay < state.total) {
      const X = x(lastAt);
      svg.appendChild(el("line", { x1: X, x2: X, y1: Tp - 12, y2: y(0), stroke: PAL.ink, "stroke-width": 1.25, "stroke-dasharray": "4 3", opacity: 0.6, "pointer-events": "none" }));
      svg.appendChild(el("text", { x: X + 5, y: Tp - 4, style: "fill: var(--text-secondary); font-weight: 700" }, `Last deposit, ${yearly() ? "Jan" : "Dec"} ${lastDep}`));
    }
    const line = (key, attrs) => svg.appendChild(el("path", { d: pts.map((p, m) => (m ? "L" : "M") + x(m).toFixed(1) + "," + y(p[key]).toFixed(1)).join(""), fill: "none", "stroke-linejoin": "round", "pointer-events": "none", ...attrs }));
    line("put", { stroke: PAL.ink, "stroke-width": 1, "stroke-dasharray": "2 3", opacity: 0.6 });
    if (!yearly()) line("y12", { stroke: PAL.ink, "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0.6 });
    line("prom", { stroke: PAL.ink, "stroke-width": 1.75, "stroke-dasharray": "6 4" });
    const hitColor = o.bal >= P ? PAL.hit : PAL.miss;
    line("bal", { stroke: hitColor, "stroke-width": 2.5 });
    // end values in the right margin, pushed apart when close
    const labels = [
      { v: last.prom, title: `The promise, ${promName()}`, sub: money(last.prom), cls: "tlabel" },
      ...(yearly() ? [] : [{ v: last.y12, title: "12% a year", sub: money(last.y12), cls: "" }]),
      { v: last.bal, title: "What it actually held", sub: `${money(last.bal)} · ${share(last.bal / P)}`, cls: "tlabel", color: hitColor },
      { v: last.put, title: "Put in", sub: money(last.put), cls: "" },
    ].map((l) => ({ ...l, ly: y(l.v) })).sort((a, b) => a.ly - b.ly);
    labels.forEach((l, k) => { if (k && l.ly < labels[k - 1].ly + 30) l.ly = labels[k - 1].ly + 30; });
    labels.forEach((l) => {
      svg.appendChild(el("text", { class: l.cls, x: W - R + 12, y: l.ly - 4, style: l.color ? `fill: ${l.color}` : "" }, l.title));
      svg.appendChild(el("text", { x: W - R + 12, y: l.ly + 12 }, l.sub));
    });
    svg.appendChild(el("text", { class: "tlabel", x: L, y: 16 }, `${s.name.split(",")[0]}, ${o.y0}–${o.y1}: ${money(state.amt)} ${per()} for ${years(state.pay)}, month by month`));

    // hover: the year under the pointer, at its December
    const cross = el("line", { y1: Tp, y2: y(0), stroke: PAL.ink, "stroke-width": 1, opacity: 0.5, "pointer-events": "none", visibility: "hidden" });
    const dot = el("circle", { r: 4, fill: hitColor, stroke: "var(--surface-raised)", "stroke-width": 2, "pointer-events": "none", visibility: "hidden" });
    svg.append(cross, dot);
    const hit = el("rect", { x: L, y: Tp, width: W - L - R, height: y(0) - Tp, fill: "transparent" });
    hit.addEventListener("mousemove", (e) => {
      const b = svg.getBoundingClientRect(), mx = (e.clientX - b.left) * (W / b.width);
      const yi = Math.min(state.total - 1, Math.max(0, Math.floor((mx - L) / ((W - L - R) / state.total)))), m = 12 * (yi + 1), p = pts[m];
      cross.setAttribute("x1", x(m)); cross.setAttribute("x2", x(m)); cross.setAttribute("visibility", "visible");
      dot.setAttribute("cx", x(m)); dot.setAttribute("cy", y(p.bal)); dot.setAttribute("visibility", "visible");
      tip.innerHTML = `<b>End of ${o.y0 + yi}</b> (year ${yi + 1} of ${state.total})<br>` +
        `<div class="t-row"><span>That year’s return</span><span>${pct(s.r[o.y0 - s.first + yi])}</span></div>` +
        `<div class="t-row"><span>Held</span><span><b>${money(p.bal)}</b></span></div>` +
        `<div class="t-row"><span>At ${promName()}</span><span>${money(p.prom)}</span></div>` +
        `<div class="t-row"><span>Share of that</span><span>${share(p.bal / p.prom)}</span></div>` +
        (yearly() ? "" : `<div class="t-row"><span>At 12% a year</span><span>${money(p.y12)}</span></div>`) +
        `<div class="t-row"><span>Put in so far</span><span>${money(p.put)}</span></div>`;
      placeTip(e);
    });
    hit.addEventListener("mouseleave", () => { hideTip(); cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); });
    svg.appendChild(hit);
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
  }

  // ---------- state, inputs and the address
  const inputs = { amt: document.getElementById("in-amt"), pay: document.getElementById("in-pay"), total: document.getElementById("in-total") };
  const LIM = { amt: [1, 100000], pay: [1, 80], total: [1, 80] };
  const clampTo = (k, v) => Math.min(LIM[k][1], Math.max(LIM[k][0], Math.round(v)));
  // putting money in can't run past the end, so whichever was changed pulls the other along
  function setFrom(k, raw) {
    const v = +raw; if (!Number.isFinite(v) || raw === "") return false;
    state[k] = clampTo(k, v);
    if (k === "pay" && state.pay > state.total) state.total = state.pay;
    if (k === "total" && state.total < state.pay) state.pay = state.total;
    return true;
  }
  function render() {
    readPalette(); drawPromise(); drawReal(); drawPick();
    const p = new URLSearchParams();
    for (const k of ["q", "freq", "amt", "pay", "total", "s", "sort", "pick"]) if (state[k] !== DEF[k]) p.set(k, state[k]);
    history.replaceState(null, "", p.toString() ? "#" + p : location.pathname);
  }
  const syncInputs = (skip) => { for (const k in inputs) if (k !== skip) inputs[k].value = state[k]; };

  const p = new URLSearchParams(location.hash.slice(1));
  for (const k of ["amt", "pay", "total"]) if (p.has(k)) setFrom(k, p.get(k));
  if (SERIES.some((s) => s.key === p.get("s"))) state.s = p.get("s");
  if (Object.hasOwn(QUOTES, p.get("q") || "")) state.q = p.get("q");
  if (p.get("freq") === "year") state.freq = "year";
  if (p.get("sort") === "growth") state.sort = "growth";
  if (/^\d{4}$/.test(p.get("pick") || "")) state.pick = +p.get("pick");
  syncInputs();

  for (const k in inputs) {
    inputs[k].addEventListener("input", () => { if (setFrom(k, inputs[k].value)) { syncInputs(k); render(); } });
    inputs[k].addEventListener("change", () => { syncInputs(); });
  }
  document.getElementById("series").innerHTML = SERIES.map((s) => `<button role="radio" data-series="${s.key}">${s.name}</button>`).join("");
  document.getElementById("series").addEventListener("click", (e) => { const b = e.target.closest("[data-series]"); if (b) { state.s = b.dataset.series; render(); } });
  document.querySelectorAll("[data-sort]").forEach((b) => b.addEventListener("click", () => { state.sort = b.dataset.sort; render(); }));
  document.querySelectorAll("[data-freq]").forEach((b) => b.addEventListener("click", () => { state.freq = b.dataset.freq; render(); }));
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  render();
})();
