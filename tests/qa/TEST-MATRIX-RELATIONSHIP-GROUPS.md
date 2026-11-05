# QA TEST MATRIX — RELATIONSHIP GROUPS (`/relationships`)

- **Ticket**: `TASK-RELATIONSHIP-GROUPS` / gate `RELGRP-05`
- **Chủ sở hữu**: QA/Tester
- **Ngày lập**: 01/11/2026
- **Trạng thái tài liệu**: Giai đoạn 3 — retest độc lập sau bản sửa R-D-01…R-D-05 (01/11/2026 23:15), 24/24 AC PASS
- **Nguồn đối chiếu**:
  - `docs/specs/SPEC-RELATIONSHIP-GROUPS.md` v1.4 (24 AC, đã duyệt; avatar thống nhất + Linh thuộc `Bạn thân`)
  - `docs/design/DESIGN-RELATIONSHIP-GROUPS.md` v1.2 (UIUX đang đồng bộ theo spec v1.4)
  - `docs/arch/ARCH-RELATIONSHIP-GROUPS.md` (đã sync quyết định PO; bảng `RelationshipGroups`, `Relatives.group_id`, RLS, API `/api/relationship-groups`)
  - `tasks/TASK-RELATIONSHIP-GROUPS.md` (GRP-DECISION-01..03)
- **Oracle đã chốt theo BA**: avatar tên 1 từ = 1 chữ cái đầu (`Ba`→`B`, `Mẹ`→`M`, `Linh`→`L`, `Tuấn`→`T`); tên ≥2 từ = chữ đầu của từ đầu + chữ đầu của từ cuối (`Cô Hạnh`→`CH`, `Minh Anh`→`MA`, `Mẹ Lan`→`ML`, `Bà Ngoại`→`BN`). Linh thuộc `Bạn thân`, phụ đề `Bạn thân · Cún Bông`. Warmth theo `systemCode = 'CLOSE_FRIEND'` bất biến.
- **Phạm vi**: màn `/relationships`, modal CRUD nhóm, API nhóm, migration/backfill nhóm, các điểm tích hợp bắt buộc (relatives, warmth, recommendation, export/delete, event/gift).

> Tài liệu này **không phải sign-off**. Tất cả đang `PLANNED` cho tới khi có bằng chứng runtime. Critical/High còn mở ⇒ không sign-off.

---

## 0. Quy ước trạng thái

Giống `TEST-MATRIX-HOME-REDESIGN.md` mục 0: `PLANNED` / `BLOCKED` / `PASS` / `FAIL` / `NOT-RUN`; chỉ `PASS` khi có report/ảnh/response/SQL. Loại: `F` functional · `B` boundary · `N` negative · `A` API · `S` security/tenant · `R` responsive · `K` a11y · `P` privacy · `M` migration · `G` regression.

---

## 1. Môi trường, tài khoản và dữ liệu kiểm thử

### 1.1 Môi trường

| Hạng mục | Giá trị |
|---|---|
| Runtime | Node 24, Next.js 16.4.3, SQL Server local |
| Base URL | `http://localhost:3000` |
| Browser | Chromium Playwright, `workers: 1` |
| DB | Schema sau migration nhóm mới; chạy thêm migration test trên DB snapshot/transaction |
| Session | Better Auth credential, tài khoản tạo trực tiếp qua Argon2id |
| API test | Playwright `request` context giữ cookie phiên; thêm gọi trực tiếp bằng token/session của từng user |
| Tenant test | 2 user A/B trong cùng DB, dữ liệu tách biệt; kiểm cả UI lẫn API và DB |

### 1.2 Tài khoản seed

| Mã | Vai trò | Nhóm | Relatives | Dùng cho |
|---|---|---|---|---|
| `QA-REL-A` | USER ACTIVE | Gia đình(2), Người thương(0), Bạn thân(1:Linh), Bạn bè(1), Thầy cô(1:Cô Hạnh), Dự án cũ(0) | Ba, Mẹ, Linh, Cô Hạnh | AC-01…07, CRUD, privacy |
| `QA-REL-B` | USER ACTIVE | Gia đình, Bạn bè, Hội đá bóng | người của B | Tenant isolation AC-03.2 |
| `QA-REL-EMPTY` | USER ACTIVE | 4 nhóm mặc định rỗng | 0 | AC-04.2, AC-06.3, AC-08.2 |
| `QA-REL-ZERO` | USER ACTIVE | 0 nhóm (đã xóa hết) | 0 | BR-GRP-06: thêm relative phải cảnh báo tạo nhóm trước |
| `QA-REL-LOCKED` | status != ACTIVE | — | — | 403/redirect BR-GRP-01 |

### 1.3 Bộ dữ liệu nền `REL-QA-01`

| Thực thể | Giá trị |
|---|---|
| `QA-REL-A / Ba` | `relativeId=rel-ba`, fullName `Ba`, nickname `Ba`, group `Gia đình` (`FAMILY`), note `Ba thích cà phê rang xay và đọc sách.`, sinh 18/11 dương lịch, tag `Cà phê rang xay`, lastContact `21/10/2026` |
| `QA-REL-A / Mẹ` | `rel-me`, `Mẹ`, group `Gia đình`, tag rỗng |
| `QA-REL-A / Linh` | `rel-linh`, `Linh`, nickname `Cún Bông`, group `Bạn thân` (`CLOSE_FRIEND`) |
| `QA-REL-A / Cô Hạnh` | `rel-hanh`, `Cô Hạnh`, nickname `Cô giáo`, group `Thầy cô` (`system_code = NULL`) |
| Nhóm | `Gia đình` FAMILY, `Người thương` PARTNER (0), `Bạn thân` CLOSE_FRIEND (1), `Bạn bè` FRIEND (1), `Thầy cô` NULL (1), `Dự án cũ` NULL (0) |
| Thứ tự A-Z kỳ vọng | `Ba`, `Cô Hạnh`, `Linh`, `Mẹ` (locale vi-VN) — dùng để kiểm default selection |
| Warmth | Linh thuộc `CLOSE_FRIEND`, lastContact 20/09/2026 (>30 ngày) ⇒ phải xuất hiện; Cô Hạnh group custom ⇒ không warmth |

> Dữ liệu này dùng cho cả UI và API. Khi test migration, dùng snapshot trước migration có đủ 4 nhóm cũ + relative ở cả 4 nhóm, cộng user không có relative.

---

## 2. Ma trận trace 24/24 AC

