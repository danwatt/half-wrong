#!/usr/bin/env python3
"""Replicate a Morningstar "Hypothetical Portfolio Illustration" from Yahoo Finance daily prices, then rerun it
under the half-wrong page's rules to see which assumption moves the result.

    python3 check_hypo.py report.pdf [report2.pdf ...]       # read the settings from the report (needs pdftotext)
    python3 check_hypo.py report.txt                          # or from `pdftotext -layout report.pdf report.txt`
    python3 check_hypo.py --ticker AGTHX --start 2003-10-31 --end 2026-10-31 \\
        --invest 500000 --withdraw 40000 --freq yearly --raise 0.04 --load 0.02   # no report, settings by hand

What a report gives us: start and end dates, each holding's ticker, initial amount, regular amount (negative =
withdrawal) and frequency, front load, and the portfolio's year-by-year table. The yearly raise isn't printed;
it is inferred from the Distribution/Withdrawal column. Morningstar's first regular transaction falls at the end
of the month after the start (an Oct 31 start withdraws on Nov 30, then every 12 months); the script checks that
against the report's year-end balances and refits the month if another one matches better.

Only numbers are read from the report; names on it are never printed. Keep the PDFs and their text out of git.

Returns are Yahoo daily closes with every dividend and capital gain reinvested at the ex-date close (the same
series explainer-4/build-funds.py uses). Before the mid-1990s Yahoo misses some capital-gain distributions, so
early starts will run low. Real (after-inflation) figures use the calendar-year CPI in ../data.js and are
approximate for partial years.
"""
import argparse, calendar, datetime as dt, importlib.util, json, os, pickle, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache")
FREQ = {"once a mo": 1, "monthly": 1, "every 3 mo": 3, "quarterly": 3, "twice a yr": 6, "semiannual": 6,
        "once a yr": 12, "yearly": 12}

# ---------------------------------------------------------------- data


