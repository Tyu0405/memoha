import { expect, test, type Page } from "@playwright/test";
import { hash, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import sql from "mssql";
import { databaseConfig } from "../../src/server/db/pools";
import { withUserContext } from "../../src/server/db/tenant";

const password = "access test 6";
const accounts = [
  { id: randomUUID(), email: `a11y-user-${randomUUID()}@example.test`, role: "USER" },
  { id: randomUUID(), email: `a11y-admin-${randomUUID()}@example.test`, role: "CATALOG_ADMIN" },
];

test.beforeAll(async () => {
  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  if (!["localhost", "127.0.0.1"].includes(config.server)) throw new Error("A11y E2E requires local SQL Server");
  const db = await new sql.ConnectionPool(config).connect();
  try {
    await db.request().query("DELETE dbo.rateLimit");
    for (const account of accounts) {
      const passwordHash = await hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
      await db.request().input("id", account.id).input("email", account.email).input("password", passwordHash).input("role", account.role).query(`
        INSERT dbo.[user] (id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
        VALUES (@id,N'Người dùng khả dụng',@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),'ACTIVE',@role);
        INSERT dbo.account (id,userId,accountId,providerId,password,createdAt,updatedAt)
        VALUES (NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
      `);
      if (account.role === "USER") await withUserContext(account.id, tx =>
        tx.request().input("userId", account.id).query("INSERT dbo.UserSettings (user_id) VALUES (@userId)"));
    }
  } finally { await db.close(); }
});

test.afterAll(async () => {
  const config = databaseConfig(process.env.AUTH_DATABASE_URL!);
  const db = await new sql.ConnectionPool(config).connect();
  try {
    for (const account of accounts) {
      if (account.role === "USER") await withUserContext(account.id, tx =>
        tx.request().input("userId", account.id).query("DELETE dbo.UserSettings WHERE user_id=@userId"));
      await db.request().input("userId", account.id).query(`
        DELETE dbo.[session] WHERE userId=@userId;
        DELETE dbo.account WHERE userId=@userId;
        DELETE dbo.[user] WHERE id=@userId;
      `);
    }
  } finally { await db.close(); }
});

async function signIn(page: Page, account: typeof accounts[number]) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  if (account.role === "CATALOG_ADMIN") {
    await expect(page).toHaveURL(/\/catalog$/);
    return;
  }

  await expect(page).toHaveURL(/\/home$/);
}

