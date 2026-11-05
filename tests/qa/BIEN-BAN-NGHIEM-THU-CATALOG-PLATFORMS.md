# BIÊN BẢN NGHIỆM THU (SIGN-OFF) — ADMIN CATALOG: QUẢN LÝ NỀN TẢNG, PROVIDER, UPLOAD ẢNH

**Trạng thái: ĐẠT (PASS) — đủ điều kiện bàn giao**

- **Ngày**: 2026-11-04
- **Người nghiệm thu**: QA/Tester (kiểm thử độc lập)
- **Build**: `5ymN8JI03RaRT1eXFiaIj` — `/api/health` 200, `/login` 200
- **Tài khoản**: `catalog-admin@example.test` (CATALOG_ADMIN) + `feedback-user@example.test` (USER)
- **Bộ test chính**: `tests/qa/catalog-platforms-provider.spec.ts` · `tests/qa/playwright.catalog-platforms.config.ts`
- **Bộ hồi quy**: `tests/qa/catalog-admin-edit-delete.spec.ts` · `tests/qa/playwright.catalog.config.ts`
- **Kết quả**: **6/6 PASS** (23.1s) + hồi quy **6/6 PASS** (17.9s)

## 1. Kết quả từng ca

| Case | Nội dung | Kết quả |
| --- | --- | --- |
| TC-PLAT-01 | Modal **"Quản lý nền tảng"**: danh sách LAZADA (2 quà) / SHOPEE (4) / TIKI (3) kèm mã, số quà, trạng thái. **Thêm** (`POST 201`, hiện ngay) → **Đổi tên** (`PATCH 200`) → **Ẩn** (`isActive=false`, nhãn "Đang ẩn") → **Hiện** → **Xóa** (confirm nêu đúng tên, `DELETE 200`, DB xác nhận đã xóa). Nút Xóa chỉ hiện khi nền tảng chưa gắn quà. | **PASS** |
| TC-PLAT-02 | Dropdown lọc nền tảng + select "Nền tảng *" trong GiftDrawer **nạp động** từ `/api/admin/catalog-platforms`; tạo nền tảng mới → xuất hiện ở cả 2 dropdown sau reload. | **PASS** |
| TC-PLAT-03 | GiftDrawer **bỏ** "Liên kết gốc sản phẩm" (0 match), **có** "Nhà cung cấp / Shop"; tạo quà với provider "QA Shop Linh Lan" + upload PNG → lưu `201` → **thẻ quà hiện chip provider + thumbnail `/api/uploads/catalog/<uuid>.png`**; API trả `provider` và `imageUrl` đúng. | **PASS** |
| TC-PLAT-04 | Upload ảnh catalog: PNG `201` → serve lại `200 image/png` + `nosniff`; GIF `201`; **SVG `400`** "Chỉ hỗ trợ PNG, JPG, WEBP hoặc GIF."; file text đổi `.jpg` `400`; user thường gửi `scope=catalog` `403`. | **PASS** |
| TC-PLAT-05 | Desktop 1440x900 + Mobile 390x844: modal nền tảng và drawer quà nằm trong viewport, có provider, không có link gốc, upload + preview hiển thị, `overflow = 0`. | **PASS** |
| TC-PLAT-06 | Thông điệp lỗi upload đúng tiếng Việt: `403 "Không có quyền tải ảnh này."` (không còn mojibake). | **PASS** |

## 2. Hồi quy (feature cũ vẫn nguyên)

`npx playwright test --config tests/qa/playwright.catalog.config.ts` → **6/6 PASS**: Sửa (drawer "Chỉnh sửa sản phẩm danh mục", prefill đủ trường — cập nhật assertion sang `<select>` nền tảng), Xóa quà chưa dùng `200`, Xóa quà đang dùng `409 CATALOG_GIFT_IN_USE` + toast + thẻ còn nguyên (`{status:409, toastVisible:true, cardStillThere:1}`), switch Ẩn `200`, nút 32x32px responsive.

## 3. Ghi nhận chất lượng

- Server kiểm **magic bytes** cho ảnh nên SVG/HTML đổi đuôi đều bị chặn → không có đường XSS qua ảnh.
- Ảnh catalog lưu thư mục riêng (`uploads/catalog`), serve qua route `api/uploads/catalog/[name]` với `X-Content-Type-Options: nosniff`.
- Phân quyền: chỉ CATALOG_ADMIN được upload `scope=catalog`; USER upload ảnh cá nhân vẫn hoạt động như trước.
- Bug đã đóng trong đợt này: **CATALOG-03** (mojibake 403) — CLOSED.

## 4. Dữ liệu test

Đã dọn toàn bộ nền tảng QA (`QAPL*`, `QADY*`) và quà QA: catalog còn **9 sản phẩm**, **3 nền tảng** (LAZADA 2, SHOPEE 4, TIKI 3). Món nháp "aa" không do QA tạo.

## 5. Bằng chứng (`memoha/tests/qa/artifacts/`, copy tại `C:/Users/Admin/OpenBot/Shared/qa-evidence-catalog-platforms/`)

- `catalog-platform-manager-desktop.png`, `catalog-platform-manager-mobile.png` — modal quản lý nền tảng
- `catalog-platform-dynamic-dropdowns.png` — dropdown lọc + select nền tảng nạp động
- `catalog-drawer-provider-upload.png`, `catalog-drawer-provider-upload-desktop.png`, `catalog-drawer-provider-upload-mobile.png` — form có provider, upload ảnh + preview, **không còn "Liên kết gốc"**
- `catalog-row-with-provider.png` — thẻ quà hiển thị provider + ảnh upload

**Kết luận: QA ký nghiệm thu ĐẠT cho 3 tính năng mới (Quản lý nền tảng, Provider/Shop, Upload ảnh trong GiftDrawer) trên `/catalog`. PM đủ điều kiện bàn giao cho người dùng.**
