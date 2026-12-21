#!/usr/bin/env python3
"""Build monthly.js: monthly S&P 500 and 10-year Treasury total returns, and yearly inflation, from Robert Shiller's
ie_data.xls (https://shillerdata.com/). Only the Trinity page uses it; the rest of the site stays on ../data.js.

  stocks[i], bonds[i]   total return for month i, where i = (year - first) * 12 + (month - 1)
  infl[j]               December-to-December CPI change for year first + j

Shiller's stock prices are each month's average of daily closes, not month-end closes, and his bond returns are
computed from the 10-year Treasury yield, not traded bond prices. Only finished years with all twelve months are kept
(Shiller fills in the current month and its CPI with estimates).

Usage: python3 build-monthly.py   (needs pandas and xlrd)
"""
import datetime, io, json, os, re, urllib.request
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))


def get(url):
    return urllib.request.urlopen(url, timeout=120).read()


def load():
    html = get("https://shillerdata.com/").decode("utf-8", "replace")
    url = re.search(r'href="([^"]*/ie_data\.xls[^"]*)"', html).group(1)
    d = pd.read_excel(io.BytesIO(get(("https:" + url) if url.startswith("//") else url)), sheet_name="Data", header=None).iloc[8:]
    d = d[pd.to_numeric(d[0], errors="coerce").notna()][[0, 4, 9, 18]].astype(float).dropna()
    d.columns = ["date", "cpi", "rtr", "rbond"]
    d["y"] = (d.date + 1e-6).astype(int)
    d["m"] = ((d.date - d.y) * 100 + 0.5).astype(int)
    d["rs"], d["rb"] = (d.rtr * d.cpi).pct_change(), (d.rbond * d.cpi).pct_change()
    return {(int(r.y), int(r.m)): (r.rs, r.rb, r.cpi) for r in d.itertuples()}


def main():
    mon = load()
    this_year = datetime.date.today().year
    full = sorted(y for y in {k[0] for k in mon} if y < this_year and all((y, m) in mon and mon[(y, m)][0] == mon[(y, m)][0] for m in range(1, 13))
                  and (y - 1, 12) in mon)
    first, last = full[0], full[-1]
    assert full == list(range(first, last + 1)), "a gap in the years"
    out = {
        "source": "Robert Shiller, ie_data.xls (shillerdata.com): S&P 500 and 10-year Treasury monthly total returns, CPI",
        "first": first, "last": last,
        "stocks": [round(mon[(y, m)][0], 6) for y in full for m in range(1, 13)],
        "bonds": [round(mon[(y, m)][1], 6) for y in full for m in range(1, 13)],
        "infl": [round(mon[(y, 12)][2] / mon[(y - 1, 12)][2] - 1, 6) for y in full],
    }
    with open(os.path.join(HERE, "monthly.js"), "w") as f:
        f.write("// Built by build-monthly.py from Robert Shiller's ie_data.xls. Do not edit by hand.\n")
        f.write("window.MONTHLY = " + json.dumps(out, separators=(",", ":")) + ";\n")
    print(f"monthly.js: {first}-{last}, {len(out['stocks'])} months")


if __name__ == "__main__":
    main()
