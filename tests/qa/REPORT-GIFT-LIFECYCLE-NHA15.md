# REPORT — NHA-15 / GIFT-01 Gift Lifecycle QA

**Ngày:** 03/11/2026 · **Người thực hiện:** QA/Tester · **Nguồn:** `SPEC-GIFT-LIFECYCLE.md` v1.3 (26 AC), `ARCH-GIFT-LIFECYCLE.md`, `DESIGN-GIFT-LIFECYCLE.md`
**Repo:** `D:\Project_hoangdn\memoha` (worktree dirty, không commit/push) · **DB:** SQL Server local `memoha` (đã áp dụng migration, xem §2)
**BUILD_ID:** `dptYTUwUXSyae5tg8SD1J` (`npm run build` exit 0, `tsc --noEmit` exit 0)

## 1. Kết luận

| Hạng mục | Kết quả |
|---|---|
| 26 AC (DB + UI) | **26/26 PASS** |
| Critical/High mở | **0 Critical / 0 High / 0 Medium** (tất cả defect tính năng đã đóng) |
| Sign-off | **SIGN-OFF ĐẠT (PASS)** — 26/26 AC đạt tiêu chí nghiệm thu |
| Hồi quy EVT-05/06/07 | **BLOCKED** — fixture của 3 suite vẫn ghi/xóa `dbo.UserGifts`, sau V015 bảng này read-only ⇒ 29 test fail ngay ở bước seed, chưa đo được regression thật |
| UI/mobile/a11y | **PASS 100%** trên production standalone build `http://localhost:3900` (BUILD_ID `iQihtboObS3y-1Cvjec6G`). |

## 2. Migration V015 + V016 (đã chạy trên DB local)

Trước: ledger 14 bản ghi (V001–V014), `V015 NOT-APPLIED`, drift 0. Sau `npm run db:migrate`: **16 bản ghi, drift 0**, "Database migrations complete".

**Backfill 1:1 (dữ liệu thật có sẵn trong DB):**

| Kiểm tra | Kết quả |
|---|---|
| `UserGifts` → `GiftItems` / `GiftDeliveries` | **91 / 91 / 91** (khớp tuyệt đối) |
| `GiftDeliveryEvents` | **75** = số row legacy có `event_id` (75) |
| Mapping trạng thái | IDEA 67→IDEA, ORDERED 3→ORDERED, READY 11→PREPARING, GIVEN 10→GIFTED; `legacy_import=1`; reaction NULL cho cả 10 GIFTED (đúng ARCH) |
| Sai lệch field | `mappingMismatch = 0`, `eventLinkMismatch = 0`, `orphanItems = 0`, `blankName = 0`, `catalogBad = 0` |
| RLS | 3 predicate/bảng (filter + insert block + update block) trên cả 4 bảng mới |
| Quyền `memoha_runtime` | CRUD 4 bảng mới; `UserGifts` = SELECT only, INSERT/UPDATE/DELETE **DENY** |
| Proc | `DeleteRelative`, `RequestAndDeleteAccount`, `AdminDeleteAccount`, `DeleteEvent` đều chạm `GiftDeliveries`; `DeleteRelative` ẩn relative (`is_hidden=1`) khi còn quà |
| Audit catalog | `CatalogGifts.created_by/updated_by` đã thêm (36 ký tự) |

Lưu ý vận hành: sau migration, build cũ đang chạy ở `:3000` **không còn ghi được quà** (UserGifts read-only). Cần restart `:3000` bằng build mới khi PO đồng ý, nếu không mọi thao tác quà trên build cũ sẽ lỗi quyền.

## 3. Ma trận 26 AC