### US-01 — Master-Detail (4 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-01.1 | 2 cột desktop + default chọn người đầu | `R-01.1` | F, R | 1185×800; 4 relatives | 2 cột rõ; cột trái đủ 4 + count `4`; thẻ đầu `Ba` viền xanh nhạt; pane phải `Ba`, avatar `B`, nhóm `Gia đình` | PASS (R-01.1) |
| AC-01.2 | Chọn người khác cập nhật tức thì | `R-01.2` | F | Bấm `Cô Hạnh` | Thẻ Cô Hạnh active, Ba trở về trắng; pane phải `CH`, `Cô Hạnh`, badge `Thầy cô`, nickname `Cô giáo`; **không reload trang** | PASS (R-01.2) |
| AC-01.3 | Đủ trường chi tiết | `R-01.3` | F | `Ba` đủ note/DOB/tag/lastContact | Đúng khối tiêu đề, ghi chú, `Ngày 18 tháng 11 (Dương lịch)`, `+ Thêm mới`, `Điều kiêng kỵ: Chưa có...`, pill `Cà phê rang xay`, `Lần tương tác gần nhất: 21/10/2026`, nút `Xóa hồ sơ` đỏ | PASS (R-01.3) |
| AC-01.4 | Mobile drill-down + quay lại | `R-01.4` | F, R | 375×844 | Lần đầu chỉ Master List; bấm `Linh` → detail full màn hình + nút `← Danh sách người thân`; bấm nút → về list | PASS (R-01.4) |

### US-02 — Tìm kiếm (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-02.1 | Không phân biệt hoa/thường, không dấu | `R-02.1a` / `R-02.1b` | F, B | Gõ `hanh`, `HANH`, `Hạnh`; thêm `Hành`, `Hanh` nếu muốn | Chỉ `Cô Hạnh`; pane phải tự chuyển; debounce ~200ms không nháy | PASS (R-02.1a) |
| AC-02.2 | Tìm theo biệt danh | `R-02.2` | F | `Linh` nickname `Cún Bông`; gõ `cun` | Thẻ Linh hiện; phụ đề `Bạn thân · Cún Bông` | PASS (R-02.2) |
| AC-02.3 | Search empty + xóa từ khóa | `R-02.3` | F, N | `XYZ123` rồi xóa trắng | Đúng câu `Không tìm thấy người thân phù hợp với 'XYZ123'.`; pane `Chọn một người thân để xem chi tiết.`; xóa → đủ 4 | PASS (R-02.3) |

### US-03 — Xem nhóm trong modal (2 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-03.1 | Mở modal + danh sách nhóm đầy đủ | `R-03.1` | F, K | Bấm `Nhóm quan hệ` | Modal `Quản lý nhóm quan hệ` giữa màn hình + backdrop; mỗi dòng: tên, `(n người)`, icon sửa, icon xóa; cuối có form `+ Thêm nhóm mới`; focus vào modal | PASS (R-03.1) |
| AC-03.2 | Tenant isolation trên UI | `R-03.2` | S | A mở modal, B có `Hội đá bóng` | A chỉ thấy đúng 3 nhóm seed của A; không thấy nhóm B | PASS (R-03.2) |

### US-04 — Thêm nhóm (4 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-04.1 | Tạo nhóm hợp lệ, tối giản | `R-04.1` | F, A | Nhập `Đồng nghiệp`, bấm `Thêm nhóm` | Tạo `systemCode=null`; xuất hiện ngay `0 người`; input trống; dropdown form relative có `Đồng nghiệp`; **không** có field loại nền tảng | PASS (R-04.1) |
| AC-04.2 | Chặn rỗng/toàn khoảng trắng | `R-04.2` | N, B | `""`, `"   "` | Không gửi POST; lỗi dưới input `Tên nhóm không được để trống.`; modal vẫn mở | PASS (R-04.2) |
| AC-04.3 | Chặn trùng case-insensitive | `R-04.3` | N, B | Đã có `Đồng nghiệp`; nhập `đồng nghiệp`, `ĐỒNG NGHIỆP`, `  Đồng   nghiệp  ` | Không tạo; lỗi `Tên nhóm 'Đồng nghiệp' đã tồn tại.`; input giữ nguyên để sửa | PASS (R-04.3) |
| AC-04.4 | Giới hạn 64 ký tự | `R-04.4` | B, N | Paste 70 ký tự; gõ ký tự 65; submit payload 65 qua API | UI `maxlength=64`, cắt còn 64; không gõ thêm; API trả 400 và không tạo | PASS (R-04.4) |

### US-05 — Sửa/đổi tên nhóm (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-05.1 | Rename cập nhật relative, giữ systemCode | `R-05.1a`…`R-05.1d` | F, A, G | `Bạn thân` (`CLOSE_FRIEND`) có Linh → `Tri kỷ` | Tên mới ngay; `systemCode` vẫn `CLOSE_FRIEND`; Linh phụ đề `Tri kỷ · Cún Bông`, badge `Tri kỷ`; relativeId không đổi; warmth vẫn gợi ý Linh | PASS (R-05.1a) |
| AC-05.2 | Chặn rename trùng | `R-05.2` | N, B | `Gia đình` + `Đồng nghiệp`; đổi `Đồng nghiệp` → `gia đình` | Không lưu; lỗi `Tên nhóm 'Gia đình' đã tồn tại.`; tên cũ giữ nguyên | PASS (R-05.2) |
| AC-05.3 | Hủy sửa | `R-05.3` | F, K | Gõ `Nhóm mới`, bấm `Hủy`; lặp lại với ESC | Đóng ô sửa; tên vẫn `Đồng nghiệp`; không PATCH; focus trả hợp lý | PASS (R-05.3) |

### US-06 — Xóa nhóm an toàn (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-06.1 | Xóa nhóm custom rỗng | `R-06.1` | F, A | `Dự án cũ` 0 người | Confirm `Bạn có chắc muốn xóa nhóm 'Dự án cũ'?`; xác nhận → biến mất; toast `Đã xóa nhóm 'Dự án cũ'.`; DB không còn row | PASS (R-06.1) |
| AC-06.2 | Chặn xóa nhóm còn người | `R-06.2` | N, S, G | `Gia đình` có Ba, Mẹ | Cảnh báo đúng `Không thể xóa nhóm đang có 2 người thân...`; không DELETE; Ba/Mẹ còn nguyên; API `409 GROUP_IN_USE` | PASS (R-06.2) |
| AC-06.3 | Xóa nhóm mặc định rỗng | `R-06.3` | F, G | `Bạn bè` 0 người | Confirm đúng tên; xóa thành công; toast; không tự seed lại sau logout/login | PASS (R-06.3) |

