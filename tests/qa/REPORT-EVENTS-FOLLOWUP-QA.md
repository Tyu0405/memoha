# EVT-07-QA — Báo cáo kết quả (retest build `4_kOWv_vDFTFwC_42mibo`)

Ngày: 2026-11-02 · QA · DB local `memoha` · production build `4_kOWv_vDFTFwC_42mibo` chạy isolated ở `http://127.0.0.1:3200` (`node .next/standalone/server.js`) · `:3000` vẫn là process cũ của PO (xem §8).

> Vòng đầu (build `kFTPqZYfCJ55CeA7lgA4J`): 24/26 AC, 2 Medium (D-16, D-17). **Vòng retest sau fix: 26/26 AC PASS, 0 Critical/High/Medium mở → SIGN-OFF EVT-07 trong phạm vi QA local.**

## Kết luận

**26/26 AC PASS — sign-off.** `EVT7-D-16` và `EVT7-D-17` **CLOSED**, kiểm độc lập trên build mới. Còn 2 quan sát **Low** (D-18 copy, D-19 literal ngoặc) không chặn AC.

### Kết quả retest 02/11 (build `4_kOWv_vDFTFwC_42mibo`) — chạy 2 lần, cùng kết quả

Lần 2 (sau khi PM yêu cầu xác nhận lại focused repro): focused `evt7-escape-probe` 4/4, `AC-03.1` + `AC-04.6b` 2/2, `EVT-07 lưu từ drawer` (fixture hồi quy EVT-06) 1/1, EVT-07 **28/28**, EVT-05 **39/39**, EVT-06 **33/34** + AC-09.2 PASS (dev+stub) — log `artifacts/evt07-repro-focused.log`, `evt07-retest2-evt07.log`, `evt07-retest2-evt05.log`, `evt07-retest2-evt06.log`.

| Suite | Kết quả | Log |
|---|---|---|
| EVT-07 `events-followup.spec.ts` (26 AC + visual + reduced motion) | **28/28 PASS** (56,6 s) | `artifacts/evt07-retest-final.log` |
| EVT-05 hồi quy `events-nav-gifts.spec.ts` | **39/39 PASS** (50,8 s) | `artifacts/evt07-retest-evt05.log` |
| EVT-06 hồi quy `events-ux-types.spec.ts` (production build) | **33/34 PASS** — AC-09.2 bị loại vì cần dev+stub | `artifacts/evt07-retest-evt06-full.log` |
| AC-09.2 trên Next dev + `MAIL_SENDER_QA_TRANSPORT=stub` (isolated, DB local, key ephemeral) | **PASS** — PUT 200, test 200, `lastTestSucceeded=true`, recipient `example.test`, zero leak | `artifacts/evt07-retest-ac092-devstub.log` |
| `npx tsc --noEmit` | exit 0 | — |

**Bằng chứng fix:**
- D-16 (`sessionStorage memoha:event-created` + filter ALL + refetch): probe3 → `POST 201`, `filter=ALL`, thẻ mới hiện sau 300 ms, toast 3 s; probe4 (submit rỗng trước, rồi lưu) → 2 thẻ, đúng 1 thẻ khớp tiêu đề.
- D-17 (`defaultPrevented` + `stopPropagation` ở picker): probe Escape (có/không active option) → `drawer=1 options=0 url=/events/new`; `AC-04.6b` PASS.

## 1. Ledger & migration

| Bước | Kết quả |
|---|---|
| Trước migrate: `schema_migrations` V001–V013 vs file | **drift 0** (sha256 sau chuẩn hóa CRLF), V014 NOT-APPLIED |
| Sửa ledger/checksum/migration cũ | **Không** |
| `npm run db:migrate` | **Database migrations complete** (applied 014) |
| Sau migrate | **drift 0**, 14 bản ghi; `seed_code varchar(16)`, `UX_UserEventTypes_User_SeedCode`, `UserEventTypeSeedState` + 3 RLS predicate |
| Backfill dữ liệu | 22 user ACTIVE → 22 seed-state, 110 type (5/user), **0** sự kiện `event_type_id NULL` |

> Lần chạy trước bị chặn vì V014 tham chiếu `seed_code` trong cùng batch với `ALTER TABLE` (SQL 207). Dev đã chuyển sang dynamic SQL; QA xác nhận bản mới apply sạch trong transaction đầu tiên.

## 2. Kết quả test

