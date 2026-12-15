import { test, expect, openView } from "./fixtures.js";

const openChat = async (page, log) => {
  await openView(page, "customers");
  await page.evaluate(l => { PE.setPlaying(false); PE.chats[PE.state.sel] = l; }, log);
  await page.locator('#cu-tabs [data-t="chat"]').click();
};

test("@smoke #7 AC-1: agent replies show **text** in bold without asterisks", async ({ page }) => {
  await openChat(page, [{ r: "a", t: "Your **balance** is fine" }]);
  const msg = page.locator("#ch-msgs .msg.a");
  await expect(msg.locator("b")).toHaveText("balance");
  await expect(msg).toHaveText("Your balance is fine");
});

test("@smoke #7 AC-1: several bold spans in one reply are each bold", async ({ page }) => {
  await openChat(page, [{ r: "a", t: "**One** and **two**" }]);
  await expect(page.locator("#ch-msgs .msg.a b")).toHaveText(["One", "two"]);
  await expect(page.locator("#ch-msgs .msg.a")).toHaveText("One and two");
});

test("@smoke #7 AC-1: other HTML in an agent reply is not rendered as markup", async ({ page }) => {
  await openChat(page, [{ r: "a", t: "**ok** <i id=\"inj\">x</i>" }]);
  await expect(page.locator("#ch-msgs .msg.a b")).toHaveText("ok");
  await expect(page.locator("#inj")).toHaveCount(0);
});

test("@smoke #7 AC-2: a customer message with ** is shown exactly as typed", async ({ page }) => {
  await openChat(page, [{ r: "a", t: "Hello" }]);
  await page.locator("#ch-in").fill("**hi**");
  await page.locator("#ch-form button[type=submit]").click();
  const user = page.locator("#ch-msgs .msg.u");
  await expect(user).toHaveText("**hi**");
  await expect(user.locator("b")).toHaveCount(0);
});
