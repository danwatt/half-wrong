# Checking *The Total Money Makeover*'s retirement math: findings so far

A handoff note to pick this work up in a fresh session. It covers what the book claims, what the data says, where
the data comes from, how the models work, what each page in this folder shows, and what is still open.

Everything lives in `data/retirement-sequence-risk/` on the `retirement-sequence-risk` branch (pushed). Explainer 5
and the motion-graphic video sources are parked on `retirement-half-wrong-media` (pushed, not merged, not linked).
The figures below come from the pages and `social/check.js` (`node social/check.js` prints every one).

## The claim

Ramsey, *The Total Money Makeover*, chapter 9 (first published September 2003):

> “…You are secure and will leave a nice inheritance when you can live off of 8 percent of your nest egg per year.
> If you make 12 percent on your money [on] average and inflation steals 4 percent, 8 percent is a dream number. …
> You get a cost-of-living raise from your nest egg every year. If you can live with dignity on $40,000, you need a
> nest egg of only $500,000.”

And the saving side, from the same book (Joe and Suzy):

> “If Joe and Suzy invest $625 per month with no match into Roth IRAs from age thirty to age seventy, they will have
> $7,588,545 tax-FREE! … What if I'm half wrong? What if you end up with only $4 million? What if I'm six times
> wrong?”

The book's four funds, 25% each: growth and income, growth, international, aggressive growth. Ramsey carefully avoids
naming specific funds, but based on personal experience with a Ramsey endorsed provider, the Amrican Funds Class A
shares that fit these categories are: AIVSX, AGTHX, CWGIX, ANWPX.

That gives four testable claims:
1. stocks earn 12% a year
2. prices rise 4% a year
3. you can spend 8% a year
4. and you get a cost-of-living raise every year.

Plus the saving claim: $625 a month for 40 years becomes $7.59 million.

## Verdicts (the "What if I'm half wrong?" page)

| Claim | Verdict | Short version |
|---|---|---|
| Prices rise 4% a year | **Holds up** | Inflation was 2.9% a year 1926–2025: 3.0% before the book, 2.6% since. 25 of 100 years topped 4%; since the book only 2007, 2021 and 2022. 4% is the safe side to miss on. The 1973–2002 stretch ran 4.9%. |
| Stocks earn 12% a year | **Half right** | As a simple average, yes: the S&P 500 averaged 11.9% (1926–2002) and 12.7% since. Compounded, what money actually grows at, it was 10.0% and 11.3%. Only 19 of 71 thirty-year S&P stretches since 1926 compounded at 12%+ (2 of 20 since 1977); the four funds 7 of 20, VFINX 2 of 20. |
| $625/month becomes $7.59M | **Half wrong, as the book allows** | Every 40-year stretch since 1977 ended at $3.6–6.1M in plain dollars, none reaching $7.59M; mostly between the "half wrong" $4M and $6M. After inflation, $1.0–2.0M, closer to "six times wrong" ($1.26M). |
| You can spend 8% a year | **Falls short** | Even in a perfect world (12% every year, 4% inflation), spending 8% monthly runs out in year 38; all on January 1, year 31. The most that keeps up when spent monthly is 7.52% ($37,598 from $500K), or $531,937 needed to spend $40K. |
| In real markets | **Falls short, depending on the year** | 30-year retirements at $40K from $500K with actual-CPI raises: S&P 500 kept up in 29 of 71 since 1926 and ran out in 35. Since 1977 the S&P kept up 14 of 20 (2 ran out, 1977 and 1996), VFINX 12 of 20 (2 ran out), the four funds 20 of 20, but all of those started 1977–1996. Every 20/25/30-year retirement starting 2004–2008 has run out (44 of 45; one shrank). Every one from 2009–2013 is on track so far. |

## Key findings in more detail

### Simple average vs compounded

- The book's 12% is a simple average. Money grows at the compounded rate (CAGR), which is lower whenever returns
  swing. $10,000 in the S&P 500 from 1926 to 2002 became $15.2M; at a steady 11.9% it would have been $59.3M.
- Four funds 1977–2002: 15.2% average, 14.4% compounded. Since the book: 12.8% average, 11.2% compounded.
- The S&P's 30-year compounded rates ranged 8.0%–13.6%. Counted by simple average, 43 of 71 thirty-year stretches
  reach 12%.

### The 8% in a perfect world: timing

- The book's math only works if the year's whole 12% arrives before any money is spent.
- Spent monthly, the average dollar leaves early enough to miss 6.39% of growth by year end. Break-even factor
  F = (1+m)((1+m)^12 − 1)/(12m) = 1.0639, with m = 1.12^(1/12) − 1. Safe rate = 8%/F = **7.52%**.