| Hạng mục | Kết quả |
|---|---|
| `tests/qa/events-followup.spec.ts` (26 AC + 2 evidence) | **27 PASS / 1 FAIL** (51,0 s) |
| EVT-05 hồi quy `events-nav-gifts.spec.ts` | **39/39 PASS** (48,6 s) |
| EVT-06 hồi quy `events-ux-types.spec.ts` (vòng đầu) | 32/34 PASS — 1 do `EVT7-D-16`, 1 do môi trường (AC-09.2) |
| `npx tsc --noEmit` | exit 0 |
| BUILD_ID | `kFTPqZYfCJ55CeA7lgA4J` (`.next`), phục vụ ở `:3100` |

### AC theo US

| AC | Kết quả | Ghi chú |
|---|---|---|
| AC-01.1 typography + contrast AA | PASS | h1 30px/1.2, mọi mẫu text ≥ 4.5:1 (đo computed style) |
| AC-01.2 nút "Loại dịp lễ" compact | PASS | font 12,8px, padding ≤ 8px, icon `Tag` stroke 1.5, thấp hơn nút chính |
| AC-01.3 mặc định "Trong tháng này" | PASS | value `MONTH`, chỉ thẻ có nextOccurrence trong tháng |
| AC-01.4 empty state tháng | PASS | đúng title/subtitle, icon lịch, "Xem tất cả sự kiện" → ALL, "+ Thêm sự kiện" |
| AC-01.5 đổi mốc thời gian | PASS | 30 ngày / ALL / MONTH, số đếm khớp (literal "(N)" xem D-19) |
| AC-02.1 5 loại seed sửa/xóa được | PASS | đủ Sửa/Xóa, không còn "Hệ thống cố định" |
| AC-02.2 đổi tên loại seed | PASS | UI + `display_name` trong DB |
| AC-02.3 đồng bộ nhãn sự kiện | PASS | 3 thẻ + dropdown lọc + select trong form đổi theo |
| AC-02.4 chặn xóa loại đang dùng | PASS | UI chặn, API 409 `EVENT_TYPE_IN_USE` + `usedEventsCount`, không auto-remap (0 sự kiện NULL type) |
| AC-02.5 xóa loại rỗng | PASS | 204, biến mất khỏi popup + dropdown + DB |
| AC-02.6 tenant isolation + seed user mới | PASS | A đổi tên/xóa không ảnh hưởng B; user mới qua consent nhận đủ 5 loại + seed-state |
| AC-03.1 lưu qua drawer + list cập nhật | ~~FAIL~~ → **PASS** (retest §7) | Vòng đầu FAIL 3/3 (D-16); sau fix PASS: 201 → filter ALL → thẻ mới <300 ms |
| AC-03.2 lưu qua `/events/new` | PASS | redirect `/events`, thẻ mới hiện |
| AC-03.3 toast thành công | PASS | `Đã tạo sự kiện '<tên>' thành công.`, tự ẩn sau ~3 s |
| AC-03.4 lỗi server giữ form | PASS | 500 → drawer mở, title/địa điểm giữ nguyên, alert hiện, nút bấm lại được |
| AC-03.5 chặn tiêu đề rỗng/toàn khoảng trắng | PASS | không phát sinh POST, alert inline (copy xem D-18) |
| AC-04.1 picker thay pill | PASS | combobox `Tìm người liên quan`, placeholder, listbox `aria-multiselectable` |
| AC-04.2 tìm không dấu + biệt danh | PASS | `ba`→Nguyễn Văn Ba (Ba yêu), `lan`→Trần Thị Lan (Mẹ Lan), `tuan`→Lê Văn Tuấn, kèm nhóm |
| AC-04.3 chip đa chọn | PASS | chip có tên + nút `Bỏ chọn …`, chọn tiếp người thứ 3 OK |
| AC-04.4 bỏ chọn | PASS | chip mất, payload chỉ còn 1 id, DB đúng người |
| AC-04.5 cảnh báo kiêng kỵ | PASS | chọn người có tag TABOO → khối cảnh báo hiện "Dị ứng phấn hoa"; bỏ chọn → ẩn |
| AC-04.6 bàn phím + mobile 375px | ~~FAIL~~ → **PASS** (retest §7) | Vòng đầu `Escape` đóng cả drawer (D-17); sau fix chỉ đóng dropdown |
| AC-05.1 quà gắn dịp | PASS | tên quà/người nhận/trạng thái, link `/gifts?eventId=…&relativeId=…`, "Gỡ gắn" 200 → `event_id NULL`, row giữ |
| AC-05.2 Privacy Shield | PASS | `data-quick-blur=true` → `filter: blur(7px)`, tắt → `none` |
| AC-05.3 reduced motion | PASS | card `animation-name: none`, transition ≤ 0.01s, drawer hiện ngay |
| AC-05.4 điều hướng + toàn vẹn DB | PASS | Quà Tặng ngay dưới Sự kiện, `/events/new` 200, V001–V014 checksum khớp ledger |

