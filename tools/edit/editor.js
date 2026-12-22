// Edit mode for tools/edit/server.py: makes each block the server marked with data-ed editable in place, and saves
// the ones that changed back into the page's source file. Not part of the site; the server adds it to pages it serves.
// Who said each quote on twelve-history/ is edited by speakers.js and saved from here.
(() => {
  const css = `
    [data-ed] { cursor: text; border-radius: 3px; transition: outline-color .1s; outline: 1px dashed transparent; outline-offset: 3px; }
    [data-ed] a[href] { cursor: pointer; }
    [data-ed]:hover { outline-color: color-mix(in srgb, currentColor 35%, transparent); }
    [data-ed]:focus { outline: 2px solid #0a64c8; outline-offset: 3px; }
    [data-ed]:empty::before { content: "\\200b"; } /* a new, empty paragraph keeps its line */
    [data-ed].ed-changed { background: color-mix(in srgb, #ffd21f 22%, transparent); }
    .ed-bar { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; display: flex; align-items: center; gap: 8px;
      padding: 8px 10px 8px 14px; border-radius: 10px; background: #121a26; color: #fff; box-shadow: 0 6px 24px rgb(0 0 0 / .25);
      font: 600 13px/1.2 system-ui, sans-serif; }
    .ed-bar button { font: inherit; border: 0; border-radius: 6px; padding: 8px 12px; cursor: pointer; }
    .ed-bar .ed-save { background: #0a64c8; color: #fff; }
    .ed-bar .ed-save:disabled { background: #3a4556; color: #9aa4b4; cursor: default; }
    .ed-bar .ed-discard { background: transparent; color: #cfd6e2; }
    .ed-bar .ed-discard:disabled { visibility: hidden; }
    .ed-bar .ed-next { background: #2a3648; color: #fff; }
    .ed-bar .ed-msg { min-width: 12em; }
    .ed-bar .ed-msg.err { color: #ff94a8; }`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);

  const speakers = window.speakerEdits;
  let version = window.__EDIT_VERSION__;
  let saving = false;
  const orig = new Map(); // each editable block, with its HTML as last saved
  const splits = new Map(); // a block that was split since the last save, with the new blocks after it, in order
  const pieces = (el) => [el, ...(splits.get(el) || [])];
  const ownerOf = (el) => [...orig.keys()].find((block) => pieces(block).includes(el));
  const bar = document.createElement("div");
  bar.className = "ed-bar";
  bar.innerHTML = `<span class="ed-msg">Edit mode: click any text</span><button type="button" class="ed-discard">Discard</button><button type="button" class="ed-save">Save</button>`;
  const save = bar.querySelector(".ed-save");
  const discard = bar.querySelector(".ed-discard");

  const changed = () =>
    [...orig.keys()].filter((el) => splits.has(el) || el.innerHTML !== orig.get(el));
  const unsaved = () => changed().length + speakers.count();
  /** The message and the Save buttons, in the bar and under a video that's playing. */
  function say(text, { error = false, canSave = false } = {}) {
    for (const el of document.querySelectorAll(".ed-msg")) {
      el.textContent = text;
      el.classList.toggle("err", error);
    }
    for (const button of document.querySelectorAll(".ed-save")) button.disabled = !canSave;
  }
  function refresh(note) {
    const els = changed();
    const count = unsaved();
    for (const el of orig.keys()) {
      for (const piece of pieces(el)) piece.classList.toggle("ed-changed", els.includes(el));
    }
    discard.disabled = !count;
    const waiting = count ? `${count} unsaved change${count > 1 ? "s" : ""}` : "";
    say(note || waiting || "Edit mode: click any text", { canSave: count > 0 && !saving });
  }

  // what the browser's editing leaves behind that the source never had: non-breaking spaces, a stray trailing <br>
  const clean = (html, was) => {
    let h = html.replace(/<br\s*\/?>\s*$/i, "");
    if (!/&nbsp;|\u00a0/.test(was)) h = h.replace(/&nbsp;|\u00a0/g, " ");
    return h;
  };

  /** A block's text to save, as a list: one entry, or one for each piece with text in it if it was split. */
  function textOf(el) {
    const was = orig.get(el);
    if (!splits.has(el)) return [clean(el.innerHTML, was)];
    const texts = pieces(el).map((piece) => clean(piece.innerHTML, was).trim());
    const kept = texts.filter(Boolean);
    return kept.length ? kept : [""];
  }

  /** After a save: the new blocks become blocks like any other, and all are renumbered the way the server counts them. */
  function settle(edits) {
    const blocks = [...orig.keys()].sort((a, b) => a.dataset.ed - b.dataset.ed);
    let shift = 0;
    for (const el of blocks) {
      const n = Number(el.dataset.ed);
      const texts = edits[n];
      el.dataset.ed = n + shift;
      if (!texts) continue;
      const all = pieces(el);
      splits.delete(el);
      all.forEach((piece, i) => {
        if (i >= texts.length) return piece.remove();
        piece.innerHTML = texts[i];
        piece.dataset.ed = n + shift + i;
        orig.set(piece, piece.innerHTML);
      });
      if (texts[0].trim()) shift += texts.length - 1;
      else {
        // emptied: the server doesn't count a block with no text
        orig.delete(el);
        el.removeAttribute("data-ed");
        el.contentEditable = "false";
        shift -= 1;
      }
    }
  }

  // ---------- Enter splits a paragraph or list item; Backspace at the start of the new one joins them again
  const caretAt = (node, offset) => getSelection().collapse(node, offset);

  function split(el) {
    const range = getSelection().getRangeAt(0);
    range.deleteContents();
    // the bold, links and so on the caret is inside: the split leaves a copy of each on both sides
    const around = [];
    for (let node = range.startContainer; node !== el; node = node.parentNode) {
      if (node.nodeType === Node.ELEMENT_NODE) around.push(node);
    }
    range.setEnd(el, el.childNodes.length);
    const rest = el.cloneNode(false);
    rest.removeAttribute("id");
    rest.dataset.ed = "new";
    rest.append(range.extractContents());
    const copies = [];
    for (
      let node = rest.firstElementChild;
      copies.length < around.length;
      node = node.firstElementChild
    ) {
      node.removeAttribute("id");
      copies.unshift(node);
    }
    for (const node of [...around, ...copies]) {
      if (!node.textContent && !node.querySelector("img, svg")) node.remove();
    }
    el.after(rest);
    const owner = ownerOf(el);
    const all = pieces(owner);
    all.splice(all.indexOf(el) + 1, 0, rest);
    splits.set(owner, all.slice(1));
    rest.focus();
    caretAt(rest, 0);
    refresh();
  }

  /** True if the caret was at the start of a new block, which is now joined to the one before it. */
  function join(el) {
    const caret = getSelection().getRangeAt(0);
    const before = document.createRange();
    before.setStart(el, 0);
    before.setEnd(caret.startContainer, caret.startOffset);
    if (!orig.has(el) && caret.collapsed && !before.toString()) {
      const owner = ownerOf(el);
      const all = pieces(owner);
      const previous = all[all.indexOf(el) - 1];
      const end = previous.childNodes.length;
      previous.append(...el.childNodes);
      el.remove();
      const left = all.slice(1).filter((piece) => piece !== el);
      if (left.length) splits.set(owner, left);
      else splits.delete(owner);
      previous.focus();
      caretAt(previous, end);
      refresh();
      return true;
    }
    return false;
  }

  async function doSave() {
    if (saving || !unsaved()) return;
    const els = changed();
    const quotes = speakers.edits();
    const edits = {};
    els.forEach((el) => {
      edits[el.dataset.ed] = textOf(el);
    });
    saving = true;
    say("Saving…");
    try {
      const r = await fetch("/__edit/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: location.pathname,
          version,
          edits,
          quotes,
          quoteCount: speakers.total(),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.statusText);
      version = j.version;
      settle(edits);
      speakers.saved(quotes, j.quotes);
      saving = false;
      refresh(`Saved ${j.saved} change${j.saved > 1 ? "s" : ""} to the file`);
    } catch (e) {
      saving = false;
      say(e.message, { error: true, canSave: true });
    }
  }

  function start() {
    document.querySelectorAll("[data-ed]").forEach((el) => {
      el.contentEditable = "true";
      el.spellcheck = true;
      orig.set(el, el.innerHTML);
    });
    document.body.append(bar);
    speakers.start({ bar, save: doSave, onChange: () => refresh() });
    refresh();
  }

  document.addEventListener("input", (e) => {
    if (e.target.closest?.("[data-ed]")) refresh();
  });
  // Enter splits a paragraph or list item and does nothing in other blocks; pasted text comes in plain
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      doSave();
      return;
    }
    const block = e.target.closest?.("[data-ed]");
    if (!block || e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      if (!e.shiftKey && block.matches("p, li")) split(block);
    }
    if (e.key === "Backspace" && join(block)) e.preventDefault();
    if (e.key === "Escape") e.target.blur();
  });
  document.addEventListener("paste", (e) => {
    if (!e.target.closest?.("[data-ed]")) return;
    e.preventDefault();
    document.execCommand(
      "insertText",
      false,
      (e.clipboardData.getData("text/plain") || "").replace(/\s+/g, " "),
    );
  });
  // Links work as they do on the site. Two exceptions: Option-click (Alt) only puts the cursor in the link, to edit its
  // words, and a link that would leave the page waits until the changes on it are saved or discarded.
  const newTab = (e, link) => e.metaKey || e.ctrlKey || link.target === "_blank";
  const samePage = (link) =>
    link.href.includes("#") && link.href.split("#")[0] === location.href.split("#")[0];
  document.addEventListener(
    "click",
    (e) => {
      const link = e.target.closest?.("a[href]");
      if (!link || link.hasAttribute("download")) return;
      const editing = link.closest("[data-ed]") && (e.altKey || !getSelection().isCollapsed);
      const plays = link.matches(".video-link"); // in a dialog on this page
      const leaving = !newTab(e, link) && !samePage(link) && !plays && unsaved();
      if (!editing && !leaving) return;
      e.preventDefault();
      e.stopPropagation();
      if (!editing) refresh("Save or discard your changes, then follow the link");
    },
    true,
  );
  // browsers don't follow a link inside editable text, so do it here, after any handler of the page's own
  window.addEventListener("click", (e) => {
    const link = e.target.closest?.("[data-ed] a[href]");
    if (!link || e.defaultPrevented) return;
    e.preventDefault();
    if (newTab(e, link)) window.open(link.href, "_blank", "noopener");
    else location.href = link.href;
  });
  save.addEventListener("click", doSave);
  discard.addEventListener("click", () => {
    orig.forEach((html, el) => {
      for (const piece of splits.get(el) || []) piece.remove();
      el.innerHTML = html;
    });
    splits.clear();
    speakers.discard();
    refresh("Changes discarded");
  });
  window.addEventListener("beforeunload", (e) => {
    if (unsaved()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // after the page's own scripts have run, so the snapshot is what the reader sees
  if (document.readyState === "complete") setTimeout(start, 300);
  else window.addEventListener("load", () => setTimeout(start, 300));
})();
