// Walkthroughs: a short guided tour of one complicated chart, started from a button and never on its own. For charts
// that need it only (eight/, twelve/, calculator/); the page’s own text still has to explain the chart without it.
// Driver.js (MIT) and tour.css load on the first click.
//   walkthrough(button, () => ({ steps: [{ el, title, text, enter }], end }), { cover })
// The function runs at each start, so the words can come from what is on screen. el is an element, or a function that
// finds one; enter() runs as the step opens, going forward or back; end() puts things back. cover: a sticky bar that
// would hide what a step points at.
const DRIVER = "https://cdn.jsdelivr.net/npm/driver.js@1.14.0/dist/driver.";
const style = (id, href) => document.getElementById(id) || new Promise((ok, no) => {
  const l = Object.assign(document.createElement("link"), { id, rel: "stylesheet", href, onload: ok, onerror: () => { l.remove(); no(new Error(href)); } });
  document.head.append(l);
});
const load = async () => {
  const [m] = await Promise.all([import(DRIVER + "js.mjs"), style("driver-css", DRIVER + "css"), style("tour-css", new URL("tour.css", import.meta.url).href)]);
  return m.driver;
};

// bring an element into view, clear of a sticky bar, sideways too in a chart that scrolls on a phone
function reveal(el, cover) {
  const wide = el.getBoundingClientRect().width > innerWidth - 48;
  el.scrollIntoView({ block: "nearest", inline: wide ? "start" : "center", behavior: "instant" });
  const top = cover && !cover.contains(el) && getComputedStyle(cover).position === "sticky" ? cover.offsetHeight : 0;
  const r = el.getBoundingClientRect(), room = innerHeight - top, gap = 12;
  if (r.top >= top + gap && r.bottom <= innerHeight - gap) return;
  scrollBy({ top: r.top - top - Math.max(gap, (room - r.height) / 2), behavior: "instant" });
}

export function walkthrough(btn, build, { cover } = {}) {
  const name = btn.textContent;
  btn.addEventListener("click", async () => {
    let driver;
    btn.disabled = true;
    try { driver = await load(); } catch { btn.textContent = "Couldn’t load the walkthrough. Try again"; return; } finally { btn.disabled = false; }
    btn.textContent = name;
    const { steps, end } = build(), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    driver({
      steps: steps.map((s) => ({
        element: s.el, popover: { title: s.title, description: s.text },
        onHighlightStarted: (el) => { s.enter?.(); if (el) reveal(el, cover); },
      })),
      popoverClass: "tour-pop", animate: !still, scrollIntoView: false, overlayOpacity: 0.55, stagePadding: 4, stageRadius: 4, disableActiveInteraction: true,
      showProgress: true, progressText: "{{current}} of {{total}}", nextBtnText: "Next", prevBtnText: "Back", doneBtnText: "Done",
      onDestroyed: () => { end?.(); btn.focus({ preventScroll: true }); },
    }).drive();
  });
}

// Parts of a hand-drawn SVG to point at: spot(x, y, width, height) lays a clear box over that part, in the drawing’s
// own units. attach() puts the boxes back after a redraw; remove() takes them away.
export function spotter(svg) {
  const boxes = [];
  return {
    spot(x, y, width, height) {
      const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      for (const [k, v] of Object.entries({ x, y, width, height, fill: "none", "aria-hidden": "true" })) r.setAttribute(k, v);
      svg.append(r); boxes.push(r);
      return r;
    },
    attach: () => svg.append(...boxes),
    remove: () => boxes.forEach((r) => r.remove()),
  };
}
