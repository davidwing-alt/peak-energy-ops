import { test, expect, openView } from "./fixtures.js";

test.describe("AI seam with the deterministic stub (preview build)", () => {
  test("@smoke status shows the stub, never Live Claude", async ({ page }) => {
    await openView(page, "mission");
    await expect(page.locator("#ai-status")).toContainText("AI stub");
  });

  test("@smoke customer chat runs a tool and streams a reply", async ({ page }) => {
    await openView(page, "customers");
    await page.evaluate(() => PE.setPlaying(false));
    await page.locator('#cu-tabs [data-t="chat"]').click();
    await page.locator("#ch-in").fill("Why is my bill higher this month?");
    await page.locator("#ch-form button[type=submit]").click();
    await expect(page.locator("#ch-msgs .msg.a").last()).toContainText("Stub reply (no model called). I checked get_account_summary.");
    const calls = await page.evaluate(() => window.__PEAK_AI_CALLS__);
    expect(calls.at(-1)).toMatchObject({ kind: "chat", tools: ["get_account_summary"] });
  });

  test("@smoke exception desk asks for a second opinion", async ({ page }) => {
    await openView(page, "desk");
    // Baseline behaviour: the desk renders before the AI connects and keeps its old button label
    // until it next re-renders. Wait for the connection, then re-mount the view.
    await expect(page.locator("#ai-status")).toContainText("AI stub");
    await page.evaluate(() => { PE.setPlaying(false); PE.setView("desk"); });
    const ask = page.locator('#main [data-act="ai"]').first();
    await expect(ask).toHaveText("Ask Claude for a second opinion");
    await ask.click();
    await expect(page.locator("#main .ai-note").first()).toContainText("Stub second opinion");
  });
});

test.describe("production build outside claude.ai", () => {
  test("@smoke falls back to simulated replies when no model runtime exists", async ({ page }) => {
    await openView(page, "customers", { build: "production" });
    await expect(page.locator("#ai-status")).toContainText("AI simulated");
    await page.evaluate(() => PE.setPlaying(false));
    await page.locator('#cu-tabs [data-t="chat"]').click();
    await expect(page.locator(".chat .cbar .chip")).toHaveText("Simulated replies");
  });
});