- By timing: all on December 31, 8.00% (the book's implied model); monthly 7.52%; quarterly 7.45%; all on January 1,
  7.14% (8%/1.12).
- 7.69% (1.12/1.04, the "real return" figure Ramsey's own AI suggested) lasts to year 52 drawn monthly, but still
  slowly falls behind.
- Other ways to make monthly spending last at a steady 12%: earn 12.53% instead, or raise the check 3.49% a year
  instead of 4% (by year 30 the check buys 86.7% of what it did).
- Counting 12% as "1% a month" compounds to 12.68%, which is enough. That may be how the book's numbers were built.
  Under the page's rule (flat check on the 1st, raised each January) 1% a month ends year one at $520,715, $715
  over; it gives exactly 8% only with checks paid at the end of each month and raised every month.
- The old `share/` page claimed "8% isn't 12 − 4, it's a multiplication problem". That's wrong: with the money spent
  on December 31, 12% − 4% = 8% is exact ($560,000 − $40,000 = $520,000 = $500,000 × 1.04). The shortfall is timing.

### Why 12 − 4 = 8 doesn't carry over to monthly spending

Worked through in the session that built `social/` and `year-one/`, prompted by outside pushback.

- **Year one, month by month** (`year-one/`): $3,333 out on the 1st, the rest grows 0.9489% a month, prices rise
  0.3274% a month. Growth over the year comes to $57,445. Keeping up takes $20,000 of it ($500,000 → $520,000), which
  leaves $37,445 to spend against $40,000 taken: **$2,555 short**, ending at $517,445.
- **Where the $2,555 goes:** left invested until December 31, the $40,000 would have earned the full 12%, $60,000.
  Each check leaving early takes its own growth with it: January's $3,333 would have earned $400 by year end,
  December's $32. $60,000 − $57,445 = $2,555.
- **Month 1, in the "distributive" framing:** the remainder earns $4,713, inflation claims $1,637, so $3,076 is left
  to spend, but the check was $3,333.
- **The pushback** ("both rates multiply the same balance, so the distributive property makes it a subtraction") is
  right within one compounding period: B·r − B·π = B·(r − π). That's why December 31 gives exactly 8%, and why each
  month leaves B × (0.9489% − 0.3274%) spare. It breaks in converting yearly rates to monthly: a 12th root doesn't
  distribute over subtraction. 1.12^(1/12) − 1 = 0.9489%, not 1%; 1.04^(1/12) − 1 = 0.3274%, not 0.3333%; 12 ×
  (0.9489% − 0.3274%) = 7.46%. The twelve monthly gaps don't add up to the yearly gap, because the yearly 8%
  includes growth on the spare money while it waits for December 31.
- **The monthly gap, compounded:** 0.6215% a month compounds to 7.72% over 12 months (7.46% added up). The real
  return, 1.12 ÷ 1.04 − 1, is 7.69%; it differs slightly because dividing, not subtracting, is the exact way to take
  inflation out (1.009489 ÷ 1.003274 = 1.006195 a month). None is 8%.
- **Which 12%?** If 12% is what the account grows in a year (how S&P returns are measured, and what every page uses),
  monthly spending keeps up at 7.46–7.52%. If it's "1% a month" (a 12% rate quoted per year, compounded monthly), the
  distributive argument gives exactly 8%, but the account then really earns 12.68% a year.
- **Compounding more often moves away from 8%, not toward it.** Most that keeps up:

  | How often | Spare growth × periods | Check raised each January (the page's rule) | Check raised every period |
  |---|---|---|---|
  | Yearly | 8.00% | 8.00% on Dec 31, 7.14% on Jan 1 | — |
  | Monthly | 7.46% | 7.52% | 7.39–7.46% |
  | Daily | 7.41% | 7.554% | 7.41% |
  | Continuous | 7.411% | 7.555% | 7.411% ($37,790 spent in year one) |

  Continuous is the one place the subtraction is exact, in continuous rates: ln 1.12 − ln 1.04 = 11.333% − 3.922% =
  7.411%. Daily with a January raise edges above monthly because the page's monthly checks leave on the 1st, about
  half a month early on average.
- **Break-even return, monthly:** 0.9888% a month (12.53% a year) ends year one at exactly $520,000, with $60,000 of
  growth. Every later year scales by 1.04, so it keeps up for good. Same 12.53% as the "earn more" figure above.
- **Checks rising with prices inside the year** (same $40,000 total, $3,274 in January to $3,394 in December): ends
  $2,539 short instead of $2,555, a $16 gain. 8% runs out one month later (start of year 39); the most that keeps up
  is still 7.52% (first check $3,078). The shape of the checks barely matters; money leaving before December 31 does.
- **Every schedule, from the year-one simulator** ($500K, 12%, 4%, 8%; year-one end, then end of year two vs
  $540,800):

  | Withdrawals | Checks | End of year 1 | End of year 2 | Most that keeps up | 8% runs out |
  |---|---|---|---|---|---|
  | Once a year, Jan 1 | — | −$4,800 | −$10,368 | 7.14% | year 31 |
  | Once a year, Dec 31 | — | even | even | 8.00% | never |
  | Monthly, on the 1st | even | −$2,555 | −$5,519 | 7.52% | year 38 |
  | Monthly, on the 1st | rising | −$2,539 | −$5,485 | 7.52% | year 39 |
  | Twice a month, 1st and 16th | even | −$2,455 | −$5,302 | 7.54% | year 39 |
  | Twice a month, 1st and 16th | rising | −$2,439 | −$5,268 | 7.54% | year 39 |

  The year-two gap is a bit more than double year one's: year two starts behind and the same gap opens on a 4% bigger
  budget.
- `social/monthly-keep-up.xlsx` builds all of this with live formulas: inputs for start, growth, inflation and
  withdrawal rate; 480 months of value and purchasing power for monthly checks vs all-on-December-31; two charts.
  At 8% the December 31 column returns to exactly $500,000 of purchasing power every 12th month; the monthly column
  runs out at month 456 (year 38).

### Sequence of returns

- With no money in or out, order doesn't matter: multiplying the same returns in any order gives the same end.
- With withdrawals, bad years early hurt: each withdrawal is a bigger share of a shrunken balance and misses the
  recovery. With deposits it's the reverse: savers do better with bad years early.
- Page example: $100,000, five years of +40/+25/+10/0/−15% (average 12%). Nothing moving: both orders end at
  $163,625. Take $8,000 each January: good-first $120,105, bad-first $94,535. Put $8,000 in: bad-first wins
  $232,715 vs $207,145.
- Share-card version (`social/`), with the book's numbers: $500,000, $40,000 a year paid as monthly checks, the same
  five years. Good years first ends at $612,989, bad years first $485,253, a $127,736 gap. With nothing taken out,
  both end at $818,125.
- Real S&P 500 pair (`sequence/`): 1998–2002 (+28, +21, −9, −12, −22%; average 1.3%, compounded −0.6%) and
  2007–2011 (+5, −37, +26, +15, +2%; average 2.4%, compounded −0.2%). $100,000, money on January 1. Nothing moving:
  $97,078 vs $98,808. $8,000 out: $66,509 vs $54,053 (2007–2011 ends $12,456 behind despite the higher average).
  $8,000 in: $127,648 vs $143,564. Picked by searching every pair of non-overlapping five-year stretches since 1980
  with average and compounded rates within 1.5 points, for the widest gap with $8,000 out. Since 1980 that was the
  only pair past 20% (23%); the next best were 13–15%, since five years is short. Before 1980, 1970–1974
  and 2000–2004 match exactly (average −0.7%, compounded −2.3%) and end $58,129 vs $44,903, but sit 30 years apart.
- Explainer 1: what decides a retirement is the first decade. No retiree whose first ten years averaged under 3.5%
  survived 8%; no one above 11% ran out. The 1935 retiree's money grew 9.5% a year over 30 years and still ran out;
  the 1955 retiree made it on 4.5%.

### Saving: $625 a month for 40 years

- $300,000 deposited. Even a perfectly steady 12% a year makes about $6.12M, not $7.59M.
- The book's "half wrong" $4M isn't half: half of $7,588,545 is $3,794,273. The saving chart shows both lines.
- 1% a month exactly makes $7,426,513. The book's $7,588,545 implies about 1.006% a month (open item: the page still
  says the figure "matches growth of 1% a month").
- Ten 40-year stretches with fund data (starting 1977–1986). Four funds: $3.93–6.11M. S&P 500: $3.65–5.14M.
  VFINX: $3.59–5.06M. Four funds reached $4M in 9 of 10, S&P 8, VFINX 7. None reached $7.59M. After inflation
  $1.01–1.98M (prices rose 3–4x over each stretch).
- S&P 500 starts 1926–1976 (51 stretches): 2 reached $7.59M (1959 and 1960, ending at the 1999 peak), 42 reached
  $4M, all beat $1.26M.
- Raising the deposit 4% a year means $712,691 deposited ($2,885/month by the last year). Then every stretch passed
  $4M and the four funds hit $7.59M in 4 of 10 (1977, 1978, 1981, 1982), but real value was still only $1.4–2.8M.

### Real retirements (half-wrong page)

- $500K, $40K the first year paid monthly, raised each January by the previous year's actual CPI. "Kept up" means
  the ending balance still buys what $500K did at the start. Underway retirements judged as of the end of 2025.
- Before vs after the book on the S&P 500, finished 30-year retirements: starts through 1973 kept up 14 of 48 and ran
  out 31; starts 1974–1996 kept up 15 of 23 and ran out 4.
- 30-year retirements starting 1997–2006: nine of ten already ran out on the S&P and VFINX, eight on the four funds.
- Extended through 2019 starts on the S&P (the real-retirements share card): of 23 retirements begun 1997–2019 and
  still inside their 30 years, 11 have already run out short of 30 years, 1 is behind (below $500,000 after inflation), and 11
  are keeping up so far (as of 2025). When the book came out in 2003, 48 S&P retirements (starts 1926–1973) were
  already over, and 31 of those had run out.
- Spending 7.52% instead of 8% saves a few 2004–2008 retirements from running out, but none of them keeps up.

### Earlier explainers (different setups, same conclusion)

- **Explainer 1** (8% vs 4%, 1902–1996 starts, 30 years): at 8%, 49 of 95 ran out; the 1929 retiree was broke in
  under 9 years; 10 retirees from 1997–2007 have already run out. At 4% with half in bonds (Bengen's mix), 91 of 95
  made it. All-stock success slides past 4.5%; 8% is a coin flip, and with half in bonds 8% fails four times in five.
  Every retirement that could sustain 8% began with Shiller CAPE ≤ 21.5; CAPE was 39 in November 2026 (only 1999 and
  2000 started higher). Adding Class A sales charges and 0.58%/year expenses takes failures from 49 to 57 of 95.
- **Explainer 2** (Ben and Arthur, $2,000/year for 39 years, the book's chart says $1,532,166 at 12%): in plain
  dollars only 5 of 43 windows since 1945 reached it, but the worst still hit 54%, so "half wrong" held. In today's
  dollars (target $476K), 10 of 43 reached it and none fell below half. Pairing each father with a son 25 years
  later, the son came out ahead 13 of 18 times in today's dollars; the father 16 of 18 in plain dollars.
- **Explainer 3** ($80K from $1M, S&P 500, 1945+ starts): in today's dollars 31 of 52 finished retirements made it
  (about 6 in 10), 10 more from 1997 on already ran out; at 4%, 50 of 52. In plain dollars (flat check) 48 of 52, but
  inflation cut the check's buying power roughly in half.
- **Explainer 4** (the four funds, $1M, 1977+ starts): the four funds compounded 12.9% across 49 years but the
  typical 30-year retirement got about 11.4%, and 7 of 20 reached 12%. Taking 8% of what's left (the book's literal
  rule) never runs out, but pays far less than planned in many years (typical leanest year $64K), and the nest egg
  grew about 2.7% a year; only 1977 and 1978 grew 4%, while inflation ran higher. With $80K plus raises: all 20
  finished retirements made it, but 10 of 12 from 1997–2008 have run out.
  2002 retiree (first year −17%) ran out in 2019; 2003 retiree (+31%) still has about $700K.

### Leave-one-out: the funds' lifetime returns as printed in 2002

The funds' own lifetime returns at the end of 2002 ran 11.3%–15.2%. They lean heavily on a few great years:

| Fund | Lifetime to 2002 | Best year zeroed | Best 3 zeroed | Best 5 zeroed |
|---|---|---|---|---|
| AIVSX (1934–2002) | 12.82% | 11.83% (1935, +83%) | 10.51% | 9.42% |
| AGTHX (Dec 1973–Aug 2003) | 15.59% | 13.71% (FY1978, +63%) | 10.30% | 7.70% |
| ANWPX (Mar 1973–Sep 2003) | 13.36% | 11.87% (FY1987, +50%) | 9.20% | 6.89% |
| CWGIX (Mar 1993–2002) | 11.32% | 8.60% (1999, +27%) | 4.29% | 0.52% |
| VFINX (1977–2002) | 11.81% | 10.46% (1995, +38%) | 8.09% | 5.85% |

Zeroing the best five years cuts every fund's lifetime return by 3 to 11 points. (Fiscal years where the filings
report them; the script, `loo.py`, lived in a session scratchpad and is not committed.)

### Morningstar cross-check (AGTHX hypotheticals, November 2026)

Three Morningstar "Hypothetical Portfolio Illustration" reports from an advisor with access to the full Morningstar
suite, run on AGTHX alone with the book's plan as written. `morningstar/check_hypo.py` reads a report, replicates it
and reruns it one rule at a time (`morningstar/README.md`). The PDFs are not committed: they carry names.

- **Settings, all three:** $510,204 in less a 2% front load = $500,000 invested; $40,000 out once a year, raised a
  flat 4%; distributions reinvested; expenses in the NAV; no taxes. Withdrawals fall at the end of the month after
  the start (Nov 30 for an Oct 31 start), worked out by fitting the reports' year-end balances. That's close to the
  "all on January 1" timing, the worst one in the year-one table.
- **Our data matches theirs.** Yahoo daily NAV with every distribution reinvested (the source of `funds.js` from
  1996) reproduces every year-end balance in all three reports within 0.1%, so the fund data now has an outside
  check.

| Start | Morningstar | AGTHX compounded | Monthly checks + CPI raises | Most that still had money left |
|---|---|---|---|---|
| Oct 31 1996 | $308,643 left after 30 years, about $147K in 1996 dollars | 11.80% | $3.09M, kept up | 8.18% |
| Oct 31 2000 | ran out Nov 2009 (year 10) | 8.97% | ran out May 2011 | 4.10% |
| Oct 31 2003 | ran out Nov 2019 (year 17) | 11.28% | $129K, shrank | 6.89% |

- **1996:** AGTHX compounded 11.8% for 30 years, almost exactly the book's 12%, and the money is nearly gone: $308K
  left with the next payment about $130K. At 12% it runs out around 2028, year 33. The perfect-world 12% with
  money taken at the start of each year runs out in year 31; 1997–1999 (+27%, +32%, +46%) bought two more.
- **2000:** runs out in year 10 under every set of rules. Matches the half-wrong page (AGTHX alone runs out 2012,
  the four funds 2013).
- **2003, a month after the book came out:** runs out in year 17 although AGTHX compounded 11.3% since. The
  half-wrong page's 2003 retiree starts in January and keeps up ($1.05M left, about $571K in 2002 dollars); the
  same rules from Dec 31 2003 run out in January 2025. Ten months of start date, the 2003 rally, decide it.
- **Raise rule matters most.** One rule at a time for 1996: Morningstar's rules $308K; monthly checks $1.01M; CPI
  raises $2.49M; both $3.09M. CPI rose about 2.5% a year 1996–2025, so the book's 4% asks for more each year than
  prices did: $124,746 in 2025 vs roughly $80K raised by CPI.
- **The half-wrong page's "20 of 20" depends on CPI raises.** 1977–1996 starts, 30 years, half-wrong rules:

  | | CPI raises (the page) | 4% raises (the book) |
  |---|---|---|
  | Four funds | 20 kept up | 14 kept up, 4 shrank, 2 ran out |
  | AGTHX alone | 20 kept up | 15 kept up, 5 shrank |
  | S&P 500 | 14 kept up, 4 shrank, 2 ran out | 10 kept up, 4 shrank, 6 ran out |

  The verdicts stand; with the book's own raise "falls short" gets stronger.

### Portfolio Visualizer cross-check (four funds, November 2026)

Portfolio Visualizer's Backtest Portfolio tool (www.portfoliovisualizer.com, signed in; signed out it shows only
the last ~9 years) has all five funds with distributions reinvested. Its data starts in 1985, and CWGIX in April
1993, so the four-fund blend can't start before 1993. Yearly returns were read off its charts.

- **1994–2025, all four funds:** every year within 0.16 points of `funds.js` (largest: AIVSX 2002, +0.16), and
  growth over the 32 years identical to 0.1x (AIVSX 25.6x, AGTHX 37.2x, CWGIX 22.0x, ANWPX 25.5x).
- **The saver, $625 a month from April 1993 to December 2025, rebalanced yearly:** Portfolio Visualizer $2,008,447;
  the half-wrong page's method (each year's return spread evenly over its months) with `funds.js` $1,995,123, and
  with Portfolio Visualizer's own yearly returns $1,994,490. The 0.7% gap is the smoothing, not the data.
  [Run it](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=1993&firstMonth=1&endYear=2025&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25).
