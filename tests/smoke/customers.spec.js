import { test, expect, openView } from "./fixtures.js";

// The "N match" line at the top of the Customers list, as a number.
const matchCount = async page => {
  const text = await page.locator("#cu-list > div").first().textContent();
  return Number(text.match(/^([\d,]+) match/)[1].replace(/,/g, ""));
};

test.describe("Customers PSR only toggle", () => {
  test("@smoke PSR only filters the list, combines with search and survives navigation", async ({ page }) => {
    await openView(page, "customers");
    await page.evaluate(() => { PE.setPlaying(false); PE.views.customers.list(true); });
    const toggle = page.locator("#cu-psr button");

    // IO-1: off by default, list as before.
    await expect(toggle).toHaveText("PSR only");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    const all = await matchCount(page);
    const expectedAll = await page.evaluate(() => PE.sim.accts.filter(a => a.status !== "pending").length);
    expect(all).toBe(expectedAll);

    // IO-2: on lists only PSR accounts that pass the default chip.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const expectedPsr = await page.evaluate(() => PE.sim.accts.filter(a => a.psr.length > 0 && a.status !== "pending").length);
    expect(expectedPsr).toBeGreaterThan(0);
    expect(expectedPsr).toBeLessThan(all);
    expect(await matchCount(page)).toBe(expectedPsr);
    const allPsr = await page.evaluate(() => [...document.querySelectorAll("#cu-list [data-i]")].every(r => PE.sim.accts[+r.dataset.i].psr.length > 0));
    expect(allPsr).toBe(true);

    // IO-3: search narrows the PSR list further.
    const { q, expected } = await page.evaluate(() => {
      const first = PE.sim.accts[+document.querySelector("#cu-list [data-i]").dataset.i];
      const q = first.c.postcode.split(" ")[0].toLowerCase();
      const hit = a => a.name.toLowerCase().includes(q) || a.c.id.toLowerCase().includes(q) || a.c.postcode.toLowerCase().includes(q);
      return { q, expected: PE.sim.accts.filter(a => a.psr.length > 0 && a.status !== "pending" && hit(a)).length };
    });
    await page.locator("#cu-q").fill(q);
    expect(await matchCount(page)).toBe(expected);
    expect(expected).toBeGreaterThan(0);
    expect(expected).toBeLessThanOrEqual(expectedPsr);
    // A search with no hits shows "0 match" and no rows.
    await page.locator("#cu-q").fill("zz-no-such-customer");
    expect(await matchCount(page)).toBe(0);
    await expect(page.locator("#cu-list [data-i]")).toHaveCount(0);
    await page.locator("#cu-q").fill("");
    expect(await matchCount(page)).toBe(expectedPsr);

    // IO-5: leave the view through the rail and come back; the toggle and filter persist.
    await page.locator('#rail [data-v="mission"]').click();
    await expect(page.locator('#rail [data-v="mission"]')).toHaveAttribute("aria-current", "true");
    await expect(page.locator("#cu-list")).toHaveCount(0);
    await page.locator('#rail [data-v="customers"]').click();
    await expect(page.locator("#cu-psr button")).toHaveAttribute("aria-pressed", "true");
    expect(await matchCount(page)).toBe(expectedPsr);

    // IO-4: off restores the full list.
    await page.locator("#cu-psr button").click();
    await expect(page.locator("#cu-psr button")).toHaveAttribute("aria-pressed", "false");
    expect(await matchCount(page)).toBe(all);
  });
});
