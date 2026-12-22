// How a stretch turned out, "kept", "shrank" or "out": its color, its label, and what its tip says.
import { money, pct } from "../common.js";
import { cssVar } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

export const LABEL = {
  kept: "Lasted and kept up with prices",
  shrank: "Lasted, but shrank after inflation",
  out: "Ran out of money",
};
export const SHORT_LABEL = { kept: "Kept up", shrank: "Lasted, but shrank", out: "Ran out" };

// ---------- colors: resolved to rgb, since the balance chart sets them as stroke attributes
export const COLORS = {};

/** Reads the colors again; call it at the start and after a theme change. */
export function readColors() {
  const probe = document.createElement("span");
  // under "reduce motion" Bluebonnet gives everything a very short transition, and a color read during one is the old color
  probe.style.transition = "none";
  document.body.appendChild(probe);
  const resolve = (color) => {
    probe.style.color = color;
    return getComputedStyle(probe).color;
  };
  COLORS.kept = resolve(cssVar("chart-1")); // azure
  COLORS.out = resolve(cssVar("chart-3")); // red
  // a pale red
  COLORS.shrank = resolve(
    `color-mix(in srgb, ${cssVar("chart-3")} 35%, ${cssVar("surface-raised")})`,
  );
  COLORS.saving = resolve(cssVar("chart-5")); // teal: saving bars in the mix, which have no one outcome
  probe.remove();
}

// ---------- tips
/** The calendar year a retirement ran out of money. */
export const yearRanOut = ({ start, ranOut }) => start + ranOut - 1;
export const ranOutText = (run, retirement) =>
  `Ran out in ${yearRanOut(retirement)}, year ${retirement.ranOut} of ${run.retirementYears}`;

/**
 * What the tip for a pair says: a title, a line under it, how it turned out (text and a color), label and value rows,
 * and a closing line. The balance chart and the bar charts each lay it out their own way.
 */
export function pairTip(run, pair) {
  const { savingYears, retirementYears } = run;
  const { saving, retirement, outcome } = pair;
  const lastSaved = saving.start + savingYears - 1;
  const lastRetired = retirement.start + retirementYears - 1;
  const lastFullYear = retirement.ranOut ? yearRanOut(retirement) - 1 : lastRetired;

  const savingRows = [
    ["Put in", money(saving.putIn)],
    [`Returns, ${saving.start}–${lastSaved}`, `${pct(saving.rate)} a year`],
  ];
  return {
    title: savingYears
      ? `Saved ${saving.start}–${lastSaved}, retired January ${retirement.start}`
      : `Retired January ${retirement.start}`,
    sub: `${retirementYears} years of retirement, through ${lastRetired}`,
    status: [outcome === "out" ? ranOutText(run, retirement) : LABEL[outcome], COLORS[outcome]],
    rows: [
      ...(savingYears ? savingRows : []),
      ["Balance at retirement", money(pair.start)],
      ["First year’s pay", `${money(pair.pay)} (${money(pair.monthlyPay)}/mo)`],
      retirement.rate != null && [
        `Returns, ${retirement.start}–${lastFullYear}`,
        `${pct(retirement.rate)} a year`,
      ],
      ["Paid out in all", money(pair.paid)],
      !retirement.ranOut && [`Left at the end of ${lastRetired}`, money(pair.end)],
    ],
    foot: run.real
      ? `In dollars of January ${savingYears ? saving.start : retirement.start}`
      : null,
  };
}
