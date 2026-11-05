# QA TEST MATRIX — MODULE TƯƠNG TÁC (INTERACTIONS)

- **Ticket / Module**: `MODULE-INTERACTIONS` / `/interactions`
- **QA / Tester**: QA Teammate
- **Ngày lập**: 03/11/2026
- **Tài liệu căn cứ & Tham chiếu**:
  1. `docs/specs/SPEC-INTERACTIONS.md` v1.0 (Quy tắc nghiệp vụ, User Stories & 36+ ACs)
  2. `docs/arch/ARCH-INTERACTIONS.md` (Kiến trúc DB, Migration V019, API Contracts, RLS & Safe Delete)
  3. `docs/design/UIUX-INTERACTIONS.md` (Design Tokens Warm Minimalist, Motion Specs Zero-CLS, Micro-interactions)
- **Tài khoản kiểm thử**:
  - `feedback-user@example.test` / `feedback-pass-12345` (Standard User)
  - `catalog-admin@example.test` / `catalog-pass-12345` (Admin)
- **Môi trường & Base URL**: `http://localhost:3000`
- **Phạm vi lưu trữ**: `memoha/tests/qa/` (Tuân thủ nghiêm ngặt quy tắc không tạo file ngoài repo memoha)

---

## 1. QUY ƯỚC TRẠNG THÁI & PHÂN LOẠI TEST

| Trạng thái | Ý nghĩa | Điều kiện chuyển |
|---|---|---|
| `PLANNED` | Đã thiết kế test case, sẵn sàng thực thi | Thiết kế hoàn tất trong tài liệu này |
| `READY` | Test script Playwright đã viết sẵn sàng chạy | Chờ Developer deploy build cổng 3000 |
| `PASS` | Đã chạy tự động và đạt 100% kỳ vọng | Có Playwright line report, snapshot, API 200/201 |
| `FAIL` | Chạy phát hiện lỗi hoặc sai lệch spec | Mở bug report với Steps, Actual, Expected, Evidence |
| `BLOCKED` | Bị chặn do thiếu API / migration chưa chạy | Ghi rõ lý do và component phụ thuộc |

**Ký hiệu phân loại test (Test Types)**:
- `F` (Functional): Chức năng cốt lõi
- `U` (UI/UX & Motion): Giao diện, token màu, hover elevation, zero-CLS
- `V` (Validation & Boundary): Ràng buộc dữ liệu, độ dài, thời gian
- `A` (API Contract & Integration): Endpoint schema, mã lỗi HTTP
- `S` (Security & Safe Guard): Tenant isolation, Safe Delete guard
- `R` (Responsive): Desktop vs Mobile navigation

---

## 2. MA TRẬN KIỂM THỬ TOÀN DIỆN (ACCEPTANCE CRITERIA TRACEABILITY MATRIX)

### NHÓM 1: NAVIGATION & VỊ TRÍ SIDEBAR (US-01)

| Test ID | AC Mapping | Phân loại | Mô tả kịch bản | Điều kiện tiên quyết | Các bước thực hiện | Kết quả kỳ vọng | Trạng thái |
|---|---|:---:|---|---|---|---|:---:|
| **TC-INT-01** | AC-01.1 | `U`, `F` | Vị trí tab "Tương tác" trên Sidebar Desktop | Đã đăng nhập tài khoản chuẩn | 1. Mở trang chủ `/home` trên Desktop (1280x800).<br>2. Định vị menu nav trong sidebar `aside nav`.<br>3. Kiểm tra vị trí tương đối giữa Dashboard, Tương tác và Người thương. | Tab "Tương tác" nằm **ngay dưới** "Dashboard" (`/home`) và **ngay trên** "Người Thân" (`/relationships`). Text và Icon (`MessageSquare`) hiển thị chuẩn. | `READY` |
| **TC-INT-02** | AC-01.2 | `F`, `U` | Điều hướng đúng `/interactions` & Trạng thái Active Highlight | Đang ở bất kỳ màn hình nào | 1. Click vào tab "Tương tác" trên sidebar.<br>2. Kiểm tra URL thay đổi.<br>3. Kiểm tra class highlight active trên sidebar item. | URL chuyển sang `/interactions`. Tab Tương tác được highlight với background ấm (`bg-[#FDF2EE]` / `text-[#C25E3E]`). | `READY` |
| **TC-INT-03** | AC-01.3 | `R`, `U` | Điều hướng trên Mobile Navigation (Bottom Nav / Drawer) | Viewport mobile (390x844) | 1. Đặt viewport iPhone 14 (390x844).<br>2. Mở `/home`.<br>3. Kiểm tra bottom navigation bar hoặc slide-out drawer. | Nút Tương tác xuất hiện trong mobile nav, click chuyển đến `/interactions` mượt mà. | `READY` |

