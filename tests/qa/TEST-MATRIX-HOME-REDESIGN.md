# QA TEST MATRIX — HOME REDESIGN (`/home`)

- **Ticket**: `TASK-HOME-REDESIGN` / gate `HOME-05`
- **Chủ sở hữu**: QA/Tester
- **Ngày lập**: 01/11/2026
- **Trạng thái tài liệu**: Giai đoạn 1 — thiết kế kiểm thử trước bàn giao Developer
- **Nguồn đối chiếu**:
  - `docs/specs/SPEC-HOME-REDESIGN.md` v1.5 (38 AC, baseline đã duyệt; đồng bộ avatar + Warmth `systemCode=CLOSE_FRIEND`)
  - `docs/design/DESIGN-HOME-REDESIGN.md` v1.3 (UIUX đang đồng bộ theo spec v1.5)
  - `docs/arch/ARCH-HOME-REDESIGN.md` (đã sync quyết định PO; contract + migration `UserGifts.event_id`, `GET /api/timeline/count`)
  - `tasks/TASK-HOME-REDESIGN.md` (DECISION-01..04)
- **Oracle đã chốt theo BA**: avatar tên 1 từ = 1 chữ cái đầu (`Ba`→`B`, `Tuấn`→`T`); tên ≥2 từ = chữ đầu của từ đầu + chữ đầu của từ cuối (`Mẹ Lan`→`ML`, `Minh Anh`→`MA`, `Cô Hạnh`→`CH`). Warmth chỉ theo `systemCode = 'CLOSE_FRIEND'` bất biến.
- **Phạm vi**: chỉ `/home`, shell cần thiết cho home, API/migration mà home phụ thuộc. Không kiểm lại toàn bộ nghiệp vụ ngoài phạm vi, trừ hồi quy bắt buộc ở mục 3.7.

> Tài liệu này **không phải sign-off**. Mỗi dòng chỉ chuyển khỏi `PLANNED` khi có bằng chứng runtime. Chỉ ghi `PASS` khi có artifact chạy thật (Playwright report/trace, ảnh chụp có timestamp, response API, kết quả SQL). Critical/High còn mở ⇒ không sign-off. Trạng thái AC Home được cập nhật từ lần chạy 01/11/2026 tại mục 7.

---

## 0. Quy ước trạng thái

| Trạng thái | Ý nghĩa | Bằng chứng bắt buộc |
|---|---|---|
| `PLANNED` | Đã thiết kế test, chưa chạy | Test ID + dữ liệu/điều kiện trong tài liệu này |
| `BLOCKED` | Không thể chạy do thiếu bản build/dữ liệu/môi trường | Lý do + owner cần gỡ |
| `PASS` | Chạy đúng kỳ vọng | Report/line test, ảnh, response, SQL output |
| `FAIL` | Chạy ra sai kỳ vọng | Bug report có steps/actual/expected/severity + evidence |
| `NOT-RUN` | Có test nhưng chưa thực thi | Lý do |

Loại test: `F` functional · `B` boundary · `N` negative · `A` API contract · `S` security/tenant · `R` responsive · `K` keyboard/a11y · `P` privacy · `M` migration · `G` regression.

---

## 1. Môi trường, tài khoản và dữ liệu kiểm thử

### 1.1 Môi trường

| Hạng mục | Giá trị |
|---|---|
| OS | Windows (máy OpenBot hiện tại) |
| Runtime | Node `>=24 <25`, Next.js `16.4.3`, React 19 |
| DB | SQL Server local, schema sau migration mới nhất + migration `event_id` của HOME-03 |
| Base URL | `http://localhost:3000` (`PERF_BASE_URL` nếu chạy bản dựng) |
| Browser | Chromium headless (Playwright 1.64), `workers: 1` |
| Thời gian | `page.clock.setFixedTime(...)` cho AC phụ thuộc ngày/giờ; timezone browser `Asia/Ho_Chi_Minh` |
| Cookie Privacy | `memoha.quick-blur=1` / `=0`, kiểm cả sau reload |
| API mock | `page.route("**/api/...")` cho loading/empty/error/boundary; DB thật cho persistence, tenant, migration |
| DB verification | `tests/db/*` hoặc script SQL read-only; không sửa migration cũ |

### 1.2 Tài khoản cố định (seed riêng cho bộ test này)

| Mã | `name` | Vai trò/trạng thái | Dữ liệu chính | Dùng cho |
|---|---|---|---|---|
| `QA-HOME-A` | `Hoàng` | USER / ACTIVE | 5 relatives; 3 gift `GIVEN`; 18 timeline items; ≥7 events; đủ 5 trạng thái quà | AC-01.1, 02.x, 05.x, 06.1, 07.x, 08.x |
| `QA-HOME-B` | `""` (rỗng) | USER / ACTIVE | 1 relative, 0 event, 0 gift | AC-01.2, 02.8, 04.4, 05.3, 06.2 |
| `QA-HOME-C` | `null` | USER / ACTIVE | dữ liệu tối thiểu | AC-01.2 (biến thể null) |
| `QA-HOME-D` | `Người Dùng B` | USER / ACTIVE | dữ liệu riêng của tenant B | Tenant isolation, cross-user |
| `QA-HOME-E` | `Tài khoản khóa` | `account_status != ACTIVE` | — | BR-AUTH-01 |
| `QA-HOME-F` | `An` | USER / ACTIVE | events biên ngày/giờ | AC-01.3, 02.1, 03.x, 05.x boundary |

Mật khẩu test cố định, tạo credential trực tiếp bằng Argon2id như các spec hiện có; **không** dùng tài khoản thật của người dùng.

### 1.3 Bộ dữ liệu nền `HOME-QA-01` (ngày cố định 01/11/2026, Asia/Ho_Chi_Minh)

