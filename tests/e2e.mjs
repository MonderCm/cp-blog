import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseURL = process.env.E2E_BASE_URL || "http://127.0.0.1:3100";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
});
const context = await browser.newContext();
const page = await context.newPage();
page.setDefaultTimeout(120_000);
const consoleErrors = [];
let createdSlug = null;
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(error.message));

try {
  console.log("STEP landing");
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: /把训练数据.*变成自己的成长系统/ }).waitFor();
  assert.equal((await context.cookies()).some((cookie) => cookie.name === "visitor_session"), false);

  console.log("STEP create");
  const createResponse = page.waitForResponse((response) => response.url().endsWith("/api/spaces"));
  await page.getByRole("button", { name: "创建我的空间" }).click();
  const response = await createResponse;
  console.log("CREATE", response.status());
  assert.equal(response.status(), 200);
  await page.waitForURL(/\/u\/[a-z0-9-]+$/, { waitUntil: "domcontentloaded" });
  createdSlug = new URL(page.url()).pathname.split("/").pop() || null;
  console.log("STEP home", page.url());
  await page.getByText("anonymous", { exact: true }).first().waitFor();
  assert.equal((await context.cookies()).some((cookie) => cookie.name === "visitor_session"), true);

  await page.getByRole("button", { name: "个人设置" }).click();
  await page.getByRole("heading", { name: "设置" }).waitFor();
  await page.getByRole("button", { name: "取消" }).click();

  await page.getByText("训练总览", { exact: true }).first().click();
  await page.getByRole("heading", { name: "训练总览" }).waitFor();
  await page.getByRole("button", { name: "返回工作台" }).click();
  await page.getByText("提交记录", { exact: true }).first().click();
  await page.getByRole("heading", { name: "提交记录" }).waitFor();
  await page.getByRole("button", { name: "返回工作台" }).click();
  await page.getByText("比赛日程", { exact: true }).first().click();
  await page.getByRole("heading", { name: "比赛日程" }).waitFor();

  const actionableErrors = consoleErrors.filter((message) =>
    !message.includes("Failed to load resource") &&
    !message.includes("WebGL") &&
    !message.includes("ERR_CONNECTION")
  );
  assert.deepEqual(actionableErrors, []);
  console.log("E2E_OK landing=create=ownership=settings=views");
} finally {
  if (createdSlug) {
    const cleanupStatus = await page.evaluate(async (slug) => {
      const response = await fetch(`/api/profile?slug=${encodeURIComponent(slug)}`, {
        method: "DELETE",
      });
      return response.status;
    }, createdSlug);
    assert.equal(cleanupStatus, 200, `E2E cleanup failed for ${createdSlug}`);
    console.log("CLEANUP", createdSlug);
  }
  await browser.close();
}
