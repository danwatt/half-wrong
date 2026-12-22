// Edit mode for tools/edit/server.py: makes each block the server marked with data-ed editable in place, and saves
// the ones that changed back into the page's source file. Not part of the site; the server adds it to pages it serves.
(() => {
  const css = `
    [data-ed] { cursor: text; border-radius: 3px; transition: outline-color .1s; outline: 1px dashed transparent; outline-offset: 3px; }
    [data-ed]:hover { outline-color: color-mix(in srgb, currentColor 35%, transparent); }
    [data-ed]:focus { outline: 2px solid #0a64c8; outline-offset: 3px; }
    [data-ed].ed-changed { background: color-mix(in srgb, #ffd21f 22%, transparent); }
    .ed-bar { position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; display: flex; align-items: center; gap: 8px;
      padding: 8px 10px 8px 14px; border-radius: 10px; background: #121a26; color: #fff; box-shadow: 0 6px 24px rgb(0 0 0 / .25);
      font: 600 13px/1.2 system-ui, sans-serif; }
    .ed-bar button { font: inherit; border: 0; border-radius: 6px; padding: 8px 12px; cursor: pointer; }
    .ed-bar .ed-save { background: #0a64c8; color: #fff; }
    .ed-bar .ed-save:disabled { background: #3a4556; color: #9aa4b4; cursor: default; }
    .ed-bar .ed-discard { background: transparent; color: #cfd6e2; }
    .ed-bar .ed-discard:disabled { visibility: hidden; }
    .ed-bar .ed-msg { min-width: 12em; }
    .ed-bar .ed-msg.err { color: #ff94a8; }`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);

  let version = window.__EDIT_VERSION__;
  const orig = new Map(); // each editable block, with its HTML as last saved
  const bar = document.createElement("div");
  bar.className = "ed-bar";
  bar.innerHTML = `<span class="ed-msg">Edit mode: click any text</span><button type="button" class="ed-discard">Discard</button><button type="button" class="ed-save">Save</button>`;
  const msg = bar.querySelector(".ed-msg");
  const save = bar.querySelector(".ed-save");
  const discard = bar.querySelector(".ed-discard");

  const changed = () => [...orig.keys()].filter((el) => el.innerHTML !== orig.get(el));
  function refresh(note) {
    const els = changed();
    const count = els.length;
    orig.forEach((_, el) => el.classList.toggle("ed-changed", els.includes(el)));
    save.disabled = !count;
    discard.disabled = !count;
    msg.classList.remove("err");
    if (note) msg.textContent = note;
    else if (count) msg.textContent = `${count} unsaved change${count > 1 ? "s" : ""}`;
    else msg.textContent = "Edit mode: click any text";
  }

  // what the browser's editing leaves behind that the source never had: non-breaking spaces, a stray trailing <br>
  const clean = (html, was) => {
    let h = html.replace(/<br\s*\/?>\s*$/i, "");
    if (!/&nbsp;|\u00a0/.test(was)) h = h.replace(/&nbsp;|\u00a0/g, " ");
    return h;
  };

  async function doSave() {
    const els = changed();
    if (!els.length) return;
    const edits = {};
    els.forEach((el) => {
      edits[el.dataset.ed] = clean(el.innerHTML, orig.get(el));
    });
    save.disabled = true;
    msg.textContent = "Saving…";
    try {
      const r = await fetch("/__edit/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: location.pathname, version, edits }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || r.statusText);
      version = j.version;
      els.forEach((el) => {
        el.innerHTML = edits[el.dataset.ed];
        orig.set(el, el.innerHTML);
      });
      refresh(`Saved ${j.saved} change${j.saved > 1 ? "s" : ""} to the file`);
    } catch (e) {
      save.disabled = false;
      msg.textContent = e.message;
      msg.classList.add("err");
    }
  }

  function start() {
    document.querySelectorAll("[data-ed]").forEach((el) => {
      el.contentEditable = "true";
      el.spellcheck = true;
      orig.set(el, el.innerHTML);
    });
    document.body.append(bar);
    refresh();
  }

  document.addEventListener("input", (e) => {
    if (e.target.closest?.("[data-ed]")) refresh();
  });
  // one block stays one block: no new paragraphs, and pasted text comes in plain
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      doSave();
      return;
    }
    if (e.key === "Enter" && e.target.closest?.("[data-ed]")) e.preventDefault();
    if (e.key === "Escape" && e.target.closest?.("[data-ed]")) e.target.blur();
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
  // a link inside text being edited shouldn't navigate (or open the page's own pop-ups)
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest?.("[data-ed]") && e.target.closest("a")) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  save.addEventListener("click", doSave);
  discard.addEventListener("click", () => {
    orig.forEach((html, el) => {
      el.innerHTML = html;
    });
    refresh("Changes discarded");
  });
  window.addEventListener("beforeunload", (e) => {
    if (changed().length) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // after the page's own scripts have run, so the snapshot is what the reader sees
  if (document.readyState === "complete") setTimeout(start, 300);
  else window.addEventListener("load", () => setTimeout(start, 300));
})();