| Thực thể | ID | Dữ liệu |
|---|---|---|
| Relative | `rel-001` | Mẹ Lan — nhóm `Gia đình` — lastContact 20/10/2026 |
| Relative | `rel-002` | Linh — `Bạn thân` — lastContact 20/09/2026 (42 ngày) |
| Relative | `rel-003` | Tuấn — `Bạn thân` — lastContact 26/08/2026 (67 ngày) |
| Relative | `rel-004` | Hoàng Nam — `Bạn thân` — lastContact 15/10/2026 (17 ngày) |
| Relative | `rel-005` | Bà Ngoại — `Gia đình` — lastContact 11/10/2026 (21 ngày) |
| Event | `evt-001` | Sinh nhật Mẹ — 03/11/2026 — participant `rel-001` — gift `GIVEN` |
| Event | `evt-002` | Thăm Thầy Cũ — 06/11/2026 — 0 participant — gift `READY` |
| Event | `evt-003` | Đám cưới bạn — 10/11/2026 — 1 participant — gift `ORDERED` |
| Event | `evt-004` | Kỷ niệm ngày cưới — 14/11/2026 — 1 participant — gift `IDEA` |
| Event | `evt-005` | Cà phê cuối tuần — 20/11/2026 — 1 participant — không gift |
| Event | `evt-tet` | Tết cùng gia đình — 18/11/2026 — 3 participants `rel-ba`, `rel-me`, `rel-em` | |
| Gift | `gift-001` | `rel-001` / `evt-001` / `GIVEN` |
| Gift | `gift-002` | `rel-001` / `evt-002` / `READY` |
| Gift | `gift-003` | `rel-002` / `evt-003` / `ORDERED` |
| Gift | `gift-004` | `rel-003` / `evt-004` / `IDEA` |
| Gift legacy | `gift-legacy-01` | `rel-002` / `event_id = NULL` / `GIVEN` — kiểm “không sinh badge/nudge” |
| Timeline | — | 18 bản ghi = 12 `InteractionNotes` + 6 `EventCompletions` |
| Stats kỳ vọng | — | Người thương `5`, Kỷ ức `18`, Quà đã trao `4` (GIVEN: gift-001 + gift-legacy-01 + 2 seed khác) |

> Khi chạy test UI độc lập, mock `/api/events`, `/api/gifts`, `/api/dashboard`, `/api/timeline/count` bằng đúng shape của ARCH. Khi chạy test persistence/migration/tenant, dùng DB thật và seed trên.

---

## 2. Ma trận trace 38/38 AC

### US-01 — Lời chào & ngày (4 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-01.1 | Lời chào + ngày + phụ đề | `H-01.1` | F | `QA-HOME-A`, clock 15:30 01/11/2026 | `h1` = `Chào buổi chiều, Hoàng 🌿`; ngày = `Chủ Nhật, 1 tháng 11, 2026`; phụ đề đúng chuỗi | PASS |
| AC-01.2 | Fallback tên rỗng/null | `H-01.2a` / `H-01.2b` | F, B, N | `QA-HOME-B` (`""`), `QA-HOME-C` (`null`), clock 08:15 02/11/2026 | `Chào buổi sáng, bạn 🌿`; không có `null`/`undefined`/khoảng trắng kép | PASS |
| AC-01.3 | 4 khung giờ + biên giờ | `H-01.3` | F, B | `QA-HOME-F` tên `An`; clock 07:00, 12:30, 16:45, 20:00; biên 03:59/04:00/10:59/11:00/13:59/14:00/17:59/18:00 | Đúng chuỗi từng mốc; không lệch khung tại biên | PASS |
| AC-01.4 | Blur riêng tên trong lời chào | `H-01.4` | P | Cookie `memoha.quick-blur=1`; `QA-HOME-A` | Span chứa `Hoàng` có `sensitive-content memoha-sensitive`; `Chào buổi chiều,` và `🌿` không blur | PASS |

### US-02 — Thẻ sự kiện, countdown, CTA (9 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-02.1 | Countdown ngày lịch VN + thứ tự + nội dung thẻ | `H-02.1` | F, B | `evt-001/002/003`, now `2026-11-01`; đủ biên `daysLeft = 0/1/2` | 3 thẻ đúng thứ tự 03→14→20/11; thẻ đầu: avatar `ML`, `còn 2 ngày`, `03/11/2026`, `Sinh nhật Mẹ`, `Mẹ Lan` | FAIL |
| AC-02.2 | 5 trạng thái quà & ưu tiên | `H-02.2a`…`H-02.2e` + `H-02.2f` | F, B | 5 event mỗi trạng thái; thêm event có nhiều gift `IDEA+ORDERED+READY+GIVEN` | Đúng nhãn `Đã tặng quà` / `Quà đã sẵn sàng` / `Đã đặt quà` / `Có ý tưởng quà` / `Chưa liên kết quà`; đa quà lấy `GIVEN` trước | PASS |
| AC-02.3 | Link “Xem tất cả sự kiện →” | `H-02.3` | F | `/home` | Điều hướng `/events` | PASS |
| AC-02.4 | CTA lịch hẹn, 1 participant | `H-02.4` | F, A | `evt-001`, `rel-001` | URL `/events/new?participantId=rel-001`; ô participant chọn sẵn `Mẹ Lan`; `type` không bị ép `MEETING` | PASS |
| AC-02.5 | CTA ghi chú quà, 1 participant | `H-02.5` | F, A | `evt-001` + `rel-001` | URL `/gifts?eventId=evt-001&relativeId=rel-001`; form mở với event/relative gán sẵn; không tới `/gifts/new` | FAIL |
| AC-02.6 | CTA sự kiện nhiều participant | `H-02.6a` / `H-02.6b` | F, B, N | `evt-tet`: Ba, Mẹ, Em | Avatar `B` + badge `+2` (tên 1 từ = 1 chữ); phụ đề `Ba và 2 người khác`; lịch hẹn `/events/new` không query; quà `/gifts?eventId=evt-tet` không `relativeId`; form hiện đúng 3 lựa chọn, không chọn mặc định | FAIL |
| AC-02.7 | Loading sự kiện | `H-02.7` | F | Route `/api/events` treo (delay) | 3 skeleton `animate-pulse`; không hiện lỗi | PASS |
| AC-02.8 | Empty sự kiện | `H-02.8` | F | `/api/events` → `{events: []}` | Đúng câu thông báo; đúng 1 nút `+ Thêm sự kiện đầu tiên`; bấm → `/events/new` | PASS |
| AC-02.9 | Error + retry sự kiện | `H-02.9` | F, N | `/api/events` → 500 lần 1, 200 lần 2 | Đúng câu lỗi; `Thử lại` gọi lại API và render dữ liệu | PASS |