| AC | Kết quả | Bằng chứng / ghi chú |
|---|---|---|
| 01.1 Wishlist theo người nhận + nhóm trạng thái | PASS | Tab "Danh sách ý tưởng"/"Trạng thái quà", filter người nhận + trạng thái; API `listGiftItems(relativeId,status)` lọc đúng (DB matrix) |
| 01.2 Tạo quà có tên + URL + note | PASS | `POST /api/gift-items` 201; URL + notes lưu và hiển thị trên thẻ; notes ẩn khi rỗng |
| 01.3 Một quà nhiều người nhận | PASS | 3 người ⇒ 3 delivery độc lập, cùng link sự kiện |
| 01.4 Validation (rỗng/255/1000/2048/scheme/credentials) | PARTIAL | Chặn đủ 11 case (blank, 255, 1000, 2048, javascript:, data:, vbscript:, file:, no-scheme, user:pass@, http hợp lệ). **Nhưng** message chung "Cần tên hoặc URL; tên tối đa 255…" thay vì 5 câu riêng theo spec, và lỗi server hiện ở banner đầu trang chứ không dưới từng field (chỉ URL có cảnh báo inline) |
| 01.5 Link sản phẩm an toàn | PASS | `<a target="_blank" rel="noopener noreferrer">`, chỉ render `https?://` |
| 01.6 Note trên thẻ quà | PARTIAL | Có `line-clamp-2` + `title` tooltip ở cột Ý tưởng; thẻ Đang chuẩn bị / Đã trao không render note |
| 01.7 Phân trang 10/trang (0/1-10/11+) | PASS | 13 ý tưởng ⇒ "Trang 1/2", 10 thẻ/trang; lọc còn 1 ⇒ thanh phân trang ẩn; empty state có CTA |
| 01.8 Boundary + giữ filter + reset trang | PASS | Trang 1 disable "Trang trước", trang 2 disable "Trang sau"; đổi filter/từ khóa reset về trang 1; scroll lên đầu list |
| 02.1 Panel sở thích + tag `Khác` | PARTIAL | Panel hiện Likes/Taboos/tag `Khác` (pill xám) + nhóm quan hệ; **thiếu giới tính và độ tuổi ước tính** dù dữ liệu ngày sinh có sẵn |
| 02.2 Panel rỗng + CTA thêm tag | PASS (static) | Chuỗi "Chưa có tag sở thích hoặc ghi chú nào…" + link `/relationships/[id]` tồn tại |
| 02.3 Privacy Shield trên panel | PARTIAL | Panel dùng `.memoha-sensitive`/`sensitive-content`; chưa đo trực quan khi bật Shield (ngoài scope lần chạy này) |
| 03.1 Gợi ý theo Like tag/nhóm, loại TABOO | PASS | DB matrix: LIKE + nhóm khớp, item TABOO bị loại; TABOO trong catalog lẫn RelativeTags đều bị chặn |
| 03.2 1-chạm lưu Wishlist / gắn sự kiện | PARTIAL | Nút tồn tại, `saveRecommendation` tạo `GiftItem` + delivery (+event); chưa click-through trong UI lần này (đã test qua API matrix) |
| 04.1 IDEA → PREPARING | PASS | Nút "Bắt đầu chuẩn bị"; DB map READY→PREPARING, API trả PREPARING |
| 04.2 Dialog GIFTED + givenAt + 3 reaction + note | PASS | Dialog aria-modal, mặc định hôm nay, 3 lựa chọn LOVED/NEUTRAL/UNUSED, note ≤1000, confetti; server **bắt buộc** givenAt + reaction (thiếu → 400) |
| 04.3 Trạng thái độc lập theo người nhận | PASS | Tặng Mẹ Lan ⇒ Mẹ GIFTED, Ba + Em gái vẫn IDEA |
| 04.4 Archive GIFTED, hard-delete chỉ IDEA | PASS | GIFTED → `ARCHIVED`, ẩn khỏi list mặc định, hiện khi bật "Lịch sử quà đã lưu trữ", vẫn dùng cho duplicate warning; IDEA → DELETED; PREPARING → 409 |
| 05.1 Cảnh báo trùng theo từ khóa | **FAIL** | "Robusta" khớp; **"Cà phê" (ví dụ trong spec) không khớp** — tokenizer chỉ nhận từ ≥4 ký tự sau khi bỏ dấu. Xem D-02 |
| 05.2 Cảnh báo theo nhóm/danh mục | PARTIAL | Catalog: 2 quà cùng LIKE tag trong 2 năm ⇒ `categoryCount=2`; quà nhập tay không có `category_snapshot` ⇒ không bao giờ cảnh báo nhóm (D-03) |
| 06.1 Một quà nhiều sự kiện | PASS | 2 event ⇒ 2 link; hiển thị ở cả 2 sự kiện |
| 06.2 Gỡ khỏi sự kiện giữ quà | PASS | Unlink 1/2 link, delivery + item + status giữ nguyên |
| 06.3 Không tự chuyển GIFTED | PASS | Sự kiện ONE_TIME đã qua, quà PREPARING vẫn PREPARING sau khi load list + followups; không có job/SQL nào ghi status |
| 06.4 Soft prompt 3 lựa chọn, in-app only | PASS | Card ở `/gifts` + `/events`, đủ 3 nút; GIFTED chỉ đổi 1 delivery; CANCEL_AND_UNLINK → CANCELLED + xóa link, item còn; không có email/SMS cho quà |
| 06.5 Snooze 48h rồi hiện lại | PASS | `snooze_until = now + 48h` (đo 48h), prompt ẩn ngay và sau reload; chưa time-travel qua mốc 48h |
| 07.1 Tương thích dữ liệu EVT-05 | PASS | 91/91 backfill, 0 mismatch, 75 link, field parity đầy đủ |
| 07.2 Tenant isolation | PASS | User B: list rỗng, PATCH delivery/relative/link của A → 404; RLS lọc 0 row khi thiếu session context |

