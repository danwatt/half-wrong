// The walkthrough’s steps: one stretch, picked out in all three charts, to show that they are the same stretches. The
// words come from the plan on screen.
import { $ } from "../common.js";
import { drawsLines } from "./balance-chart.js";
import { count, shortMoney } from "./numbers.js";
import { yearRanOut } from "./outcomes.js";

/** pick(focus) returns a function that picks out those pairs on the charts, or none of them for null. */
export function chartSteps(run, pick) {
  const example = pickExample(run);
  const { saving, retirement } = example;
  const enter = pick({ s: saving.start, t: retirement.start });
  return [
    {
      el: $("#path-plot"),
      enter: pick(null),
      title: "Your plan, over and over",
      text: describeLines(run),
    },
    {
      el: $("#path-plot"),
      enter,
      title: "One stretch, picked out",
      text: describeExample(run, example),
    },
    run.savingYears && {
      el: findBar("#sv", saving.start),
      enter,
      title: "The same stretch, saving",
      text: describeSavingBar(run, example),
    },
    {
      el: findBar("#rt", retirement.start),
      enter,
      title: "The same stretch, retired",
      text: describeRetirementBar(run, example),
    },
    {
      el: $("#seg-mode"),
      enter,
      title: "Two ways to use history",
      text: "One continuous run saves and then retires through years in the order they happened. Mix and match pairs every saving stretch with every retirement, so a long plan has more to go on.",
    },
  ].filter(Boolean);
}

/** The pair with the most money at retirement that still ran out, or if none did, the one with the most money. */
function pickExample({ pairs }) {
  const ranOut = pairs.filter((pair) => pair.retirement.ranOut);
  const candidates = ranOut.length ? ranOut : pairs;
  return candidates.reduce((most, pair) => (pair.start > most.start ? pair : most));
}

/** Finds the bar for a year when its step opens, since the charts are drawn again in between. */
const findBar = (chart, year) => () =>
  $(`${chart} [data-ts-key="bars:object:null:number:${year}"]`) || $(chart);

// ---------- the words
function describeLines(run) {
  const typical = " The thick solid line is the typical balance each year.";
  const pairs = run.pairs.length;
  if (!drawsLines(run)) {
    return `Your plan has ${count(pairs)} pairs, too many to draw a line for each. The darker band holds the middle 80% of them, and the lighter one holds them all.${typical}`;
  }
  const { savingYears, retirementYears } = run;
  const colors = " Blue kept up with prices, pale red lasted but shrank, and red ran out.";
  if (run.continuous) {
    const howMany = pairs === 1 ? "Only one stretch fits" : `There are ${pairs} of them`;
    return `Each line is your plan run through ${savingYears + retirementYears} real years in a row. ${howMany}.${colors}${typical}`;
  }
  const what = savingYears ? "saving stretch paired with one retirement" : "retirement";
  return `Each line is one ${what}. There are ${pairs} of them.${colors}${typical}`;
}

function describeExample(run, { saving, retirement, start, end }) {
  const { savingYears, retirementYears } = run;
  const savedYears = `${saving.start} to ${saving.start + savingYears - 1}`;
  let text;
  if (run.continuous || !savingYears) {
    const saved = savingYears ? `saved from ${savedYears}, then ` : "";
    const balance = start > 0 ? ` with ${shortMoney(start)}` : "";
    text = `This one ${saved}retired in January ${retirement.start}${balance}. `;
  } else {
    text = `This pair saves through the years ${savedYears}, which comes to ${shortMoney(start)}, then lives on it through the years from ${retirement.start}. `;
  }
  if (retirement.ranOut) {
    return `${text}The money ran out in ${yearRanOut(retirement)}, year ${retirement.ranOut} of ${retirementYears}.`;
  }
  const left = start > 0 ? `, with ${shortMoney(end)} left` : "";
  return `${text}The money lasted all ${retirementYears} years${left}.`;
}

function describeSavingBar(run, { saving, retirement, start }) {
  let text = `Here it is again, at ${saving.start}, the year saving began. The height is the balance on the day they retired.`;
  if (!run.continuous) return text;
  text += " The color is how the retirement that followed turned out.";
  const biggest =
    run.savings.length > 1 && run.savings.every((s) => run.shown(s.balance, s.prices) <= start);
  if (biggest && retirement.ranOut) {
    text += " This was the biggest balance of all, and it still ran out.";
  }
  return text;
}

function describeRetirementBar(run, { retirement }) {
  const height = retirement.ranOut
    ? "A short red bar under the line means the money ran out. For the ones that lasted, the height is"
    : "The height is";
  return `And again at ${retirement.start}, the year they retired. ${height} what was left at the end, as a multiple of the balance on the day they retired. Click any ${drawsLines(run) ? "line or bar" : "bar"} to pick out a stretch yourself.`;
}
