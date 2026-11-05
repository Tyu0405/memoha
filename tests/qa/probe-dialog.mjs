import { chromium } from "@playwright/test";

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  page.on("console", (msg) => console.log("[BROWSER CONSOLE]:", msg.type(), msg.text()));
  page.on("pageerror", (err) => console.log("[BROWSER PAGE ERROR]:", err));

  await page.setViewportSize({ width: 1280, height: 850 });

  await page.goto("http://localhost:3000/login");
  await page.getByLabel("Email", { exact: true }).fill("feedback-user@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("feedback-pass-12345");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 });

  await page.goto("http://localhost:3000/interactions");
  await page.waitForLoadState("networkidle");

  const createBtn = page.locator("button:has-text('Thêm tương tác')").first();
  await createBtn.click();
  console.log("Clicked create button");

  const dialog = page.locator("[role='dialog'][aria-modal='true']").first();
  await dialog.waitFor({ state: "visible" });
  console.log("Dialog is visible");

  const eventBtn = dialog.locator("button:has-text('Gắn với Sự kiện')");
  console.log("About to click event tab...");
  await eventBtn.click();
  console.log("Clicked event tab!");

  await page.waitForTimeout(2000);

  const dialogCount = await page.locator("[role='dialog']").count();
  console.log("Dialog count after click:", dialogCount);

  if (dialogCount > 0) {
    const isVis = await dialog.isVisible();
    console.log("Dialog isVisible:", isVis);
  } else {
    console.log("Dialog element no longer in DOM!");
  }

  await browser.close();
}

run().catch((err) => {
  console.error("Probe error:", err);
  process.exit(1);
});