### US-03 — Lịch tháng (5 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-03.1 | Cấu trúc lịch tháng hiện tại | `H-03.1` | F | Clock 01/11/2026; tháng 11 có 30 ngày | Tiêu đề `Tháng 11, 2026`; 7 cột `T2…CN`; ngày 1 ở cột `CN`; đủ 1..30; ô 1 có viền active “Hôm nay” | PASS |
| AC-03.2 | Chấm ngày có sự kiện | `H-03.2` | F, B | Event 03 và 20/11; thêm event 30/11, 01/12, event âm lịch | Chấm đúng ô 3 và 20; ô khác không chấm; event ngoài tháng/khác tháng không chấm | PASS |
| AC-03.3 | Chuyển tháng trước/sau | `H-03.3` | F, B | 11/2026 → 12/2026 → 11/2026; biên 12/2026→01/2027; tháng 2 năm nhuận/không nhuận | Tiêu đề và số ngày đúng; không crash/lệch ngày | PASS |
| AC-03.4 | Chọn ngày để lọc, toggle bỏ lọc | `H-03.4` | F | Ngày 3 có `Sinh nhật Mẹ`; ngày 20 có event khác | Ngày 3 active nền terracotta; cột chính chỉ còn 1 thẻ; bấm lần 2 hoàn nguyên toàn bộ | PASS |
| AC-03.5 | Chọn ngày không có sự kiện | `H-03.5` | F, N | Ngày 05/11/2026 rỗng | Ô 5 active; danh sách hiện `Không có sự kiện nào trong ngày 05/11/2026.` | PASS |

### US-04 — Gợi ý kết nối & “Ghi nhanh” (5 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-04.1 | Lọc >30 ngày, đúng nhóm, sắp xếp, tối đa 3 | `H-04.1` | F, B | `HOME-QA-01`; thêm 4 người `Bạn thân` quá hạn để vượt cap | Chỉ `Tuấn` (67) trước `Minh Anh`/Linh (42); không `Bà Ngoại` (21, khác nhóm), không `Hoàng Nam` (17); tối đa 3 | FAIL |
| AC-04.2 | Avatar + câu gợi ý theo ngưỡng 60 ngày | `H-04.2` | F, B | Tuấn 67 ngày, Minh Anh 42 ngày; biên 30/31/60/61 | `T · 67 ngày` + `Gọi điện hỏi thăm`; `MA · 42 ngày` + `Hẹn cà phê trò chuyện`; cả hai nút `Ghi nhanh` | PASS |
| AC-04.3 | “Ghi nhanh” mở Quick Note có prefill | `H-04.3` | F, K | Bấm nút cạnh `Minh Anh` | Modal mở; chọn sẵn `Minh Anh`; radio `Gửi tin nhắn`; focus vào textarea; **không** request gửi tin ra ngoài | PASS |
| AC-04.4 | Empty khi mọi người đều ≤30 ngày | `H-04.4` | F | `QA-HOME-B` hoặc mock warmth `[]` | Đúng câu `Tuyệt vời!...`; không dòng người thân/nút hành động | PASS |
| AC-04.5 | Privacy cho tên + avatar, không blur số ngày/nút | `H-04.5` | P | Cookie bật; `Minh Anh`, `Tuấn` | Tên và `MA`/`T` có class blur; `· 42 ngày` và `Ghi nhanh` sắc nét | PASS |

### US-05 — “Nhắc nhẹ” (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-05.1 | Nudge ≤14 ngày, có quà `ORDERED` | `H-05.1` | F, B | `evt-001` còn 2 ngày, gift `ORDERED`; biên 14/15 ngày; đa gift | Đúng chuỗi `... còn 2 ngày nữa — bạn đã đặt quà rồi...`; 15 ngày không sinh nudge; selector quà giống thẻ | PASS |
| AC-05.2 | Nudge chưa liên kết quà + link | `H-05.2` | F, N | `evt-002` còn 5 ngày, không gift | Đúng chuỗi `... chưa được liên kết quà tặng.`; cụm `liên kết quà tặng` link `/gifts?eventId=evt-002` | PASS |
| AC-05.3 | Nudge khi không có event 0–14 ngày | `H-05.3` | F, B | Chỉ event cách 15 ngày; hoặc rỗng | Đúng câu `Khu vườn của bạn đang yên bình...` | FAIL |

### US-06 — Thống kê trung thực (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-06.1 | 3 số thật + điều hướng | `H-06.1` | F, A | 5 relatives, count 18, 3 gift GIVEN | `5/Người thương→/relationships`, `18/Kỷ ức đã lưu→/timeline`, `3/Món quà đã trao→/gifts` | PASS |
| AC-06.2 | Số 0 trung thực | `H-06.2` | F, B | `QA-HOME-B`: 0/0/0 | Cả 3 thẻ `0`; tuyệt đối không `128`, không `24` | PASS |
| AC-06.3 | Loading độc lập, không nhảy 0→thật | `H-06.3` | F | `/api/timeline/count` delay; các API khác trả nhanh | Skeleton ở thẻ Kỷ ức; không render `0` trước rồi nhảy số | PASS |

### US-07 — Quick Note (4 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-07.1 | Mở modal từ FAB | `H-07.1` | F, K | `/home`, bấm FAB | Modal `Ghi nhanh trong 15 giây`; backdrop đen mờ 20%; focus vào modal | PASS |
| AC-07.2 | Gửi thành công + side effects | `H-07.2` | F, A, G | Chọn `Minh Anh`, `Cà phê`, note hợp lệ; intercept POST | Nút `Đang lưu...` disabled; body đúng 3 field; 200/201 → đóng modal, toast `Đã lưu kỷ niệm vào dòng thời gian ✨` 3.5s, count +1, `lastContactAt` cập nhật, Minh Anh rời warmth | FAIL |
| AC-07.3 | Chặn thiếu người/nội dung | `H-07.3` | N, B | Bỏ trống người; note rỗng; note toàn khoảng trắng | Không gửi request; viền đỏ + lỗi đúng field; không đóng modal | PASS |
| AC-07.4 | Đóng bằng ESC/X, trả focus | `H-07.4` | F, K | ESC và nút X | Modal đóng ngay; focus quay lại FAB | PASS |

