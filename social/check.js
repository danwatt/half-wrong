// Prints every figure the cards use: node social/check.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..");
globalThis.window = globalThis;
for (const f of ["data.js"]) vm.runInThisContext(fs.readFileSync(path.join(dir, f), "utf8"));
delete globalThis.window;
const M = require("./models.js");
const p = (v, d = 1) => (100 * v).toFixed(d) + "%", $ = (v) => "$" + Math.round(v).toLocaleString("en-US");
const { inflation: I, returns: R, timing: Tm } = M;
console.log("INFLATION 1926-" + M.LAST, p(I.century), "| before", p(I.before), "| 1973-2002", p(I.seventies), "| since", p(I.since));
console.log("  years above 4%:", I.above.length, "of", I.years.length, "| since book:", I.aboveSince.join(","));
for (const n of [5, 10, 30, 40]) { const w = I.roll[n], up = w.filter((o) => o.v > 0.04), l = w[w.length - 1]; console.log("  " + n + "y stretches above 4%:", up.length, "of", w.length, "| last above ends", up.length ? up[up.length - 1].end : "-", "| latest", l.start + "-" + l.end, p(l.v)); }
console.log("RETURNS S&P 1926-2002 avg", p(R.spBefore.avg), "cagr", p(R.spBefore.cagr), "| since avg", p(R.spSince.avg), "cagr", p(R.spSince.cagr));
console.log("  $10k 1926-2002 actual", $(R.tenK.actual), "at avg", $(R.tenK.atAvg));
console.log("TIMING safe", p(Tm.safeRate, 2), $(Tm.safe.first), "| monthly 8% gone yr", Tm.monthly.gone, "| jan1 gone yr", Tm.jan1.gone, "| safe gone", Tm.safe.gone, "| need for 40k", $(Tm.needFor40k), "| yr1 growth", p(Tm.firstYearGrowth, 2));
console.log("BREAKOUTS need", $(Tm.need));
Tm.TIMINGS.forEach((t) => console.log(" ", t.name.padEnd(20), "factor", t.factor.toFixed(4), "safe", p(t.safeRate, 2), $(t.safeRate * 5e5), "| year-one end", $(t.end1), "short", $(Tm.need - t.end1), "| start needed", $(t.startNeeded), "| 8% lasts to year", t.gone, "| path end", $(t.path[t.path.length - 1][1])));
console.log("  months", Tm.months.map((v) => p(v, 2)).join(" "), "avg", p(Tm.months.reduce((a, b) => a + b) / 12, 2));
