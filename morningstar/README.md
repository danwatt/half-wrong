# Checking Morningstar hypotheticals

`check_hypo.py` reruns a Morningstar "Hypothetical Portfolio Illustration" (the report advisors print from
Morningstar Office / Advisor Workstation) from Yahoo Finance daily prices, compares it year by year with the
report, then changes one rule at a time to show how the half-wrong page's timing moves the result. Every run keeps
Morningstar's flat yearly raise; nothing here uses actual inflation.

```bash
python3 check_hypo.py ~/Downloads/*Hypo*.pdf
```

`python3 check_hypo.py --from-js` reruns the reports already in `reports.js`, no PDFs needed, and writes it again.

Add `--js` to also write `reports.js` (settings, Morningstar's year-by-year table, the rerun and the one-rule-at-a-time
results; numbers and tickers only), which `index.html` shows as the "Checking against Morningstar" page.

Needs `pdftotext` for PDFs (or pass the output of `pdftotext -layout report.pdf report.txt`). Standard library
only otherwise; prices are cached in `.cache/` for a day (`--refresh` to re-download).

Without a report, give the settings by hand:

```bash
python3 check_hypo.py --ticker AGTHX --start 2003-10-31 --end 2026-10-31 --invest 510204 --load 0.02 --withdraw 40000 --freq yearly --raise 0.04
```

## What it prints

- The report's settings: holdings, amounts, front load, frequency, and the yearly raise (not printed on the
  report; inferred from the Distribution/Withdrawal column).
- Each year-end value, Morningstar vs replicated, and the final value. A mean error under 0.1% means the
  settings were read right.
- Each fund's compounded return over the stretch with no money moving.
- One rule at a time, all with the report's flat raise: monthly checks instead of yearly, then monthly checks
  starting on the Dec 31 before (the half-wrong page's calendar-year retiree).
- The largest first-year withdrawal that still had money left at the end, under the report's rules.

"Kept" means the ending balance is at least the amount invested, in dollars of the day (no inflation adjustment).

## How Morningstar runs it (worked out from the AGTHX reports)

- The initial amount is gross; the front load comes out first ($510,204 less 2% = $500,000 invested).
- The first regular transaction is at the end of the month after the start, then every period after that. An
  Oct 31 start withdraws on Nov 30 each year. No transaction on the end date.
- Distributions are reinvested; fund expenses are already in the returns. No taxes in these reports.
- The yearly raise is a flat percentage (4% in these reports), not actual inflation.

With those rules, Yahoo daily closes with every distribution reinvested reproduce the reports within 0.1% in
every year.

## Limits

- No rebalancing (the script warns if the report rebalances), no advisory fee, no paid-out distributions, no
  custom schedules.
- Yahoo misses some capital-gain distributions before the mid-1990s (see `explainer-4/build-funds.py`), so early
  starts will run low.

## Privacy

Reports carry the client's and the advisor's names. The script reads only numbers and prints the file name, and
`.gitignore` keeps PDFs, extracted text and the price cache out of git. Keep personal reports there or
elsewhere outside the repo.

## Results so far: AGTHX, $500,000, $40,000 a year raised 4%

| Start | Morningstar | Replicated | AGTHX compounded | Monthly, from the Dec 31 before | Most that lasted |
|---|---|---|---|---|---|
| Oct 31 1996 | $308,643 left | $308,305 | 11.80% (30 yrs) | $398K left | 8.18% |
| Oct 31 2000 | ran out Nov 2009 (year 10) | Nov 2009 | 8.97% (26 yrs) | ran out Jan 2011 | 4.10% |
| Oct 31 2003 | ran out Nov 2019 (year 17) | Nov 2019 | 11.28% (23 yrs) | $157K left | 6.89% |

See "Morningstar cross-check" in `../FINDINGS.md` for what this means for the research.

## Saving: `saving_csv.py`

Builds a transactions CSV of the book's saver, $625 a month for 40 years from January 1981, $156.25 into each of
the four funds on the first trading day of each month at that day's NAV (no sales charge), for importing into a
Morningstar Investor portfolio. Columns: `Symbol, Trade Date, Action, Shares, Price, Amount, Commission`.

```bash
python3 saving_csv.py                 # saving-1981.csv (gitignored: it is Yahoo prices)
python3 saving_csv.py --start 1983    # another 40-year stretch
```

- Stand-ins: AGTHX buys AIVSX's quarter through 1985 (Yahoo has no older American Funds growth-and-income NAVs) and
  ANWPX buys CWGIX's through 1993. Stand-in shares stay put.
- Shares and prices are split-adjusted (AGTHX split 2:1 in 1996). Morningstar Investor's import took the first
  run's as-quoted pre-split shares at face value and came out 2,582 AGTHX shares short; `--as-quoted` keeps that form.
- Morningstar Investor values a portfolio as shares x today's price: it does not reinvest distributions, so an
  import of buys alone matches the "buys only" figure (checked: all four share counts and cost bases exact).
- It prints what Morningstar should show two ways: buys only (if it doesn't reinvest distributions) and reinvested
  (funds.js calendar years, then Yahoo daily total return), plus the half-wrong page's yearly-rebalanced figure.
