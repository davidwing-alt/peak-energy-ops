import { describe, it, expect, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const sh = args => execFileSync("node", ["scripts/build.mjs", ...args], { encoding: "utf8" });
let prod, preview;
beforeAll(() => {
  sh(["--mode=production", "--out=dist/test/prod.html"]);
  sh(["--mode=preview", "--out=dist/test/preview.html"]);
  prod = readFileSync("dist/test/prod.html", "utf8");
  preview = readFileSync("dist/test/preview.html", "utf8");
});

describe("single-file build", () => {
  it("resolves every include", () => {
    expect(prod).not.toMatch(/@@include/);
    expect(preview).not.toMatch(/@@include/);
  });
  it("loads no local files: one HTML file is the whole app", () => {
    expect(prod).not.toMatch(/<script[^>]+src=/);
    expect(prod).not.toMatch(/<link[^>]+rel="stylesheet"[^>]+href="(?!https:\/\/fonts\.googleapis\.com)/);
  });
  it("keeps the AI stub out of the production build", () => {
    expect(prod).not.toContain("__PEAK_AI_STUB__ = ");
    expect(preview).toContain("__PEAK_AI_STUB__ = ");
  });
  it("loads the AI seam before the core script that uses it", () => {
    expect(prod.indexOf("window.PeakAI = ")).toBeGreaterThan(-1);
    expect(prod.indexOf("window.PeakAI = ")).toBeLessThan(prod.indexOf("PE.initAI = "));
  });
});

describe("protected vendor bundle", () => {
  it("is byte-for-byte the PeakSim bundle from the baseline artifact", () => {
    // src/vendor/ is compiled output with no source in this repo. Agents and people must not edit it.
    const hash = createHash("sha256").update(readFileSync("src/vendor/peaksim.min.js")).digest("hex");
    expect(hash).toBe(readFileSync("src/vendor/peaksim.min.js.sha256", "utf8").trim());
  });
});
