# QA REPORT — EVT-06: Tối ưu màn Sự kiện & quản lý loại dịp

- **Ticket**: `TASK-EVENTS-UX-TYPES` (EVT-06-QA)
- **Ngày chạy**: 02/11/2026 11:00–11:40 (giờ Việt Nam)
- **Owner**: QA/Tester — không sửa implementation, không reset/commit/push, không đọc/in secret
- **Kết luận**: **PASS — sign-off trong phạm vi QA local.** 30 AC trong spec (ticket ghi 27): **30 PASS / 0 FAIL**. Retest: **33/33 test** trên `next dev` + QA mail stub (đủ AC-09.2) và **32/32 test** trên production build `GE_FZHdh9EM8uBxZkDY7C` (loại AC-09.2 vì test yêu cầu non-production). 0 Critical/High/Medium mở; EVT6-D-01/02/03 đã đóng.

## 1. Migration & ledger (đối chiếu TRƯỚC khi áp dụng)

| Kiểm tra | Kết quả |
|---|---|
| `schema_migrations` trước migration | 001–012; checksum 001–012 khớp file → **không drift** |
| V013 | `NOT-APPLIED` (đúng trạng thái chờ) |
| Hành động | **Không sửa ledger/checksum/migration đã apply.** Chạy `npm run db:migrate` (local/dev DB, có thể khôi phục) → "Database migrations complete" |
| Sau migration | applied 001–013; **drift: none**; có `UserEventTypes`, `SchedulesEvents.event_type_id`, `UserReminderOffsets`, `SystemMailSender`, proc `SyncReminderDeliveriesV2` |

## 2. Môi trường & lệnh

| Hạng mục | Giá trị |
|---|---|
| DB | SQL Server local; CRM/AUTH/MIGRATION/TEST/WORKER URL đều có (kiểm bằng boolean, không đọc file `.env`) |
| `MAIL_SENDER_ENCRYPTION_KEY` | Lần đầu **KHÔNG có** → Gmail save/test fail-closed 503. Retest: key ephemeral in-memory + `MAIL_SENDER_QA_TRANSPORT=stub` (không ghi/in key, không gửi mail thật) |
| Server | Production: `npm run build` → `node .next/standalone/server.js` (BUILD_ID `GE_FZHdh9EM8uBxZkDY7C`). AC-09.2: `next dev` + QA mail stub (test yêu cầu `NODE_ENV != production`) |
| Test | `tests/qa/events-ux-types.spec.ts` — **33 test** (30 AC + AC-09.1b + AC-09.3b2 + AC-09.3b) |
| Kết quả | Dev + stub: **33/33 PASS** (`evt6-fix-full.log`, 49,3 s). Production: **32/32 PASS** (`evt6-fix-prod-suite.log`, 48,3 s; loại AC-09.2) |
| Regression EVT-05 | **39/39 PASS** (`evt6-fix-regression.log`, 1,2 phút) |
| Typecheck / build | `npx tsc --noEmit` exit 0; `npm run build` exit 0 (`evt6-fix-tsc.log`, `evt6-fix-build2.log`) |

```powershell
# Production build + full suite trừ AC-09.2 (test yêu cầu non-production)
npm run build
node --env-file-if-exists=.env.local .next/standalone/server.js
$env:PERF_BASE_URL='http://localhost:3000'
npx playwright test --config tests/qa/playwright.qa.config.ts events-ux-types --grep-invert "AC-09.2" --reporter=line

# Dev + QA mail stub cho AC-09.2 (key ephemeral, không in/không lưu)
$env:MAIL_SENDER_QA_TRANSPORT='stub'
npm run dev
npx playwright test --config tests/qa/playwright.qa.config.ts events-ux-types --reporter=line
npx playwright test --config tests/qa/playwright.qa.config.ts events-nav-gifts --reporter=line
```

## 3. Kết quả AC (30 scenario)

| Nhóm | AC PASS | AC FAIL |
|---|---|---|
| US-01 banner & toggle | AC-01.1, AC-01.2 | — |
| US-02/03 card & motion | AC-02.1, AC-02.2, AC-03.1, AC-03.2 | — |
| US-04 drawer | AC-04.1, AC-04.2, AC-04.3 | — |
| US-05 form | AC-05.1, AC-05.2, AC-05.3 | — |
| US-06 loại dịp CRUD | AC-06.1…06.7 | — |
| US-07 nav | AC-07.1, AC-07.2 | — |
| US-08 tài khoản | AC-08.1…08.4 | — |
| US-09 Gmail & mốc nhắc | AC-09.1, AC-09.2, AC-09.3, AC-09.4 | — |
| US-10 bố cục | AC-10.1 | — |

