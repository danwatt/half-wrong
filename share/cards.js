// The share cards: one self-contained SVG per finding, drawn from models.js, in Bluebonnet colors, sized for a
// social post (1200 x 675, or 1200 x 1200). Each card is plain SVG so it exports to PNG as it looks on the page.
(function () {
  "use strict";
  const S = window.SHARE;
  const FONT_B = '"Public Sans","Segoe UI",system-ui,sans-serif', FONT_D = '"Bricolage Grotesque","Avenir Next",system-ui,sans-serif';
  const NS = "http://www.w3.org/2000/svg";

  // Bluebonnet tokens, light and dark. series-* are the chart steps the half-wrong page uses (dark steps sit a notch
  // below the text colors so fills don't glare); gold is firewheel darkened to read as a mark.
  const PAL = {
    light: { bg: "#f6f7fb", card: "#ffffff", sunken: "#eceef6", ink: "#1b2140", muted: "#4d5478", line: "#d5d9e8", strong: "#7c84a8",
      s1: "#3149a3", s2: "#bb3a20", s3: "#8e2a6b", gold: "#bc7f00", danger: "#b3261e", dangerSoft: "#fbe4e0", success: "#2f6b36", successSoft: "#e2f0df", warn: "#6b4a00", warnSoft: "#fdf1d3", blueSoft: "#e3e7fb" },
    dark: { bg: "#11142a", card: "#1a1e38", sunken: "#0b0d1e", ink: "#e8eaf5", muted: "#a6acc9", line: "#2c3156", strong: "#6a72a3",
      s1: "#7285dd", s2: "#dd6c4e", s3: "#a04c84", gold: "#b98a00", danger: "#ff94a8", dangerSoft: "#3a1712", success: "#8fd18a", successSoft: "#16301a", warn: "#f6c453", warnSoft: "#2e2610", blueSoft: "#232a5c" },
  };

  // ---------- text measuring and wrapping (the page's own fonts, once loaded)
  const mctx = document.createElement("canvas").getContext("2d");
  const measure = (str, size, weight, fam) => { mctx.font = `${weight} ${size}px ${fam || FONT_B}`; return mctx.measureText(str).width; };
  function wrap(str, maxW, size, weight, fam) {
    const out = []; let line = "";
    str.split(" ").forEach((w) => {
      const t = line ? line + " " + w : w;
      if (line && measure(t, size, weight, fam) > maxW) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out;
  }

  // ---------- numbers
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const mill = (v, d = 1) => "$" + (v / 1e6).toFixed(d) + "M";
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
  const lin = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

  // ---------- drawing context
  function makeCtx(W, H, pal) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", W); svg.setAttribute("height", H);
    svg.setAttribute("xmlns", NS); svg.setAttribute("font-family", FONT_B);
    svg.style.fontVariantNumeric = "normal"; // the page sets tabular figures, which are wider than the widths measured for wrapping
    const add = (tag, attrs, text, parent) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      (parent || svg).appendChild(e); return e;
    };
    const c = { W, H, pal, svg, add };
    c.rect = (x, y, w, h, fill, o = {}) => add("rect", { x, y, width: Math.max(0, w), height: Math.max(0, h), fill, rx: o.rx, stroke: o.stroke, "stroke-width": o.sw, opacity: o.op });
    c.line = (x1, y1, x2, y2, stroke, sw = 1, dash) => add("line", { x1, y1, x2, y2, stroke, "stroke-width": sw, "stroke-dasharray": dash, "shape-rendering": sw === 1 ? "crispEdges" : null });
    c.path = (d, stroke, sw = 3, o = {}) => add("path", { d, fill: o.fill || "none", stroke, "stroke-width": sw, "stroke-dasharray": o.dash, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: o.op });
    c.circle = (cx, cy, r, fill, o = {}) => add("circle", { cx, cy, r, fill, stroke: o.stroke, "stroke-width": o.sw, opacity: o.op });
    c.text = (x, y, str, o = {}) => add("text", { x, y, "font-size": o.size || 17, "font-weight": o.weight || 400, fill: o.fill || pal.muted, "text-anchor": o.anchor || "start", "font-family": o.fam, "font-style": o.italic ? "italic" : null, "letter-spacing": o.ls }, str);
    // a paragraph, wrapped to maxW; returns the y after its last line
    c.para = (x, y, str, maxW, o = {}) => { const size = o.size || 20, lh = o.lh || size * 1.3; wrap(str, maxW, size, o.weight || 400, o.fam).forEach((l, i) => c.text(x, y + i * lh, l, o)); return y + wrap(str, maxW, size, o.weight || 400, o.fam).length * lh; };
    return c;
  }

  // ---------- the verdict pill, with a drawn icon so it never rests on color alone
  const VERDICT = { good: ["success", "successSoft"], mixed: ["warn", "warnSoft"], bad: ["danger", "dangerSoft"], info: ["muted", "sunken"] };
  function pillWidth(label, size = 19) { return measure(label, size, 700) + size + 40; }
  function pill(c, x, y, label, kind, size = 19, anchor = "start") {
    const w = pillWidth(label, size), h = size + 18, [fg, bg] = VERDICT[kind], p = c.pal;
    if (anchor === "end") x -= w;
    c.rect(x, y, w, h, p[bg], { rx: h / 2, stroke: p[fg], sw: 1.5 });
    const cx = x + 20 + size / 2 - 2, cy = y + h / 2, r = size * 0.5;
    c.circle(cx, cy, r, p[fg]);
    const k = p.card;
    if (kind === "good") c.path(`M${cx - r * 0.45},${cy + r * 0.02}L${cx - r * 0.1},${cy + r * 0.4}L${cx + r * 0.48},${cy - r * 0.35}`, k, 2.2);
    else if (kind === "bad") c.path(`M${cx - r * 0.34},${cy - r * 0.34}L${cx + r * 0.34},${cy + r * 0.34}M${cx + r * 0.34},${cy - r * 0.34}L${cx - r * 0.34},${cy + r * 0.34}`, k, 2.2);
    else if (kind === "mixed") c.add("path", { d: `M${cx},${cy - r * 0.62}A${r * 0.62},${r * 0.62} 0 0 1 ${cx},${cy + r * 0.62}Z`, fill: k });
    else c.path(`M${cx - r * 0.4},${cy}H${cx + r * 0.4}`, k, 2.2);
    c.text(x + 20 + size + 4, cy + size * 0.35, label, { size, weight: 700, fill: p.ink });
    return w;
  }

  // ---------- the frame: kicker, verdict, headline, subhead, source line; returns the body rectangle
  const P = 56;
  function frame(c, card, index, total) {
    const { W, H, pal } = c, square = H > 900;
    c.rect(0, 0, W, H, pal.bg);
    c.rect(0, 0, W, 8, pal.s1);
    c.text(P, P + 8, "WHAT IF I’M HALF WRONG?", { size: 17, weight: 700, fill: pal.muted, ls: "0.08em" });
    if (card.verdict) pill(c, W - P, P - 12, card.verdict[1], card.verdict[0], 19, "end");
    const hs = square ? 58 : 46, hl = hs * 1.08;
    let y = P + 8 + 28 + hs * 0.8;
    const lines = wrap(card.title, W - 2 * P, hs, 700, FONT_D);
    lines.forEach((l, i) => c.text(P, y + i * hl, l, { size: hs, weight: 700, fill: pal.ink, fam: FONT_D }));
    y += (lines.length - 1) * hl;
    if (card.sub) { y = c.para(P, y + (square ? 58 : 40), card.sub, W - 2 * P, { size: square ? 26 : 23, fill: pal.muted, lh: square ? 34 : 30 }) - 14; }
    const footY = H - P + 8, src = wrap(card.source, W - 2 * P - 90, 16, 400), rule = footY - 30 - (src.length - 1) * 21;
    c.line(P, rule, W - P, rule, pal.line, 1);
    src.forEach((l, i) => c.text(P, rule + 28 + i * 21, l, { size: 16, fill: pal.muted }));
    c.text(W - P, rule + 28, `${index + 1} / ${total}`, { size: 16, weight: 700, fill: pal.muted, anchor: "end" });
    const top = y + (square ? 40 : 26);
    return { x: P, y: top, w: W - 2 * P, h: rule - 18 - top };
  }

  // ---------- axis helpers
  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    const step = (f > 5 ? 10 : f > 2 ? 5 : f > 1 ? 2 : 1) * mag, out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }
  // gridlines with labels on the left; returns the y scale
  function yAxis(c, b, lo, hi, tickVals, fmt, plotX) {
    const y = lin(lo, hi, b.y + b.h, b.y), p = c.pal;
    tickVals.forEach((v) => { c.line(plotX, y(v), b.x + b.w, y(v), v === 0 ? p.strong : p.line, 1); c.text(plotX - 10, y(v) + 6, fmt(v), { size: 17, anchor: "end" }); });
    return y;
  }
  const tag = (c, x, y, str, o = {}) => c.text(x, y, str, { size: o.size || 20, weight: 700, fill: o.fill || c.pal.ink, anchor: o.anchor });

  // ======================================================================================== the cards
  const CARDS = [];
  const SRC = "Data: Robert Shiller, Aswath Damodaran (NYU Stern), Capital Group fund records. Fund returns after yearly costs, before sales charges; no taxes.";

  // ---------- 1. scorecard
  CARDS.push({
    id: "scorecard", verdict: null,
    title: "Ramsey asked “What if I’m half wrong?” We checked his numbers against real history.",
    sub: null, source: "The Total Money Makeover (2003), checked against S&P 500 and American Funds returns, 1926–2025. " + "Details at the link.",
    caption: () => "Ramsey’s retirement advice rests on four round numbers: 12% stock returns, 4% inflation, spending 8% a year, and a raise every year. Checked against 100 years of data, one holds up, some are half right, and the spending rule falls short.",
    draw(c, b) {
      const inf = S.inflation(), p = c.pal;
      const w30 = S.windows(S.SERIES.sp, 30, 0), hit = w30.filter((o) => o.cagr >= 0.12).length;
      const four = S.savers(S.SERIES.four, false, S.SERIES.four.first), fb = four.map((o) => o.B), fr = four.map((o) => o.real);
      const sp = S.spending(60), ret = S.tally(S.retirements(S.SERIES.sp, 30, 2013, 0).filter((o) => !o.partial));
      const rows = [
        { big: "4%", t: "Prices rise 4% a year", d: `${pct(inf.century)} a year since 1926; ${pct(inf.sinceBook)} since the book`, v: ["good", "Holds up"] },
        { big: "12%", t: "Stocks earn 12% a year", d: `True as an average. As growth, only ${hit} of ${w30.length} thirty-year stretches`, v: ["mixed", "Half right"] },
        { big: "$7.6M", t: "Save $625 a month for 40 years", d: `Ramsey’s four funds since ${S.SERIES.four.first}: ${mill(Math.min(...fb))}–${mill(Math.max(...fb))}, or ${mill(Math.min(...fr))}–${mill(Math.max(...fr))} after inflation`, v: ["mixed", "Half wrong"] },
        { big: "8%", t: "Spend 8% a year", d: `Even in a perfect 12% and 4% world, it runs out in year ${sp.book.gone}`, v: ["bad", "Falls short"] },
        { big: `${ret.out} of ${ret.n}`, t: "Retire on $40,000 from $500,000", d: `S&P 500 thirty-year retirements that ran out; every one from 2004 to 2008 did`, v: ["bad", "Falls short"] },
      ];
      const rh = b.h / rows.length, pw = Math.max(...rows.map((r) => pillWidth(r.v[1])));
      const bigW = 170, textW = b.w - bigW - pw - 40;
      rows.forEach((r, i) => {
        const y = b.y + i * rh;
        c.line(b.x, y, b.x + b.w, y, p.line, 1);
        c.text(b.x, y + rh / 2 + 12, r.big, { size: 38, weight: 700, fill: p.ink, fam: FONT_D });
        c.text(b.x + bigW, y + rh / 2 - 6, r.t, { size: 23, weight: 700, fill: p.ink });
        const dl = wrap(r.d, textW, 18, 400);
        dl.slice(0, 2).forEach((l, k) => c.text(b.x + bigW, y + rh / 2 + 20 + k * 22, l, { size: 18 }));
        pill(c, b.x + b.w, y + rh / 2 - 20, r.v[1], r.v[0], 19, "end");
      });
      c.line(b.x, b.y + b.h, b.x + b.w, b.y + b.h, p.line, 1);
    },
  });

  // ---------- 2. inflation
  CARDS.push({
    id: "inflation", verdict: ["good", "Holds up"],
    get title() { const i = S.inflation(); return `Prices rose ${pct(i.century)} a year, not 4%. If anything, Ramsey’s inflation number is a little high.`; },
    sub: null, source: "Consumer Price Index, December to December, 1926–2025 (Shiller; Damodaran). Averages are compounded.",
    caption: () => { const i = S.inflation(); return `Ramsey’s advice assumes 4% inflation. Over the last century prices rose ${pct(i.century)} a year, and ${pct(i.sinceBook)} a year since the book came out in 2003. Only ${i.above} of ${i.count} years ran above 4%, most of them in the 1940s and the 1970s.`; },
    draw(c, b) {
      const inf = S.inflation(), p = c.pal, L = 62, B = 34, plotX = b.x + L, plotW = b.w - L;
      const lo = -0.12, hi = 0.2, y = yAxis(c, { ...b, h: b.h - B }, lo, hi, [-0.1, 0, 0.1, 0.2], (v) => pct(v, 0), plotX);
      const slot = plotW / inf.years.length, x = (yr) => plotX + (yr - S.Y0) * slot;
      inf.years.forEach((yr, i) => {
        const v = inf.v[i], top = y(Math.max(v, 0)), bot = y(Math.min(v, 0));
        c.rect(x(yr) + slot * 0.14, top, slot * 0.72, Math.max(1.5, bot - top), v > 0.04 ? p.gold : p.s1);
      });
      c.line(plotX, y(0.04), b.x + b.w, y(0.04), p.ink, 2.5, "9 6");
      tag(c, plotX + 6, y(0.04) - 10, "Ramsey’s 4%");
      for (let yr = 1930; yr <= 2020; yr += 10) c.text(x(yr) + slot / 2, b.y + b.h - 8, String(yr), { size: 17, anchor: "middle" });
      const bx = x(S.BOOK_YEAR) + slot / 2;
      c.line(bx, y(0.2), bx, y(lo), p.muted, 1.5, "4 4");
      c.text(bx - 8, y(-0.085), "The book, 2003", { size: 17, anchor: "end", italic: true, fill: p.ink });
      // the stats, in the clear space above the 1950s onward
      const sx = x(1952);
      c.text(sx, y(0.2) + 40, pct(inf.century), { size: 64, weight: 700, fill: p.ink, fam: FONT_D });
      c.text(sx, y(0.2) + 70, "a year since 1926", { size: 21 });
      c.text(sx + 330, y(0.2) + 40, `${inf.above} of ${inf.count}`, { size: 64, weight: 700, fill: p.gold === "#bc7f00" ? "#8a5d00" : p.gold, fam: FONT_D });
      c.text(sx + 330, y(0.2) + 70, "years above 4%", { size: 21 });
      // legend
      const ly = b.y + 4;
      c.rect(plotX + 6, ly, 14, 14, p.gold); c.text(plotX + 28, ly + 13, "Above 4%", { size: 17 });
      c.rect(plotX + 136, ly, 14, 14, p.s1); c.text(plotX + 158, ly + 13, "4% or less", { size: 17 });
    },
  });

  // ---------- 3. twelve percent: rolling thirty-year growth
  CARDS.push({
    id: "twelve", verdict: ["mixed", "Half right"],
    get title() { const w = S.windows(S.SERIES.sp, 30, 0); return `Stocks averaged 12% a year. Only ${w.filter((o) => o.cagr >= 0.12).length} of ${w.length} thirty-year stretches grew at 12%.`; },
    sub: "Each point is one 30-year stretch of the S&P 500, plotted at its last year. The line is the rate the money actually compounded at.",
    source: `S&P 500 total return, 1926–2025 (Damodaran); Ramsey’s four American Funds from ${S.SERIES.four.first}, 25% each. Compounded annual rates.`,
    caption: () => { const w = S.windows(S.SERIES.sp, 30, 0), f = S.windows(S.SERIES.four, 30, 0); return `12% is true as a simple average of yearly returns. It is not how fast money grows. Only ${w.filter((o) => o.cagr >= 0.12).length} of ${w.length} thirty-year stretches of the S&P 500 compounded at 12% or more, and ${f.filter((o) => o.cagr >= 0.12).length} of ${f.length} for the four funds Ramsey recommends.`; },
    draw(c, b) {
      const p = c.pal, w = S.windows(S.SERIES.sp, 30, 0), f = S.windows(S.SERIES.four, 30, 0), L = 62, B = 34, plotX = b.x + L, plotW = b.w - L - 200;
      const hiV = Math.ceil(Math.max(...w.map((o) => o.cagr)) * 100 / 2) * 2 / 100, loV = 0.04;
      const y = yAxis(c, { ...b, h: b.h - B }, loV, hiV, ticks(loV * 100, hiV * 100, 4).map((v) => v / 100), (v) => pct(v, 0), plotX);
      const x0 = w[0].y1, x1 = S.LAST, x = lin(x0, x1, plotX, plotX + plotW);
      for (let yr = 1960; yr <= 2020; yr += 10) c.text(x(yr), b.y + b.h - 8, String(yr), { size: 17, anchor: "middle" });
      // above 12% shaded
      const pts = w.map((o) => [x(o.y1), y(o.cagr)]);
      c.line(plotX, y(0.12), plotX + plotW, y(0.12), p.ink, 2.5, "9 6");
      tag(c, plotX + 6, y(0.12) - 10, "12%");
      c.path(pts.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + "," + q[1].toFixed(1)).join(""), p.s1, 4);
      c.path(f.map((o, i) => (i ? "L" : "M") + x(o.y1).toFixed(1) + "," + y(o.cagr).toFixed(1)).join(""), p.s2, 4);
      const lastS = w[w.length - 1], lastF = f[f.length - 1];
      c.text(plotX + plotW + 12, y(lastF.cagr) - 8, `Four funds ${pct(lastF.cagr)}`, { size: 19, weight: 700, fill: p.s2 });
      c.text(plotX + plotW + 12, y(lastS.cagr) + 22, `S&P 500 ${pct(lastS.cagr)}`, { size: 19, weight: 700, fill: p.s1 });
      const bx = x(S.BOOK_YEAR - 1) + (x(S.BOOK_YEAR) - x(S.BOOK_YEAR - 1)) / 2;
      c.line(bx, y(hiV), bx, y(loV), p.muted, 1.5, "4 4");
      c.text(bx + 8, y(0.062), "The book, 2003", { size: 17, italic: true, fill: p.ink });
      // the count
      const hit = w.filter((o) => o.cagr >= 0.12).length;
      c.text(plotX + 12, y(loV) - 14, `${hit} of ${w.length} reached 12%`, { size: 24, weight: 700, fill: p.ink });
    },
  });

  // ---------- 4. average against compounded
  CARDS.push({
    id: "average", verdict: ["mixed", "Half right"],
    get title() { return `A 12% average isn’t 12% growth: $10,000 became ${mill(avgCase().real, 0)}, not ${mill(avgCase().steady, 0)}.`; },
    sub: "Losses hurt more than gains help. Lose 10% and you need 11% just to get back.",
    source: "S&P 500 total return, 1926–2002 (Damodaran). The steady line grows at the simple average of the yearly returns.",
    caption: () => { const a = avgCase(); return `The S&P 500 averaged ${pct(a.avg)} a year from 1926 to 2002 but compounded at ${pct(a.cagr)}. $10,000 became ${mill(a.real, 0)}, not the ${mill(a.steady, 0)} a steady ${pct(a.avg)} would have made.`; },
    draw(c, b) {
      const a = avgCase(), p = c.pal, L = 86, B = 34, plotX = b.x + L, plotW = b.w - L - 170;
      const y = lin(4, 8, b.y + b.h - B, b.y), x = lin(1925, 2002, plotX, plotX + plotW);
      [4, 5, 6, 7, 8].forEach((e) => { c.line(plotX, y(e), b.x + b.w, y(e), p.line, 1); c.text(plotX - 10, y(e) + 6, e === 4 ? "$10K" : e === 5 ? "$100K" : e === 6 ? "$1M" : e === 7 ? "$10M" : "$100M", { size: 17, anchor: "end" }); });
      for (let yr = 1930; yr <= 2000; yr += 10) c.text(x(yr), b.y + b.h - 8, String(yr), { size: 17, anchor: "middle" });
      const d = (arr, k) => arr.map((v, i) => (i ? "L" : "M") + x(1925 + i).toFixed(1) + "," + y(Math.log10(v)).toFixed(1)).join("");
      c.path(d(a.steadyPath), p.gold === "#bc7f00" ? "#8a5d00" : p.gold, 4, { dash: "10 7" });
      c.path(d(a.realPath), p.s1, 4.5);
      const ex = plotX + plotW + 12;
      c.text(ex, y(Math.log10(a.steady)) + 2, mill(a.steady, 0), { size: 28, weight: 700, fill: p.ink, fam: FONT_D });
      c.text(ex, y(Math.log10(a.steady)) - 30, `steady ${pct(a.avg)}`, { size: 18, fill: p.muted });
      c.text(ex, y(Math.log10(a.real)) + 2, mill(a.real, 0), { size: 28, weight: 700, fill: p.ink, fam: FONT_D });
      c.text(ex, y(Math.log10(a.real)) + 26, "what happened", { size: 18, fill: p.s1 });
      const ly = b.y + 6;
      c.path(`M${plotX + 8},${ly + 8}H${plotX + 44}`, p.s1, 4.5); c.text(plotX + 54, ly + 14, `The S&P 500 as it happened, ${pct(a.cagr)} a year compounded`, { size: 18, fill: p.ink });
      c.path(`M${plotX + 8},${ly + 40}H${plotX + 44}`, p.gold === "#bc7f00" ? "#8a5d00" : p.gold, 4, { dash: "10 7" }); c.text(plotX + 54, ly + 46, `A steady ${pct(a.avg)} a year, the simple average`, { size: 18, fill: p.ink });
    },
  });
  function avgCase() {
    const rs = S.range(1926, 2002).map(S.SERIES.sp.r), avg = S.avg(rs), cagr = S.cagr(rs);
    const realPath = [1e4], steadyPath = [1e4];
    rs.forEach((r) => { realPath.push(realPath[realPath.length - 1] * (1 + r)); steadyPath.push(steadyPath[steadyPath.length - 1] * (1 + avg)); });
    return { avg, cagr, real: realPath[realPath.length - 1], steady: steadyPath[steadyPath.length - 1], realPath, steadyPath };
  }

  // ---------- 5. saving $625 a month
  CARDS.push({
    id: "saving", verdict: ["mixed", "Half wrong"],
    get title() { const l = S.savers(S.SERIES.sp, false, 0); return `$625 a month for 40 years: ${l.filter((o) => o.B >= S.GOALS.book).length} of ${l.length} real stretches reached the book’s $7.6 million.`; },
    get sub() { const l = S.savers(S.SERIES.sp, false, 0); return `Adjusted for inflation, the best one was worth ${mill(Math.max(...l.map((o) => o.real)))} in the money of the year the saving began.`; },
    source: "S&P 500 total return, deposits at the start of each month, 40-year stretches 1926–1985 through 1986–2025. No taxes, no fees.",
    caption: () => { const l = S.savers(S.SERIES.sp, false, 0); return `Ramsey says $625 a month for 40 years becomes $7,588,545. Of ${l.length} real 40-year stretches of the S&P 500, ${l.filter((o) => o.B >= S.GOALS.book).length} got there and ${l.filter((o) => o.B >= 4e6).length} reached his “half wrong” $4 million. In the money of the year they started, the best was ${mill(Math.max(...l.map((o) => o.real)))}. A steady 12% would make ${mill(S.steady12)}.`; },
    draw(c, b) {
      const p = c.pal, l = S.savers(S.SERIES.sp, false, 0), L = 62, B = 52, plotX = b.x + L, plotW = b.w - L - 250;
      const hi = 10e6, y = yAxis(c, { ...b, h: b.h - B }, 0, hi, [0, 2e6, 4e6, 6e6, 8e6, 10e6], (v) => (v ? "$" + v / 1e6 + "M" : "$0"), plotX);
      const slot = plotW / l.length, x = (st) => plotX + (st - l[0].st) * slot;
      l.forEach((o) => {
        const top = y(o.B);
        c.rect(x(o.st) + slot * 0.12, top, slot * 0.76, y(0) - top, o.B >= S.GOALS.book ? p.s1 : p.s1, { op: o.B >= S.GOALS.half ? 1 : 0.55 });
      });
      l.forEach((o) => c.circle(x(o.st) + slot / 2, y(o.real), Math.min(5.5, slot * 0.4), p.s2, { stroke: p.bg, sw: 1.5 }));
      [[S.GOALS.book, "$7.59M, the book", p.ink, 2.5], [S.GOALS.half, "$4M, “half wrong”", p.muted, 1.5], [S.GOALS.sixth, "$1.26M, “six times wrong”", p.muted, 1.5]].forEach(([v, label, col, sw]) => {
        c.line(plotX, y(v), plotX + plotW + 6, y(v), col, sw, "9 6");
        c.text(plotX + plotW + 14, y(v) + 6, label, { size: 17, weight: 700, fill: p.ink });
      });
      for (let st = 1930; st <= 1980; st += 10) c.text(x(st) + slot / 2, y(0) + 24, String(st), { size: 17, anchor: "middle" });
      c.text(plotX, b.y + b.h - 4, "First year saving", { size: 17 });
      const ly = b.y + b.h - 4;
      c.rect(plotX + plotW - 560, ly - 13, 14, 14, p.s1); c.text(plotX + plotW - 538, ly, "Balance at the end", { size: 17, fill: p.ink });
      c.circle(plotX + plotW - 340, ly - 6, 6, p.s2); c.text(plotX + plotW - 326, ly, "Worth in the first year’s dollars", { size: 17, fill: p.ink });
    },
  });

  // ---------- 6. the math behind the 8%
  CARDS.push({
    id: "eight-math", verdict: ["bad", "Falls short"],
    title: "The 8% isn’t 12 − 4. It’s a multiplication problem, and it comes out near 7.5%.",
    sub: "Growth and inflation multiply, and money paid out during the year misses part of that year’s growth. So you divide, not subtract.",
    source: "A model: 12% every year, 4% inflation every year, $500,000, spending raised 4% each year. Judged in today’s dollars. No taxes.",
    caption: () => { const e = S.eightMath(); return `Ramsey gets 8% from 12% − 4%. But growth and inflation multiply, so the real return is 1.12 ÷ 1.04 = 1.0769, or ${pct(e.rate.real, 2)}. And paying yourself monthly misses part of each year’s growth: 8% ÷ 1.0639 = ${pct(e.rate.monthly, 2)}. On $500,000 that is ${money(e.dollars("monthly"))} a year, not $40,000. Even in a perfect 12% and 4% world, the book’s 8% runs out in year ${e.run.book.gone}.`; },
    draw(c, b) {
      const p = c.pal, e = S.eightMath(), square = c.H > 900;
      const rows = [
        { name: "Subtract, as the book does", eq: "12% − 4% = 8%", k: "book" },
        { name: "Divide inflation out of the 12%", eq: "1.12 ÷ 1.04 = 1.0769, so 7.69%", k: "real" },
        { name: "Paid monthly: each payment misses some growth", eq: "8% ÷ 1.0639 = 7.52%", k: "monthly" },
        { name: "Taken all on January 1: misses all of it", eq: "8% ÷ 1.12 = 7.14%", k: "jan" },
      ];
      const status = (k) => (e.ok(e.run[k]) ? ["good", "Keeps up"] : ["bad", `Runs out, year ${e.run[k].gone}`]);
      const pw = Math.max(...rows.map((r) => pillWidth(status(r.k)[1])));
      const rh = b.h / rows.length, rateX = b.x + b.w - pw - 24 - 170 - 16 - 130;
      c.text(rateX, b.y + 2, "Spend", { size: 16, weight: 700, ls: "0.06em" });
      c.text(b.x + b.w, b.y + 2, "Over 50-plus years", { size: 16, weight: 700, anchor: "end", ls: "0.06em" });
      rows.forEach((r, i) => {
        const y = b.y + 14 + i * ((b.h - 14) / rows.length), h = (b.h - 14) / rows.length, cy = y + h / 2;
        c.line(b.x, y, b.x + b.w, y, p.line, 1);
        c.text(b.x, cy - 6, r.name, { size: square ? 21 : 19, weight: 700, fill: p.ink });
        c.text(b.x, cy + 28, r.eq, { size: square ? 32 : 28, weight: 700, fill: r.k === "monthly" ? p.s1 : p.ink, fam: FONT_D });
        c.text(rateX, cy - 2, pct(e.rate[r.k], 2), { size: 34, weight: 700, fill: p.ink, fam: FONT_D });
        c.text(rateX, cy + 24, money(e.dollars(r.k)) + " a year", { size: 17 });
        const [kind, label] = status(r.k);
        pill(c, b.x + b.w, cy - 20, label, kind, 19, "end");
      });
      c.line(b.x, b.y + b.h, b.x + b.w, b.y + b.h, p.line, 1);
    },
  });

  // ---------- 7. year one only
  CARDS.push({
    id: "year-one", verdict: ["bad", "Falls short"],
    title: "Take $40,000 from $500,000: only a December 31 withdrawal leaves enough to do it again.",
    sub: "One year at a steady 12%. To raise the 8% next year, the balance must end at $520,000.",
    source: "A model: a steady 12% a year, $500,000 to start, $40,000 out in year one, taken at the start of each period. No taxes.",
    caption: () => { const y = S.firstYear(), g = (k) => y.cases.find((c) => c.key === k); return `Just year one. Start with $500,000 at a steady 12% and take out $40,000, the book’s 8%. To keep it going you need ${money(y.need)} at the end, the start plus 4%. Taking it all on December 31 gets exactly there. Monthly ends at ${money(g("month").end)}, ${money(g("month").short)} short. All on January 1 ends at ${money(g("jan").end)}, ${money(g("jan").short)} short. To take $40,000 a year in monthly payments and still keep up, you’d need to start with ${money(y.startNeeded)}.`; },
    draw(c, b) {
      const p = c.pal, y = S.firstYear(), square = c.H > 900, gold = p.gold === "#bc7f00" ? "#8a5d00" : p.gold;
      const style = { jan: [gold, "10 7"], quarter: [p.s3, "3 6"], month: [p.s2, null], dec: [p.s1, null] };
      const noteH = 44, L = 74, colW = square ? 0 : 420, chartW = square ? b.w : b.w - colW - 28;
      const listH = square ? 4 * 74 + 10 : 0;
      const ch = square ? b.h - noteH - listH - 20 : b.h - noteH;
      const plotX = b.x + L, plotW = chartW - L - 14, top = b.y + 8, bot = b.y + ch - 58;
      const lo = 490000, hi = 565000, yv = lin(lo, hi, bot, top), x = lin(0, 12, plotX, plotX + plotW);
      [500000, 520000, 540000, 560000].forEach((v) => { c.line(plotX, yv(v), plotX + plotW, yv(v), p.line, 1); c.text(plotX - 10, yv(v) + 6, "$" + v / 1000 + "K", { size: 17, anchor: "end" }); });
      c.text(x(0), bot + 28, "Jan 1", { size: 17, anchor: "middle" });
      c.text(x(12), bot + 28, "Dec 31", { size: 17, anchor: "end" });
      // the target
      c.line(plotX, yv(y.need), plotX + plotW, yv(y.need), p.ink, 2.5, "9 6");
      c.text(x(11.6), yv(y.need) - 10, "Needed: $520,000", { size: 18, weight: 700, fill: p.ink, anchor: "end" });
      // lines: balance at the end of each month
      // the January 1 line starts below the chart, so the plot is clipped to its own area
      const clip = c.add("clipPath", { id: "clip-year-one" });
      c.add("rect", { x: plotX - 6, y: top - 4, width: plotW + 12, height: bot - top + 4 }, null, clip);
      y.cases.forEach((k) => {
        const [col, dash] = style[k.key];
        c.path(k.path.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + yv(v).toFixed(1)).join(""), col, k.key === "dec" ? 5 : 4, { dash }).setAttribute("clip-path", "url(#clip-year-one)");
      });
      const tx = x(1.5), ty = bot + 28;
      c.add("path", { d: `M${tx - 8},${ty - 12}h16l-8,12z`, fill: gold });
      c.text(tx + 14, ty, `Jan 1 line starts at ${money(S.START - y.W)}, below the chart`, { size: 17, weight: 700, fill: gold });
      // the December 31 draw, as a step down from $560,000
      const dec = y.cases.find((k) => k.key === "dec");
      c.path(`M${x(12)},${yv(dec.pre)}V${yv(dec.end)}`, p.s1, 3, { dash: "3 5" });
      c.circle(x(12), yv(dec.pre), 6, p.s1, { stroke: p.bg, sw: 2 });
      c.text(x(12) - 20, yv(dec.pre) + 6, `${money(dec.pre)} before the draw`, { size: 17, anchor: "end", fill: p.ink });
      y.cases.forEach((k) => c.circle(x(12), yv(k.end), 6.5, style[k.key][0], { stroke: p.bg, sw: 2 }));
      // the list, one compact row per timing
      const lx = square ? b.x : b.x + chartW + 28, ly0 = square ? b.y + ch + 20 : b.y + 2, lw = square ? b.w : colW, rh = square ? 74 : (b.h - noteH - 4) / 4;
      y.cases.slice().reverse().forEach((k, i) => {
        const yy = ly0 + i * rh, [col, dash] = style[k.key], ok = k.short < 1, cy = yy + rh / 2;
        c.line(lx, yy, lx + lw, yy, p.line, 1);
        c.path(`M${lx},${cy}H${lx + 30}`, col, 4.5, { dash });
        c.text(lx + 40, cy + 7, k.name, { size: 20, weight: 700, fill: p.ink });
        c.text(lx + lw, cy - 2, money(k.end), { size: 24, weight: 700, fill: p.ink, fam: FONT_D, anchor: "end" });
        c.text(lx + lw, cy + 20, ok ? "On target" : `${money(k.short)} short`, { size: 17, weight: 700, fill: ok ? p.success : p.danger, anchor: "end" });
      });
      c.text(b.x, b.y + b.h - 10, `To take $40,000 a year in monthly payments and still grow 4%, start with ${money(y.startNeeded)}, not $500,000.`, { size: 21, weight: 700, fill: p.ink });
    },
  });

  // ---------- 7. where 1.0639 comes from
  CARDS.push({
    id: "factor", verdict: ["info", "How it works"],
    title: "Where 1.0639 comes from: every monthly payment leaves before the year’s growth arrives.",
    sub: "A steady 12% is 0.949% a month. Each $3,333 payment would have kept growing until December. Averaged over the twelve, that is 6.39%.",
    source: "A model: a steady 12% a year, $40,000 paid as twelve $3,333 payments at the start of each month. No taxes.",
    caption: () => { const q = S.monthlyMiss(); return `Where does 1.0639 come from? At a steady 12% a year, money grows 0.949% a month. A payment on January 1 would have grown ${pct(q.f[0] - 1)} by year end; December’s only ${pct(q.f[11] - 1)}. Average the twelve and you get ${pct(q.avg - 1, 2)}. So $40,000 a year paid in monthly payments costs the balance as much as ${money(q.check40)} paid at year end, and 8% ÷ 1.0639 = 7.52%.`; },
    draw(c, b) {
      const p = c.pal, q = S.monthlyMiss(), MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const L = 62, foot = 74, plotX = b.x + L, plotW = b.w - L - 190, top = b.y + 6, bot = b.y + b.h - foot - 30;
      const y = lin(0, 0.14, bot, top), slot = plotW / 12;
      [0, 0.04, 0.08, 0.12].forEach((v) => { c.line(plotX, y(v), plotX + plotW, y(v), v ? p.line : p.strong, 1); c.text(plotX - 10, y(v) + 6, pct(v, 0), { size: 17, anchor: "end" }); });
      q.f.forEach((f, i) => {
        const x = plotX + i * slot, bw = slot * 0.62, top2 = y(f - 1);
        c.rect(x + (slot - bw) / 2, top2, bw, y(0) - top2, p.s1, { rx: 2 });
        c.text(x + slot / 2, y(0) + 24, MON[i], { size: 17, anchor: "middle" });
      });
      const gold = p.gold === "#bc7f00" ? "#8a5d00" : p.gold;
      c.line(plotX, y(q.avg - 1), plotX + plotW + 8, y(q.avg - 1), gold, 3, "10 6");
      q.f.forEach((f, i) => {
        const t = c.text(plotX + i * slot + slot / 2, y(f - 1) - 8, pct(f - 1, 1), { size: 17, anchor: "middle", weight: 700, fill: p.ink });
        t.setAttribute("stroke", p.bg); t.setAttribute("stroke-width", 5); t.setAttribute("paint-order", "stroke");
      });
      c.text(plotX + plotW + 16, y(q.avg - 1) - 4, "Average", { size: 19, weight: 700, fill: p.ink });
      c.text(plotX + plotW + 16, y(q.avg - 1) + 22, `${pct(q.avg - 1, 2)} → ${q.avg.toFixed(4)}`, { size: 19, weight: 700, fill: gold === "#8a5d00" ? "#8a5d00" : gold });
      c.text(plotX, b.y + b.h - foot + 22, "Growth each payment would have earned by December, if it had stayed invested", { size: 17 });
      // the line under the chart: twelve payments, what they were worth, and what that does to 8%
      const ey = b.y + b.h - 14;
      c.text(plotX, ey, `12 × $3,333 = $40,000 paid, worth ${money(q.check40)} at year end. 8% ÷ ${q.avg.toFixed(4)} = ${pct(0.08 / q.avg, 2)}`, { size: 22, weight: 700, fill: p.ink });
    },
  });

  // ---------- 8. spending
  CARDS.push({
    id: "spending", verdict: ["bad", "Falls short"],
    get title() { return `Even with perfect years, spending 8% a year runs out in year ${S.spending(60).book.gone}.`; },
    sub: "Exactly 12% a year, exactly 4% inflation, $40,000 from $500,000 raised 4% each year. The balance is shown in today’s dollars.",
    source: "A model: 12% every year, 4% inflation every year; the year’s spending taken monthly or all on January 1. No taxes.",
    caption: () => { const s = S.spending(60); return `Take $40,000 a year from $500,000, the book’s 8%, and raise it 4% a year. Even if stocks return exactly 12% and prices rise exactly 4% every year, paying yourself monthly runs out in year ${s.book.gone} (year ${s.jan.gone} if you take it all in January). The most that lasts is ${pct(s.safe, 2)}, about $37,600 a year.`; },
    draw(c, b) {
      const p = c.pal, s = S.spending(50), L = 80, B = 52, plotX = b.x + L, plotW = b.w - L - 190;
      const y = yAxis(c, { ...b, h: b.h - B }, 0, 5e5 * 1.12, [0, 1e5, 2e5, 3e5, 4e5, 5e5], (v) => (v ? "$" + v / 1000 + "K" : "$0"), plotX);
      const x = lin(0, 50, plotX, plotX + plotW);
      [0, 10, 20, 30, 40, 50].forEach((yr) => c.text(x(yr), y(0) + 26, yr ? String(yr) : "Start", { size: 17, anchor: "middle" }));
      c.text(plotX + plotW, y(0) + 48, "Years of retirement", { size: 17, anchor: "end" });
      const gold = p.gold === "#bc7f00" ? "#8a5d00" : p.gold;
      const run = (case_, col, dash) => {
        const last = case_.gone || 50;
        c.path(case_.real.slice(0, last + 1).map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1)).join(""), col, 5, { dash });
      };
      run(s.steel, p.s1, null); run(s.book, p.s2, null); run(s.jan, gold, "10 7");
      const dot = (case_, col) => {
        const ex = x(case_.gone);
        c.circle(ex, y(0), 8, col, { stroke: p.bg, sw: 2 });
        tag(c, ex + 14, y(0) - 14, `Year ${case_.gone}`, { fill: p.ink });
      };
      dot(s.jan, gold); dot(s.book, p.s2);
      tag(c, x(50) + 12, y(5e5) + 7, "$500K", { fill: p.ink });
      [[p.s1, null, "7.52% of $500K, paid monthly: never runs out"], [p.s2, null, "8%, paid monthly: runs out in year " + s.book.gone], [gold, "10 7", "8%, all on January 1: runs out in year " + s.jan.gone]].forEach(([col, dash, label], i) => {
        const ly = y(4.1e5) + i * 30, lx = x(25);
        c.path(`M${lx},${ly}H${lx + 40}`, col, 5, { dash });
        c.text(lx + 52, ly + 6, label, { size: 18, weight: 700, fill: p.ink });
      });
      c.text(plotX + 8, y(5e5 * 1.12) + 18, "Keeping up with inflation means staying at $500K", { size: 18, italic: true, fill: p.ink });
    },
  });

  // ---------- 9. real retirements
  CARDS.push({
    id: "retirements", verdict: ["bad", "Falls short"],
    get title() { const t = S.tally(S.retirements(S.SERIES.sp, 30, 2013, 0).filter((o) => !o.partial)); return `$40,000 from $500,000: ${t.out} of ${t.n} thirty-year retirements ran out of money.`; },
    sub: "Each square is one retiree, placed at the year they retired. Everyone who retired in the five years after the book came out has run out or fallen behind.",
    source: `S&P 500 (from 1926), VFINX and Ramsey’s four funds (from ${S.SERIES.four.first}). $40,000 the first year, paid monthly, raised with inflation. Faded squares are still underway.`,
    caption: () => { const t = S.tally(S.retirements(S.SERIES.sp, 30, 2013, 0).filter((o) => !o.partial)); return `Ramsey says you can spend 8% of your nest egg a year. Of ${t.n} finished 30-year retirements on the S&P 500 since 1926, ${t.kept} kept up with inflation and ${t.out} ran out of money. The biggest difference was the year they started.`; },
    draw(c, b) {
      const p = c.pal, rows = [["S&P 500 index", S.SERIES.sp, 0], ["VFINX", S.SERIES.vf, S.SERIES.vf.first], ["Four funds", S.SERIES.four, S.SERIES.four.first]];
      const LW = 180, R = 4, plotX = b.x + LW, plotW = b.w - LW - R, y0 = 1926, y1 = 2013, slot = plotW / (y1 - y0 + 1), x = (yr) => plotX + (yr - y0) * slot;
      const rowH = Math.min(120, (b.h - 84) / rows.length), cell = rowH - 30;
      const fillOf = (o) => (o === "kept" ? p.s1 : o === "out" ? p.danger : p.dangerSoft === "#fbe4e0" ? "#e9a7a1" : "#7a3a46");
      // year labels
      for (let yr = 1930; yr <= 2010; yr += 10) c.text(x(yr) + slot / 2, b.y + 18, String(yr), { size: 17, anchor: "middle" });
      rows.forEach(([name, s, from], i) => {
        const ry = b.y + 36 + i * rowH, list = S.retirements(s, 30, y1, from), done = list.filter((o) => !o.partial), t = S.tally(done);
        c.text(b.x, ry + cell / 2 - 2, name, { size: 21, weight: 700, fill: p.ink });
        c.text(b.x, ry + cell / 2 + 22, `${t.out} of ${t.n} ran out`, { size: 17 });
        list.forEach((o) => {
          const col = fillOf(o.outcome), op = o.partial ? 0.45 : 1;
          c.rect(x(o.st) + 0.8, ry, Math.max(1, slot - 1.6), cell, col, { rx: 1.5, op });
          if (o.outcome === "kept") c.circle(x(o.st) + slot / 2, ry + cell / 2, Math.min(2.2, slot * 0.22), p.bg, { op });
        });
      });
      const bx = x(S.BOOK_YEAR) + slot / 2, by0 = b.y + 28, by1 = b.y + 36 + rows.length * rowH - 22;
      c.line(bx, by0, bx, by1, p.ink, 2, "5 4");
      c.text(bx - 8, by1 + 22, "The book, 2003", { size: 17, anchor: "end", italic: true, fill: p.ink });
      // legend
      const ly = b.y + b.h - 8;
      let lx = b.x;
      [["kept", "Kept up with inflation"], ["shrank", "Lasted, but shrank"], ["out", "Ran out of money"]].forEach(([k, label]) => {
        c.rect(lx, ly - 14, 16, 16, fillOf(k), { rx: 2 }); if (k === "kept") c.circle(lx + 8, ly - 6, 2.4, p.bg);
        c.text(lx + 24, ly, label, { size: 17, fill: p.ink }); lx += 40 + measure(label, 17, 400);
      });
    },
  });

  // ---------- 10. order of returns
  CARDS.push({
    id: "order", verdict: ["info", "Why it matters"],
    get title() { const d = Math.round(Math.abs(S.order(S.GOOD, -8000)[5] - S.order([...S.GOOD].reverse(), -8000)[5])); return `Same five years, backward: the retiree ends ${money(d)} poorer, the saver ${money(d)} richer.`; },
    sub: "$100,000 over five years that average 12%: +40%, +25%, +10%, 0% and −15%, or the same years backward. Money moves each January.",
    source: "A made-up example, not history. Money moves on January 1, then the year’s return.",
    caption: () => `Take the same five yearly returns, averaging 12%, and run them backward. With nothing moving, both ends at $163,625. Take out $8,000 a year and the bad-years-first retiree is $25,570 behind. Put $8,000 in each year and the saver does better with the bad years first. Order only matters when money moves.`,
    draw(c, b) {
      const p = c.pal, panels = [["Nothing in or out", 0], ["Take out $8,000 a year", -8000], ["Put in $8,000 a year", 8000]];
      const stacked = c.H > 900, gap = 36, pw = stacked ? b.w : (b.w - 2 * gap) / 3, ph = stacked ? (b.h - 56 - 2 * gap) / 3 : b.h - 56;
      const hiV = 250000, ORD = [["Good years first", S.GOOD, p.s1, null], ["Bad years first", [...S.GOOD].reverse(), p.s2, "10 6"]];
      ORD.forEach(([n, , col, dash], i) => {
        const lx = b.x + i * 250; c.path(`M${lx},${b.y + 8}H${lx + 34}`, col, 4.5, { dash }); c.text(lx + 44, b.y + 14, n, { size: 18, weight: 700, fill: p.ink });
      });
      panels.forEach(([name, flow], k) => {
        const px = stacked ? b.x : b.x + k * (pw + gap), py = stacked ? b.y + 56 + k * (ph + gap) : b.y + 56;
        const L = 50, plotX = px + L, plotW = pw - L - 10, bot = py + ph - (stacked ? 40 : 90), y = lin(0, hiV, bot, py + 30), x = lin(0, 5, plotX, plotX + plotW);
        c.text(px, py + 14, name, { size: 21, weight: 700, fill: p.ink });
        [0, 100000, 200000].forEach((v) => { c.line(plotX, y(v), px + pw, y(v), v ? p.line : p.strong, 1); c.text(plotX - 8, y(v) + 6, v ? "$" + v / 1000 + "K" : "$0", { size: 16, anchor: "end" }); });
        [0, 1, 2, 3, 4, 5].forEach((yr) => c.text(x(yr), bot + 22, String(yr), { size: 16, anchor: "middle" }));
        const ends = ORD.map(([, r, col, dash]) => {
          const bal = S.order(r, flow);
          c.path(bal.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1)).join(""), col, 4, { dash });
          bal.forEach((v, i) => c.circle(x(i), y(v), 4.5, col, { stroke: p.bg, sw: 1.5 }));
          return bal[5];
        });
        const diff = Math.abs(ends[0] - ends[1]);
        c.text(px, bot + 52, flow === 0 ? `Both end at ${money(ends[0])}` : `${money(ends[0])} against ${money(ends[1])}`, { size: 19, weight: 700, fill: p.ink });
        if (flow !== 0 && !stacked) c.text(px, bot + 76, `${money(diff)} ${flow < 0 ? "less" : "more"} with bad years first`, { size: 17 });
        else if (flow !== 0) c.text(px + pw, bot + 52, `${money(diff)} ${flow < 0 ? "less" : "more"} with bad years first`, { size: 17, anchor: "end" });
      });
    },
  });

  // ======================================================================================== render + export
  function render(card, index, opts) {
    const c = makeCtx(1200, opts.square ? 1200 : 675, PAL[opts.theme]);
    const body = frame(c, { title: card.title, sub: card.sub, source: card.source, verdict: card.verdict }, index, CARDS.length);
    card.draw(c, body);
    return c.svg;
  }
  window.CARDS = { list: CARDS, render, PAL };
})();
