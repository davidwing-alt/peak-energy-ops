import { test, expect, openView } from "./fixtures.js";

test("@smoke agent replies show **text** in bold", async ({ page }) => {
  await openView(page, "customers");
  await page.evaluate(() => { PE.setPlaying(false); PE.chats[PE.state.sel] = [{ r: "a", t: "Your **balance** is fine" }]; });
  await page.locator('#cu-tabs [data-t="chat"]').click();
  await expect(page.locator("#ch-msgs .msg.a b")).toHaveText("balance");
});
