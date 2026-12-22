// Work-in-progress note shown on every page in this section, as a Bluebonnet warning alert (.bb-alert--warning).
// Include right after the page's </header>: <script src="wip.js"></script> (or ../wip.js).
// It inserts the note in place of the script tag, so the wording lives in one file.
(function () {
  const me = document.currentScript;
  if (!me) return;
  // the section's overview page sits next to this script; sub-pages link back to it
  const hub = new URL("./", me.src).href;
  const onHub = new URL("./", location.href).href === hub;
  const note = document.createElement("aside");
  note.className = "bb-alert bb-alert--warning wip";
  note.setAttribute("role", "note");
  note.setAttribute("aria-label", "Work in progress");
  note.innerHTML =
    '<svg class="bb-alert__icon" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 2.2 1.6 17h16.8ZM10.9 14.6H9.1v-1.8h1.8Zm0-3H9.1V7.4h1.8Z"/></svg>' +
    '<div><p class="bb-alert__title">Work in progress</p><div class="bb-alert__body"><p>The research is still going, including ' +
    "making the strongest case for Ramsey’s side of each point, so the numbers and findings on these pages may change." +
    (onHub ? "" : ' <a href="' + hub + '">See every claim being checked.</a>') +
    "</p></div></div>";
  me.replaceWith(note);
})();