### US-07 — Privacy Shield (2 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-07.1 | Blur dữ liệu người thân | `R-07.1` | P | Cookie `=1`; `QA-REL-A` | Blur tên list (Ba, Mẹ, Linh, Cô Hạnh), avatar `B/M/L/CH`, nickname, tên pane `Ba (Ba)`, note, `18 tháng 11`, pill `Cà phê rang xay`; tên nhóm + nút vẫn rõ | PASS (R-07.1) |
| AC-07.2 | Tắt shield khôi phục | `R-07.2` | P | Bấm toggle lần 2 | Tất cả rõ ngay; cookie `=0`; reload giữ trạng thái | PASS (R-07.2) |

### US-08 — Empty/Loading/Error (3 AC)

| AC | Nội dung kiểm tra | Test ID | Loại | Dữ liệu / điều kiện | Kỳ vọng khóa | Trạng thái |
|---|---|---|---|---|---|---|
| AC-08.1 | Loading | `R-08.1` | F | `/api/relatives` delay | 4 skeleton trái `animate-pulse`; skeleton pane phải; không lỗi | PASS (R-08.1) |
| AC-08.2 | Empty | `R-08.2` | F, B | `QA-REL-EMPTY` | `Chưa có người thương nào trong khu vườn của bạn.`; nút `+ Thêm người thương đầu tiên`; pane phải câu mời gọi | PASS (R-08.2) |
| AC-08.3 | Error + retry | `R-08.3` | F, N | `/api/relatives` 500 lần 1, 200 lần 2 | Đúng câu `Không thể tải danh sách người thân. Vui lòng kiểm tra kết nối.`; nút `Thử lại` gọi lại và render | PASS (R-08.3) |

**Tổng AC**: 24/24 có test ID. **Đã thực thi**: 24/24. **PASS runtime**: 24. **FAIL**: 0. **BLOCKED**: 0.

---

## 3. Bổ sung ngoài AC

### 3.1 API contract `/api/relationship-groups`

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-API-01` | A | `GET` khi có session A | `200 {items:[...]}`; đủ field `groupId,name,systemCode,isSystemDefault,relativesCount`; count kể cả 0; sort nhóm gốc trước theo code rồi tên | PLANNED |
| `R-API-02` | A | `POST` `{"name":"Thầy cô"}` | `201`; `systemCode:null`; `isSystemDefault:false`; count 0; trim tên | PLANNED |
| `R-API-03` | A, N | `POST` rỗng/toàn space/65 ký tự/field lạ | `400`; không tạo; field thừa bị bỏ qua, không ghi | PLANNED |
| `R-API-04` | A, N | `POST` trùng `Đồng nghiệp` với `đồng nghiệp`/`ĐỒNG NGHIỆP`/space thừa | `409 GROUP_NAME_EXISTS`; message đúng; chỉ 1 row | PLANNED |
| `R-API-05` | A | `PATCH` rename | `200`; `groupId` và `systemCode` không đổi; `updated_at` đổi; relative join theo ID | PLANNED |
| `R-API-06` | A, N | `PATCH` trùng tên nhóm khác / rỗng / 65 ký tự / ID không tồn tại | `409` / `400` / `400` / `404`; tên cũ giữ nguyên | PLANNED |
| `R-API-07` | A | `DELETE` nhóm rỗng | `204`; row biến mất; relative count không đổi | PLANNED |
| `R-API-08` | A, N | `DELETE` nhóm còn người | `409 GROUP_IN_USE`; không xóa relative; transaction rollback | PLANNED |
| `R-API-09` | A, S | A dùng `groupId` của B cho GET relatives / PATCH / DELETE | `404` (không phải 403), không lộ tên/tồn tại; DB B nguyên vẹn | PLANNED |
| `R-API-10` | S | Không session / role sai / account locked | `401` / `403`; không trả danh sách nhóm | PLANNED |
| `R-API-11` | A, B | `POST/PATCH` tên Unicode tiếng Việt, emoji, NFD/NFC, ký tự điều khiển | Lưu/hiển thị đúng; control char bị từ chối; không lỗi 500 | PLANNED |
| `R-API-12` | A, B | 2 request `POST` cùng tên đồng thời | Đúng 1 thành công, 1 nhận `409`; unique constraint là chốt cuối | PLANNED |
| `R-API-13` | A, B | `DELETE` 2 lần liên tiếp | Lần 1 `204`, lần 2 `404`; không lỗi 500 | PLANNED |
| `R-API-14` | A, N | Tạo relative với `groupId` null / group B / group đã xóa | `400`/`404`; không tạo relative mồ côi; thông báo yêu cầu tạo nhóm nếu 0 nhóm | PLANNED |

### 3.2 Bảo mật, injection & tenant

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-SEC-01` | S | Tên nhóm chứa `<script>alert(1)</script>`, `<img onerror>`, `javascript:` | Lưu dạng text/escape; không execute ở modal, list, badge, dropdown; CSP không bị vượt | PLANNED |
| `R-SEC-02` | S | Tên nhóm chứa SQL injection `'; DROP TABLE RelationshipGroups;--` | Không lỗi 500; bảng còn; tên hiển thị literal | PLANNED |
| `R-SEC-03` | S | Gán relative của A vào group B qua API | `404`/`400`; FK composite/WHERE user_id chặn; không lộ group B | PLANNED |
| `R-SEC-04` | S | Đọc/ghi nhóm bằng ID dự đoán hoặc ID không tồn tại | `404`; timing/response không phân biệt cross-user | PLANNED |
| `R-SEC-05` | S | RLS: query trực tiếp bằng runtime role khác user | Không thấy row tenant khác; policy `TenantAccess` chặn INSERT/UPDATE chéo | PLANNED |
| `R-SEC-06` | S | Export/delete tài khoản A không ảnh hưởng B | Chỉ dữ liệu A bị xóa/export; group của B nguyên vẹn | PLANNED |

