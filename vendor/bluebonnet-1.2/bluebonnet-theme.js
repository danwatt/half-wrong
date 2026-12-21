/* Bluebonnet theme switch, drawn while the page is still parsing, so it is there (and the saved theme applied)
   before the first paint instead of after the page's scripts load.

   <div class="bb-seg bb-head__tools" id="themeSeg" data-bb-theme-key="my-page-theme"></div>
   <script src="…/dist/1.2/bluebonnet-theme.js"></script>          ← a plain script, right after the switch

   It applies the saved choice (data-theme on <html>) and draws Auto / Light / Dark with the right one pressed.
   themeToggle(el, { key, onChange }) from bluebonnet-report.js then takes the buttons over: it handles clicks,
   saves the choice and calls onChange. Use the same key in both.
   data-bb-theme-default="dark" (or "light") is the choice before the reader makes one; Auto otherwise. */
(function () {
  var root = document.documentElement;
  var els = document.querySelectorAll("[data-bb-theme-key]:not([data-bb-theme-ready])");
  for (var i = 0; i < els.length; i++) {
    var el = els[i], saved = el.getAttribute("data-bb-theme-default") || "auto";
    try { saved = localStorage.getItem(el.getAttribute("data-bb-theme-key")) || saved; } catch (e) { /* storage blocked */ }
    if (saved !== "light" && saved !== "dark") saved = "auto";
    if (saved === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", saved);
    el.classList.add("bb-seg");
    if (!el.getAttribute("role")) el.setAttribute("role", "group");
    if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", "Color theme");
    el.innerHTML = [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]].map(function (o) {
      return '<button type="button" data-value="' + o[0] + '" aria-pressed="' + (o[0] === saved) + '">' + o[1] + "</button>";
    }).join("");
    el.setAttribute("data-bb-theme-ready", "");
  }
})();
