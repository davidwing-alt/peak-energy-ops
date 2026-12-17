import { test, expect } from "@playwright/test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

// README checks for issue #12. They read the repo's files; no page is opened.
const readme = readFileSync("README.md", "utf8");
const section = () => {
  const start = readme.indexOf("\n## Feature records\n");
  expect(start).toBeGreaterThan(-1);
  const rest = readme.slice(start + 1);
  const next = rest.indexOf("\n## ", 1);
  return next === -1 ? rest : rest.slice(0, next);
};

test.describe("README feature records", () => {
  test("#12 AC-1: the Feature records heading follows Notes", () => {
    const headings = readme.split("\n").filter(l => l.startsWith("## "));
    const notes = headings.indexOf("## Notes");
    expect(notes).toBeGreaterThan(-1);
    expect(headings[notes + 1]).toBe("## Feature records");
  });

  test("#12 AC-2: the section describes the plan, the JSON records and the issue link", () => {
    const text = section().replace(/\s+/g, " ");
    expect(text).toContain("`specs/<issue>-<slug>/`");
    expect(text).toMatch(/approved plan, `plan-<slug>\.md`/);
    expect(text).toMatch(/JSON records under `factory\/`/);
    expect(text).toMatch(/pull request links back to its issue/);
    expect(text).toMatch(/such as/);
  });

  test("#12 AC-3: the example link points to an existing specs folder", () => {
    const links = [...section().matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]);
    expect(links).toContain("specs/10-customers-search-result-count/");
    for (const href of links) {
      const target = resolve(dirname(resolve("README.md")), href);
      expect(existsSync(target) && statSync(target).isDirectory()).toBe(true);
      expect(readdirSync(target).some(f => /^plan-.+\.md$/.test(f))).toBe(true);
    }
  });
});
