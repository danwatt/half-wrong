# Bluebonnet 1.2, vendored

Copied from `ai-experiments/design/bluebonnet-design-system/dist/1.2/` at commit `e59ad71`, plus the
"merged header rows" change (`table({ sections })`, column `className` and `attrs`) and the section links from
1.2.39 (`anchors()`, `.bb-anchor`, and `urlState` dropping a section from the hash); see that repo's CHANGELOG
(deployed at https://danwatt.github.io/ai-experiments/design/bluebonnet-design-system/). Don't edit these files here;
copy them again from a newer build.

- `bluebonnet.css`: tokens, base layer and `bb-` components. Every page links it, then `palettes/big-sky.css`, and sets
  `data-palette="big-sky"` on `<html>`.
- `bluebonnet-theme.js`: draws the Auto / Light / Dark switch while the page parses; `site.js` takes it over with
  `themeToggle` (saved under `retire-theme`).
- `bluebonnet-report.js`: no dependencies. `fmt`, `table`, `segmented`, `floatingTip`, `footnotes`, …
- `bluebonnet-charts.js`, `bluebonnet-marks.js`: chart colors and recipes for TanStack Charts. Pages that use them need
  the import map from `sequence/index.html` (TanStack Charts 1.5.0 from jsDelivr).
