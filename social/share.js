// Sharing a card picture: PNG export, copy to the clipboard, and a dialog with shape and color options.
// Used by the charts-to-share page (export only) and by any page with a Share button (the dialog).
// A classic script. Needs window.CARDS (cards.js) for render. ShareKit.open(card, link) opens the dialog for one card.
(function () {
  "use strict";

  // ---------- export: the SVG with the fonts embedded, drawn onto a canvas at 2x
  const FONT_CSS =
    "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Public+Sans:ital,wght@0,400..700;1,400&display=swap";
  let embeddedFonts = null; // kept after the first export

  /** Google’s stylesheet with its Latin fonts as data URLs, since an SVG drawn as an image can’t load anything. */
  async function fetchFonts() {
    const css = await (await fetch(FONT_CSS)).text();
    // one @font-face for each alphabet, each after a comment with the alphabet’s name
    const latin = css
      .split(/\/\*\s*/)
      .filter((block) => /^latin\s*\*\//.test(block))
      .map((block) => block.replace(/^latin\s*\*\//, ""));
    const embedded = [];
    for (const block of latin) {
      const url = /url\((https:[^)]+)\)/.exec(block)[1];
      const font = await (await fetch(url)).arrayBuffer();
      embedded.push(block.replace(url, "data:font/woff2;base64," + toBase64(new Uint8Array(font))));
    }
    return embedded.join("\n");
  }

  function toBase64(bytes) {
    const CHUNK = 0x8000; // a function takes only so many arguments at once
    let binary = "";
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(binary);
  }

  async function fontStyles() {
    if (embeddedFonts == null) {
      // without the fonts the picture still draws, in the system’s
      embeddedFonts = await fetchFonts().catch(() => "");
    }
    return embeddedFonts;
  }

  /** The picture as a PNG blob. */
  async function toPng(picture, scale = 2) {
    const width = +picture.getAttribute("width");
    const height = +picture.getAttribute("height");
    const svg = picture.cloneNode(true);
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = await fontStyles();
    svg.insertBefore(style, svg.firstChild);

    const markup = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml;charset=utf-8" }));
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not draw the picture."));
      image.src = url;
    });
  }

  function fileName(card, { square, theme }) {
    let shape = square ? "square" : "wide";
    if (card.sections) shape = "portrait";
    return `ramsey-${card.id}-${shape}-${theme}.png`;
  }

  function save(blob, name) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }

  async function copyImage(picture) {
    if (!window.ClipboardItem || !navigator.clipboard?.write) {
      throw new Error("Copying a picture isn’t available here; use Download.");
    }
    // the unfinished PNG goes in as a promise: Safari refuses a write that starts long after the click
    await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(picture) })]);
  }

  // ---------- the dialog: one card, its options, its caption
  // Bluebonnet 1.2 chrome: .bb-dialog, .bb-controls with .bb-seg switches (aria-pressed), a .bb-field__control caption.
  // The share-dialog class keeps style.css’s sizing for the stage and the status line.
  let dialog = null; // built the first time it opens
  let card = null;
  const state = { square: false, theme: "light" };

  /** A switch: options are [value, label] pairs, and each button carries its value in the attribute. */
  function switchHTML(attribute, label, options) {
    const buttons = options.map(
      ([value, text]) =>
        `<button type="button" ${attribute}="${value}" aria-pressed="false">${text}</button>`,
    );
    return (
      `<div class="bb-control"><span class="bb-control__label">${label}</span>` +
      `<div class="bb-seg" role="group" aria-label="${label}">${buttons.join("")}</div></div>`
    );
  }

  const CLOSE_ICON = `<svg class="bb-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
  const SHAPE_SWITCH = switchHTML("data-shape", "Shape", [
    ["wide", "Wide 16:9"],
    ["square", "Square 1:1"],
  ]);
  const LOOK_SWITCH = switchHTML("data-look", "Picture colors", [
    ["light", "Light"],
    ["dark", "Dark"],
  ]);
  const DIALOG_HTML =
    `<div class="bb-dialog__head share-head"><h2 class="bb-dialog__title" id="share-title">Share this chart</h2>` +
    `<button class="bb-btn bb-btn--quiet bb-btn--sm bb-btn--icon" type="button" data-act="close" aria-label="Close">${CLOSE_ICON}</button></div>` +
    `<div class="bb-dialog__body">` +
    `<div class="bb-controls share-opts">${SHAPE_SWITCH}${LOOK_SWITCH}</div>` +
    `<div class="stage"></div>` +
    `<label class="bb-field__label share-cap-label" for="share-cap">Caption</label><textarea class="bb-field__control" id="share-cap"></textarea>` +
    `</div>` +
    `<div class="bb-dialog__foot"><span class="status" role="status"></span>` +
    `<button class="bb-btn bb-btn--secondary bb-btn--sm" type="button" data-act="copy-text">Copy caption</button>` +
    `<button class="bb-btn bb-btn--secondary bb-btn--sm" type="button" data-act="copy-img">Copy picture</button>` +
    `<button class="bb-btn bb-btn--primary bb-btn--sm" type="button" data-act="png">Download PNG</button></div>`;

  function say(message) {
    dialog.querySelector(".status").textContent = message;
  }
  const sayError = (error) => say(error.message);
  const currentPicture = () => dialog.querySelector(".stage svg");

  /** What each button does, by its data-act. */
  const actions = {
    close: () => dialog.close(),
    png() {
      say("Saving…");
      toPng(currentPicture())
        .then((blob) => {
          save(blob, fileName(card, state));
          say("Saved.");
        })
        .catch(sayError);
    },
    "copy-img"() {
      copyImage(currentPicture())
        .then(() => say("Picture copied."))
        .catch(sayError);
    },
    "copy-text"() {
      navigator.clipboard
        .writeText(dialog.querySelector("textarea").value)
        .then(() => say("Caption copied."))
        .catch(() => say("Select the caption and copy it."));
    },
  };

  function onClick(event) {
    // a click on the dialog itself, not on anything in it, is on the backdrop
    if (event.target === dialog) {
      dialog.close();
      return;
    }
    const button = event.target.closest("button");
    if (!button) return;
    const { shape, look, act } = button.dataset;
    if (shape) {
      state.square = shape === "square";
      draw();
    }
    if (look) {
      state.theme = look;
      draw();
    }
    if (act) actions[act]();
  }

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "bb-dialog share-dialog";
    dialog.setAttribute("aria-labelledby", "share-title");
    dialog.innerHTML = DIALOG_HTML;
    document.body.appendChild(dialog);
    dialog.addEventListener("click", onClick);
  }

  function draw() {
    for (const button of dialog.querySelectorAll("[data-shape]")) {
      const isSquare = button.dataset.shape === "square";
      button.setAttribute("aria-pressed", String(isSquare === state.square));
    }
    for (const button of dialog.querySelectorAll("[data-look]")) {
      button.setAttribute("aria-pressed", String(button.dataset.look === state.theme));
    }
    dialog.classList.toggle("square", state.square);
    dialog.querySelector(".stage").replaceChildren(window.CARDS.render(card, state));
    say("");
  }

  /** The page’s own theme: its switch if that has been used, or the system’s. */
  function pageTheme() {
    const chosen = document.documentElement.dataset.theme;
    if (chosen) return chosen === "dark" ? "dark" : "light";
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  const FONTS = [
    "700 20px 'Bricolage Grotesque'",
    "400 20px 'Public Sans'",
    "700 20px 'Public Sans'",
  ];
  /** Opens the dialog for one card. The link goes at the end of the caption; it is this page’s unless given. */
  function open(newCard, link = location.href.split("#")[0]) {
    if (!dialog) build();
    card = newCard;
    state.theme = pageTheme();
    dialog.querySelector("#share-title").textContent = "Share: " + card.title;
    dialog.querySelector("textarea").value = card.caption() + `\n\nCharts and sources: ${link}`;
    draw();
    dialog.showModal();
    // wrapping depends on font widths: redraw once they are in
    if (document.fonts) {
      Promise.all(FONTS.map((font) => document.fonts.load(font))).then(
        () => dialog.open && draw(),
        () => {},
      );
    }
  }

  window.ShareKit = { toPng, save, copyImage, fileName, open };
})();
