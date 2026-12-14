import { test, expect, openView } from "./fixtures.js";

// One smoke test per view in the rail: it loads from a deep link, renders its heading,
// keeps running with the clock playing, and logs no errors.
const VIEWS = [
  ["mission", "Mission control"], ["runs", "Bill runs"], ["customers", "Customers"], ["flex", "Flex"],
  ["desk", "Exception desk"], ["journeys", "Journeys"], ["agents", "Agent fleet"], ["arch", "Architecture"],
  ["b-mission", "Mission control"], ["b-quotes", "Quote desk"], ["b-accounts", "Accounts"], ["b-billing", "Billing validation"],
  ["b-trading", "Forward trading"], ["b-flex", "Site flex"], ["b-desk", "Business desk"], ["b-agents", "Agent fleet"],
];

for (const [view, label] of VIEWS) {
  test(`@smoke view ${view} (${label}) renders and runs without errors`, async ({ page }) => {
    await openView(page, view);
    await expect(page.locator(`#rail [data-v="${view}"]`)).toHaveAttribute("aria-current", "true");
    await expect(page.locator("#rail [aria-current=true]")).toContainText(label);
    await expect(page.locator("#main h1").first()).toBeVisible();
    const before = await page.evaluate(() => PE.sim.d * 48 + PE.sim.hh);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => PE.sim.d * 48 + PE.sim.hh), "clock advances while playing").toBeGreaterThan(before);
  });
}

test("@smoke segment switch moves between residential and business rails", async ({ page }) => {
  await openView(page, "mission");
  await page.locator('#seg button[data-seg="biz"]').click();
  await expect(page.locator("#brand-sub")).toHaveText("Business operations");
  await expect(page).toHaveURL(/#b-mission$/);
  await page.locator('#seg button[data-seg="res"]').click();
  await expect(page.locator("#brand-sub")).toHaveText("Residential operations");
});
