#!/usr/bin/env python3
"""What the Honest Math chart seems to assume, and the same test on real markets.

The chart ("Retirement Drawdown Simulation", honestmath.com, October 2021) gives the median balance left after 20 to 50
years at 2% to 5%, for a 70/30 mix, with 20% tax on 75% of each withdrawal. It doesn't list its returns or inflation.

  1. Finds the steady yearly growth and inflation that come closest to all 49 numbers, three ways: the tax taken on top
     of the spending, the tax paid out of the spending, and the balances read as today's dollars (no inflation).
     A steady path has no ups and downs, so this is a stand-in for the median run, not the simulation itself.
  2. Reruns the grid on every retirement since 1926 (monthly.js, the page's model: a check at the end of every month,
     the mix reset each month, spending raised each January by the past year's inflation), with the tax on top.

Usage: python3 check-honestmath.py
"""
import json, os
from statistics import median

HERE = os.path.dirname(os.path.abspath(__file__))
YEARS = [20, 25, 30, 35, 40, 45, 50]
CHART = {2.0: [1.61, 1.78, 2.07, 2.38, 2.67, 3.04, 3.43], 2.5: [1.36, 1.44, 1.49, 1.54, 1.59, 1.60, 1.54],
         3.0: [1.13, 1.11, 1.01, .90, .68, .37, 0], 3.5: [.89, .73, .50, .19, 0, 0, 0],
         4.0: [.67, .40, .03, 0, 0, 0, 0], 4.5: [.43, .07, 0, 0, 0, 0, 0], 5.0: [.17, 0, 0, 0, 0, 0, 0]}
TAX = .75 * .20
ON_TOP = 1 / (1 - TAX)  # what has to come out for each dollar spent

src = open(os.path.join(HERE, "monthly.js")).read()
M = json.loads(src[src.index("{"):src.rindex("}") + 1])


def steady(growth, infl, rate, gross):
    """Balances at each of YEARS with the same return every month, and the year the money ran out (or None)."""
    bal, month, check, out = 1.0, (1 + growth) ** (1 / 12), rate / 100 * gross / 12, []
    for y in range(1, 51):
        for _ in range(12):
            bal = bal * month - check
            if bal < 0:
                return out + [0] * (len(YEARS) - len(out)), y
        check *= 1 + infl
        if y in YEARS:
            out.append(bal)
    return out, None


def fit(gross, inflations):
    def errors(g, i):
        return [abs(a - b) for rate, row in CHART.items() for a, b in zip(steady(g, i, rate, gross)[0], row)]
    return min((sum(e * e for e in errs), max(errs), g, i)
               for g in [x / 1000 for x in range(20, 90)] for i in inflations for errs in [errors(g, i)])


def real(start, rate, years, mix=.7):
    """The balance left (0 if it ran out), and what prices did, on real months."""
    s, b, check, prices = mix, 1 - mix, rate / 100 * ON_TOP / 12, 1.0
    for k in range(years):
        j = start + k - M["first"]
        if k:
            check *= 1 + M["infl"][j - 1]
        for m in range(j * 12, j * 12 + 12):
            left = s * (1 + M["stocks"][m]) + b * (1 + M["bonds"][m]) - check
            if left < 0:
                return 0, 1
            s, b = left * mix, left * (1 - mix)
        prices *= 1 + M["infl"][j]
    return s + b, prices


def main():
    rates = [x / 1000 for x in range(0, 42)]
    print("Closest steady growth and inflation to the chart")
    for name, gross, infl in [("tax on top of the spending", ON_TOP, rates), ("tax out of the spending", 1, rates),
                              ("today's dollars, tax on top", ON_TOP, [0]), ("today's dollars, tax out", 1, [0])]:
        sq, worst, g, i = fit(gross, infl)
        print(f"  {name:<28} growth {g:.1%}, inflation {i:.1%}: squared error {sq:.2f}, worst cell off by {worst:.2f}")
    _, _, g, i = fit(ON_TOP, rates)
    print(f"  8% on the first of those runs out in year {steady(g, i, 8, ON_TOP)[1]}\n")

    first, last = 1926, M["last"]
    grow, prices, n = 1.0, 1.0, last - first + 1
    for y in range(first, last + 1):
        j = y - M["first"]
        prices *= 1 + M["infl"][j]
        for m in range(j * 12, j * 12 + 12):
            grow *= 1 + .7 * M["stocks"][m] + .3 * M["bonds"][m]
    print(f"70/30 on real months, {first}-{last}: growth {grow ** (1 / n) - 1:.1%}, inflation {prices ** (1 / n) - 1:.1%}")
    print("Median left, future dollars / today's dollars (how many lasted)")
    for years in YEARS:
        starts = range(first, last - years + 2)
        cells = []
        for rate in CHART:
            ends = [real(y, rate, years) for y in starts]
            cells.append(f"{median(e for e, _ in ends):5.2f}/{median(e / p for e, p in ends):.2f} "
                         f"({sum(e > 0 for e, _ in ends)}/{len(starts)})")
        print(f"  {years}  " + "  ".join(cells))


if __name__ == "__main__":
    main()
