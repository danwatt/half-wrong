// Shared by every page, loaded as a module at the end of <body>: <script type="module" src="site.js"></script>.
// The theme switch is drawn while the page parses by vendor/bluebonnet-1.2/bluebonnet-theme.js (right after the
// #theme element), so the saved choice is applied before the first paint; themeToggle takes the buttons over here.
// Charts that read colors once listen for the "themechange" event on window, which also fires when the reader is
// on Auto and the OS setting flips.
import { anchors, footnotes, themeToggle } from "./vendor/bluebonnet-1.2/bluebonnet-report.js";

const toggle = document.getElementById("theme");
if (toggle)
  themeToggle(toggle, {
    key: "retire-theme",
    onChange: () => dispatchEvent(new Event("themechange")),
  });

if (document.querySelector(".bb-fn")) footnotes();

// A link after every heading, figure and table. Left off in the edit tool, which would save them into the page.
if (!window.__EDIT_VERSION__) anchors();
