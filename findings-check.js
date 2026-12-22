// Prints every finding, then every data-f in the site whose typed text no longer matches: node findings-check.js
// With --quiet, only the ones that no longer match.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

/** findings.js reads the data files’ globals, so they run first, as they do in a page. */
function loadFindings() {
  globalThis.window = globalThis;
  for (const file of ["data.js", "explainer-4/funds.js"]) {
    vm.runInThisContext(fs.readFileSync(path.join(__dirname, file), "utf8"));
  }
  delete globalThis.window;
  return require("./findings.js").text;
}

/** Every page of the site, relative to this folder. */
function sitePages() {
  return fs
    .readdirSync(__dirname, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "vendor")
    .map((d) => path.join(d.name, "index.html"))
    .concat("index.html")
    .filter((page) => fs.existsSync(path.join(__dirname, page)));
}

const findings = loadFindings();
if (!process.argv.includes("--quiet")) {
  for (const [key, text] of Object.entries(findings)) console.log(key.padEnd(28), text);
}

const pages = sitePages();
let uses = 0;
let bad = 0;
for (const page of pages) {
  const html = fs.readFileSync(path.join(__dirname, page), "utf8");
  for (const [, key, inner] of html.matchAll(/data-f="([^"]+)"[^>]*>([^<]*)</g)) {
    uses++;
    const typed = inner.replace(/&amp;/g, "&").replace(/&#36;/g, "$");
    if (!(key in findings)) {
      bad++;
      console.log(`UNKNOWN  ${page}: ${key}`);
    } else if (typed !== findings[key]) {
      bad++;
      console.log(`DRIFT    ${page}: ${key} typed "${typed}", now "${findings[key]}"`);
    }
  }
}
console.log(`\n${uses} uses in ${pages.length} pages, ${bad} to fix`);
process.exitCode = bad ? 1 : 0;
