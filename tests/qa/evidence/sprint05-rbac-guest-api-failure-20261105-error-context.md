# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: sprint04-admin-users-feedback.spec.ts >> Sprint-04 — Admin Users, Feedback & RBAC >> S04-RBAC-01/02/03: Guest and USER cannot reach admin pages or APIs
- Location: tests\qa\sprint04-admin-users-feedback.spec.ts:320:3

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
  230 |   test.describe.configure({ mode: "serial" });
  231 | 
  232 |   test.beforeAll(async ({ browser }: { browser: Browser }) => {
  233 |     await verifyQaDatabase();
  234 |     if (process.env.QA_ALLOW_SYNTHETIC_CONSENT !== "1") {
  235 |       throw new Error("Blocked before writes: user approval is required to record consent for synthetic QA fixtures.");
  236 |     }
  237 | 
  238 |     adminPassword = `S04-${randomUUID()}-Aa1!`;
  239 |     const adminPasswordHash = await hash(adminPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  240 |     const adminAuthPool = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  241 |     try {
  242 |       const updated = await adminAuthPool.request()
  243 |         .input("id", sql.NVarChar(36), adminId)
  244 |         .input("email", sql.NVarChar(255), adminEmail)
  245 |         .input("password", sql.NVarChar(sql.MAX), adminPasswordHash)
  246 |         .query(`
  247 |           UPDATE a SET password=@password,updatedAt=SYSUTCDATETIME()
  248 |           FROM dbo.account a JOIN dbo.[user] u ON u.id=a.userId
  249 |           WHERE u.id=@id AND u.email=@email AND a.providerId='credential';
  250 |         `);
  251 |       if (updated.rowsAffected[0] !== 1) throw new Error("Could not rotate the isolated Admin fixture credential.");
  252 |     } finally {
  253 |       await adminAuthPool.close();
  254 |     }
  255 | 
  256 |     adminContext = await browser.newContext({ baseURL, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  257 |     adminPage = await adminContext.newPage();
  258 |     await login(adminPage, adminEmail, adminPassword);
  259 | 
  260 |     const auth = await new sql.ConnectionPool(databaseConfig(process.env.AUTH_DATABASE_URL!)).connect();
  261 |     try {
  262 |       const passwordHash = await hash(userPassword, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  263 |       for (let i = 0; i < fixtureUsers.length; i++) {
  264 |         const user = fixtureUsers[i];
  265 |         await auth.request()
  266 |           .input("id", sql.NVarChar(36), user.id)
  267 |           .input("name", sql.NVarChar(255), user.name)
  268 |           .input("email", sql.NVarChar(255), user.email)
  269 |           .input("status", sql.VarChar(32), user.status)
  270 |           .input("role", sql.VarChar(32), user.role)
  271 |           .input("password", sql.NVarChar(sql.MAX), passwordHash)
  272 |           .query(`
  273 |             INSERT dbo.[user](id,name,email,emailVerified,createdAt,updatedAt,account_status,app_role)
  274 |             VALUES(@id,@name,@email,1,SYSUTCDATETIME(),SYSUTCDATETIME(),@status,@role);
  275 |             INSERT dbo.account(id,userId,accountId,providerId,password,createdAt,updatedAt)
  276 |             VALUES(NEWID(),@id,@id,'credential',@password,SYSUTCDATETIME(),SYSUTCDATETIME());
  277 |           `);
  278 |       }
  279 |     } finally {
  280 |       await auth.close();
  281 |     }
  282 | 
  283 |     for (const user of fixtureUsers) await grantSyntheticFixtureConsent(user.id, user.email, userPassword);
  284 | 
  285 |     // A disabled account must still complete the official consent flow first.
  286 |     const disabledFixture = fixtureUsers[1];
  287 |     const disabledResponse = await adminPage.request.patch(`/api/admin/users/${disabledFixture.id}/status`, {
  288 |       data: { status: "DISABLED" },
  289 |     });
  290 |     if (disabledResponse.status() !== 200 || (await disabledResponse.json()).accountStatus !== "DISABLED") {
  291 |       throw new Error("Could not disable the isolated USER fixture through the Admin API.");
  292 |     }
  293 |   });
  294 | 
  295 |   test.afterAll(async () => {
  296 |     if (adminPage) {
  297 |       const failures: string[] = [];
  298 |       for (const user of fixtureUsers) {
  299 |         try {
  300 |           const response = await adminPage.request.delete(`/api/admin/users/${user.id}`, {
  301 |             data: { emailConfirmation: user.email, reason: "Sprint-04 QA fixture cleanup" },
  302 |           });
  303 |           if (![200, 202, 404].includes(response.status())) {
  304 |             failures.push(`${user.email}: HTTP ${response.status()} ${await response.text()}`);
  305 |           }
  306 |         } catch (error) {
  307 |           failures.push(`${user.email}: ${String(error)}`);
  308 |         }
  309 |       }
  310 |       try {
  311 |         await removeNewFixtureUploadDirectories();
  312 |       } catch (error) {
  313 |         failures.push(`QA upload fixture cleanup: ${String(error)}`);
  314 |       }
  315 |       await adminContext?.close();
  316 |       if (failures.length) throw new Error(`QA fixture cleanup needs attention:\n${failures.join("\n")}`);
  317 |     }
  318 |   });
  319 | 
  320 |   test("S04-RBAC-01/02/03: Guest and USER cannot reach admin pages or APIs", async ({ browser }) => {
  321 |     const guestContext = await browser.newContext({ baseURL });
  322 |     const guest = await guestContext.newPage();
  323 |     const requestedPath = "/admin/users?search=qa";
  324 |     await guest.goto(requestedPath);
  325 |     const guestUrl = new URL(guest.url());
  326 |     expect(guestUrl.pathname).toBe("/login");
  327 |     expect(guestUrl.searchParams.get("redirect")).toBe(requestedPath);
  328 |     const guestApi = await guest.request.get("/api/admin/users");
  329 |     expect(guestApi.status()).toBe(401);
> 330 |     expect((await guestApi.json()).error).toBe("UNAUTHORIZED");
      |                                           ^ Error: expect(received).toBe(expected) // Object.is equality
  331 |     await guestContext.close();
  332 | 
  333 |     const userContext = await browser.newContext({ baseURL });
  334 |     const userPage = await userContext.newPage();
  335 |     await login(userPage, fixtureUsers[0].email, userPassword);
  336 |     await userPage.goto("/admin/users");
  337 |     await userPage.waitForURL(url => url.pathname === "/home", { timeout: 15_000 });
  338 |     await expect(userPage.getByRole("heading", { name: /Quản lý tài khoản/i })).toHaveCount(0);
  339 |     const userApi = await userPage.request.get("/api/admin/users");
  340 |     expect(userApi.status()).toBe(403);
  341 |     expect((await userApi.json()).error).toBe("FORBIDDEN");
  342 |     await userContext.close();
  343 |   });
  344 | 
  345 |   test("S04-USR-01..08: Account list, filters, pagination, search and detail drawer", async () => {
  346 |     const page = adminPage!;
  347 |     await page.setViewportSize({ width: 1440, height: 900 });
  348 |     await page.goto("/admin/users");
  349 | 
  350 |     const firstPage = await adminUsers(page, "?page=1&pageSize=10");
  351 |     expect(firstPage.pagination.page).toBe(1);
  352 |     expect(firstPage.pagination.pageSize).toBe(10);
  353 |     expect(firstPage.pagination.totalItems).toBeGreaterThanOrEqual(12);
  354 |     expect(firstPage.items.length).toBeLessThanOrEqual(10);
  355 |     expect(firstPage.items[0]).toEqual(expect.objectContaining({ id: expect.any(String), email: expect.any(String), appRole: expect.any(String), accountStatus: expect.any(String) }));
  356 |     for (const key of ["password", "passwordHash", "token", "sessionToken"]) expect(JSON.stringify(firstPage)).not.toContain(key);
  357 | 
  358 |     const search = page.getByPlaceholder("Tìm theo tên hoặc email...");
  359 |     await search.fill(`Nguyen Hoang QA ${runId}`);
  360 |     await expect(page.getByText(fixtureUsers[0].email)).toBeVisible();
  361 |     await expect(page).toHaveURL(new RegExp(`search=${runId}`));
  362 | 
  363 |     const status = page.getByLabel("Trạng thái", { exact: true });
  364 |     await status.selectOption("ACTIVE");
  365 |     const role = page.getByLabel("Vai trò", { exact: true });
  366 |     await role.selectOption("USER");
  367 |     await expect(page).toHaveURL(/status=ACTIVE/);
  368 |     await expect(page).toHaveURL(/role=USER/);
  369 | 
  370 |     await search.fill(`no-match-${runId}`);
  371 |     await expect(page.getByText("Không tìm thấy tài khoản người dùng nào phù hợp")).toBeVisible();
  372 |     await page.getByRole("button", { name: /Xóa bộ lọc/i }).click();
  373 | 
  374 |     await search.fill(`qa-sprint04-${runId}`);
  375 |     await expect(page.getByText(fixtureUsers[0].email)).toBeVisible();
  376 |     const userRow = page.getByRole("row").filter({ hasText: fixtureUsers[0].email });
  377 |     await userRow.getByRole("button").last().click();
  378 |     await page.getByRole("menuitem", { name: /Xem chi tiết/i }).click();
  379 |     const drawer = page.getByRole("dialog");
  380 |     await expect(drawer).toBeVisible();
  381 |     await expect(drawer.getByText(fixtureUsers[0].email)).toBeVisible();
  382 |     await page.keyboard.press("Escape");
  383 |     await expect(drawer).toBeHidden();
  384 | 
  385 |     await page.goto(`/admin/users?search=qa-sprint04-${runId}&status=ALL&role=USER&page=1`);
  386 |     const next = page.getByRole("button", { name: /Trang sau|Sau/i });
  387 |     await expect(next).toBeEnabled();
  388 |     await next.click();
  389 |     await expect(page).toHaveURL(/page=2/);
  390 |     await expect(page).toHaveURL(/search=qa-sprint04/);
  391 |     await expect(page).toHaveURL(/role=USER/);
  392 |     await page.screenshot({ path: `tests/qa/artifacts/sprint04-users-desktop-${runId}.png` });
  393 |   });
  394 | 
  395 |   test("S04-USR-09..11: Lock/unlock revokes sessions and self-action is blocked", async ({ browser }) => {
  396 |     const page = adminPage!;
  397 |     const target = fixtureUsers[0];
  398 |     const userContext = await browser.newContext({ baseURL });
  399 |     const userPage = await userContext.newPage();
  400 |     await login(userPage, target.email, userPassword);
  401 | 
  402 |     const disabled = await page.request.patch(`/api/admin/users/${target.id}/status`, { data: { status: "DISABLED" } });
  403 |     expect(disabled.status()).toBe(200);
  404 |     expect((await disabled.json()).accountStatus).toBe("DISABLED");
  405 |     await userPage.goto("/home");
  406 |     await userPage.waitForURL(url => url.pathname === "/login", { timeout: 15_000 });
  407 | 
  408 |     const enabled = await page.request.patch(`/api/admin/users/${target.id}/status`, { data: { status: "ACTIVE" } });
  409 |     expect(enabled.status()).toBe(200);
  410 |     expect((await enabled.json()).accountStatus).toBe("ACTIVE");
  411 |     await expect(userPage).toHaveURL(/\/login/);
  412 |     await userContext.close();
  413 | 
  414 |     const list = await adminUsers(page, "?page=1&pageSize=10");
  415 |     const selfGuard = await page.request.patch(`/api/admin/users/${list.currentAdminId}/status`, { data: { status: "DISABLED" } });
  416 |     expect(selfGuard.status()).toBe(400);
  417 |     expect((await selfGuard.json()).error).toBe("SELF_ACTION_NOT_ALLOWED");
  418 |     await page.goto(`/admin/users?search=${encodeURIComponent(adminEmail)}`);
  419 |     const selfRow = page.getByRole("row").filter({ hasText: adminEmail });
  420 |     await selfRow.getByRole("button").last().click();
  421 |     await expect(page.getByRole("menuitem", { name: /Khóa tài khoản/i })).toBeDisabled();
  422 |     await expect(page.getByRole("menuitem", { name: /Xóa tài khoản/i })).toBeDisabled();
  423 |     const selfDelete = await page.request.delete(`/api/admin/users/${list.currentAdminId}`, {
  424 |       data: { emailConfirmation: adminEmail },
  425 |     });
  426 |     expect(selfDelete.status()).toBe(400);
  427 |     expect((await selfDelete.json()).error).toBe("SELF_ACTION_NOT_ALLOWED");
  428 |   });
  429 | 
  430 |   test("S04-USR-12: Concurrent admin locks cannot leave zero active admins", async ({ browser }) => {
```