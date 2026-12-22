#!/usr/bin/env python3
"""Edit the site's text in the browser, then save it straight back into the HTML files.

    python3 tools/edit/server.py            # then open http://127.0.0.1:8770/2003/

It serves the repo like `python3 -m http.server`, with one difference: every .html page gets an edit mode. The text
blocks inside the page's <article> (paragraphs, headings, list items, quote footers, <summary> lines) become editable
in place. Enter splits a paragraph or list item in two, and Backspace at the start of the new one joins them again.
Links still work; Option-click (Alt-click) one to put the cursor in it instead.
Save sends back only the blocks you changed, and the server writes each one into the same spot in the source file.
Parts of a page that its scripts draw (tiles, tables, chart titles) aren't in the source, so they aren't editable here;
change those in the .js file.

On twelve-history/, each quote in "On the air" also gets a speaker menu and a "Checked" box, on the page and under its
video. Saving writes the speaker into the page and the day it was checked onto the quote (data-checked), so the checking
can be done a few quotes at a time.

Local only: it listens on 127.0.0.1, and the site's deploy leaves tools/ out. Review what changed with `git diff`.
"""
import datetime
import hashlib
import html as markup
import http.server
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PORT = int(os.environ.get("PORT", "8770"))
SCRIPTS = {f"/__edit/{name}": Path(__file__).with_name(name) for name in ("speakers.js", "editor.js")}

# blocks that can be edited: text containers that don't hold other blocks of their own kind
TAGS = "p|h1|h2|h3|h4|li|summary|footer|figcaption"
BLOCK = re.compile(rf"<({TAGS})(\s[^>]*)?>(.*?)</\1\s*>", re.S | re.I)
NESTED = re.compile(r"<(p|div|ul|ol|li|h[1-6]|blockquote|figure|table|section|details)[\s>]", re.I)
ID = re.compile(r"""\s+id\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)""", re.I)
MASK = re.compile(r"<(script|style|template)\b.*?</\1\s*>|<!--.*?-->", re.S | re.I)


def blocks(html):
    """The editable blocks of a page, in order: (block start, inner start, inner end, block end)."""
    a, b = html.find("<article"), html.rfind("</article>")
    if a < 0 or b < 0:
        return []
    # blank out scripts, styles and comments (same length, so positions still line up) before looking for blocks
    masked = MASK.sub(lambda m: " " * len(m.group(0)), html)
    out = []
    for m in BLOCK.finditer(masked, a, b):
        inner = m.group(3)
        if not inner.strip() or NESTED.search(inner):
            continue
        out.append((m.start(), m.start(3), m.end(3), m.end()))
    return out


def written(html, spot, pieces):
    """One block's new source: its text, or a block for each piece when it was split, each on its own line."""
    start, s, e, end = spot
    opening, closing = html[start:s], html[e:end]
    lead = html[html.rfind("\n", 0, start) + 1 : start]
    gap = "" if lead.strip() else "\n" + lead  # a block that shares its line with others stays on it
    another = closing + gap + ID.sub("", opening)  # an id can only be used once
    return opening + another.join(pieces) + closing


# "On the air": tables of quotes, a row for each show. The speaker is the row's second line, with where it was said if
# that wasn't the show ("George Kamel, on YouTube"). In a row whose quotes have different speakers, each has its own line.
AIR = re.compile(r'<table class="[^"]*\bhist--air\b.*?</table>', re.S)
ROW = re.compile(r"<tr>.*?</tr>", re.S)
ROW_HEAD = re.compile(r'(<th scope="row">[^<]*)(?:<span class="bb-subline">([^<]*)</span>)?</th>')
QUOTE = re.compile(r'<blockquote(?: data-checked="([^"]*)")?>(?:<span class="bb-subline said-by">([^<]*)</span>)?')


def speaker_and_place(line):
    if not line or line.startswith("on "):
        return "", line or ""
    speaker, _, place = line.partition(", on ")
    return speaker, place and "on " + place


def set_speakers(html, changes):
    """Writes changes, {quote number: {"speaker", "checked"}}, into the page. Returns its new source, how many quotes it
    has, and the lines now shown for each quote in a row that changed: {number: {"row", "own"}}."""
    count, lines = 0, {}
    today = datetime.date.today().isoformat()

    def new_row(m):
        nonlocal count
        row = m.group(0)
        found = list(QUOTE.finditer(row))
        numbers = range(count, count + len(found))
        count += len(found)
        if not any(n in changes for n in numbers):
            return row
        speaker, place = speaker_and_place(ROW_HEAD.search(row).group(2))
        quotes = []
        for n, q in zip(numbers, found):
            day, said = q.group(1), q.group(2) or speaker
            if n in changes:
                said = changes[n]["speaker"]
                day = (day or today) if changes[n]["checked"] else None
            quotes.append((day, said))
        shared = len({said for _, said in quotes}) == 1
        line = ", ".join(filter(None, [quotes[0][1] if shared else "", place]))
        for n, (_, said) in zip(numbers, quotes):
            lines[n] = {"row": line, "own": "" if shared else said}
        second = f'<span class="bb-subline">{line}</span>' if line else ""
        row = ROW_HEAD.sub(lambda h: h.group(1) + second + "</th>", row, count=1)
        left = iter(quotes)

        def new_quote(_):
            day, said = next(left)
            checked = f' data-checked="{day}"' if day else ""
            own = "" if shared else f'<span class="bb-subline said-by">{said}</span>'
            return f"<blockquote{checked}>{own}"

        return QUOTE.sub(new_quote, row)

    html = AIR.sub(lambda table: ROW.sub(new_row, table.group(0)), html)
    return html, count, lines