## 3. Defect

| ID | Mức | Nội dung | Repro |
|---|---|---|---|
| ~~**EVT7-D-16**~~ **CLOSED** | ~~Medium~~ | Sau khi lưu sự kiện từ drawer, trang `/events` quay lại `timeFilter = MONTH` (mất trạng thái ALL/toast) ⇒ sự kiện vừa tạo (mặc định lặp 1/1) không hiện, người dùng tưởng "chưa thêm được" — đúng hiện tượng PO báo. Xảy ra khi danh sách được mount lại sau `router.back()` (fixture EVT-06 có sẵn sự kiện trong tháng + quà + nhắc). | `npx playwright test -c tests/qa/playwright.qa.config.ts tests/qa/events-ux-types.spec.ts -g "EVT-07 lưu từ drawer"` → FAIL 3/3; ảnh `test-results/events-ux-types-US-04-draw-0f1fa-…/test-failed-1.png` (filter "Trong tháng này", 1 thẻ cũ, không có thẻ mới). QA fixture nhẹ PASS 3/3 ⇒ lỗi phụ thuộc thời điểm mount. Hướng sửa: giữ trạng thái đã tạo (sessionStorage `memoha:event-created` + filter ALL) qua remount, hoặc chỉ reset filter sau khi list đã refetch có sự kiện mới. |
| ~~**EVT7-D-17**~~ **CLOSED** | ~~Medium (a11y)~~ | Trong ô "Người liên quan", `Escape` đóng dropdown **và** đóng drawer (`router.back()`), mất dữ liệu form. Handler `keydown` ở `document` trong `new-event-form.tsx` không bị `stopPropagation` của picker chặn. | `npx playwright test -c tests/qa/playwright.probe.config.ts -g "probe2"` → `drawer=0 options=0 url=/events`; test `AC-04.6b` trong `events-followup.spec.ts` FAIL. Hướng sửa: bỏ qua Escape ở handler drawer khi `relativeOpen`, hoặc dùng capture + `defaultPrevented`. |
| EVT7-D-18 | **Low (mở)** | Copy lệch spec: khối cảnh báo ghi "⚠️ Điều kiêng kỵ của người liên quan:" (spec: "⚠️ Lưu ý điều kiêng kỵ của người liên quan"); tiêu đề rỗng hiện "Tiêu đề sự kiện không được để trống." trong khi `onInvalid` lại đặt "Vui lòng nhập tên sự kiện." (2 câu cho cùng một lỗi). | UI `/events/new` |
| EVT7-D-19 | **Low (mở)** | Tiêu đề đếm hiển thị "Tất cả sự kiện 3" (không có ngoặc) so với literal "Tất cả sự kiện (N)" trong AC-01.5. | `/events`, chọn "Tất cả thời gian" |

Đã đóng từ vòng trước: EVT-D-07…D-14 (đã retest trong EVT-05 39/39).

## 4. Hồi quy EVT-05 / EVT-06 (cập nhật test theo thiết kế mới)

5 test EVT-05 và 4 test EVT-06 phải sửa vì thay đổi có chủ đích của EVT-07, không phải lỗi sản phẩm:
- Mặc định lọc `MONTH` và câu empty-state mới → thêm `showAll()` trước khi đếm thẻ.
- Pill người liên quan → searchable picker (AC-04.1) → chuyển assertion sang combobox/chip.
- Bộ lọc loại dịp giờ theo `event_type_id` → fixture EVT-05 phải seed 5 loại (V014) và ghi `event_type_id`; thêm dọn `UserEventTypeSeedState` khi xoá user.
- AC-05.1 floating label: chờ hết transition 160 ms trước khi đo.
- AC-09.2 (mail) chỉ chạy trên dev + `MAIL_SENDER_QA_TRANSPORT=stub`, không chạy trên production build.

## 5. Giới hạn kiểm thử

- Không có baseline pixel-diff với ảnh PO (chỉ đối chiếu cấu trúc/text/kích thước + ảnh chụp desktop 1185×800, mobile 375×844).
- Không gửi mail thật; AC-09.2 chỉ kiểm ở chế độ stub (đã PASS ở vòng EVT-06).
- Chưa kiểm tải lớn/N+1; chưa kiểm trình duyệt khác Chromium.
- Test seed dữ liệu vào DB local và dọn sau khi chạy; `:3000` vẫn là build cũ phục vụ PO.

## 6. Evidence

