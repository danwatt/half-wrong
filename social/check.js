// Prints every figure the cards use: node social/check.js
globalThis.window = globalThis; // data.js sets window.HIST
require("../data.js");
const { BOOK, LAST, inflation, returns, perfectWorld } = require("./models.js");

const pct = (v, digits = 1) => (100 * v).toFixed(digits) + "%";
const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
/** Prints its parts on one line, with a bar between them. */
const print = (...parts) => console.log(parts.join(" | "));

function printInflation() {
  const { century, before, seventies, since, years, above, aboveSince, stretches } = inflation;
  print(
    `INFLATION 1926-${LAST} ${pct(century)}`,
    `before ${pct(before)}`,
    `1973-2002 ${pct(seventies)}`,
    `since ${pct(since)}`,
  );
  print(
    `  years above 4%: ${above.length} of ${years.length}`,
    `since book: ${aboveSince.join(",")}`,
  );
  for (const [n, all] of Object.entries(stretches)) {
    const hot = all.filter((s) => s.rate > BOOK.inflation);
    const latest = all.at(-1);
    print(
      `  ${n}y stretches above 4%: ${hot.length} of ${all.length}`,
      `last above ends ${hot.length ? hot.at(-1).end : "-"}`,
      `latest ${latest.start}-${latest.end} ${pct(latest.rate)}`,
    );
  }
}

function printReturns() {
  const { before, since, tenThousand } = returns;
  print(
    `RETURNS S&P 1926-2002 avg ${pct(before.average)} cagr ${pct(before.compounded)}`,
    `since avg ${pct(since.average)} cagr ${pct(since.compounded)}`,
  );
  print(
    `  $10k 1926-2002 actual ${money(tenThousand.actual)} at avg ${money(tenThousand.atAverage)}`,
  );
}

function printPerfectWorld() {
  const { safeRate, safe, monthly, january, yearOneTarget } = perfectWorld;
  print(
    `TIMING safe ${pct(safeRate, 2)} ${money(safe.firstYearPay)}`,
    `monthly 8% gone yr ${monthly.gone}`,
    `jan1 gone yr ${january.gone}`,
    `safe gone ${safe.gone}`,
    `need for 40k ${money(perfectWorld.nestEggNeeded)}`,
    `yr1 growth ${pct(perfectWorld.firstYearGrowth, 2)}`,
  );
  print(`BREAKOUTS need ${money(yearOneTarget)}`);
  for (const t of perfectWorld.timings) {
    const short = yearOneTarget - t.yearOneEnd;
    print(
      `  ${t.name.padEnd(20)} factor ${t.factor.toFixed(4)} safe ${pct(t.safeRate, 2)} ${money(t.safeRate * BOOK.nestEgg)}`,
      `year-one end ${money(t.yearOneEnd)} short ${money(short)}`,
      `start needed ${money(t.nestEggNeeded)}`,
      `8% lasts to year ${t.gone}`,
      `path end ${money(t.yearOnePath.at(-1)[1])}`,
    );
  }
  const months = perfectWorld.missedGrowth.map((v) => pct(v, 2)).join(" ");
  print(`  months ${months} avg ${pct(perfectWorld.averageMissed, 2)}`);
}

printInflation();
printReturns();
printPerfectWorld();
