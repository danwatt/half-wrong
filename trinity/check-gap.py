#!/usr/bin/env python3
"""Why the page's rerun comes out below the Trinity table on the study's own start years (1926-1968).

Runs the page's model (a check at the end of every month, the mix reset each month, spending raised each January by
the past year's inflation) four ways and prints each grid against the paper's Table 2 (Cooley, Hubbard & Walz 1999,
inflation-adjusted, 30 years), with the total gap over all 30 cells:

  1. Shiller's data, each year's return spread evenly over its months (how the rest of this site works)
  2. the same data, each month's actual return (what the Trinity page uses)
  3. actual months, with bonds built from Moody's Aaa corporate yields (FRED: AAA) as 20-year par bonds
  4. actual months, with bonds built from Moody's Baa yields (FRED: BAA), a lower grade than the study's

The study's own bond series (Ibbotson's long-term high-grade corporates) is sold, not free, so 3 and 4 are stand-ins.
Stock and Treasury returns and inflation come from monthly.js (build-monthly.py), as on the page.

Usage: python3 check-gap.py   (downloads the two FRED series)
"""
import csv, io, json, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PAPER = {1: [100, 98, 81, 65, 56, 44], .75: [100, 100, 86, 63, 47, 35], .5: [100, 95, 70, 51, 19, 9],
         .25: [100, 74, 26, 19, 7, 0], 0: [79, 19, 16, 12, 0, 0]}
RATES = [.03, .04, .05, .06, .07, .08]
STARTS = range(1926, 1969)

src = open(os.path.join(HERE, "monthly.js")).read()
M = json.loads(src[src.index("{"):src.rindex("}") + 1])
INFL = lambda y: M["infl"][y - M["first"]]


def get(url):
    return urllib.request.urlopen(url, timeout=120).read()


def shiller():
    keys = [(y, m) for y in range(M["first"], M["last"] + 1) for m in range(1, 13)]
    return dict(zip(keys, M["stocks"])), dict(zip(keys, M["bonds"]))


def fred_bond(series, years=20):
    """Monthly total return of a par bond bought at last month's yield and priced at this month's."""
    rows = list(csv.reader(io.StringIO(get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series}").decode())))[1:]
    yl = [(int(d[:4]), int(d[5:7]), float(v) / 100) for d, v in rows if v not in ("", ".")]

    def price(c, y):
        i, n = y / 2, 2 * years
        return c / 2 * (1 - (1 + i) ** -n) / i + (1 + i) ** -n
    return {(y1, m1): y0 / 12 + price(y0, v1) - 1 for (_, _, y0), (y1, m1, v1) in zip(yl, yl[1:])}


def smooth(mon):
    """Each year's return, spread evenly over its twelve months."""
    out = {}
    for y in {k[0] for k in mon}:
        if all((y, m) in mon for m in range(1, 13)):
            g = 1.0
            for m in range(1, 13):
                g *= 1 + mon[(y, m)]
            for m in range(1, 13):
                out[(y, m)] = g ** (1 / 12) - 1
    return out


def lasts(y0, mix, rate, stk, bnd):
    S, B, W = 1e6 * mix, 1e6 * (1 - mix), 1e6 * rate
    for k in range(30):
        y = y0 + k
        if k:
            W *= 1 + INFL(y - 1)
        for m in range(1, 13):
            S *= 1 + stk[(y, m)]
            B *= 1 + bnd[(y, m)]
            t = S + B
            if t < W / 12:
                return False
            t -= W / 12
            S, B = t * mix, t * (1 - mix)
    return True


def main():
    stk, tsy = shiller()
    runs = [("Shiller, each year spread evenly over its months", smooth(stk), smooth(tsy)),
            ("Shiller, actual months", stk, tsy),
            ("Actual months, bonds from Moody's Aaa yields", stk, fred_bond("AAA")),
            ("Actual months, bonds from Moody's Baa yields", stk, fred_bond("BAA"))]
    for name, s, b in runs:
        gap = 0
        print(f"{name}   (ours/paper; rates {', '.join(f'{r:.0%}' for r in RATES)})")
        for mix, paper in PAPER.items():
            ours = [round(100 * sum(lasts(y, mix, r, s, b) for y in STARTS) / len(STARTS)) for r in RATES]
            gap += sum(abs(o - p) for o, p in zip(ours, paper))
            print(f"  {int(mix * 100):>3}% stocks  " + "  ".join(f"{o:>3}/{p:<3}" for o, p in zip(ours, paper)))
        print(f"  total gap {gap}\n")


if __name__ == "__main__":
    main()
