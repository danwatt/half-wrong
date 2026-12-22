// Walkthroughs: a short guided tour of one complicated chart, started from a button and never on its own. For charts
// that need it only (eight/, twelve/, calculator/); the page’s own text still has to explain the chart without it.
// Driver.js (MIT) and tour.css load on the first click.
import { svgEl } from "./common.js";

const DRIVER = "https://cdn.jsdelivr.net/npm/driver.js@1.14.0/dist/driver.";

/** Adds a stylesheet once; settles when it has loaded. */
function loadStyle(id, href) {
  const loaded = document.getElementById(id);
  if (loaded) return loaded;
  return new Promise((resolve, reject) => {
    const link = Object.assign(document.createElement("link"), { id, rel: "stylesheet", href });
    link.onload = resolve;
    link.onerror = () => {
      link.remove(); // so another click tries again
      reject(new Error(href));
    };
    document.head.append(link);
  });
}

async function loadDriver() {
  const [module] = await Promise.all([
    import(DRIVER + "js.mjs"),
    loadStyle("driver-css", DRIVER + "css"),
    loadStyle("tour-css", new URL("tour.css", import.meta.url).href),
  ]);
  return module.driver;
}

/** Brings an element into view, clear of a sticky bar, and sideways too in a chart that scrolls on a phone. */
function reveal(el, cover) {
  const wide = el.getBoundingClientRect().width > innerWidth - 48;
  el.scrollIntoView({ block: "nearest", inline: wide ? "start" : "center", behavior: "instant" });

  const covered = cover && !cover.contains(el) && getComputedStyle(cover).position === "sticky";
  const top = covered ? cover.offsetHeight : 0;
  const room = innerHeight - top;
  const gap = 12;
  const box = el.getBoundingClientRect();
  if (box.top >= top + gap && box.bottom <= innerHeight - gap) return;
  scrollBy({ top: box.top - top - Math.max(gap, (room - box.height) / 2), behavior: "instant" });
}

/**
 * Starts a tour from a button: walkthrough(button, () => ({ steps: [{ el, title, text, enter }], end }), { cover })
 * The function runs at each start, so the words can come from what is on screen. el is an element, or a function that
 * finds one; enter() runs as the step opens, going forward or back; end() puts things back. cover: a sticky bar that
 * would hide what a step points at.
 */
export function walkthrough(button, build, { cover } = {}) {
  const name = button.textContent;
  button.addEventListener("click", async () => {
    let driver;
    button.disabled = true;
    try {
      driver = await loadDriver();
    } catch {
      button.textContent = "Couldn’t load the walkthrough. Try again";
      return;
    } finally {
      button.disabled = false;
    }
    button.textContent = name;

    const { steps, end } = build();
    driver({
      steps: steps.map((step) => ({
        element: step.el,
        popover: { title: step.title, description: step.text },
        onHighlightStarted: (el) => {
          step.enter?.();
          if (el) reveal(el, cover);
        },
      })),
      popoverClass: "tour-pop",
      animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
      scrollIntoView: false, // reveal() does it
      overlayOpacity: 0.55,
      stagePadding: 4,
      stageRadius: 4,
      disableActiveInteraction: true,
      showProgress: true,
      progressText: "{{current}} of {{total}}",
      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Done",
      onDestroyed: () => {
        end?.();
        button.focus({ preventScroll: true });
      },
    }).drive();
  });
}

/**
 * Parts of a hand-drawn SVG to point at: spot(x, y, width, height) lays a clear box over that part, in the drawing’s
 * own units. attach() puts the boxes back after a redraw; remove() takes them away.
 */
export function spotter(svg) {
  const boxes = [];
  return {
    spot(x, y, width, height) {
      const attrs = { x, y, width, height, fill: "none", "aria-hidden": "true" };
      const box = svgEl("rect", attrs, null, svg);
      boxes.push(box);
      return box;
    },
    attach: () => svg.append(...boxes),
    remove: () => boxes.forEach((box) => box.remove()),
  };
}