### US-08 — Privacy Shield (2 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-08.1 | Bật shield làm mờ toàn bộ danh tính | `H-08.1` | P, F | Bấm nút Header; seed đủ 5 vùng | Nút active (EyeOff, viền primary, chấm pulse); cookie `=1`; `data-privacy-shield="true"`; blur tên, avatar+tên event, warmth, nudge, dropdown Quick Note | PASS |
| AC-08.2 | Tắt shield khôi phục | `H-08.2` | P, F | Đang bật → bấm lần 2 | Icon Eye; cookie `=0`; attr `false`; mọi vùng rõ ngay; reload vẫn giữ trạng thái | PASS |

### US-09 — Responsive & a11y (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-09.1 | Desktop 2 cột | `H-09.1` | R | 1185×800, 1024×800, 1023×800 | Sidebar 256px; main 2 cột ~65/35; thứ tự khối đúng; dock ẩn; không tràn ngang | PASS |
| AC-09.2 | Mobile 1 cột + dock + FAB | `H-09.2` | R | 375×844, 320×640, 768×844 | Sidebar ẩn; dock hiện; 6 khối đúng thứ tự; FAB cách đáy 88px, không bị dock che; không tràn ngang | FAIL |
| AC-09.3 | Bàn phím + focus | `H-09.3` | K | Tab toàn trang; Enter/Space trên nút, thẻ stats, ô ngày, FAB | Mọi phần tử tương tác có focus ring rõ; Enter/Space kích hoạt đúng; thứ tự tab hợp lý | PASS |

**Tổng AC**: 38/38 đã có test ID. **Đã thực thi**: 0. **PASS runtime**: 0.

---

## 3. Bổ sung ngoài AC (theo BR/contract/rủi ro)

### 3.1 Auth, API contract & tenant security

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-SEC-01` | S, A | GET `/home` không có session | Redirect 302 `/login`; không render dữ liệu | PLANNED |
| `H-SEC-02` | S, A | `QA-HOME-E` status `LOCKED`/`SUSPENDED` | Bị chặn 403/redirect; không lộ dữ liệu | PLANNED |
| `H-SEC-03` | S, A | `GET /api/timeline/count` không session | `401 {message}`; không trả count | PLANNED |
| `H-SEC-04` | S, A | User A gọi count/events/gifts/dashboard; so với DB user B | Chỉ dữ liệu A; count đúng A; không lẫn B | PLANNED |
| `H-SEC-05` | S, A | `GET /api/events`/`/api/gifts` dùng ID của tenant B trong query (nếu có) | `404`, không lộ tồn tại tài nguyên | PLANNED |
| `H-API-01` | A | `GET /api/timeline/count` shape | `200 {"count": integer ≥0}`; đếm `InteractionNotes + EventCompletions`; không nhân đôi completion | PLANNED |
| `H-API-02` | A, N | Count khi DB lỗi | `500 {message}`; UI hiện error, **không** thay bằng 0 | PLANNED |
| `H-API-03` | A | `POST /api/gifts` với `eventId` của tenant khác / event inactive / relative không thuộc event | `404` / `404` / `422`; không tạo gift | PLANNED |
| `H-API-04` | A | `PATCH /api/gifts/{id}` gắn/bỏ `eventId` | Gắn hợp lệ `200`; bỏ link chỉ null FK, giữ status/nội dung; cross-tenant `404` | PLANNED |
| `H-API-05` | A, S | `POST /api/events` với `participantId` prefilled của tenant khác | API từ chối; form không prefill người lạ | PLANNED |

### 3.2 Boundary & dữ liệu bất thường

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-BND-01` | B | Event hôm nay (`daysLeft=0`), ngày mai (1), 14/15 ngày | 0 hiện `Hôm nay`; 1 `còn 1 ngày`; nudge chỉ ≤14 | PLANNED |
| `H-BND-02` | B | Event lặp năm, âm lịch, 29/02, qua Tết, cuối năm 31/12→01/01 | `nextOccurrence` đúng; không lệch ±1 ngày; không crash | PLANNED |
| `H-BND-03` | B | >6 event active + event inactive | Chỉ 6 gần nhất, đúng thứ tự; inactive không hiện | PLANNED |
| `H-BND-04` | B | 2 event cùng ngày, cùng giờ; event thiếu participant | Thứ tự ổn định (ngày + ID); event 0 participant dùng icon lịch + loại | PLANNED |
| `H-BND-05` | B | Tên 1 từ / 2 từ / ≥3 từ / có khoảng trắng thừa; tên tiếng Việt có dấu | Initials theo BA v1.5: 1 từ `B`, `T`, `L`; ≥2 từ `ML`, `MA`, `BN`, `CH` (chữ đầu từ đầu + chữ đầu từ cuối); trim đúng | PLANNED |
| `H-BND-06` | B | Nhiều gift cùng event đủ 4 status | Ưu tiên `GIVEN > READY > ORDERED > IDEA`; nudge dùng cùng kết quả | PLANNED |
| `H-BND-07` | B | Tên user toàn khoảng trắng; tên rất dài; emoji | Trim; rỗng → `bạn`; không vỡ layout | PLANNED |

### 3.3 Negative, injection & dữ liệu xấu

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-NEG-01` | N, S | Quick Note chứa `<img src=x onerror=alert(1)>`, `<script>`, `javascript:` | Lưu/escape an toàn; không execute; timeline hiển thị text | PLANNED |
| `H-NEG-02` | N, S | Event title/relative name chứa HTML/SQL (`'; DROP TABLE...;--`) | Render text; API không lỗi 500; DB nguyên vẹn | PLANNED |
| `H-NEG-03` | N | Quick Note note 10.000 ký tự / emoji / xuống dòng | Không crash; giới hạn theo API nếu có; thông báo rõ | PLANNED |
| `H-NEG-04` | N | API trả JSON sai shape (`events: null`, `items` thiếu, count âm) | UI empty/error an toàn, không crash trắng trang | PLANNED |
| `H-NEG-05` | N | Mất mạng khi đang lưu Quick Note / đang tải home | Toast lỗi; dữ liệu form còn; nút bật lại; không báo thành công giả | PLANNED |
| `H-NEG-06` | N, B | Double-click “Lưu lại” / retry liên tục | Chỉ 1 request ghi; không tạo bản ghi trùng; nút disabled đúng | PLANNED |