- **1985–1995, each fund alone:** growth over the 11 years within 0.6% for every fund (AIVSX +0.4%, AGTHX −0.6%,
  ANWPX −0.1%, VFINX 0.0%; runs: [AGTHX, ANWPX, VFINX](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=1985&endYear=1995&initialAmount=10000&rebalanceType=1&symbol1=AGTHX&allocation1_1=100&symbol2=ANWPX&allocation2_2=100&symbol3=VFINX&allocation3_3=100), [AIVSX](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=1985&endYear=1995&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=100)). The prospectus-sourced years (ICA 1988–95, GFA 1986–95, New Perspective 1985–94) match
  to 0.05 points except two:

  | Fund, year | `funds.js` | Portfolio Visualizer | Source in `funds.js` |
  |---|---|---|---|
  | AGTHX 1987 | 7.32% | 8.00% | GFA prospectus, Oct 1997 (P97) |
  | ANWPX 1989 | 25.91% | 26.09% | New Perspective prospectus, Nov 1997 (NP97) |
  | AIVSX 1986 | 21.70% | 21.28% | ICA annual report 1995 (AR95, rounded to 0.1) |

- **Likely the same data as Morningstar.** VFINX 1985–95 matches to the hundredth, so Portfolio Visualizer most
  likely draws on Morningstar. 1977–1984 and the CWGIX stand-in years are outside its data.