- `tests/qa/events-followup.spec.ts` (26 AC + evidence) · `tests/qa/playwright.evt7.config.ts`
- `tests/qa/artifacts/evt07-events-desktop.png`, `evt07-events-mobile.png`, `evt07-drawer-mobile.png`
- `tests/qa/evt07-ledger-verify.ts` (drift 0) · `evt07-v014-verify.ts` (objects + backfill) · `evt07-v014-probe.ts` (lỗi 207 cũ)
- `tests/qa/evt7-escape-probe.spec.ts` + `playwright.probe.config.ts` (repro D-17)
- `test-results/events-ux-types-US-04-draw-…/` (repro D-16, ảnh + trace)
- `tests/qa/evt07-ac-traceability.csv`

Không sửa implementation/migration/ledger; không reset/commit/push; không đọc/in `.env*` hay secret.

## 7. Retest sau fix D-16/D-17 — chi tiết

**Môi trường:** DB local `memoha` (V001–V014, drift 0), env nạp từ `.env.local` bằng `--env-file` (không đọc/in giá trị), production build `4_kOWv_vDFTFwC_42mibo` copy sang `D:\Project_hoangdn\qa-evt07-iso` và chạy `node .next/standalone/server.js` ở `127.0.0.1:3200`; dev+stub chạy ở `127.0.0.1:3400` trong bản copy `qa-evt07-dev` (key 32 bytes sinh trong RAM, không ghi ra đĩa).

**Điều chỉnh test (QA-owned, không sửa implementation):** trong `events-ux-types.spec.ts` (case "EVT-07 lưu từ drawer"), sau `page.reload()` phải chọn lại "Tất cả thời gian" rồi mới đếm thẻ. Lý do: form mặc định `SOLAR_ANNUAL` 01/01 nên lần xuất hiện kế tiếp không nằm trong tháng hiện tại, còn sau F5 bộ lọc về mặc định `MONTH` theo AC-01.3 — hành vi đúng thiết kế, assertion cũ sai. Trước khi sửa assertion, test FAIL đúng ở dòng sau reload (0 thẻ) chứ không phải ở bước trước F5 → xác nhận D-16 đã hết.

**Quan sát thêm (Low, không mở defect):** người dùng tạo sự kiện bằng giá trị mặc định (01/01 hằng năm) rồi F5 sẽ không thấy sự kiện đó dưới bộ lọc mặc định "Trong tháng này". Đúng AC-01.3 + AC-03.1 nhưng dễ gây nhầm; đề xuất PO cân nhắc default ngày = hôm nay cho lần tạo đầu.

## 8. Tình trạng `:3000` (server của PO) và cách phục hồi

| Kiểm tra | Kết quả |
|---|---|
| Process | PID **17296** `node_modules/next/dist/bin/next start -p 3000 -H 127.0.0.1` (start trước lần build 15:32) |
| `GET /api/health`, `/login` | 200 |
| CSS chunk trong HTML | `/_next/static/chunks/3mixkkfmnotz7.css` → **500** (file của build cũ đã bị build mới thay thế) |
| CSS chunk của build hiện tại `31v2cquw8_0rm.css` | **404** trên `:3000` (process đang phục vụ dist cũ) |
| JS chunks | 200 (trùng tên nên vẫn tải được) |
| Kết luận | `:3000` là process cũ giữ manifest trong RAM; `.next` trên đĩa đã là `4_kOWv_vDFTFwC_42mibo` ⇒ CSS 500, giao diện vỡ |

**Cách phục hồi đã kiểm chứng (chưa thực hiện trên `:3000`):** chạy thử `next start -p 3500` từ repo → `/login` 200, CSS `31v2cquw8_0rm.css` 200. Vậy chỉ cần restart process `:3000` bằng build hiện tại:
1. `Stop-Process -Id 17296` (sau khi PO/PM đồng ý thời điểm, vì PO đang dùng).
2. `cd D:\Project_hoangdn\memoha; node .next/standalone/server.js` với `PORT=3000 HOSTNAME=127.0.0.1` (khuyến nghị, vì `output: standalone` khiến `next start` cảnh báo), hoặc `npx next start -p 3000`.
3. Kiểm tra `/api/health` 200, `/login` 200 và CSS 200 trước khi báo PO.
Cho tới lúc đó PO có thể dùng build QA đã kiểm ở `http://127.0.0.1:3200`.

**Không** rebuild thêm vào `.next` của repo khi `:3000`/`:3100` còn chạy từ đó; QA đã tách build sang thư mục riêng nên các lần chạy sau không ảnh hưởng server của PO.

**Phân công (02/11):** Developer tự điều tra/phục hồi `:3000`, cam kết không restart/kill `:3000`/`:3100`, không đổi worktree/DB; QA giữ nguyên build isolated (`qa-evt07-iso`, `qa-evt07-dev`) và đã gửi sign-off để PM quyết định thời điểm phục hồi.