### 3.4 Responsive, keyboard & a11y

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-RWD-01` | R | 320/375/768/769/1023/1024/1185/1440 | Không tràn ngang; breakpoint đúng; sidebar/dock chuyển đúng | PLANNED |
| `H-RWD-02` | R | 200% zoom / font-size lớn | Không cắt chữ quan trọng; nút vẫn bấm được | PLANNED |
| `H-A11Y-01` | K | Tab order từ đầu trang | Lời chào → CTA → lịch → warmth → stats → FAB hợp lý; không trap ngoài modal | PLANNED |
| `H-A11Y-02` | K | Modal Quick Note | Focus trap trong modal; ESC đóng; focus trả FAB; `aria-modal`, label liên kết | PLANNED |
| `H-A11Y-03` | K | Screen reader semantics | 1 `h1`; section có heading; nút có tên; skeleton `aria-hidden`/status; lỗi `role=alert` | PLANNED |
| `H-A11Y-04` | K | Contrast & focus ring | Text/nút đạt WCAG AA; focus ring thấy rõ trên nền sáng/tối | PLANNED |
| `H-A11Y-05` | K | `prefers-reduced-motion: reduce` | Tắt animate-pulse/framer motion không thiết yếu; nội dung vẫn đủ | PLANNED |

### 3.5 Privacy Shield mở rộng

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-PRV-01` | P | Bật shield → reload → điều hướng sang trang khác rồi về | Cookie/trạng thái đồng bộ giữa shell và quick-blur; không tự tắt | PLANNED |
| `H-PRV-02` | P | Kiểm DOM toàn bộ text nhạy cảm | Không còn text nhìn rõ: tên user, tên relative, nickname, avatar, nudge, dropdown | PLANNED |
| `H-PRV-03` | P | Kiểm text **không** được blur | Số ngày, số stats, nhãn nút, tên nhóm, cấu trúc layout vẫn rõ | PLANNED |
| `H-PRV-04` | S | Blur khi JS tắt / CSS lỗi | Không coi blur là authorization; API vẫn kiểm quyền; không lộ dữ liệu qua API | PLANNED |

