# Memoha Gifts and Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người dùng lên kế hoạch quà và xem gợi ý từ danh mục do admin nhập link affiliate thủ công, không dùng Shopee API hay AI.

**Architecture:** Quà cá nhân nằm trong tenant DB và chỉ chủ tài khoản xem; danh mục là dữ liệu công khai do `CATALOG_ADMIN` quản lý qua DB identity riêng. Gợi ý lọc TABOO trước mọi xếp hạng/fallback và chỉ dùng thẻ LIKE khi có consent cá nhân hóa; redirect đọc URL đã lưu và chỉ tăng bộ đếm tổng.

**Tech Stack:** Next.js 16/TypeScript, SQL Server 2022, `mssql`, Tailwind, Vitest, Playwright.

**Spec:** [SRS v3.6](../../MEMOHA-SRS-V3.6.md) FR-14–17; [TDD v1.1](../../MEMOHA-TDD-V1.1.md) §§2.2, 4.3, 5–6, G-06.

## Global Constraints

- `UserGifts.relative_id` bắt buộc; trạng thái đúng **IDEA/ORDERED/READY/GIVEN**; không có budget/cost ở DB, API hay UI.
- Affiliate URL bắt buộc để xuất bản; original URL tùy chọn, chỉ admin thấy. Chỉ HTTPS và host thuộc allowlist cấu hình; không gọi API Shopee/TikTok.
- Lựa chọn cá nhân hóa affiliate mặc định tắt. Khi tắt chỉ gợi ý chung; TABOO vẫn loại mọi kết quả, kể cả fallback.
- Link bên ngoài/aggregate click không mang `user_id`, `relative_id`, email, tag hay note; CTA ghi rõ **“Liên kết tiếp thị”**.
- Admin catalog không có quyền DB/API xem hồ sơ cá nhân. Link production phải qua G-06 trước public beta.

## Review Focus

- Host giả `shopee.vn.evil.example`, HTTP, `javascript:` hoặc `//host`: không thể xuất bản (Task 2).
- Sản phẩm hợp nhóm nhưng trùng TABOO: không xuất hiện ở kết quả chính hay fallback (Task 3).
- Consent tắt/rút lại: không đọc LIKE để xếp hạng, nhưng danh mục chung vẫn dùng được (Task 3).
- Hai click đồng thời: tổng tăng đúng 2, không tạo event chứa user/relative (Task 4).
- Catalog item bị tắt/xóa sau khi lưu quà: lịch sử quà giữ snapshot tên, không lộ link chết (Task 1/4).

---

## File map

- `migrations/V009__gifts_catalog.sql`: UserGifts, CatalogGifts/Tags/Groups, click_count, constraints, RLS/user FK, grants riêng.
- `src/features/gifts/repository.ts`, `src/features/gifts/service.ts`, `src/app/api/gifts/route.ts`, `src/app/api/gifts/[id]/route.ts`, `src/app/(app)/gifts/page.tsx`: quà cá nhân.
- `src/features/catalog/repository.ts`, `src/features/catalog/validate-url.ts`, `src/app/api/admin/catalog-gifts/route.ts`, `src/app/api/admin/catalog-gifts/[id]/route.ts`, `src/app/(admin)/catalog/page.tsx`: form admin nhập sản phẩm.
- `src/features/recommendations/match.ts`, `src/app/api/relatives/[id]/gift-recommendations/route.ts`, `src/app/(app)/gift-ideas/page.tsx`: gợi ý không dùng AI.
- `src/app/go/[catalogItemId]/route.ts`, `src/features/catalog/click.ts`: redirect và đếm tổng.
- `tests/db/gifts.test.ts`, `tests/db/catalog.test.ts`, `tests/db/recommendations.test.ts`, `tests/db/click.test.ts`, `tests/unit/catalog-url.test.ts`, `tests/e2e/gifts.spec.ts`: kiểm thử.

### Task 1: Kế hoạch và lịch sử quà riêng tư

**Files:** Tạo đầy đủ V009 (UserGifts và catalog tables) rồi gifts module/routes/page, `tests/db/gifts.test.ts`.

**Interfaces:** Consumes `requireUser`, `withUserContext`, `getRelative` (plans 1–2). Produces `saveGift(tx, userId: string, input: GiftInput): Promise<UserGift>`; `transitionGift(tx, userId: string, giftId: string, status: GiftStatus, givenAt?: string, reactionNote?: string): Promise<UserGift>`.

