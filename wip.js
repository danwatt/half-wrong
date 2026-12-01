// Work-in-progress note shown on every page in this section.
// Include right after the page's </header>: <script src="wip.js"></script> (or ../wip.js).
// It inserts the note in place of the script tag, so the wording lives in one file.
(function () {
  const me = document.currentScript;
  if (!me) return;
  if (!document.getElementById("wip-style")) {
    const css = document.createElement("style");
    css.id = "wip-style";
    css.textContent =
      ".wip { display: flex; gap: 10px; align-items: flex-start; margin: 12px 0; padding: 9px 14px;" +
      " border-radius: var(--radius-md, 8px); background: var(--warning-soft); color: var(--warning);" +
      " font-size: 14px; line-height: 1.45; }" +
      ".wip svg { flex: none; width: 18px; height: 18px; margin-top: 1px; fill: none; stroke: currentColor;" +
      " stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }" +
      ".wip p { margin: 0; max-width: none; color: var(--ink); }" +
      ".wip b { color: var(--warning); }" +
      ".wip a { white-space: nowrap; }";
    document.head.appendChild(css);
  }
  // the section's overview page sits next to this script; sub-pages link back to it
  const hub = new URL("./", me.src).href;
  const onHub = new URL("./", location.href).href === hub;
  const note = document.createElement("aside");
  note.className = "wip";
  note.setAttribute("role", "note");
  note.setAttribute("aria-label", "Work in progress");
  note.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/></svg>' +
    "<p><b>Work in progress.</b> The research is still going, including making the strongest case for " +
    "Ramsey’s side of each point, so the numbers and findings on these pages may change." +
    (onHub ? "" : ' <a href="' + hub + '">See every claim being checked.</a>') + "</p>";
  me.replaceWith(note);
})();
