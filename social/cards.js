// The cards: each one an SVG picture sized for a post, with a caption. Every number comes from MODELS (models.js).
(function () {
  "use strict";
  const M = window.MODELS, B = M.BOOK, LAST = M.LAST;
  const NS = "http://www.w3.org/2000/svg";

  // ---------- colors: Bluebonnet, written out so an exported picture needs no stylesheet.
  // Series fills in dark are the flowers a step down (as on the half-wrong page); verdict colors are Bluebonnet's status tokens.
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
  const SOURCE = `S&P 500 and inflation: Shiller, Damodaran (NYU). Funds: yearly returns after costs. Through ${LAST}.`;

  // ---------- 1. scorecard
  const I = M.inflation, R = M.returns, Tm = M.timing, S = M.sequence, RW = M.real, SV = M.saving;
  const scorecard = {
    id: "scorecard", verdict: null, kicker: "The Total Money Makeover, checked against history",
    title: "Ramsey’s retirement advice in four numbers, checked against 100 years of markets",
    sub: () => `The book says you earn 12%, prices rise 4%, so you can spend 8% a year and still get a raise every year. Here is how each held up.`,
    rows: () => [
      ["4%", "Prices rise 4% a year", "good", `Prices rose ${pct(I.before)} a year before the book and ${pct(I.since)} since.`],
      ["12%", "Stocks earn 12% a year", "mixed", `The S&P 500 averaged ${pct(R.spBefore.avg, 0)}, but money in it grew ${pct(R.spBefore.cagr)} a year before the book and ${pct(R.spSince.cagr)} since.`],
      ["8%", "You can spend 8% a year", "bad", `Even with exactly 12% every year, 8% paid monthly runs out in year ${Tm.monthly.gone}.`],
      ["Raise", "Your income keeps up for life", "bad", `${RW.sp30t.out} of ${RW.sp30t.n} real 30-year retirements on the S&P 500 ran out of money.`],
    ],
    draw(g, box, p, sq) {
      const rows = this.rows(), cols = sq ? 1 : 2, gap = sq ? 16 : 18, cw = (box.w - gap * (cols - 1)) / cols, rh = (box.h - gap * (Math.ceil(rows.length / cols) - 1)) / Math.ceil(rows.length / cols);
      rows.forEach(([big, claim, v, found], k) => {
        const x = box.x + (k % cols) * (cw + gap), y = box.y + Math.floor(k / cols) * (rh + gap);
        el(g, "rect", { x, y, width: cw, height: rh, rx: 12, fill: p[v + "Soft"] });
        el(g, "rect", { x, y, width: 6, height: rh, fill: p[v] });
        const bs = sq ? 46 : 38, bw = sq ? 150 : 118;
        txt(g, x + 24, y + rh / 2 + bs * 0.35, big, { fill: p.ink, size: big.length > 3 ? bs * 0.72 : bs, weight: 700, family: DISPLAY });
        const tx = x + 24 + bw, tw = cw - bw - 44, ts = sq ? 22 : 18;
        const lines = wrap(found, ts - 2, tw), th = ts * 1.5 + lines.length * (ts - 2) * 1.32;
        let ty = y + (rh - th) / 2;
        const [icon, label] = VERDICT[v];
        txt(g, tx, ty + ts * 0.85, claim, { fill: p.ink, size: ts, weight: 700 });
        txt(g, tx + width(claim, ts, 700) + 12, ty + ts * 0.85, `${icon} ${label}`, { fill: p[v], size: ts - 3, weight: 700 });
        para(g, found, tx, ty + ts * 1.5, tw, { size: ts - 2, fill: p.muted, lh: 1.32 });
      });
    },
    caption: () => `Ramsey's retirement advice in The Total Money Makeover rests on four numbers: stocks earn 12%, prices rise 4%, so you can spend 8% a year and still get a raise every year. Checked against the record:\n\n` +
      `4% inflation: holds up. Prices rose ${pct(I.before)} a year before the book (1926–2002) and ${pct(I.since)} since.\n` +
      `12% returns: half right. The S&P 500's years averaged about 12%, but money in it grew ${pct(R.spBefore.cagr)} a year before the book and ${pct(R.spSince.cagr)} since.\n` +
      `Spending 8%: falls short. With exactly 12% every year, 8% paid out monthly runs out in year ${Tm.monthly.gone}.\n` +
      `A raise every year: falls short. ${RW.sp30t.out} of ${RW.sp30t.n} real 30-year retirements on the S&P 500 since 1926 ran out of money.`,
  };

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

  // ---------- 3. 12%: simple average against compounded
  const twelve = {
    id: "twelve-two-ways", verdict: "mixed",
    title: "Stocks averaged about 12%. Money in them grew slower.",
    sub: () => `Add up each year’s return and divide, and you get close to the book’s 12%. The rate a balance actually grew at, compounded, was lower in all four periods, and short of 12% in three.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, soft = mix(p.bg, p.s1, 0.42);
      const ly = legend(g, [{ label: "Simple average of the years", color: soft }, { label: "Compounded: what the money grew at", color: p.s1 }], box.x, box.y + ls, p, ls, box.w);
      const groups = [["S&P 500", "1926–2002", R.spBefore], ["S&P 500", `2003–${LAST}`, R.spSince], ["Ramsey’s four funds", `${M.FROM}–2002`, R.fourBefore], ["Ramsey’s four funds", `2003–${LAST}`, R.fourSince]];
      const c = { x: box.x + 50, y: ly + 30, w: box.w - 50 - (sq ? 0 : 120), h: 0 }; c.h = box.y + box.h - (ls * 2.8 + 12) - c.y;
      const yv = yAxis(g, c, 0, 0.16, 0.04, (v) => pct(v, 0), p, ls);
      el(g, "line", { x1: c.x, x2: c.x + c.w + (sq ? 0 : 8), y1: yv(B.ret), y2: yv(B.ret), stroke: p.ink, "stroke-width": 2, "stroke-dasharray": "8 5" });
      if (sq) txt(g, c.x + 8, yv(B.ret) - 10, "Ramsey’s 12%", { fill: p.ink, size: ls, weight: 700 });
      else txt(g, c.x + c.w + 14, yv(B.ret) + 5, "Ramsey’s 12%", { fill: p.ink, size: ls, weight: 700 });
      const gw = c.w / groups.length, bw = Math.min(sq ? 74 : 90, gw * 0.32), vs = sq ? 22 : 20;
      groups.forEach(([name, yrs, o], k) => {
        const cx = c.x + gw * (k + 0.5);
        [[o.avg, soft, p.ink], [o.cagr, p.s1, p.onFill]].forEach(([v, fill, ink], j) => {
          const x0 = cx - bw - 4 + j * (bw + 8);
          el(g, "path", { d: barPath(x0, yv(0), bw, yv(v), 4), fill });
          txt(g, x0 + bw / 2, yv(v) + vs + 8, pct(v), { fill: ink, size: vs, weight: 700, anchor: "middle" });
        });
        txt(g, cx, c.y + c.h + ls + 8, name, { fill: p.ink, size: ls, weight: 700, anchor: "middle" });
        txt(g, cx, c.y + c.h + ls * 2.3 + 8, yrs, { fill: p.muted, size: ls, anchor: "middle" });
      });
    },
    caption: () => `"12% on your money on average" is true as a simple average: the S&P 500's yearly returns averaged ${pct(R.spBefore.avg)} from 1926 to 2002 and ${pct(R.spSince.avg)} since. But a balance grows at the compounded rate, which was ${pct(R.spBefore.cagr)} and ${pct(R.spSince.cagr)}. Ramsey's four American Funds compounded ${pct(R.fourBefore.cagr)} a year from ${M.FROM} to 2002 and ${pct(R.fourSince.cagr)} since the book.`,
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

  // ---------- 5. every 30-year stretch
  const thirty = {
    id: "thirty-year-stretches", verdict: "mixed",
    title: "Few 30-year stretches actually grew 12% a year",
    sub: () => `Of ${R.sp30.length} thirty-year stretches of the S&P 500 since 1926, ${R.sp30hits} grew 12% a year or more, and none of those ending after 2009. Ramsey’s four funds did it in ${R.four30hits} of ${R.four30.length}.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15;
      const ly = legend(g, [{ label: "S&P 500 index", color: p.s1, line: true }, { label: "Ramsey’s four funds", color: p.s2, line: true }, { label: "VFINX, an S&P 500 fund", color: p.s3, line: true, dash: "6 4" }], box.x, box.y + ls, p, ls, box.w);
      const c = { x: box.x + 50, y: ly + 24, w: box.w - 50 - (sq ? 0 : 150), h: 0 }; c.h = box.y + box.h - (ls * 2 + 14) - c.y;
      const lo = 0.06, hi = 0.16, yv = yAxis(g, c, lo, hi, 0.02, (v) => pct(v, 0), p, ls);
      const X0 = M.Y0 + 29, x = (y) => c.x + ((y - X0) / (LAST - X0)) * c.w;
      el(g, "rect", { x: c.x, y: yv(hi), width: c.w, height: yv(B.ret) - yv(hi), fill: mix(p.bg, p.s1, 0.08) });
      el(g, "line", { x1: c.x, x2: c.x + c.w, y1: yv(B.ret), y2: yv(B.ret), stroke: p.ink, "stroke-width": 2, "stroke-dasharray": "8 5" });
      txt(g, x(1975), yv(B.ret) - 10, "Ramsey’s 12%", { fill: p.ink, size: ls, weight: 700 });
      [[R.sp30, p.s1, null, 3], [R.vf30, p.s3, "6 4", 2.5], [R.four30, p.s2, null, 3.5]].forEach(([list, color, dash, sw]) => {
        el(g, "path", { d: path(list.map((o) => [x(o.b), yv(o.cagr)])), fill: "none", stroke: color, "stroke-width": sw, "stroke-dasharray": dash, "stroke-linejoin": "round" });
        list.filter((o) => o.cagr >= B.ret).forEach((o) => el(g, "circle", { cx: x(o.b), cy: yv(o.cagr), r: 3.5, fill: color }));
      });
      for (let y = 1960; y <= LAST; y += sq ? 20 : 10) txt(g, x(y), c.y + c.h + ls + 8, String(y), { fill: p.muted, size: ls, anchor: "middle" });
      txt(g, c.x, c.y + c.h + ls * 2.4 + 10, "Each point is a 30-year stretch, placed at its **last year**. Dots reached 12%.", { fill: p.muted, size: ls - 1, strong: p.ink });
      if (!sq) {
        const n = (k, of, label, color, yy) => { txt(g, c.x + c.w + 18, yy, `${k} of ${of}`, { fill: color, size: 28, weight: 700, family: DISPLAY }); txt(g, c.x + c.w + 18, yy + 20, label, { fill: p.muted, size: 14 }); };
        n(R.sp30hits, R.sp30.length, "S&P 500, since 1926", p.s1, c.y + 30);
        n(R.four30hits, R.four30.length, `four funds, since ${M.FROM}`, p.s2, c.y + 100);
        n(R.vf30hits, R.vf30.length, `VFINX, since ${M.FROM}`, p.s3, c.y + 170);
      }
    },
    caption: () => `For the book's advice to work, money has to actually grow 12% a year. Of the ${R.sp30.length} thirty-year stretches of the S&P 500 since 1926, ${R.sp30hits} did, and none that ended after 2009. Ramsey's four American Funds did it in ${R.four30hits} of ${R.four30.length} stretches since ${M.FROM}; Vanguard's S&P 500 index fund in ${R.vf30hits} of ${R.vf30.length}.`,
  };

  // ---------- 6. saving $625 a month
  const four = SV.four, fLo = Math.min(...four.map((o) => o.B)), fHi = Math.max(...four.map((o) => o.B)), rLo = Math.min(...four.map((o) => o.real)), rHi = Math.max(...four.map((o) => o.real));
  const saving = {
    id: "saving", verdict: "mixed", verdictLabel: "Half wrong, as the book allows",
    title: "Saving $625 a month never grew to the book’s $7.6 million",
    sub: () => `The book says $625 a month from age 30 to 70 grows to ${money(B.sum)}, then asks, “What if I’m half wrong?” In Ramsey’s four funds, $300,000 of deposits became ${short(fLo)} to ${short(fHi)}.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, soft = mix(p.bg, p.s1, 0.42);
      const ly = legend(g, [{ label: "Dollars at the end", color: p.s1 }, { label: "After inflation, in dollars of the **first year** saving", color: soft }], box.x, box.y + ls, p, ls, box.w);
      const R_ = sq ? 150 : 170;
      const c = { x: box.x + 56, y: ly + 24, w: box.w - 56 - R_, h: 0 }; c.h = box.y + box.h - (ls * 2.4 + 12) - c.y;
      const yv = yAxis(g, c, 0, 8e6, 2e6, (v) => (v ? "$" + v / 1e6 + "M" : "$0"), p, ls);
      const gw = c.w / four.length, bw = Math.min(46, gw * 0.34);
      four.forEach((o, k) => {
        const cx = c.x + gw * (k + 0.5);
        el(g, "path", { d: barPath(cx - bw - 2, yv(0), bw, yv(o.B), 4), fill: p.s1 });
        el(g, "path", { d: barPath(cx + 2, yv(0), bw, yv(o.real), 4), fill: soft });
        txt(g, cx - bw / 2 - 2, yv(o.B) - 8, short(o.B), { fill: p.ink, size: ls - 1, weight: 700, anchor: "middle" });
        txt(g, cx + bw / 2 + 2, yv(o.real) - 8, short(o.real), { fill: p.muted, size: ls - 1, weight: 600, anchor: "middle" });
        txt(g, cx, c.y + c.h + ls + 8, `${o.st}–${o.end}`, { fill: p.muted, size: ls - (sq ? 1 : 0), anchor: "middle" });
      });
      txt(g, c.x, c.y + c.h + ls * 2.4 + 10, "Each pair is one saver: **first year–last year** of saving, Ramsey’s four funds", { fill: p.muted, size: ls - 1, strong: p.ink });
      [[B.sum, "The book: $7.59M", 2.5, null, p.ink], [SV.half, "“Half wrong”: $4M", 1.8, "8 5", p.ink], [SV.sixth, "“Six times wrong”: $1.26M", 1.8, "8 5", p.muted]].forEach(([v, label, sw, dash, col]) => {
        el(g, "line", { x1: c.x, x2: c.x + c.w + 8, y1: yv(v), y2: yv(v), stroke: col, "stroke-width": sw, "stroke-dasharray": dash });
        const [name, amt] = label.split(": ");
        txt(g, c.x + c.w + 14, yv(v) - 2, name, { fill: col, size: ls, weight: 700 });
        txt(g, c.x + c.w + 14, yv(v) + ls + 2, amt, { fill: col, size: ls });
      });
    },
    caption: () => `The Total Money Makeover says $625 a month in Roth IRAs from age 30 to 70 becomes ${money(B.sum)}, then asks, "What if I'm half wrong?" Run through every 40-year stretch of Ramsey's four American Funds (saving from ${M.FROM}–${LAST - B.years + 1}), $300,000 of deposits became ${mill(fLo, 2)} to ${mill(fHi, 2)}. ${four.filter((o) => o.B >= SV.half).length} of ${four.length} reached the "half wrong" $4 million; none reached $7.6 million. After inflation, in the money of the year saving began, that was ${mill(rLo, 2)} to ${mill(rHi, 2)}. Even a perfectly steady 12% a year makes ${mill(SV.steady, 1)}. Still far better than not saving.`,
  };

  // ---------- 7. perfect world: 8% runs out
  const timing = {
    id: "perfect-world", verdict: "bad",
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

  // ---------- 8–11. breakouts of the perfect world: what it takes to work, and where the safe percentage comes from
  const TM = Tm.TIMINGS, tk = Tm.takes, byKey = (k) => TM.find((t) => t.key === k), mon = byKey("month"), dec = byKey("dec"), jan = byKey("jan");
  const tStyle = (p) => ({ dec: [p.s1, null], month: [p.s2, null], quarter: [p.s3, "3 6"], jan: [p.gold, "10 6"] });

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
    caption: () => `Where 7.52% comes from. At a steady 12% a year, money grows ${pct(Tm.m12, 2)} a month. A ${money(B.first / 12)} check paid on January 1 would have grown ${pct(Tm.months[0], 0)} by year end if it had stayed invested; December's check only ${pct(Tm.months[11], 2)}. On average each check misses ${pct(missAvg, 2)}, so $40,000 a year paid monthly costs the balance as much as ${money(B.first * Tm.FAC)} paid at year end. 8% ÷ ${Tm.FAC.toFixed(4)} = ${pct(Tm.safeRate, 2)}, about ${money(tk.spend)} a year from $500,000.`,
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

  const takesCard = {
    id: "what-it-takes", verdict: null, kicker: "Inside the 8%: what it would take",
    title: "To take monthly checks out of a $40,000 a year budget and keep up, change one thing",
    sub: () => `Still a perfect world: exactly 12% returns and 4% inflation every year, $40,000 the first year, paid monthly. Any one of these, by itself, is just enough.`,
    draw(g, box, p, sq) {
      const ls = sq ? 19 : 16, items = [
        ["Spend less", money(tk.spend), `a year instead of $40,000: ${pct(Tm.safeRate, 2)} of $500,000.`, p.s1],
        ["Start with more", money(tk.start), `instead of $500,000, to take $40,000 a year.`, p.s1],
        ["Earn more", pct(tk.ret, 2), `a year instead of 12%, about half a point more, every single year.`, p.s1],
        ["Raise the check less", pct(tk.raise, 2), `a year instead of 4%. It lasts, but by year 30 the check buys ${pct(1 - tk.behind30, 0)} less than year one’s.`, p.gold],
      ];
      const cols = 2, gap = sq ? 18 : 16, rows = 2, cw = (box.w - gap) / cols, rh = (box.h - gap) / rows;
      items.forEach(([head, big, rest, col], k) => {
        const x = box.x + (k % cols) * (cw + gap), y = box.y + Math.floor(k / cols) * (rh + gap);
        el(g, "rect", { x, y, width: cw, height: rh, rx: 12, fill: mix(p.bg, col, 0.1) });
        el(g, "rect", { x, y, width: 6, height: rh, fill: col });
        txt(g, x + 26, y + ls + 18, head, { fill: p.ink, size: ls + 1, weight: 700 });
        txt(g, x + 26, y + ls + 18 + (sq ? 58 : 48), big, { fill: p.ink, size: sq ? 54 : 42, weight: 700, family: DISPLAY });
        para(g, rest, x + 26, y + ls + 18 + (sq ? 76 : 62), cw - 48, { size: ls - 1, fill: p.muted, lh: 1.35 });
      });
    },
    caption: () => `What would it take for the book's $40,000 a year from $500,000, paid monthly, to keep up with 4% inflation, even with exactly 12% every year? Any one of these: spend ${money(tk.spend)} a year instead of $40,000 (${pct(Tm.safeRate, 2)}); start with ${money(tk.start)}; earn ${pct(tk.ret, 2)} a year instead of 12%; or raise the check ${pct(tk.raise, 2)} a year instead of 4%, which lasts but lets the income fall behind prices, ${pct(1 - tk.behind30, 0)} less buying power by year 30.`,
  };

  // ---------- 12. same years, different order
  const gap = S.goodOut[5] - S.badOut[5];
  const sequence = {
    id: "sequence", verdict: null, kicker: "Sequence of returns",
    title: `Same five years, different order, ${money(gap)} apart`,
    sub: () => `The book’s $500,000, taking out $40,000 a year as even monthly checks of ${money(S.draw / 12)}, over five made-up years that average 12%: +40%, +25%, +10%, 0% and −15%. With no money taken out, both orders end at ${money(S.goodNone[5])}. Inflation is left out: the checks stay the same every year.`,
    draw(g, box, p, sq) {
      // solid: $40,000 a year coming out. Dashed and muted: the same years with nothing taken out.
      const ls = sq ? 17 : 15, lines = [[S.goodOut, S.good, p.s1, null, "Good years first"], [S.badOut, S.bad, p.s2, null, "Bad years first"]];
      const ghost = [[S.goodNone, mix(p.bg, p.s1, 0.45), "Good first, nothing taken out"], [S.badNone, mix(p.bg, p.s2, 0.45), "Bad first, nothing taken out"]];
      const ly = legend(g, [...lines.map(([, , color, , label]) => ({ label, color, line: true })), ...ghost.map(([, color, label]) => ({ label, color, line: true, dash: "7 5" }))], box.x, box.y + ls, p, ls, box.w);
      const c = { x: box.x + 62, y: ly + 30, w: box.w - 62 - (sq ? 150 : 210), h: 0 }; c.h = box.y + box.h - (ls + 16) - c.y;
      const max = Math.max(...S.goodOut, ...S.badOut, ...S.goodNone, ...S.badNone), step = niceStep(max, 4), hi = Math.ceil(max / step) * step;
      const yv = yAxis(g, c, 0, hi, step, (v) => (v ? short(v) : "$0"), p, ls), x = (y) => c.x + (y / 5) * c.w;
      el(g, "line", { x1: c.x, x2: c.x + c.w, y1: yv(B.start), y2: yv(B.start), stroke: p.muted, "stroke-width": 1.5, "stroke-dasharray": "2 4" });
      txt(g, x(2.5), yv(B.start) - 10, `${money(B.start)} at the start`, { fill: p.muted, size: ls, anchor: "middle" });
      ghost.forEach(([bal, color]) => el(g, "path", { d: path(bal.map((v, y) => [x(y), yv(v)])), fill: "none", stroke: color, "stroke-width": 2.5, "stroke-dasharray": "7 5", "stroke-linejoin": "round" }));
      txt(g, x(5) + 36, yv(S.goodNone[5]) + 2, money(S.goodNone[5]), { fill: p.muted, size: sq ? 22 : 20, weight: 700, family: DISPLAY });
      txt(g, x(5) + 36, yv(S.goodNone[5]) - (sq ? 24 : 22), sq ? "Nothing out, both" : "Nothing out, either order", { fill: p.muted, size: ls });
      lines.forEach(([bal, r, color, dash, label], k) => {
        el(g, "path", { d: path(bal.map((v, y) => [x(y), yv(v)])), fill: "none", stroke: color, "stroke-width": 3.5, "stroke-dasharray": dash, "stroke-linejoin": "round" });
        bal.forEach((v, y) => {
          el(g, "circle", { cx: x(y), cy: yv(v), r: 6, fill: color, stroke: p.bg, "stroke-width": 2 });
          if (y) txt(g, x(y), yv(v) + (k ? ls + 14 : -14), spct(r[y - 1]), { fill: color, size: ls, weight: 700, anchor: "middle" });
        });
        // the upper line's label stacks upward, the lower one's downward, so the two never meet
        const vy = k ? yv(bal[5]) + 22 : yv(bal[5]) - 4, ny = k ? vy + ls + 6 : vy - (sq ? 28 : 26);
        txt(g, x(5) + 36, vy, money(bal[5]), { fill: p.ink, size: sq ? 26 : 24, weight: 700, family: DISPLAY });
        txt(g, x(5) + 36, ny, label, { fill: p.muted, size: ls });
      });
      for (let y = 0; y <= 5; y++) txt(g, x(y), c.y + c.h + ls + 8, y ? `End of year ${y}` : "Start", { fill: p.muted, size: ls, anchor: "middle" });
    },
    caption: () => `Same years, different order. Start with the book's $500,000 and take out $40,000 a year, its 8%, as even monthly checks of ${money(S.draw / 12)}. Run it through five made-up years that average 12%: +40%, +25%, +10%, 0%, −15%. Good years first ends at ${money(S.goodOut[5])}, more than it started with. The same years backward end at ${money(S.badOut[5])}, ${money(gap)} less and below the start, after taking out the same $200,000. With nothing taken out, both end at ${money(S.goodNone[5])}. Inflation is left out: the checks stay the same every year. Retirees can't pick their order, and the book's math treats 12% as if it came every year.`,
  };

  // ---------- 13. real retirees, every 30-year retirement on the S&P 500 begun 1926–2010
  // Finished ones (begun through 1996) are solid. Ones still underway at the end of the data are solid red if the money
  // already ran out, and outlined if it hasn't yet: blue if keeping up so far, pale red if behind so far.
  const spShown = RW.sp30.filter((o) => o.st <= RW.openTo), t = RW.sp30t, ft = RW.four30t, op = RW.sp30open;
  const lastDone = Math.max(...spShown.filter((o) => !o.partial).map((o) => o.st));
  const realCard = {
    id: "real-retirements", verdict: "bad",
    title: `Half of real 30-year retirements ran out of money`,
    sub: () => `Each square is someone who retired with $500,000 in the S&P 500, spending $40,000 the first year, raised each year by actual inflation. Of ${t.n} who retired 1926–${lastDone}, ${t.out} ran out. Of ${op.open} who retired ${lastDone + 1}–${RW.openTo}, ${op.openOut} already have.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, shr = mix(p.bg, p.s2, 0.38), col = { kept: p.s1, shrank: shr, out: p.s2 }, ink = { kept: p.onFill, shrank: p.ink, out: p.onFill };
      const decades = [];
      for (let d = 1920; d <= RW.openTo; d += 10) decades.push(d);
      const side = sq ? 0 : 330, lw = 64, head = 2 * ls + 26, gh = (sq ? box.h - 225 : box.h) - head;
      const cell = Math.min((box.w - side - lw) / 10, gh / decades.length), gp = Math.max(3, cell * 0.09);
      // center the block (headers, grid and, when wide, the key beside it) across the card
      const bf = RW.sp30before, hdr1 = "Each square is one retiree, labeled by the **first year** of retirement";
      const hdr2 = `Above the line: **over before the book came out** in 2003, and ${bf.out} of those ${bf.n} ran out. Below: still underway in 2003.`;
      const headB = `Still underway: retired ${lastDone + 1}–${RW.openTo}, as of ${LAST}, below the dashed line`;
      const note = `Ramsey’s four funds start in ${M.FROM}. All ${ft.n} of their finished retirements (${M.FROM}–${lastDone}) kept up.`;
      const gridW = lw + 10 * cell, headW = Math.max(width(plain(hdr1), ls - 1), 30 + width(plain(hdr2), ls - 1)) * 1.03;
      const keyW = Math.min(box.w - gridW - 36, Math.max(300, 30 + width(headB, ls - 1, 700), width(note, ls - 1) * 1.03)), blockW = sq ? Math.max(gridW, headW) : Math.max(headW, gridW + 36 + keyW), off = Math.max(0, (box.w - blockW) / 2);
      const gx = box.x + off + lw, gy = box.y + head + (sq ? 0 : (gh - cell * decades.length) / 2);
      txt(g, gx - lw, gy - 14 - ls - 6, hdr1, { fill: p.muted, size: ls - 1, strong: p.ink });
      const sx = gx - lw;
      el(g, "line", { x1: sx, x2: sx + 22, y1: gy - 14 - ls * 0.35, y2: gy - 14 - ls * 0.35, stroke: p.ink, "stroke-width": 4 });
      txt(g, sx + 30, gy - 14, hdr2, { fill: p.muted, size: ls - 1, strong: p.ink });
      // a square: solid for a final outcome (finished, or already out of money), outlined while still underway
      const square = (x, y, s, outcome, open, label, fs) => {
        if (open && outcome !== "out") {
          const sw = Math.max(2.5, s * 0.08);
          el(g, "rect", { x: x + sw / 2, y: y + sw / 2, width: s - sw, height: s - sw, rx: 4, fill: p.bg, stroke: outcome === "kept" ? p.s1 : mix(p.bg, p.s2, 0.6), "stroke-width": sw });
          if (label) txt(g, x + s / 2, y + s / 2 + fs * 0.36, label, { fill: p.ink, size: fs, weight: 600, anchor: "middle" });
        } else {
          el(g, "rect", { x, y, width: s, height: s, rx: 4, fill: col[outcome] });
          if (label) txt(g, x + s / 2, y + s / 2 + fs * 0.36, label, { fill: ink[outcome], size: fs, weight: 600, anchor: "middle" });
        }
      };
      const fs = Math.min(ls - 2, cell * 0.42);
      decades.forEach((d, r) => {
        txt(g, gx - 14, gy + r * cell + cell / 2 + ls * 0.35, d + "s", { fill: p.muted, size: ls, weight: 600, anchor: "end" });
        for (let k = 0; k < 10; k++) {
          const o = spShown.find((q) => q.st === d + k);
          if (o) square(gx + k * cell + gp / 2, gy + r * cell + gp / 2, cell - gp, o.outcome, o.partial, String(o.st).slice(2), fs);
        }
      });
      // the book: retirements whose 30 years ended by 2002 sit above and left of this step; later ones below and right
      const bl = RW.bookLast, br = decades.indexOf(Math.floor(bl / 10) * 10), bc = (bl % 10) + 1;
      const step = path([[gx + 10 * cell, gy + br * cell], [gx + bc * cell, gy + br * cell], [gx + bc * cell, gy + (br + 1) * cell], [gx, gy + (br + 1) * cell]]);
      el(g, "path", { d: step, fill: "none", stroke: p.bg, "stroke-width": 10, "stroke-linejoin": "round", "stroke-linecap": "round" });
      el(g, "path", { d: step, fill: "none", stroke: p.ink, "stroke-width": 4, "stroke-linejoin": "round", "stroke-linecap": "round" });
      const dr = decades.indexOf(Math.floor(lastDone / 10) * 10), dc = (lastDone % 10) + 1;
      const dstep = path([[gx + 10 * cell, gy + dr * cell], [gx + dc * cell, gy + dr * cell], [gx + dc * cell, gy + (dr + 1) * cell], [gx, gy + (dr + 1) * cell]]);
      el(g, "path", { d: dstep, fill: "none", stroke: p.bg, "stroke-width": 8, "stroke-linejoin": "round" });
      el(g, "path", { d: dstep, fill: "none", stroke: p.ink, "stroke-width": 2.5, "stroke-dasharray": "6 4", "stroke-linejoin": "round" });
      // the key, in two groups: finished, and still underway at the end of the data
      const groups = [
        [`Finished: retired 1926–${lastDone}`, [["out", false, t.out, "ran out of money", "before the 30 years were up"], ["shrank", false, t.shrank, "lasted, but shrank", "ended below $500,000 after inflation"], ["kept", false, t.kept, "lasted and kept up", "ended at $500,000 or more after inflation"]]],
        [`Still underway: retired ${lastDone + 1}–${RW.openTo}, as of ${LAST}`, [["out", true, op.openOut, "ran out of money, short of 30 years"], ["shrank", true, op.openShrank, "behind so far, below $500,000"], ["kept", true, op.openKept, "keeping up so far"]]],
      ];
      const lx = sq ? box.x : gx + 10 * cell + 36, kw = sq ? box.w / 2 - 20 : keyW, rowA = sq ? 48 : 46, rowB = sq ? 34 : 30, ks = sq ? 24 : 22, big = sq ? 26 : 24;
      let y0 = sq ? gy + decades.length * cell + 30 : gy + 4, yEnd = y0;
      groups.forEach(([headText, rows], gi) => {
        const x0 = sq ? lx + gi * (box.w / 2) : lx;
        let y = sq ? y0 : yEnd + (gi ? 10 : 0);
        if (gi) el(g, "line", { x1: x0, x2: x0 + 22, y1: y + ls * 0.55, y2: y + ls * 0.55, stroke: p.ink, "stroke-width": 2.5, "stroke-dasharray": "6 4" });
        txt(g, x0 + (gi ? 30 : 0), y + ls - 2, gi ? (sq ? `Still underway in ${LAST}: retired ${lastDone + 1}–${RW.openTo}` : headB) : headText, { fill: p.ink, size: ls - 1, weight: 700 });
        y += ls + 24;
        const nw = Math.max(...rows.map((r) => Math.max(width(String(r[2]), big, 700, DISPLAY), String(r[2]).length * big * 0.68))) + 12; // the display font's digits run wider than canvas measures them
        rows.forEach(([k, open, n, label, test]) => {
          square(x0, y - ks + 4, ks, k, open, null, 0);
          txt(g, x0 + ks + 10, y + 2, String(n), { fill: p.ink, size: big, weight: 700, family: DISPLAY });
          txt(g, x0 + ks + 10 + nw, y, label, { fill: p.ink, size: ls - (test ? 0 : 1), weight: test ? 600 : 400 });
          if (test) txt(g, x0 + ks + 10 + nw, y + ls + 2, test, { fill: p.muted, size: ls - 2 });
          y += test ? rowA : rowB;
        });
        yEnd = Math.max(yEnd, y);
      });
      para(g, note, lx, yEnd + (sq ? 0 : 2), sq ? box.w : kw, { size: ls - 1, fill: p.muted, lh: 1.3 });
    },
    caption: () => `What actually happened: retire with $500,000 in the S&P 500, spend $40,000 the first year as a monthly paycheck, and raise it each year by actual inflation, as the book describes. Of the ${t.n} thirty-year retirements that began from 1926 to ${lastDone}, ${t.out} ran out of money. ${t.shrank} lasted the 30 years but ended worth less than the $500,000 they started with, after inflation. ${t.kept} lasted and ended worth $500,000 or more after inflation. Of the ${op.open} that began from ${lastDone + 1} to ${RW.openTo} and are still within their 30 years, ${op.openOut} have already run out of money, short of 30 years, ${op.openShrank} is behind so far, and ${op.openKept} are keeping up so far (as of ${LAST}). When the book came out in 2003, ${RW.sp30before.n} of these retirements (1926–${RW.bookLast}) were already over, and ${RW.sp30before.out} of those had run out. Ramsey's four funds start in ${M.FROM}; all ${ft.n} of their finished 30-year retirements kept up.`,
  };

  // ---------- 14. retired after the book
  const ab = RW.afterBook.find((o) => o.s === "four").list, after = M.SERIES.four, later = [2009, 2010, 2011, 2012, 2013].map((st) => M.retire(after, st, 30));
  const outYears = RW.afterBook.flatMap((o) => o.list.map((q) => q.gone)), abFour = ab.map((o) => o.gone);
  const afterCard = {
    id: "after-the-book", verdict: "bad",
    title: "Retired soon after the book? The money has run out.",
    sub: () => `$500,000 in Ramsey’s four funds for a 30-year retirement, $40,000 the first year, raised with inflation. Everyone who retired from 2004 to 2008 ran out between ${Math.min(...abFour)} and ${Math.max(...abFour)}. Those who retired just after the 2008 crash are on track so far.`,
    draw(g, box, p, sq) {
      const ls = sq ? 17 : 15, soft = mix(p.bg, p.s1, 0.55);
      const ly = legend(g, [{ label: "Retired in 2004–2008 (**first year**)", color: p.s2, line: true }, { label: "Retired in 2009–2013", color: soft, line: true }], box.x, box.y + ls, p, ls, box.w);
      const R_ = sq ? 0 : 230, c = { x: box.x + 62, y: ly + 24, w: box.w - 62 - R_, h: 0 }; c.h = box.y + box.h - (ls + 14) - c.y;
      const max = Math.max(...later.flatMap((o) => o.path.map((q) => q.B)), ...ab.flatMap((o) => o.path.map((q) => q.B)));
      const step = niceStep(max, 4), hi = Math.ceil(max / step) * step;
      const yv = yAxis(g, c, 0, hi, step, (v) => (v ? short(v) : "$0"), p, ls), X0 = 2003, x = (y) => c.x + ((y - X0) / (LAST - X0)) * c.w;
      later.forEach((o) => el(g, "path", { d: path(o.path.map((q) => [x(q.y), yv(q.B)])), fill: "none", stroke: soft, "stroke-width": 2.5, "stroke-linejoin": "round" }));
      ab.forEach((o) => {
        el(g, "path", { d: path(o.path.map((q) => [x(q.y), yv(q.B)])), fill: "none", stroke: p.s2, "stroke-width": 3.5, "stroke-linejoin": "round" });
        el(g, "circle", { cx: x(o.gone), cy: yv(0), r: 6, fill: p.s2, stroke: p.bg, "stroke-width": 2 });
      });
      for (let y = 2005; y <= LAST; y += 5) txt(g, x(y), c.y + c.h + ls + 8, String(y), { fill: p.muted, size: ls, anchor: "middle" });
      const bx = x(2003 + 8.5 / 12);
      el(g, "line", { x1: bx, x2: bx, y1: c.y, y2: c.y + c.h, stroke: p.muted, "stroke-width": 1.5, "stroke-dasharray": "4 4" });
      txt(g, bx + 8, c.y + ls, "Book, Sept 2003", { fill: p.ink, size: ls, italic: true });
      if (!sq) {
        let y = c.y + 10;
        txt(g, c.x + c.w + 28, y + 12, "Ran out of money", { fill: p.ink, size: ls + 1, weight: 700 });
        ab.forEach((o, k) => txt(g, c.x + c.w + 28, y + 42 + k * 26, `Retired in ${o.st}: out in **${o.gone}**`, { fill: p.muted, size: ls + 1, strong: p.ink }));
        para(g, `The S&P 500 and VFINX: the same, all ran out between ${Math.min(...outYears)} and ${Math.max(...outYears)}.`, c.x + c.w + 28, y + 42 + 5 * 26, R_ - 36, { size: ls, fill: p.muted, lh: 1.35 });
      }
    },
    caption: () => `Retired in the five years after The Total Money Makeover came out? With $500,000 in Ramsey's four American Funds, spending $40,000 the first year and raising it with inflation, every 30-year retirement that began from 2004 to 2008 has already run out of money (${ab.map((o) => `${o.st}: ${o.gone}`).join("; ")}). On the S&P 500 and Vanguard's index fund, the same retirements ran out between ${Math.min(...outYears)} and ${Math.max(...outYears)}. Those who retired from 2009 to 2013, just after the crash, are on track so far.`,
  };

  // ---------- 15. the four breakouts stacked into one tall picture (portrait only; each section is the wide card's own chart)
  const insideAll = {
    id: "inside-the-8", verdict: null, kicker: "Inside the 8%, step by step",
    title: "Why 12% − 4% = 8% falls short when you’re paid monthly",
    sub: () => `A perfect world: exactly 12% returns and 4% inflation every year. Start with a $500,000 nest egg and a $40,000 budget for the first year, paid monthly like a paycheck and raised 4% each year to keep up with inflation.`,
    sections: [
      { card: yearOne, h: 400, sub: () => `To raise the budget by 4% next year and keep up with inflation, the balance has to end year one at ${money(Tm.need)} after the $40,000 comes out. Every dollar taken out stops growing.` },
      { card: factor, h: 380, sub: factor.sub },
      { card: whenCard, h: 330, sub: () => `The book’s arithmetic holds only when the whole year’s growth arrives before any money leaves. The earlier in the year you take it, the less you can spend and still keep up.` },
      { card: takesCard, h: 330, title: "To keep up while paid monthly, change one thing", sub: () => `Still paid monthly, still exactly 12% and 4%. Any one of these, by itself, is just enough.` },
    ],
    caption: () => `Why the book's 12% − 4% = 8% falls short when retirement is paid monthly, even in a perfect world with exactly 12% returns and 4% inflation every year. Start with a $500,000 nest egg and a $40,000 budget for the first year, raised 4% a year.\n\n` +
      `1. Year one: to keep up with inflation, the balance has to end the year at ${money(Tm.need)} after the $40,000 budget comes out. Taken all on December 31, it gets exactly there. Paid monthly, it ends at ${money(mon.end1)}, ${money(Tm.need - mon.end1)} short.\n\n` +
      `2. Each monthly check leaves before the year's growth arrives and misses ${pct(missAvg, 2)} on average. So $40,000 paid monthly costs the balance as much as ${money(B.first * Tm.FAC)} paid on December 31. The most you can spend and keep up: 8% ÷ ${Tm.FAC.toFixed(4)} = ${pct(Tm.safeRate, 2)}.\n\n` +
      `3. Paid monthly, the book's 8% runs out in year ${mon.gone}. Taken all on January 1, it runs out in year ${jan.gone}.\n\n` +
      `4. To keep up, change one thing: spend ${money(tk.spend)} a year, start with ${money(tk.start)}, earn ${pct(tk.ret, 2)} a year, or raise the budget only ${pct(tk.raise, 2)} a year and let it fall behind prices.`,
  };

  const LIST = [scorecard, inflation, stretches, twelve, tenK, thirty, saving, timing, yearOne, factor, whenCard, takesCard, sequence, realCard, afterCard, insideAll];
  window.CARDS = { list: LIST, render, PAL };
})();
