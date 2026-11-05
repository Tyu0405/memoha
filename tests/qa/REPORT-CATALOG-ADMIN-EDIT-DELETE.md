# BIÊN BẢN NGHIỆM THU (LẦN 2) — ADMIN CATALOG: NÚT SỬA & XÓA (`/catalog`)

**Kết luận: CHƯA ĐẠT (PENDING SIGN-OFF) — 5/6 PASS.**
Bug cũ CATALOG-01 đã hết, nhưng bản fix tạo ra lỗi mới nghiêm trọng hơn: **guard "đang được sử dụng" không hoạt động, món quà đang được user dùng vẫn bị xóa và bị gỡ liên kết âm thầm.**

- **Ngày**: 2026-11-04
- **Build**: `ApOxUTamditEGSsC2T6jW` (health 200, `/login` 200)
- **Tài khoản**: `catalog-admin@example.test` (CATALOG_ADMIN) + `feedback-user@example.test`
- **Bộ test**: `tests/qa/catalog-admin-edit-delete.spec.ts` · `tests/qa/playwright.catalog.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.catalog.config.ts`
- **Kết quả**: **5 passed / 1 failed** (19.4s) — TC-CAT-04 fail

---

## 1. BUG CATALOG-02 (High) — Món quà ĐANG được người dùng sử dụng vẫn bị xóa (guard không hoạt động)

| Trường | Nội dung |
| --- | --- |
| **Severity** | **High** — mất dữ liệu liên kết của người dùng, sai yêu cầu nghiệp vụ "chỉ cho phép ẩn" |
| **Steps** | 1. Admin tạo món quà catalog mới. 2. User `feedback-user` lưu món đó vào danh sách quà cá nhân (`POST /api/gift-items` → 201). 3. Admin bấm Xóa + xác nhận. |
| **Expected** | **409** `CATALOG_GIFT_IN_USE` + toast "Món quà này đã được người dùng sử dụng nên không thể xóa, chỉ có thể ẩn đi."; thẻ quà vẫn còn. |
| **Actual** | **200** `{"deleted":true}` — món quà bị **xóa thật**; không có toast 409; thẻ quà biến mất. Bản ghi quà của user còn nhưng `catalog_item_id` bị FK `ON DELETE SET NULL` **gỡ liên kết âm thầm**. |
| **Root cause** | `deleteUnusedCatalogGift()` (dòng ~108-121) đã chuyển sang `createCrmPool()`, nhưng câu kiểm tra `SELECT … FROM dbo.GiftItems … UNION ALL … dbo.UserGifts` chạy **không có `SESSION_CONTEXT('user_id')`**. Hai bảng này nằm dưới `SECURITY POLICY dbo.TenantPolicy` với `TenantAccess()` yêu cầu `@user_id = SESSION_CONTEXT('user_id')` (`migrations/V002__identity_and_rls.sql:24-28`). Không có context ⇒ **RLS lọc sạch mọi hàng** ⇒ `used.recordset` luôn rỗng ⇒ luôn kết luận "chưa ai dùng". |
| **Bằng chứng RLS (đo trực tiếp)** | `[CRM pool, no SESSION_CONTEXT] GiftItems visible rows: 0` → `[CRM pool, with user_id context] 49`; và sau khi xóa, `GiftItems rows có catalog_item_id = NULL: 49` (liên kết bị SET NULL). |
| **Fix đề xuất** | RLS theo tenant không thể dùng để kiểm tra "có ai dùng" toàn cục. Chọn 1 trong:<br>**(A) Khuyến nghị:** bảng `dbo.CatalogGiftUsage(catalog_item_id PK, usage_count int)` **không** có RLS, cập nhật bằng trigger trên `GiftItems`/`UserGifts` (INSERT/DELETE/UPDATE), GRANT `SELECT` cho `memoha_catalog`; guard đọc bảng này trong cùng transaction khóa `CatalogGifts`.<br>**(B)** Proc do `dbo` sở hữu trả về 1 bit nhưng phải chạy dưới danh tính **bỏ qua RLS** (vd. user `db_owner` chuyên dụng hoặc `EXECUTE AS` một login không bị policy áp) — phức tạp và dễ sai như hiện tại.<br>**(C)** Tối thiểu (không khuyến nghị): chặn xóa tuyệt đối nếu món quà từng được publish quá N ngày, tránh mất dữ liệu.<br>Kèm test hồi quy: `TC-CAT-04` đã có sẵn. |
| **Tác động phụ đã xác nhận** | Trước fix, DELETE lỗi 400 (không xóa được). Sau fix, DELETE thành công kể cả món đang dùng ⇒ nguy hiểm hơn: admin có thể xóa món mà nhiều người đang lưu, liên kết trong sổ quà của họ bị gỡ. |