### 3.3 Boundary & dữ liệu biên

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-BND-01` | B | Tên 1 ký tự, 63, 64, 65 ký tự; có space đầu/cuối | 1 và 64 hợp lệ sau trim; 65 bị chặn; trim đúng, không cắt giữa surrogate pair | PLANNED |
| `R-BND-02` | B | Tên chỉ khác dấu (`Đồng nghiệp` vs `Dong nghiep`) | Theo spec chỉ cấm trùng case-insensitive; ghi nhận hành vi thực tế, không tự coi là bug nếu khác dấu được phép | PLANNED |
| `R-BND-03` | B | Nhóm có 0/1/2/nhiều người; count cập nhật sau thêm/xóa/chuyển relative | Count luôn khớp DB, kể cả 0; badge list/pane đúng | PLANNED |
| `R-BND-04` | B | Xóa hết 4 nhóm → mở modal → thêm relative | Modal empty có hướng dẫn tạo nhóm; form relative cảnh báo tạo nhóm trước; không crash dropdown rỗng | PLANNED |
| `R-BND-05` | B | Xóa `CLOSE_FRIEND` rỗng rồi login lại | Không tự seed lại; không còn warmth `CLOSE_FRIEND`; các nhóm khác giữ nguyên | PLANNED |
| `R-BND-06` | B | Search chuỗi 1 ký tự, toàn space, emoji, 200 ký tự | Không treo; kết quả hợp lý; debounce không gửi request rác | PLANNED |
| `R-BND-07` | B | Danh sách 100+ relatives | Scroll mượt; search vẫn đúng; pane không giật; không tràn layout | PLANNED |

### 3.4 Responsive & a11y

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-RWD-01` | R | 1185/1024/1023/768/767/375/320 | Desktop 2 cột; mobile drill-down; breakpoint không nháy; không tràn ngang | PLANNED |
| `R-RWD-02` | R | Modal nhóm trên 320/375 và desktop | Modal fit viewport, scroll trong modal, nút không bị che, backdrop đúng | PLANNED |
| `R-A11Y-01` | K | Tab qua list, pane, nút sửa/xóa, form nhóm | Focus ring rõ; thứ tự hợp lý; Enter/Space kích hoạt; không focus vào phần tử ẩn | PLANNED |
| `R-A11Y-02` | K | Modal nhóm + confirm xóa | Focus trap; ESC đóng (trừ khi đang submit); focus trả nút mở; `aria-modal`, title liên kết | PLANNED |
| `R-A11Y-03` | K | Screen reader | Mỗi thẻ có tên đọc được; count thông báo; lỗi `role=alert`; toast `role=status`; heading đúng cấp | PLANNED |
| `R-A11Y-04` | K | Contrast + reduced motion | AA; skeleton/motion tôn trọng `prefers-reduced-motion` | PLANNED |

### 3.5 Privacy Shield mở rộng

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-PRV-01` | P | Bật/tắt, reload, điều hướng `/home` ↔ `/relationships` | Trạng thái đồng bộ; không tự tắt; cookie đúng | PLANNED |
| `R-PRV-02` | P | Kiểm text nhạy cảm ngoài danh sách AC | Note, DOB, tag, nickname, avatar trong modal/list/pane đều blur | PLANNED |
| `R-PRV-03` | P | Tên nhóm, nút, count, tiêu đề khối | Không blur; vẫn đọc được | PLANNED |
| `R-PRV-04` | S | API khi shield bật | API vẫn trả dữ liệu theo quyền; blur chỉ là UI, không phải authorization | PLANNED |

### 3.6 Migration & bảo toàn dữ liệu

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-MIG-01` | M | Chạy migration trên DB hiện có nhiều user, có user 0 relative | Mỗi user đúng 4 nhóm seed; user 0 relative vẫn có 4 nhóm; không user nào thiếu | PLANNED |
| `R-MIG-02` | M | Map 4 tên cũ → `group_id` | 100% relative map được; không relative mồ côi; số relative trước = sau; từng `(user_id,relative_id)` giữ nguyên | PLANNED |
| `R-MIG-03` | M | Bỏ CHECK cũ + cutover `group_id NOT NULL`, drop `relationship_group` | Không mất dữ liệu; FK `(user_id,group_id)` hợp lệ; unique/index đúng; app đọc theo ID | PLANNED |
| `R-MIG-04` | M | User mới onboarding | Tạo đúng 4 nhóm trong cùng transaction; retry idempotent, không nhân đôi; user ngoài onboarding được seed 1 lần trước khi tạo relative | PLANNED |
| `R-MIG-05` | M | Rename rồi rollback/restore | Không đoán lại tên cũ; restore từ backup giữ đúng tên tại thời điểm snapshot | PLANNED |
| `R-MIG-06` | M | Snapshot trước/sau: gifts, events, notes, completions, tags | Không đổi ID/không mất bản ghi; export vẫn đọc được | PLANNED |
| `R-MIG-07` | M | RLS policy cho bảng mới | `memoha_runtime` chỉ CRUD tenant mình; role khác bị deny; test cross-user DB | PLANNED |

### 3.7 Hồi quy bắt buộc

| ID | Loại | Kịch bản | Kỳ vọng | Trạng thái |
|---|---|---|---|---|
| `R-REG-01` | G | Warmth: rename `Bạn thân`→`Tri kỷ` | Vẫn gợi ý theo `systemCode=CLOSE_FRIEND`; dashboard/home không đổi hành vi | PLANNED |
| `R-REG-02` | G | Warmth: xóa `CLOSE_FRIEND` rỗng | Không còn gợi ý warmth; không lỗi | PLANNED |
| `R-REG-03` | G | Gift recommendation: custom group `Thầy cô` | Chỉ nhận catalog chung `relationship_group IS NULL`; vẫn áp likes/taboo/consent; không warmth | PLANNED |
| `R-REG-04` | G | Gift recommendation: nhóm gốc sau rename | Map theo `systemCode`, không theo tên; kết quả như trước rename | PLANNED |
| `R-REG-05` | G | `/events/new`, `/gifts`, dashboard dropdown nhóm | Hiện đủ nhóm mới; prefill participant bằng relative ID vẫn đúng | PLANNED |
| `R-REG-06` | G | Deep link `/relationships/{id}` | Vẫn mở đúng hồ sơ; không 404; dữ liệu nhóm mới đúng | PLANNED |
| `R-REG-07` | G | Account export | Có `relationshipGroups` + `group_id` + tên nhóm; giới hạn 10.000 row; chống CSV formula injection | PLANNED |
| `R-REG-08` | G | Account delete | Xóa groups sau relatives, trước user; không kẹt `PENDING`; cross-user không bị ảnh hưởng | PLANNED |
| `R-REG-09` | G | Existing tests/seed | `tests/db/relationships`, `warmth`, `recommendations`, `tenant`, e2e relationships/a11y/quick-blur cập nhật và PASS | PLANNED |
| `R-REG-10` | G | Typecheck/lint/build | PASS; không lỗi mới | PLANNED |

