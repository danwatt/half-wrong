// Shared by the three calculator pages (calculator/, year-by-year/, every-time/): their number fields, and the bar that
// gives the answer on small screens. The layout they share is .cx-app in style.css.
// Dollar fields (data-money) are text, so they can show commas; their limits are in data-min, data-max and data-step.
// Other number fields use the ordinary min and max.
export const isMoney = (input) => input.dataset.money != null;
export const parseNumber = (raw) => parseFloat(String(raw).replace(/[$,\s]/g, ""));

/** A field’s limit at one end, "min" or "max"; without one, nothing is out of range. */
function limit(input, end) {
  const value = parseFloat(isMoney(input) ? input.dataset[end] : input[end]);
  if (isFinite(value)) return value;
  return end === "min" ? -Infinity : Infinity;
}
export const clampField = (input, value) =>
  Math.min(limit(input, "max"), Math.max(limit(input, "min"), value));

export function showField(input, value) {
  input.value = isMoney(input)
    ? value.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : value;
}

/** The up and down arrow keys step a dollar field, as they do a number field. get() is its value, set(v) changes it. */
export function stepMoney(input, get, set) {
  const DIRECTION = { ArrowUp: 1, ArrowDown: -1 };
  input.addEventListener("keydown", (e) => {
    const direction = DIRECTION[e.key];
    if (!direction) return;
    e.preventDefault();
    set(clampField(input, get() + direction * Number(input.dataset.step)));
    showField(input, get());
  });
}

/** The bar at the bottom of the screen (#peek), shown until the results heading scrolls into view. Returns set(html). */
export function peekBar(target) {
  const bar = document.getElementById("peek");
  const text = document.getElementById("peek-text");
  // the margin counts everything above the screen as in view, so only a heading still below it turns the bar on
  const observer = new IntersectionObserver(
    (entries) => bar.classList.toggle("is-on", !entries.at(-1).isIntersecting),
    { rootMargin: "1000000px 0px 0px 0px" },
  );
  observer.observe(target);
  // scrolled by hand: following the link would replace the plan kept in the address
  bar.addEventListener("click", (e) => {
    e.preventDefault();
    target.scrollIntoView();
  });
  return (html) => {
    text.innerHTML = html;
  };
}
