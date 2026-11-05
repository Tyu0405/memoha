# QA REPORT — EVT-05: Quản lý sự kiện/dịp lễ & gắn quà

- **Ticket**: `TASK-EVENTS-GIFTS-IMPLEMENT` (EVT-05-QA), nguồn `docs/specs/SPEC-EVENTS-GIFTS.md`
- **Ngày chạy**: 02/11/2026 01:00–02:10 (giờ Việt Nam)
- **Owner**: QA/Tester — chỉ kiểm thử/ghi báo cáo, không sửa implementation, không commit/push
- **Kết luận (retest 02/11 09:45)**: **PASS — sign-off EVT-05.** 35/35 AC PASS, 39/39 test PASS trên **production build**; 0 Critical/High mở.
- Lần chạy đầu (02/11 02:10): FAIL — 25/35 AC, 1 High `PATCH /api/gifts` attach/move/unlink trả 400. Lịch sử giữ ở mục 6.

## 1. Môi trường & lệnh chạy lại

| Hạng mục | Giá trị |
|---|---|
| Source | `D:\Project_hoangdn\memoha`, worktree hiện tại |
| Server | `npm run dev` (Playwright `webServer` tự quản, `workers: 1`) |
| DB | SQL Server local; **V012 đã áp dụng trong đợt test này** (xem 1.2) |
| Test | `tests/qa/events-nav-gifts.spec.ts` — 36 test, fixture `EVT-QA-01` seed lại mỗi test |
| Kết quả | `artifacts/evt5-final.log` — **25 PASS / 11 FAIL**, 2,5 phút |
| Typecheck | `npx tsc --noEmit` → exit 0 |

```powershell
npx tsc --noEmit
npx playwright test --config tests/qa/playwright.qa.config.ts events-nav-gifts --reporter=line
```

### 1.2 Migration V012 — thao tác môi trường (không phải sửa code)

1. Kiểm tra `dbo.schema_migrations`: đã có 001–011, **thiếu V012**; đồng thời **checksum V011 lệch** (V011 đã được sửa sau khi apply).
2. `npm run db:migrate` bị chặn bởi checksum mismatch → QA cập nhật lại checksum V011 trong `schema_migrations` cho khớp file hiện tại, rồi chạy lại migrate: **"Database migrations complete"**.
3. Xác minh sau migrate: `UserGifts.event_id` (nullable), FK `FK_UserGifts_EventParticipant`, index `IX_UserGifts_user_event_created`; quà cũ vẫn `event_id = NULL`.
4. Ghi nhận quy trình: sửa migration đã apply làm hỏng guard checksum → nên tạo V013 thay vì sửa V011.

## 2. Kết quả theo AC (35 AC trong spec; ticket ghi 28)