- Portfolio Visualizer has AIVSX for 1985 (33.49%), which Yahoo lacks; AR95 says 33.4%.

**Morningstar Investor portfolio import doesn't check growth.** `morningstar/saving_csv.py` writes the 1981 saver as
1,920 dated buys. Imported into a Morningstar Investor portfolio, every share count and cost basis came through
exactly, but the portfolio is valued as shares x today's price: it reinvests no distributions (about $1.36M vs
roughly $10.6M reinvested, as of November 2026) and it didn't apply AGTHX's 1996 2:1 split to older buys, so the
script now writes split-adjusted shares.

### 20 years around the book's release (2000–2005 starts)

The four funds, 25% each rebalanced every January, distributions reinvested, no sales charges, from `funds.js`
(within 0.16 points a year of Portfolio Visualizer). Each run starts in January and lasts 20 calendar years; the
$625 a month uses the half-wrong page's method (start of each month, each year's return spread evenly). The links
rerun each row on Portfolio Visualizer: the $10K figures match exactly; its monthly saver uses actual monthly
returns and lands about 1.5% higher (2003–2022: $388,299 vs $382,705). Runs longer than about 10 years need a
signed-in account; signed out it shows only the last years.

"Four funds, a year" is the time-weighted rate: what the funds earned, deposits aside. "Saver's rate" is the
money-weighted rate: the steady yearly rate that turns $625 at the start of every month into that balance, so it
counts when the money went in. Portfolio Visualizer shows both as TWRR and MWRR (2000–2019: 7.44% and 9.27%, the
latter from its own monthly balance). Ignore its "Annualized Return (CAGR)" for a saver: it compounds the end
balance from the first $625 alone (38.4% for 2000–2019).

