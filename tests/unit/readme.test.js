import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

const readme = readFileSync("README.md", "utf8");
const headings = readme.split("\n").filter(l => l.startsWith("## "));
const section = () => {
  const start = readme.indexOf("\n## Feature records\n");
  expect(start).toBeGreaterThan(-1);
  const rest = readme.slice(start + 1);
  const next = rest.indexOf("\n## ", 1);
  return next === -1 ? rest : rest.slice(0, next);
};

describe("README feature records", () => {
  it("#12 AC-1: shows a Feature records heading straight after Notes", () => {
    const notes = headings.indexOf("## Notes");
    expect(notes).toBeGreaterThan(-1);
    expect(headings[notes + 1]).toBe("## Feature records");
  });

  it("#12 AC-2: explains the folder holds the approved plan, JSON records and that the PR links its issue", () => {
    const text = section().replace(/\s+/g, " ");
    expect(text).toContain("`specs/<issue>-<slug>/`");
    expect(text).toMatch(/approved plan, `plan-<slug>\.md`/);
    expect(text).toMatch(/JSON records under `factory\/`/);
    expect(text).toMatch(/pull request links back to its issue/);
    // IO-3: partial records are allowed, so the list must not read as exhaustive.
    expect(text).toMatch(/such as/);
    expect(text).toMatch(/Not every folder holds every record/);
  });

  it("#12 AC-3: the example link resolves to an existing specs folder with a plan and factory records", () => {
    const links = [...section().matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]);
    expect(links).toContain("specs/10-customers-search-result-count/");
    for (const href of links) {
      const target = resolve(dirname(resolve("README.md")), href);
      expect(existsSync(target) && statSync(target).isDirectory()).toBe(true);
      const files = readdirSync(target);
      expect(files.some(f => /^plan-.+\.md$/.test(f))).toBe(true);
      expect(readdirSync(resolve(target, "factory")).some(f => f.endsWith(".json"))).toBe(true);
    }
  });

  // Only meaningful on the feature's own branch: once merged, later features change other files.
  const git = args => execFileSync("git", args, { encoding: "utf8" }).trim();
  let branch = "";
  try { branch = git(["rev-parse", "--abbrev-ref", "HEAD"]); } catch { /* no git */ }
  it.runIf(branch.startsWith("factory/12-"))("#12 AC-4: README.md is the only changed file outside specs/", () => {
    const base = "707235e04acdaff5c718afa01d806b23f8b14dd9";
    const changed = [
      ...git(["diff", "--name-only", base]).split("\n"),
      ...git(["ls-files", "--others", "--exclude-standard", "--", "README.md", "specs", "src", "tests", "scripts"]).split("\n"),
    ].filter(Boolean);
    // The acceptance tests themselves are the only files the factory adds beside README.md.
    const tests = ["tests/unit/readme.test.js", "tests/smoke/readme.spec.js"];
    const outside = changed.filter(f => !f.startsWith("specs/") && !tests.includes(f));
    expect(outside).toEqual(["README.md"]);
  });
});
