# QA REPORT — EVT-04: Sự kiện/dịp lễ sau Home & Người Thương

- **Ticket**: `TASK-EVENTS-NAV-GIFTS-CHECK` (EVT-04), phụ thuộc EVT-01/02/03, HOME-04, RELGRP-04
- **Ngày chạy**: 01/11/2026 23:40–00:05 (giờ Việt Nam)
- **Owner**: QA/Tester
- **Kết luận**: **FAIL — chưa sign-off EVT-04.** 16 luồng kiểm thử: **10 PASS / 6 FAIL**; 3 defect High mở (thiếu tab điều hướng, thiếu liên kết quà–sự kiện ở dữ liệu, màn sự kiện không hiển thị quà).
- **Không sửa implementation, không reset/commit/push.** Dữ liệu test là user QA riêng (`evt-qa-*@example.test`), xóa sau khi chạy.

---

## 1. Môi trường & cách chạy lại

| Hạng mục | Giá trị |
|---|---|
| Source | `D:\Project_hoangdn\memoha`, worktree hiện tại |
| Server | `npm run dev` tại `http://localhost:3000` (khởi động riêng, chạy Playwright với `PERF_BASE_URL`) |
| DB | SQL Server local; V011 đã áp dụng; RLS `TenantPolicy` bật |
| Test file | `tests/qa/events-nav-gifts.spec.ts` (16 test, `workers: 1`) |
| Config | `tests/qa/playwright.qa.config.ts` (`testMatch` đã thêm `events-nav-gifts`) |
| Kết quả | `tests/qa/artifacts/evt-part1.log` — **10 PASS / 6 FAIL / 0 SKIP**, 1,8 phút |
| Log phụ | `artifacts/events-nav-gifts-run.log`, `-final2/-final3/-final4.log` (các vòng trước, gồm lần dev server bị ngắt giữa run) |

```powershell
# Terminal 1
npm run dev
# Terminal 2
$env:PERF_BASE_URL='http://localhost:3000'
npx playwright test --config tests/qa/playwright.qa.config.ts events-nav-gifts --reporter=line
npx tsc --noEmit   # exit 0
```

> Ghi chú môi trường: khi để Playwright tự quản `webServer`, `next dev` đã chết giữa suite 2 lần (`connect ECONNREFUSED ::1:3000`, lần đó 13–14 test “did not run”). Chạy với server khởi động riêng + `PERF_BASE_URL` cho kết quả ổn định. Đây là vấn đề harness/môi trường, không phải lỗi sản phẩm.

### Fixture dữ liệu (user QA-A)

| Thực thể | Giá trị |
|---|---|
| Người thân | `Ba` (Gia đình), `Linh` (Bạn thân) |
| Sự kiện 1 | `Sinh nhật Ba` — BIRTHDAY, hằng năm dương 18/11, participant **Ba**, có 1 nhắc `PENDING` (offset 7) |
| Sự kiện 2 | `Kỷ niệm 5 năm` — ANNIVERSARY, một lần 20/12/2026, participant **Ba + Linh** |
| Quà | `Khăn len` (Ba, IDEA, dịp “Sinh nhật”), `Sách hay` (Linh, ORDERED, dịp “Kỷ niệm”) — **cả hai không có eventId** vì schema không có cột |
| User B | `Bình` + sự kiện `Sinh nhật Bình` + quà `Tai nghe` (kiểm tenant) |
| User Empty | `An`, không có sự kiện |

---

## 2. Kết quả từng luồng