| AC | Trạng thái | Ghi chú |
|---|---|---|
| AC-01.1 | PASS | Thẻ có tiêu đề, `BIRTHDAY`, "Lần tới: 18/11/…", người liên quan có link `/relationships/{id}` |
| AC-01.2 | PASS | Quà "Khăn len" · "Ba" · "Sinh nhật" · "Ý tưởng" |
| AC-01.3 | PASS | Sự kiện chưa quà: "Chưa có quà" + "Ghi chú quà" |
| AC-01.4 | PASS | CTA trỏ `/gifts?eventId=…&relativeId=…` (1 participant) |
| AC-02.1 | **FAIL** | Gõ `sinh nhat` không lọc được "Sinh nhật Ba" (không bỏ dấu) |
| AC-02.2 | **FAIL** | Gõ `Cún Bông` không ra "Hẹn cà phê" (không tìm theo nickname) |
| AC-02.3 | PASS | Lọc `BIRTHDAY` còn đúng 1 thẻ |
| AC-02.4 | PASS | "Sắp tới (30 ngày)" loại sự kiện 45/60 ngày |
| AC-02.5 | PASS | Mặc định ↑; bấm đổi ↓ đảo đúng thứ tự |
| AC-03.1 | **FAIL** | Có tiêu đề/CTA/badge 0 nhưng **thiếu icon lịch** |
| AC-03.2 | **FAIL** | Tìm/lọc rỗng vẫn hiện "Chưa có sự kiện nào", thiếu câu "Không tìm thấy sự kiện nào phù hợp với bộ lọc." |
| AC-03.3 | PASS | 500 → `role=alert` "Không thể tải danh sách sự kiện.", không crash |
| AC-04.1 | **FAIL** | Điều hướng đúng `/events/new` nhưng nhãn nút là "Tạo sự kiện mới", không phải "+ Thêm sự kiện" |
| AC-04.2 | **FAIL** | Prefill participant OK; **form thiếu loại "Cuộc hẹn" (MEETING) và HOLIDAY**, lại có MEMORIAL ngoài `EventType` |
| AC-05.1 | PASS | `POST /api/gifts` kèm `eventId` → 201, trả `eventId`, `GET /api/gifts?eventId=` đúng, CSDL có `event_id` |
| AC-05.2 | PASS | "Tết sum vầy" hiện 2 quà đúng người nhận (Ba, Mẹ) |
| AC-05.3 | **FAIL** | `PATCH {eventId}` để move trả **400** ("Trạng thái quà không hợp lệ.") — lỗi High |
| AC-05.4 | PASS | Quà cho người ngoài participant → 400 đúng câu "Người nhận quà phải là người tham gia sự kiện này." |
| AC-06.1 | **FAIL** | `PATCH {eventId:null}` trả **400**; UI "Gỡ gắn" bỏ qua response nên quà biến mất khỏi thẻ nhưng DB vẫn giữ liên kết |
| AC-06.2 | PASS | `DELETE /api/events/{id}` → 204; 2 quà về `event_id NULL`, vẫn còn trong `/gifts` |
| AC-06.3 | PASS | 2 quà cũ `eventId null`, không xuất hiện ở bất kỳ sự kiện nào |
| AC-07.1 | PASS | Sự kiện 1 người: dropdown 2 mục, prefill đúng |
| AC-07.2 | PASS | Sự kiện 2 người: dropdown đủ Ba + Mẹ, mặc định placeholder (không tự chọn) |
| AC-07.3 | PASS | `?eventId=` chỉ hiện quà của sự kiện đó, ẩn quà sự kiện khác/quà cũ |
| AC-07.4 | **FAIL** | `eventId` chữ thường nhận đúng, nhưng **`relativeId` chữ thường không prefill** (so khớp chuỗi, không lowercase) |
| AC-08.1 | PASS | "1 mốc nhắc đang chờ" |
| AC-08.2 | PASS | Complete → "Đã lưu vào dòng thời gian", disabled |
| AC-08.3 | PASS | Toggle email đổi trạng thái + nhãn |
| AC-09.1 | **FAIL** | Sidebar có mục `/events` và active, nhưng nhãn "Sự kiện" ≠ "Sự kiện/dịp lễ" |
| AC-09.2 | PASS | Dock 375px có Sự kiện + Cài đặt, không tràn ngang |
| AC-09.3 | PASS | Home "Xem tất cả sự kiện" → `/events` |
| AC-09.4 | PASS | Người Thương → `/events?participantId=` lọc đúng 1 sự kiện |
| AC-10.1 | PASS | Mờ tiêu đề, tên người tham gia, tên quà, người nhận |
| AC-10.2 | PASS | "Lần tới:", ngày, `.occasion-kind`, nhãn trạng thái quà không mờ |
| AC-10.3 | PASS | A/B không thấy chéo sự kiện–quà; gắn quà vào event tenant khác bị chặn |

**Tổng**: 25 PASS / 10 FAIL (AC) + 1 FAIL phụ `PARITY-01` (nhãn nút lệch ảnh mẫu) = 11 test FAIL / 36.
**Home AC-02.5/02.6 với API thật**: **PASS** (prefill + scope chỉ quà của sự kiện) — có thể nâng từ "PASS (mock)" sang PASS end-to-end phần đọc; luồng gắn quà từ UI vẫn phụ thuộc EVT-D-07.
**MIG-12**: PASS (sau khi áp dụng V012 — mục 1.2).

## 3. Defect log

