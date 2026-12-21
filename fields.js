// Shared by the three calculator pages (calculator/, year-by-year/, every-time/): their number fields, and the bar that
// gives the answer on small screens. The layout they share is .cx-app in style.css.
// Dollar fields (data-money) are text, so they can show commas; their limits are in data-min, data-max and data-step.
// Other number fields use the ordinary min and max.
export const isMoney = (i) => i.dataset.money != null;
export const parseNumber = (raw) => parseFloat(String(raw).replace(/[$,\s]/g, ""));
const limit = (i, end) => { const v = parseFloat(isMoney(i) ? i.dataset[end] : i[end]); return isFinite(v) ? v : end === "min" ? -Infinity : Infinity; };
export const clampField = (i, v) => Math.min(limit(i, "max"), Math.max(limit(i, "min"), v));
export const showField = (i, v) => { i.value = isMoney(i) ? v.toLocaleString("en-US", { maximumFractionDigits: 2 }) : v; };

/** The up and down arrow keys step a dollar field, as they do a number field. get() is its value, set(v) changes it. */
export function stepMoney(i, get, set) {
  i.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (!d) return;
    e.preventDefault(); set(clampField(i, get() + d * +i.dataset.step)); showField(i, get());
  });
}

/** The bar at the bottom of the screen (#peek), shown until the results heading scrolls into view. Returns set(html). */
export function peekBar(target) {
  const bar = document.getElementById("peek"), text = document.getElementById("peek-text");
  // the margin counts everything above the screen as in view, so only a heading still below it turns the bar on
  new IntersectionObserver((es) => bar.classList.toggle("is-on", !es[es.length - 1].isIntersecting), { rootMargin: "1000000px 0px 0px 0px" }).observe(target);
  // scrolled by hand: following the link would replace the plan kept in the address
  bar.addEventListener("click", (e) => { e.preventDefault(); target.scrollIntoView(); });
  return (html) => { text.innerHTML = html; };
}
