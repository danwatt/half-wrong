// The cards: each one an SVG picture sized for a post, with a caption. Every number comes from MODELS (models.js).
// A classic script: it sets window.CARDS, which the charts-to-share page and the Share dialog (share.js) read.
//
// A card has an id (its file name and the Share button’s data-share), a kicker and title, sub() for the line under the
// title, caption() for the post’s text, and draw(g, box, colors, square) for the chart, which fills the box it is given.
// A card with sections instead of draw() stacks other cards’ charts into one tall picture.
(function () {
  "use strict";
  const { BOOK, FIRST, LAST, inflation, returns, perfectWorld } = window.MODELS;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const SOURCES = `Sources: S&P 500 and inflation: Shiller, Damodaran (NYU). Through ${LAST}.`;

  // ---------- colors: Bluebonnet, written out so an exported picture needs no stylesheet.
  // Series fills in dark are the flowers a step down; verdict colors are Bluebonnet’s status tokens.
  const PALETTES = {
    light: {
      bg: "#ffffff",
      ink: "#1b2140",
      muted: "#4d5478",
      line: "#d5d9e8",
      axis: "#7c84a8",
      blue: "#3149a3",
      red: "#bb3a20",
      plum: "#8e2a6b",
      gold: "#bc7f00",
      teal: "#0a938e",
      onFill: "#ffffff",
      good: "#2f6b36",
      goodSoft: "#e2f0df",
      mixed: "#6b4a00",
      mixedSoft: "#fdf1d3",
      bad: "#b3261e",
      badSoft: "#fbe4e0",
    },
    dark: {
      bg: "#1a1e38",
      ink: "#e8eaf5",
      muted: "#a6acc9",
      line: "#2c3156",
      axis: "#6a72a3",
      blue: "#7285dd",
      red: "#dd6c4e",
      plum: "#a04c84",
      gold: "#b98a00",
      teal: "#079a94",
      onFill: "#11142a",
      good: "#8fd18a",
      goodSoft: "#16301a",
      mixed: "#f6c453",
      mixedSoft: "#2e2610",
      bad: "#ff94a8",
      badSoft: "#3a1712",
    },
  };
  /** The mark and words in a card’s chip, for a card with a verdict. */
  const VERDICTS = {
    good: ["✓", "Holds up"],
    mixed: ["◐", "Half right"],
    bad: ["✕", "Falls short"],
  };
  const DISPLAY = "'Bricolage Grotesque', 'Avenir Next', system-ui, sans-serif";
  const BODY = "'Public Sans', 'Segoe UI', system-ui, sans-serif";

  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  /** A color part of the way from one to another: share 0 is all `from`, 1 is all `to`. */
  function mix(from, to, share) {
    const target = channels(to);
    const mixed = channels(from).map((v, i) => Math.round(v + (target[i] - v) * share));
    return "#" + mixed.map((v) => v.toString(16).padStart(2, "0")).join("");
  }

  // ---------- formats
  const pct = (v, digits = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(digits) + "%";
  const wholePct = (v) => pct(v, 0);
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const millions = (v) => "$" + (v / 1e6).toFixed(1) + " million";
  const thousands = (v) => (v ? "$" + Math.round(v / 1000) + "K" : "$0");
  /** Consecutive years as [first, last] pairs. */
  function yearRuns(years) {
    const runs = [];
    for (const year of years) {
      const run = runs.at(-1);
      if (run && year === run[1] + 1) run[1] = year;
      else runs.push([year, year]);
    }
    return runs;
  }
  const listRuns = (years) =>
    yearRuns(years)
      .map(([from, to]) => (from === to ? String(from) : `${from}–${to}`))
      .join(", ");

  // ---------- SVG helpers
  /** Adds an element to its parent, leaving out attributes that are null. */
  function add(parent, tag, attrs = {}, text) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) {
      if (value != null) el.setAttribute(name, value);
    }
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  /** style: fill, size, and optionally weight, family, anchor and halo (an outline that keeps text clear of a line). */
  function drawText(g, x, y, text, style) {
    const attrs = {
      x,
      y,
      fill: style.fill,
      "font-size": style.size,
      "font-weight": style.weight,
      "font-family": style.family || BODY,
      "text-anchor": style.anchor,
    };
    if (style.halo) {
      Object.assign(attrs, { stroke: style.halo, "stroke-width": 4, "paint-order": "stroke" });
    }
    add(g, "text", attrs, text);
  }

  const measure = document.createElement("canvas").getContext("2d");
  function textWidth(text, size, weight = 400, family = BODY) {
    measure.font = `${weight} ${size}px ${family}`;
    return measure.measureText(text).width;
  }

  function wrapText(text, maxWidth, { size, weight, family }) {
    const lines = [];
    let line = "";
    for (const word of text.split(" ")) {
      const longer = line ? line + " " + word : word;
      if (line && textWidth(longer, size, weight, family) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  /** A block of wrapped text, its top at y; returns the y below it. style: as in drawText(), and a lineHeight. */
  function drawParagraph(g, x, y, text, maxWidth, style) {
    const lines = wrapText(text, maxWidth, style);
    const lineHeight = style.size * style.lineHeight;
    lines.forEach((line, i) => {
      const baseline = y + style.size * 0.8 + i * lineHeight;
      drawText(g, x, baseline, line, { ...style, weight: style.weight || 400 });
    });
    return y + lines.length * lineHeight;
  }

  /** stroke: SVG stroke attributes, such as { stroke: "#000", "stroke-width": 2 }. */
  const drawHorizontal = (g, x1, x2, y, stroke) =>
    add(g, "line", { x1, x2, y1: y, y2: y, ...stroke });
  const drawVertical = (g, x, y1, y2, stroke) =>
    add(g, "line", { x1: x, x2: x, y1, y2, ...stroke });

  /** A data line through [x, y] points. */
  function drawPath(g, points, { color, width, dash }) {
    const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
    add(g, "path", {
      d,
      fill: "none",
      stroke: color,
      "stroke-width": width,
      "stroke-dasharray": dash,
      "stroke-linejoin": "round",
    });
  }

  const drawDot = (g, cx, cy, fill, colors) =>
    add(g, "circle", { cx, cy, r: 6, fill, stroke: colors.bg, "stroke-width": 2 });

  /** A bar from its base to its end, rounded at the end. */
  function barPath(x, base, width, end, radius) {
    const r = Math.min(radius, width / 2, Math.abs(base - end));
    const right = x + width;
    return (
      `M${x},${base}V${end + r}Q${x},${end} ${x + r},${end}` +
      `H${right - r}Q${right},${end} ${right},${end + r}V${base}Z`
    );
  }

  // ---------- chart parts
  /** The size of the small text in most charts. */
  const chartText = (square) => (square ? 17 : 15);

  /** The part of a card’s box left for the plot, below `top` and inside the margins for its axis labels. */
  const plotArea = (box, top, { left, right, bottom }) => ({
    x: box.x + left,
    y: top,
    w: box.w - left - right,
    h: box.y + box.h - bottom - top,
  });

  /** Horizontal grid lines and their labels; returns the function from a value to its y. */
  function drawValueAxis(g, area, { from, to, step, format }, colors, size) {
    const yOf = (v) => area.y + (1 - (v - from) / (to - from)) * area.h;
    for (let v = from; v <= to + step / 1e3; v += step) {
      const isZero = Math.abs(v) < 1e-9;
      drawHorizontal(g, area.x, area.x + area.w, yOf(v), {
        stroke: isZero ? colors.axis : colors.line,
        "stroke-width": 1,
      });
      const label = { fill: colors.muted, size, anchor: "end" };
      drawText(g, area.x - 10, yOf(v) + size * 0.35, format(v), label);
    }
    return yOf;
  }

  /** A label under the plot. */
  const drawTick = (g, area, x, text, colors, size, anchor = "middle") =>
    drawText(g, x, area.y + area.h + size + 8, text, { fill: colors.muted, size, anchor });

  /** Labels every 10 years, or 20 in a square picture, where there’s less room. */
  function drawYearTicks(g, area, xOf, colors, size, square) {
    for (let year = 1930; year <= LAST; year += square ? 20 : 10) {
      drawTick(g, area, xOf(year), String(year), colors, size);
    }
  }

  /** The dashed line at the book’s 4%. */
  const drawBookRate = (g, area, yOf, colors) =>
    drawHorizontal(g, area.x, area.x + area.w, yOf(BOOK.inflation), {
      stroke: colors.gold,
      "stroke-width": 2.5,
      "stroke-dasharray": "8 5",
    });

  /** A row of keys across the top of the box, wrapped when it’s full; returns the y below it. */
  function drawLegend(g, box, items, colors, size) {
    let x = box.x;
    let y = box.y + size;
    for (const { label, color, line, dash } of items) {
      const width = 26 + textWidth(label, size) + 22;
      if (x > box.x && x + width > box.x + box.w) {
        x = box.x;
        y += size * 1.7;
      }
      if (line) {
        const stroke = { stroke: color, "stroke-width": 3, "stroke-dasharray": dash };
        drawHorizontal(g, x, x + 18, y - size * 0.35, stroke);
      } else {
        add(g, "rect", { x, y: y - size * 0.8, width: 16, height: 16, rx: 3, fill: color });
      }
      drawText(g, x + 26, y, label, { fill: colors.muted, size });
      x += width;
    }
    return y + size * 0.9;
  }

  // ---------- the frame every card shares: sizes for a wide (16:9) and a square picture
  const WIDE = {
    width: 1200,
    height: 675,
    margin: 52,
    kicker: { size: 15, gap: 18 },
    title: 40,
    sub: { size: 19, gap: 10 },
    chart: { above: 20, below: 22 },
    sources: 13.5,
  };
  const SQUARE = {
    width: 1080,
    height: 1080,
    margin: 64,
    kicker: { size: 17, gap: 26 },
    title: 50,
    sub: { size: 23, gap: 14 },
    chart: { above: 30, below: 30 },
    sources: 15,
  };

  /** Draws a card. options: theme is "light" or "dark"; square is ignored by a tall card. */
  function render(card, { theme, square }) {
    const colors = PALETTES[theme];
    const isSquare = square && !card.sections;
    const frame = isSquare ? SQUARE : WIDE;
    const { width, height, margin } = frame;

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("xmlns", SVG_NS);
    setSize(svg, width, height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", card.title + ". " + card.sub());
    const background = add(svg, "rect", { width, height, fill: colors.bg });
    add(svg, "rect", { width, height: 8, fill: colors.blue });
    const g = add(svg, "g");
    const top = drawHeader(g, card, frame, colors);

    if (card.sections) {
      // the height follows the content
      const bottom = drawSections(g, card.sections, top + 30, frame, colors);
      const tall = Math.ceil(bottom + frame.sources * 1.6 + margin * 0.62);
      setSize(svg, width, tall);
      background.setAttribute("height", tall);
      drawSources(g, frame, tall, colors);
    } else {
      const bottom = drawSources(g, frame, height, colors);
      const y = top + frame.chart.above;
      const box = { x: margin, y, w: width - 2 * margin, h: bottom - frame.chart.below - y };
      card.draw(add(svg, "g"), box, colors, isSquare);
    }
    return svg;
  }

  function setSize(svg, width, height) {
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }

  /** The verdict chip, kicker, title and subtitle; returns the y below them. */
  function drawHeader(g, card, frame, colors) {
    const { margin, kicker } = frame;
    const maxWidth = frame.width - 2 * margin;
    const baseline = margin + kicker.size * 1.36;
    let kickerX = margin;
    if (card.verdict) kickerX = drawVerdict(g, card.verdict, margin, kicker.size, colors) + 14;
    drawText(g, kickerX, baseline, card.kicker, {
      fill: colors.muted,
      size: kicker.size,
      weight: 600,
    });

    const titleY = margin + (kicker.size * 2 + kicker.gap);
    const titleEnd = drawParagraph(g, margin, titleY, card.title, maxWidth, {
      size: frame.title,
      weight: 700,
      family: DISPLAY,
      fill: colors.ink,
      lineHeight: 1.1,
    });
    return drawParagraph(g, margin, titleEnd + frame.sub.gap, card.sub(), maxWidth, {
      size: frame.sub.size,
      fill: colors.muted,
      lineHeight: 1.38,
    });
  }

  /** The chip in the picture’s top left corner; returns the x of its right edge. */
  function drawVerdict(g, verdict, margin, size, colors) {
    const [icon, label] = VERDICTS[verdict];
    const fill = colors[verdict];
    const soft = colors[verdict + "Soft"];
    const width = 44 + textWidth(label, size, 700);
    const baseline = margin + size * 1.36;
    add(g, "rect", { x: margin, y: margin, width, height: size * 2, rx: size, fill: soft });
    add(g, "circle", { cx: margin + size, cy: margin + size, r: size * 0.62, fill });
    drawText(g, margin + size, baseline, icon, {
      fill: soft,
      size: size * 0.8,
      weight: 700,
      anchor: "middle",
    });
    drawText(g, margin + size * 2 + 6, baseline, label, { fill, size, weight: 700 });
    return margin + width;
  }

  /** A tall card’s numbered sections, each a wide card’s chart under its own title; returns the y below them. */
  function drawSections(g, sections, top, { width, margin }, colors) {
    const radius = 21;
    const textX = margin + 2 * radius + 16;
    const textMax = width - margin - textX;
    let y = top;
    sections.forEach((section, i) => {
      drawHorizontal(g, margin, width - margin, y, { stroke: colors.line, "stroke-width": 2 });
      y += 34;
      add(g, "circle", { cx: margin + radius, cy: y + 15, r: radius, fill: colors.blue });
      drawText(g, margin + radius, y + 23, String(i + 1), {
        fill: colors.onFill,
        size: 23,
        weight: 700,
        family: DISPLAY,
        anchor: "middle",
      });
      const titleEnd = drawParagraph(g, textX, y, section.card.title, textMax, {
        size: 31,
        weight: 700,
        family: DISPLAY,
        fill: colors.ink,
        lineHeight: 1.12,
      });
      const subEnd = drawParagraph(g, textX, titleEnd + 8, section.sub(), textMax, {
        size: 18,
        fill: colors.muted,
        lineHeight: 1.38,
      });
      const box = { x: margin, y: subEnd + 26, w: width - 2 * margin, h: section.height };
      section.card.draw(add(g, "g"), box, colors, false);
      y = box.y + box.h + 40;
    });
    return y;
  }

  /** The sources along the bottom, under a rule; returns the rule’s y. */
  function drawSources(g, frame, height, colors) {
    const { margin, width, sources: size } = frame;
    const baseline = height - margin * 0.62;
    const rule = baseline - size * 1.6;
    drawText(g, margin, baseline, SOURCES, { fill: colors.muted, size });
    drawHorizontal(g, margin, width - margin, rule, { stroke: colors.line });
    return rule;
  }

  // ---------- inflation, year by year
  const inflationCard = {
    id: "inflation",
    verdict: "good",
    kicker: "Ramsey’s retirement math, checked",
    title: "Prices rose about 3% a year, not 4%",
    sub: () =>
      `The advice assumes 4% inflation. Over the last 100 years prices rose ${pct(inflation.century)} a year, and ${pct(inflation.since)} since the book came out in 2003. It is safer to guess a little high than a little low.`,
    draw(g, box, colors, square) {
      const size = chartText(square);
      // teal, as on the page: red would read as a loss
      const legend = [
        { label: "Year above 4%", color: colors.teal },
        { label: "Year at or below 4%", color: colors.blue },
      ];
      const area = plotArea(box, drawLegend(g, box, legend, colors, size) + 22, {
        left: 50,
        right: square ? 0 : 112,
        bottom: size * 2.4 + 16,
      });
      const scale = { from: -0.12, to: 0.2, step: 0.04, format: wholePct };
      const yOf = drawValueAxis(g, area, scale, colors, size);
      const slot = area.w / (LAST - FIRST + 1);
      const slotX = (year) => area.x + (year - FIRST) * slot;

      const barWidth = Math.max(2, slot - (square ? 1.5 : 2));
      for (const { year, rate } of inflation.years) {
        const x = slotX(year) + (slot - barWidth) / 2;
        add(g, "path", {
          d: barPath(x, yOf(0), barWidth, yOf(rate), rate >= 0 ? 2 : 0),
          fill: rate > BOOK.inflation ? colors.teal : colors.blue,
        });
      }
      drawYearTicks(g, area, (year) => slotX(year) + slot / 2, colors, size, square);

      drawBookRate(g, area, yOf, colors);
      const right = area.x + area.w;
      const bookY = yOf(BOOK.inflation);
      const bookLabel = { fill: colors.ink, size, weight: 700 };
      if (square) drawText(g, right, bookY - 8, "Ramsey’s 4%", { ...bookLabel, anchor: "end" });
      else drawText(g, right + 10, bookY + 5, "Ramsey’s 4%", bookLabel);

      const above = inflation.above.length;
      const hot = inflation.above.filter((year) => year >= 1968 && year <= 1981).length;
      const note = square
        ? `One bar per year. ${above} of ${inflation.years.length} years ran above 4%, ${hot} of them 1968–1981.`
        : `Each bar is one year’s change in consumer prices. ${above} of ${inflation.years.length} years ran above 4%, ${hot} of them from 1968 to 1981.`;
      drawText(g, box.x, box.y + box.h, note, { fill: colors.muted, size: size - 1 });
    },
    caption: () =>
      `Ramsey's advice assumes prices rise 4% a year. Over the last 100 years (1926–${LAST}) they rose ${pct(inflation.century)} a year: ${pct(inflation.before)} before The Total Money Makeover came out and ${pct(inflation.since)} since. Only ${inflation.aboveSince.length} years since 2003 ran above 4% (${inflation.aboveSince.join(", ")}). This part of the advice holds up, and it is safer to guess a little high than a little low.`,
  };

  // ---------- inflation over 5, 10, 30 and 40-year stretches
  const STRETCHES = [5, 10, 30, 40].map((n) => {
    const all = inflation.stretches[n];
    return { n, all, above: all.filter((s) => s.rate > BOOK.inflation), latest: all.at(-1) };
  });
  const [FIVE, TEN, THIRTY, FORTY] = STRETCHES;
  const endYears = (stretches) => stretches.map((s) => s.end);

  const stretchesCard = {
    id: "stretches",
    kicker: "Inflation over 5 to 40 years",
    title: "Over 40 years, 4% was often too low",
    sub: () =>
      `Each line is the steady yearly rise in prices over the 5, 10, 30 or 40 years ending that year. ${FORTY.above.length} of ${FORTY.all.length} forty-year stretches ran above 4%, all ending ${listRuns(endYears(FORTY.above))}, because each one covers the mid-1970s.`,
    draw(g, box, colors, square) {
      const size = chartText(square);
      const isDark = colors === PALETTES.dark;
      const lineColors = {
        5: colors.red,
        10: colors.blue,
        30: isDark ? mix(colors.plum, "#ffffff", 0.35) : colors.plum,
        40: colors.ink,
      };
      const shade = mix(colors.gold, colors.bg, isDark ? 0.86 : 0.84);
      const legend = [
        ...STRETCHES.map(({ n }) => ({ label: `${n} years`, color: lineColors[n], line: true })),
        { label: "Ramsey’s 4%", color: colors.gold, line: true, dash: "8 5" },
        { label: "Ends a 5 or 10-year stretch above 4%", color: shade },
      ];
      const area = plotArea(box, drawLegend(g, box, legend, colors, size) + 22, {
        left: 50,
        right: square ? 96 : 112,
        bottom: size * 2.4 + 16,
      });
      const xOf = (year) => area.x + ((year - FIRST) / (LAST - FIRST)) * area.w;

      shadeHotYears(g, area, xOf, shade); // first, so it sits under the grid
      const scale = { from: -0.06, to: 0.12, step: 0.02, format: wholePct };
      const yOf = drawValueAxis(g, area, scale, colors, size);
      drawPublication(g, area, xOf, colors, size, square);
      drawYearTicks(g, area, xOf, colors, size, square);
      drawBookRate(g, area, yOf, colors);
      // longest first, so the shorter stretches are drawn over them
      for (const { n, all } of [...STRETCHES].reverse()) {
        const points = all.map((s) => [xOf(s.end), yOf(s.rate)]);
        drawPath(g, points, { color: lineColors[n], width: n >= 30 ? 3.5 : 2.5 });
      }
      labelLatestStretches(g, area, yOf, lineColors, size);
      drawText(
        g,
        box.x,
        box.y + box.h,
        `Each point is one stretch, plotted at its last year. Forty years is the book’s saving example, $625 a month from age 30 to 70.`,
        { fill: colors.muted, size: size - 1 },
      );
    },
    caption: () =>
      `Ramsey's advice assumes prices rise 4% a year. Over short stretches that's cautious: no 10-year stretch has run above 4% since the one ending in ${TEN.above.at(-1).end}. Over long ones it often wasn't. Since 1926, ${THIRTY.above.length} of ${THIRTY.all.length} thirty-year stretches and ${FORTY.above.length} of ${FORTY.all.length} forty-year stretches ran above 4%, every one of them covering 1974 to 1978. Forty years is the book's saving example, $625 a month from age 30 to 70. The latest 40 years, ${FORTY.latest.start}–${FORTY.latest.end}, ran ${pct(FORTY.latest.rate)} a year; the latest five, ${FIVE.latest.start}–${FIVE.latest.end}, ran ${pct(FIVE.latest.rate)}.`,
  };

  /** Shades the years that end a 5 or 10-year stretch above 4%. */
  function shadeHotYears(g, area, xOf, fill) {
    const hot = new Set(endYears([...FIVE.above, ...TEN.above]));
    for (const [from, to] of yearRuns([...hot].sort((a, b) => a - b))) {
      const left = Math.max(area.x, xOf(from - 0.5));
      const right = Math.min(area.x + area.w, xOf(to + 0.5));
      add(g, "rect", { x: left, y: area.y, width: right - left, height: area.h, fill });
    }
  }

  /** The book’s publication, between 2002 and 2003. */
  function drawPublication(g, area, xOf, colors, size, square) {
    const x = xOf(BOOK.year - 0.5);
    drawVertical(g, x, area.y - 6, area.y + area.h, {
      stroke: colors.muted,
      "stroke-width": 1.5,
      "stroke-dasharray": "4 4",
    });
    const label = square ? `Book, ${BOOK.year}` : `Book published, ${BOOK.year}`;
    drawText(g, x - 8, area.y + size, label, { fill: colors.ink, size, anchor: "end" });
  }

  /** Each line’s latest rate at its right end, nudged apart from the top down. */
  function labelLatestStretches(g, area, yOf, lineColors, size) {
    const labels = STRETCHES.map(({ n, latest }) => ({
      n,
      rate: latest.rate,
      y: yOf(latest.rate) + 5,
    })).sort((a, b) => a.y - b.y);
    labels.forEach((label, i) => {
      const above = labels[i - 1];
      if (above && label.y - above.y < size + 3) label.y = above.y + size + 3;
    });
    for (const { n, rate, y } of labels) {
      const style = { fill: lineColors[n], size, weight: 700 };
      drawText(g, area.x + area.w + 10, y, `${n} yr ${pct(rate)}`, style);
    }
  }

  // ---------- $10,000, average against compounded
  const { before, tenThousand } = returns;
  const tenThousandCard = {
    id: "ten-thousand",
    kicker: "Why the kind of average matters",
    title: "Same average, a quarter of the money",
    sub: () =>
      `$10,000 in the S&P 500 from 1926 to 2002. Its years averaged ${pct(before.average)}. But losses hurt more than gains help, so the money really grew ${pct(before.compounded)} a year.`,
    draw(g, box, colors, square) {
      const size = square ? 20 : 17;
      const barHeight = square ? 96 : 64;
      const gap = square ? 70 : 40;
      const bars = [
        {
          label: `If it had grown a steady ${pct(before.average)} a year, the average`,
          value: tenThousand.atAverage,
          fill: mix(colors.bg, colors.blue, 0.42),
          onBar: colors.ink,
        },
        {
          label: `What it actually became, ${pct(before.compounded)} a year`,
          value: tenThousand.actual,
          fill: colors.blue,
          onBar: colors.onFill,
        },
      ];
      const total = bars.length * (barHeight + size * 1.8) + gap;
      const top = box.y + Math.max(0, (box.h - total) / 2);
      bars.forEach(({ label, value, fill, onBar }, i) => {
        const y = top + i * (barHeight + size * 1.8 + gap);
        const width = (value / tenThousand.atAverage) * box.w;
        drawText(g, box.x, y + size, label, { fill: colors.ink, size, weight: 600 });
        add(g, "rect", { x: box.x, y: y + size * 1.6, width, height: barHeight, rx: 6, fill });

        // the amount goes inside the bar when it fits, after it when it doesn’t
        const amount = millions(value);
        const style = { size: square ? 44 : 40, weight: 700, family: DISPLAY };
        const baseline = y + size * 1.6 + barHeight / 2 + style.size * 0.35;
        if (textWidth(amount, style.size, style.weight, style.family) + 40 <= width) {
          const inside = { ...style, fill: onBar, anchor: "end" };
          drawText(g, box.x + width - 20, baseline, amount, inside);
        } else {
          drawText(g, box.x + width + 18, baseline, amount, { ...style, fill: colors.ink });
        }
      });
    },
    caption: () =>
      `Two ways to average a return. $10,000 in the S&P 500 from 1926 to 2002: its yearly returns averaged ${pct(before.average)}, and at a steady ${pct(before.average)} it would have become ${millions(tenThousand.atAverage)}. It actually became ${millions(tenThousand.actual)}, because the ups and downs held its actual growth to ${pct(before.compounded)} a year. A loss of 10% needs a gain of 11% just to get back.`,
  };

  // ---------- the perfect world: 8% runs out
  const { monthly, january, safe, timings, yearOneTarget } = perfectWorld;
  const safePct = pct(perfectWorld.safeRate, 2);

  const perfectWorldCard = {
    id: "perfect-world",
    kicker: "Inside the 8%: the long run",
    title: `Even at a steady 12% a year, 8% is too much to spend`,
    sub: () =>
      `$40,000 a year from $500,000, raised 4% a year for inflation, in a world with exactly 12% returns every year. Paid monthly like a paycheck, the money runs out in year ${monthly.gone}. The most that keeps up is ${safePct}.`,
    draw(g, box, colors, square) {
      const YEARS = 50;
      const size = chartText(square);
      const plans = [
        {
          label: `${safePct} (${thousands(safe.firstYearPay)}), paid monthly: keeps up`,
          plan: safe,
          color: colors.blue,
        },
        { label: `8% ($40,000), paid monthly`, plan: monthly, color: colors.red },
        { label: `8%, all taken on January 1`, plan: january, color: colors.plum, dash: "8 5" },
      ];
      const legend = plans.map(({ label, color, dash }) => ({ label, color, dash, line: true }));
      const area = plotArea(box, drawLegend(g, box, legend, colors, size) + 24, {
        left: 62,
        right: square ? 10 : 40,
        bottom: size * 2.4 + 12,
      });
      const scale = { from: 0, to: 6e5, step: 1e5, format: thousands };
      const yOf = drawValueAxis(g, area, scale, colors, size);
      const xOf = (year) => area.x + (year / YEARS) * area.w;

      for (const { plan, color, dash } of plans) {
        const last = Math.min(plan.gone || YEARS, YEARS);
        const points = plan.real.slice(0, last + 1).map((v, year) => [xOf(year), yOf(v)]);
        drawPath(g, points, { color, width: 3.5, dash });
        if (plan.gone) {
          const goneLabel = { fill: colors.ink, size: size + 1, weight: 700, anchor: "middle" };
          drawDot(g, xOf(plan.gone), yOf(0), color, colors);
          drawText(g, xOf(plan.gone), yOf(0) - 14, `Year ${plan.gone}`, goneLabel);
        }
      }
      for (let year = 0; year <= YEARS; year += 10) {
        drawTick(g, area, xOf(year), year ? `Year ${year}` : "Start", colors, size);
      }
      drawText(
        g,
        box.x,
        area.y + area.h + size * 2.4 + 10,
        "Balance after inflation. Keeping up means staying at $500,000.",
        { fill: colors.muted, size: size - 1 },
      );
    },
    caption: () =>
      `The book's math: earn 12%, spend 8%, and the 4% left over keeps up with 4% inflation. Even in a perfect world with exactly 12% every year, that only works if the whole year's growth arrives before you spend a dollar. Paid out monthly like a paycheck, $40,000 a year from $500,000, raised 4% a year, runs out in year ${monthly.gone}. Taken all on January 1, it runs out in year ${january.gone}. To keep up, the most you can spend monthly is ${safePct}, about ${money(safe.firstYearPay)} a year.`,
  };

  // ---------- inside the perfect world: year one, where the safe percentage comes from, and when the money leaves
  const [byDecember, byMonth, byJanuary] = timings;
  const shortOfTarget = (timing) => money(yearOneTarget - timing.yearOneEnd);
  const monthlyCheck = money(BOOK.firstYearPay / 12);
  const monthlyCost = money(BOOK.firstYearPay * perfectWorld.monthlyFactor);
  const safeSum = `8% ÷ ${perfectWorld.monthlyFactor.toFixed(4)} = ${safePct}`;
  const averageMissed = pct(perfectWorld.averageMissed, 2);
  /** Each timing’s line, by its key. */
  const timingStyles = (colors) => ({
    december: { color: colors.blue },
    monthly: { color: colors.red },
    january: { color: colors.gold, dash: "10 6" },
  });

  const yearOneCard = {
    id: "year-one",
    kicker: "Inside the 8%: year one",
    title: "Year one: only a December 31 withdrawal keeps up",
    sub: () =>
      `A $500,000 nest egg growing at a steady 12%, with a $40,000 budget for the first year. To raise the budget by 4% next year and keep up with inflation, the balance has to end the year at ${money(yearOneTarget)}. Every dollar taken out stops growing.`,
    draw(g, box, colors, square) {
      // the list of timings goes beside the chart in a wide picture, under it in a square one
      const size = chartText(square);
      const sideWidth = square ? 0 : 360;
      const listHeight = square ? 4 * 46 + 8 : 0;
      const area = {
        x: box.x + 62,
        y: box.y + 10,
        w: box.w - 62 - sideWidth - (square ? 0 : 30),
        h: box.h - listHeight - (size + 22) - 10 - (square ? 16 : 0),
      };
      drawYearOne(g, area, colors, size);

      const rows = square
        ? { x: box.x, y: area.y + area.h + size + 34, w: box.w, rowHeight: 46 }
        : {
            x: area.x + area.w + 40,
            y: area.y,
            w: sideWidth - 10,
            rowHeight: (area.h + 10) / 4,
          };
      timings.forEach((timing, i) => {
        const row = { x: rows.x, y: rows.y + i * rows.rowHeight, w: rows.w, h: rows.rowHeight };
        drawYearOneRow(g, row, timing, colors, size, square);
      });
    },
    caption: () =>
      `Just year one of the book's advice. Start with $500,000 at a steady 12% and take out $40,000, the book's 8%. To raise the check 4% next year and keep up, you need ${money(yearOneTarget)} at the end of the year. Take it all on December 31, after the growth, and you get exactly there. Take it monthly and you end at ${money(byMonth.yearOneEnd)}, ${shortOfTarget(byMonth)} short. Take it all on January 1 and you end at ${money(byJanuary.yearOneEnd)}, ${shortOfTarget(byJanuary)} short. The gap is small, but it repeats and grows every year.`,
  };

  /** The balance through year one for each timing, against the balance needed to keep up. */
  function drawYearOne(g, area, colors, size) {
    const scale = { from: 450000, to: 570000, step: 30000, format: thousands };
    const yOf = drawValueAxis(g, area, scale, colors, size);
    const xOf = (month) => area.x + (month / 12) * area.w;

    const neededY = yOf(yearOneTarget);
    drawHorizontal(g, area.x, area.x + area.w, neededY, {
      stroke: colors.ink,
      "stroke-width": 2.5,
      "stroke-dasharray": "9 6",
    });
    const neededLabel = { fill: colors.ink, size, weight: 700 };
    drawText(g, area.x + 8, neededY - 10, `Needed: ${money(yearOneTarget)}`, neededLabel);

    const styles = timingStyles(colors);
    for (const timing of [...timings].reverse()) {
      const { color, dash } = styles[timing.key];
      const points = timing.yearOnePath.map(([month, balance]) => [xOf(month), yOf(balance)]);
      drawPath(g, points, { color, width: timing === byDecember ? 4.5 : 3.5, dash });
      drawDot(g, xOf(12), yOf(timing.yearOneEnd), color, colors);
    }

    const [, grownTo] = byDecember.yearOnePath.at(-2); // the last point before the $40,000 leaves
    const grownLabel = { fill: colors.ink, size, anchor: "end" };
    drawText(g, xOf(12) - 18, yOf(grownTo) - 4, `${money(grownTo)}, then $40,000 out`, grownLabel);
    ["Jan 1", "Apr 1", "Jul 1", "Oct 1", "Dec 31"].forEach((label, i) => {
      drawTick(g, area, xOf(3 * i), label, colors, size, i === 4 ? "end" : "middle");
    });
  }

  /** One line of the list: a timing’s key, name, balance at the end of year one, and how far short it falls. */
  function drawYearOneRow(g, row, timing, colors, size, square) {
    const { color, dash } = timingStyles(colors)[timing.key];
    const right = row.x + row.w;
    const middle = row.y + row.h / 2;
    drawHorizontal(g, row.x, right, row.y, { stroke: colors.line });
    drawHorizontal(g, row.x, row.x + 28, middle, {
      stroke: color,
      "stroke-width": 4,
      "stroke-dasharray": dash,
    });
    const nameStyle = { fill: colors.ink, size: size + 2, weight: 700 };
    drawText(g, row.x + 40, middle + 6, timing.name, nameStyle);

    const onTarget = yearOneTarget - timing.yearOneEnd < 1;
    const end = money(timing.yearOneEnd);
    const result = onTarget ? "on target" : `${shortOfTarget(timing)} short`;
    const style = { fill: colors.ink, weight: 700, anchor: "end" };
    if (square) {
      drawText(g, right, middle + 6, `${end} · ${result}`, { ...style, size: size + 1 });
    } else {
      drawText(g, right, middle - 2, end, { ...style, size: 22, family: DISPLAY });
      const fill = onTarget ? colors.good : colors.bad;
      drawText(g, right, middle + 20, result, { ...style, size, fill });
    }
  }

  const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const missedGrowthCard = {
    id: "missed-growth",
    kicker: "Inside the 8%: where 7.52% comes from",
    title: "Monthly checks leave before the year’s growth arrives",
    sub: () =>
      `At 12% a year, money grows ${pct(perfectWorld.monthlyRate, 2)} a month. The January check would have grown ${wholePct(perfectWorld.missedGrowth[0])} by December if it had stayed invested; the December check, ${pct(perfectWorld.missedGrowth[11], 2)}. On average, each one misses ${averageMissed}.`,
    draw(g, box, colors, square) {
      const size = chartText(square);
      const footHeight = square ? 96 : 56;
      const area = {
        x: box.x + 50,
        y: box.y + 16,
        w: box.w - 50 - (square ? 0 : 150),
        h: box.h - 16 - footHeight - (size + 14),
      };
      const scale = { from: 0, to: 0.14, step: 0.02, format: wholePct };
      const yOf = drawValueAxis(g, area, scale, colors, size);
      const slot = area.w / 12;
      const barWidth = slot * 0.62;
      const barLabel = {
        fill: colors.ink,
        size: size - (square ? 3 : 1),
        weight: 700,
        anchor: "middle",
        halo: colors.bg,
      };
      perfectWorld.missedGrowth.forEach((missed, i) => {
        const x = area.x + i * slot + (slot - barWidth) / 2;
        const center = x + barWidth / 2;
        add(g, "path", {
          d: barPath(x, yOf(0), barWidth, yOf(missed), 3),
          fill: colors.blue,
        });
        drawText(g, center, yOf(missed) - 8, pct(missed), barLabel);
        drawTick(g, area, center, square ? MONTHS[i][0] : MONTHS[i], colors, size);
      });
      drawAverageMissed(g, area, yOf(perfectWorld.averageMissed), colors, size, square);

      drawParagraph(
        g,
        box.x,
        area.y + area.h + size * 2 + 24,
        `So $40,000 paid as twelve checks of ${monthlyCheck} costs the balance as much as ${monthlyCost} paid on December 31. The most you can spend and keep up: ${safeSum}.`,
        box.w,
        { size: square ? 21 : 18, weight: 700, fill: colors.ink, lineHeight: 1.35 },
      );
    },
    caption: () =>
      `Where 7.52% comes from. At a steady 12% a year, money grows ${pct(perfectWorld.monthlyRate, 2)} a month. A ${monthlyCheck} check paid on January 1 would have grown ${wholePct(perfectWorld.missedGrowth[0])} by year end if it had stayed invested; December's check only ${pct(perfectWorld.missedGrowth[11], 2)}. On average each check misses ${averageMissed}, so $40,000 a year paid monthly costs the balance as much as ${monthlyCost} paid at year end. ${safeSum}, about ${money(perfectWorld.safeRate * BOOK.nestEgg)} a year from $500,000.`,
  };

  /** The dashed line at the average check’s missed growth, labeled above it or, in a wide picture, beside it. */
  function drawAverageMissed(g, area, y, colors, size, square) {
    const right = area.x + area.w;
    drawHorizontal(g, area.x, right + (square ? 0 : 8), y, {
      stroke: colors.gold,
      "stroke-width": 3,
      "stroke-dasharray": "10 6",
    });
    if (square) {
      const style = { fill: colors.ink, size: size + 1, weight: 700, anchor: "end" };
      drawText(g, right, y - 10, `Average: ${averageMissed}`, style);
    } else {
      const style = { fill: colors.ink, size: size + 2 };
      drawText(g, right + 16, y - 4, "Average", { ...style, weight: 700 });
      drawText(g, right + 16, y + 20, averageMissed, style);
    }
  }

  const whenCard = {
    id: "when-you-spend",
    kicker: "Inside the 8%: timing",
    title: "12% − 4% = 8% works only if you spend on December 31",
    sub: () =>
      `With a steady 12% return and 4% inflation every year, the book’s arithmetic holds only when the whole year’s growth arrives before any money leaves. The earlier in the year you take it, the less you can spend and still keep up.`,
    draw(g, box, colors, square) {
      const size = square ? 18 : 16;
      const headHeight = size + 16;
      const nameWidth = square ? 230 : 250;
      const statusWidth = square ? 0 : 250;
      const barX = box.x + nameWidth;
      const barMax = box.w - nameWidth - statusWidth - (square ? 0 : 30);
      const xOf = (rate) => barX + (rate / 0.08) * barMax;

      const heading = { fill: colors.muted, size: size - 1, weight: 700 };
      drawText(g, barX, box.y + size, "Most you can spend and keep up", heading);
      if (!square) {
        const atRight = { ...heading, anchor: "end" };
        drawText(g, box.x + box.w, box.y + size, "The book’s 8% lasts", atRight);
      }
      const rowHeight = (box.h - headHeight) / timings.length;
      timings.forEach((timing, i) => {
        const row = { x: box.x, y: box.y + headHeight + i * rowHeight, w: box.w, h: rowHeight };
        drawWhenRow(g, row, xOf, timing, colors, size, square);
      });
      drawVertical(g, xOf(0.08), box.y + headHeight - 6, box.y + box.h, {
        stroke: colors.ink,
        "stroke-width": 2,
        "stroke-dasharray": "6 5",
      });
    },
    caption: () => {
      const runOut = timings
        .filter((t) => t.gone)
        .map(
          (t) =>
            `${t.name}: the most that keeps up is ${pct(t.safeRate, 2)}, and 8% runs out in year ${t.gone}`,
        );
      return `With a steady 12% return and 4% inflation every year, the book's 12% − 4% = 8% is exactly right if you take the whole year's spending on December 31, after the growth: $500,000 grows to $560,000, $40,000 comes out, and $520,000 is 4% more than you started with. Take it earlier and it falls short. ${runOut.join(". ")}.`;
    },
  };

  const TIMING_NOTES = {
    december: "after the growth",
    monthly: `${byMonth.times.length} payments`,
    january: "before any growth",
  };
  /** One timing: its name, a bar for the most it can spend, and how long the book’s 8% lasts. */
  function drawWhenRow(g, row, xOf, timing, colors, size, square) {
    const middle = row.y + row.h / 2;
    const nudge = square ? 10 : 0; // up, to leave room for the line of text under a square picture’s bar
    drawText(g, row.x, middle - (square ? 10 : 4), timing.name, {
      fill: colors.ink,
      size: size + 1,
      weight: 700,
    });
    drawText(g, row.x, middle + size + (square ? 0 : 4), TIMING_NOTES[timing.key], {
      fill: colors.muted,
      size: size - 1,
    });

    const barX = xOf(0);
    const barEnd = xOf(timing.safeRate);
    const barHeight = Math.min(square ? 52 : 40, row.h * 0.5);
    add(g, "rect", {
      x: barX,
      y: middle - barHeight / 2 - nudge,
      width: barEnd - barX,
      height: barHeight,
      rx: 4,
      fill: timingStyles(colors)[timing.key].color,
    });
    drawText(g, barEnd - 12, middle - nudge + (size + 6) * 0.36, pct(timing.safeRate, 2), {
      fill: timing === byJanuary ? colors.ink : colors.onFill,
      size: size + 6,
      weight: 700,
      family: DISPLAY,
      anchor: "end",
    });

    const yearly = money(timing.safeRate * BOOK.nestEgg);
    const lasts = timing.gone ? `Runs out in year ${timing.gone}` : "Keeps up for good";
    const style = { fill: timing.gone ? colors.bad : colors.good, weight: 700 };
    if (square) {
      const text = `${yearly} a year. The 8%: ${lasts.toLowerCase()}.`;
      drawText(g, barX, middle + barHeight / 2 + size + 2, text, { ...style, size: size - 1 });
    } else {
      drawText(g, xOf(0.08) + 14, middle + 6, yearly, { fill: colors.muted, size });
      const atRight = { ...style, size: size + 1, anchor: "end" };
      drawText(g, row.x + row.w, middle + 7, lasts, atRight);
    }
  }

  // ---------- those three stacked into one tall picture (portrait only; each section is the wide card’s own chart)
  const insideCard = {
    id: "inside-the-8",
    kicker: "Inside the 8%, step by step",
    title: "Why 12% − 4% = 8% falls short when you’re paid monthly",
    sub: () =>
      `A perfect world: exactly 12% returns and 4% inflation every year. Start with a $500,000 nest egg and a $40,000 budget for the first year, paid monthly like a paycheck and raised 4% each year to keep up with inflation.`,
    sections: [
      {
        card: yearOneCard,
        height: 400,
        sub: () =>
          `To raise the budget by 4% next year and keep up with inflation, the balance has to end year one at ${money(yearOneTarget)} after the $40,000 comes out. Every dollar taken out stops growing.`,
      },
      { card: missedGrowthCard, height: 380, sub: missedGrowthCard.sub },
      {
        card: whenCard,
        height: 330,
        sub: () =>
          `The book’s arithmetic holds only when the whole year’s growth arrives before any money leaves. The earlier in the year you take it, the less you can spend and still keep up.`,
      },
    ],
    caption: () =>
      `Why the book's 12% − 4% = 8% falls short when retirement is paid monthly, even in a perfect world with exactly 12% returns and 4% inflation every year. Start with a $500,000 nest egg and a $40,000 budget for the first year, raised 4% a year.\n\n` +
      `1. Year one: to keep up with inflation, the balance has to end the year at ${money(yearOneTarget)} after the $40,000 budget comes out. Taken all on December 31, it gets exactly there. Paid monthly, it ends at ${money(byMonth.yearOneEnd)}, ${shortOfTarget(byMonth)} short.\n\n` +
      `2. Each monthly check leaves before the year's growth arrives and misses ${averageMissed} on average. So $40,000 paid monthly costs the balance as much as ${monthlyCost} paid on December 31. The most you can spend and keep up: ${safeSum}.\n\n` +
      `3. Paid monthly, the book's 8% runs out in year ${byMonth.gone}. Taken all on January 1, it runs out in year ${byJanuary.gone}.`,
  };

  const list = [
    inflationCard,
    stretchesCard,
    tenThousandCard,
    perfectWorldCard,
    yearOneCard,
    missedGrowthCard,
    whenCard,
    insideCard,
  ];
  window.CARDS = { list, render };
})();