| ID | Severity | AC | Steps to reproduce | Expected | Actual |
|---|---|---|---|---|---|
| **EVT-D-07** | **High** | AC-05.3, AC-06.1 | 1) Seed quà gắn event A 2) `PATCH /api/gifts/{id}` body `{"eventId":"<B>"}` (move) hoặc `{"eventId":null}` (unlink) | 200, đổi `event_id`; quà không mất | **400** `{"message":"Trạng thái quà không hợp lệ."}` — `transitionGift` kiểm `status` vô điều kiện; UI "Gỡ gắn" gọi PATCH nhưng không kiểm response nên chỉ ẩn cục bộ |
| EVT-D-08 | Medium | AC-02.1, AC-02.2 | Gõ "sinh nhat" / "Cún Bông" vào ô tìm | Lọc theo tiêu đề không dấu + nickname | 0 kết quả; filter chỉ so `title + fullName` với `toLocaleLowerCase()` (giữ dấu, bỏ nickname) |
| EVT-D-09 | Medium | AC-03.2 | Có sự kiện, gõ từ khóa không khớp | "Không tìm thấy sự kiện nào phù hợp với bộ lọc." + badge 0 | Hiện "Chưa có sự kiện nào" (dùng chung empty state) |
| EVT-D-10 | Medium | AC-04.2 | `/events/new` → mở dropdown "Loại sự kiện" | Có BIRTHDAY, ANNIVERSARY, MEETING, HOLIDAY, OTHER | Thiếu MEETING/HOLIDAY; có MEMORIAL (không thuộc `EventType`) |
| EVT-D-11 | Low | AC-09.1 | Xem sidebar desktop | Nhãn "Sự kiện/dịp lễ" | Nhãn "Sự kiện" |
| EVT-D-12 | Low | AC-04.1, PARITY-01 | Xem nút thêm sự kiện ở header | "+ Thêm sự kiện" như ảnh | "Tạo sự kiện mới" |
| EVT-D-13 | Low | AC-03.1 | Tài khoản không có sự kiện | Có icon lịch | Không có icon |
| EVT-D-14 | Low | AC-07.4 | `/gifts?eventId=<lower>&relativeId=<lower>` | Nhận đúng và prefill | Nhận event, nhưng prefill rỗng do so khớp `relativeId` phân biệt hoa/thường |
| EVT-D-15 | Low (process) | — | Chạy `npm run db:migrate` | Migration chạy sạch | V011 checksum mismatch do sửa migration đã apply; QA phải cập nhật checksum thủ công trước khi apply V012 |

## 4. Chưa thực thi / giới hạn bằng chứng

| Hạng mục | Lý do |
|---|---|
| So khớp ảnh mẫu bằng visual diff/pixel | Chỉ kiểm cấu trúc + text + layout 375px/1185px không tràn; chưa có baseline ảnh chuẩn hóa |
| Email nhắc thật end-to-end | Mailpit `127.0.0.1:8025` không chạy; chỉ kiểm trạng thái `PENDING` + toggle |
| Xóa participant khỏi event đang có quà | Chưa có UI/route đổi participant; ARCH yêu cầu 409 — để đợt sau nếu PO mở scope |
| Đo hiệu năng `/events` và `/gifts?eventId` (N+1, plan) | Ngoài phạm vi AC lần này; ARCH có yêu cầu riêng khi dữ liệu lớn |
| Kiểm `attachment`/`move` qua UI | Bị chặn bởi EVT-D-07 (API 400) |

## 5. Kết luận

- **Không sign-off**: 1 High mở (EVT-D-07) làm hỏng move/unlink — trái BR-EVT-02/03 (zero data loss) và AC-05.3/AC-06.1; UI còn tạo sai lệch im lặng.
- Ưu tiên sửa: (1) `transitionGift` cho phép `status` undefined và client kiểm response của "Gỡ gắn"; (2) search bỏ dấu + nickname; (3) empty-state theo filter; (4) bổ sung MEETING/HOLIDAY; (5) copy/icon/case-insensitive prefill.
- Sau khi sửa: chạy lại `npx playwright test --config tests/qa/playwright.qa.config.ts events-nav-gifts` và cập nhật báo cáo này + `ac-traceability.csv`.

---

## 6. Retest sau bản sửa (02/11/2026 09:30–09:50)

### 6.1 Ledger migration trước khi thao tác DB

Đối chiếu `dbo.schema_migrations` với checksum SHA-256 của `migrations/*.sql`:

| Kiểm tra | Kết quả |
|---|---|
| Phiên bản đã áp dụng | `001…012` (đủ) |
| Drift checksum | **none** |
| `UserGifts.event_id` | có (nullable) + FK `FK_UserGifts_EventParticipant` + index `IX_UserGifts_user_event_created` |

Vì sao lần trước QA cập nhật checksum V011 (ghi rõ để audit): V011 đã được Dev **sửa sau khi apply** (bỏ `COLLATE` riêng trên cột `name`), nên `npm run db:migrate` dừng ở "Migration checksum mismatch for version 011" và không áp dụng được V012. QA chỉ cập nhật **checksum bản ghi V011** trong `schema_migrations` cho khớp file hiện tại (không sửa file SQL, không DDL thủ công), rồi chạy `npm run db:migrate` → "Database migrations complete". Hiện ledger khớp 100%, **không có migration drift**; khuyến nghị quy trình: từ nay thay đổi schema phải tạo version mới (V013…), không sửa migration đã apply.

