// Page behavior: one post per card, redraw on shape or color change, export to PNG, copy captions.
// Bluebonnet 1.2 chrome: segmented() for the two picture options, a .bb-panel per post. The pictures come from
// cards.js (window.CARDS) and the export from share.js (window.ShareKit), both loaded first as classic scripts.
import { $ } from "../common.js";
import { segmented } from "../vendor/bluebonnet-1.2/bluebonnet-report.js";

const { list, render } = window.CARDS;
const { toPng, copyImage, save, fileName } = window.ShareKit;
const LINK = new URL("../", location.href).href;
const state = { square: false, theme: "light" };

// ---------- the posts
const postHTML = (card, number) =>
  `<h2><span class="bb-muted">${number} of ${list.length} ·</span> ${card.title}</h2><div class="so-stage"></div>
    <div class="so-acts">
      <button class="bb-btn bb-btn--primary bb-btn--sm" data-act="png" type="button">Download PNG</button>
      <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-img" type="button">Copy picture</button>
      <button class="bb-btn bb-btn--secondary bb-btn--sm" data-act="copy-text" type="button">Copy caption</button>
      <span class="so-status" role="status"></span>
    </div>
    <label class="bb-sr-only" for="cap-${card.id}">Caption for picture ${number}</label>
    <textarea class="bb-field__control so-cap" id="cap-${card.id}"></textarea>`;

function createPost(card, i) {
  const section = document.createElement("section");
  section.className = "bb-panel bb-wide so-post" + (card.sections ? " tall" : "");
  section.id = card.id;
  section.innerHTML = postHTML(card, i + 1);
  section.querySelector("textarea").value = card.caption() + `\n\nCharts and sources: ${LINK}`;
  const post = { card, section, stage: section.querySelector(".so-stage") };
  section.addEventListener("click", (event) => {
    const act = event.target.closest("[data-act]")?.dataset.act;
    if (act) actions[act](post);
  });
  return post;
}

const say = (post, message) => {
  post.section.querySelector(".so-status").textContent = message;
};
const picture = (post) => post.stage.querySelector("svg");
const savePng = async (post) => save(await toPng(picture(post)), fileName(post.card, state));

/** What each button under a picture does, by its data-act. */
const actions = {
  png(post) {
    savePng(post)
      .then(() => say(post, "Saved."))
      .catch((error) => say(post, error.message));
  },
  "copy-img"(post) {
    copyImage(picture(post))
      .then(() => say(post, "Picture copied."))
      .catch((error) => say(post, error.message));
  },
  "copy-text"(post) {
    navigator.clipboard
      .writeText(post.section.querySelector("textarea").value)
      .then(() => say(post, "Caption copied."))
      .catch(() => say(post, "Select the caption and copy it."));
  },
};

const posts = list.map(createPost);
// the posts go straight into the report, where .bb-wide can widen them
$("#posts").replaceWith(...posts.map((post) => post.section));

function draw() {
  for (const { card, section, stage } of posts) {
    section.classList.toggle("square", state.square && !card.sections);
    stage.replaceChildren(render(card, state));
  }
}

// ---------- controls
segmented($("#shape"), {
  value: "wide",
  onChange: (shape) => {
    state.square = shape === "square";
    draw();
  },
});
segmented($("#look"), {
  value: "light",
  onChange: (theme) => {
    state.theme = theme;
    draw();
  },
});

$("#all").textContent = `Download all ${list.length} (PNG)`;
$("#all").addEventListener("click", async () => {
  const status = $("#all-status");
  for (const [i, post] of posts.entries()) {
    status.textContent = `Saving ${i + 1} of ${posts.length}…`;
    await savePng(post);
    await new Promise((resolve) => setTimeout(resolve, 400)); // or browsers drop some of the downloads
  }
  status.textContent = "Saved. If only some arrived, allow multiple downloads for this page.";
});

// ---------- draw now, and again once the fonts are in, since wrapping depends on their widths
const FONTS = [
  "700 20px 'Bricolage Grotesque'",
  "400 20px 'Public Sans'",
  "700 20px 'Public Sans'",
  "600 20px 'Public Sans'",
];
draw();
if (document.fonts) Promise.all(FONTS.map((font) => document.fonts.load(font))).then(draw, draw);
