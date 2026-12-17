import { test, expect, openView } from "./fixtures.js";

const matchCount = async page => {
  const text = await page.locator("#cu-list > div").first().textContent();
  return Number(text.match(/^([\d,]+) match/)[1].replace(/,/g, ""));
};

const shownCount = async page => {
  const text = await page.locator("#cu-count").textContent();
  const m = text.match(/^([\d,]+) (customers?)$/);
  expect(m, `unexpected count text "${text}"`).not.toBeNull();
  return Number(m[1].replace(/,/g, ""));
};

const open = async page => {
  await openView(page, "customers");
  await page.evaluate(() => { PE.setPlaying(false); PE.views.customers.list(true); });
};

test.describe("Customers search result count", () => {
  test("@smoke #10 AC-1: the count under the search box equals the list size", async ({ page }) => {
    await open(page);
    const count = page.locator("#cu-count");
    await expect(count).toBeVisible();
    expect(await page.locator("#cu-list #cu-count").count()).toBe(0);
    const expected = await page.evaluate(() => PE.sim.accts.filter(a => a.status !== "pending").length);
    expect(await shownCount(page)).toBe(expected);
    expect(await shownCount(page)).toBe(await matchCount(page));
    const formatted = await page.evaluate(n => PE.num(n), expected);
    await expect(count).toHaveText(`${formatted} customers`);
  });

  test("@smoke #10 AC-4: changing the search text updates the count each time", async ({ page }) => {
    await open(page);
    const all = await shownCount(page);
    const q = await page.evaluate(() => PE.sim.accts.find(a => a.status !== "pending").c.postcode.slice(0, 2).toLowerCase());
    await page.locator("#cu-q").fill(q);
    const expected = await page.evaluate(t => PE.sim.accts.filter(a => a.status !== "pending" && (a.name.toLowerCase().includes(t) || a.c.id.toLowerCase().includes(t) || a.c.postcode.toLowerCase().includes(t))).length, q);
    await expect.poll(() => shownCount(page)).toBe(expected);
    expect(await shownCount(page)).toBe(await matchCount(page));
    await page.locator("#cu-q").fill("zz-no-such-customer");
    await expect.poll(() => shownCount(page)).toBe(0);
    await page.locator("#cu-q").fill("");
    await expect.poll(() => shownCount(page)).toBe(all);
  });

  test("@smoke #10 AC-2: one match shows \"1 customer\"", async ({ page }) => {
    await open(page);
    const term = await page.evaluate(() => {
      const live = PE.sim.accts.filter(a => a.status !== "pending");
      const hit = live.find(a => {
        const q = a.c.id.toLowerCase();
        return live.filter(b => b.name.toLowerCase().includes(q) || b.c.id.toLowerCase().includes(q) || b.c.postcode.toLowerCase().includes(q)).length === 1;
      });
      return hit.c.id;
    });
    await page.locator("#cu-q").fill(term);
    await expect(page.locator("#cu-count")).toHaveText("1 customer");
    expect(await matchCount(page)).toBe(1);
    await expect(page.locator("#cu-q")).toBeFocused();
  });

  test("@smoke #10 AC-3: no match shows \"0 customers\"", async ({ page }) => {
    await open(page);
    await page.locator("#cu-q").fill("zz-no-such-customer");
    await expect(page.locator("#cu-count")).toHaveText("0 customers");
    expect(await matchCount(page)).toBe(0);
  });

  test("@smoke #10 AC-5: chips and the PSR toggle update the count", async ({ page }) => {
    await open(page);
    await page.locator('#cu-f button[data-f="arrears"]').click();
    const arrears = await page.evaluate(() => PE.sim.accts.filter(a => a.arrearsSince != null).length);
    expect(await shownCount(page)).toBe(arrears);
    expect(await shownCount(page)).toBe(await matchCount(page));

    await page.locator('#cu-f button[data-f="all"]').click();
    await page.locator("#cu-psr button").click();
    const psr = await page.evaluate(() => PE.sim.accts.filter(a => a.psr.length > 0 && a.status !== "pending").length);
    expect(await shownCount(page)).toBe(psr);
    expect(await shownCount(page)).toBe(await matchCount(page));
  });

  test("@smoke #10 AC-6: Clear restores the unfiltered count and keeps the in-list match line", async ({ page }) => {
    await open(page);
    const all = await shownCount(page);
    const matchLine = await page.locator("#cu-list > div").first().textContent();

    await page.locator("#cu-q").fill("zz-no-such-customer");
    expect(await shownCount(page)).toBe(0);

    await page.locator("#cu-clear").click();
    await expect(page.locator("#cu-q")).toHaveValue("");
    expect(await shownCount(page)).toBe(all);
    await expect(page.locator("#cu-list > div").first()).toHaveText(matchLine);
    expect(matchLine).toMatch(/^[\d,]+ match/);
  });
});
