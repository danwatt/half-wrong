// Sharing a card picture: PNG export, copy to the clipboard, and a dialog with shape and color options.
// Used by the charts-to-share page (export only) and by any page with a Share button (the dialog).
// Needs window.CARDS (cards.js) for render. ShareKit.open(card, link) opens the dialog for one card.
(function () {
  "use strict";

  // ---------- export: the SVG with the fonts embedded, drawn onto a canvas at 2x
  const FONT_CSS = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Public+Sans:ital,wght@0,400..700;1,400&display=swap";
  let fonts = null;
  async function embeddedFonts() {
    if (fonts != null) return fonts;
    try {
      const css = await (await fetch(FONT_CSS)).text();
      const blocks = css.split(/\/\*\s*/).filter((b) => /^latin\s*\*\//.test(b)).map((b) => b.replace(/^latin\s*\*\//, ""));
      const out = [];
      for (const blk of blocks) {
        const url = /url\((https:[^)]+)\)/.exec(blk)[1], buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
        let bin = ""; for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000));
        out.push(blk.replace(url, "data:font/woff2;base64," + btoa(bin)));
      }
      fonts = out.join("\n");
    } catch (e) { fonts = ""; }
    return fonts;
  }
  async function toPng(src, scale = 2) {
    const W = +src.getAttribute("width"), H = +src.getAttribute("height"), svg = src.cloneNode(true);
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = await embeddedFonts(); svg.insertBefore(style, svg.firstChild);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("Could not draw the picture.")); img.src = url; });
    const cv = document.createElement("canvas"); cv.width = W * scale; cv.height = H * scale;
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    return new Promise((res) => cv.toBlob(res, "image/png"));
  }
  const fileName = (card, st) => `ramsey-${card.id}-${card.sections ? "portrait" : st.square ? "square" : "wide"}-${st.theme}.png`;
  function save(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function copyImage(src) {
    if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("Copying a picture isn’t available here; use Download.");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(src) })]);
  }

  // ---------- the dialog: one card, its options, its caption
  // Bluebonnet 1.2 chrome: .bb-dialog, .bb-controls with .bb-seg switches (aria-pressed), a .bb-field__control caption.
  // The share-dialog class keeps style.css's sizing for the stage and the status line.
  let dlg = null, card = null, link = "";
  const state = { square: false, theme: "light" };
  const seg = (attr, label, opts) => `<div class="bb-control"><span class="bb-control__label">${label}</span><div class="bb-seg" role="group" aria-label="${label}">` +
    opts.map(([v, t]) => `<button type="button" ${attr}="${v}" aria-pressed="false">${t}</button>`).join("") + `</div></div>`;
  const CLOSE = `<svg class="bb-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;

  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "bb-dialog share-dialog";
    dlg.setAttribute("aria-labelledby", "share-title");
    dlg.innerHTML =
      `<div class="bb-dialog__head share-head"><h2 class="bb-dialog__title" id="share-title">Share this chart</h2>` +
      `<button class="bb-btn bb-btn--quiet bb-btn--sm bb-btn--icon" type="button" data-act="close" aria-label="Close">${CLOSE}</button></div>` +
      `<div class="bb-dialog__body">` +
      `<div class="bb-controls share-opts">${seg("data-shape", "Shape", [["wide", "Wide 16:9"], ["square", "Square 1:1"]])}${seg("data-look", "Picture colors", [["light", "Light"], ["dark", "Dark"]])}</div>` +
      `<div class="stage"></div>` +
      `<label class="bb-field__label share-cap-label" for="share-cap">Caption</label><textarea class="bb-field__control" id="share-cap"></textarea>` +
      `</div>` +
      `<div class="bb-dialog__foot"><span class="status" role="status"></span>` +
      `<button class="bb-btn bb-btn--secondary bb-btn--sm" type="button" data-act="copy-text">Copy caption</button>` +
      `<button class="bb-btn bb-btn--secondary bb-btn--sm" type="button" data-act="copy-img">Copy picture</button>` +
      `<button class="bb-btn bb-btn--primary bb-btn--sm" type="button" data-act="png">Download PNG</button></div>`;
    document.body.appendChild(dlg);
    const say = (m) => { dlg.querySelector(".status").textContent = m; };
    const svg = () => dlg.querySelector(".stage svg");
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) { dlg.close(); return; } // the backdrop
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.shape) { state.square = b.dataset.shape === "square"; draw(); }
      if (b.dataset.look) { state.theme = b.dataset.look; draw(); }
      const act = b.dataset.act;
      if (act === "close") dlg.close();
      if (act === "png") { say("Saving…"); toPng(svg()).then((blob) => { save(blob, fileName(card, state)); say("Saved."); }).catch((err) => say(err.message)); }
      if (act === "copy-img") copyImage(svg()).then(() => say("Picture copied.")).catch((err) => say(err.message));
      if (act === "copy-text") navigator.clipboard.writeText(dlg.querySelector("textarea").value).then(() => say("Caption copied.")).catch(() => say("Select the caption and copy it."));
    });
  }
  function draw() {
    dlg.querySelectorAll("[data-shape]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.shape === "square") === state.square)));
    dlg.querySelectorAll("[data-look]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.look === state.theme)));
    dlg.classList.toggle("square", state.square);
    dlg.querySelector(".stage").replaceChildren(window.CARDS.render(card, 0, state));
    dlg.querySelector(".status").textContent = "";
  }
  function open(c, url) {
    if (!dlg) build();
    card = c; link = url || location.href.split("#")[0];
    const t = document.documentElement.dataset.theme;
    state.theme = (t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
    dlg.querySelector("#share-title").textContent = "Share: " + card.title;
    dlg.querySelector("textarea").value = card.caption() + `\n\nCharts and sources: ${link}`;
    draw();
    dlg.showModal();
    // wrapping depends on font widths: redraw once they are in
    if (document.fonts) Promise.all(["700 20px 'Bricolage Grotesque'", "400 20px 'Public Sans'", "700 20px 'Public Sans'"].map((f) => document.fonts.load(f))).then(() => dlg.open && draw(), () => {});
  }

  window.ShareKit = { toPng, save, copyImage, fileName, embeddedFonts, open };
})();
