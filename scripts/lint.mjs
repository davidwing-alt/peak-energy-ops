// Lightweight, deterministic lint. No style rules: it catches what would break the app or its guardrails.
//   1. Every script under src/ (except the vendored bundle) parses.
//   2. Only src/shared/ai.js may touch window.claude (the AI seam).
//   3. The vendored PeakSim bundle matches its recorded hash (it is compiled output; edit nothing there).
//   4. Every @@include in src/index.html points at a file that exists.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";

const problems = [];
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const js = walk("src").filter(f => f.endsWith(".js") && !f.startsWith(join("src", "vendor")));

for (const f of js) {
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { problems.push(`${f}: does not parse\n${String(e.stderr).trim()}`); }
  if (f !== join("src", "shared", "ai.js") && /window\.claude\b/.test(readFileSync(f, "utf8")))
    problems.push(`${f}: uses window.claude directly; go through PeakAI in src/shared/ai.js`);
}

const hash = createHash("sha256").update(readFileSync("src/vendor/peaksim.min.js")).digest("hex");
if (hash !== readFileSync("src/vendor/peaksim.min.js.sha256", "utf8").trim())
  problems.push("src/vendor/peaksim.min.js: changed. It is compiled output with no source here; restore it.");

for (const [, rel] of readFileSync("src/index.html", "utf8").matchAll(/@@include\(([^)]+)\)@@/g))
  if (!existsSync(join("src", rel))) problems.push(`src/index.html: includes missing file src/${rel}`);

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log(`lint ok: ${js.length} scripts checked, AI seam intact, vendor bundle unchanged`);
