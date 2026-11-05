# BIÊN BẢN NGHIỆM THU — ADMIN CATALOG: QUẢN LÝ NỀN TẢNG + PROVIDER + UPLOAD ẢNH

**Kết luận: 5/6 PASS — CHƯA cấp sign-off vì còn 1 bug mức Low (thông điệp lỗi mojibake). Toàn bộ tiêu chí chức năng đều ĐẠT.**

- **Ngày**: 2026-11-04
- **Build**: `w1C808oy_yBL7FEGYh4YF` — `/api/health` 200, `/login` 200
- **Tài khoản**: `catalog-admin@example.test` (CATALOG_ADMIN) + `feedback-user@example.test` (USER)
- **Bộ test**: `tests/qa/catalog-platforms-provider.spec.ts` — config `tests/qa/playwright.catalog-platforms.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.catalog-platforms.config.ts`
- **Kết quả**: **5 passed / 1 failed** (23.7s)

## 1. Kết quả từng ca

| Case | Nội dung | Kết quả |
| --- | --- | --- |
| TC-PLAT-01 | Nút "Quản lý nền tảng" mở modal: hiển thị LAZADA (2 quà), SHOPEE (4), TIKI (3) kèm mã + số quà + trạng thái. **Thêm** nền tảng (`POST 201`, hiện ngay) → **Đổi tên** (`PATCH 200`, tên mới hiện) → **Ẩn** (`aria`/DB `isActive=false`, nhãn "Đang ẩn") → **Hiện** lại → **Xóa** (confirm nêu đúng tên, `DELETE 200`, biến mất, DB xác nhận). Nút Xóa chỉ hiện với nền tảng chưa gắn quà. | **PASS** |
| TC-PLAT-02 | Dropdown lọc nền tảng (`aria-label="Lọc theo nền tảng"`) và select "Nền tảng *" trong GiftDrawer **nạp động** từ `/api/admin/catalog-platforms`: tạo nền tảng mới → reload → xuất hiện ở cả 2 dropdown. | **PASS** |
| TC-PLAT-03 | GiftDrawer: **không còn** trường "Liên kết gốc sản phẩm" (0 kết quả text), **có** "Nhà cung cấp / Shop". Tạo quà với provider "QA Shop Linh Lan" + upload PNG → lưu `201` → **thẻ quà hiển thị provider** + ảnh thumbnail `/api/uploads/catalog/<uuid>.png`; API trả `provider` và `imageUrl` đúng. | **PASS** |
| TC-PLAT-04 | Upload ảnh catalog: PNG `201` (URL `/api/uploads/catalog/<uuid>.png`), serve lại `200 image/png` + `nosniff`; **GIF `201`**; **SVG `400`** "Chỉ hỗ trợ PNG, JPG, WEBP hoặc GIF."; file text đổi `.jpg` `400`; user thường upload scope catalog `403`. | **PASS** |
| TC-PLAT-05 | Desktop 1440x900 + Mobile 390x844: modal nền tảng nằm trong viewport, drawer quà trong viewport, có trường provider, không có "Liên kết gốc", upload + preview hiển thị, không tràn ngang (`overflow=0`). | **PASS** |
| **TC-PLAT-06** | **Thông điệp lỗi upload tiếng Việt không mojibake** | **FAIL — BUG CATALOG-03** |

## 2. BUG CATALOG-03 (Low) — Thông điệp 403 của `/api/uploads` bị mojibake

| Trường | Nội dung |
| --- | --- |
| **Severity** | **Low** (chỉ là text lỗi, không ảnh hưởng luồng UI vì UI luôn gửi đúng `scope`) |
| **File** | `src/app/api/uploads/route.ts` (dòng chứa `"KhÃ´ng cÃ³ quyá»n táº£i áº£nh nÃ y."`) |
| **Steps** | Đăng nhập user thường → `POST /api/uploads` với `scope=catalog` |
| **Actual** | `403 {"message":"KhÃ´ng cÃ³ quyá»n táº£i áº£nh nÃ y."}` |
| **Expected** | `403 {"message":"Không có quyền tải ảnh này."}` |
| **Root cause** | Chuỗi bị double-encode UTF-8 (cùng lớp lỗi đã gặp ở NHA-GIFT-01 / catalog repository). |
| **Fix** | Sửa đúng 1 chuỗi tiếng Việt trong `src/app/api/uploads/route.ts` rồi build lại. |

## 3. Ghi chú kỹ thuật đã kiểm

- Ảnh catalog lưu riêng thư mục `catalog` và được serve qua route `src/app/api/uploads/catalog/[name]/route.ts` → truy cập `200`, đúng MIME, có `X-Content-Type-Options: nosniff`.
- `accept` của input file đúng `image/png,image/jpeg,image/webp,image/gif`; server kiểm **magic bytes**, nên SVG/HTML đổi đuôi đều bị chặn (không thể XSS qua ảnh).
- Form gửi `originalUrl` vẫn còn trong payload nhưng luôn rỗng (UI đã bỏ) — không phải lỗi, chỉ là dead field nên dọn khi tiện.
- `provider` lưu DB (`maxLength 255`), hiển thị chip cạnh platform trên `li.catalog-row`.

## 4. Dữ liệu test

Đã dọn: nền tảng QA (`QAPL*`, `QADY*`) và quà QA đã xóa; hiện catalog **9 sản phẩm**, **3 nền tảng** (LAZADA 2, SHOPEE 4, TIKI 3), không còn bản ghi QA. (Món nháp "aa" không phải do QA tạo.)

## 5. Điều kiện cấp biên bản ĐẠT

1. Sửa chuỗi mojibake trong `src/app/api/uploads/route.ts` (1 dòng).
2. Stop server → `npm run build` → restart (Windows).
3. QA chạy lại `npx playwright test --config tests/qa/playwright.catalog-platforms.config.ts` → cần **6/6 PASS**.

## 6. Bằng chứng (`memoha/tests/qa/artifacts/`)

- `catalog-platform-manager-desktop.png`, `catalog-platform-manager-mobile.png` — modal quản lý nền tảng (danh sách, mã, số quà, Đổi tên/Ẩn/Xóa)
- `catalog-platform-dynamic-dropdowns.png` — dropdown lọc + select nền tảng nạp động
- `catalog-drawer-provider-upload.png`, `catalog-drawer-provider-upload-desktop.png`, `catalog-drawer-provider-upload-mobile.png` — form: provider, upload ảnh, preview, **không có "Liên kết gốc"**
- `catalog-row-with-provider.png` — thẻ quà hiển thị provider + ảnh upload
