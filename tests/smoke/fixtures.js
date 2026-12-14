import { test as base, expect } from "@playwright/test";

// Every smoke test: external fonts are stubbed (deterministic, no network), and any page error or
// console error fails the test.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", e => errors.push(`pageerror: ${e.message}`));
    page.on("console", m => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
    await use(page);
    expect(errors, "page and console errors").toEqual([]);
  },
});
export { expect };

/** Opens the app at a view and waits for the simulation to finish its boot run. */
export async function openView(page, view, { build = "preview" } = {}) {
  await page.goto(`${build === "preview" ? "/preview/" : "/"}#${view}`);
  await page.waitForFunction(() => window.PE?.state?.booted === true, null, { timeout: 90_000 });
  await expect(page.locator("#loading")).toHaveCount(0);
}
