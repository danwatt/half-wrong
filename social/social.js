// Page behavior: one post per card, redraw on shape or color change, export to PNG, copy captions.
(function () {
  "use strict";
  const { list, render } = window.CARDS;
  const state = { square: false, theme: "light" };
  const $ = (s) => document.querySelector(s);
  const LINK = new URL("../half-wrong/", location.href).href;

  // page theme, shared with the other pages through the same saved setting
  (function () {
    const root = document.documentElement, btn = $("#theme");
    const sync = () => { const dark = root.dataset.theme === "dark"; btn.querySelector("span").textContent = dark ? "Light" : "Dark"; btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme"); };
    btn.addEventListener("click", () => { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; try { localStorage.setItem("retire-theme", root.dataset.theme); } catch (e) {} sync(); });
    sync();
  })();

  $("#all").textContent = `Download all ${list.length} (PNG)`;
  const posts = list.map((card, i) => {
    const el = document.createElement("article");
    el.className = "card post" + (card.sections ? " tall" : ""); el.id = card.id;
    el.innerHTML = `<h2>${i + 1} of ${list.length} · <b>${card.title}</b></h2><div class="stage"></div>
      <div class="acts">
        <button class="bb-btn bb-btn--primary bb-btn--sm" data-act="png" type="button">Download PNG</button>
        <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-img" type="button">Copy picture</button>
        <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-text" type="button">Copy caption</button>
        <span class="status" role="status"></span>
      </div>
      <label class="sr-only" for="cap-${card.id}">Caption for picture ${i + 1}</label>
      <textarea id="cap-${card.id}"></textarea>`;
    $("#posts").appendChild(el);
    el.querySelector("textarea").value = card.caption() + `\n\nCharts and sources: ${LINK}`;
    const say = (m) => { el.querySelector(".status").textContent = m; };
    el.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act === "png") toPng(i).then((b) => { save(b, card); say("Saved."); }).catch((err) => say(err.message));
      if (act === "copy-img") copyImage(i).then(() => say("Picture copied.")).catch((err) => say(err.message));
      if (act === "copy-text") navigator.clipboard.writeText(el.querySelector("textarea").value).then(() => say("Caption copied.")).catch(() => say("Select the caption and copy it."));
    });
    return { card, el, stage: el.querySelector(".stage") };
  });

  function draw() { posts.forEach(({ card, el, stage }, i) => { el.classList.toggle("square", state.square && !card.sections); stage.replaceChildren(render(card, i, state)); }); }
  const pick = (attr, fn) => document.querySelectorAll(`[${attr}]`).forEach((b) => b.addEventListener("click", () => {
    fn(b.getAttribute(attr));
    document.querySelectorAll(`[${attr}]`).forEach((o) => o.setAttribute("aria-checked", String(o === b)));
    draw();
  }));
  pick("data-shape", (v) => { state.square = v === "square"; });
  pick("data-look", (v) => { state.theme = v; });

  // ---------- export (share.js)
  const K = window.ShareKit, svgOf = (i) => posts[i].stage.querySelector("svg");
  const toPng = (i) => K.toPng(svgOf(i)), copyImage = (i) => K.copyImage(svgOf(i)), save = (blob, card) => K.save(blob, K.fileName(card, state));
  $("#all").addEventListener("click", async () => {
    const st = $("#all-status");
    for (let i = 0; i < posts.length; i++) { st.textContent = `Saving ${i + 1} of ${posts.length}…`; save(await toPng(i), posts[i].card); await new Promise((r) => setTimeout(r, 400)); }
    st.textContent = "Saved. If only some arrived, allow multiple downloads for this page.";
  });
  window.SOCIAL = { toPng, draw };

  // draw now, and again once the fonts are in, since wrapping depends on their widths
  draw();
  if (document.fonts) Promise.all(["700 20px 'Bricolage Grotesque'", "400 20px 'Public Sans'", "700 20px 'Public Sans'", "600 20px 'Public Sans'"].map((f) => document.fonts.load(f))).then(draw, draw);
})();
