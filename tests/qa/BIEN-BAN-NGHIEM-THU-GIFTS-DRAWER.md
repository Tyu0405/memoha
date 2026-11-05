# BIÊN BẢN NGHIỆM THU (SIGN-OFF) — TAB QUÀ TẶNG `/gifts`

**Trạng thái: ĐẠT (PASS) — đủ điều kiện bàn giao**

- **Ngày nghiệm thu**: 2026-11-04
- **Người nghiệm thu**: QA/Tester (kiểm thử độc lập, không dựa vào kết quả của Developer)
- **Môi trường**: `http://localhost:3000` (standalone), BUILD_ID **`s8F5Gs8yPxB-k1sYic6jO`**, `/api/health` 200, `/login` 200
- **Tài khoản test**: `feedback-user@example.test` (có dữ liệu người thân, quà, sự kiện)
- **Bộ test**: `tests/qa/gifts-drawer-upload.spec.ts` (6 case)
- **Config**: `tests/qa/playwright.gifts-drawer.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.gifts-drawer.config.ts`
- **Kết quả**: **6/6 PASS (100%, 16.2s)** — không có `pageerror`
- **Hồi quy module liên quan**: `tests/qa/interactions.spec.ts` → **14/14 PASS**

## 1. Phạm vi nghiệm thu và kết quả

| Mã | Nội dung kiểm thử | Kết quả | Bằng chứng |
| --- | --- | --- | --- |
| TC-GIFT-01 | Drawer "Thêm ý tưởng mới" không còn thẻ gợi ý/sponsor: `Sponsor`, `Xu hướng`, `Xem nơi bán`, `Lưu vào ý tưởng`, `Gợi ý mua` = 0; link shopee/tiki = 0; vẫn đủ trường + nút "Lưu ý tưởng" | **PASS** | `gift-drawer-no-suggestions-desktop.png` |
| TC-GIFT-02 | Upload ảnh từ máy (desktop): `POST /api/uploads` 201 → preview đúng ảnh 360x240 (`complete=true`) → Lưu → thẻ quà mới hiện trong danh sách với đúng ảnh; `GET /api/gifts` xác nhận `imageUrl` | **PASS** | `gift-drawer-upload-preview-desktop.png`, `gift-card-with-uploaded-image-desktop.png` |
| TC-GIFT-03 | Hồi quy nút thẻ: quà hệ thống (`isCustom=false`) = **0 nút Sửa / 1 nút Xóa** (kiểm 2 thẻ); quà tự tạo = **1 Sửa + 1 Xóa**; `PATCH /api/gift-items/<id>` quà hệ thống → **409** "Không thể sửa quà từ gợi ý hệ thống." | **PASS** | `gift-cards-system-vs-custom.png` |
| TC-GIFT-04 | Mobile 390x844: drawer trong viewport (x 18.7 → 371.5), nút "Tải ảnh từ máy" cao 34px, preview 266x128, lưu thành công | **PASS** | `gift-drawer-upload-preview-mobile.png`, `gift-card-with-uploaded-image-mobile.png` |
| TC-GIFT-05 | API upload: ẩn danh **401**, file text đổi `.png` **400** (kiểm magic bytes), **413** khi > 5MB, hợp lệ **201** + serve lại 200 `image/png` + `X-Content-Type-Options: nosniff` | **PASS** | log suite |
| TC-GIFT-06 | Không còn mojibake trong thông điệp lỗi tiếng Việt (5 nhánh: URL sai, URL > 2048, tên > 255, người nhận không tồn tại, trạng thái không hợp lệ, xóa quà) | **PASS** | log suite |

## 2. Xác nhận đóng bug NHA-GIFT-01

| Kiểm tra | Kết quả |
| --- | --- |
| Số chuỗi mojibake còn lại trong `src/features/gifts/repository.ts` | **0** (trước đó 16) |
| `POST /api/gifts` URL sai | `Đường dẫn sản phẩm phải bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập.` |
| `POST /api/gifts` URL > 2048 ký tự | `Đường dẫn sản phẩm tối đa 2048 ký tự.` |
| `POST /api/gifts` tên > 255 ký tự | `Tên quà tối đa 255 ký tự, ghi chú tối đa 1000 ký tự; cần tên hoặc URL.` |
| `POST /api/gifts` người nhận không tồn tại | `Không tìm thấy người nhận.` |
| `PATCH /api/gifts/<id>` trạng thái sai | `Trạng thái quà không hợp lệ.` |
| `DELETE /api/gift-items/<id>` không tồn tại | `Không tìm thấy quà.` |

→ **Bug NHA-GIFT-01: CLOSED (đã xác minh độc lập).**

## 3. Ghi chú cho bàn giao

1. **Trong phạm vi đã sửa**: khối gợi ý/sponsor đã bị bỏ **trong drawer** thêm quà. Trang `/gifts` vẫn còn khối "Gợi ý nhanh cho Ba … ✨Sponsor" — đúng theo phạm vi yêu cầu hiện tại; nếu người dùng muốn bỏ luôn trên trang thì cần ticket mới.
2. **Vận hành (Windows)**: phải **stop server trước khi `npm run build`**, nếu không sẽ gặp `EPERM … argon2.glibc.node` và toàn bộ route trả 500 (đã xảy ra lúc 14:57 và QA đã khôi phục).
3. **Dữ liệu test**: các lần chạy tạo thêm bản ghi quà ("Quà QA upload …", "Quà mobile …") và kiểu tương tác ("Kiểu Icon …") trong tài khoản QA — nên dọn định kỳ, không ảnh hưởng sản phẩm.
4. **Độ ổn định test**: `interactions.spec.ts` có 1 lần fail nhánh drawer khi dữ liệu kiểu tương tác đã tăng lên 29 bản ghi (selector card đã được sửa để không phụ thuộc container `.grid`); chạy lại 14/14 PASS. Không phải lỗi sản phẩm.

## 4. Bằng chứng lưu trữ

- Ảnh: `tests/qa/artifacts/` và bản copy `C:/Users/Admin/OpenBot/Shared/qa-evidence-gifts-drawer/`
- Report chi tiết đợt 1: `tests/qa/REPORT-GIFTS-DRAWER-UPLOAD.md`
- Log: 6 passed / 0 failed — `npx playwright test --config tests/qa/playwright.gifts-drawer.config.ts`

**Kết luận: QA ký nghiệm thu ĐẠT cho Tab Quà tặng (drawer không còn thẻ sponsor + upload ảnh từ máy + hồi quy Sửa/Xóa). PM đủ điều kiện bàn giao cho người dùng.**
