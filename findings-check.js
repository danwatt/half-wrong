// Prints every finding, then every data-f in the site whose typed text no longer matches: node findings-check.js
const vm = require("vm"), fs = require("fs"), path = require("path");
const dir = __dirname;
globalThis.window = globalThis;
for (const f of ["data.js", "explainer-4/funds.js"]) vm.runInThisContext(fs.readFileSync(path.join(dir, f), "utf8"));
delete globalThis.window;
const { text } = require("./findings.js");
const pages = process.argv.includes("--quiet") ? [] : Object.entries(text);
for (const [k, v] of pages) console.log(k.padEnd(28), v);

const html = fs.readdirSync(dir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "vendor")
  .map((d) => path.join(d.name, "index.html")).concat("index.html")
  .filter((p) => fs.existsSync(path.join(dir, p)));
let uses = 0, bad = 0;
for (const p of html) {
  const s = fs.readFileSync(path.join(dir, p), "utf8");
  for (const m of s.matchAll(/data-f="([^"]+)"[^>]*>([^<]*)</g)) {
    uses++;
    const typed = m[2].replace(/&amp;/g, "&").replace(/&#36;/g, "$");
    if (!(m[1] in text)) { bad++; console.log(`UNKNOWN  ${p}: ${m[1]}`); }
    else if (typed !== text[m[1]]) { bad++; console.log(`DRIFT    ${p}: ${m[1]} typed "${typed}", now "${text[m[1]]}"`); }
  }
}
console.log(`\n${uses} uses in ${html.length} pages, ${bad} to fix`);
process.exitCode = bad ? 1 : 0;
