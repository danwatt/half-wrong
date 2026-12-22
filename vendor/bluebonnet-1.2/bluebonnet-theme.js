/* Bluebonnet theme switch, drawn while the page is still parsing, so it is there (and the saved theme applied)
   before the first paint instead of after the page's scripts load.

   <div class="bb-seg bb-head__tools" id="themeSeg" data-bb-theme-key="my-page-theme"></div>
   then, right after the switch, a plain script tag with src="…/dist/1.2/bluebonnet-theme.js"

   It applies the saved choice (data-theme on <html>), draws Auto / Light / Dark with the right one pressed, and
   handles clicks and arrow keys, so the switch needs nothing else, even on a page opened from disk, where browsers
   don't load modules. themeToggle(el, { key, onChange }) from bluebonnet-report.js takes the buttons over when a page
   wants onChange. Use the same key in both. The file can be pasted into a page as it is.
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
    wire(el);
  }
  function wire(el) {
    function pick(btn) {
      var v = btn.getAttribute("data-value"), all = el.querySelectorAll("button[data-value]");
      if (v === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", v);
      for (var j = 0; j < all.length; j++) all[j].setAttribute("aria-pressed", String(all[j] === btn));
      try { localStorage.setItem(el.getAttribute("data-bb-theme-key"), v); } catch (e) { /* storage blocked */ }
    }
    // themeToggle() sets data-bb-theme-wired when it takes over
    var mine = function (e) { return el.hasAttribute("data-bb-theme-wired") ? null : e.target.closest("button[data-value]"); };
    el.addEventListener("click", function (e) { var b = mine(e); if (b) pick(b); });
    el.addEventListener("keydown", function (e) {
      var b = mine(e), d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!b || !d) return;
      e.preventDefault();
      var all = [].slice.call(el.querySelectorAll("button[data-value]")), n = all[(all.indexOf(b) + d + all.length) % all.length];
      n.focus(); pick(n);
    });
  }
})();