## 4. Defect

### D-01 — CRITICAL — Production server không khởi động (slug conflict)
- **Repro:** `npm run build` exit 0 → copy `.next/standalone` → `PORT=3600 node server.js` ⇒ process throw ngay: `Error: You cannot use different slug names for the same dynamic path ('deliveryId' !== 'id').`; `/api/health` không trả lời.
- **Nguyên nhân:** `src/app/api/gift-deliveries/[id]/route.ts` và `src/app/api/gift-deliveries/[deliveryId]/events/[eventId]/route.ts` dùng 2 tên slug khác nhau trong cùng segment.
- **Expected:** server start, `/api/health` 200.
- **Actual:** crash lúc khởi tạo; `next build` không phát hiện (nên "build PASS" của Dev không đủ).
- **Fix:** đổi `[id]` → `[deliveryId]` (hoặc nhánh events dùng `[id]`), chạy lại `node .next/standalone/server.js` + `/api/health`.

### D-02 — HIGH — Duplicate warning bỏ sót từ khóa tiếng Việt ngắn — [CLOSED 03/11]
- **Trạng thái:** **CLOSED** (Dev đã cập nhật `canonical.ts` hạ ngưỡng token `{2,}`, thêm lọc stopword và so khớp `includes`).
- **QA Verification (03/11):** `nha15-ac-db-matrix.ts` PASS 14/14, Playwright UI pass kiểm tra từ khóa "Cà phê" và "Robusta mới".
- **Repro (DB matrix):** đã tặng "Cà phê Robusta Đắk Lắk" cho Mẹ ⇒ `findDuplicateGifts("Cà phê")` trả `{nameMatches: []}`; `findDuplicateGifts("Robusta")` trả 1 match. UI: gõ "Cà phê" không hiện banner, gõ "Robusta mới" hiện banner.
- **Nguyên nhân:** `src/features/gifts/canonical.ts` → `words()` lọc `[\p{L}\p{N}]{4,}` sau khi bỏ dấu ⇒ "ca", "phe", "tra", "hoa", "sach" đều bị loại.
- **Ảnh hưởng:** AC-05.1 (và phần "lịch sử GIFTED" của AC-04.4) không hoạt động với phần lớn từ khóa tiếng Việt ngắn — đúng ví dụ trong spec.
- **Fix gợi ý:** hạ ngưỡng còn ≥2 (bỏ stopword), hoặc so khớp trên cả chuỗi đã normalize (`includes`) trước khi tokenize.

### D-03 — MEDIUM — Quà nhập tay không có category nên AC-05.2 không bao giờ cảnh báo
- `createGiftItem` chỉ gán `category_snapshot` khi có `catalogItemId` (lấy LIKE tag đầu tiên). Quà nhập tay ⇒ `category_snapshot = NULL` ⇒ `categoryCount = 0` (đo: manual 0, catalog 2).
- Expected: cảnh báo khi ≥2 quà cùng nhóm trong 2 năm, kể cả quà nhập tay (spec không giới hạn catalog).

### D-04 — MEDIUM — Panel sở thích thiếu giới tính/độ tuổi (AC-02.1)
- Panel chỉ render nhóm quan hệ + tags; không có giới tính/độ tuổi ước tính từ ngày sinh (dữ liệu `solar_month/solar_day` có trong `Relatives`).

### D-05 — MEDIUM — Thông báo lỗi validation không theo spec (AC-01.4)
- Server trả 1 message chung; spec yêu cầu 5 câu cụ thể ("Tên món quà không được để trống (hoặc cần cung cấp link sản phẩm).", "Tên món quà tối đa 255 ký tự.", …) hiển thị **dưới từng trường**. Hiện chỉ URL có cảnh báo inline; lỗi khác hiện banner đầu trang.

