// Serves the built single-file app for local preview and the Playwright smoke suite.
//   /          dist/index.html          production build (live Claude only inside claude.ai)
//   /preview/  dist/preview/index.html  preview build with the deterministic AI stub
// Usage: node scripts/serve.mjs [--port=4173]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dist = resolve(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, "").split("=")));
const port = Number(args.port ?? process.env.PORT ?? 4173);
const routes = { "/": "index.html", "/index.html": "index.html", "/preview/": "preview/index.html", "/preview/index.html": "preview/index.html" };

createServer(async (req, res) => {
  const file = routes[new URL(req.url, "http://localhost").pathname];
  if (!file) { res.writeHead(404).end("Not found"); return; }
  try {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }).end(await readFile(resolve(dist, file)));
  } catch {
    res.writeHead(500).end(`dist/${file} is missing. Run npm run build && npm run build:preview first.`);
  }
}).listen(port, "127.0.0.1", () => console.log(`Peak Energy on http://127.0.0.1:${port}/ (production) and /preview/ (AI stub)`));