- [x] **Step 1: Viết test đỏ**: không `relativeId` bị từ chối; 4 trạng thái được lưu; GIVEN có `given_at`/reaction tùy chọn và hiển thị trong history; payload `budget`/`cost` bị từ chối; A không đọc/sửa quà B; xóa catalog item không xóa snapshot tên quà.
- [x] **Step 2: Chạy** test DB trực tiếp cho file: FAIL ban đầu do repository chưa tồn tại.
- [x] **Step 3: Implement** UserGifts/composite FK/RLS và routes; `gift_name_snapshot` giữ giá trị tại lúc lưu; UI kế hoạch/trạng thái/lịch sử không có trường giá.
- [x] **Step 4: Chạy** `npm test` 77/77, migration V009 local, typecheck và build; PASS.
- [x] **Step 5: Commit** với message `feat: track private gift plans and history`.

### Task 2: Catalog admin nhập affiliate URL thủ công

**Files:** Dùng catalog schema V009 đã tạo ở Task 1; tạo catalog module/routes/page, `tests/db/catalog.test.ts`, `tests/unit/catalog-url.test.ts`. TDD v1.2 đã định nghĩa `CatalogGiftTags.tag_type` LIKE/TABOO và PK `(catalog_item_id,tag_type,normalized_tag)`.

**Interfaces:** Consumes `requireCatalogAdmin(headers)` (plan 1). Produces `validateAffiliateUrl(raw: string, allowedHosts: readonly string[]): URL`; `publishCatalogGift(adminId: string, input: CatalogGiftInput): Promise<CatalogGift>`; route admin dùng pool `app_catalog`.

- [ ] **Step 1: Viết test đỏ**: `expect(validateAffiliateUrl('https://shop.example/p', ['shop.example']).host).toBe('shop.example')`; HTTP/javascript/protocol-relative/host giả bị từ chối; thiếu affiliate URL không xuất bản; original URL rỗng được; USER bị 403 và admin DB identity không SELECT được Relatives/Tags.
- [ ] **Step 2: Chạy** `npm test -- tests/unit/catalog-url.test.ts` và `npm run test:db -- tests/db/catalog.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** URL parse + exact/subdomain allowlist theo host đã duyệt, admin CRUD active flag, product tags/groups; không có nút tự sinh affiliate link hay bot giá/tồn kho.
- [ ] **Step 4: Chạy** test trên, typecheck/build; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: manage manual affiliate catalog`.

### Task 3: Gợi ý với consent và TABOO

**Files:** Tạo recommendation module/route/UI, `tests/db/recommendations.test.ts`; dùng `normalizeTag` từ plan 2.

**Interfaces:** Produces `recommendGifts(tx, userId: string, relativeId: string, limit: number): Promise<GiftRecommendation[]>`; mỗi item có public product fields và `reason: string`, không trả private tag list vào catalog/admin analytics.

- [ ] **Step 1: Viết test đỏ**: TABOO trùng bất kỳ normalized product tag thì kết quả không chứa sản phẩm dù LIKE/nhóm hợp; tắt consent không dùng LIKE, vẫn có nhóm/dịp chung; không có kết quả hợp thì `[]` và UI empty state; relative B truy vấn bởi A trả 404/403; inactive không hiện.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/recommendations.test.ts`; **expected:** FAIL.
- [ ] **Step 3: Implement** lọc loại trừ trước, exact normalized match và fallback chung; reason từ dữ liệu công khai; giới hạn kết quả, không gọi AI/affiliate ngoài.
- [ ] **Step 4: Chạy** test DB và e2e gift ideas; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: recommend catalog gifts with taboo filtering`.

### Task 4: Affiliate redirect và aggregate click

**Files:** Tạo click module/route, `tests/db/click.test.ts`, cập nhật `tests/e2e/gifts.spec.ts`.

**Interfaces:** Produces `openCatalogGift(itemId: string): Promise<{ location: string } | null>`; `/go/{catalogItemId}` không nhận URL/user/relative ID từ query để tạo destination.

- [ ] **Step 1: Viết test đỏ**: active item tăng click_count nguyên tử khi redirect; inactive/URL không hợp lệ trả 404; hai click song song tăng đúng 2; Location/tracking không chứa ID cá nhân/tag/email; response có `Referrer-Policy: no-referrer`; UI CTA ghi “Liên kết tiếp thị”.
- [ ] **Step 2: Chạy** `npm run test:db -- tests/db/click.test.ts` và e2e; **expected:** FAIL.
- [ ] **Step 3: Implement** lookup item active + validate host lại trước redirect, atomic UPDATE count; không tạo bảng click per-user; thêm rel phù hợp trên link CTA.
- [ ] **Step 4: Chạy** test DB/e2e, typecheck/build; **expected:** PASS.
- [ ] **Step 5: Commit** với message `feat: redirect affiliate links with aggregate clicks`.

## Self-review / handoff

FR-14–17 có task/test; G-06 chưa đạt đến khi chương trình/host/link thật được xác nhận. UI ảnh chỉ dùng URL đã kiểm và placeholder, không cần pipeline tự lấy ảnh/giá. Tiếp tục [plan quyền riêng tư](2026-10-27-memoha-privacy-account.md).
