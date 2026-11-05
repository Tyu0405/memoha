# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: sprint04-admin-users-feedback.spec.ts >> Sprint-04 — Admin Users, Feedback & RBAC >> S04-RBAC-01/02/03: Guest and USER cannot reach admin pages or APIs
- Location: tests\qa\sprint04-admin-users-feedback.spec.ts:307:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "UNAUTHORIZED"
Received: undefined
```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - main [ref=e2]:
    - complementary "Memoha" [ref=e3]:
      - link "Memoha — Đăng nhập" [ref=e4] [cursor=pointer]:
        - /url: /login
        - text: Memoha
      - generic [ref=e7]:
        - paragraph [ref=e8]: Dành một chút nhớ.Giữ một mối thân.
        - paragraph [ref=e9]: Mỗi mối quan hệ là một khu vườn nhỏ.Một lời hỏi thăm cũng có thể làm nó xanh hơn.
      - paragraph [ref=e10]: Một không gian riêng cho những người bạn trân trọng.
    - region [ref=e11]:
      - heading "Đăng nhập" [level=1] [ref=e12]
      - paragraph [ref=e13]: Chào bạn trở lại. Một chút quan tâm bắt đầu từ đây.
      - generic [ref=e14]:
        - generic [ref=e15]:
          - text: Email
          - textbox "Email" [ref=e16]
        - generic [ref=e17]:
          - text: Mật khẩu
          - textbox "Mật khẩu" [ref=e18]
        - paragraph [ref=e19]: 6–64 ký tự, có thể dùng Unicode và khoảng trắng.
        - button "Đăng nhập" [ref=e20] [cursor=pointer]
      - navigation "Tài khoản" [ref=e21]:
        - link "Đăng nhập" [ref=e22] [cursor=pointer]:
          - /url: /login
        - link "Đăng ký" [ref=e23] [cursor=pointer]:
          - /url: /signup
        - link "Quên mật khẩu?" [ref=e24] [cursor=pointer]:
          - /url: /forgot-password
  - alert [ref=e25]
```

# Test source

