# BÁO CÁO NGHIỆM THU E2E — MODULE TƯƠNG TÁC (NHA-36)

- **Môi trường**: http://localhost:3000 (standalone, `/api/health` = 200 OK)
- **Bộ test**: `tests/qa/interactions.spec.ts` — 14 test blocks
- **Config**: `tests/qa/playwright.interactions.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.interactions.config.ts`
- **Kết quả lượt 1** (build trước fix): 12/13 PASS — 1 FAIL = bug Critical sản phẩm (đã báo, đã fix).
- **Kết quả lượt 2** (build hiện tại, sau fix + Icon Picker): **14/14 PASS (100%)** — 30.9s, không có `pageerror`.
- **Trạng thái nghiệm thu module**: **PASS** cho phạm vi đã tự động hóa; độ phủ ma trận 19/32 case (~59%) — xem Phụ lục A của `TEST-MATRIX-INTERACTIONS.md`.

## 1. Làm rõ "lỗi font/encoding" (KHÔNG phải nguyên nhân của lượt 1)

- `file tests/qa/interactions.spec.ts` → `UTF-8 text`; các chuỗi `Mật khẩu`, `Đăng nhập`, `Tương tác` đúng dấu, không có `?`.
- Nguyên nhân thật: trang `/interactions` **crash runtime** khi bấm tab "Gắn với Sự kiện/Dịp lễ" → error boundary "This page couldn't load" → drawer unmount → locator không resolve → test treo tới timeout 120s.
- Console: `TypeError: c.map is not a function`.

## 2. BUG NHA-36-INT-01 — Crash trang khi chọn chế độ "Gắn với Sự kiện/Dịp lễ" (ĐÃ FIX & VERIFY)

| Trường | Nội dung |
| --- | --- |
| **Severity** | Critical (chặn luồng tạo tương tác gắn sự kiện, AC-04.1 fail) |
| **Component** | `src/app/(app)/interactions/page.tsx`, `loadMeta()` |
| **Steps** | 1. Đăng nhập `feedback-user@example.test`. 2. `/interactions`. 3. "Thêm tương tác". 4. Tab "Gắn với Sự kiện/Dịp lễ". |
| **Actual (lượt 1)** | Trang crash "This page couldn't load" + `TypeError: c.map is not a function`. |
| **Expected** | Drawer giữ nguyên, hiện ô chọn sự kiện hoặc "Chưa có sự kiện nào", không page error. |
| **Root cause** | `GET /api/events` trả `{ events: [...] }` (`src/app/api/events/route.ts:20`) nhưng code đọc `setEvents(eData.items \|\| eData \|\| [])` → gán object vào state `EventModel[]` → `events.map` ném lỗi. |
| **Fix dev** | `interactions/page.tsx:341` dùng `setEvents(list)` với guard `Array.isArray`. |
| **Regression test** | TC-INT-19 [AC-05.2]: bắt `pageerror`, fail-fast ≤ 6s, assert drawer còn mở + Zero-CLS ≤ 8px. **PASS**. |

## 3. Kết quả 14 test (ID bám ma trận `TEST-MATRIX-INTERACTIONS.md`)