---

### NHÓM 2: DANH SÁCH TƯƠNG TÁC & HIỂN THỊ (US-02, US-07, US-08)

| Test ID | AC Mapping | Phân loại | Mô tả kịch bản | Điều kiện tiên quyết | Các bước thực hiện | Kết quả kỳ vọng | Trạng thái |
|---|---|:---:|---|---|---|---|:---:|
| **TC-INT-04** | AC-02.1 | `F`, `U` | Hiển thị màn hình theo Dòng thời gian (Timeline View) | User có >= 3 tương tác trong các mốc thời gian khác nhau | 1. Mở `/interactions`.<br>2. Chọn chế độ hiển thị Timeline.<br>3. Quan sát các nhóm mốc thời gian và node trục thời gian. | Tương tác sắp xếp theo thời gian đảo ngược; nhóm thành Hôm nay, Tuần này, Tháng này; mỗi node có icon kiểu tương tác. | `READY` |
| **TC-INT-05** | AC-02.2 | `U`, `F` | Hiển thị Lưới thẻ (Grid Cards) & Hover Elevation | Đang ở chế độ Grid | 1. Chuyển sang Grid View.<br>2. Hover chuột lên thẻ tương tác bất kỳ.<br>3. Kiểm tra CSS transform và shadow. | Thẻ nâng nhẹ (`translateY(-2px)`), shadow chuyển từ êm dịu sang nổi bật (`shadow-md`), viền chuyển sang `border-stone-300`. | `READY` |
| **TC-INT-06** | AC-02.3 | `F` | Nút chuyển đổi View Mode & Ghi nhớ trạng thái | Màn hình `/interactions` | 1. Click toggle chuyển sang Grid.<br>2. Reload trang.<br>3. Kiểm tra chế độ hiển thị sau khi reload. | Chế độ Grid được duy trì (lưu qua localStorage hoặc query param), không bị reset về Timeline ngoài ý muốn. | `READY` |
| **TC-INT-07** | AC-02.4 | `U`, `F` | Trạng thái rỗng (Empty State) ban đầu | Tài khoản mới chưa có tương tác nào | 1. Truy cập `/interactions` với tài khoản rỗng.<br>2. Kiểm tra giao diện empty state. | Hiển thị hình minh họa ấm áp, tiêu đề nhẹ nhàng và nút CTA `+ Thêm tương tác` rõ ràng. | `READY` |
| **TC-INT-08** | AC-07.1 | `F`, `V` | Tìm kiếm từ khóa theo ghi chú & tên người thân (Debounce 300ms) | Đã có các tương tác mẫu | 1. Nhập từ khóa tiếng Việt có dấu và không dấu vào ô tìm kiếm.<br>2. Đợi 300ms debounce. | Danh sách tự động lọc đúng bản ghi khớp từ khóa trong nội dung ghi chú hoặc tên người thân. | `READY` |
| **TC-INT-09** | AC-07.2 | `F` | Lọc đa tiêu chí (Người thân, Kiểu tương tác, Sự kiện, Ngày) | Danh sách nhiều dữ liệu | 1. Chọn Người thân: "Ba".<br>2. Chọn Kiểu: "Gọi điện".<br>3. Kiểm tra danh sách lọc. | Chỉ hiển thị các tương tác thỏa mãn đồng thời các tiêu chí đã chọn. | `READY` |
| **TC-INT-10** | AC-07.3 | `F`, `B` | Phân trang chuẩn 10 bản ghi/trang & Điều hướng | User có > 15 bản ghi tương tác | 1. Quan sát danh sách trang 1.<br>2. Chuyển sang trang 2.<br>3. Kiểm tra số lượng và thứ tự. | Đúng 10 bản ghi trên trang 1, các nút Trang sau / Trang trước hoạt động chính xác. | `READY` |

