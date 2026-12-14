// Assembles src/ into one self-contained HTML file, the same shape as the published artifact.
// The app's scripts are classic <script> blocks that share globals (PE, PeakSim, AGENTS), so the
// build inlines files verbatim in template order instead of bundling them as ES modules.
//
// Usage: node scripts/build.mjs [--mode=production|preview] [--out=dist/index.html]
//   production: what gets republished to the artifact URL. Uses window.claude when present.
//   preview:    also inlines src/shared/ai-stub.js, so AI features work outside claude.ai
//               with deterministic canned replies. Used by tests and PR previews.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "src");
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, "").split("=")));
const mode = args.mode ?? "production";
if (!["production", "preview"].includes(mode)) throw new Error(`Unknown mode: ${mode}`);
const out = resolve(root, args.out ?? (mode === "production" ? "dist/index.html" : "dist/preview/index.html"));

const read = rel => {
  const p = resolve(src, rel);
  if (relative(src, p).startsWith("..") || relative(src, p).includes(`..${sep}`)) throw new Error(`Include outside src/: ${rel}`);
  return readFileSync(p, "utf8");
};

let html = read("index.html");
if (mode === "preview") {
  const anchor = "<script>@@include(shared/ai.js)@@</script>\n";
  if (!html.includes(anchor)) throw new Error("index.html is missing the shared/ai.js include");
  html = html.replace(anchor, anchor + "<script>@@include(shared/ai-stub.js)@@</script>\n");
}
const built = html.replace(/@@include\(([^)]+)\)@@/g, (_, rel) => read(rel));
if (/@@include\(/.test(built)) throw new Error("Unresolved include left in output");

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, built);
console.log(`built ${relative(root, out)} (${mode}, ${built.length.toLocaleString("en-GB")} chars)`);