Chi tiết PASS có kiểm chứng runtime: banner `.event-reminders` = 0 và không còn nút toggle trên `/events`; toggle `/settings` gọi `POST /api/settings/privacy`; card `border-radius ≥16px`, `transition 300ms`, hover `translateY(-4px)` + shadow; reduced-motion tắt hover lift; drawer từ phải + `backdrop-filter: blur`; `/events/new` trực tiếp; floating label; accordion ONE_TIME/LUNAR; tag `+`→`✓`; CRUD loại dịp (201/409/204/409 EVENT_TYPE_IN_USE, nhãn sự kiện đổi theo tên mới, tenant 404); sidebar/dock order + Cài đặt + không tràn 375px; 4 phân khu settings; profile name save/hủy/validate; mốc nhắc 1–90 + chặn 0/-5/120/trùng; Gmail API/HTML **không lộ** `appPassword`/ciphertext/nonce/key và user thường nhận 401/403.

**Retest 02/11 (sau fix):** AC-04.2 PASS (Esc, nút X, backdrop đều trả focus về nút "+ Thêm sự kiện"); AC-09.1 PASS (nhãn literal "Địa chỉ email gửi"; admin save 200, test mail 200 qua stub; user thường 401/403); AC-09.3 PASS (PENDING đúng 30/7/1 kể cả idempotency; kiểm thêm SENT/PROCESSING preservation — xem mục 7).

## 4. Defect & blocker

| ID | Severity | AC | Repro | Expected | Actual |
|---|---|---|---|---|---|
| **EVT6-D-01** | **Medium** | AC-09.3 | Seed event 20 ngày tới với mốc 14/7/1 → `PUT /api/settings/reminders {offsetDays:[30,7,1]}` → đọc `ReminderDeliveries` qua proc `ManageReminderDeliveries GET` | Reminder rows được tính lại theo 30/7/1 | **CLOSED 02/11.** Trước fix: vẫn 14/7/1; chỉ lưu `UserReminderOffsets`, không resync event sắp tới (`evt6-run5.log`) |
| **EVT6-D-02** | **Medium** (a11y) | AC-04.2 | `/events` → bấm "+ Thêm sự kiện" → Esc | Drawer đóng, focus về nút "+ Thêm sự kiện" | **CLOSED 02/11.** Trước fix: drawer đóng nhưng `document.activeElement` không phải nút mở (focus restoration không chạy sau `router.back()`) |
| **EVT6-D-03** | Low | AC-09.1 | Admin mở `/settings` | Nhãn "Địa chỉ email gửi" | **CLOSED 02/11.** Trước fix: nhãn "Email gửi chung" |
| **BLOCKER-ENV** | — | AC-09.1 (save/test), AC-09.2 (precondition) | Admin nhập sender + app password → "Lưu cấu hình Gmail" | Lưu mã hoá AES-GCM và gửi test | **Đã gỡ trong phạm vi QA local**: key ephemeral in-memory + `MAIL_SENDER_QA_TRANSPORT=stub`; save 200, test mail 200, zero leak. Production vẫn cần cấu hình `MAIL_SENDER_ENCRYPTION_KEY` thật khi deploy — không phải lỗi code |

Quan sát Low: badge 5 loại mặc định hiển thị "Hệ thống cố định" (spec ghi "Mặc định"); nội dung vẫn đúng nghĩa.

## 5. Chưa thực thi / giới hạn

- Không gửi Gmail thật: dùng `MAIL_SENDER_QA_TRANSPORT=stub` (`nodemailer` `jsonTransport`) + key ephemeral in-memory; không kiểm SMTP Gmail thật, không có Mailpit.
- Không có baseline pixel-diff với ảnh/design; đối chiếu bằng computed style, cấu trúc DOM, text và viewport 1185/375.
- Không chạy worker nền thật; đã kiểm directly `ReminderDeliveries` (PENDING/SENT/PROCESSING) sau PUT qua worker identity.
- Không kiểm role CATALOG_ADMIN ngoài phạm vi settings (catalog/admin routes).
- AC-09.2 chỉ chạy trên dev + QA stub vì test yêu cầu `NODE_ENV != production`; production suite chạy 32 test còn lại.

## 6. Sign-off