---

### NHÓM 3: FORM THÊM / SỬA TƯƠNG TÁC & MULTI-RELATIVE (US-03, US-04, US-05, US-08)

| Test ID | AC Mapping | Phân loại | Mô tả kịch bản | Điều kiện tiên quyết | Các bước thực hiện | Kết quả kỳ vọng | Trạng thái |
|---|---|:---:|---|---|---|---|:---:|
| **TC-INT-11** | AC-03.1 | `F`, `U` | Mở Drawer / Modal Thêm tương tác | Màn hình `/interactions` | Click nút Primary CTA `+ Thêm tương tác` ở góc trên bên phải. | Slide-over Drawer trượt mượt mà từ cạnh phải (Desktop) hoặc Modal hiện giữa màn hình. | `READY` |
| **TC-INT-12** | AC-03.2 | `F` | Chọn 1 người thân qua Searchable Combobox | Trong Drawer thêm mới | 1. Click vào ô Người liên quan.<br>2. Gõ tìm kiếm không dấu "me".<br>3. Chọn "Mẹ". | Người thân được chọn và xuất hiện dưới dạng Chip tag. | `READY` |
| **TC-INT-13** | AC-03.3 | `F` | Gán NHIỀU người liên quan (1-N Relatives) | Trong Drawer thêm mới | 1. Chọn "Ba".<br>2. Tiếp tục tìm và chọn "Mẹ", "Em gái".<br>3. Kiểm tra danh sách Chip tag và nút xóa chip (x). | Cả 3 người đều hiển thị dưới dạng Chip; click (x) trên chip "Em gái" gỡ bỏ người đó chính xác. | `READY` |
| **TC-INT-14** | AC-03.4 | `V` | Validate bắt buộc chọn ít nhất 1 người liên quan | Chưa chọn người nào | 1. Để trống người liên quan.<br>2. Nhập ghi chú hợp lệ.<br>3. Bấm "Lưu tương tác". | Chặn submit, hiển thị thông báo lỗi yêu cầu chọn ít nhất 1 người liên quan. | `READY` |
| **TC-INT-15** | AC-03.5 | `U`, `F` | Cảnh báo điều kiêng kỵ (Taboo Warning) | Người thân có taboo note (vd: "Dị ứng hải sản") | Chọn người thân có taboo note vào form. | Banner cảnh báo kiêng kỵ màu hổ phách (`bg-amber-50`) hiển thị nhẹ nhàng, không chặn người dùng. | `READY` |
| **TC-INT-16** | AC-04.1 | `F` | Chế độ "Gắn với Sự kiện / Dịp lễ" | Đã chọn người thân có sự kiện | 1. Bật tab/switch "Gắn sự kiện".<br>2. Mở dropdown chọn sự kiện. | Dropdown tải danh sách sự kiện liên quan đến người thân đã chọn. | `READY` |
| **TC-INT-17** | AC-04.2 | `F` | Lọc sự kiện theo người thân đã chọn | Có sự kiện riêng của "Ba" và "Mẹ" | 1. Chọn người thân là "Ba".<br>2. Quan sát dropdown sự kiện. | Chỉ hiển thị sự kiện của "Ba" (hoặc sự kiện chung), không hiển thị sự kiện riêng của người khác. | `READY` |
| **TC-INT-18** | AC-05.1 | `F` | Chế độ "Tương tác tự do" | Trong Drawer thêm mới | Chuyển sang tab "Tự do". | Hiển thị trường chọn Kiểu tương tác tùy chỉnh thay vì trường Sự kiện. | `READY` |
| **TC-INT-19** | AC-05.2 | `U` | Chuyển đổi giữa 2 chế độ mượt mà (Zero CLS) | Drawer đang mở | 1. Click qua lại giữa "Gắn sự kiện" và "Tự do".<br>2. Đo đạc layout shift và animation chiều cao. | Khung form co giãn mượt mà (`transition-[height]`), nội dung fade-in, không giật cục (CLS = 0). | `READY` |
| **TC-INT-20** | AC-05.4 | `V` | Textarea ghi chú & Bộ đếm ký tự (Max 2000 chars) | Drawer đang mở | 1. Nhập văn bản.<br>2. Quan sát bộ đếm (vd: `45/2000`).<br>3. Thử dán > 2000 ký tự. | Bộ đếm cập nhật real-time; chặn hoặc cắt ngắn khi vượt quá 2000 ký tự. | `READY` |
| **TC-INT-21** | AC-05.5 | `V` | Ràng buộc thời gian: Không cho phép ghi nhận tương lai | Drawer đang mở | Chọn thời gian tương tác lớn hơn thời điểm hiện tại + 1 phút. | Form báo lỗi không hợp lệ, không cho phép lưu tương tác trong tương lai. | `READY` |
| **TC-INT-22** | AC-08.4 | `F`, `A` | Đồng bộ đa chiều: Tương tác hiển thị trong Hồ sơ từng người thân | Lưu tương tác gán cho cả "Ba" và "Mẹ" | 1. Lưu tương tác.<br>2. Truy cập hồ sơ `/relationships/[idBa]`.<br>3. Truy cập hồ sơ `/relationships/[idMe]`. | Tương tác xuất hiện đầy đủ trong lịch sử thời gian của cả Ba và Mẹ. | `READY` |

