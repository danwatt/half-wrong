#!/usr/bin/env python3
"""Build a transactions CSV of the book's saver, $625 a month for 40 years from January 1981, split evenly across
Ramsey's four American Funds, for importing into a Morningstar Investor portfolio to check its growth.

    python3 saving_csv.py                    # writes saving-1981.csv here (gitignored)
    python3 saving_csv.py --start 1983 --years 40 --monthly 625 --out saving-1983.csv

Each month's $625 buys $156.25 of each fund at the first trading day's NAV (Yahoo Finance daily close), no sales
charge, matching the half-wrong page's "deposit at the start of every month". Shares are rounded to 3 places.

Two funds lack Yahoo prices for the early years, so another American Fund buys their quarter until then:
  - Capital World Growth and Income (CWGIX) began in 1993. Like explainer-4/funds.js, its quarter buys New
    Perspective (ANWPX) through December 1993.
  - Investment Company of America (AIVSX) has Yahoo NAVs only from 1986, and no American Funds growth-and-income
    fund there goes back further. Its quarter buys The Growth Fund of America (AGTHX) through December 1985.
    ICA compounded about 2.31x over 1981-85 against AGTHX's 1.92x, so that slice runs low.
The stand-in shares stay where they were bought (no exchange), so ANWPX and AGTHX end up the biggest holdings.

Prices and shares are split-adjusted, as Yahoo gives them (AGTHX split 2:1 in December 1996): Morningstar
Investor's import does not apply splits to older buys, so shares must already be in today's units. --as-quoted
writes the NAV actually quoted that day instead (AGTHX about $9.92 in January 1981, not $4.96).

The CSV holds buys only. Whether Morningstar then reinvests dividends and capital gains on its own decides which of
the printed estimates its value should match:
  - buys only:      shares bought x latest NAV (nothing reinvested)
  - reinvested:     each buy grown by the fund's total return (funds.js calendar years through the end year, then
                    Yahoo's daily total return); the better estimate, because Yahoo alone misses capital gains
                    before the mid-1990s
  - page:           the half-wrong page's figure, which rebalances to 25% each every year

Standard library only. Yahoo responses are cached in .cache/ for a day.
"""
import argparse, csv, datetime as dt, json, os, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache")
FUNDS = ["AIVSX", "AGTHX", "CWGIX", "ANWPX"]  # the book's order: growth and income, growth, international, aggressive
# (fund bought instead, first year bought for real). Yahoo's AIVSX NAVs start in 1986 and no American Funds
# growth-and-income fund there goes back further, so The Growth Fund of America fills its first five years.
STAND_IN = {"AIVSX": ("AGTHX", 1986), "CWGIX": ("ANWPX", 1994)}