def _build_funds():
    sys.dont_write_bytecode = True  # no __pycache__ in explainer-4/
    spec = importlib.util.spec_from_file_location("build_funds", os.path.join(ROOT, "explainer-4", "build-funds.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def prices(ticker, refresh=False):
    """{date: total-return index} from Yahoo, cached for a day in .cache/."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f"{ticker}.pkl")
    if not refresh and os.path.exists(path) and (dt.datetime.now().timestamp() - os.path.getmtime(path)) < 86400:
        return pickle.load(open(path, "rb"))
    series = _build_funds().daily_total_return(ticker)
    pickle.dump(series, open(path, "wb"))
    return series


class Index:
    def __init__(self, series):
        self.s, self.days = series, sorted(series)

    def at(self, d):  # value on the last trading day on or before d
        import bisect
        i = bisect.bisect_right(self.days, d) - 1
        if i < 0:
            sys.exit(f"no price on or before {d}")
        return self.s[self.days[i]]


def cpi_by_year():
    t = open(os.path.join(ROOT, "data.js")).read()
    h = json.loads(t[t.index("=", t.index("window.HIST")) + 1:].strip().rstrip(";"))
    return {h["first"] + i: v for i, v in enumerate(h["infl"])}


INFL = cpi_by_year()


def cpi_factor(a, b):
    """Approximate price growth from date a to date b, spreading each calendar year's CPI evenly."""
    f, d = 1.0, a
    while d < b:
        y = d.year
        nxt = min(b, dt.date(y + 1, 1, 1))
        r = INFL.get(y, INFL[max(INFL)])  # years past the data reuse the latest year
        f *= (1 + r) ** ((nxt - d).days / (366 if calendar.isleap(y) else 365))
        d = nxt
    return f


# ---------------------------------------------------------------- reading a report


def num(s):
    return float(s.replace(",", "").replace("$", ""))


def read_report(path):
    name = os.path.basename(path)
    if path.lower().endswith(".pdf"):
        if not shutil.which("pdftotext"):
            sys.exit("pdftotext not found: run `pdftotext -layout report.pdf report.txt` elsewhere and pass the .txt")
        out = os.path.join(tempfile.mkdtemp(), "report.txt")
        subprocess.run(["pdftotext", "-layout", path, out], check=True, stderr=subprocess.DEVNULL)
        path = out
    text = open(path, errors="replace").read()

    m = re.search(r"Hypothetical Portfolio Illustration.*?\n\s*(\d\d)-(\d\d)-(\d{4}) to (\d\d)-(\d\d)-(\d{4})", text, re.S)
    if not m:
        sys.exit(f"{path}: no 'Hypothetical Portfolio Illustration' date range found")
    start = dt.date(int(m[3]), int(m[1]), int(m[2]))
    end = dt.date(int(m[6]), int(m[4]), int(m[5]))

    if re.search(r"Rebalance\s+(?!None\s*$)\w+\s*$", text, re.M):
        print("  warning: the report rebalances; this script doesn't, so multi-fund results will drift")

    # Investment Assumptions: one row per holding, ticker on the following line as "(USD, TICKER)"
    block = text[text.index("Investment Assumptions"):]
    block = block[:block.index("Disclosure")]
    holdings = []
    lines = block.splitlines()
    for i, line in enumerate(lines):
        row = re.search(r"([\d,]+)\s+(-?[\d,]+|—)\s+(Once a|Every \d+|Twice a|Custom)\b.*?"
                        r"\b([YN])\s+([YN])\s+([YN])\s+\S+\s+([\d.]+)%\s+([\d.]+)%", line)
        if not row:
            continue
        tick = None
        for nxt in lines[i + 1:i + 4]:
            t = re.search(r"\(\w+,\s*([A-Z0-9.^-]+)\)", nxt)
            if t:
                tick = t[1]
                break
        follow = " ".join(lines[i + 1:i + 3])
        word = row[3].lower() + " " + (re.search(r"\b(Mo|Yr)\b", follow) or [None, "Yr"])[1].lower()
        freq = next((v for k, v in FREQ.items() if word.startswith(k)), None)
        if row[3] == "Custom":
            print("  warning: custom transaction schedule; using the regular amount once a year")
            freq = 12
        holdings.append(dict(ticker=tick, invest=num(row[1]), amount=0.0 if row[2] == "—" else num(row[2]),
                             freq=freq or 12, reinvest=(row[4] == "Y", row[5] == "Y"),
                             load=float(row[7]) / 100, fee=float(row[8]) / 100))
    if not holdings:
        sys.exit(f"{path}: couldn't read the Investment Assumptions rows")
    for h in holdings:
        if not h["ticker"]:
            sys.exit(f"{path}: a holding has no ticker")
        if not all(h["reinvest"]):
            print(f"  warning: {h['ticker']} pays distributions out; this script always reinvests them")
        if h["fee"]:
            print(f"  warning: {h['ticker']} has a {h['fee']:.2%} annual fee; not modelled")

    # the portfolio's year-by-year table (first occurrence of each period)
    rows = {}
    for m in re.finditer(r"^\s*(\w+)-(\w+)\s+(\d{4})\s+([-\d,]+)\s+([-\d,]+)\s+([-\d,]+)\s+([-\d,]+)\s+([-\d,]+)\s+"
                         r"([-\d,]+)\s+([-\d,]+)\s+(-?[\d.]+)\s*$", text, re.M):
        y = int(m[3])
        if y not in rows:
            rows[y] = dict(begin=num(m[4]), new=num(m[5]), out=num(m[6]), end=num(m[10]), full=m[1] == "January"
                           and m[2] == "December")
    # "$308,643", or rounded as "$1.26 mil": then the last row of the table has it to the dollar
    final = re.search(r"Final Market Value Net\s+\$([\d,.]+)\s*(mil|bil)?", text)
    if final:
        final = num(final[1]) * {None: 1, "mil": 1e6, "bil": 1e9}[final[2]]
        last = rows[max(rows)]["end"] if rows else None
        if last is not None and abs(last - final) <= max(1.0, 0.01 * final):
            final = last
    return dict(start=start, end=end, holdings=holdings, table=rows, final=final, name=name)


def infer_raise(table, sign):
    """Yearly raise from consecutive full years' Distribution/Withdrawal (or New Investment) column."""
    key = "out" if sign < 0 else "new"
    full = [table[y][key] for y in sorted(table) if table[y]["full"] and table[y][key] > 0]
    ratios = [b / a - 1 for a, b in zip(full, full[1:]) if a > 0 and b / a < 1.5]
    ratios = [r for r in ratios if abs(r - ratios[0]) < 0.002] if ratios else []  # skip the run-out year
    return round(sum(ratios) / len(ratios), 4) if ratios else 0.0


# ---------------------------------------------------------------- the model


def month_end(y, m):
    return dt.date(y, m, calendar.monthrange(y, m)[1])


def add_months(d, n):
    y, m = divmod(d.month - 1 + n, 12)
    return month_end(d.year + y, m + 1)


def simulate(plan, idx, first=1, raise_=None, cpi_raises=False, monthly=False, scale=1.0, start=None):
    """Run every holding month-end by month-end. Returns ending value, run-out date, year-end values.

    first: months after the start of the first regular transaction (Morningstar: 1). raise_: yearly raise
    (default: the plan's). cpi_raises: raise by CPI over the 12 months before. monthly: spread a
    yearly amount over 12 month-end payments. scale: multiply every regular amount (for the most that lasts)."""
    start = start or plan["start"]
    end = plan["end"]
    hs = []
    for h in plan["holdings"]:
        i = idx[h["ticker"]]
        hs.append(dict(h=h, i=i, val=h["invest"] * (1 - h["load"]), last=i.at(start), amt=h["amount"] * scale,
                       per=h["freq"], out=None))
    if monthly:
        for s in hs:
            s["amt"], s["per"] = s["amt"] / s["per"], 1
    g = plan["raise"] if raise_ is None else raise_
    yearend, d = {}, start
    base = start if start.day == calendar.monthrange(start.year, start.month)[1] else start.replace(day=1)
    for n in range(0, 12 * 200):
        if n:
            d = add_months(base, n)
            if d > end:
                break
            for s in hs:
                v = s["i"].at(d)
                s["val"] *= v / s["last"]
                s["last"] = v
        k = n - first  # months since the first regular transaction
        if k >= 0 and k % 12 == 0 and k > 0:
            for s in hs:
                s["amt"] *= cpi_factor(add_months(d, -12), d) if cpi_raises else (1 + g)
        if k >= 0 and d < end:
            for s in hs:
                if k % s["per"] or s["out"]:
                    continue
                a = s["amt"]
                if a < 0:
                    if -a >= s["val"]:
                        s["out"], s["val"] = d, 0.0
                    else:
                        s["val"] += a
                elif a > 0:
                    s["val"] += a * (1 - s["h"]["load"])
        if d.month == 12:
            yearend[d.year] = sum(s["val"] for s in hs)
    for s in hs:  # a partial last month, when the end date isn't a month-end
        v = s["i"].at(end)
        s["val"] *= v / s["last"]
    outs = [s["out"] for s in hs if s["out"]]
    return dict(end=sum(s["val"] for s in hs), out=max(outs) if len(outs) == len(hs) and outs else None,
                yearend=yearend)


def fit_error(plan, idx, first):
    r = simulate(plan, idx, first=first)
    errs = [abs(r["yearend"].get(y, 0) / row["end"] - 1) for y, row in plan["table"].items()
            if row["end"] > 0 and y in r["yearend"]]
    return sum(errs) / len(errs) if errs else float("inf"), r


def most_that_lasts(plan, idx, first, **kw):
    lo, hi = 0.0, 4.0
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if simulate(plan, idx, first=first, scale=mid, **kw)["out"] is None else (lo, mid)
    return lo


# ---------------------------------------------------------------- report


def money(x):
    return f"${x:,.0f}"


def describe(r, plan, start=None):
    start = start or plan["start"]
    if r["out"]:
        years = (r["out"] - start).days / 365.25
        return f"ran out {r['out']:%b %Y} (year {int(years) + 1})"
    real = r["end"] / cpi_factor(start, plan["end"])
    invested = sum(h["invest"] * (1 - h["load"]) for h in plan["holdings"])
    left = f"{money(r['end'])} left, about {money(real)} in {start:%b %Y} dollars"
    if not any(h["amount"] < 0 for h in plan["holdings"]):
        return left
    return left + (" (kept up)" if real >= invested else " (shrank)")


def outcome(r, plan, start=None):
    """The same result as describe(), as numbers for reports.js."""
    start = start or plan["start"]
    if r["out"]:
        return dict(ranOut=r["out"].isoformat()[:7], final=0.0, real=0.0, outcome="out")
    real = r["end"] / cpi_factor(start, plan["end"])
    invested = sum(h["invest"] * (1 - h["load"]) for h in plan["holdings"])
    return dict(ranOut=None, final=round(r["end"]), real=round(real), outcome="kept" if real >= invested else "shrank")


def check(plan, idx):
    """Print the check, and return it as a dict for --js."""
    res = dict(start=plan["start"].isoformat(), end=plan["end"].isoformat(), raise_=plan["raise"],
               raiseInferred=bool(plan.get("inferred")), fromReport=bool(plan.get("table")),
               holdings=[dict(ticker=h["ticker"], invest=h["invest"], load=h["load"], amount=h["amount"],
                              freq=h["freq"]) for h in plan["holdings"]])
    hs = plan["holdings"]
    print(f"\n== {plan.get('name', 'by hand')}: {plan['start']} to {plan['end']}")
    for h in hs:
        how = {1: "monthly", 3: "quarterly", 6: "twice a year", 12: "yearly"}[h["freq"]]
        print(f"  {h['ticker']}: {money(h['invest'])} in, {h['load']:.2%} load "
              f"({money(h['invest'] * (1 - h['load']))} invested); "
              f"{'withdraw' if h['amount'] < 0 else 'add'} {money(abs(h['amount']))} {how}")
    print(f"  raise each year: {plan['raise']:.2%}" + (" (inferred from the report)" if plan.get("inferred") else ""))
    if plan["start"].year < 1996:
        print("  warning: Yahoo misses some capital-gain distributions before the mid-1990s; expect low results")

    first = 1
    if plan.get("table"):
        err, r = fit_error(plan, idx, 1)
        if err > 0.005:
            best = min(range(0, 13), key=lambda f: fit_error(plan, idx, f)[0])
            berr, br = fit_error(plan, idx, best)
            if berr < err:
                print(f"  first transaction fits best {best} month(s) after the start "
                      f"(error {berr:.2%} vs {err:.2%} at 1 month)")
                first, err, r = best, berr, br
        print(f"\n  Year-end value     Morningstar   replicated    diff")
        for y, row in sorted(plan["table"].items()):
            ours = r["yearend"].get(y, r["end"] if y == plan["end"].year else 0)
            diff = f"{(ours / row['end'] - 1) * 100:+6.2f}%" if row["end"] else ""
            print(f"  {y}            {money(row['end']):>12}  {money(ours):>12}  {diff}")
        print(f"  mean year-end error {err:.2%}")
        if plan.get("final") is not None:
            print(f"  final: Morningstar {money(plan['final'])}, replicated {describe(r, plan)}")
        rows = sorted(plan["table"].items())
        gone = next((y for y, row in rows if row["end"] <= 0 and row["begin"] > 0), None)
        res["morningstar"] = dict(final=plan.get("final"), ranOutYear=gone, years=[
            dict(year=y, begin=row["begin"], added=row["new"], withdrawn=row["out"], end=row["end"]) for y, row in rows])
        res["fit"] = dict(firstMonth=first, meanError=round(err, 5))
    else:
        r = simulate(plan, idx, first=first)
        print(f"  result: {describe(r, plan)}")
        res["morningstar"] = None
    res["replicated"] = dict(outcome(r, plan), years={y: round(v) for y, v in sorted(r["yearend"].items())})

    for h in hs:
        a, b = idx[h["ticker"]].at(plan["start"]), idx[h["ticker"]].at(plan["end"])
        yrs = (plan["end"] - plan["start"]).days / 365.25
        print(f"  {h['ticker']} compounded {((b / a) ** (1 / yrs) - 1) * 100:.2f}% a year over {yrs:.1f} years "
              f"(no money in or out)")
        res.setdefault("compounded", {})[h["ticker"]] = round((b / a) ** (1 / yrs) - 1, 5)
    infl = cpi_factor(plan["start"], plan["end"]) ** (1 / ((plan["end"] - plan["start"]).days / 365.25)) - 1
    print(f"  prices rose about {infl:.2%} a year over the same stretch")
    res["length"], res["inflation"] = round((plan["end"] - plan["start"]).days / 365.25, 2), round(infl, 5)

    res["rules"], res["mostThatLasts"] = [], None
    if not any(h["amount"] < 0 for h in hs):
        return res
    print("\n  One rule at a time (half-wrong page: monthly checks on the 1st, raised by last year's CPI):")
    jan = dt.date(plan["start"].year, 12, 31) if plan["start"].month != 12 else plan["start"]
    variants = [
        ("morningstar", "as Morningstar ran it", {}),
        ("cpi", "raised by CPI instead", dict(cpi_raises=True)),
        ("monthly", "paid monthly instead", dict(monthly=True)),
        ("both", "monthly and CPI raises", dict(monthly=True, cpi_raises=True)),
        ("dec31", f"monthly + CPI, starting {jan:%b %d %Y}", dict(monthly=True, cpi_raises=True, start=jan)),
    ]
    if plan["start"].month != 12:  # the half-wrong page's retiree for the start year begins the January before
        prior = dt.date(plan["start"].year - 1, 12, 31)
        variants.append(("site", f"monthly + CPI, starting {prior:%b %d %Y}",
                         dict(monthly=True, cpi_raises=True, start=prior)))
    for key, label, kw in variants:
        f = 0 if kw.get("start") else first  # a Dec 31 start pays its first check right away
        v = simulate(plan, idx, first=f, **kw)
        print(f"    {label:38} {describe(v, plan, kw.get('start'))}")
        res["rules"].append(dict(outcome(v, plan, kw.get("start")), key=key,
                                 start=(kw.get("start") or plan["start"]).isoformat(),
                                 monthly=bool(kw.get("monthly")), cpi=bool(kw.get("cpi_raises"))))
    s = most_that_lasts(plan, idx, first)
    yearly = sum(-h["amount"] * 12 / h["freq"] for h in hs if h["amount"] < 0) * s
    invested = sum(h["invest"] * (1 - h["load"]) for h in hs)
    print(f"  Most that still had money left at the end, same rules: {money(yearly)} the first year "
          f"({yearly / invested:.2%} of {money(invested)})")
    res["mostThatLasts"] = dict(amount=round(yearly), rate=round(yearly / invested, 5))
    return res


def write_js(path, results):
    """reports.js for index.html: settings and numbers only, never the report's file name or the names on it."""
    seen = {}
    for r in results:
        r["raise"] = r.pop("raise_")
        base = "-".join(sorted(h["ticker"] for h in r["holdings"])) + "-" + r["start"]
        seen[base] = seen.get(base, 0) + 1
        r["id"] = base if seen[base] == 1 else f"{base}-{seen[base]}"
    data = dict(built=dt.date.today().isoformat(), reports=results)
    with open(path, "w") as f:
        f.write("// Written by check_hypo.py --js from Morningstar Hypothetical Portfolio Illustrations. Don't edit by hand.\n")
        f.write("window.HYPO = " + json.dumps(data, indent=1) + ";\n")
    print(f"\nwrote {path} ({len(results)} report{'s' if len(results) != 1 else ''})")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("reports", nargs="*", help="Morningstar hypothetical PDFs (or pdftotext -layout output)")
    ap.add_argument("--ticker")
    ap.add_argument("--start", type=dt.date.fromisoformat)
    ap.add_argument("--end", type=dt.date.fromisoformat)
    ap.add_argument("--invest", type=float, default=500_000, help="amount before the load")
    ap.add_argument("--withdraw", type=float, default=0, help="each withdrawal, as Morningstar's Subsequent amount (positive)")
    ap.add_argument("--contribute", type=float, default=0, help="each contribution")
    ap.add_argument("--freq", default="yearly", choices=["monthly", "quarterly", "semiannual", "yearly"])
    ap.add_argument("--raise", dest="raise_", type=float, help="yearly raise, e.g. 0.04 (default: from the report)")
    ap.add_argument("--load", type=float, default=0.0, help="front load, e.g. 0.02")
    ap.add_argument("--refresh", action="store_true", help="re-download prices even if cached today")
    ap.add_argument("--js", action="store_true",
                    help="also write the results to reports.js next to this script, for index.html")
    a = ap.parse_args()

    plans = []
    for p in a.reports:
        plan = read_report(p)
        sign = -1 if any(h["amount"] < 0 for h in plan["holdings"]) else 1
        plan["raise"] = a.raise_ if a.raise_ is not None else infer_raise(plan["table"], sign)
        plan["inferred"] = a.raise_ is None
        plans.append(plan)
    if a.ticker:
        if not (a.start and a.end):
            ap.error("--ticker needs --start and --end")
        amt = -a.withdraw if a.withdraw else a.contribute
        plans.append({"start": a.start, "end": a.end, "table": {}, "raise": a.raise_ or 0.0,
                      "holdings": [dict(ticker=a.ticker.upper(), invest=a.invest, amount=amt, freq=FREQ[a.freq],
                                        reinvest=(True, True), load=a.load, fee=0.0)]})
    if not plans:
        ap.error("give a report or --ticker")
    tickers = {h["ticker"] for p in plans for h in p["holdings"]}
    idx = {t: Index(prices(t, a.refresh)) for t in tickers}
    results = [check(p, idx) for p in plans]
    if a.js:
        write_js(os.path.join(HERE, "reports.js"), [r for r in results if r["fromReport"]] or results)


if __name__ == "__main__":
    main()