---

### NHÓM 4: QUẢN LÝ KIỂU TƯƠNG TÁC & SAFE DELETE GUARD (US-06)

| Test ID | AC Mapping | Phân loại | Mô tả kịch bản | Điều kiện tiên quyết | Các bước thực hiện | Kết quả kỳ vọng | Trạng thái |
|---|---|:---:|---|---|---|---|:---:|
| **TC-INT-23** | AC-06.1 | `F`, `U` | Mở Modal Quản lý kiểu tương tác | Màn hình `/interactions` | Click nút icon Sliders/Settings cạnh tiêu đề trang. | Modal "Quản lý kiểu tương tác" hiển thị với danh sách kiểu hiện tại. | `READY` |
| **TC-INT-24** | AC-06.2 | `F`, `A` | Tự động khởi tạo 5 kiểu tương tác starter mặc định | User lần đầu mở module | Kiểm tra danh sách kiểu tương tác trả về từ API `/api/interaction-types`. | Tự động có sẵn 5 kiểu starter (Gọi điện, Nhắn tin, Gặp mặt, Ăn uống, Cà phê) với đầy đủ icon Lucide. | `READY` |
| **TC-INT-25** | AC-06.3 | `F` | Thêm mới kiểu tương tác tùy chỉnh | Trong Modal quản lý kiểu | 1. Nhập tên kiểu mới (vd: "Tập thể thao").<br>2. Chọn icon (vd: `Activity`).<br>3. Bấm "Thêm kiểu". | Kiểu mới được tạo thành công, xuất hiện ngay trong danh sách và các dropdown lựa chọn. | `READY` |
| **TC-INT-26** | AC-06.4 | `F` | Chỉnh sửa tên và icon của kiểu tương tác | Có kiểu tương tác tự tạo | 1. Click nút Sửa trên kiểu "Tập thể thao".<br>2. Đổi tên thành "Chạy bộ", đổi icon.<br>3. Bấm "Cập nhật". | Tên và icon mới được cập nhật tức thì trên giao diện. | `READY` |
| **TC-INT-27** | AC-06.5 | `S`, `V` | **SAFE DELETE GUARD**: Chặn xóa kiểu tương tác nếu đang có bản ghi sử dụng | Kiểu "Gọi điện" đang được gắn trong ít nhất 1 tương tác | 1. Trong modal quản lý kiểu, tìm kiểu "Gọi điện".<br>2. Quan sát nút xóa hoặc thử thực hiện hành động xóa. | Nút xóa bị vô hiệu hóa kèm tooltip giải thích, hoặc bấm xóa trả về HTTP 409 (`TYPE_IN_USE`) với thông báo lỗi rõ ràng. Bản ghi không bị xóa. | `READY` |
| **TC-INT-28** | AC-06.6 | `S`, `F` | Xóa an toàn kiểu tương tác khi không có bản ghi nào sử dụng | Kiểu tương tác mới tạo chưa gắn vào bất kỳ tương tác nào | 1. Tìm kiểu chưa sử dụng.<br>2. Bấm nút Xóa.<br>3. Xác nhận trên hộp thoại. | Xóa thành công, kiểu biến mất khỏi danh mục, Toast thông báo thành công. | `READY` |