test("app shell navigation labels, active route and mobile hit targets", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Open Next.js Dev Tools" }), "development controls must not cover the product preview").toHaveCount(0);
    const landingActions = page.locator(".landing-nav .landing-actions");
    await expect(landingActions.getByRole("link", { name: "Đăng nhập" })).toBeVisible();
    await expect(landingActions.getByRole("link", { name: "Tạo khu vườn" })).toBeVisible();
    expect(await page.locator(".landing-nav").evaluate(element => element.scrollHeight), `${width}px landing header height`).toBeLessThanOrEqual(72);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px landing overflow`).toBe(true);
    expect(await landingActions.evaluate(element => element.getBoundingClientRect().right), `${width}px landing actions fit`).toBeLessThanOrEqual(width);
    if (width === 320) {
      expect(await page.locator(".landing-feature-list h3").first().evaluate(element => getComputedStyle(element).textWrap)).toBe("balance");
      expect(await page.locator(".landing-privacy p:not(.landing-eyebrow)").evaluate(element => getComputedStyle(element).textWrap)).toBe("pretty");
    }
    if (width === 390) {
      const headingTracking = await page.locator(".landing-copy h1").evaluate(element => {
        const style = getComputedStyle(element);
        return parseFloat(style.letterSpacing) / parseFloat(style.fontSize);
      });
      expect(headingTracking, "landing display text must not crush the Vietnamese glyphs").toBeGreaterThanOrEqual(-0.04);
      const smallPreviewText = await page.locator(".preview-date,.preview-event-label,.preview-event-label b,.preview-date-tile small,.preview-kicker,.preview-section-title span,.preview-person small,.preview-memory small").evaluateAll(elements => elements.map(element => parseFloat(getComputedStyle(element).fontSize)));
      expect(Math.min(...smallPreviewText), "preview labels stay legible on mobile").toBeGreaterThanOrEqual(11);
      const featureContrast = await page.locator(".landing-feature-list p").evaluateAll(elements => {
        const luminance = (color: string) => {
          const values = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) || [0, 0, 0];
          const channels = values.map(value => { const channel = value / 255; return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4; });
          return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
        };
        return elements.map(element => {
          const foreground = luminance(getComputedStyle(element).color);
          const background = luminance(getComputedStyle(document.body).backgroundColor);
          return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
        });
      });
      expect(Math.min(...featureContrast), "landing feature descriptions meet WCAG AA contrast").toBeGreaterThanOrEqual(4.5);
    }
  }

  await signIn(page, accounts[0]);
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/relationships");
    const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
    if (width <= 760) await page.getByRole("button", { name: "Mở điều hướng" }).click();
    for (const label of ["Trang chủ", "Mối quan hệ", "Sự kiện", "Dòng thời gian", "Quà tặng", "Gợi ý quà", "Cài đặt"]) {
      const link = navigation.getByRole("link", { name: label, exact: true });
      await expect(link).toBeVisible();
      if (width === 390) {
        const bounds = await link.boundingBox();
        expect(bounds!.height).toBeGreaterThanOrEqual(44);
        expect(bounds!.width).toBeGreaterThanOrEqual(44);
      }
    }
    await expect(navigation.getByRole("link", { name: "Mối quan hệ", exact: true })).toHaveAttribute("aria-current", "page");
    await navigation.getByRole("link", { name: "Sự kiện", exact: true }).click();
    await expect(page).toHaveURL(/\/events$/);
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/home");
  await expect(page.locator(".app-header")).toBeVisible();
  expect(await page.locator(".app-header").evaluate(element => element.scrollHeight)).toBeLessThanOrEqual(80);
  await expect(page.locator(".app-header").getByRole("link", { name: "Mối quan hệ" })).toBeVisible();
  await expect(page.locator(".app-header kbd")).toHaveCount(0);
});

test("core screens fit mobile, expose labeled controls and visible keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page, accounts[0]);
  for (const path of ["/home", "/relationships", "/events", "/events/new", "/timeline", "/gifts", "/gift-ideas", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main h1").first(), `${path} page title`).toBeVisible();
    const overflow = await page.evaluate(() => ({
      ok: document.documentElement.scrollWidth <= window.innerWidth,
      elements: [...document.querySelectorAll("body *")].map(element => {
        const rect = element.getBoundingClientRect();
        return { tag: element.tagName, text: element.textContent?.trim().slice(0, 40), right: Math.round(rect.right), width: Math.round(rect.width) };
      }).filter(element => element.right > window.innerWidth + 1).slice(0, 6),
    }));
    expect(overflow.ok, `${path} horizontal overflow: ${JSON.stringify(overflow.elements)}`).toBe(true);
    const unnamed = await page.locator("button:visible,a:visible,input:visible,select:visible,textarea:visible").evaluateAll(elements => elements.filter(element => {
      const node = element as HTMLInputElement;
      const aria = node.getAttribute("aria-label") || node.getAttribute("aria-labelledby");
      const label = node.labels?.length || node.closest("label");
      const content = node.innerText?.trim() || node.getAttribute("alt") || node.getAttribute("value") || "";
      return !aria && !label && !content && node.getAttribute("aria-hidden") !== "true";
    }).map(element => `${element.tagName.toLowerCase()}${(element as HTMLElement).id ? `#${(element as HTMLElement).id}` : ""}`));
    expect(unnamed, `${path} has controls without accessible names`).toEqual([]);
    const contrast = await page.evaluate(() => {
      const luminance = (color: string) => {
        const values = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) || [0, 0, 0];
        const channels = values.map(value => { const channel = value / 255; return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
      };
      return [...document.querySelectorAll("body *")].flatMap(element => {
        if (element.children.length || !element.textContent?.trim() || element.closest("svg,[aria-hidden=true]")) return [];
        const rect = element.getBoundingClientRect();
        if (!rect.width || !rect.height) return [];
        const style = getComputedStyle(element);
        let parent: Element | null = element;
        let background = "rgb(250, 248, 245)";
        while (parent) {
          const color = getComputedStyle(parent).backgroundColor;
          if (color !== "rgba(0, 0, 0, 0)") { background = color; break; }
          parent = parent.parentElement;
        }
        const ratio = (Math.max(luminance(style.color), luminance(background)) + 0.05) / (Math.min(luminance(style.color), luminance(background)) + 0.05);
        const large = parseFloat(style.fontSize) >= 24 || parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700;
        return ratio < (large ? 3 : 4.5) ? [{ text: element.textContent.trim().slice(0, 35), color: style.color, background, ratio: Number(ratio.toFixed(2)) }] : [];
      }).slice(0, 8);
    });
    expect(contrast, `${path} has text below WCAG AA contrast: ${JSON.stringify(contrast)}`).toEqual([]);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => {
      const active = document.activeElement;
      if (!active || active === document.body) return false;
      const style = getComputedStyle(active);
      return style.outlineStyle !== "none" || style.boxShadow !== "none";
    }), `${path} should show visible focus`).toBe(true);
  }
});

test("catalog admin screen fits mobile and labels its controls", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page, accounts[1]);
  await page.goto("/catalog");
  await expect(page.locator(".catalog-page")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục quà tặng" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const unnamedLabels = await page.locator("form input:visible,form select:visible,form textarea:visible").evaluateAll(elements => elements.filter(element => {
    const node = element as HTMLInputElement;
    return !node.getAttribute("aria-label") && !node.labels?.length && !node.closest("label");
  }).length);
  expect(unnamedLabels).toBe(0);
  await expect(page.getByLabel("Liên kết tiếp thị *")).toBeVisible();
  await expect(page.getByLabel("Liên kết sản phẩm gốc (tùy chọn)")).toBeVisible();
  await expect(page.locator('input[type="number"], input[name*="price" i], input[name*="budget" i], [aria-label*="giá" i], [aria-label*="ngân sách" i]')).toHaveCount(0);
});

test("auth and consent keep readable labels and keyboard targets at mobile and desktop widths", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of ["/login", "/signup", "/forgot-password", "/reset-password?token=example", "/onboarding"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
      for (const input of await page.locator("form input").all()) {
        expect(await input.evaluate(element => [...(element as HTMLInputElement).labels!].some(label => !!label.innerText.trim()))).toBe(true);
      }
      for (const help of await page.locator(".auth-help").all()) {
        expect(await help.evaluate(element => parseFloat(getComputedStyle(element).fontSize)), `${path} help text`).toBeGreaterThanOrEqual(14);
      }
      for (const checkbox of await page.locator('input[type="checkbox"]').all()) {
        const bounds = await checkbox.boundingBox();
        expect(bounds!.width, `${path} compact checkbox beside its label`).toBeLessThanOrEqual(24);
        const label = checkbox.locator("..");
        expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.getByRole("link").first().focus();
      await page.keyboard.press("Tab");
      expect(await page.locator(":focus").evaluate(element => getComputedStyle(element).outlineStyle)).toBe("solid");
      expect(await page.locator("main").evaluate(element => getComputedStyle(element).animationName)).toBe("none");
      await page.screenshot({ path: `test-results/task-2-${path.split("?")[0].slice(1)}-${width}.png`, fullPage: true });
    }
  }
});

test("relationship profile has keyboard actions and fits narrow screens", async ({ page }) => {
  await signIn(page, accounts[0]);
  const response = await page.request.post("/api/relatives", { data: { fullName: "Người thân kiểm tra bàn phím", nickname: "Tên thân mật", relationshipGroup: "Gia đình", privateNote: "Ghi chú riêng tư để kiểm tra" } });
  expect(response.ok()).toBe(true);
  const relative = await response.json();
  try {
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`/relationships/${relative.relativeId}`);
      await expect(page.getByRole("heading", { level: 2, name: "Ghi chú riêng tư" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.getByLabel("Loại thẻ")).toBeVisible();
      await expect(page.getByLabel("Nội dung thẻ")).toBeVisible();
      const remove = page.getByRole("button", { name: "Xóa hồ sơ" });
      await remove.focus();
      await expect(remove).toBeFocused();
      expect(await remove.evaluate(element => getComputedStyle(element).outlineStyle)).toBe("solid");
      expect((await remove.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await page.keyboard.press("Tab");
      await expect(page.getByLabel("Loại thẻ")).toBeFocused();
      await page.screenshot({ path: `test-results/task-4-profile-${width}.png`, fullPage: true });
      await page.goto("/relationships");
      await expect(page.getByRole("link", { name: "Người thân kiểm tra bàn phím" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/task-4-list-${width}.png`, fullPage: true });
    }
  } finally {
    await page.request.delete(`/api/relatives/${relative.relativeId}`);
  }
});


test("event form and memory string keep labels and mobile keyboard targets", async ({ page }) => {
  await signIn(page, accounts[0]);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of ["/events", "/events/new", "/timeline"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (path === "/events/new") {
        await expect(page.getByRole("img", { name: "Dịp quan trọng" })).toBeVisible();
        await expect(page.locator("#event-type option")).toHaveText(["Sinh nhật", "Kỷ niệm", "Cuộc hẹn", "Lễ Tết / Dịp truyền thống", "Khác"]);
        await page.getByLabel("Hình thức lặp").selectOption("LUNAR_ANNUAL");
        await page.getByLabel("Đây là tháng nhuận âm lịch").focus();
        expect(await page.locator(":focus").evaluate(element => getComputedStyle(element).outlineStyle)).toBe("solid");
        expect((await page.getByLabel("Đây là tháng nhuận âm lịch").locator("..").boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.screenshot({ path: `test-results/task-5-${path.replaceAll("/", "-")}-${width}.png`, fullPage: true });
    }
  }
});