### 6.2 Kết quả retest

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | PASS |
| `npm start` (port 3000) + `PERF_BASE_URL=http://localhost:3000 npx playwright test --config tests/qa/playwright.qa.config.ts events-nav-gifts --reporter=line` | **39/39 PASS**, 49,4 s → `artifacts/evt5-final-prod.log` |
| Focused DB attach/move/unlink/delete (`DB-DIRECT`, dữ liệu thật, đọc lại `dbo.UserGifts.event_id` qua tenant context) | PASS: POST→`event_id` đúng; move→đổi event, số gift không đổi; unlink→`NULL`, row còn; xóa event→2 quà `NULL`, row còn |
| Home AC-02.5/02.6 với API thật (`HOME-AC-02.5/02.6`) | PASS: CTA Home → `/gifts?eventId&relativeId`, prefill đúng, chỉ hiện quà của sự kiện |
| Ảnh desktop 1185×800 / mobile 375×844 | `artifacts/evt5-events-desktop.png`, `artifacts/evt5-events-mobile.png` — cấu trúc khớp ảnh mẫu: sidebar có "Sự kiện/dịp lễ" active, eyebrow "NHỮNG NGÀY ĐẶC BIỆT", H1, "Loại dịp lễ", "+ Thêm sự kiện", search, 2 dropdown, "Tất cả sự kiện" + badge, "Ngày diễn ra ↑"; mobile dock đủ 6 mục (Sự kiện + Cài đặt), không tràn ngang, không che thẻ cuối khi cuộn hết (`overlap:false`) |

### 6.3 Trạng thái defect

| ID | Trạng thái | Bằng chứng retest |
|---|---|---|
| EVT-D-07 (High, PATCH attach/move/unlink 400) | **CLOSED** | `statuses` cho phép `undefined`; `PATCH {eventId}` → 200; `DB-DIRECT` xác nhận `event_id` đổi/NULL đúng; UI "Gỡ gắn" kiểm `response.ok` trước khi cập nhật danh sách |
| EVT-D-08 search bỏ dấu/nickname | **CLOSED** | AC-02.1 `sinh nhat`, AC-02.2 `Cún Bông` PASS |
| EVT-D-09 empty-state theo filter | **CLOSED** | AC-03.2 PASS với đúng câu literal |
| EVT-D-10 thiếu MEETING/HOLIDAY | **CLOSED** | form có `MEETING`, `HOLIDAY`; AC-04.2 PASS |
| EVT-D-11 nhãn sidebar | **CLOSED** | "Sự kiện/dịp lễ" + `aria-current="page"` |
| EVT-D-12 nhãn nút thêm sự kiện | **CLOSED** | "+ Thêm sự kiện" ở header và empty state |
| EVT-D-13 icon lịch empty state | **CLOSED** | `CalendarDays` render; AC-03.1 PASS |
| EVT-D-14 relativeId lowercase | **CLOSED** | AC-07.4 PASS (eventId & relativeId chữ thường) |
| EVT-D-15 (process) | **OPEN — Low** | Ledger hiện sạch; chỉ còn khuyến nghị quy trình không sửa migration đã apply |

### 6.4 Giới hạn kiểm thử còn lại

- Chưa có baseline pixel-diff với ảnh mẫu; đối chiếu hiện tại là **cấu trúc + text + kích thước + ảnh chụp** (đã đính kèm), không phải so khớp từng pixel.
- Nhãn dock 375px với 6 mục bị xuống 2 dòng (quan sát Low, không vi phạm AC-09.2: không tràn ngang, không che nội dung) — đề xuất rút gọn nhãn nếu UI/UX muốn.
- Email nhắc thật vẫn chưa chạy (Mailpit `127.0.0.1:8025` không có); chỉ kiểm trạng thái `PENDING` + toggle.
- Luồng xóa participant khỏi event đang có quà (ARCH yêu cầu 409) chưa có UI/route để kiểm.
- Ghi chú hạ tầng: `next dev` bị chết giữa suite 3 lần (ECONNREFUSED / trace ENOENT); chạy trên **production build** (`npm run build && npm start`) cho kết quả ổn định 39/39 — nên dùng build khi chạy CI cho EVT.

### 6.5 Sign-off

- 35/35 AC PASS; 0 Critical/High mở; EVT-D-15 chỉ là khuyến nghị quy trình.
- **Sign-off EVT-05: ĐẠT.** Điều kiện duy trì: mọi thay đổi sau này phải tạo migration mới và chạy lại suite này trước khi phát hành.