---

### NHÓM 5: HỢP NHẤT QUICK NOTE DASHBOARD (US-09)

| Test ID | AC Mapping | Phân loại | Mô tả kịch bản | Điều kiện tiên quyết | Các bước thực hiện | Kết quả kỳ vọng | Trạng thái |
|---|---|:---:|---|---|---|---|:---:|
| **TC-INT-29** | AC-09.1 | `F`, `A` | Dropdown hình thức tại Dashboard Quick Note dùng chung danh mục động | Đã cấu hình thêm kiểu mới ở module Tương tác | 1. Mở trang Dashboard (`/home`).<br>2. Kiểm tra dropdown "Hình thức" trong widget Quick Note. | Không còn mảng tĩnh hardcode; dropdown chứa đầy đủ danh mục động lấy từ `/api/interaction-types`. | `READY` |
| **TC-INT-30** | AC-09.2 | `F`, `A` | Tương tác tạo từ Quick Note Dashboard xuất hiện ngay trên Timeline `/interactions` | Dashboard (`/home`) | 1. Chọn người thân, hình thức và nhập ghi chú: "Vừa gọi hỏi thăm sức khỏe mẹ".<br>2. Bấm "Ghi nhận".<br>3. Chuyển sang `/interactions`. | Tương tác vừa tạo xuất hiện ngay ở đầu Dòng thời gian và Lưới thẻ của `/interactions`. | `READY` |
| **TC-INT-31** | AC-09.3 | `A`, `S` | Quick Note Dashboard dùng chung API `/api/interactions` & Validation | Đang ở Dashboard | Thử gửi Quick Note thiếu người thân hoặc quá 2000 ký tự. | Gặp cùng quy tắc validation server-side như màn hình chính, phản hồi lỗi chuẩn. | `READY` |
| **TC-INT-32** | AC-09.4 | `F`, `U` | Reset form và cập nhật trạng thái liên lạc gần nhất | Dashboard (`/home`) | 1. Tạo tương tác thành công từ Quick Note.<br>2. Quan sát widget Quick Note và thẻ Người thân trên Dashboard. | Form Quick Note được làm mới; thông tin "Lần liên lạc gần nhất" của người thân được cập nhật. | `READY` |

---

## 3. KẾ HOẠCH THỰC THI & TỰ ĐỘNG HÓA

- **Test Suite File**: `D:/Project_hoangdn/memoha/tests/qa/interactions.spec.ts`
- **Playwright Config**: `D:/Project_hoangdn/memoha/tests/qa/playwright.interactions.config.ts`
- **Lệnh chạy kiểm thử**:
  ```bash
  npx playwright test --config=tests/qa/playwright.interactions.config.ts
  ```
- **Tiêu chuẩn nghiệm thu (Definition of Done for QA)**:
  - 100% test cases trong 5 nhóm cốt lõi được mã hóa tự động trong `interactions.spec.ts`.
  - Toàn bộ 32 Test Cases tương ứng với 36 ACs trong spec đều có assertions tường minh.
  - Sẵn sàng kích hoạt kiểm thử runtime trên cổng 3000 ngay khi Developer hoàn tất bản build.

---

## PHỤ LỤC A — Trạng thái tự động hóa (cập nhật 2026-11-04)

