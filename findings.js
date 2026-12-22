// The site’s findings: every number the claims table on the home page states, computed from the data with the same
// rules the pages use (laid out on model/). Reads HIST (data.js) and FUNDS (explainer-4/funds.js).
// Nothing here is typed in by hand except the book’s own figures.
//
// In a page: load data.js, explainer-4/funds.js, then this file. Any element with data-f="key" gets the finding’s
// text. The text typed in the page stays as the fallback; when it no longer matches, the page shows the computed value
// and the console says which one drifted.
// In Node: `node findings-check.js` prints every finding and lists every data-f in the site that has drifted.
// It runs in both places, so it is a classic script and keeps its own copies of the helpers in common.js.
(function (root) {
  "use strict";
  const { HIST, FUNDS } = root;
  const FIRST = 1926; // the S&P 500’s record starts here
  const FIRST_DAMODARAN = 1928; // and Damodaran’s yearly series, used on twelve/, starts here
  const LAST = HIST.last;
  const BOOK = 2003; // the book came out in September 2003: stretches ending by 2002 are "before"

  // ---------- the book’s own figures
  const NEST_EGG = 5e5; // the retirement example: $500,000, spending $40,000 the first year
  const FIRST_YEAR_PAY = 4e4;
  const DEPOSIT = 625; // the saving example: $625 a month for 40 years
  const SAVING_YEARS = 40;
  const BOOK_SUM = 7588545; // what the book says that comes to

  // ---------- the three investments
  const TICKERS = FUNDS.funds.map((fund) => fund.ticker);
  const SP500 = { key: "sp", first: FIRST, returnIn: (y) => HIST.stocks[y - HIST.first] };
  const VFINX = {
    key: "vf",
    first: FUNDS.first,
    returnIn: (y) => FUNDS.compare.SP[y - FUNDS.first],
  };
  const FOUR_FUNDS = {
    key: "four",
    first: FUNDS.first,
    returnIn: (y) =>
      TICKERS.reduce((sum, t) => sum + FUNDS.returns[t][y - FUNDS.first], 0) / TICKERS.length,
  };
  const inflation = (y) => HIST.infl[y - HIST.first];

  // ---------- arithmetic
  const range = (from, to) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  const monthlyRate = (yearly) => Math.pow(1 + yearly, 1 / 12) - 1;
  const median = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  const countWhere = (list, test) => list.filter(test).length;
  /** What $1 becomes over n years from a start year. */
  const growth = (series, start, n) =>
    range(start, start + n - 1).reduce((g, y) => g * (1 + series.returnIn(y)), 1);
  /** How many times over prices rose. */
  const priceRise = (from, to) => range(from, to).reduce((p, y) => p * (1 + inflation(y)), 1);
  const inflationRate = (from, to) => Math.pow(priceRise(from, to), 1 / (to - from + 1)) - 1;

  // ---------- formats, as the home page writes them
  const pct = (v, digits = 1) => (v < 0 ? "−" : "") + Math.abs(100 * v).toFixed(digits) + "%";
  const share = (k, n) => Math.round((100 * k) / n) + "%";
  const money = (v) => "$" + Math.round(v).toLocaleString("en-US");
  const cents = (v) => "$" + v.toFixed(2);
  const inMillions = (v, digits = 2) => "$" + (v / 1e6).toFixed(digits);
  const millions = (v, digits) => inMillions(v, digits) + " million";
  const toThousand = (v) => money(Math.round(v / 1000) * 1000);
  const of = (k, n) => `${k} of ${n}`;
  const allOr = (k, n) => (k === n ? "all " + n : of(k, n));
  const list = (items) =>
    items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

  // ---------- where the findings collect: the text pages show, and the number behind it where there is one
  const text = {};
  const value = {};
  const put = (key, shown, number) => {
    text[key] = String(shown);
    value[key] = number;
  };

  /** Inflation, compounded over each stretch (inflation/). */
  function findInflation() {
    const putRate = (key, from, to) => {
      const rate = inflationRate(from, to);
      put(key, pct(rate), rate);
    };
    putRate("infl.before", FIRST, BOOK - 1);
    putRate("infl.seventies", 1973, BOOK - 1);
    putRate("infl.since", BOOK, LAST);
    putRate("infl.century", FIRST, LAST);

    const aboveFour = (y) => inflation(y) > 0.04;
    put("infl.aboveSince", list(range(BOOK, LAST).filter(aboveFour)));
    const years = range(FIRST, LAST);
    const above = countWhere(years, aboveFour);
    const ratio = above / years.length;
    const aboutAQuarter = ratio > 0.2 && ratio < 0.3;
    put("infl.aboveShare", aboutAQuarter ? "A quarter" : share(above, years.length), ratio);

    for (const n of [30, 40]) {
      const ends = range(FIRST + n - 1, LAST);
      const endsAbove = ends.filter((end) => inflationRate(end - n + 1, end) > 0.04);
      put(`infl.above${n}`, of(endsAbove.length, ends.length));
      put(`infl.lastAboveEnd${n}`, Math.max(...endsAbove));
    }
  }

  /**
   * 12% a year: $10,000 against every real 30 and 40-year stretch (twelve/). The S&P 500 runs from 1928 here, the
   * start of Damodaran’s yearly series; the funds from 1977.
   */
  function findTwelvePercent() {
    for (const n of [30, 40]) {
      const target = 1e4 * Math.pow(1.12, n);
      put(`twelve.target${n}`, money(target), target);
      put(`twelve.half${n}`, money(target / 2), target / 2);

      const tally = (series, firstStart, lastEnd) => {
        const starts = range(firstStart, lastEnd - n + 1);
        const ends = starts.map((start) => 1e4 * growth(series, start, n));
        return {
          n: starts.length,
          hit: countWhere(ends, (v) => v >= target),
          half: countWhere(ends, (v) => v >= target / 2),
        };
      };
      const endedSince = (series) => tally(series, Math.max(series.first, BOOK - n + 1), LAST);

      const before = tally(SP500, FIRST_DAMODARAN, BOOK - 1);
      const after = endedSince(SP500);
      const four = endedSince(FOUR_FUNDS);
      for (const [name, t] of Object.entries({ before, after })) {
        put(`twelve.${name}${n}.hit`, of(t.hit, t.n));
        put(`twelve.${name}${n}.hitShare`, share(t.hit, t.n));
        put(`twelve.${name}${n}.half`, of(t.half, t.n));
        put(`twelve.${name}${n}.halfShare`, share(t.half, t.n));
      }
      put(`twelve.four${n}.hit`, of(four.hit, four.n));
      put(`twelve.four${n}.hitShare`, share(four.hit, four.n));
      put(`twelve.four${n}.allHalf`, four.half === four.n ? "all" : of(four.half, four.n));

      // the typical stretch: the middle one by what $10,000 became, every stretch in the record
      const typicalRate = (series, first) =>
        median(
          range(first, LAST - n + 1).map((start) => Math.pow(growth(series, start, n), 1 / n) - 1),
        );
      const typical = typicalRate(SP500, FIRST_DAMODARAN);
      const typicalFour = typicalRate(FOUR_FUNDS, FUNDS.first);
      put(`twelve.median${n}`, pct(typical), typical);
      put(`twelve.fourMedian${n}`, pct(typicalFour), typicalFour);
    }
  }

  /**
   * One retirement (eight/): the nest egg pays its yearly amount in twelve checks at the end of each month, each
   * year’s return spread evenly over its months, raised each January by the past year’s inflation.
   */
  function retire(series, start, years) {
    let balance = NEST_EGG;
    let pay = FIRST_YEAR_PAY;
    let prices = 1;
    for (let y = start; y < start + years; y++) {
      const rate = monthlyRate(series.returnIn(y));
      for (let month = 0; month < 12; month++) {
        balance *= 1 + rate;
        if (balance < pay / 12) return { start, outcome: "out", year: y - start + 1 };
        balance -= pay / 12;
      }
      prices *= 1 + inflation(y);
      pay *= 1 + inflation(y);
    }
    return { start, outcome: balance / prices >= NEST_EGG ? "kept" : "shrank" };
  }
  /** Every retirement of a length that ended from one year to another. */
  const retirementsEnding = (series, years, from, to) =>
    range(Math.max(series.first, from - years + 1), to - years + 1).map((start) =>
      retire(series, start, years),
    );
  const ranOut = (r) => r.outcome === "out";
  const keptUp = (r) => r.outcome === "kept";

  function findRetirements() {
    // finished before the book
    for (const years of [30, 40]) {
      const all = retirementsEnding(SP500, years, FIRST + years - 1, BOOK - 1);
      const out = all.filter(ranOut);
      put(`ret.before${years}.n`, all.length);
      put(`ret.before${years}.kept`, countWhere(all, keptUp));
      put(`ret.before${years}.out`, out.length);
      put(`ret.before${years}.lasted`, all.length - out.length);
      if (years === 30) {
        const earliest = out.reduce((a, r) => (r.year < a.year ? r : a));
        put("ret.before30.typicalYear", median(out.map((r) => r.year)));
        put("ret.before30.earliestYear", earliest.year);
        put("ret.before30.earliestStart", earliest.start);
      }
    }

    // finished since
    for (const series of [SP500, VFINX, FOUR_FUNDS]) {
      const all = retirementsEnding(series, 30, BOOK, LAST);
      const kept = countWhere(all, keptUp);
      const out = countWhere(all, ranOut);
      const key = `ret.after30.${series.key}`;
      put(`${key}.n`, all.length);
      put(`${key}.kept`, kept);
      put(`${key}.out`, out);
      put(`${key}.lasted`, allOr(all.length - out, all.length));
      put(`${key}.keptOf`, allOr(kept, all.length));
    }

    // the same S&P 500 years as the funds’ record (began 1977 to 1996), and every finished one back to 1926
    const sameYears = range(FUNDS.first, LAST - 29).map((start) => retire(SP500, start, 30));
    const every = retirementsEnding(SP500, 30, FIRST + 29, LAST);
    put("ret.after30.sp77.kept", countWhere(sameYears, keptUp));
    put("ret.all30.sp.n", every.length);
    put("ret.all30.sp.kept", countWhere(every, keptUp));
    put("ret.all30.sp.out", countWhere(every, ranOut));

    // right after the book: every 30-year retirement from 2004 to 2008, on all three, ran out; in which year
    const rightAfter = [SP500, VFINX, FOUR_FUNDS].flatMap((series) =>
      range(2004, 2008).map((start) => retire(series, start, 30)),
    );
    const outYears = rightAfter.filter(ranOut).map((r) => r.year);
    put("ret.after.0408.allOut", rightAfter.every(ranOut) ? "yes" : "no");
    put("ret.after.0408.years", `${Math.min(...outYears)} to ${Math.max(...outYears)}`);
  }

  /** The perfect world: exactly 12% and 4% a year, checks at the end of each month (year-one/). */
  function findPerfectWorld() {
    const rate = monthlyRate(0.12);
    // what a year of monthly checks costs by December, against taking the same total out at the end
    const cost = (Math.pow(1 + rate, 12) - 1) / (12 * rate);
    put("ideal.safe", pct(0.08 / cost, 2), 0.08 / cost);

    let balance = NEST_EGG;
    let pay = FIRST_YEAR_PAY;
    let year = 0;
    while (balance > 0 && year < 200) {
      year++;
      for (let month = 0; month < 12; month++) balance = balance * (1 + rate) - pay / 12;
      pay *= 1.04;
    }
    put("ideal.gone", year);
  }

  /** One saver: a deposit at the start of each month for 40 years. real: the end in first-year dollars. */
  function save(series, start) {
    let balance = 0;
    let prices = 1;
    for (let y = start; y < start + SAVING_YEARS; y++) {
      const rate = monthlyRate(series.returnIn(y));
      for (let month = 0; month < 12; month++) balance = (balance + DEPOSIT) * (1 + rate);
      prices *= 1 + inflation(y);
    }
    return { start, balance, real: balance / prices };
  }

  /** Saving $625 a month for 40 years (half-wrong/). */
  function findSaving() {
    // at one steady monthly rate
    const steady = (rate) =>
      ((DEPOSIT * (Math.pow(1 + rate, SAVING_YEARS * 12) - 1)) / rate) * (1 + rate);
    const twelve = steady(monthlyRate(0.12));
    const onePerMonth = steady(0.01);
    // each deposit at the end of its month, as in Ramsey’s calculator
    const endOfMonth = onePerMonth / 1.01;
    put("save.steady12", millions(twelve, 1).replace(".0 ", " "), twelve);
    put("save.monthly1", millions(onePerMonth), onePerMonth);
    put("save.monthly1End", millions(endOfMonth), endOfMonth);

    // the steady rate behind the book’s sum, found by halving the gap
    let low = 0.005;
    let high = 0.02;
    for (let k = 0; k < 80; k++) {
      const middle = (low + high) / 2;
      if (steady(middle) < BOOK_SUM) low = middle;
      else high = middle;
    }
    const bookRate = Math.pow(1 + (low + high) / 2, 12) - 1;
    put("save.bookRate", pct(bookRate, 2), bookRate);

    // through the real years
    const saversEnding = (series, from, to) =>
      range(Math.max(series.first, from - SAVING_YEARS + 1), to - SAVING_YEARS + 1).map((start) =>
        save(series, start),
      );
    const reachedBook = (saver) => saver.balance >= BOOK_SUM;
    const reachedFour = (saver) => saver.balance >= 4e6;
    const realRange = (savers) => {
      const real = savers.map((saver) => saver.real);
      return `${inMillions(Math.min(...real))} to ${inMillions(Math.max(...real), 1)} million`;
    };

    const before = saversEnding(SP500, FIRST + SAVING_YEARS - 1, BOOK - 1);
    const hitBefore = before.filter(reachedBook);
    put("save.before.n", before.length);
    put("save.before.hit", hitBefore.length);
    put("save.before.hitYears", list(hitBefore.map((saver) => saver.start)));
    put("save.before.four", countWhere(before, reachedFour));
    put("save.before.real", realRange(before));

    const after = saversEnding(SP500, BOOK, LAST);
    const fourFunds = saversEnding(FOUR_FUNDS, BOOK, LAST);
    const vfinx = saversEnding(VFINX, BOOK, LAST);
    put("save.after.n", after.length);
    put("save.after.hit", countWhere(after, reachedBook) || "None");
    put("save.after.four", countWhere(after, reachedFour));
    // every 40-year saver who finished after the book, on all three
    put("save.after.real", realRange([...after, ...fourFunds, ...vfinx]));
    put("save.after.fourFunds", of(countWhere(fourFunds, reachedFour), fourFunds.length));
    put("save.after.vf", of(countWhere(vfinx, reachedFour), vfinx.length));

    const every = saversEnding(SP500, FIRST + SAVING_YEARS - 1, LAST);
    put("save.all.hit", of(countWhere(every, reachedBook), every.length));
  }

  /** How many stretches there are, and how many had ended when the book came out (stretches/). */
  function findStretches() {
    const records = { sp: FIRST, sp28: FIRST_DAMODARAN, funds: FUNDS.first };
    for (const n of [20, 30, 40]) {
      for (const [name, first] of Object.entries(records)) {
        const ends = range(first + n - 1, LAST);
        const before = countWhere(ends, (y) => y < BOOK);
        put(`str.${name}${n}.n`, ends.length);
        put(`str.${name}${n}.before`, before || "None", before);
        put(`str.${name}${n}.after`, ends.length - before);
      }
    }
  }

  /**
   * What a dollar buys: how many times over prices rose in a stretch, and one saver in both kinds of dollars
   * (after-inflation/).
   */
  function findPrices() {
    const millionBuys = (rise) => toThousand(1e6 / rise);
    for (const n of [30, 40]) {
      const stretches = range(FIRST, LAST - n + 1).map((start) => ({
        start,
        rise: priceRise(start, start + n - 1),
      }));
      const byRise = [...stretches].sort((a, b) => a.rise - b.rise);
      const picks = { least: byRise[0], last: stretches.at(-1), most: byRise.at(-1) };
      for (const [name, { start, rise }] of Object.entries(picks)) {
        put(`px.${n}.${name}.years`, `${start}–${start + n - 1}`);
        put(`px.${n}.${name}`, cents(rise), rise);
        put(`px.${n}.${name}.buys`, millionBuys(rise));
      }
      put(`px.${n}.book`, cents(1.04 ** n));
      put(`px.${n}.book.buys`, millionBuys(1.04 ** n));
    }

    // the latest 40-year saver
    const start = LAST - SAVING_YEARS + 1;
    const { balance, real } = save(SP500, start);
    let prices = 1; // at each January
    let putIn = 0; // in first-year dollars
    let lastPrices = 1;
    for (let y = start; y <= LAST; y++) {
      putIn += (12 * DEPOSIT) / prices;
      lastPrices = prices;
      prices *= 1 + inflation(y);
    }
    put("px.saver.start", start);
    put("px.saver.plain", millions(balance), balance);
    put("px.saver.real", millions(real), real);
    put("px.saver.lastDeposit", money(DEPOSIT / lastPrices));
    put("px.saver.putIn", toThousand(putIn));
    put("px.bookSum", millions(BOOK_SUM / 1.04 ** SAVING_YEARS));
  }

  /** Fills the page: data-f="key" gets the finding; the typed text is the fallback. */
  function fillPage() {
    for (const el of document.querySelectorAll("[data-f]")) {
      const key = el.dataset.f;
      if (!(key in text)) {
        console.warn(`findings.js: no finding "${key}"`);
      } else if (el.textContent !== text[key]) {
        console.warn(`findings.js: "${key}" was typed as "${el.textContent}", now "${text[key]}"`);
        el.textContent = text[key];
      }
    }
  }

  findInflation();
  findTwelvePercent();
  findRetirements();
  findPerfectWorld();
  findSaving();
  findStretches();
  findPrices();

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fillPage);
    else fillPage();
  }
  const FINDINGS = { text, value, LAST };
  if (typeof module !== "undefined") module.exports = FINDINGS;
  else root.FINDINGS = FINDINGS;
})(typeof window !== "undefined" ? window : globalThis);