def version(html):
    return hashlib.sha1(html.encode()).hexdigest()[:12]


def inject(html):
    parts, last = [], 0
    for n, (_, s, _, _) in enumerate(blocks(html)):
        gt = s - 1  # the '>' of the opening tag
        parts += [html[last:gt], f' data-ed="{n}"']
        last = gt
    parts.append(html[last:])
    out = "".join(parts)
    tag = f'<script>window.__EDIT_VERSION__ = "{version(html)}";</script>'
    tag += "".join(f'<script src="{src}"></script>' for src in SCRIPTS)
    i = out.rfind("</body>")
    return out[:i] + tag + out[i:] if i >= 0 else out + tag


def page_file(url_path):
    p = (ROOT / url_path.lstrip("/")).resolve()
    if ROOT not in p.parents and p != ROOT:
        return None
    if p.is_dir():
        p = p / "index.html"
    return p if p.suffix == ".html" and p.is_file() else None


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_body(self, code, body, ctype):
        data = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path in SCRIPTS:
            return self.send_body(200, SCRIPTS[path].read_bytes(), "text/javascript; charset=utf-8")
        f = page_file(path)
        # a folder asked for without its trailing slash: let the base class redirect, so relative links still work
        if f and not ((ROOT / path.lstrip("/")).is_dir() and not path.endswith("/")):
            return self.send_body(200, inject(f.read_text(encoding="utf-8")), "text/html; charset=utf-8")
        return super().do_GET()

    def do_POST(self):
        if self.path != "/__edit/save":
            return self.send_body(404, "not found", "text/plain")
        req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        f = page_file(req.get("path", ""))
        if not f:
            return self.send_body(400, json.dumps({"error": "That page isn't an HTML file in this repo."}), "application/json")
        html = f.read_text(encoding="utf-8")
        if req.get("version") != version(html):
            return self.send_body(409, json.dumps({"error": "The file changed on disk since this page loaded. Reload, then make the edits again."}), "application/json")
        quotes = {int(k): v for k, v in req.get("quotes", {}).items()}
        for q in quotes.values():
            q["speaker"] = markup.escape(" ".join(q["speaker"].split()).replace("'", "’"), quote=False)
            if not q["speaker"] or ", on " in q["speaker"]:
                return self.send_body(400, json.dumps({"error": "A speaker needs a name, without “, on” in it."}), "application/json")
        lines = {}
        if quotes:
            html, count, lines = set_speakers(html, quotes)
            if count != req.get("quoteCount") or any(n not in lines for n in quotes):
                return self.send_body(400, json.dumps({"error": "The quotes no longer line up with the file. Reload."}), "application/json")
        spots = blocks(html)  # after the speakers, which move the text but don't add or remove blocks
        edits = {int(k): v for k, v in req.get("edits", {}).items()}
        if any(n < 0 or n >= len(spots) for n in edits):
            return self.send_body(400, json.dumps({"error": "An edited block no longer lines up with the file. Reload."}), "application/json")
        # each edit is a list: the block's text, or its pieces if it was split. Write from the end of the file backwards,
        # so earlier positions stay put
        for n in sorted(edits, reverse=True):
            html = html[: spots[n][0]] + written(html, spots[n], edits[n]) + html[spots[n][3] :]
        # the editor renumbers its blocks by the same count, so a mismatch would put the next save in the wrong place
        if len(blocks(html)) != len(spots) + sum(sum(1 for p in e if p.strip()) - 1 for e in edits.values()):
            return self.send_body(400, json.dumps({"error": "That edit doesn't fit the page's layout, so nothing was saved."}), "application/json")
        f.write_text(html, encoding="utf-8")
        saved = len(edits) + len(quotes)
        print(f"saved {saved} change(s) to {f.relative_to(ROOT)}", flush=True)
        return self.send_body(200, json.dumps({"ok": True, "version": version(html), "saved": saved, "quotes": lines}), "application/json")


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default, 5, drops some of a page's scripts when they're all asked for at once


if __name__ == "__main__":
    srv = Server(("127.0.0.1", PORT), Handler)
    print(f"Edit mode: http://127.0.0.1:{PORT}/  (Ctrl+C to stop)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        sys.exit(0)