Bộ tự động: `tests/qa/interactions.spec.ts` — config `tests/qa/playwright.interactions.config.ts` — chạy: `npx playwright test --config tests/qa/playwright.interactions.config.ts`

| Case trong ma trận | Test ID trong spec | Trạng thái |
| --- | --- | --- |
| TC-INT-01 (AC-01.1) | TC-INT-01 | Automated — PASS |
| TC-INT-02 (AC-01.2) | TC-INT-02 | Automated — PASS |
| TC-INT-03 (AC-01.3) | TC-INT-03 | Automated — PASS |
| TC-INT-04 (AC-02.1 Timeline view) | — | **CHƯA tự động hóa** |
| TC-INT-05 (AC-02.2) | TC-INT-05 | Automated — PASS |
| TC-INT-06 (AC-02.3 View toggle & ghi nhớ) | — | **CHƯA tự động hóa** |
| TC-INT-07 (AC-02.4 Empty state) | — | **CHƯA tự động hóa** (cần tài khoản sạch) |
| TC-INT-08 (AC-07.1) | TC-INT-08 | Automated — PASS |
| TC-INT-09 (AC-07.2) | TC-INT-09 (partial) | Automated một phần — PASS |
| TC-INT-10 (AC-07.3 Pagination 10/trang) | — | **CHƯA tự động hóa** |
| TC-INT-11 (AC-03.1) | TC-INT-11 | Automated — PASS |
| TC-INT-12 (AC-03.2) | TC-INT-12 | Automated — PASS |
| TC-INT-13 (AC-03.3 N relatives) | — | **CHƯA tự động hóa** |
| TC-INT-14 (AC-03.4) | TC-INT-14 | Automated — PASS |
| TC-INT-15 (AC-03.5 Taboo warning) | — | **CHƯA tự động hóa** |
| TC-INT-16 (AC-04.1 Event mode) | nằm trong TC-INT-19 | Automated một phần — PASS |
| TC-INT-17 (AC-04.2 Filter sự kiện theo người) | — | **CHƯA tự động hóa** |
| TC-INT-18 (AC-05.1 Free mode) | nằm trong TC-INT-19 | Automated một phần — PASS |
| TC-INT-19 (AC-05.2 Zero CLS) | TC-INT-19 | Automated — PASS |
| TC-INT-20 (AC-05.4 Counter 2000) | TC-INT-20 | Automated — PASS |
| TC-INT-21 (AC-05.5 Future time) | TC-INT-21 | Automated — PASS |
| TC-INT-22 (AC-08.4 Sync hồ sơ người thân) | — | **CHƯA tự động hóa** |
| TC-INT-23 (AC-06.1) | TC-INT-23 | Automated — PASS |
| TC-INT-24 (AC-06.2) | TC-INT-24 | Automated — PASS |
| TC-INT-25 (AC-06.3) | TC-INT-25 | Automated — PASS |
| TC-INT-26 (AC-06.4 Sửa tên + icon) | một phần trong TC-INT-33 | Automated một phần — PASS |
| TC-INT-27 (AC-06.5 Safe delete 409) | TC-INT-27 | Automated — PASS |
| TC-INT-28 (AC-06.6 Xóa khi không dùng) | — | **CHƯA tự động hóa** |
| TC-INT-29 (AC-09.1) | TC-INT-29 | Automated — PASS |
| TC-INT-30 (AC-09.2) | TC-INT-30 | Automated — PASS |
| TC-INT-31 (AC-09.3 API/validation Quick Note) | — | **CHƯA tự động hóa** |
| TC-INT-32 (AC-09.4 Reset form + cập nhật liên lạc gần nhất) | — | **CHƯA tự động hóa** |
| **TC-INT-33 (MỚI)** Icon Picker Popover dạng lưới (1-click, bỏ chọn/mặc định, không tràn viền desktop/mobile) | TC-INT-33 | Automated — PASS |

**Tổng hợp**: 14 test automated, 14 PASS. Phủ 19/32 case ma trận (~59%); 13 case còn lại chưa tự động hóa (danh sách ở trên).