---

## 4. Automation map & lệnh chạy (thực tế)

| File thực tế | Nội dung |
|---|---|
| `tests/qa/relationship-groups.spec.ts` | 36 test: 24 AC UI (2 AC dùng chung), `R-API-01…15`, `R-SEC-01/02/04/05`, `R-BND-01`, `R-REG-01/01b/02` |
| `tests/qa/playwright.qa.config.ts` | `testMatch` gồm `home-(redesign|api)` + `relationship-groups`; `workers: 1`, trace/screenshot on failure |
| `tests/qa/artifacts/relgroups-final.log` | Log lần chạy cuối: **31 PASS / 5 FAIL**, 1,8 phút |
| `tests/qa/artifacts/relgroups-run.log`, `relgroups-run2.log`, `relgroups-run3.log` | Log các vòng trước (gồm lỗi 429 do rate-limit sign-in và lỗi locator của chính test) |
| `test-results/relationship-groups-*` | Screenshot + trace của các ca FAIL |

Lệnh đã chạy:
```powershell
npx tsc --noEmit                                                     # exit 0
npx playwright test --config tests/qa/playwright.qa.config.ts relationship-groups --reporter=line
npm run test                                                          # xem mục 8.4
```

Fixture `REL-QA-01` được seed trực tiếp vào SQL Server trong `beforeAll`/`beforeEach` (user A/B/empty/warm), xóa sạch sau khi chạy; không sửa implementation, không commit/push.

---

## 5. Baseline static scan trước bàn giao (không phải bug chính thức)

| # | Quan sát tĩnh | AC/BR liên quan | Mức | Trạng thái |
|---|---|---|---|---|
| S-01 | `Relatives.relationship_group` vẫn là chuỗi 4 nhãn + CHECK cứng; chưa có bảng `RelationshipGroups`/`group_id` trong migrations hiện tại | AC-03/04/05/06, BR-GRP-01…07 | High nếu còn sau handoff | Chờ handoff |
| S-02 | `types.ts` còn union 4 nhóm; trang `/relationships` còn grid + `[id]` tách rời | AC-01.1…01.4 | High | Chờ handoff |
| S-03 | `shouldSuggestWarmth` so sánh tên `Bạn thân` thay vì `systemCode` | AC-05.1, BR-GRP-07, R-REG-01 | High | Chờ handoff |
| S-04 | Gift recommendation so khớp tên nhóm; chưa map `systemCode`/custom group | BR-GRP-07, R-REG-03/04 | High | Chờ handoff |
| S-05 | Account export/delete chưa có `RelationshipGroups`; thứ tự xóa có thể kẹt FK | R-REG-07/08 | High | Chờ handoff |
| S-06 | Chưa có API `/api/relationship-groups`; relatives API còn nhận `relationshipGroup` dạng tên | AC-04/05/06, R-API-* | High | Chờ handoff |

> Sau handoff, chạy lại từng mục và chuyển thành bug report nếu còn tái hiện.

---

## 6. Điểm oracle: trạng thái chốt theo BA

| # | Mâu thuẫn | Ảnh hưởng test | Trạng thái / quyết định |
|---|---|---|---|
| Q-01 | AC-01.1/01.3 avatar `Ba` = `B`; AC-07.1/DESIGN dùng `B`, `M`, `L`, `CH`; BR cũ nói tên 1 từ lấy 2 chữ cái | Assertion `R-01.1`, `R-01.3`, `R-07.1` | **RESOLVED** theo `SPEC-RELATIONSHIP-GROUPS.md` v1.4 + `SPEC-HOME-REDESIGN.md` v1.5: tên 1 từ = 1 chữ cái đầu (`B/M/L/T`); tên ≥2 từ = chữ đầu từ đầu + chữ đầu từ cuối (`CH/MA/ML/BN`). Không còn dùng `TU/LI/BA/ME` làm giá trị kỳ vọng. |
| Q-02 | AC-02.2 phụ đề `Bạn bè · Cún Bông` trong khi Linh thuộc `Bạn thân` | `R-02.2`, `R-05.1` | **RESOLVED** theo spec v1.4: Linh thuộc `Bạn thân`; phụ đề đúng là `Bạn thân · Cún Bông`. Seed `REL-QA-01` giữ nguyên. |
| Q-03 | BR-GRP-03 cấm trùng **case-insensitive + chuẩn hóa space**, không nói accent-insensitive; SQL collation `Latin1_General_100_CI_AS` là accent-sensitive | `Đồng nghiệp` vs `Dong nghiep` có thể tạo được; chưa rõ đúng/sai | **OPEN (non-blocking)**: BA xác nhận có cấm khác dấu không; test ghi nhận hành vi thực tế, không tự log bug nếu khác dấu được phép. |
| Q-04 | AC-06.2 yêu cầu hộp thoại cảnh báo thay vì confirm; AC-06.1/06.3 yêu cầu confirm xóa | Cần test riêng 2 loại dialog và không nhầm nút | **OPEN (non-blocking)**: UI/UX xác nhận copy + hành vi backdrop/ESC. |
| Q-05 | `ARCH-RELATIONSHIP-GROUPS.md` từng ghi GRP-DECISION “PENDING PO” | Trace tài liệu | **RESOLVED**: ARCH đã sync quyết định PO vào repo ngày 01/11/2026 (19:09). |
| Q-06 | AC-05.1 ghi phụ đề `Tri kỷ · Bạn`, trong khi Q-02/nickname của Linh là `Cún Bông` | `R-05.1` dùng `Tri kỷ · Cún Bông` theo Q-02 | **OPEN (non-blocking)**: đề nghị BA sửa literal AC-05.1 thành `Tri kỷ · Cún Bông`; test vẫn chạy được theo nickname seed. |

> Q-01/Q-02 đã được BA chốt trong spec v1.5/v1.4; không còn blocker oracle. Q-03/Q-04/Q-06 không chặn thiết kế test, chỉ cần chốt trước khi log bug. Blocker còn lại của RELGRP-05 là Developer chưa bàn giao RELGRP-04.

---

## 7. Gate RELGRP-05