| ID | Luồng | Kết quả | Ghi chú / bằng chứng |
|---|---|---|---|
| `NAV-01` | Desktop: sidebar có tab **Sự kiện** trỏ `/events` | **FAIL** | Sidebar hiện `["Góc Bình Yên","Người Thương","Ký Ức","Quà Tặng","Cài đặt"]` — không có Sự kiện (log `NAV-01 sidebar labels`) |
| `NAV-02` | Mobile 375px: dock có tab Sự kiện, vẫn tới được Cài đặt | **FAIL** | Dock hiện `["Góc Bình Yên","Người Thương","Ký Ức","Quà Tặng"]` — thiếu cả Sự kiện và Cài đặt (`mobileNavItems = navItems.slice(0,4)`) |
| `NAV-03` | Home có lối vào danh sách sự kiện | **PASS** | “Xem tất cả sự kiện” → `/events`, trang hiện H1 “Dịp quan trọng & Sự kiện” |
| `NAV-04` | Người Thương có lối vào sự kiện của người thân | **FAIL** | `a[href^="/events"]` trên `/relationships` = **0** |
| `EVT-UI-01` | `/events` hiển thị tiêu đề, loại, “Lần tới”, người tham gia, số mốc nhắc | **PASS** | 2 thẻ; `Sinh nhật Ba` có “Người liên quan: Ba”, `Kỷ niệm 5 năm` có link Linh; “1 mốc nhắc đang chờ” |
| `EVT-UI-02` | Mỗi sự kiện hiển thị quà liên kết: tên quà, người nhận, dịp, trạng thái; trạng thái “chưa có quà” | **FAIL** | Không có khối quà nào trong thẻ sự kiện: không thấy “Khăn len”/“Sách hay”, không có dịp/trạng thái quà |
| `EVT-UI-03` | Privacy Shield: mờ tiêu đề + tên người tham gia, giữ rõ ngày/loại | **PASS** | `h3.memoha-sensitive` và span participant có `filter: blur`; “Lần tới:”, `.occasion-kind` không mờ |
| `EVT-UI-04` | Empty state khi chưa có sự kiện | **PASS** | “Chưa có sự kiện nào” + link “Tạo sự kiện đầu tiên” → `/events/new` |
| `EVT-UI-05` | `/api/events` 500 → alert, không crash | **PASS** | `role="alert"` = “Không thể tải danh sách sự kiện.” |
| `EVT-UI-06` | Tạo sự kiện từ `/events/new` với `participantId` prefill | **PASS** | Từ `?participantId=<Linh>`: nút “Linh (Bạn thân) ✓” được chọn sẵn; lưu → `/events` có thẻ “Hẹn cà phê với Linh” + Linh |
| `EVT-REM-01` | Nhắc lịch + “Đánh dấu đã diễn ra” + toggle email | **PASS** | Hiện “1 mốc nhắc đang chờ”; hoàn thành → “Đã lưu vào dòng thời gian”; toggle đổi trạng thái |
| `EVT-API-01` | `POST /api/gifts` giữ `eventId`; `GET` trả `eventId`; DB có cột `event_id` | **FAIL** | `POST {…, eventId}` → **400** `{"message":"Dữ liệu quà tặng không hợp lệ."}`; `UserGifts` **không có cột `event_id`**; `GET /api/gifts` không trả `eventId` |
| `EVT-API-02` | Quà cũ chưa liên kết không bị gán vào sự kiện nào | **PASS** | 2 quà đều `eventId = null`; `/api/events` không trả `gifts` cho sự kiện nào |
| `EVT-LINK-01` | Home → `/gifts?eventId&relativeId`: prefill người nhận + scope theo sự kiện | **FAIL** | Prefill **PASS** (select = “Ba”), dropdown bị scope đúng còn placeholder + Ba; nhưng danh sách quà vẫn hiện **“Sách hay” của Linh** (ngoài sự kiện) vì quà không có `eventId` |
| `EVT-LINK-02` | Người Thương → “Xem ý tưởng quà” prefill đúng người nhận | **PASS** | Link `/gift-ideas?relativeId=<Linh>`; select `#gift-relative` chọn sẵn Linh |
| `EVT-SEC-01` | Tenant: B không thấy sự kiện/quà của A (và ngược lại) | **PASS** | A không thấy “Sinh nhật Bình”/“Tai nghe”; B chỉ thấy đúng 1 sự kiện + 1 quà của mình |

**Tổng: 16 luồng — 10 PASS / 6 FAIL.**

---

## 3. Defect log

| ID | Severity | Luồng | Steps to reproduce | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|
| **EVT-D-01** | **High** | EVT-API-01, EVT-LINK-01, EVT-UI-02 | 1) `POST /api/gifts` với `{relativeId, giftName, eventId}` 2) `GET /api/gifts` 3) Kiểm schema `dbo.UserGifts` | Lưu `eventId`; response/list trả `eventId`; có cột `event_id` (FK sự kiện) để biết “quà nào thuộc dịp nào” | **400** `Dữ liệu quà tặng không hợp lệ.` (`saveGift` chỉ cho phép `relativeId, giftName, catalogItemId, targetOccasion, directProductUrl`); bảng `UserGifts` không có `event_id`; do đó scope quà theo sự kiện không thể đúng | `tests/qa/artifacts/evt-part1.log` (`EVT-API-01 POST status: 400 …`); `src/features/gifts/repository.ts:29`; `migrations/V009__gifts_catalog.sql:36-55` |
| **EVT-D-02** | **High** | NAV-01, NAV-02 | 1) Vào `/home` desktop 2) Xem sidebar 3) Vào `/home` ở 375px 4) Xem dock | Có tab “Sự kiện/dịp lễ” mở được `/events` trên cả hai | Sidebar/dock không có mục Sự kiện; chỉ vào được bằng URL trực tiếp | `src/components/app-shell.tsx:38-48` (`userNavItems` không có `/events`; `mobileNavItems = navItems.slice(0,4)`) |
| **EVT-D-03** | **High** | EVT-UI-02 | 1) Seed 2 sự kiện + 2 quà 2) Mở `/events` 3) Xem từng thẻ sự kiện | Mỗi thẻ hiện quà đã gắn: tên quà, người nhận, dịp, trạng thái; sự kiện không có quà hiện “chưa có quà” | Không có khối quà/người nhận/dịp/trạng thái nào trong thẻ sự kiện | `src/app/(app)/events/page.tsx:180-232` (chỉ render tiêu đề, loại, ngày, participant, nhắc lịch) |
| **EVT-D-04** | Medium | NAV-02 | 1) 375px 2) Mở `/home` 3) Xem dock | Dock còn đường tới Cài đặt sau khi thêm tab | Dock chỉ có 4 mục, **không có Cài đặt** (và không có menu thay thế trên mobile) | `app-shell.tsx:48`; log `NAV-02 dock labels` |
| **EVT-D-05** | Medium | NAV-04 | 1) Mở `/relationships` 2) Chọn một người thân 3) Tìm lối tới sự kiện/dịp của người đó | Có CTA/link tới danh sách hoặc tạo sự kiện cho người đang chọn (điều hướng hai chiều sự kiện ↔ người nhận) | Không có link `/events` nào trên màn Người Thương | `NAV-04 links to /events on /relationships: 0` |
| **EVT-D-06** | Low | EVT-LINK-01 (phụ) | 1) Mở `/gifts?eventId=<guid chữ thường>&relativeId=<guid chữ thường>` 2) Mở form | Prefill/scope nhận ID không phân biệt hoa–thường (UUID) | So sánh `===` chuỗi ID: URL chữ thường không khớp ID API (chữ hoa) → select trống, panel “Gắn với sự kiện” không nhận sự kiện | log vòng trước `events-nav-gifts-run2.log` (`EVT-LINK-01 recipient options`) |