```ts
  217 |   test.describe.configure({ mode: "serial" });
  218 | 
  219 |   test.beforeAll(async ({ browser }: { browser: Browser }) => {
  220 |     await verifyQaDatabase();
  221 |     if (process.env.QA_ALLOW_SYNTHETIC_CONSENT !== "1") {
  222 |       throw new Error("Blocked before writes: user approval is required to record consent for synthetic QA fixtures.");
  223 |     }
  224 | 
  225 |     adminPassword = `S04-${randomUUID()}-Aa1!`;
  226 |     const adminPasswordHash = await hash(adminPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  227 |     const adminAuthPool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  228 |     try {
  229 |       const updated = await adminAuthPool.request()
  230 |         .input("id", sql.NVarChar(36), adminId)
  231 |         .input("email", sql.NVarChar(255), adminEmail)
  232 |         .input("password", sql.NVarChar(sql.MAX), adminPasswordHash)
  233 |         .query(`
  234 |           UPDATE a SET password=@password,updatedAt=SYSUTCDATETIME()
  235 |           FROM dbo.account a JOIN dbo.[user] u ON u.id=a.userId
  236 |           WHERE u.id=@id AND u.email=@email AND a.providerId='credential';
  237 |         `);
  238 |       if (updated.rowsAffected[0] !== 1) throw new Error("Could not rotate the isolated Admin fixture credential.");
  239 |     } finally {
  240 |       await adminAuthPool.close();
  241 |     }
  242 | 
  243 |     adminContext = await browser.newContext({ baseURL, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  244 |     adminPage = await adminContext.newPage();
  245 |     await login(adminPage, adminEmail, adminPassword);
  246 | 
  247 |     const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  248 |     try {
  249 |       const passwordHash = await hash(userPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  250 |       for (let i = 0; i < fixtureUsers.length; i++) {
  251 |         const user = fixtureUsers[i];
  252 |         await auth.request()
  253 |           .input("id", sql.NVarChar(36), user.id)
  254 |           .input("name", sql.NVarChar(255), user.name)
  255 |           .input("email", sql.NVarChar(255), user.email)
  256 |           .input("status", sql.VarChar(32), user.status)
  257 |           .input("role", sql.VarChar(32), user.role)
  258 |           .input("password", sql.NVarChar(sql.MAX), passwordHash)
  259 |           .query(`
  260 |             INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
  261 |             VALUES(@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),@status,@role);
  262 |             INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
  263 |             VALUES(NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
  264 |           `);
  265 |       }
  266 |     } finally {
  267 |       await auth.close();
  268 |     }
  269 | 
  270 |     for (const user of fixtureUsers) await grantSyntheticFixtureConsent(user.id, user.email, userPassword);
  271 | 
  272 |     // A disabled account must still complete the official consent flow first.
  273 |     const disabledFixture = fixtureUsers[1];
  274 |     const disabledResponse = await adminPage.request.patch(`/api/admin/users/${disabledFixture.id}/status`, {
  275 |       data: { status: "DISABLED" },
  276 |     });
  277 |     if (disabledResponse.status() !== 200 || (await disabledResponse.json()).accountStatus !== "DISABLED") {
  278 |       throw new Error("Could not disable the isolated USER fixture through the Admin API.");
  279 |     }
  280 |   });
  281 | 
  282 |   test.afterAll(async () => {
  283 |     if (adminPage) {
  284 |       const failures: string[] = [];
  285 |       for (const user of fixtureUsers) {
  286 |         try {
  287 |           const response = await adminPage.request.delete(`/api/admin/users/${user.id}`, {
  288 |             data: { emailConfirmation: user.email, reason: "Sprint-04 QA fixture cleanup" },
  289 |           });
  290 |           if (![200, 202, 404].includes(response.status())) {
  291 |             failures.push(`${user.email}: HTTP ${response.status()} ${await response.text()}`);
  292 |           }
  293 |         } catch (error) {
  294 |           failures.push(`${user.email}: ${String(error)}`);
  295 |         }
  296 |       }
  297 |       try {
  298 |         await removeNewFixtureUploadDirectories();
  299 |       } catch (error) {
  300 |         failures.push(`QA upload fixture cleanup: ${String(error)}`);
  301 |       }
  302 |       await adminContext?.close();
  303 |       if (failures.length) throw new Error(`QA fixture cleanup needs attention:\n${failures.join("\n")}`);
  304 |     }
  305 |   });
  306 | 
  307 |   test("S04-RBAC-01/02/03: Guest and USER cannot reach admin pages or APIs", async ({ browser }) => {
  308 |     const guestContext = await browser.newContext({ baseURL });
  309 |     const guest = await guestContext.newPage();
  310 |     const requestedPath = "/admin/users?search=qa";
  311 |     await guest.goto(requestedPath);
  312 |     const guestUrl = new URL(guest.url());
  313 |     expect(guestUrl.pathname).toBe("/login");
  314 |     expect(guestUrl.searchParams.get("redirect")).toBe(requestedPath);
  315 |     const guestApi = await guest.request.get("/api/admin/users");
  316 |     expect(guestApi.status()).toBe(401);
> 317 |     expect((await guestApi.json()).error).toBe("UNAUTHORIZED");
      |                                           ^ Error: expect(received).toBe(expected) // Object.is equality
  318 |     await guestContext.close();
  319 | 
  320 |     const userContext = await browser.newContext({ baseURL });
  321 |     const userPage = await userContext.newPage();
  322 |     await login(userPage, fixtureUsers[0].email, userPassword);
  323 |     await userPage.goto("/admin/users");
  324 |     await userPage.waitForURL(url => url.pathname === "/home", { timeout: 15_000 });
  325 |     await expect(userPage.getByRole("heading", { name: /Quản lý tài khoản/i })).toHaveCount(0);
  326 |     const userApi = await userPage.request.get("/api/admin/users");
  327 |     expect(userApi.status()).toBe(403);
  328 |     expect((await userApi.json()).error).toBe("FORBIDDEN");
  329 |     await userContext.close();
  330 |   });
  331 | 
  332 |   test("S04-USR-01..08: Account list, filters, pagination, search and detail drawer", async () => {
  333 |     const page = adminPage!;
  334 |     await page.setViewportSize({ width: 1440, height: 900 });
  335 |     await page.goto("/admin/users");
  336 | 
  337 |     const firstPage = await adminUsers(page, "?page=1&pageSize=10");
  338 |     expect(firstPage.pagination.page).toBe(1);
  339 |     expect(firstPage.pagination.pageSize).toBe(10);
  340 |     expect(firstPage.pagination.totalItems).toBeGreaterThanOrEqual(12);
  341 |     expect(firstPage.items.length).toBeLessThanOrEqual(10);
  342 |     expect(firstPage.items[0]).toEqual(expect.objectContaining({ id: expect.any(String), email: expect.any(String), appRole: expect.any(String), accountStatus: expect.any(String) }));
  343 |     for (const key of ["password", "passwordHash", "token", "sessionToken"]) expect(JSON.stringify(firstPage)).not.toContain(key);
  344 | 
  345 |     const search = page.getByPlaceholder("Tìm theo tên hoặc email...");
  346 |     await search.fill(`Nguyen Hoang QA ${runId}`);
  347 |     await expect(page.getByText(fixtureUsers[0].email)).toBeVisible();
  348 |     await expect(page).toHaveURL(new RegExp(`search=${runId}`));
  349 | 
  350 |     const status = page.getByLabel("Trạng thái", { exact: true });
  351 |     await status.selectOption("ACTIVE");
  352 |     const role = page.getByLabel("Vai trò", { exact: true });
  353 |     await role.selectOption("USER");
  354 |     await expect(page).toHaveURL(/status=ACTIVE/);
  355 |     await expect(page).toHaveURL(/role=USER/);
  356 | 
  357 |     await search.fill(`no-match-${runId}`);
  358 |     await expect(page.getByText("Không tìm thấy tài khoản người dùng nào phù hợp")).toBeVisible();
  359 |     await page.getByRole("button", { name: /Xóa bộ lọc/i }).click();
  360 | 
  361 |     await search.fill(`qa-sprint04-${runId}`);
  362 |     await expect(page.getByText(fixtureUsers[0].email)).toBeVisible();
  363 |     const userRow = page.getByRole("row").filter({ hasText: fixtureUsers[0].email });
  364 |     await userRow.getByRole("button").last().click();
  365 |     await page.getByRole("menuitem", { name: /Xem chi tiết/i }).click();
  366 |     const drawer = page.getByRole("dialog");
  367 |     await expect(drawer).toBeVisible();
  368 |     await expect(drawer.getByText(fixtureUsers[0].email)).toBeVisible();
  369 |     await page.keyboard.press("Escape");
  370 |     await expect(drawer).toBeHidden();
  371 | 
  372 |     await page.goto(`/admin/users?search=qa-sprint04-${runId}&status=ALL&role=USER&page=1`);
  373 |     const next = page.getByRole("button", { name: /Trang sau|Sau/i });
  374 |     await expect(next).toBeEnabled();
  375 |     await next.click();
  376 |     await expect(page).toHaveURL(/page=2/);
  377 |     await expect(page).toHaveURL(/search=qa-sprint04/);
  378 |     await expect(page).toHaveURL(/role=USER/);
  379 |     await page.screenshot({ path: `tests/qa/artifacts/sprint04-users-desktop-${runId}.png` });
  380 |   });
  381 | 
  382 |   test("S04-USR-09..11: Lock/unlock revokes sessions and self-action is blocked", async ({ browser }) => {
  383 |     const page = adminPage!;
  384 |     const target = fixtureUsers[0];
  385 |     const userContext = await browser.newContext({ baseURL });
  386 |     const userPage = await userContext.newPage();
  387 |     await login(userPage, target.email, userPassword);
  388 | 
  389 |     const disabled = await page.request.patch(`/api/admin/users/${target.id}/status`, { data: { status: "DISABLED" } });
  390 |     expect(disabled.status()).toBe(200);
  391 |     expect((await disabled.json()).accountStatus).toBe("DISABLED");
  392 |     await userPage.goto("/home");
  393 |     await userPage.waitForURL(url => url.pathname === "/login", { timeout: 15_000 });
  394 | 
  395 |     const enabled = await page.request.patch(`/api/admin/users/${target.id}/status`, { data: { status: "ACTIVE" } });
  396 |     expect(enabled.status()).toBe(200);
  397 |     expect((await enabled.json()).accountStatus).toBe("ACTIVE");
  398 |     await expect(userPage).toHaveURL(/\/login/);
  399 |     await userContext.close();
  400 | 
  401 |     const list = await adminUsers(page, "?page=1&pageSize=10");
  402 |     const selfGuard = await page.request.patch(`/api/admin/users/${list.currentAdminId}/status`, { data: { status: "DISABLED" } });
  403 |     expect(selfGuard.status()).toBe(400);
  404 |     expect((await selfGuard.json()).error).toBe("SELF_ACTION_NOT_ALLOWED");
  405 |     await page.goto(`/admin/users?search=${encodeURIComponent(adminEmail)}`);
  406 |     const selfRow = page.getByRole("row").filter({ hasText: adminEmail });
  407 |     await selfRow.getByRole("button").last().click();
  408 |     await expect(page.getByRole("menuitem", { name: /Khóa tài khoản/i })).toBeDisabled();
  409 |     await expect(page.getByRole("menuitem", { name: /Xóa tài khoản/i })).toBeDisabled();
  410 |     const selfDelete = await page.request.delete(`/api/admin/users/${list.currentAdminId}`, {
  411 |       data: { emailConfirmation: adminEmail },
  412 |     });
  413 |     expect(selfDelete.status()).toBe(400);
  414 |     expect((await selfDelete.json()).error).toBe("SELF_ACTION_NOT_ALLOWED");
  415 |   });
  416 | 
  417 |   test("S04-USR-12: Concurrent admin locks cannot leave zero active admins", async ({ browser }) => {
```