---

## 2. Các hạng mục ĐẠT trên build mới

| Case | Nội dung | Kết quả |
| --- | --- | --- |
| TC-CAT-01 | Admin vào `/catalog` (11 sản phẩm), thẻ có `Sửa <tên>`, `Xóa <tên>`, switch ẩn/hiện; user thường vào `/catalog` bị đưa về `/home` | **PASS** |
| TC-CAT-02 | Drawer Sửa: tiêu đề nay đúng **"Chỉnh sửa sản phẩm danh mục"**; prefill tiêu đề, nền tảng, affiliate, link gốc, ảnh, chip tags + nút bỏ thẻ, chip nhóm `aria-pressed=true`; sửa → `PATCH 200` → danh sách + API cập nhật ngay | **PASS** |
| **TC-CAT-03** | Xóa món **chưa ai dùng**: hộp thoại xác nhận nêu đúng tên quà → `DELETE 200 {"deleted":true}` → thẻ biến mất, API xác nhận không còn trong catalog. **CATALOG-01 đã được khắc phục, không còn lỗi SQL thô.** | **PASS (bug cũ đã fix)** |
| **TC-CAT-04** | Xóa món **đã được user lưu** → phải 409 + toast hướng dẫn ẩn, thẻ còn lại | **FAIL — BUG CATALOG-02** |
| TC-CAT-06 | Switch Ẩn: `PATCH {isActive:false}` 200, `aria-checked=false`, toast "Đã ẩn sản phẩm thành công", API `isActive=false` | **PASS** |
| TC-CAT-05 | Desktop 1440x900 + Mobile 390x844: nút Sửa/Xóa nay **≥ 32px** (không còn cảnh báo A11Y 15px), không chồng nhau, không tràn ngang (`overflow = 0`). Tiêu đề drawer khi Sửa đã đổi đúng. | **PASS** |

## 3. Dữ liệu test

- Test tự dọn: món catalog "Quà QA …" và quà cá nhân tạo trong test đã xóa; catalog trở về **11 sản phẩm**, quà của user về **48** bản ghi.
- Món quà in-use dùng cho bằng chứng đã bị chính bug xóa; bản ghi quà của user được dọn ngay sau đó.

## 4. Điều kiện cấp biên bản ĐẠT

1. Fix CATALOG-02 đúng hướng (guard phải nhìn thấy dữ liệu toàn cục, không bị RLS lọc; lý tưởng là bảng usage không RLS + trigger).
2. Stop server → `npm run build` → restart (Windows, tránh EPERM argon2).
3. QA chạy lại `npx playwright test --config tests/qa/playwright.catalog.config.ts` → cần **6/6 PASS**; TC-CAT-04 phải trả 409, hiện toast và giữ thẻ quà.

## 5. Bằng chứng

- `tests/qa/artifacts/catalog-admin-delete-blocked-409.png` — trạng thái sau khi bấm Xóa món đang dùng (bị xóa, không toast)
- `tests/qa/artifacts/catalog-admin-delete-unused-result.png` — xóa món chưa dùng thành công (bug cũ đã hết)
- `tests/qa/artifacts/catalog-admin-edit-saved.png` — drawer Sửa tiêu đề mới + lưu thành công
- `tests/qa/artifacts/catalog-admin-hidden-gift.png` — ẩn/hiện đúng
- `tests/qa/artifacts/catalog-admin-buttons-desktop.png`, `catalog-admin-buttons-mobile.png` — nút ≥32px, responsive