| Test ID (spec) | Case ma trận | Nội dung | Kết quả |
| --- | --- | --- | --- |
| TC-INT-01 | AC-01.1 | Tab "Tương tác" dưới Dashboard, trên Người thương | PASS |
| TC-INT-02 | AC-01.2 | Điều hướng `/interactions`, active `aria-current="page"` | PASS |
| TC-INT-03 | AC-01.3 | Mobile dock có link "Tương tác" | PASS |
| TC-INT-05 | AC-02.2 | Heading "Nhật Ký Tương Tác", card + hover elevation (`hover:-translate-y-0.5 hover:shadow-md`) | PASS (6 card) |
| TC-INT-08 / 09 | AC-07.1 / 07.2 | Search debounce 300ms + filter bar | PASS |
| TC-INT-11 / 12 / 20 | AC-03.1 / 03.2 / 05.4 | Drawer, combobox người liên quan, counter `/2000` | PASS |
| **TC-INT-19** | AC-05.2 | Switch "Tự do" ↔ "Gắn sự kiện", Zero CLS, không crash | **PASS (regression bug NHA-36-INT-01)** |
| TC-INT-14 / 21 | AC-03.4 / 05.5 | "Vui lòng chọn ít nhất một người thân liên quan." + "Thời điểm tương tác không thể ở tương lai." | PASS |
| TC-INT-23 / 24 | AC-06.1 / 06.2 | Modal "Quản lý kiểu tương tác", load starter types | PASS (16 kiểu) |
| TC-INT-25 | AC-06.3 | Thêm kiểu mới hiển thị ngay | PASS |
| **TC-INT-33 (mới)** | AC-06.4 + feature mới | **Icon Picker Popover**: lưới 6 cột **31 icon**, ô vuông 36px, header "Lưới chọn biểu tượng", footer "Bấm 1 click để chọn", chọn 1 click → đóng popover + trigger hiện "Cake", "Bỏ chọn icon" reset về mặc định, tạo kiểu kèm icon lưu OK, mobile 390px popover nằm trong viewport (x 41→349) | PASS |
| TC-INT-27 | AC-06.5 | Safe Delete Guard: `DELETE` khi đang dùng → **409** `TYPE_IN_USE`, `usedInteractionsCount: 5` | PASS |
| TC-INT-29 | AC-09.1 | Quick Note Dashboard load kiểu tương tác động | PASS |
| TC-INT-30 | AC-09.2 | Note từ Dashboard hiện ngay trên timeline `/interactions` | PASS |

## 4. Thay đổi phía test (không sửa code tính năng)

1. `loginAsUser` dùng selector bền vững: `input[type="email"]`, `input[type="password"]`, `getByRole('button', { name: /(đăng nhập|dang nhap|login|sign in)/i })`.
2. Sidebar: `aside nav a[href*='/interactions']` + regex `/(tương tác|tuong tac)/`.
3. Nút CTA: `getByRole('button', { name: /(thêm tương tác|them tuong tac|thêm mới)/i })`.
4. Mode tabs: `dialog.locator(".bg-stone-100.p-1 button")` + `toHaveCount(2)`.
5. TC-INT-19: bắt `pageerror`, timeout cục bộ 5-10s → fail nhanh, in rõ bug.
6. **Đồng bộ ID test ↔ ma trận** (trước đây lệch: spec 08 là mode-switch, ma trận 08 là search) — đã đổi tên toàn bộ test theo mã case ma trận + thêm cột `[AC-xx]`; bổ sung Phụ lục A vào `TEST-MATRIX-INTERACTIONS.md`.

## 5. Bằng chứng (`memoha/tests/qa/artifacts/`)

- `desktop-sidebar-interactions.png`, `mobile-interactions-dock.png`
- `interactions-list-cards.png`
- `drawer-add-interaction-multirelative.png`
- `modal-manage-interaction-types.png`
- `icon-picker-grid-desktop.png` (lưới 31 icon, label "Icon (Tùy chọn)")
- `icon-picker-grid-mobile.png` (390x844, popover không tràn)
- `quick-note-unification.png`
- `bug-int08-event-mode-page-crash.png` (màn hình crash lượt 1)

## 6. Kết luận

- **ĐẠT (PASS)** trên build hiện tại cho 14/14 test tự động, gồm fix crash Critical và Icon Picker dạng lưới.
- **Tồn đọng (không phải bug)**: 13 case trong ma trận chưa được tự động hóa — TC-INT-04, 06, 07, 10, 13, 15, 17, 22, 26 (phần sửa tên+icon), 28, 31, 32. Cần bổ sung nếu muốn sign-off phủ 32/32.
- Dữ liệu test: tài khoản QA tích lũy kiểu tương tác do TC-INT-25/TC-INT-33 tạo ("Danh sách kiểu hiện tại (16)") — nên dọn định kỳ.