| 20 years | Four funds, a year | After inflation | VFINX, a year | $10K became | $625/month became | Saver's rate | Portfolio Visualizer |
|---|---|---|---|---|---|---|---|
| 2000–2019 | 7.44% | 5.19% | 5.94% | $42,011 | $411,830 | 9.20% | [$10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2000&endYear=2019&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) · [$625/month](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=2000&firstMonth=1&endYear=2019&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) |
| 2001–2020 | 8.58% | 6.42% | 7.34% | $51,913 | $485,119 | 10.59% | [$10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2001&endYear=2020&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) · [$625/month](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=2001&firstMonth=1&endYear=2020&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) |
| 2002–2021 | 9.97% | 7.49% | 9.39% | $66,931 | $538,485 | 11.46% | [$10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2002&endYear=2021&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) · [$625/month](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=2002&firstMonth=1&endYear=2021&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) |
| 2003–2022 | 9.47% | 6.79% | 9.66% | $61,064 | $382,705 | 8.58% | [$10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2003&endYear=2022&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) · [$625/month](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=2003&firstMonth=1&endYear=2022&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) |
| 2004–2023 | 9.22% | 6.47% | 9.56% | $58,332 | $446,188 | 9.88% | [$10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2004&endYear=2023&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) · [$625/month](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=2004&firstMonth=1&endYear=2023&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) |
| 2005–2024 | 9.55% | 6.82% | 10.22% | $62,002 | $498,369 | 10.81% | [$10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2005&endYear=2024&initialAmount=10000&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) · [$625/month](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=2&startYear=2005&firstMonth=1&endYear=2024&lastMonth=12&initialAmount=625&annualOperation=1&annualAdjustment=625&inflationAdjusted=false&frequency=2&rebalanceType=1&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25) |
| Steady 12% | 12.00% | | | $96,463 | $574,911 | 12.00% | |

