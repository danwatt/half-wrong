// Page behavior: one post per card, redraw on shape or color change, export to PNG, copy captions.
// Bluebonnet 1.2 chrome: segmented() for the two picture options, a .bb-panel per post. The pictures come from
// cards.js (window.CARDS) and the export from share.js (window.ShareKit), both loaded first as classic scripts.
import { segmented } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { list, render } = window.CARDS;
const state = { square: false, theme: "light" };
const $ = (s) => document.querySelector(s);
const LINK = new URL("../", location.href).href;

$("#all").textContent = `Download all ${list.length} (PNG)`;
const posts = list.map((card, i) => {
  const el = document.createElement("section");
  el.className = "bb-panel bb-wide so-post" + (card.sections ? " tall" : ""); el.id = card.id;
  el.innerHTML = `<h2><span class="bb-muted">${i + 1} of ${list.length} ·</span> ${card.title}</h2><div class="so-stage"></div>
    <div class="so-acts">
      <button class="bb-btn bb-btn--primary bb-btn--sm" data-act="png" type="button">Download PNG</button>
      <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-img" type="button">Copy picture</button>
      <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-text" type="button">Copy caption</button>
      <span class="so-status" role="status"></span>
    </div>
    <label class="bb-sr-only" for="cap-${card.id}">Caption for picture ${i + 1}</label>
    <textarea class="bb-field__control so-cap" id="cap-${card.id}"></textarea>`;
  el.querySelector("textarea").value = card.caption() + `\n\nCharts and sources: ${LINK}`;
  const say = (m) => { el.querySelector(".so-status").textContent = m; };
  el.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "png") toPng(i).then((b) => { save(b, card); say("Saved."); }).catch((err) => say(err.message));
    if (act === "copy-img") copyImage(i).then(() => say("Picture copied.")).catch((err) => say(err.message));
    if (act === "copy-text") navigator.clipboard.writeText(el.querySelector("textarea").value).then(() => say("Caption copied.")).catch(() => say("Select the caption and copy it."));
  });
  return { card, el, stage: el.querySelector(".so-stage") };
});
// the posts go straight into the report, where .bb-wide can widen them
$("#posts").replaceWith(...posts.map((p) => p.el));

function draw() { posts.forEach(({ card, el, stage }, i) => { el.classList.toggle("square", state.square && !card.sections); stage.replaceChildren(render(card, i, state)); }); }
segmented($("#shape"), { value: "wide", onChange: (v) => { state.square = v === "square"; draw(); } });
segmented($("#look"), { value: "light", onChange: (v) => { state.theme = v; draw(); } });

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
