// Page behavior: lay out one post per card, redraw on shape or color change, export to PNG.
(function () {
  "use strict";
  const { list, render } = window.CARDS;
  const state = { square: false, theme: "light" };
  const $ = (s) => document.querySelector(s);
  const posts = $("#posts");

  // ---------- page theme (shared with the other pages)
  (function () {
    const root = document.documentElement, btn = $("#theme");
    const sync = () => { const dark = root.dataset.theme === "dark"; btn.querySelector("span").textContent = dark ? "Light" : "Dark"; btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme"); };
    btn.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      try { localStorage.setItem("retire-theme", root.dataset.theme); } catch (e) {}
      sync();
    });
    sync();
  })();

  $("#all").textContent = `Download all ${list.length} (PNG)`;

  // ---------- posts
  const stages = [];
  list.forEach((card, i) => {
    const el = document.createElement("article");
    el.className = "card post"; el.id = card.id;
    el.innerHTML = `<h2>${i + 1} of ${list.length}</h2><div class="stage"></div>
      <div class="acts">
        <button class="bb-btn bb-btn--primary bb-btn--sm" data-act="png" type="button">Download PNG</button>
        <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-img" type="button">Copy picture</button>
        <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-text" type="button">Copy caption</button>
        <span class="status" role="status"></span>
      </div>
      <label class="sr-only" for="cap-${card.id}">Caption for post ${i + 1}</label>
      <textarea id="cap-${card.id}"></textarea>`;
    posts.appendChild(el);
    el.querySelector("textarea").value = card.caption();
    stages.push({ card, el, stage: el.querySelector(".stage"), status: el.querySelector(".status") });
    el.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (!act) return;
      const say = (m) => { stages[i].status.textContent = m; };
      if (act === "png") exportPng(i).then(({ blob }) => { save(blob, card.id); say("Saved."); }).catch((err) => say(err.message));
      if (act === "copy-img") copyImage(i).then(() => say("Picture copied.")).catch((err) => say(err.message || "Copying a picture isn’t available here; use Download."));
      if (act === "copy-text") navigator.clipboard.writeText(el.querySelector("textarea").value).then(() => say("Caption copied.")).catch(() => say("Select the caption and copy it."));
    });
  });

  function draw() {
    stages.forEach(({ card, stage }, i) => { stage.replaceChildren(render(card, i, state)); });
  }
  document.querySelectorAll("[data-shape]").forEach((b) => b.addEventListener("click", () => {
    state.square = b.dataset.shape === "square";
    document.querySelectorAll("[data-shape]").forEach((o) => o.setAttribute("aria-checked", String(o === b)));
    draw();
  }));
  document.querySelectorAll("[data-look]").forEach((b) => b.addEventListener("click", () => {
    state.theme = b.dataset.look;
    document.querySelectorAll("[data-look]").forEach((o) => o.setAttribute("aria-checked", String(o === b)));
    draw();
  }));

  // ---------- export: the SVG, with the page's fonts embedded, drawn onto a canvas at 2x
  const FONT_CSS = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Public+Sans:wght@400..700&display=swap";
  let fontStyle = null;
  async function embeddedFonts() {
    if (fontStyle != null) return fontStyle;
    try {
      const css = await (await fetch(FONT_CSS)).text();
      // keep the latin blocks; swap each file for a data URL so the picture needs nothing from the network
      const blocks = css.split(/\/\*\s*/).filter((b) => /^latin\s*\*\//.test(b)).map((b) => b.replace(/^latin\s*\*\//, ""));
      const out = [];
      for (const blk of blocks) {
        const url = /url\((https:[^)]+)\)/.exec(blk)[1];
        const buf = await (await fetch(url)).arrayBuffer();
        let bin = ""; new Uint8Array(buf).forEach((n) => { bin += String.fromCharCode(n); });
        out.push(blk.replace(url, "data:font/woff2;base64," + btoa(bin)));
      }
      fontStyle = out.join("\n");
    } catch (e) { fontStyle = ""; }
    return fontStyle;
  }
  async function exportPng(i, scale = 2) {
    const src = stages[i].stage.querySelector("svg"), W = +src.getAttribute("width"), H = +src.getAttribute("height");
    const svg = src.cloneNode(true);
    const fonts = await embeddedFonts();
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = fonts;
    svg.insertBefore(style, svg.firstChild);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error("Could not draw the picture.")); img.src = url; });
    const cv = document.createElement("canvas"); cv.width = W * scale; cv.height = H * scale;
    const g = cv.getContext("2d"); g.drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
    return { blob, fonts: !!fonts };
  }
  function save(blob, id) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `half-wrong-${id}-${state.square ? "square" : "wide"}-${state.theme}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function copyImage(i) {
    if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("Copying a picture isn’t available here; use Download.");
    const { blob } = await exportPng(i);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  }
  $("#all").addEventListener("click", async () => {
    const st = $("#all-status");
    for (let i = 0; i < stages.length; i++) {
      st.textContent = `Saving ${i + 1} of ${stages.length}…`;
      const { blob } = await exportPng(i); save(blob, stages[i].card.id);
      await new Promise((r) => setTimeout(r, 400));
    }
    st.textContent = "Saved. If only some arrived, allow multiple downloads for this page.";
  });

  window.SHARE_EXPORT = { exportPng };

  // draw now, and again once the fonts are in, because wrapping depends on their widths
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    Promise.all(["700 20px 'Bricolage Grotesque'", "400 20px 'Public Sans'", "700 20px 'Public Sans'"].map((f) => document.fonts.load(f))).then(draw);
  });
})();