- **SIGN-OFF EVT-06: ĐẠT** trong phạm vi QA local: **30/30 AC PASS**, **33/33 test** (dev + stub), **32/32 test** (production build `GE_FZHdh9EM8uBxZkDY7C`, loại AC-09.2), **EVT-05 regression 39/39**, `tsc --noEmit` + `npm run build` exit 0.
- **0 Critical/High/Medium mở.** EVT6-D-01 (reminder resync), EVT6-D-02 (focus restoration), EVT6-D-03 (nhãn) đã CLOSED sau retest.
- Điều kiện deploy production: cấu hình `MAIL_SENDER_ENCRYPTION_KEY` thật; nếu thiếu, save/test Gmail fail-closed 503 (hành vi đúng, không phải defect).
- Quan sát Low còn lại (không chặn AC): badge 5 loại mặc định ghi "Hệ thống cố định" thay vì "Mặc định".

## 7. Retest sau fix (02/11/2026 11:30–11:40)

| Hạng mục | Kết quả | Evidence |
|---|---|---|
| Build production | `npm run build` exit 0; BUILD_ID `GE_FZHdh9EM8uBxZkDY7C`; standalone cùng BUILD_ID | `evt6-fix-build2.log` |
| Full suite production (trừ AC-09.2) | **32/32 PASS**, 48,3 s | `evt6-fix-prod-suite.log` |
| Full suite dev + QA mail stub | **33/33 PASS**, 49,3 s (gồm AC-09.2 save 200/test mail 200) | `evt6-fix-full.log` |
| Focused mail seam (dev) | AC-09.1, AC-09.2, AC-09.1b **3/3 PASS**; `putStatus=200`, `testStatus=200`, `lastTestSucceeded=true`, `recipientDomain=example.test`, `qaTransport=stub` | `evt6-mail-focused.log` |
| Focused fix (dev) | AC-04.2, AC-09.1, AC-09.1b, AC-09.2, AC-09.3b **PASS**; AC-09.3b2 PASS sau khi sửa fixture (log đầu fail vì runtime không có quyền SELECT, không phải lỗi sản phẩm) | `evt6-fix-focused-fixes2.log` (5 PASS + 1 fixture fail); `evt6-focused-b2.log` (1/1) |
| EVT-05 regression | **39/39 PASS**, 1,2 phút | `evt6-fix-regression.log` |
| Typecheck | `npx tsc --noEmit` exit 0 | `evt6-fix-tsc.log` |

**AC-04.2:** Esc đóng drawer → `+ Thêm sự kiện` focused; mở lại, bấm nút X → focus về nút mở; mở lại, click backdrop → focus về nút mở. PASS trên production build.

**AC-09.1:** admin thấy đúng literal `Địa chỉ email gửi`, `Tên người gửi`, `Mật khẩu ứng dụng Gmail`, nút `Lưu cấu hình Gmail` + `Gửi email thử nghiệm`; user thường chỉ thấy trạng thái, API trả 401/403. Save (PUT) 200, test mail 200 với stub; response/HTML không chứa app password, ciphertext, nonce hay key.

**Chứng minh QA stub không gửi ra ngoài:** ca AC-09.2 dùng app password giả `abcd efgh ijkl mnop`, sender `sender@example.test`, người nhận Admin miền `.test`; nếu đi Gmail thật thì xác thực sẽ fail, nhưng PUT và test mail đều trả **200**, `lastTestSucceeded=true`. Trong `src/server/mail/system-sender.ts`, khi `NODE_ENV != production` và `MAIL_SENDER_QA_TRANSPORT=stub`, transport là `nodemailer.createTransport({ jsonTransport: true })` — không mở kết nối SMTP/Gmail; nếu không phải stub và recipient `.test` thì code ném `MAIL_TEST_SINK_NOT_ENABLED`. Không dùng Gmail thật.

**AC-09.3b / AC-09.3b2:** test Dev (+40 ngày, bật reminder, PUT 2 lần) trả PENDING `[30,7,1]`, due_at không null, không nhân bản. QA thêm ca độc lập `AC-09.3b2` trên event sạch +40 ngày: đánh dấu offset 7 = `SENT` và offset 1 = `PROCESSING` qua worker identity, PUT `[30,14]` → còn đúng `30 PENDING, 14 PENDING, 7 SENT, 1 PROCESSING`; `reminder_id`, `sent_at_utc`, `lease_until` được bảo toàn; PUT lần 2 không tạo thêm row. Không dùng quyền runtime để đọc/ghi trực tiếp bảng (V008 đã revoke), dùng `WORKER_DATABASE_URL` chỉ trong fixture test.

**Migration/ledger:** V013 đã applied từ lượt trước; retest **không sửa** ledger/checksum/migration, không DDL tay. Không sửa implementation; chỉ thêm test AC-09.3b2 và cập nhật report/trace/README.