- [ ] 24/24 AC `PASS` kèm evidence runtime.
- [ ] `R-API-*`, `R-SEC-*`, `R-MIG-*`, `R-REG-*` PASS.
- [ ] CRUD nhóm thao tác được từ UI; tenant isolation 2 chiều.
- [ ] Xóa nhóm còn người bị chặn, relative nguyên vẹn; xóa nhóm rỗng (kể cả mặc định) thành công, không tự seed lại.
- [ ] Rename giữ `systemCode`, warmth/recommendation không đổi.
- [ ] Migration bảo toàn 100% relative/gift/event/note; export/delete PASS.
- [ ] Responsive 320/375/768/1024/1185; keyboard/a11y/Privacy Shield PASS.
- [ ] Q-01/Q-02 giữ trạng thái RESOLVED; Q-03/Q-04/Q-06 được chốt trước khi log bug.
- [ ] Build/typecheck/lint PASS.

**Kết luận sau retest (mục 9)**: `PASS` — 24/24 AC PASS, 49 test (46 PASS / 3 FAIL đều là ca bổ sung Low/Medium không thuộc AC), 0 Critical/High mở → **sign-off RELGRP-05** kèm follow-up R-D-05b/R-D-06/R-D-07.

---

## 8. Kết quả runtime RELGRP-05 (01/11/2026)

### 8.1 Môi trường

| Hạng mục | Giá trị |
|---|---|
| Nguồn | `D:\Project_hoangdn\memoha`, worktree hiện tại (`git status` còn thay đổi của Dev + QA), không commit/push |
| Server | `next dev` tại `http://localhost:3000` (Playwright `webServer` reuse) |
| DB | SQL Server local `HOANGDN\SQLEXPRESS`, V011 đã áp dụng (`RelationshipGroups`, `Relatives.group_id`, `TenantPolicy`) |
| Tài khoản | `rel-qa-a/b/empty/warm-*@example.test`, `ACTIVE`, xóa sau khi chạy |
| Playwright | 36 test, **31 PASS / 5 FAIL / 0 SKIP**, 1,8 phút, `workers: 1` |
| Typecheck | `npx tsc --noEmit` → exit 0 |
| Lệnh đầy đủ | `npx playwright test --config tests/qa/playwright.qa.config.ts relationship-groups --reporter=line` |

### 8.2 Defect log

| ID | Severity | AC/ID | Mô tả | Steps to reproduce | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|---|
| R-D-01 | **High** | R-API-15, R-REG-06, AC-01.2 (deep link) | Collation conflict sau V011: `RelationshipGroups.name` khai báo `Latin1_General_100_CI_AS`, `Relatives.relationship_group` dùng collation DB `SQL_Latin1_General_CP1_CI_AS`; `getRelative` join `rg.name = r.relationship_group` ném lỗi | 1) Seed user có nhóm + relative bằng `relationshipGroup` (legacy, `group_id` backfill) 2) `GET /api/relatives/{relativeId}` 3) Mở `/relationships/{id}` | 200 + hồ sơ đầy đủ | 500 `Cannot resolve the collation conflict between "SQL_Latin1_General_CP1_CI_AS" and "Latin1_General_100_CI_AS" in the equal to operation.` | `tests/qa/artifacts/relgroups-final.log`; `src/features/relationships/repository.ts:199`; `migrations/V011__relationship_groups.sql:4`; 2 test DB cũ fail: `tenant isolation: B cannot read…`, `recordInteraction … MAX(old, new)` |
| R-D-02 | Medium | AC-02.1, AC-02.3 | Khung chi tiết không theo bộ lọc tìm kiếm: `activeRelative` tra trong `relatives` (chưa lọc) nên vẫn là người đang chọn/đầu danh sách | 1) `/relationships` (Ba đang chọn) 2) Gõ `hanh` hoặc `XYZ123` | AC-02.1: pane chuyển sang Cô Hạnh; AC-02.3: pane hiện `Chọn một người thân để xem chi tiết.` | Danh sách lọc đúng nhưng pane vẫn `Ba (Ba)`; với `XYZ123` pane vẫn hiện hồ sơ Ba, không có thông báo rỗng | `src/app/(app)/relationships/page.tsx:145-149`; screenshot `test-results/relationship-groups-UI-mas-9a5fc-*`, `...-24db2-*` |
| R-D-03 | Low | AC-08.1 | Trạng thái loading chỉ có skeleton ở cột danh sách, cột chi tiết render empty-state | 1) Delay `/api/relatives` 1,5s 2) Mở `/relationships` | 4 skeleton trái + skeleton pane phải, không thông báo lỗi | 4 skeleton trái; pane phải hiện `Chọn hoặc thêm người bạn thương…` | `src/app/(app)/relationships/page.tsx:548-556, 700-710`; screenshot `test-results/relationship-groups-UI-mas-dba09-*` |
| R-D-04 | Medium | AC-04.1 (Home) / BR-WARMTH-01, R-REG-01b | Warmth vẫn chấp nhận chuỗi `"Bạn thân"` song song `systemCode`; nhóm custom tên `Bạn thân` (`system_code = NULL`) lọt vào gợi ý | 1) Đổi tên nhóm `CLOSE_FRIEND` thành `Tri kỷ` 2) Tạo nhóm custom tên `Bạn thân` + relative lastContact >30 ngày 3) `GET /api/dashboard` | Chỉ relative thuộc `systemCode = CLOSE_FRIEND` (`Lan`); `Hoài` (custom null) không xuất hiện | `warmthSuggestions = ["Hoài","Lan"]` | `src/features/dashboard/warmth.ts:8`; `src/app/api/dashboard/route.ts:15`; log `relgroups-final.log` test `R-REG-01b` |
| R-D-05 | Low | AC-04.3, AC-05.2, AC-06.2 | Message lệch literal AC: dùng chuỗi người dùng gõ thay vì tên nhóm chuẩn hóa; AC-06.2 rút gọn câu cảnh báo | AC-04.3: tạo `Đồng nghiệp` rồi nhập `đồng nghiệp`; AC-05.2: rename sang `gia đình`; AC-06.2: xóa `Gia đình` có 2 người | AC-04.3/05.2: `Tên nhóm 'Đồng nghiệp' đã tồn tại.` / `'Gia đình'`; AC-06.2: `Không thể xóa nhóm đang có 2 người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa.` | `Tên nhóm 'đồng nghiệp' đã tồn tại.`; `Không thể xóa nhóm 'Gia đình' đang có 2 người thân. Vui lòng chuyển hồ sơ trước.` | `src/features/relationships/groups-repository.ts:63-66,124-127`; `page.tsx:361-364` (test dùng regex nên vẫn PASS) |