- **No fund rate reached 12%, or the 10.5% that "half wrong" ($4M from $625 a month for 40 years) takes; all beat the
  6.2% that "six times wrong" ($1.26M) takes.** A lump sum ended at 44–69% of what 12% promises; the monthly
  saver at 67–94%, because the bad early years hit small balances and later deposits caught the 2010s.
- **Counted the saver's way, three of six cleared 10.5%** (2001, 2002 and 2005 starts: 10.6–11.5%), and the
  saver's rate beat the funds' rate in five of six runs, by 0.7 to 2.0 points. None reached 12%. The 2003 start,
  whose biggest balances took the 2022 drop, earned 8.6%, 0.9 points below the funds' rate.
- **The first decade decides it.** 2000–2002 starts made 4.1–5.2% a year in their first ten years (the dot-com bust,
  then 2008) and 10.9–14.9% in the second; 2003–2005 starts made 7.8–8.8%, then 10.0–11.3%.
- **The end year matters for savers.** The 2003 start (the book's year) has the second-best rate but the smallest
  saver balance, because it ends in 2022, when the blend fell about 22%. 2004–2023 ends $63K higher at a lower rate.
- **Four funds vs VFINX:** the funds led by 0.6–1.5 points a year for 2000–2002 starts (they fell less in
  2000–2002); VFINX led slightly for 2003–2005.
- **After inflation, 5.2–7.5% a year**, against the 8% real (12% − 4%) the book's 8% withdrawal leans on.
- **Rebalancing barely matters.** With none, every run moves under 0.1 points a year (2000–2019: 7.39% vs 7.44%)
  and no balance moves more than 1%. The four funds track each other: a lump sum left alone ends 18–31% per fund
  (2005 start: AGTHX 31%, CWGIX 18%). Rebalancing won slightly in five of six lump-sum runs; savers, whose $625
  goes in 25% each every month, came out up to $4K ahead without it in four of six. Example, no rebalancing:
  [2000–2019, $10K](https://www.portfoliovisualizer.com/backtest-portfolio?s=y&timePeriod=4&startYear=2000&endYear=2019&initialAmount=10000&rebalanceType=0&symbol1=AIVSX&allocation1_1=25&symbol2=AGTHX&allocation2_1=25&symbol3=CWGIX&allocation3_1=25&symbol4=ANWPX&allocation4_1=25).

## Sources

- **The book:** Ramsey, *The Total Money Makeover* (Thomas Nelson, 2003), chapter 9: the 12%/4%/8% passage, the
  four fund types, Joe and Suzy's $625 a month, and Arthur's $2,000-a-year chart.
- **Stocks, bonds, bills, CPI 1928–2025:** Aswath Damodaran, `histretSP.xls`
  (https://pages.stern.nyu.edu/~adamodar/pc/datasets/histretSP.xls). Calendar-year S&P 500 total return with
  dividends, 3-month T-bill, 10-year T-bond, CPI.
- **1872–1927 and CAPE:** Robert Shiller, `ie_data.xls` (https://shillerdata.com/). Monthly S&P Composite total
  return, GS10 bond return and CPI, converted December to December. Monthly-average prices make early years slightly
  smoother.
- **Fund returns 1977–2025** (started at 1981 until December 2026) (`explainer-4/build-funds.py` builds `funds.js`): AIVSX, AGTHX, CWGIX, ANWPX and VFINX,
  total return at NAV (expenses out, sales charges not). Before the mid-1990s from the funds' SEC filings
  (prospectus bar charts and financial highlights; the year-by-year tables in ICA's 1995 and Vanguard 500's 1994
  annual reports) and, for AGTHX 1977–85 and ANWPX 1977–84, Capital Group's own fund pages (the lifetime growth-of-$10K
  chart's month-end values, December to December; its 1986–92 years match the prospectus to the hundredth). No
  Morningstar data is published: it was the source for 24 of these years until December 2026, and is now only a
  private cross-check (AGTHX 1981–85 differ from it by 0.03–0.38 points and ANWPX and VFINX 1981 on match; AGTHX and ANWPX 1977–80 are within 0.16). AIVSX 1977–87 and VFINX 1977–83 come from the ICA 1995 and Vanguard 500 1994 annual reports. After that, Yahoo
  Finance daily NAVs with every distribution reinvested (Yahoo alone understates the early years by 1–13 points
  because it misses capital-gain distributions). Checked against Capital Group's 1/3/5/10/15/20-year NAV returns as of
  10/31/2026. CWGIX's first full year is 1994; ANWPX stands in for 1977–1993.
- **Fees:** Capital Group's Class A sales charge schedule (5.75% under $25K down to 0% at $1M), The Growth Fund of
  America Class A expense ratio, 0.58%.
- **The 4% rule:** William Bengen (1994), referenced in explainer 1.
- **Portfolio Visualizer** (www.portfoliovisualizer.com, Backtest Portfolio): yearly returns for the four funds
  1993–2025 and AIVSX, AGTHX, ANWPX and VFINX 1985–1995, read November 2026. Used only to check `funds.js`; its terms
  are personal use, so its numbers aren't published.
- **Morningstar hypotheticals:** three AGTHX "Hypothetical Portfolio Illustration" reports (release date
  10-31-2026, starts 10-31-1996, 2000 and 2003), not committed. Used to check `funds.js` and the withdrawal rules.
- **Ramsey's AI answers** the user pasted during the work (the 7.69% "real return" suggestion and the monthly-budget
  reading of 8%). Not independently sourced.

`build-data.py` downloads Damodaran and Shiller and writes `data.js` (`HIST.stocks`, `HIST.infl`, etc., from 1872).

## Model conventions (half-wrong page)

- Money moves at the start of each month; each year's return is spread evenly over its months, (1+r)^(1/12) − 1. Real
  months would be bumpier, which this smooths over.
- Raises use the previous year's actual December-to-December CPI. In deflation years the check falls.
- "Kept up" = real ending balance ≥ starting balance in start-year dollars. "Lasted, but shrank" = never ran out but
  fell below that. Underway retirements are judged at the end of 2025.
- Charts default to 1977 onward (where fund data starts), with a checkbox to show the S&P back to 1926.
- No taxes, no Class A sales charge on the half-wrong page (about 4% less on savings; about 2% at $500K). Roth IRA
  limits and the Roth's 1998 start are ignored, as in the book.

## What's in the folder

| Path | What it is |
|---|---|
| `index.html` | **"Checking the 8% rule"**, the section's overview: the claims being checked with a verdict so far and links to where each is worked out, every page, and what is still being looked into. The verdicts there are written by hand; update them when findings change. |
| `simulator/` | The original simulator: "8% or 4%? Saving and spending through every year since 1872" (`app.js`). Moved off the overview page on 2026-11-30. |
| `wip.js` | The work-in-progress note under every page's header (one place for its wording); sub-pages also get a link back to the overview. |
| `half-wrong/` | **"What if I'm half wrong?"**, the main starting page: claims, inflation, averages aside, 12% windows, saving, 8% timing, sequence-of-returns aside, real retirements with a per-retiree modal. |
| `inflation/` | **"Do prices rise 4% a year?"**: every year's CPI change (the share card's chart, interactive, 1926 or 1872 start), trailing 5 and 10-year compounded rates with stretches above 4% shaded, a table of 1/5/10/30-year stretches (above 4%, before the book, since, highest, lowest), and the case for 4%. 1926–2025: 31 of 96 five-year and 27 of 91 ten-year stretches ran above 4%; no 10-year stretch since 1981–1990; the latest 5 years (2021–2025) ran 4.5%. |
| `averages/` | **"Simple average vs compound growth"**: the half-wrong page's "two ways to average" aside on its own page (definitions, the $10,000 four-year example, the math). Listed under "Concepts behind the claims" on the overview; the half-wrong page now has only a "good time to look up" link to it where the aside was. |
| `sequence/` | **"Sequence of returns"**: the half-wrong page's "same years, different order" aside on its own page ($100,000, five made-up years averaging 12%, nothing moving / $8,000 out / $8,000 in; `sequence.js` moved here from `half-wrong/` and now drives both demos), plus the real 1998–2002 vs 2007–2011 example. Listed under "Concepts behind the claims"; the half-wrong page now has only a "good time to look up" link to it where the aside was. |
| `data/` | **"Every number these pages start from"**: the fund returns from `funds.js` with a linked source letter on every value, the market history from `data.js` (Damodaran or Shiller per row, CAPE and January CPI from Shiller), the funds' lifetime anchor figures, the book's numbers, fund costs, the cross-checks that aren't published, and how to rebuild. |
| `saver-rate/` | **"Funds' rate vs saver's rate"**: the same 20 yearly four-fund returns drawn twice, equal widths (time-weighted, TWRR) and widths by the $625-a-month saver's average balance (money-weighted, MWRR), with 20, 30 or 40-year runs (starts 1977–2006), a reverse-order toggle and a table of every run against steady 12% and "half wrong"; MathML formulas for both. Reads `explainer-4/funds.js`. Linked from the overview's concepts, a "good time to look up" box before the half-wrong saving section, and `averages/`. |
| `twelve/` | Every 5/10/20/30-year window for each fund and the S&P back to 1872, any target rate, lifetime returns at each year-end. |
| `explainer-1/` … `explainer-4/` | Narrated explainers (Voicebox, Kokoro "Heart"), described above. Shared player in `kit/explainer-kit.js`. |
| `social/` | **Charts to share**: 15 post-sized SVG cards (wide 16:9 or square, light or dark, PNG export with embedded fonts, a caption each), every number computed by `social/models.js` from the half-wrong rules; `node social/check.js` prints them. Card 15 is a tall portrait infographic stacking the four "inside the 8%" breakouts (year one, where 7.52% comes from, timing, what it would take). Also holds `monthly-keep-up.xlsx`. |
| `year-one/` | **The first two years, check by check**: a simulator with a compact Bluebonnet month table (start, taken out, growth, end, prices, inflation's share, keep-up target, ahead/behind) for years 1–2. Options: withdrawals once a year on Jan 1 or Dec 31, monthly on the 1st, or twice a month (1st and 16th); checks even or rising with prices within the year (same annual budget); inputs for balance, return, inflation and spending rate. Also year-total rows for years 5, 10, 15, 20, 25 and 30, and a panel on the monthly gap (simple, compounded, real return, the book's 8%). Shows the most that keeps up, the year the money runs out, and every option side by side. State in the hash (`#when=semi&checks=rising`). Linked from the overview. |
| `morningstar/` | `check_hypo.py`: replicates a Morningstar hypothetical PDF from Yahoo daily prices and reruns it under the half-wrong rules one at a time; also takes settings by hand. PDFs, their text and the price cache are gitignored. `saving_csv.py`: the $625-a-month saver as a transactions CSV for a Morningstar Investor portfolio, and what it should be worth (CSVs gitignored). |
| `share/` | The older share page. Untracked and ignored: some of its numbers and claims are wrong (see the timing section). |
| `explainer-5/`, `half-wrong-video/` | On branch `retirement-half-wrong-media` only. A 6-minute narrated explainer of the half-wrong page, and the scripts for a 2:25 motion graphic (`./build.sh` re-renders it; needs Voicebox and puppeteer-core). The rendered mp4 and poster are not committed; a copy sits untracked in `retirement-sequence-risk/half-wrong-video/` at the repo root. |

## Open items and avenues to investigate

- **Uncommitted:** the `social/` changes since 4abcefd (sequence card at $500K/$40K monthly, bold first/last-year
  labels, grid through 2019 starts with finished/underway divider, card 15), `social/monthly-keep-up.xlsx`,
  `year-one/`, and this file. Decide whether the spreadsheet belongs in the repo.
- **Link `year-one/`** from the half-wrong page and charts to share (held off for now; the overview links it). It could also explain the
  compounding-frequency question (the table in the timing section) for readers who raise the same pushback.
- **`share/`:** delete it, or keep it out of the repo for good.

- **Wording fix:** the half-wrong page's saving fold-out says the book's $7,588,545 "matches growth of 1% a month";
  1% a month exactly gives $7,426,513. Soften it, or find the exact assumption (about 1.006%/month, or annual
  compounding of deposits at a different timing).
- **Explainer 5 and the video:** nobody has listened to either's audio. Decide whether to merge
  `retirement-half-wrong-media`, then link both from the overview's "Narrated explainers" list and the half-wrong
  intro. The video still uses whatever chart colors it was built with; the half-wrong page moved to Bluebonnet's
  series colors (`--series-1..3`, `--series-gold`).
- **Wrap-up:** `scripts/prompt-md.sh` for the demo's `prompt.md` (this work spanned several sessions; pass every id).
  The later session added a landing-page entry; check whether the `demos.js` card needs updating for the half-wrong
  page and the explainers.
- **Chart tokens:** Bluebonnet now ships `--chart-1..8` (plus sequential and diverging ramps and
  `bluebonnet-charts.js`). The half-wrong page's `--series-1..3`/`--series-gold` were hand-derived before that
  existed; switch them to the `--chart-*` tokens. The repo is also moving new chart work toward TanStack Charts.
- **4% raises:** the half-wrong page now has a "Raise each January" toggle (actual inflation, the default, or the
  book's 4%) and a More detail paragraph with the 4% counts. Still CPI-only: the `social/` cards (card text says
  "all 16 ... kept up") and the overview's verdicts. Decide whether they should mention the 4% case.
- **Fees on the half-wrong page:** add an optional Class A sales charge and expense toggle, as the simulator and
  explainer 1 have.
- **AGTHX 1987:** `funds.js` has 7.32%; Portfolio Visualizer (likely Morningstar data) has 8.00%. Reread
  (November 2026): the Oct 1997 GFA prospectus (EDGAR 0000044201-97-000011) does print 7.32%, so it is not a
  transcription slip. The gap is the capital gain that went ex on Dec 11, 1987: the NAV fell 7.58 to 7.05 while
  VFINX rose 0.7%, and Yahoo records only $0.01 there (it misses most capital gains before 1996). Yahoo's NAVs
  match the filing's (10.61 on Aug 31 1987, 8.71 on Aug 31 1988, split-adjusted), and rebuilding the year from
  them gives 7.36% if that distribution was $0.57 a share (split-adjusted), which also reproduces the filing's
  fiscal-1988 return of −10.73%, and 8.0% only at about $0.62. The filing's fiscal-1988 total of $0.70
  ($0.15 income, $0.55 gains) doesn't pin the Dec 11 amount and its timing doesn't fully reconcile; the 1988
  annual report (pre-EDGAR) would. Leave 7.32%, the fund's own figure. Also ANWPX 1989 (25.91% vs 26.09%).
  Either way a 40-year saver moves well under 1% (the blend's 1987 changes by 0.17 points).
- **AGTHX and ANWPX 1977–85 have no SEC filing source.** Their fiscal years end in August and September, so the
  filings' year-by-year tables aren't calendar years; Capital Group's pages are the source. A pre-1995 annual report
  with calendar-year results would give them a filing.
- **Before 1977 for the four funds:** AIVSX goes back to 1934, AGTHX and ANWPX to 1973, but public calendar-year
  figures for AGTHX and ANWPX start in 1977 (Capital Group's month-end values begin October 1976). Morningstar has
  1974–76; a public source for those years would add the 1974 crash. Vanguard 500 began August 1976.
- **Real monthly returns** instead of spreading each year evenly; the sequence within a year matters for monthly
  withdrawals. For the 1993–2025 saver the smoothing put the page 0.7% under Portfolio Visualizer's monthly run.
- **Valuation as a warning sign:** explainer 1 found every 8%-sustaining start had CAPE ≤ 21.5; CAPE is 39 now. Worth
  bringing to the half-wrong page or a "what about someone retiring today" section.
- **8% of what's left** (the book's literal rule, explainer 4) vs a fixed check with raises: the half-wrong page only
  models the fixed check. A toggle or aside could show the income swings.
- **Retirements still underway:** 2009–2013 starts are on track as of 2025; 1997–2008 mostly ran out. Refresh when
  2026 data is in (update `build-data.py` and `build-funds.py`, then everything recomputes).
- **Bonds:** the half-wrong page is 100% stocks, like the book. Explainer 1's 50/50 comparison could become an
  aside.
- **Taxes and Roth limits:** ignored throughout, as in the book. A note on what the 1998–2025 IRA limits would have
  allowed vs $7,500 a year could sharpen the saving section.
