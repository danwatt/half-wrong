// The cards: each one an SVG picture sized for a post, with a caption. Every number comes from MODELS (models.js).
(function () {
  "use strict";
  const M = window.MODELS, B = M.BOOK, LAST = M.LAST;
  const NS = "http://www.w3.org/2000/svg";

  // ---------- colors: Bluebonnet, written out so an exported picture needs no stylesheet.
  // Series fills in dark are the flowers a step down; verdict colors are Bluebonnet's status tokens.
  const PAL = {
    light: { bg: "#ffffff", ink: "#1b2140", muted: "#4d5478", line: "#d5d9e8", axis: "#7c84a8", sunken: "#eceef6", s1: "#3149a3", s2: "#bb3a20", s3: "#8e2a6b", gold: "#bc7f00", onFill: "#ffffff",
      good: "#2f6b36", goodSoft: "#e2f0df", mixed: "#6b4a00", mixedSoft: "#fdf1d3", bad: "#b3261e", badSoft: "#fbe4e0" },
    dark: { bg: "#1a1e38", ink: "#e8eaf5", muted: "#a6acc9", line: "#2c3156", axis: "#6a72a3", sunken: "#11142a", s1: "#7285dd", s2: "#dd6c4e", s3: "#a04c84", gold: "#b98a00", onFill: "#11142a",
      good: "#8fd18a", goodSoft: "#16301a", mixed: "#f6c453", mixedSoft: "#2e2610", bad: "#ff94a8", badSoft: "#3a1712" },
  };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, u) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * u).toString(16).padStart(2, "0")).join("");
  const VERDICT = { good: ["✓", "Holds up"], mixed: ["◐", "Half right"], bad: ["✕", "Falls short"] };
  const DISPLAY = "'Bricolage Grotesque', 'Avenir Next', system-ui, sans-serif", BODY = "'Public Sans', 'Segoe UI', system-ui, sans-serif";

  // ---------- formatting
  const pct = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(d) + "%";
  const spct = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(100 * v)) + "%";
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const mill = (v, d = 1) => "$" + (v / 1e6).toFixed(d) + " million";
  const short = (v) => (v >= 1e6 ? "$" + +(v / 1e6).toFixed(1) + "M" : v >= 1000 ? "$" + Math.round(v / 1000) + "K" : "$" + Math.round(v));
  const niceStep = (max, n) => { const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw))); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw); };

  // ---------- svg helpers
  const el = (parent, tag, attrs = {}, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    parent.appendChild(e); return e;
  };
  const ctx = document.createElement("canvas").getContext("2d");
  const width = (t, size, weight = 400, family = BODY) => { ctx.font = `${weight} ${size}px ${family}`; return ctx.measureText(t).width; };
  function wrap(text, size, max, weight, family) {
    const out = []; let line = "";
    for (const w of text.split(" ")) {
      const next = line ? line + " " + w : w;
      if (line && width(next, size, weight, family) > max) { out.push(line); line = w; } else line = next;
    }
    if (line) out.push(line);
    return out;
  }
  // a block of wrapped text; returns the y below it
  function para(g, text, x, y, max, o) {
    const lines = wrap(text, o.size, max, o.weight || 400, o.family || BODY), lh = o.size * (o.lh || 1.3);
    lines.forEach((l, i) => el(g, "text", { x, y: y + o.size * 0.8 + i * lh, fill: o.fill, "font-size": o.size, "font-weight": o.weight || 400, "font-family": o.family || BODY, "text-anchor": o.anchor }, l));
    return y + lines.length * lh;
  }
  // text with **bold** runs: each run becomes a tspan, in o.strong (or the text's own color) at weight 700
  const txt = (g, x, y, s, o = {}) => {
    const parts = String(s).split("**"), t = el(g, "text", { x, y, fill: o.fill, "font-size": o.size || 15, "font-weight": o.weight, "font-family": o.family || BODY, "text-anchor": o.anchor, "font-style": o.italic ? "italic" : null }, parts.length > 1 ? null : s);
    if (parts.length > 1) parts.forEach((run, i) => { if (run) el(t, "tspan", i % 2 ? { "font-weight": 700, fill: o.strong } : {}, run); });
    return t;
  };
  const plain = (s) => String(s).replace(/\*\*/g, "");
  const path = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  // a bar rounded at its top
  const barPath = (x, y0, w, y1, r = 3) => { const rr = Math.min(r, w / 2, Math.abs(y0 - y1)); return `M${x},${y0}V${y1 + rr}Q${x},${y1} ${x + rr},${y1}H${x + w - rr}Q${x + w},${y1} ${x + w},${y1 + rr}V${y0}Z`; };
  // horizontal grid and left labels; returns the value-to-y function
  function yAxis(g, box, lo, hi, step, fmt, p, size) {
    const yv = (v) => box.y + (1 - (v - lo) / (hi - lo)) * box.h;
    for (let v = lo; v <= hi + step / 1e3; v += step) {
      el(g, "line", { x1: box.x, x2: box.x + box.w, y1: yv(v), y2: yv(v), stroke: Math.abs(v) < 1e-9 ? p.axis : p.line, "stroke-width": 1 });
      txt(g, box.x - 10, yv(v) + size * 0.35, fmt(v), { fill: p.muted, size, anchor: "end" });
    }
    return yv;
  }
  // a row of legend keys; returns the y below it
  function legend(g, items, x, y, p, size, max) {
    let cx = x, cy = y;
    items.forEach((it) => {
      const w = 26 + width(plain(it.label), size) + 22;
      if (cx > x && cx + w > x + max) { cx = x; cy += size * 1.7; }
      if (it.line) el(g, "line", { x1: cx, x2: cx + 18, y1: cy - size * 0.35, y2: cy - size * 0.35, stroke: it.color, "stroke-width": 3, "stroke-dasharray": it.dash });
      else el(g, "rect", { x: cx, y: cy - size * 0.8, width: 16, height: 16, rx: 3, fill: it.color });
      txt(g, cx + 26, cy, it.label, { fill: p.muted, size, strong: p.ink });
      cx += w;
    });
    return cy + size * 0.9;
  }

  // ---------- the frame every card shares
  function render(card, i, st) {
    const tall = !!card.sections, p = PAL[st.theme], sq = st.square && !tall, W = sq ? 1080 : 1200, P = sq ? 64 : 52;
    let H = sq ? 1080 : 675;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("xmlns", NS); svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img"); svg.setAttribute("aria-label", card.title + ". " + card.sub());
    const bgRect = el(svg, "rect", { width: W, height: H, fill: p.bg });
    el(svg, "rect", { width: W, height: 8, fill: p.s1 });
    const g = el(svg, "g");
    let y = P;
    // chip and kicker
    const ks = sq ? 17 : 15;
    let kx = P;
    if (card.verdict) {
      const [icon, label] = card.verdictLabel ? [VERDICT[card.verdict][0], card.verdictLabel] : VERDICT[card.verdict];
      const fg = p[card.verdict], bg = p[card.verdict + "Soft"], cw = 44 + width(label, ks, 700);
      el(g, "rect", { x: P, y, width: cw, height: ks * 2, rx: ks, fill: bg });
      el(g, "circle", { cx: P + ks, cy: y + ks, r: ks * 0.62, fill: fg });
      txt(g, P + ks, y + ks * 1.36, icon, { fill: bg, size: ks * 0.8, weight: 700, anchor: "middle" });
      txt(g, P + ks * 2 + 6, y + ks * 1.36, label, { fill: fg, size: ks, weight: 700 });
      kx = P + cw + 14;
    }
    txt(g, kx, y + ks * 1.36, card.kicker || "Ramsey’s retirement math, checked", { fill: p.muted, size: ks, weight: 600 });
    y += ks * 2 + (sq ? 26 : 18);
    y = para(g, card.title, P, y, W - 2 * P, { size: sq ? 50 : 40, weight: 700, family: DISPLAY, fill: p.ink, lh: 1.1 });
    y = para(g, card.sub(), P, y + (sq ? 14 : 10), W - 2 * P, { size: sq ? 23 : 19, fill: p.muted, lh: 1.38 });
    const fs = sq ? 15 : 13.5;
    // a tall picture: numbered sections, each a wide card's chart under its own title; the height follows the content
    if (tall) {
      y += 30;
      card.sections.forEach((s, k) => {
        el(g, "line", { x1: P, x2: W - P, y1: y, y2: y, stroke: p.line, "stroke-width": 2 });
        y += 34;
        const r = 21, tx = P + 2 * r + 16;
        el(g, "circle", { cx: P + r, cy: y + 15, r, fill: p.s1 });
        txt(g, P + r, y + 23, String(k + 1), { fill: p.onFill, size: 23, weight: 700, family: DISPLAY, anchor: "middle" });
        let ty = para(g, s.title || s.card.title, tx, y, W - P - tx, { size: 31, weight: 700, family: DISPLAY, fill: p.ink, lh: 1.12 });
        ty = para(g, s.sub(), tx, ty + 8, W - P - tx, { size: 18, fill: p.muted, lh: 1.38 });
        const box = { x: P, y: ty + 26, w: W - 2 * P, h: s.h };
        s.card.draw(el(g, "g"), box, p, false);
        y = box.y + box.h + 40;
      });
      H = Math.ceil(y + fs * 1.6 + P * 0.62);
      svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); bgRect.setAttribute("height", H);
    }
    // footer
    const fy = H - P * 0.62;
    txt(g, P, fy, "Sources: " + (card.source || SOURCE), { fill: p.muted, size: fs });
    el(g, "line", { x1: P, x2: W - P, y1: fy - fs * 1.6, y2: fy - fs * 1.6, stroke: p.line });
    const box = { x: P, y: y + (sq ? 30 : 20), w: W - 2 * P, h: fy - fs * 1.6 - (sq ? 30 : 22) - (y + (sq ? 30 : 20)) };
    if (!tall) card.draw(el(svg, "g"), box, p, sq);
    return svg;
  }
  const SOURCE = `S&P 500 and inflation: Shiller, Damodaran (NYU). Through ${LAST}.`;

  const I = M.inflation, R = M.returns, Tm = M.timing;
  // ---------- 2. inflation
  const inflation = {
    id: "inflation", verdict: "good",
    title: "Prices rose about 3% a year, not 4%",
    sub: () => `The advice assumes 4% inflation. Over the last 100 years prices rose ${pct(I.century)} a year, and ${pct(I.since)} since the book came out in 2003. Guessing a little high is the safe way to be wrong.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, ly = legend(g, [{ label: "Year above 4%", color: p.gold }, { label: "Year at or below 4%", color: p.s1 }, { label: "Average a year, before and since the book", color: p.ink, line: true }], box.x, box.y + ls, p, ls, box.w);
      const c = { x: box.x + 50, y: ly + 22, w: box.w - 50 - (sq ? 0 : 112), h: 0 }; c.h = box.y + box.h - (ls * 2.4 + 16) - c.y;
      const yv = yAxis(g, c, -0.12, 0.2, 0.04, (v) => pct(v, 0), p, ls);
      const Y0 = M.Y0, n = LAST - Y0 + 1, step = c.w / n, bw = Math.max(2, step - (sq ? 1.5 : 2)), x = (y) => c.x + (y - Y0) * step;
      I.years.forEach(({ y, v }) => {
        const x0 = x(y) + (step - bw) / 2;
        el(g, "path", { d: v >= 0 ? barPath(x0, yv(0), bw, yv(v), 2) : barPath(x0, yv(0), bw, yv(v), 0), fill: v > B.infl ? p.gold : p.s1 });
      });
      for (let y = 1930; y <= LAST; y += sq ? 20 : 10) txt(g, x(y) + step / 2, c.y + c.h + ls + 8, String(y), { fill: p.muted, size: ls, anchor: "middle" });
      // the book's 4%
      el(g, "line", { x1: c.x, x2: c.x + c.w, y1: yv(B.infl), y2: yv(B.infl), stroke: p.gold, "stroke-width": 2.5, "stroke-dasharray": "8 5" });
      if (!sq) txt(g, c.x + c.w + 10, yv(B.infl) + 5, "Ramsey’s 4%", { fill: p.ink, size: ls, weight: 700 });
      else txt(g, c.x + c.w, yv(B.infl) - 8, "Ramsey’s 4%", { fill: p.ink, size: ls, weight: 700, anchor: "end" });
      // averages before and since the book, each labeled up top with a leader
      const seg = (a, b, v, label, lx) => {
        el(g, "line", { x1: x(a), x2: x(b) + step, y1: yv(v), y2: yv(v), stroke: p.ink, "stroke-width": 3.5 });
        el(g, "line", { x1: lx, x2: lx, y1: yv(0.155), y2: yv(v) - 3, stroke: p.ink, "stroke-width": 1 });
        txt(g, lx + 6, yv(0.165), label, { fill: p.ink, size: ls + 1, weight: 700 });
      };
      seg(M.Y0, 2002, I.before, `1926–2002: ${pct(I.before)} a year`, x(1953));
      seg(2003, LAST, I.since, sq ? `Since: ${pct(I.since)}` : `2003–${LAST}: ${pct(I.since)}`, x(2004));
      const hot = I.above.filter((y) => y >= 1968 && y <= 1981).length;
      txt(g, c.x - 50, box.y + box.h, sq ? `One bar per year. ${I.above.length} of ${I.years.length} years ran above 4%, ${hot} of them 1968–1981.` : `Each bar is one year’s change in consumer prices. ${I.above.length} of ${I.years.length} years ran above 4%, ${hot} of them from 1968 to 1981.`, { fill: p.muted, size: ls - 1 });
    },
    caption: () => `Ramsey's advice assumes prices rise 4% a year. Over the last 100 years (1926–${LAST}) they rose ${pct(I.century)} a year: ${pct(I.before)} before The Total Money Makeover came out and ${pct(I.since)} since. Only ${I.aboveSince.length} years since 2003 ran above 4% (${I.aboveSince.join(", ")}). This part of the advice holds up, and guessing a little high is the safe way to be wrong.`,
  };

  // ---------- 2b. inflation over 5, 10, 30 and 40-year stretches
  const runs = (ys) => { const out = []; ys.forEach((y) => { const r = out[out.length - 1]; if (r && y === r[1] + 1) r[1] = y; else out.push([y, y]); }); return out.map(([a, b]) => (a === b ? String(a) : `${a}–${b}`)).join(", "); };
  const RL = [5, 10, 30, 40].map((n) => { const ws = I.roll[n], up = ws.filter((w) => w.v > B.infl); return { n, ws, up, last: ws[ws.length - 1] }; });
  const rl = (n) => RL.find((o) => o.n === n);
  const stretches = {
    id: "stretches", verdict: null, kicker: "Inflation over 5 to 40 years",
    title: "Over 40 years, 4% was often too low",
    sub: () => `The steady yearly rate prices rose over every 5, 10, 30 and 40 years ending that year. ${rl(40).up.length} of ${rl(40).ws.length} forty-year stretches ran above 4%, all ending ${runs(rl(40).up.map((w) => w.end))}, because each takes in the mid-1970s.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, dark = p === PAL.dark;
      const col = { 5: p.s2, 10: p.s1, 30: dark ? mix(p.s3, "#ffffff", 0.35) : p.s3, 40: p.ink };
      const shade = mix(p.gold, p.bg, dark ? 0.86 : 0.84);
      const ly = legend(g, [...RL.map((o) => ({ label: `${o.n} years`, color: col[o.n], line: true })), { label: "Ramsey’s 4%", color: p.gold, line: true, dash: "8 5" }, { label: "Ends a 5 or 10-year stretch above 4%", color: shade }], box.x, box.y + ls, p, ls, box.w);
      const c = { x: box.x + 50, y: ly + 22, w: box.w - 50 - (sq ? 96 : 112), h: 0 }; c.h = box.y + box.h - (ls * 2.4 + 16) - c.y;
      const Y0 = M.Y0, x = (y) => c.x + ((y - Y0) / (LAST - Y0)) * c.w;
      // shade years that end a 5 or 10-year stretch above 4%, under the grid
      const hot = [...new Set([...rl(5).up, ...rl(10).up].map((w) => w.end))].sort((a, b) => a - b);
      runs(hot).split(", ").forEach((r) => {
        const [a, b] = r.split("–").map(Number), x0 = Math.max(c.x, x(a - 0.5)), x1 = Math.min(c.x + c.w, x((b || a) + 0.5));
        el(g, "rect", { x: x0, y: c.y, width: x1 - x0, height: c.h, fill: shade });
      });
      const yv = yAxis(g, c, -0.06, 0.12, 0.02, (v) => pct(v, 0), p, ls);
      // the book's publication, between 2002 and 2003
      const bx = x(B.year - 0.5);
      el(g, "line", { x1: bx, x2: bx, y1: c.y - 6, y2: c.y + c.h, stroke: p.muted, "stroke-width": 1.5, "stroke-dasharray": "4 4" });
      txt(g, bx - 8, c.y + ls, sq ? `Book, ${B.year}` : `Book published, ${B.year}`, { fill: p.ink, size: ls, anchor: "end" });
      for (let y = 1930; y <= LAST; y += sq ? 20 : 10) txt(g, x(y), c.y + c.h + ls + 8, String(y), { fill: p.muted, size: ls, anchor: "middle" });
      el(g, "line", { x1: c.x, x2: c.x + c.w, y1: yv(B.infl), y2: yv(B.infl), stroke: p.gold, "stroke-width": 2.5, "stroke-dasharray": "8 5" });
      [...RL].reverse().forEach((o) => el(g, "path", { d: path(o.ws.map((w) => [x(w.end), yv(w.v)])), fill: "none", stroke: col[o.n], "stroke-width": o.n >= 30 ? 3.5 : 2.5, "stroke-linejoin": "round" }));
      // end labels, top to bottom, nudged apart
      const labs = RL.map((o) => ({ y: yv(o.last.v) + 5, n: o.n, v: o.last.v })).sort((a, b) => a.y - b.y);
      labs.forEach((l, i) => { if (i && l.y - labs[i - 1].y < ls + 3) l.y = labs[i - 1].y + ls + 3; });
      labs.forEach((l) => txt(g, c.x + c.w + 10, l.y, `${l.n} yr ${pct(l.v)}`, { fill: col[l.n], size: ls, weight: 700 }));
      txt(g, c.x - 50, box.y + box.h, `Each point is one stretch, plotted at its last year. Forty years is the book’s saving example, $625 a month from age 30 to 70.`, { fill: p.muted, size: ls - 1 });
    },
    caption: () => `Ramsey's advice assumes prices rise 4% a year. Over short stretches that's cautious: no 10-year stretch has run above 4% since the one ending in ${rl(10).up[rl(10).up.length - 1].end}. Over long ones it often wasn't. Since 1926, ${rl(30).up.length} of ${rl(30).ws.length} thirty-year stretches and ${rl(40).up.length} of ${rl(40).ws.length} forty-year stretches ran above 4%, every one taking in 1974 to 1978. Forty years is the book's saving example, $625 a month from age 30 to 70. The latest 40 years, ${rl(40).last.start}–${rl(40).last.end}, ran ${pct(rl(40).last.v)} a year; the latest five, ${rl(5).last.start}–${rl(5).last.end}, ran ${pct(rl(5).last.v)}.`,
  };

  // ---------- 4. $10,000, average against compounded
  const tenK = {
    id: "ten-thousand", verdict: null, kicker: "Why the kind of average matters",
    title: "Same average, a quarter of the money",
    sub: () => `$10,000 in the S&P 500 from 1926 to 2002. Its years averaged ${pct(R.spBefore.avg)}. But losses hurt more than gains help, so the money really grew ${pct(R.spBefore.cagr)} a year.`,
    draw(g, box, p, sq) {
      const ls = sq ? 20 : 17, rows = [[`If it had grown a steady ${pct(R.spBefore.avg)} a year, the average`, R.tenK.atAvg, mix(p.bg, p.s1, 0.42)], [`What it actually became, ${pct(R.spBefore.cagr)} a year`, R.tenK.actual, p.s1]];
      const bh = sq ? 96 : 64, gap = sq ? 70 : 40, total = rows.length * (bh + ls * 1.8) + gap, top = box.y + Math.max(0, (box.h - total) / 2);
      const max = R.tenK.atAvg, bwMax = box.w;
      rows.forEach(([label, v, fill], k) => {
        const y = top + k * (bh + ls * 1.8 + gap);
        txt(g, box.x, y + ls, label, { fill: p.ink, size: ls, weight: 600 });
        const w = (v / max) * bwMax;
        el(g, "rect", { x: box.x, y: y + ls * 1.6, width: w, height: bh, rx: 6, fill });
        const big = sq ? 44 : 40, lab = "$" + (v / 1e6).toFixed(1) + " million";
        const lw = width(lab, big, 700, DISPLAY), inside = lw + 40 <= w;
        txt(g, inside ? box.x + w - 20 : box.x + w + 18, y + ls * 1.6 + bh / 2 + big * 0.35, lab, { fill: inside ? (k ? p.onFill : p.ink) : p.ink, size: big, weight: 700, family: DISPLAY, anchor: inside ? "end" : null });
      });
    },
    caption: () => `Two ways to average a return. $10,000 in the S&P 500 from 1926 to 2002: its yearly returns averaged ${pct(R.spBefore.avg)}, and at a steady ${pct(R.spBefore.avg)} it would have become ${mill(R.tenK.atAvg)}. It actually became ${mill(R.tenK.actual)}, because the ups and downs held its actual growth to ${pct(R.spBefore.cagr)} a year. A loss of 10% needs a gain of 11% just to get back.`,
  };

  // ---------- 7. perfect world: 8% runs out
  const timing = {
    id: "perfect-world", verdict: null, kicker: "Inside the 8%: the long run",
    title: `Even with exactly 12% every year, spending 8% runs out`,
    sub: () => `$40,000 a year from $500,000, raised 4% a year for inflation, in a world with exactly 12% returns every year. Paid monthly like a paycheck, the money runs out in year ${Tm.monthly.gone}. The most that keeps up is ${pct(Tm.safeRate, 2)}.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15;
      const cases = [[Tm.safe, p.s1, null, `${pct(Tm.safeRate, 2)} (${short(Tm.safe.first)}), paid monthly: keeps up`], [Tm.monthly, p.s2, null, `8% ($40,000), paid monthly`], [Tm.jan1, p.s3, "8 5", `8%, all taken on January 1`]];
      const ly = legend(g, cases.map(([, color, dash, label]) => ({ label, color, dash, line: true })), box.x, box.y + ls, p, ls, box.w);
      const c = { x: box.x + 62, y: ly + 24, w: box.w - 62 - (sq ? 10 : 40), h: 0 }; c.h = box.y + box.h - (ls * 2.4 + 12) - c.y;
      const yv = yAxis(g, c, 0, 6e5, 1e5, (v) => (v ? "$" + v / 1000 + "K" : "$0"), p, ls), N = 50, x = (y) => c.x + (y / N) * c.w;
      cases.forEach(([o, color, dash]) => {
        const last = Math.min(o.gone || N, N);
        el(g, "path", { d: path(o.real.slice(0, last + 1).map((v, y) => [x(y), yv(v)])), fill: "none", stroke: color, "stroke-width": 3.5, "stroke-dasharray": dash, "stroke-linejoin": "round" });
        if (o.gone) {
          el(g, "circle", { cx: x(o.gone), cy: yv(0), r: 6, fill: color, stroke: p.bg, "stroke-width": 2 });
          txt(g, x(o.gone), yv(0) - 14, `Year ${o.gone}`, { fill: p.ink, size: ls + 1, weight: 700, anchor: "middle" });
        }
      });
      for (let y = 0; y <= N; y += 10) txt(g, x(y), c.y + c.h + ls + 8, y ? `Year ${y}` : "Start", { fill: p.muted, size: ls, anchor: "middle" });
      txt(g, c.x - 62, c.y + c.h + ls * 2.4 + 10, "Balance after inflation. Keeping up means staying at $500,000.", { fill: p.muted, size: ls - 1 });
    },
    caption: () => `The book's math: earn 12%, spend 8%, and the 4% left over keeps up with 4% inflation. Even in a perfect world with exactly 12% every year, that only works if the whole year's growth arrives before you spend a dollar. Paid out monthly like a paycheck, $40,000 a year from $500,000, raised 4% a year, runs out in year ${Tm.monthly.gone}. Taken all on January 1, it runs out in year ${Tm.jan1.gone}. The most you can spend monthly and keep up is ${pct(Tm.safeRate, 2)}, about ${money(Tm.safe.first)} a year.`,
  };

  // ---------- breakouts of the perfect world: year one, where the safe percentage comes from, and timing
  const TM = Tm.TIMINGS, byKey = (k) => TM.find((t) => t.key === k), mon = byKey("month"), dec = byKey("dec"), jan = byKey("jan");
  const tStyle = (p) => ({ dec: [p.s1, null], month: [p.s2, null], jan: [p.gold, "10 6"] });

  const yearOne = {
    id: "year-one", verdict: null, kicker: "Inside the 8%: year one",
    title: "Year one: only a December 31 withdrawal keeps up",
    sub: () => `A $500,000 nest egg growing at a steady 12%, with a $40,000 budget for the first year. To raise the budget by 4% next year and keep up with inflation, the balance has to end the year at ${money(Tm.need)}. Every dollar taken out stops growing.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, st = tStyle(p), side = sq ? 0 : 360, listH = sq ? 4 * 46 + 8 : 0;
      const c = { x: box.x + 62, y: box.y + 10, w: box.w - 62 - side - (sq ? 0 : 30), h: box.h - listH - (ls + 22) - 10 - (sq ? 16 : 0) };
      const lo = 450000, hi = 570000, yv = yAxis(g, c, lo, hi, 30000, (v) => "$" + v / 1000 + "K", p, ls), x = (m) => c.x + (m / 12) * c.w;
      el(g, "line", { x1: c.x, x2: c.x + c.w, y1: yv(Tm.need), y2: yv(Tm.need), stroke: p.ink, "stroke-width": 2.5, "stroke-dasharray": "9 6" });
      txt(g, c.x + 8, yv(Tm.need) - 10, `Needed: ${money(Tm.need)}`, { fill: p.ink, size: ls, weight: 700 });
      [...TM].reverse().forEach((t) => {
        const [col, dash] = st[t.key];
        el(g, "path", { d: path(t.path.map(([m, v]) => [x(m), yv(v)])), fill: "none", stroke: col, "stroke-width": t.key === "dec" ? 4.5 : 3.5, "stroke-dasharray": dash, "stroke-linejoin": "round" });
        el(g, "circle", { cx: x(12), cy: yv(t.end1), r: 6, fill: col, stroke: p.bg, "stroke-width": 2 });
      });
      txt(g, x(12) - 18, yv(dec.before) - 4, `${money(dec.before)}, then $40,000 out`, { fill: p.ink, size: ls, anchor: "end" });
      ["Jan 1", "Apr 1", "Jul 1", "Oct 1", "Dec 31"].forEach((s, k) => txt(g, x([0, 3, 6, 9, 12][k]), c.y + c.h + ls + 8, s, { fill: p.muted, size: ls, anchor: k === 4 ? "end" : "middle" }));
      // the list: where each way of spending ends the year
      const lx = sq ? box.x : c.x + c.w + 40, lw = sq ? box.w : side - 10, rh = sq ? 46 : (c.h + 10) / 4, ly = sq ? c.y + c.h + ls + 34 : c.y;
      TM.forEach((t, k) => {
        const [col, dash] = st[t.key], y = ly + k * rh, cy = y + rh / 2, ok = Tm.need - t.end1 < 1;
        el(g, "line", { x1: lx, x2: lx + lw, y1: y, y2: y, stroke: p.line });
        el(g, "line", { x1: lx, x2: lx + 28, y1: cy, y2: cy, stroke: col, "stroke-width": 4, "stroke-dasharray": dash });
        txt(g, lx + 40, cy + 6, t.name, { fill: p.ink, size: ls + 2, weight: 700 });
        const right = ok ? "on target" : `${money(Tm.need - t.end1)} short`;
        txt(g, lx + lw, cy - (sq ? -6 : 2), sq ? `${money(t.end1)} · ${right}` : money(t.end1), { fill: p.ink, size: sq ? ls + 1 : 22, weight: 700, family: sq ? BODY : DISPLAY, anchor: "end" });
        if (!sq) txt(g, lx + lw, cy + 20, right, { fill: ok ? p.good : p.bad, size: ls, weight: 700, anchor: "end" });
      });
    },
    caption: () => `Just year one of the book's advice. Start with $500,000 at a steady 12% and take out $40,000, the book's 8%. To raise the check 4% next year and keep up, you need ${money(Tm.need)} at the end of the year. Taking it all on December 31, after the growth, gets exactly there. Monthly ends at ${money(mon.end1)}, ${money(Tm.need - mon.end1)} short. All on January 1 ends at ${money(jan.end1)}, ${money(Tm.need - jan.end1)} short. The gap is small, but it repeats and grows every year.`,
  };

  const missAvg = Tm.months.reduce((a, b) => a + b, 0) / 12;
  const factor = {
    id: "missed-growth", verdict: null, kicker: "Inside the 8%: where 7.52% comes from",
    title: "Monthly checks leave before the year’s growth arrives",
    sub: () => `At 12% a year, money grows ${pct(Tm.m12, 2)} a month. The January check would have grown ${pct(Tm.months[0], 0)} by December if it had stayed invested; the December check, ${pct(Tm.months[11], 2)}. On average, each one misses ${pct(missAvg, 2)}.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], foot = sq ? 96 : 56;
      const c = { x: box.x + 50, y: box.y + 16, w: box.w - 50 - (sq ? 0 : 150), h: box.h - 16 - foot - (ls + 14) };
      const yv = yAxis(g, c, 0, 0.14, 0.02, (v) => pct(v, 0), p, ls), slot = c.w / 12, bw = slot * 0.62;
      Tm.months.forEach((v, k) => {
        const x0 = c.x + k * slot + (slot - bw) / 2;
        el(g, "path", { d: barPath(x0, yv(0), bw, yv(v), 3), fill: p.s1 });
        const t = txt(g, x0 + bw / 2, yv(v) - 8, pct(v, 1), { fill: p.ink, size: ls - (sq ? 3 : 1), weight: 700, anchor: "middle" });
        t.setAttribute("stroke", p.bg); t.setAttribute("stroke-width", 4); t.setAttribute("paint-order", "stroke");
        txt(g, x0 + bw / 2, c.y + c.h + ls + 8, sq ? MON[k][0] : MON[k], { fill: p.muted, size: ls, anchor: "middle" });
      });
      el(g, "line", { x1: c.x, x2: c.x + c.w + (sq ? 0 : 8), y1: yv(missAvg), y2: yv(missAvg), stroke: p.gold, "stroke-width": 3, "stroke-dasharray": "10 6" });
      if (sq) txt(g, c.x + c.w, yv(missAvg) - 10, `Average: ${pct(missAvg, 2)}`, { fill: p.ink, size: ls + 1, weight: 700, anchor: "end" });
      else { txt(g, c.x + c.w + 16, yv(missAvg) - 4, "Average", { fill: p.ink, size: ls + 2, weight: 700 }); txt(g, c.x + c.w + 16, yv(missAvg) + 20, pct(missAvg, 2), { fill: p.ink, size: ls + 2 }); }
      const fy = c.y + c.h + ls * 2 + 24;
      para(g, `So $40,000 paid as twelve checks of ${money(B.first / 12)} costs the balance as much as ${money(B.first * Tm.FAC)} paid on December 31. The most you can spend and keep up: 8% ÷ ${Tm.FAC.toFixed(4)} = ${pct(Tm.safeRate, 2)}.`, c.x - 50, fy, box.w, { size: sq ? 21 : 18, weight: 700, fill: p.ink, lh: 1.35 });
    },
    caption: () => `Where 7.52% comes from. At a steady 12% a year, money grows ${pct(Tm.m12, 2)} a month. A ${money(B.first / 12)} check paid on January 1 would have grown ${pct(Tm.months[0], 0)} by year end if it had stayed invested; December's check only ${pct(Tm.months[11], 2)}. On average each check misses ${pct(missAvg, 2)}, so $40,000 a year paid monthly costs the balance as much as ${money(B.first * Tm.FAC)} paid at year end. 8% ÷ ${Tm.FAC.toFixed(4)} = ${pct(Tm.safeRate, 2)}, about ${money(Tm.safeRate * B.start)} a year from $500,000.`,
  };

  const whenCard = {
    id: "when-you-spend", verdict: null, kicker: "Inside the 8%: timing",
    title: "12% − 4% = 8% works only if you spend on December 31",
    sub: () => `With a steady 12% return and 4% inflation every year, the book’s arithmetic holds only when the whole year’s growth arrives before any money leaves. The earlier in the year you take it, the less you can spend and still keep up.`,
    draw(g, box, p, sq) {
      const ls = sq ? 18 : 16, st = tStyle(p), head = ls + 16, rh = (box.h - head) / TM.length;
      const nameW = sq ? 230 : 250, statusW = sq ? 0 : 250, bx0 = box.x + nameW, bwMax = box.w - nameW - statusW - (sq ? 0 : 30);
      const xv = (v) => bx0 + (v / 0.08) * bwMax;
      txt(g, bx0, box.y + ls, "Most you can spend and keep up", { fill: p.muted, size: ls - 1, weight: 700 });
      if (!sq) txt(g, box.x + box.w, box.y + ls, "The book’s 8% lasts", { fill: p.muted, size: ls - 1, weight: 700, anchor: "end" });
      TM.forEach((t, k) => {
        const y = box.y + head + k * rh, cy = y + rh / 2, bh = Math.min(sq ? 52 : 40, rh * 0.5), [col] = st[t.key];
        txt(g, box.x, cy - (sq ? 10 : 4), t.name, { fill: p.ink, size: ls + 1, weight: 700 });
        txt(g, box.x, cy + ls + (sq ? 0 : 4), t.key === "dec" ? "after the growth" : t.key === "jan" ? "before any growth" : `${t.times.length} payments`, { fill: p.muted, size: ls - 1 });
        el(g, "rect", { x: bx0, y: cy - bh / 2 - (sq ? 10 : 0), width: xv(t.safeRate) - bx0, height: bh, rx: 4, fill: col });
        txt(g, xv(t.safeRate) - 12, cy - (sq ? 10 : 0) + (ls + 6) * 0.36, pct(t.safeRate, 2), { fill: t.key === "jan" ? p.ink : p.onFill, size: ls + 6, weight: 700, family: DISPLAY, anchor: "end" });
        const last = t.gone ? `Runs out in year ${t.gone}` : "Keeps up for good";
        if (sq) txt(g, bx0, cy + bh / 2 + ls + 2, `${money(t.safeRate * B.start)} a year. The 8%: ${last.toLowerCase()}.`, { fill: t.gone ? p.bad : p.good, size: ls - 1, weight: 700 });
        else {
          txt(g, xv(0.08) + 14, cy + 6, money(t.safeRate * B.start), { fill: p.muted, size: ls });
          txt(g, box.x + box.w, cy + 7, last, { fill: t.gone ? p.bad : p.good, size: ls + 1, weight: 700, anchor: "end" });
        }
      });
      el(g, "line", { x1: xv(0.08), x2: xv(0.08), y1: box.y + head - 6, y2: box.y + box.h, stroke: p.ink, "stroke-width": 2, "stroke-dasharray": "6 5" });
    },
    caption: () => `With a steady 12% return and 4% inflation every year, the book's 12% − 4% = 8% is exactly right if you take the whole year's spending on December 31, after the growth: $500,000 grows to $560,000, $40,000 comes out, and $520,000 is 4% more than you started with. Take it earlier and it falls short. ${TM.filter((t) => t.gone).map((t) => `${t.name}: the most that keeps up is ${pct(t.safeRate, 2)}, and 8% runs out in year ${t.gone}`).join(". ")}.`,
  };

  // ---------- the three breakouts stacked into one tall picture (portrait only; each section is the wide card's own chart)
  const insideAll = {
    id: "inside-the-8", verdict: null, kicker: "Inside the 8%, step by step",
    title: "Why 12% − 4% = 8% falls short when you’re paid monthly",
    sub: () => `A perfect world: exactly 12% returns and 4% inflation every year. Start with a $500,000 nest egg and a $40,000 budget for the first year, paid monthly like a paycheck and raised 4% each year to keep up with inflation.`,
    sections: [
      { card: yearOne, h: 400, sub: () => `To raise the budget by 4% next year and keep up with inflation, the balance has to end year one at ${money(Tm.need)} after the $40,000 comes out. Every dollar taken out stops growing.` },
      { card: factor, h: 380, sub: factor.sub },
      { card: whenCard, h: 330, sub: () => `The book’s arithmetic holds only when the whole year’s growth arrives before any money leaves. The earlier in the year you take it, the less you can spend and still keep up.` },
    ],
    caption: () => `Why the book's 12% − 4% = 8% falls short when retirement is paid monthly, even in a perfect world with exactly 12% returns and 4% inflation every year. Start with a $500,000 nest egg and a $40,000 budget for the first year, raised 4% a year.\n\n` +
      `1. Year one: to keep up with inflation, the balance has to end the year at ${money(Tm.need)} after the $40,000 budget comes out. Taken all on December 31, it gets exactly there. Paid monthly, it ends at ${money(mon.end1)}, ${money(Tm.need - mon.end1)} short.\n\n` +
      `2. Each monthly check leaves before the year's growth arrives and misses ${pct(missAvg, 2)} on average. So $40,000 paid monthly costs the balance as much as ${money(B.first * Tm.FAC)} paid on December 31. The most you can spend and keep up: 8% ÷ ${Tm.FAC.toFixed(4)} = ${pct(Tm.safeRate, 2)}.\n\n` +
      `3. Paid monthly, the book's 8% runs out in year ${mon.gone}. Taken all on January 1, it runs out in year ${jan.gone}.`,
  };

  const LIST = [inflation, stretches, tenK, timing, yearOne, factor, whenCard, insideAll];
  window.CARDS = { list: LIST, render, PAL };
})();