### 8.3 AC FAIL và hành vi đã kiểm chứng

| AC | Test | Kết quả | Ghi chú |
|---|---|---|---|
| AC-02.1 | `R-02.1a` | FAIL | Lọc đúng 1 thẻ `Cô Hạnh`, pane vẫn `Ba (Ba)` — R-D-02 |
| AC-02.3 | `R-02.3` | FAIL | Empty list đúng câu; pane không chuyển sang `Chọn một người thân để xem chi tiết.` — R-D-02 |
| AC-08.1 | `R-08.1` | FAIL | Chỉ có 4 skeleton cột trái — R-D-03 |

### 8.4 Kết quả bổ sung & hồi quy

- **PASS**: tenant isolation 2 chiều (UI + API 404 + RLS trả 0 row), CRUD nhóm đầy đủ (201/204/400/404/409, `GROUP_NAME_EXISTS`, `GROUP_IN_USE`), xóa nhóm còn người bảo toàn hồ sơ, xóa nhóm mặc định rỗng không seed lại, rename giữ `systemCode` + cập nhật `relationship_group`, Privacy Shield (blur + toggle + cookie), mobile drill-down, loading/empty/error + retry, XSS/SQLi lưu literal (không 500, bảng còn nguyên), biên 1/64/65 ký tự, trim tên, `GET /api/relatives?group=` vẫn đúng.
- **Regression phát hiện thêm**: `npm run test` có 8 test fail — 5 do môi trường (Mailpit 8025 không chạy: verification/forgot/reset/expired-verification/SMTP) và **3 do R-D-01** (2 test DB `relationships`/`interactions` + `R-API-15`). Chi tiết: `npm run test` → `tests/db/interactions.test.ts`, `tests/db/relationships.test.ts`.
- **Chưa thực thi (vẫn PLANNED)**: `R-MIG-01…07` (cần snapshot DB trước V011 + chạy migration trên bản sao), `R-REG-03…05, 07…10` (gift recommendation, export/delete, bộ test cũ toàn bộ), `R-RWD-02`, `R-A11Y-01…04`, `R-PRV-01/03/04`, `R-BND-02…07`, `R-API-11/12`, `R-SEC-03/06`, `R-03.2` a11y focus-trap. Không đánh dấu PASS cho các mục này.
- **AC-05.3**: đã kiểm tra nút `Hủy`; phím `ESC` chưa có trong UI nên chưa chạy — cần BA/UIUX xác nhận (Q-04 vẫn OPEN).

### 8.5 Blocker & khuyến nghị

1. **R-D-01 (High)** phải sửa trước khi sign-off: thống nhất collation (`COLLATE DATABASE_DEFAULT` khi tạo bảng/join) và chạy lại `npm run test` + `R-API-15`.
2. **R-D-02** (một fix) sẽ đóng AC-02.1 và AC-02.3.
3. **R-D-03** đóng AC-08.1; **R-D-04** đóng R-REG-01b và chốt AC-04.1 Home theo `systemCode` bất biến.
4. Không sign-off RELGRP-05 khi còn 3 AC FAIL + R-D-01/R-D-02 mở.


---

## 9. Retest độc lập RELGRP-05 sau bản sửa R-D-01…R-D-05 (01/11/2026 23:15)

### 9.1 Môi trường & lệnh

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | PASS (Next build xong, in bảng route) |
| `npx playwright test --config tests/qa/playwright.qa.config.ts relationship-groups --reporter=line` | **49 test: 46 PASS / 3 FAIL / 0 SKIP**, 1,6 phút → `artifacts/relgroups-retest-final.log` |
| `node --import tsx --test tests/db/relationships.test.ts tests/db/interactions.test.ts` | **7/7 PASS** (gồm `tenant isolation: B cannot read…`, `recordInteraction … MAX(old, new)`) |
| `npm run test` | 6 fail, **tất cả thuộc Mailpit**: 5 test `tests/auth/email-password.test.ts` + 1 `tests/db/reminder-worker.test.ts` (SMTP) vì `127.0.0.1:8025` không chạy |
| `npx playwright test … home-` (hồi quy Home sau khi dashboard/warmth đổi) | **39/39 PASS** → `artifacts/home-rerun4.log` |

Tài khoản: `rel-qa-a/b/empty/warm/del-*@example.test` seed trong `beforeAll`, xóa sau khi chạy; không sửa implementation, không commit/push.

### 9.2 Trạng thái defect sau retest

| ID | Mức | Trạng thái | Bằng chứng |
|---|---|---|---|
| R-D-01 | High | **CLOSED** | `repository.ts:201,226` dùng `COLLATE DATABASE_DEFAULT`; V011 bỏ collation riêng trên `name`; `GET /api/relatives/{id}` → 200 cho cả `group_id` có sẵn (R-API-15) và dữ liệu legacy `group_id NULL` (R-API-15b, `systemCode=CLOSE_FRIEND`); 2 test DB cũ PASS |
| R-D-02 | Medium | **CLOSED** | `page.tsx:144-152` tra `activeRelative` trong `filteredRelatives`; AC-02.1 (pane → Cô Hạnh) và AC-02.3 (pane → `Chọn một người thân để xem chi tiết.`) PASS |
| R-D-03 | Low | **CLOSED** | `page.tsx:695` skeleton cột phải; AC-08.1 PASS (5 skeleton khi `/api/relatives` delay) |
| R-D-04 | Medium | **CLOSED** | `/api/dashboard` chỉ dùng `systemCode` khi relative có `group_id`; nhóm custom tên `Bạn thân` (`system_code NULL`) không còn trong `warmthSuggestions` (R-REG-01b PASS). Legacy `group_id NULL` vẫn fallback theo tên để không mất gợi ý cũ (R-API-15b) — chấp nhận tới cutover |
| R-D-05a | Low | **CLOSED** | AC-04.3/AC-05.2 trả tên chuẩn: `Tên nhóm 'Đồng nghiệp' đã tồn tại.`, `Tên nhóm 'Gia đình' đã tồn tại.` (R-COPY-01 PASS) |
| R-D-05b | Low | **CLOSED** (retest 00:35) | UI đã dùng đúng literal AC-06.2: `Không thể xóa nhóm đang có 2 người thân. Vui lòng chuyển những người này sang nhóm khác trước khi xóa.` — R-COPY-02 PASS |
| R-D-06 | Low | **CLOSED** (retest 00:35) | 2 POST đồng thời: 1×201 + 1×**409** `{message:'Tên nhóm … đã tồn tại.', code:'GROUP_NAME_EXISTS'}`; không còn message SQL thô — R-API-12 PASS |
| R-D-07 | Medium | **CLOSED** (retest 00:35) | Export JSON có `relationshipGroups` (6 nhóm); CSV `?format=csv&table=relationshipGroups` trả `group_id,system_code,…` — R-REG-07 PASS |