### 3.6 Migration `UserGifts.event_id` & bảo toàn dữ liệu

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-MIG-01` | M | Chạy migration trên snapshot có gift cũ | Tổng gift trước = sau; mọi gift cũ `event_id IS NULL` | PLANNED |
| `H-MIG-02` | M | FK `(user_id,event_id)` | Không gắn gift với event tenant khác; event xóa vật lý bị chặn khi có gift | PLANNED |
| `H-MIG-03` | M | Gift cũ `event_id NULL` | Không sinh badge/nudge; vẫn hiện trong `/gifts` và thống kê GIVEN | PLANNED |
| `H-MIG-04` | M | Rollback migration | Rollback sạch; không mất gift/event; app cũ không chạy sau cutover | PLANNED |
| `H-MIG-05` | M | Đổi title/ngày event đã có gift | Badge vẫn gắn đúng `eventId`; archive event thì home ẩn nhưng gift còn | PLANNED |

### 3.7 Hồi quy bắt buộc

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `H-REG-01` | G | `/events`, `/events/new`, tạo event có participant | Luồng cũ vẫn chạy; prefill mới không phá form | PLANNED |
| `H-REG-02` | G | `/gifts`: tạo quà thường, quà gắn event, đổi status | `eventId` lưu đúng; danh sách/hiển thị đúng; không ảnh hưởng quà cũ | PLANNED |
| `H-REG-03` | G | Gift recommendation theo nhóm + sở thích/kiêng kỵ | Kết quả không đổi với dữ liệu cũ; custom group dùng catalog chung | PLANNED |
| `H-REG-04` | G | Warmth sau rename nhóm (`Bạn thân`→`Tri kỷ`) | Vẫn gợi ý theo `systemCode=CLOSE_FRIEND`; home hiển thị đúng | PLANNED |
| `H-REG-05` | G | Account export | Có `eventId` của gift, tên nhóm, không lỗi CSV formula injection | PLANNED |
| `H-REG-06` | G | Account delete | Xóa được user có gift/event/group; không kẹt `PENDING` do FK | PLANNED |
| `H-REG-07` | G | `/timeline`, `/relationships`, `/settings` | Không hồi quy layout/luồng do shell đổi | PLANNED |
| `H-REG-08` | G | `npm run typecheck`, `npm run lint`, `npm run build` | PASS; không lỗi mới | PLANNED |

---

## 4. Automation map & lệnh chạy

| File thực tế | Nội dung | Ghi chú |
|---|---|---|
| `tests/qa/home-redesign.spec.ts` | 36 test UI phủ `AC-01.*` … `AC-09.*`, loading/empty/error, responsive, privacy, keyboard | Mock API cho state; DB thật để seed account |
| `tests/qa/home-api.spec.ts` | 3 test API thật: 401, timeline count/tenant, Warmth | Không mock; Next.js + SQL Server thật |
| `tests/qa/playwright.qa.config.ts` | Config QA, timezone `Asia/Ho_Chi_Minh`, locale `vi-VN` | Dùng `PERF_BASE_URL` để tái sử dụng dev server |
| `tests/qa/artifacts/home-redesign-report.json` | Report JSON lần chạy cuối | 36 UI test PASS (retest); lần đầu 32/7 giữ ở `home-redesign-report.run1.json` |
| `tests/qa/artifacts/home-rerun.log` | Log retest 39/39 PASS | Screenshot/trace lỗi cũ trong `test-results/` |

Lệnh đã chạy:
```powershell
npm run typecheck
node --env-file-if-exists=.env.local --import tsx --test tests/unit/home-helpers.test.ts tests/unit/event-validation.test.ts
$env:PERF_BASE_URL='http://localhost:3000'
npx playwright test --config tests/qa/playwright.qa.config.ts
```

---

## 5. Baseline static scan trước bàn giao (không phải bug chính thức)

Quét tĩnh `src/app/(app)/home/page.tsx` tại thời điểm lập ma trận; **chưa chạy runtime**, các mục này dự kiến sẽ được Dev thay trong HOME-04. Ghi lại để đối chiếu sau bàn giao, không dùng để kết luận PASS/FAIL.

| # | Quan sát tĩnh | AC/BR liên quan | Mức | Trạng thái |
|---|---|---|---|---|
| S-01 | `h1` hardcode `Chào buổi sáng, Hoàng 🌿` | AC-01.1…01.4, BR-NAME-01, BR-TIME-01 | High (nếu còn sau handoff) | Chờ handoff |
| S-02 | Stats Kỷ ức hardcode `128`; quà dùng `giftCount || 24` và đếm **mọi** gift, không chỉ `GIVEN` | AC-06.1/06.2, BR-STATS-01 | High | Chờ handoff |
| S-03 | `daysLeft` dùng `Math.ceil((target - now)/86400000)` — BR cấm | AC-02.1, BR-EVENT-01 | High | Chờ handoff |
| S-04 | Chưa có lịch tháng, nudge, trạng thái gift trên thẻ, CTA trên thẻ, empty/error riêng cho events | US-02/03/05 | High | Chờ handoff |
| S-05 | Nút “Ghi nhanh” mở modal nhưng không set `selectedRelativeId` theo người được chọn | AC-04.3 | Medium | Chờ handoff |
| S-06 | Lỗi `/api/events` bị nuốt im lặng, không có nhánh error/retry | AC-02.9 | High | Chờ handoff |
| S-07 | Avatar lấy từ `participants[0]` nhưng chưa có badge nhiều người; fallback `MH` khi không có participant | AC-02.6, BR-AVATAR-01 | Medium | Chờ handoff |
| S-08 | `getInitials` nhánh tên 1 từ lấy 2 ký tự (`LI`) thay vì 1 ký tự (`L`) theo BA v1.5; nhánh ≥2 từ đã đúng first+last | BR-AVATAR-01 | Medium | Chờ handoff |

> Sau khi Dev bàn giao: chạy lại từng mục, chuyển thành bug report nếu còn tái hiện. Không log bug khi code đang được thay trong cùng sprint trừ khi PM yêu cầu.

---

## 6. Gate HOME-05

- [ ] 38/38 AC có kết quả `PASS` kèm evidence runtime. → **31/38 PASS, 7 FAIL**
- [ ] 0 bug Critical/High mở. → **Không đạt: D-01, D-02 (High) còn mở**
- [ ] `H-SEC-*`, `H-MIG-*`, `H-REG-*` PASS. → **Một phần: `H-SEC-03/04` đã chạy PASS; `H-MIG-*`, `H-REG-*` chưa thực thi**
- [ ] Responsive 320/375/768/1024/1185 không tràn, dock/FAB đúng. → **Không đạt: AC-09.2 FAIL (FAB 24px thay vì 88px)**
- [ ] Keyboard + Privacy Shield PASS. → **AC-09.3, AC-01.4, AC-04.5, AC-08.1/08.2 PASS**
- [ ] Không còn số/tên giả trong DOM (`128`, `24`, `Hoàng` hardcode). → **PASS tại runtime**
- [ ] Build/typecheck/lint PASS. → **typecheck exit 0; 14/14 unit Home PASS theo lần chạy của QA**

**Kết luận tại lần chạy đầu (19:41)**: `FAIL` — 31 PASS / 7 FAIL / 0 BLOCKED, 2 defect High (D-01, D-02).

**Cập nhật 20:45 cùng ngày**: Dev đã sửa D-01…D-07; QA retest **39/39 PASS**, 7/7 AC từng FAIL nay PASS → **HOME-05 ĐẠT**, xem mục 8.

---

## 7. Kết quả runtime HOME-05 (01/11/2026)

### 7.1 Môi trường chạy

| Hạng mục | Giá trị |
|---|---|
| Nguồn | `D:\Project_hoangdn\memoha`, worktree hiện tại, không commit/push |
| Server | `next dev` sẵn tại `http://localhost:3000` (`PERF_BASE_URL`) |
| DB | SQL Server local, `AUTH_DATABASE_URL` + `CRM_DATABASE_URL` |
| Clock UI | `2026-11-01T15:30:00+07:00`, timezone `Asia/Ho_Chi_Minh` |
| Tài khoản | Seed riêng `home-qa-*@example.test`, `home-api-a/b-*@example.test`; xóa sau khi chạy |
| Typecheck | `npm run typecheck` → exit 0 |
| Unit Home | 14/14 PASS (`tests/unit/home-helpers.test.ts`, `tests/unit/event-validation.test.ts`) |
| Playwright | 39 test: **32 PASS / 7 FAIL / 0 SKIP**, thời gian ~1,2 phút |
| Evidence | `tests/qa/artifacts/home-redesign-report.json`, `tests/qa/artifacts/run.log`, screenshot + trace trong `test-results/` |
| Blocker môi trường | Không |

### 7.2 Hai sai khác BA v1.5 do PM nêu

| # | Nội dung PM nêu | Trạng thái tại thời điểm QA chạy | Bằng chứng |
|---|---|---|---|
| 1 | `getInitials` tên 1 từ và ≥3 từ sai | **Đã được Dev sửa trong lúc QA chạy.** Hiện 1 từ → 1 chữ (`B/M/L/T`); ≥2 từ → chữ đầu từ đầu + chữ đầu từ cuối (`CH/MA/ML/BN`) | `src/features/dashboard/home-helpers.ts:4-16`; unit test v1.5 PASS; runtime AC-02.6 avatar `B`, AC-04.2 avatar `T`/`MA` PASS |
| 2 | Warmth lọc chuỗi `Bạn thân` thay vì `systemCode=CLOSE_FRIEND` | **Helper đã nhận `CLOSE_FRIEND`** (kèm fallback legacy), nhưng `/api/dashboard` vẫn truyền `relationshipGroup` và type `Relative` chưa có `systemCode` → **chưa xác minh được end-to-end**, phụ thuộc RELGRP-04 | `src/features/dashboard/warmth.ts:3-10`; `src/app/api/dashboard/route.ts:13-15`; API thật AC-04.1 FAIL vì thứ tự |

### 7.3 Defect log