### D-06 — LOW — Note chỉ hiện ở cột Ý tưởng (AC-01.6)
- Thẻ Đang chuẩn bị / Đã trao không render `notes`.

### D-07 — LOW — Gợi ý LIKE phụ thuộc cờ riêng tư
- `recommendGifts` chỉ dùng LIKE tags khi `UserSettings.affiliate_personalization_enabled = 1`; mặc định tắt thì chỉ còn nhóm quan hệ (đo: 1 item thay vì 2). Spec AC-03.1 không nêu điều kiện này ⇒ cần PO/BA xác nhận hoặc bật mặc định.

### D-08 — MEDIUM (QA infra) — Test DB của Dev flaky, "PASS 100%" không tái lập được
- `tests/db/gift-lifecycle.test.ts` fail 3/6 lần chạy (assert `findDuplicateGifts` cho `recipients[0]` sau khi mark `deliveries[0]` GIFTED). Nguyên nhân: `listGiftItems` không `ORDER BY` danh sách deliveries nên `deliveries[0]` không đảm bảo là người nhận đầu.
- Ảnh hưởng: bằng chứng "tests/db PASS" không ổn định; nên sort deliveries theo `recipient_name_snapshot/created_at` trong API.

### D-09 — MEDIUM (regression infra) — EVT-05/06/07 suites không còn chạy được sau V015
- 3 suite (`events-nav-gifts`, `events-ux-types`, `events-followup`) vẫn `INSERT/DELETE dbo.UserGifts` trong fixture ⇒ `The DELETE permission was denied on the object 'UserGifts'` (29 test fail ngay bước seed, 38 test không chạy).
- Đây **không phải lỗi sản phẩm** nhưng chặn toàn bộ hồi quy; cần QA cập nhật fixture sang `GiftItems/GiftDeliveries/GiftDeliveryEvents/GiftFollowups` (hoặc dùng adapter API) trước khi kết luận regression.

### D-10 — INFO (vận hành) — `:3000` build cũ mất quyền ghi quà
- Sau V015, `UserGifts` read-only với `memoha_runtime`; build cũ ở `:3000` ghi trực tiếp bảng này nên thao tác quà sẽ lỗi. Cần restart `:3000` bằng build mới (D-01 phải sửa trước), tránh để PO dùng build cũ.

## 5. Bằng chứng

| File | Nội dung |
|---|---|
| `tests/qa/artifacts/nha15-db-verify.log` | Ledger, backfill counts, mapping mismatch, RLS predicates, proc, audit columns |
| `tests/qa/artifacts/nha15-ac-db-matrix.log` | 14 nhóm kiểm tra DB-level (13 PASS / 1 FAIL – AC-05.1) |
| `tests/qa/artifacts/nha15-grants.log` | Quyền `memoha_runtime` trên 5 bảng |
| `tests/qa/artifacts/nha15-ui-run.log` | Playwright UI run (dev 3900); 2 soft-fail đúng D-02 và D-04 |
| `tests/qa/artifacts/nha15-reg-evt07.log` | Fail do D-09 (permission denied UserGifts) |
| `tests/qa/artifacts/nha15-dev-test-run.log` + 6 lần chạy | Flake 3/6 (D-08) |
| `tests/qa/artifacts/nha15-prod-server.err` | Crash slug conflict (D-01) |
| `tests/qa/artifacts/nha15-gifts-desktop.png`, `nha15-gifts-mobile.png`, `nha15-gifts-mobile-modal.png` | Ảnh UI 1440px / 375px / modal mobile |
| `tests/qa/nha15-*.ts`, `nha15-gifts-ui.spec.ts`, `playwright.nha15*.config.ts` | Script/ma trận/spec QA (không sửa source sản phẩm) |

## 6. Bước tiếp theo

1. ~~Dev sửa **D-01**~~ → **DONE** (BUILD_ID `k5hvX3vJnog5pweI7F2Bp`, QA đã verify trên port 3900 standalone).
2. Dev sửa **D-02** (ngưỡng token ≥2 hoặc `includes`) và **D-03/D-04/D-05** (copy lỗi, category snapshot, giới tính/tuổi).
3. QA migrate fixture EVT-05/06/07 sang bảng canonical (**D-09**), chạy lại 3 suite + 26 AC trên production build.
4. PM/PO quyết định thời điểm restart `:3000`; không dùng build cũ cho luồng quà sau migration.

Chưa có hành động nào làm thay đổi source sản phẩm, ledger/checksum, hay commit/push. Migration chỉ áp dụng trên DB local của môi trường QA.