### Ảnh hưởng tới HOME-05 (đã sign-off trước đó)

- AC-02.5/AC-02.6 của Home (CTA quà prefill/scope) trước đây được chứng minh bằng **mock `/api/gifts` có `eventId`**. Với API/dữ liệu thật, `eventId` không tồn tại → **scope quà theo sự kiện không hoạt động**. Đề nghị PM mở lại 2 AC này ở trạng thái “PASS có điều kiện (mock) — chờ EVT-03”, không thay đổi kết luận 38/38 AC còn lại.

---

## 4. Chưa thực thi (không đánh dấu PASS)

| Hạng mục | Lý do |
|---|---|
| Trace AC chính thức của Sự kiện (EVT-01) | `docs/specs` chưa có phần bổ sung spec Sự kiện (chỉ có Home & Relationship); test dùng ID `NAV/EVT-*` do QA đặt theo `TASK-EVENTS-NAV-GIFTS-CHECK.md` |
| Thiết kế tab desktop/mobile (EVT-02) | `docs/design` chưa có phần bổ sung; không có oracle vị trí tab nên NAV chỉ kiểm “có/không” |
| Gửi email nhắc thật end-to-end | Worker + Mailpit `127.0.0.1:8025` không chạy; chỉ kiểm trạng thái `PENDING` qua UI/API |
| Sửa/xóa sự kiện, đổi người tham gia sau khi tạo | UI hiện chỉ có tạo + “đánh dấu đã diễn ra”; không có AC/route để kiểm |
| Trạng thái quà theo sự kiện (IDEA→ORDERED→READY→GIVEN) trên màn sự kiện | Phụ thuộc EVT-D-01/EVT-D-03 |
| Gift recommendation theo nhóm/systemCode cho sự kiện | Phụ thuộc follow-up RELGRP (R-REG-03/04) |
| A11y/contrast cho tab mới, dock 5 mục | Chưa có tab để kiểm; sẽ chạy lại sau EVT-03 |
| Mobile dock tràn/che nội dung khi thêm mục thứ 5 | Chưa có mục thứ 5; cần kiểm sau EVT-03 |

---

## 5. Kết luận & đề xuất

- **EVT-04: FAIL** — không sign-off. Ba luồng cốt lõi của yêu cầu (“tab Sự kiện/dịp lễ”, “trong sự kiện thấy người được tặng quà/món quà/dịp”) **chưa đạt**; nguyên nhân gốc là EVT-01/02/03 chưa bàn giao (spec/design chưa có, dev chưa thêm nav và chưa có dữ liệu liên kết quà–sự kiện).
- Thứ tự đề xuất: (1) chốt EVT-01 spec + EVT-02 design; (2) Dev thêm cột `event_id`/contract quà–sự kiện + tab điều hướng (desktop + dock, giữ Cài đặt); (3) hiển thị quà trong thẻ sự kiện kèm trạng thái “chưa có quà”; (4) QA chạy lại `events-nav-gifts.spec.ts` và mở lại Home AC-02.5/02.6.
- Điều đã tốt và cần giữ: `/events` hiển thị đúng sự kiện/người tham gia/nhắc lịch, tạo sự kiện với prefill participant, Privacy Shield mờ đúng chỗ, empty/error state, tenant isolation, và prefill người nhận từ Home/Người Thương.
