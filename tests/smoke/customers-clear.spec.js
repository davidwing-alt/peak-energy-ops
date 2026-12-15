import { test, expect, openView } from "./fixtures.js";

test("@smoke Clear empties the Customers search box", async ({ page }) => {
  await openView(page, "customers");
  await page.locator("#cu-q").fill("zz");
  await page.locator("#cu-clear").click();
  await expect(page.locator("#cu-q")).toHaveValue("");
});