def chart(ticker, refresh=False):
    """Raw Yahoo chart JSON: daily closes (NAV) plus dividend, capital-gain and split events."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"{ticker}-chart.json")
    if refresh or not os.path.exists(path) or dt.datetime.now().timestamp() - os.path.getmtime(path) > 86400:
        url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?interval=1d&period1=0&period2=4000000000"
               "&events=div%2Csplit%2CcapitalGain")
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req) as r, open(path, "wb") as f:
            f.write(r.read())
    return json.load(open(path))["chart"]["result"][0]


class Fund:
    def __init__(self, ticker, refresh=False):
        r = chart(ticker, refresh)
        day = lambda ts: dt.datetime.fromtimestamp(int(ts), dt.UTC).date()
        self.ticker = ticker
        self.nav = {day(ts): c for ts, c in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if c is not None}
        self.days = sorted(self.nav)
        ev = r.get("events", {})
        self.splits = {day(k): e for k, e in (ev.get("splits") or {}).items()}
        dist = {}
        for kind in ("dividends", "capitalGains"):
            for k, e in (ev.get(kind) or {}).items():
                dist[day(k)] = dist.get(day(k), 0) + e["amount"]
        self.tr, idx, prev = {}, 1.0, None  # total-return index, distributions reinvested at the ex-date close
        for d in self.days:
            if prev is not None:
                idx *= (self.nav[d] + dist.get(d, 0)) / prev
            prev, self.tr[d] = self.nav[d], idx

    def split_factor(self, d):
        """How many of today's shares one share held on d became; Yahoo's NAV x this = the NAV quoted on d."""
        f = 1.0
        for sd, e in self.splits.items():
            if sd > d:
                f *= e["numerator"] / e["denominator"]
        return f

    def first_on_or_after(self, d):
        for x in self.days:
            if x >= d:
                return x
        sys.exit(f"{self.ticker}: no price on or after {d}")

    def last_on_or_before(self, d):
        return max(x for x in self.days if x <= d)


def funds_js():
    text = open(os.path.join(ROOT, "explainer-4", "funds.js")).read()
    return json.loads(text[text.index("{"):text.rindex("}") + 1])


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--start", type=int, default=1981)
    ap.add_argument("--years", type=int, default=40)
    ap.add_argument("--monthly", type=float, default=625)
    ap.add_argument("--out", default=None)
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--as-quoted", action="store_true", help="pre-split prices and shares as quoted that day")
    a = ap.parse_args()
    out = a.out or os.path.join(HERE, f"saving-{a.start}.csv")
    end_year = a.start + a.years - 1
    per = round(a.monthly / len(FUNDS), 2)

    F = {t: Fund(t, a.refresh) for t in FUNDS}
    for t, f in F.items():
        for sd, e in f.splits.items():
            print(f"{t}: {e['splitRatio']} split on {sd}; earlier NAVs and shares are "
                  + ("as quoted before it" if a.as_quoted else "split-adjusted"))
        print(f"{t}: Yahoo NAVs from {f.days[0]} to {f.days[-1]}")

    # one row per fund per month
    rows, lots = [], []  # lots: (slot, ticker bought, date, amount, shares)
    for y in range(a.start, end_year + 1):
        for m in range(1, 13):
            for slot in FUNDS:
                t = STAND_IN[slot][0] if slot in STAND_IN and y < STAND_IN[slot][1] else slot
                d = F[t].first_on_or_after(dt.date(y, m, 1))
                if (d.year, d.month) != (y, m):
                    sys.exit(f"{t}: no Yahoo NAV in {y}-{m:02}")
                k = F[t].split_factor(d) if a.as_quoted else 1.0  # 1 = split-adjusted (today's share units)
                nav = F[t].nav[d] * k
                shares = round(per / nav, 3)
                rows.append({"Symbol": t, "Trade Date": d.strftime("%m/%d/%Y"), "Action": "Buy",
                             "Shares": f"{shares:.3f}", "Price": f"{nav:.2f}", "Amount": f"{per:.2f}",
                             "Commission": "0.00"})
                lots.append((slot, t, d, per, shares * k))  # shares in today's units
    with open(out, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    print(f"\nwrote {out}: {len(rows)} buys, {a.years * 12} months x {len(FUNDS)} funds, ${per:.2f} each, "
          f"${sum(l[3] for l in lots):,.0f} in all")

    # what Morningstar should show
    J = funds_js()
    ret = lambda t, y: J["returns"][t][y - J["first"]]
    end = dt.date(end_year, 12, 31)
    latest = min(f.days[-1] for f in F.values())

    def grown(t, d, to):
        """Growth of $1 bought on d through date `to`: funds.js calendar years through end_year (the part of the
        purchase year after d by its monthly rate), then Yahoo's daily total return."""
        g = (1 + ret(t, d.year)) ** ((12 - d.month + 1) / 12)
        for y in range(d.year + 1, min(to.year, end_year) + 1):
            g *= 1 + ret(t, y)
        if to > end:
            g *= F[t].tr[F[t].last_on_or_before(to)] / F[t].tr[F[t].last_on_or_before(end)]
        return g

    print(f"\nWhat it should be worth (Yahoo's latest common NAV date is {latest}):")
    print(f"{'':10}{"shares now":>12}{'buys only':>15}{'reinvested':>15}{'reinvested':>15}")
    print(f"{'':10}{'':>12}{latest.isoformat():>15}{end.isoformat():>15}{latest.isoformat():>15}")
    tot = [0, 0, 0]
    for t in FUNDS:
        mine = [l for l in lots if l[1] == t]
        sh = sum(l[4] for l in mine)
        v = [sh * F[t].nav[F[t].last_on_or_before(latest)],
             sum(l[3] * grown(t, l[2], end) for l in mine),
             sum(l[3] * grown(t, l[2], latest) for l in mine)]
        tot = [x + y for x, y in zip(tot, v)]
        print(f"{t:10}{sh:12,.3f}" + "".join(f"{x:15,.0f}" for x in v))
    print(f"{'total':10}{'':12}" + "".join(f"{x:15,.0f}" for x in tot))

    # the page's number: one blended fund, rebalanced to 25% each every year (half-wrong/saving.js)
    B = 0.0
    for y in range(a.start, end_year + 1):
        r = sum(ret(t, y) for t in FUNDS) / len(FUNDS)
        mm = (1 + r) ** (1 / 12) - 1
        for _ in range(12):
            B = (B + a.monthly) * (1 + mm)
    print(f"\nhalf-wrong page, rebalanced yearly, {end}: ${B:,.0f}")


if __name__ == "__main__":
    main()
