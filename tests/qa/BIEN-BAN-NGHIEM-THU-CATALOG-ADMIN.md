# BIÊN BẢN NGHIỆM THU (SIGN-OFF) — ADMIN CATALOG: SỬA & XÓA MÓN QUÀ (`/catalog`)

**Trạng thái: ĐẠT (PASS) — đủ điều kiện bàn giao**

- **Ngày**: 2026-11-04
- **Người nghiệm thu**: QA/Tester (kiểm thử độc lập, không dựa vào kết quả Developer)
- **Build**: `FcnpPYsasGpBAVUNK6Gsm` — `/api/health` 200, `/login` 200
- **Tài khoản**: `catalog-admin@example.test` (CATALOG_ADMIN) + `feedback-user@example.test` (USER)
- **Bộ test**: `tests/qa/catalog-admin-edit-delete.spec.ts` · `tests/qa/playwright.catalog.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.catalog.config.ts`
- **Kết quả**: **6/6 PASS (100%)** — 17.8s, không `pageerror`

---

## 1. Kết quả từng hạng mục

| Case | Nội dung | Kết quả |
| --- | --- | --- |
| TC-CAT-01 | Admin mở `/catalog`; mỗi thẻ có `Sửa <tên>`, `Xóa <tên>`, switch ẩn/hiện. **User thường** vào `/catalog` bị đưa về `/home` (403 phía UI). | **PASS** |
| TC-CAT-02 | Nút Sửa → drawer tiêu đề **"Chỉnh sửa sản phẩm danh mục"**, prefill đầy đủ: tiêu đề, nền tảng (TIKI), affiliate URL, link gốc, ảnh, chip tags LIKE/TABOO (kèm nút bỏ thẻ), chip nhóm `aria-pressed=true` ("Người thương", "Bạn thân"). Sửa tiêu đề → **PATCH 200** → list + API cập nhật ngay; dữ liệu được hoàn nguyên sau test. | **PASS** |
| **TC-CAT-03** | Xóa món **chưa ai dùng**: hộp thoại xác nhận nêu đúng tên quà → **DELETE 200 `{"deleted":true}`** → thẻ biến mất, API xác nhận không còn trong catalog. Không còn lỗi SQL thô. | **PASS** |
| **TC-CAT-04** | Xóa món **đã được user lưu**: **DELETE 409** `CATALOG_GIFT_IN_USE` + toast "Món quà này đã được người dùng sử dụng nên không thể xóa, chỉ có thể ẩn đi."; **thẻ quà vẫn còn**. | **PASS** |
| TC-CAT-06 | Switch Ẩn/Hiện: `PATCH {isActive:false}` 200, `aria-checked=false`, toast "Đã ẩn sản phẩm thành công", API `isActive=false`. | **PASS** |
| TC-CAT-05 | Desktop 1440x900 và Mobile 390x844: nút Sửa/Xóa **32x32px** (đạt yêu cầu ≥32px), không chồng nhau, không tràn ngang (`scrollWidth-clientWidth = 0`). | **PASS** |

## 2. Xác minh độc lập cơ chế guard (ngoài suite test)

Chạy tay qua API thật với 1 món quà mới:

| Bước | Kết quả |
| --- | --- |
| Tạo món catalog mới, chưa ai dùng → DELETE | **200 `{"deleted":true}`** |
| Tạo món mới → user lưu vào sổ quà (`POST /api/gift-items` 201) → DELETE | **409** `CATALOG_GIFT_IN_USE` + message hướng dẫn ẩn |
| User xóa quà của mình (`DELETE /api/gift-items/<id>` 200) → admin DELETE lần nữa | **200 `{"deleted":true}`** |

⇒ Ledger `dbo.CatalogGiftUsage` + trigger + `usp_CheckCatalogGiftInUse` hoạt động đúng cả 2 chiều (tăng khi user lưu, giảm khi user gỡ).
Kiểm tra ledger sau khi dọn dữ liệu test: **0 hàng** (không còn món nào đang được tham chiếu), **0 hàng orphan**, **0 hàng usage_count ≤ 0**.
Phân quyền đúng least-privilege: role `memoha_catalog` chỉ có `EXECUTE` trên proc (`V021`), **không** đọc được bảng ledger (thử SELECT → permission denied) — tốt cho bảo mật.

## 3. Trạng thái bug

| Bug | Trước | Hiện tại |
| --- | --- | --- |
| CATALOG-01 — DELETE 400 do thiếu quyền đọc `UserGifts` | Open | **CLOSED** (xóa món chưa dùng thành công) |
| CATALOG-02 — guard bị RLS lọc ⇒ xóa cả món đang dùng | Open | **CLOSED** (409 đúng, thẻ giữ nguyên, liên kết user không bị gỡ) |

## 4. Dữ liệu test & ghi chú

- Catalog hiện có **9 sản phẩm** (8 seed + "Nến thơm handmade" được QA khôi phục từ seed data vì đã bị thiếu trong quá trình test trước — nội dung/tag/nhóm giữ nguyên như `scripts/seed-catalog.ts`).
- Mọi món "Quà QA …" và quà cá nhân tạo trong test đã được dọn; ledger sạch.
- Ghi chú nhỏ (không chặn): trang vẫn còn 1 món nháp tên "aa" do ai đó tạo tay trước đó — không thuộc phạm vi QA, PM/dev có thể xóa nếu muốn.
- Vận hành Windows: stop server trước `npm run build` để tránh `EPERM … argon2.glibc.node`.

## 5. Bằng chứng (`memoha/tests/qa/artifacts/`, copy tại `C:/Users/Admin/OpenBot/Shared/qa-evidence-catalog-admin/`)

- `catalog-admin-delete-blocked-409.png` — **409 + toast hướng dẫn ẩn, thẻ quà còn nguyên**
- `catalog-admin-delete-unused-result.png` — xóa món chưa dùng thành công
- `catalog-admin-edit-saved.png` — drawer "Chỉnh sửa sản phẩm danh mục" sau khi lưu
- `catalog-admin-list-desktop.png` — danh sách + 3 control mỗi thẻ
- `catalog-admin-hidden-gift.png` — ẩn/hiện đúng
- `catalog-admin-buttons-desktop.png`, `catalog-admin-buttons-mobile.png` — nút 32px, responsive

**Kết luận: QA ký nghiệm thu ĐẠT cho tính năng Sửa & Xóa món quà trên màn hình Admin `/catalog`. PM đủ điều kiện bàn giao cho người dùng.**
