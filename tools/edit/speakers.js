// Edit mode for who said each quote in "On the air" (twelve-history/): a speaker menu and a "Checked" box under every
// quote, and the same pair under the video while it plays. Only marks what changed; editor.js saves it with everything
// else, and the server writes it into the page: the speaker as text, and the day it was checked as data-checked on the
// quote, so the next session picks up where this one stopped. Not part of the site.
window.speakerEdits = (() => {
  const UNKNOWN = "speaker not confirmed";
  const names = [
    "Dave Ramsey",
    "George Kamel",
    "Jade Warshaw",
    "Rachel Cruze",
    "John Delony",
    "Ken Coleman",
    "a caller",
  ];
  const OTHER = "+"; // the menu's "Someone else…"

  const quotes = []; // { el, was: { name, label, checked }, now: { name, checked }, typing, draw }
  const watchDialog = document.querySelector("#watch");
  let current = null; // the quote whose video was opened last
  let changed = () => {}; // told when a speaker or a box changes
  let drawPanel = () => {};
  const progress = []; // the elements that show "12 of 50 checked"

  const style = document.createElement("style");
  style.textContent = `
    .ed-who { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 6px; padding: 5px 8px; border-radius: 6px;
      border-left: 3px solid #8a94a6; background: color-mix(in srgb, currentColor 6%, transparent); font: 500 13px/1.3 system-ui, sans-serif; }
    .ed-who.is-unsure { border-left-color: #d98a00; }
    .ed-who.is-checked { border-left-color: #1f9d55; }
    .ed-who.is-changed { background: color-mix(in srgb, #ffd21f 22%, transparent); }
    .ed-who label { display: inline-flex; align-items: center; gap: 6px; }
    .ed-who :is(select, input[type="text"], button) { font: inherit; padding: 4px 8px; border: 1px solid #8a94a6; border-radius: 5px; background: Canvas; color: CanvasText; }
    .ed-who button { cursor: pointer; }
    .ed-who button.ed-save { background: #0a64c8; border-color: #0a64c8; color: #fff; }
    .ed-who button:disabled { opacity: .45; cursor: default; }
    .ed-who .ed-msg.err { color: #c81e3a; }`;

  // ---------- one quote's state
  const labelOf = ({ was, now }) => {
    if (!now.name) return UNKNOWN;
    if (now.checked) return now.name;
    return now.name === was.name ? was.label : `probably ${now.name}`;
  };
  const isChanged = (q) => labelOf(q) !== q.was.label || q.now.checked !== q.was.checked;
  function remember(q, label, checked) {
    const name = label === UNKNOWN ? "" : label.replace(/^probably /, "");
    if (name && !names.includes(name)) names.push(name);
    q.was = { name, label, checked };
  }
  function set(q, now) {
    q.now = { ...q.now, ...now };
    q.typing = false;
    draw(q);
    changed();
  }

  // ---------- the speaker menu and box, for a quote on the page or for the one being watched
  function control(quoteNow) {
    const root = document.createElement("div");
    root.className = "ed-who";
    root.innerHTML =
      `<label>Speaker <select></select></label>` +
      `<input type="text" placeholder="Name" aria-label="Speaker’s name" hidden>` +
      `<label><input type="checkbox"> Checked</label>`;
    const menu = root.querySelector("select");
    const name = root.querySelector("input[type=text]");
    const box = root.querySelector("input[type=checkbox]");
    menu.addEventListener("change", () => {
      const q = quoteNow();
      if (menu.value === OTHER) {
        q.typing = true;
        draw(q);
        name.value = "";
        name.focus();
      } else set(q, { name: menu.value, checked: Boolean(menu.value) }); // picking a speaker is the check
    });
    const useTyped = () => {
      const q = quoteNow();
      if (!q.typing) return;
      const typed = name.value.replace(/\s+/g, " ").trim();
      if (!typed) {
        q.typing = false;
        return draw(q);
      }
      if (!names.includes(typed)) names.push(typed);
      set(q, { name: typed, checked: true });
    };
    name.addEventListener("blur", useTyped);
    name.addEventListener("keydown", (e) => {
      if (e.key === "Enter") useTyped();
    });
    box.addEventListener("change", () => set(quoteNow(), { checked: box.checked }));
    return {
      root,
      draw() {
        const q = quoteNow();
        if (!q) return;
        menu.replaceChildren(
          new Option("Not confirmed", ""),
          ...names.map((n) => new Option(n, n)),
          new Option("Someone else…", OTHER),
        );
        menu.value = q.typing ? OTHER : q.now.name;
        name.hidden = !q.typing;
        box.checked = q.now.checked;
        box.disabled = !q.now.name || q.typing;
        root.classList.toggle("is-checked", q.now.checked);
        root.classList.toggle("is-unsure", !q.now.checked && labelOf(q) !== q.now.name);
        root.classList.toggle("is-changed", isChanged(q));
      },
    };
  }

  function draw(q) {
    q.draw();
    if (q === current) drawPanel();
    const done = quotes.filter((each) => each.now.checked).length;
    for (const el of progress) el.textContent = `${done} of ${quotes.length} checked`;
  }

  /** Opens the next quote's video that hasn't been checked, after the one watched last, starting over at the end. */
  function next() {
    const from = quotes.indexOf(current) + 1;
    const q = [...quotes.slice(from), ...quotes.slice(0, from)].find((each) => !each.now.checked);
    if (!q) return;
    if (watchDialog?.open) watchDialog.close();
    getSelection().removeAllRanges();
    q.el.scrollIntoView({ block: "center" });
    q.el.querySelector("a.video-link").click();
  }
  function nextButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ed-next";
    button.textContent = "Next unchecked";
    button.addEventListener("click", next);
    return button;
  }
  function progressText() {
    const el = document.createElement("span");
    el.className = "ed-progress";
    progress.push(el);
    return el;
  }

  /** The same control under the video. The page's own Save bar can't be reached while the dialog is open. */
  function watchPanel(save) {
    const { root, draw: drawControl } = control(() => current);
    drawPanel = drawControl;
    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "ed-save";
    saveButton.textContent = "Save";
    saveButton.addEventListener("click", save);
    const message = document.createElement("span");
    message.className = "ed-msg";
    root.append(saveButton, nextButton(), progressText(), message);
    watchDialog.querySelector(".watch-quote").after(root);
    document.addEventListener(
      "click",
      (e) => {
        const link = e.target.closest?.("a.video-link");
        if (link) current = quotes.find((q) => q.el.contains(link)) ?? current;
      },
      true,
    );
    new MutationObserver(() => {
      if (!watchDialog.open) return;
      // the dialog shows a copy of the quote: typing in it would go nowhere
      for (const el of watchDialog.querySelectorAll("[data-ed]")) {
        el.removeAttribute("data-ed");
        el.removeAttribute("contenteditable");
      }
      drawPanel();
    }).observe(watchDialog, { attributes: true, attributeFilter: ["open"] });
  }

  // ---------- what editor.js uses
  return {
    count: () => quotes.filter(isChanged).length,
    /** What to save: each changed quote by its place on the page, with the speaker as readers will see it. */
    edits: () =>
      Object.fromEntries(
        quotes.flatMap((q, n) =>
          isChanged(q) ? [[n, { speaker: labelOf(q), checked: q.now.checked }]] : [],
        ),
      ),
    total: () => quotes.length,
    /** After a save: shows the lines the server wrote. A quote changed again meanwhile stays changed. */
    saved(sent, lines) {
      for (const [n, { row, own }] of Object.entries(lines)) {
        const { el } = quotes[n];
        const head = el.closest("tr").querySelector("th");
        head.querySelector(".bb-subline")?.remove();
        if (row) head.insertAdjacentHTML("beforeend", `<span class="bb-subline">${row}</span>`);
        el.querySelector(":scope > .said-by")?.remove();
        if (own)
          el.insertAdjacentHTML("afterbegin", `<span class="bb-subline said-by">${own}</span>`);
      }
      for (const [n, { speaker, checked }] of Object.entries(sent)) {
        remember(quotes[n], speaker, checked);
        draw(quotes[n]);
      }
    },
    discard() {
      for (const q of quotes) {
        q.now = { name: q.was.name, checked: q.was.checked };
        q.typing = false;
        draw(q);
      }
    },
    start({ bar, save, onChange }) {
      for (const el of document.querySelectorAll(".hist--air blockquote")) {
        const own = el.querySelector(":scope > .said-by");
        const row = el.closest("tr").querySelector("th .bb-subline");
        const q = { el, typing: false };
        remember(q, (own ?? row).textContent.replace(/, on .*/, ""), "checked" in el.dataset);
        q.now = { name: q.was.name, checked: q.was.checked };
        const { root, draw: drawControl } = control(() => q);
        q.draw = drawControl;
        el.append(root);
        quotes.push(q);
      }
      if (!quotes.length) return;
      document.head.append(style);
      changed = onChange;
      if (watchDialog) watchPanel(save);
      bar.prepend(progressText(), nextButton());
      quotes.forEach(draw);
    },
  };
})();
