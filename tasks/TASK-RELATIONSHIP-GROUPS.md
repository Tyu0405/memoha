# TASK-RELATIONSHIP-GROUPS — Người Thương và quản lý nhóm quan hệ

## Mục tiêu và phạm vi

- Yêu cầu mới của chủ dự án ngày 01/11/2026: cập nhật màn Người Thương theo ảnh `C:\Users\Admin\OpenBot\Shared\Transfers\a139c6d7-d0a6-4fc1-b0a4-7d8d8ce77c0e\image.png`; cho từng user **xem, thêm, sửa, xóa nhóm quan hệ**.
- Mẫu URL: https://memory-meetup-calendar.lovable.app/. Lúc PM kiểm tra, URL vẫn hiển thị home cũ và nút “Người Thương” không đổi màn quan sát được; dùng ảnh đính kèm làm mốc cho màn Người Thương cho tới khi bản mẫu công khai cập nhật.
- Ảnh cho thấy sidebar, nút “Nhóm quan hệ”, ô tìm người thương, danh sách chọn người và pane chi tiết có ghi chú riêng tư, ngày sinh, sở thích/kiêng kỵ, lần tương tác gần nhất, sửa/xóa hồ sơ. Ảnh **chưa mô tả** màn CRUD nhóm.
- Tách khỏi TASK-HOME-REDESIGN. Không tự thay đổi các màn khác ngoài chỗ tích hợp dữ liệu nhóm đã được BA/SA xác nhận.

## Hiện trạng cần bảo toàn

- Trang `src/app/(app)/relationships/page.tsx` đang hiển thị grid và lọc theo 4 nhóm cố định; hồ sơ chi tiết ở `relationships/[id]/page.tsx`.
- `src/features/relationships/types.ts` giới hạn `Gia đình`, `Người thương`, `Bạn thân`, `Bạn bè`; `migrations/V003__relationships.sql` có CHECK cùng 4 nhóm. Catalog quà trong V009 cũng dùng nhóm cố định; các test và logic gợi ý phụ thuộc `relationship_group`.
- Repo có thay đổi staged/unstaged/untracked; không reset, ghi đè, commit, push hay cài package khi chưa cần và được phép theo quy định dự án.

## Sprint backlog và gate

| ID | Owner | Đầu ra | Definition of done | Phụ thuộc |
|---|---|---|---|---|
| RELGRP-01 | BA | `docs/specs/SPEC-RELATIONSHIP-GROUPS.md` | Có user stories/AC kiểm được cho bố cục Người Thương và xem/thêm/sửa/xóa nhóm theo user; xác định trường tên, trùng tên, nhóm mặc định, đổi tên, xóa nhóm có người, điều hướng, tìm/lọc, trạng thái empty/loading/error, quyền riêng tư; đánh dấu quyết định sản phẩm chưa được ảnh thể hiện. | Ticket này |
| RELGRP-02 | UI/UX | `docs/design/DESIGN-RELATIONSHIP-GROUPS.md` | Mô tả desktop/mobile cho danh sách–chi tiết và màn quản lý nhóm; trạng thái create/edit/delete/confirm/error, focus/keyboard, Privacy Shield, responsive; map đầy đủ AC, không suy diễn màn CRUD từ ảnh. | RELGRP-01 |
| RELGRP-03 | SA | `docs/arch/ARCH-RELATIONSHIP-GROUPS.md` và contract/type khi được duyệt | Thiết kế migration/API/model tối thiểu cho nhóm sở hữu theo user, bảo toàn dữ liệu 4 nhóm cũ; nêu rõ RLS/tenant isolation, rename/delete policy, tác động tới relatives, warmth, catalog/recommendations, export/delete và test/seed; không làm mất dữ liệu khi nâng cấp. | RELGRP-01, RELGRP-02, quyết định PO đã chốt |
| RELGRP-04 | Developer | Màn Người Thương và CRUD nhóm chạy với dữ liệu thật | Giữ hồ sơ hiện có; API kiểm owner/validation; nhóm CRUD thao tác được từ UI; tìm/lọc và pane chi tiết đúng AC; không còn tag/nhóm demo giả; build/typecheck/test/smoke phù hợp PASS kèm bằng chứng. | RELGRP-01–03 |
| RELGRP-05 | QA/Tester | Test matrix và bằng chứng chạy | Trace 100% AC; kiểm CRUD, migration giữ dữ liệu, trùng tên/đầu vào xấu, xóa nhóm đang dùng, cross-user isolation, responsive/a11y/Privacy Shield và hồi quy recommendation/export; Critical/High còn mở thì không sign-off. | RELGRP-04 |

## Quyết định PO ngày 01/11/2026

- GRP-DECISION-01: Chặn xóa nhóm còn người thân; người dùng chuyển từng hồ sơ trước. Không xóa hồ sơ người thương như tác dụng phụ.
- GRP-DECISION-02: Cho phép sửa tên và xóa cả bốn nhóm khởi tạo khi rỗng. Nhóm đã xóa không được tự tạo lại khi đăng nhập; nếu không còn nhóm nào, hướng dẫn tạo nhóm trước khi thêm người thân.
- GRP-DECISION-03: Nhóm tự tạo chỉ nhập tên và dùng gợi ý quà chung; không chọn loại quan hệ nền tảng. Quy tắc Warmth của nhóm gốc Bạn thân phải giữ đúng sau khi đổi tên, dựa trên định danh ổn định thay vì tên hiển thị.
- Màn CRUD nhóm không có ảnh tham chiếu; UI/UX thiết kế theo spec BA và các quyết định trên.
