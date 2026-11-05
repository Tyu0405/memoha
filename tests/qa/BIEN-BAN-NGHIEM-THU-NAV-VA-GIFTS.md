# BIÊN BẢN NGHIỆM THU (SIGN-OFF) — 2 HẠNG MỤC: NHA-GIFT-01 RE-TEST & BỎ TAB "KÝ ỨC"

- **Ngày**: 2026-11-04
- **Người nghiệm thu**: QA/Tester (kiểm thử độc lập)
- **Môi trường**: `http://localhost:3000` (standalone), BUILD_ID **`-3voYplSzo4ZI7K8gD9OX`**, `/api/health` = 200, `/login` = 200
- **Tài khoản test**: `feedback-user@example.test`
- **Kết quả tổng**: **11/11 PASS** — cả 2 hạng mục ĐẠT, đủ điều kiện bàn giao.

| Hạng mục | Bộ test | Kết quả |
| --- | --- | --- |
| 1. NHA-GIFT-01 re-test (gifts drawer) | `tests/qa/playwright.gifts-drawer.config.ts` (6 case) | **6/6 PASS** (16.0s) |
| 2. Bỏ tab "Ký ức" khỏi điều hướng | `tests/qa/playwright.nav.config.ts` (5 case) | **5/5 PASS** (10.5s) |

---

## HẠNG MỤC 1 — NHA-GIFT-01 (ĐÃ ĐÓNG)

- `src/features/gifts/repository.ts`: **0** dòng lỗi còn mojibake (trước đó 16).
- 6 nhánh thông điệp lỗi trả về tiếng Việt UTF-8 đúng:

| Nhánh | Thông điệp thực tế |
| --- | --- |
| `POST /api/gifts` URL sai | Đường dẫn sản phẩm phải bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập. |
| `POST /api/gifts` URL > 2048 | Đường dẫn sản phẩm tối đa 2048 ký tự. |
| `POST /api/gifts` tên > 255 | Tên quà tối đa 255 ký tự, ghi chú tối đa 1000 ký tự; cần tên hoặc URL. |
| `POST /api/gifts` người nhận không tồn tại | Không tìm thấy người nhận. |
| `PATCH /api/gifts/<id>` trạng thái sai | Trạng thái quà không hợp lệ. |
| `DELETE /api/gift-items/<id>` không tồn tại | Không tìm thấy quà. |

Kèm theo (đã kiểm trong cùng suite): drawer không còn thẻ sponsor; upload ảnh từ máy desktop + mobile 390x844 hoạt động; hồi quy quà hệ thống (0 Sửa / 1 Xóa) vs quà tự tạo (1 Sửa + 1 Xóa); API upload 401/400/413/201 + `nosniff`.

---

## HẠNG MỤC 2 — BỎ TAB "KÝ ỨC" (`/timeline`) KHỎI ĐIỀU HƯỚNG

### 2.1. Desktop sidebar (1280x850) — PASS

- Danh sách link điều hướng: `['/home', '/interactions', '/relationships', '/events', '/gifts']`
- Nhãn hiển thị: `Dashboard · Tương tác · Người Thương · Sự kiện/dịp lễ · Quà Tặng`
- **Không** còn link `/timeline`; toàn bộ text sidebar không chứa "Ký ức".
- Cài đặt vẫn truy cập được qua popover tài khoản (menu item "Cài đặt" → `/settings`).

### 2.2. Mobile dock (390x844) — PASS

- Dock gồm 6 mục: `/home`, `/interactions`, `/relationships`, `/events`, `/gifts`, `/settings`
- **Không** có `/timeline`, không có chữ "Ký ức".
- Dock nằm gọn trong viewport (x 12 → 378 trên màn 390).

### 2.3. Điều hướng các tab còn lại — PASS

| Tab | URL sau click | H1 hiển thị | aria-current |
| --- | --- | --- | --- |
| Dashboard | `/home` | Chào buổi chiều, bạn 🌿 | page |
| Tương tác | `/interactions` | Nhật Ký Tương Tác | page |
| Người Thương | `/relationships` | Người Thương · Những mối thân thương | page |
| Sự kiện/dịp lễ | `/events` | Sự kiện/dịp lễ | page |
| Quà Tặng | `/gifts` | Quà tặng | page |
| Cài đặt (popover) | `/settings` | — | — |

### 2.4. Route `/timeline` trực tiếp — PASS (an toàn)

- `GET /timeline` (đã đăng nhập) → **200**, trang render bình thường: eyebrow "Ký ức", H1 "Dòng thời gian · Sợi chỉ nối những ngày thương".
- Không có `pageerror`; không tự sinh link `/timeline` trong sidebar (`aside nav a[href*='/timeline']` = 0).
- Không có link chết: `/home`, `/interactions`, `/relationships`, `/events`, `/gifts`, `/settings`, `/timeline` đều trả **200**.

---

## Ghi chú bàn giao

1. `/timeline` vẫn là route công khai trong app (chỉ mất lối vào từ menu). Nếu người dùng muốn **xoá hẳn trang** thì cần ticket riêng (hiện tại ai có bookmark vẫn vào được).
2. Trên Windows phải **stop server trước `npm run build`** để tránh `EPERM … argon2.glibc.node` làm toàn bộ route 500.
3. Nhãn "Sự kiện/dịp lễ" trên dock mobile bị xuống 2 dòng ở 390px — tồn tại từ trước, ngoài phạm vi ticket này; có thể gom vào ticket polish nếu cần.

## Bằng chứng

- Ảnh: `tests/qa/artifacts/nav-desktop-no-memory-tab.png`, `nav-mobile-no-memory-tab.png`, `nav-settings-reachable.png`, `nav-timeline-direct-route.png`, `gift-drawer-no-suggestions-desktop.png`, `gift-drawer-upload-preview-desktop.png`, `gift-drawer-upload-preview-mobile.png`, `gift-card-with-uploaded-image-desktop.png`, `gift-card-with-uploaded-image-mobile.png`, `gift-cards-system-vs-custom.png`
- Lệnh: `npx playwright test --config tests/qa/playwright.gifts-drawer.config.ts` → 6 passed; `npx playwright test --config tests/qa/playwright.nav.config.ts` → 5 passed