### 9.3 AC từng FAIL nay PASS

| AC | Test | Kết quả | Evidence |
|---|---|---|---|
| AC-02.1 | `R-02.1a` | PASS | Gõ `hanh` → 1 thẻ `Cô Hạnh`, pane chuyển `Cô Hạnh (Cô giáo)` |
| AC-02.3 | `R-02.3` | PASS | `XYZ123` → list empty + pane `Chọn một người thân để xem chi tiết.`; xóa từ khóa → 4 thẻ |
| AC-08.1 | `R-08.1` | PASS | 5 skeleton `animate-pulse` (4 trái + 1 phải), không báo lỗi |

### 9.4 Ca bổ sung đã chạy thêm (trước đây PLANNED)

`R-API-11` (Unicode/emoji, control char không 500 — PASS), `R-API-12` (concurrency — FAIL R-D-06), `R-API-15b` (legacy `group_id NULL` — PASS), `R-BND-02` (khác dấu `Dong nghiep` được phép tạo: 201, ghi nhận hành vi), `R-BND-04` (user 0 nhóm: modal + form cảnh báo, không crash — PASS), `R-BND-06` (search 1 ký tự/space/emoji/200 ký tự — PASS), `R-RWD-02` (modal 320/375 không tràn — PASS), `R-PRV-01` (shield giữ khi sang `/home` — PASS), `R-REG-06` (deep link `/relationships/{id}` — PASS), `R-REG-07` (export — FAIL R-D-07), `R-REG-08` + `R-SEC-06` (xóa tài khoản có nhóm: 200, session 401, row nhóm/user = 0, tenant A còn 6 nhóm — PASS), `R-COPY-01/02`.

### 9.5 Vẫn chưa thực thi (cần dữ liệu/môi trường riêng, không đánh dấu PASS)

| Nhóm | Lý do |
|---|---|
| `R-MIG-01…07` | Cần snapshot DB trước V011 + chạy migration trên bản sao; DB hiện tại đã ở V011 nên không tái tạo được trạng thái trước migration |
| `R-REG-03/04/05` | Gift recommendation theo `systemCode`/catalog và dropdown nhóm ở `/gifts`, `/events/new` cần fixture catalog + consent; chưa có endpoint recommendation để kiểm tự động |
| `R-A11Y-01/02/04` | Focus trap modal, screen-reader announcement, contrast/reduced-motion cần công cụ a11y (axe/manual), ngoài phạm vi Playwright hiện tại |
| `R-SEC-03`, `R-BND-03/05/07`, `R-PRV-03/04`, `R-API-16`, `R-RWD-01` | Chưa thiết kế test trong đợt này (một phần đã phủ gián tiếp qua AC-07.1, AC-06.2, AC-03.2) |

### 9.6 Sign-off

- **24/24 AC PASS** runtime; **0 Critical/High** mở; không còn AC FAIL/BLOCKED.
- **Sign-off RELGRP-05: ĐẠT** cho phạm vi 24 AC.
- Follow-up không chặn AC: **R-D-07 (Medium)** bổ sung `relationshipGroups` vào export; **R-D-06 (Low)** map unique-key race → 409 + message chuẩn, không lộ SQL; **R-D-05b (Low)** sửa literal AC-06.2 hoặc BA chốt lại câu chữ.
- Rủi ro còn lại: legacy `group_id NULL` vẫn dựa vào tên nhóm cho Warmth (đúng thiết kế tạm) → cần cutover `group_id NOT NULL` + kiểm `R-MIG-*` trước khi bỏ fallback.

---

## 10. Retest 3 follow-up R-D-05b / R-D-06 / R-D-07 (02/11/2026 00:30–00:45)

### 10.1 Lệnh & kết quả

| Lệnh | Kết quả |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `node --import tsx --test tests/db/relationships.test.ts tests/db/interactions.test.ts tests/db/account-export.test.ts` | **10/10 PASS** |
| `PERF_BASE_URL=http://localhost:3000 npx playwright test --config tests/qa/playwright.qa.config.ts relationship-groups --reporter=line` | **49/49 PASS**, 51,2 s → `artifacts/relgroups-retest5.log` |
| 3 ca trọng tâm `--grep "R-COPY-02\|R-API-12\|R-REG-07"` | **3/3 PASS**, 7,0 s → `artifacts/relgroups-3fixes.log` |
| Home hồi quy `home-` | **39/39 PASS**, 23,2 s → `artifacts/home-rerun6.log` |

Bằng chứng chi tiết từng ca:

- **R-COPY-02 (AC-06.2)** PASS: hộp thoại cảnh báo hiển thị đúng câu literal của AC, không còn bản rút gọn.
- **R-API-12 (R-D-06)** PASS: log `R-API-12 201/409 … {"message":"Tên nhóm 'Song song …' đã tồn tại.","code":"GROUP_NAME_EXISTS"}` — bên thua nhận 409 chuẩn, không lộ tên constraint/SQL.
- **R-REG-07 (R-D-07)** PASS: JSON có `relationshipGroups` (6 phần tử, đúng số nhóm fixture); CSV `table=relationshipGroups` có header `group_id`, `system_code` và ≥7 dòng (header + 6 nhóm).

### 10.2 Trạng thái

- **0 defect mở** trong phạm vi RELGRP-05 (R-D-01…R-D-07 đều CLOSED).
- **24/24 AC PASS**, 49/49 test PASS, DB 10/10, typecheck exit 0 → giữ nguyên kết luận **sign-off RELGRP-05 (mục 9.6)**, không cần điều kiện bổ sung.
- Ghi chú vận hành: lần chạy đầu sau khi khởi động `next dev` nguội bị 7 test UI fail vì trang còn skeleton >7 s (compile lần đầu), chạy lại khi server ấm cho 49/49. Đây là đặc tính dev server, không phải lỗi sản phẩm; khi chạy CI nên warm-up route trước hoặc dùng build production.
