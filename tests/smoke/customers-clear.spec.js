import { test, expect, openView } from "./fixtures.js";

const matchCount = async page => {
  const text = await page.locator("#cu-list > div").first().textContent();
  return Number(text.match(/^([\d,]+) match/)[1].replace(/,/g, ""));
};

const searchTerm = page => page.evaluate(() => {
  const first = PE.sim.accts[+document.querySelector("#cu-list [data-i]").dataset.i];
  return first.c.postcode.split(" ")[0].toLowerCase();
});

test.describe("Customers Clear button", () => {
  test("@smoke #5 AC-1: Clear empties the search and lists every customer for the current chips", async ({ page }) => {
    await openView(page, "customers");
    await page.evaluate(() => { PE.setPlaying(false); PE.views.customers.list(true); });
    const all = await matchCount(page);
    const expectedAll = await page.evaluate(() => PE.sim.accts.filter(a => a.status !== "pending").length);
    expect(all).toBe(expectedAll);

    const q = await searchTerm(page);
    await page.locator("#cu-q").fill(q);
    const narrowed = await matchCount(page);
    expect(narrowed).toBeLessThan(all);

    await page.locator("#cu-clear").click();
    await expect(page.locator("#cu-q")).toHaveValue("");
    expect(await matchCount(page)).toBe(all);
  });

  test("@smoke #5 AC-1: Clear keeps the PSR only toggle and resets only the search text", async ({ page }) => {
    await openView(page, "customers");
    await page.evaluate(() => { PE.setPlaying(false); PE.views.customers.list(true); });
    await page.locator("#cu-psr button").click();
    const expectedPsr = await page.evaluate(() => PE.sim.accts.filter(a => a.psr.length > 0 && a.status !== "pending").length);
    expect(await matchCount(page)).toBe(expectedPsr);

    await page.locator("#cu-q").fill("zz-no-such-customer");
    expect(await matchCount(page)).toBe(0);
    await page.locator("#cu-clear").click();
    await expect(page.locator("#cu-q")).toHaveValue("");
    await expect(page.locator("#cu-psr button")).toHaveAttribute("aria-pressed", "true");
    expect(await matchCount(page)).toBe(expectedPsr);
  });

  test("@smoke #5 AC-2: Clear with an empty search leaves the list and count unchanged", async ({ page }) => {
    await openView(page, "customers");
    await page.evaluate(() => { PE.setPlaying(false); PE.views.customers.list(true); });
    const before = await matchCount(page);
    const rowsBefore = await page.locator("#cu-list [data-i]").evaluateAll(r => r.map(x => x.dataset.i));

    await page.locator("#cu-clear").click();
    await expect(page.locator("#cu-q")).toHaveValue("");
    expect(await matchCount(page)).toBe(before);
    const rowsAfter = await page.locator("#cu-list [data-i]").evaluateAll(r => r.map(x => x.dataset.i));
    expect(rowsAfter).toEqual(rowsBefore);
  });
});