| ID | Severity | AC liên quan | Mô tả | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|
| D-01 | **High** | AC-02.5, AC-02.6 | `/gifts` bỏ qua query `eventId`/`relativeId`: không prefill người nhận, không scope theo sự kiện, form không hiển thị `eventId` | Mở form với `relativeId=rel-001` được chọn sẵn; với `eventId=evt-tet` chỉ còn 4 lựa chọn (placeholder + Ba/Mẹ/Em) | Select = `""`; form hiện 11 option (10 relatives + placeholder); không có `evt-001`/`evt-tet` trong form | `home-redesign.spec.ts` AC-02.5/02.6; screenshot `test-results/home-redesign-AC-02-5-*`, `...-AC-02-6-*` |
| D-02 | **High** | AC-02.5, AC-02.6 | Chuỗi tiếng Việt trên `/gifts` bị mojibake/double-encoded | Text hiển thị đúng tiếng Việt | `Ghi láº¡i Ã½ tÆ°á»Ÿng quÃ `, `NgÆ°á»i nháº­n *`, `ThÃªm Ã½ tÆ°á»Ÿng quÃ ` | Screenshot AC-02.5; source `src/app/(app)/gifts/page.tsx:127,136,297,311` |
| D-03 | Medium | AC-02.1 | Dòng ngày trên thẻ sự kiện hiển thị ISO thay vì định dạng Việt Nam | `03/11/2026` | `2026-11-03` | `home-redesign.spec.ts` AC-02.1b; screenshot `test-results/home-redesign-AC-02-1b-*` |
| D-04 | Medium | AC-04.1 | Warmth sắp xếp theo `full_name` thay vì số ngày chưa liên lạc | `Tuấn` (67 ngày) trước `Minh Anh` (42 ngày) | `Minh Anh` trước `Tuấn` (API thật) | `home-api.spec.ts` AC-04.1 API; `src/features/relationships/repository.ts:135` |
| D-05 | Medium | AC-09.2 | FAB cách đáy 24px, đè lên dock mobile | Cách đáy 88px, không bị dock che | 24px | `home-redesign.spec.ts` AC-09.2; screenshot `test-results/home-redesign-AC-09-2-*` |
| D-06 | Low | AC-05.3 | Câu nudge bị thêm prefix ngoài spec | Chỉ câu `Khu vườn của bạn đang yên bình. Hãy dành chút thời gian thăm hỏi những người bạn thương.` | `Chưa có lời nhắc mới. ` + câu quy định | `home-redesign.spec.ts` AC-05.3 |
| D-07 | Medium | AC-07.2 | Không có toast chuẩn sau khi lưu Quick Note | Toast `Đã lưu kỷ niệm vào dòng thời gian ✨` hiển thị 3,5 giây | Inline `Đã lưu ghi chú thành công!` (~1,2 giây), không phải role `status` với nội dung quy định | `home-redesign.spec.ts` AC-07.2; screenshot `test-results/home-redesign-AC-07-2-*` |

### 7.4 Danh sách AC FAIL

| AC | Test | Lý do |
|---|---|---|
| AC-02.1 | AC-02.1b | D-03: ngày ISO `2026-11-03` thay vì `03/11/2026` — **RETEST 01/11 20:45 PASS** |
| AC-02.5 | AC-02.5 | D-01/D-02: form quà không prefill, 11 option, text mojibake — **RETEST PASS** |
| AC-02.6 | AC-02.6 | D-01/D-02: form quà không scope theo `eventId`, 11 option thay vì 4 — **RETEST PASS** |
| AC-04.1 | AC-04.1 API thật | D-04: thứ tự `Minh Anh` trước `Tuấn` — **RETEST PASS** (còn R-D-04 ở matrix Relationship cho nhóm custom trùng tên) |
| AC-05.3 | AC-05.3 | D-06: prefix `Chưa có lời nhắc mới.` — **RETEST PASS** |
| AC-07.2 | AC-07.2 | D-07: sai toast, không đúng 3,5 giây — **RETEST PASS** |
| AC-09.2 | AC-09.2 | D-05: FAB cách đáy 24px thay vì 88px — **RETEST PASS** |

### 7.5 Rủi ro tích hợp & blocker còn lại

- `Relative` chưa có `systemCode`; `/api/dashboard` vẫn truyền `relationshipGroup` vào `shouldSuggestWarmth`. Chỉ chốt được AC-04.1/BR-WARMTH-01 sau khi RELGRP-04 bàn giao.
- 45 ca bổ sung (`H-SEC-*`, `H-API-*`, `H-BND-*`, `H-NEG-*`, `H-RWD-*`, `H-A11Y-*`, `H-PRV-*`, `H-MIG-*`, `H-REG-*`) vẫn `PLANNED`; trong đó `H-SEC-03` (401) và `H-SEC-04` (tenant isolation qua count) đã được chạy trong `home-api.spec.ts` và PASS, nhưng chưa đánh dấu toàn bộ nhóm.
- RELGRP-05 chưa chạy: chờ Developer bàn giao RELGRP-04.

---

## 8. Retest HOME-05 sau khi Dev sửa D-01…D-07 (01/11/2026)

### 8.1 Kết quả

| Hạng mục | Giá trị |
|---|---|
| Lệnh | `npx playwright test --config tests/qa/playwright.qa.config.ts home- --reporter=line` |
| Phạm vi | `tests/qa/home-redesign.spec.ts` (36 test) + `tests/qa/home-api.spec.ts` (3 test, API thật) |
| Kết quả | **39/39 PASS / 0 FAIL**, 50,7 s |
| Report | `tests/qa/artifacts/home-redesign-report.json` (lần chạy mới), bản trước giữ tại `home-redesign-report.run1.json` |
| Log | `tests/qa/artifacts/home-rerun.log` |

### 8.2 Trạng thái 7 AC từng FAIL

| AC | Test | Kết quả | Bằng chứng nội dung |
|---|---|---|---|
| AC-02.1 | `AC-02.1b` | PASS | Dòng ngày `03/11/2026` (định dạng vi-VN) trên thẻ sự kiện — D-03 đóng |
| AC-02.5 | `AC-02.5` | PASS | Link `/gifts?eventId=evt-001&relativeId=rel-001`; form chọn sẵn `rel-001`; text `Gắn với sự kiện: evt-001` — D-01/D-02 đóng |
| AC-02.6 | `AC-02.6` | PASS | Sự kiện nhiều người: avatar `B` + badge `+2`; CTA không mang query — D-01/D-02 đóng |
| AC-04.1 | `AC-04.1/04.2` + `AC-04.1 API thật` | PASS | Gợi ý `Tuấn → Minh Anh` đúng thứ tự qua API thật; avatar `T`/`MA` — D-04 đóng |
| AC-05.3 | `AC-05.3` | PASS | Nudge đúng câu quy định, không còn prefix — D-06 đóng |
| AC-07.2 | `AC-07.2` | PASS | Toast `Đã lưu kỷ niệm vào dòng thời gian ✨`, `setTimeout 3500` tại `src/app/(app)/home/page.tsx:221-222` — D-07 đóng |
| AC-09.2 | `AC-09.2` | PASS | Mobile 375px: dock hiện, FAB `bottom: 88px`, không tràn — D-05 đóng |

### 8.3 Defect D-01…D-07

Tất cả `CLOSED` (retest PASS). Không còn defect Critical/High mở trong phạm vi Home.

### 8.4 Ghi chú

- `home-api.spec.ts` (API thật) PASS, gồm Warmth thứ tự và tenant isolation.
- Invariant Warmth theo `systemCode` vẫn còn lỗ hổng ở nhánh fallback chuỗi (`R-D-04` trong `TEST-MATRIX-RELATIONSHIP-GROUPS.md` mục 8.2): nhóm custom tên `Bạn thân` (`system_code = NULL`) vẫn lọt gợi ý. AC-04.1 của Home PASS với dữ liệu chuẩn, nhưng cần Dev đóng R-D-04 trước khi coi BR-WARMTH-01 là bất biến.
- Dev server log có cảnh báo hydration mismatch ở `h1` lời chào khi test dùng `page.clock.setFixedTime` (server render giờ thật, client render giờ mock) — do harness, không phải defect sản phẩm; cần kiểm lại ở môi trường thật nếu BA quan tâm.

### 8.5 Gate HOME-05 sau retest

- [x] 38/38 AC PASS có evidence runtime (36 UI + API thật cho AC-04.1/06.1).
- [x] 0 defect Critical/High mở (D-01..D-07 CLOSED).
- [ ] `H-MIG-*`, `H-REG-01…08`, `H-A11Y-*`, `H-RWD-*` đầy đủ vẫn `PLANNED` (không nằm trong 38 AC).
- [x] Typecheck exit 0; unit Home 14/14 PASS (theo lần chạy HOME-05; retest này không chạy lại unit).
- [x] Build/typecheck do Dev báo exit 0; QA xác nhận typecheck.

**Kết luận**: HOME-05 **ĐẠT** theo 38/38 AC — QA sign-off Home, với điều kiện ghi nhận R-D-04 (Warmth fallback) là rủi ro mở thuộc RELGRP-05, không chặn Home.

---

## 9. Hồi quy Home sau khi Dev sửa RELGRP-05 (01/11/2026 23:10)

- `src/app/api/dashboard/route.ts` đổi cách chọn `systemCode` cho Warmth và `relationships/page.tsx`/`repository.ts` được sửa cho R-D-01…R-D-03 → chạy lại toàn bộ Home: `npx playwright test --config tests/qa/playwright.qa.config.ts home- --reporter=line` → **39/39 PASS** (`artifacts/home-rerun4.log`, 43,3 s). Không hồi quy AC-01…AC-09.
- Trong lần chạy đầu sau thay đổi có 1 fail do chính test (không phải sản phẩm): `AC-07.2` bắt `getByRole("status")` khớp 2 live-region (đang tải người thân + toast) → đã scope lại theo nội dung toast; `AC-09.3` đọc `outlineStyle` ngay sau `Shift+Tab` bị flake dưới tải → đã dùng `toBeFocused()` + `expect.poll`. Sau khi sửa test: 39/39 PASS (log `home-rerun3.log` là lần còn flake, `home-rerun4.log` là lần xanh).
- Vẫn giữ nguyên kết luận mục 8: **HOME-05 ĐẠT**, 38/38 AC, 0 Critical/High; R-D-04 (Warmth fallback legacy) nay đã đóng ở phía Relationship (xem `TEST-MATRIX-RELATIONSHIP-GROUPS.md` mục 9.2).

---

## 10. Phạm vi bằng chứng của AC-02.5 / AC-02.6 (cập nhật 02/11/2026)

- Hai AC này (CTA quà prefill + scope theo sự kiện) được chứng minh trong `home-redesign.spec.ts` bằng **mock `/api/gifts` có `eventId`**, không phải dữ liệu thật.
- Kiểm tra EVT-04 trên dữ liệu/API thật (`tests/qa/REPORT-EVENTS-NAV-GIFTS.md`) cho kết quả **FAIL**: `POST /api/gifts` có `eventId` trả 400 `Dữ liệu quà tặng không hợp lệ.`, bảng `dbo.UserGifts` **không có cột `event_id`**, `GET /api/gifts` không trả `eventId`; vì vậy mở `/gifts?eventId=…&relativeId=…` vẫn hiển thị quà của người ngoài sự kiện (EVT-D-01, High).
- Do đó trạng thái đúng phải ghi là: **AC-02.5 / AC-02.6 = PASS có điều kiện (chỉ với mock)**; **chưa PASS end-to-end** cho tới khi EVT-D-01 được sửa và QA chạy lại trên dữ liệu thật. 36 AC còn lại của Home không bị ảnh hưởng.
- Khi EVT-D-01 xong: chạy lại `home-` + `events-nav-gifts` (EVT-LINK-01/EVT-UI-02) và cập nhật mục này cùng `ac-traceability.csv`.

---

## 11. Home AC-02.5 / AC-02.6 — retest bằng API/dữ liệu thật (02/11/2026)

- Trong EVT-05-QA, test `HOME-AC-02.5/02.6 (API thật)` mở Home với dữ liệu thật, bấm "Ghi chú quà" → `/gifts?eventId=…&relativeId=…`, mở form và kiểm dropdown + danh sách quà: **PASS** (prefill đúng người nhận, danh sách chỉ còn quà của sự kiện).
- Kết luận cập nhật: AC-02.5/02.6 nay **PASS end-to-end phần đọc/ghi chú quà từ Home**, không còn ở trạng thái "mock-only" (mục 10 giữ làm lịch sử). Điều kiện: V012 đã áp dụng và `event_id` tồn tại trong CSDL local/test.
- Bằng chứng: `tests/qa/artifacts/evt5-final-prod.log` (test `HOME-AC-02.5/02.6`), `tests/qa/events-nav-gifts.spec.ts`.
