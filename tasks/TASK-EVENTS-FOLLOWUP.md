# EVT-07 — Chỉnh giao diện Sự kiện và sửa luồng tạo mới

## Yêu cầu chủ dự án

- Ảnh tham chiếu: `C:\Users\Admin\OpenBot\Shared\Transfers\da527db5-5de4-4f24-a045-c4b5ebe0025a\image.png`, `image-2.png`, `image-3.png` cùng thư mục.
- Trên `/events`, cải thiện typography đang khó nhìn; thu nhỏ nút “Loại dịp lễ”; bộ lọc thời gian mặc định là “Trong tháng này”.
- Trong popup loại dịp, năm loại ban đầu chỉ là gợi ý: người dùng phải sửa/xóa được như loại tự tạo. Giữ an toàn dữ liệu sự kiện đang dùng loại đó, phân quyền theo tài khoản và các liên kết hiện có.
- Form tạo sự kiện mới hiện không thêm được: tái hiện bằng dữ liệu/API thật, tìm nguyên nhân, sửa và kiểm tra DB sau lưu.
- Thay danh sách tag người liên quan đang trải dài bằng dropdown tìm kiếm, chọn nhiều người; dùng tốt khi có nhiều người, bàn phím và mobile.
- Bảo toàn EVT-05/06, dữ liệu hiện có, Privacy Shield, nhắc lịch, quà gắn dịp, direct `/events/new`, reduced motion. Không sửa migration đã áp dụng; không reset/commit/push hay cài package.

## Backlog và cổng bàn giao

| ID | Owner | Deliverable | Definition of done |
|---|---|---|---|
| EVT-07-DIAG | QA/Tester | Báo cáo tái hiện lỗi tạo sự kiện trong `tests/qa/` | Có dữ liệu đầu vào, request/response/status, console, nguyên nhân nghi ngờ; không sửa implementation. |
| EVT-07-BA | BA | `docs/specs/SPEC-EVENTS-FOLLOWUP.md` | AC Given/When/Then cho 5 yêu cầu; chốt hành vi sửa/xóa loại ban đầu và loại đang được dùng, không mất event. |
| EVT-07-UX | UI/UX | `docs/design/DESIGN-EVENTS-FOLLOWUP.md` | Typography, kích thước nút, bộ lọc mặc định, popup CRUD và searchable multi-select desktop/mobile/a11y có thông số kiểm được. |
| EVT-07-SA | SA | `docs/arch/ARCH-EVENTS-FOLLOWUP.md` | Contract sửa/xóa loại ban đầu tenant-safe, giữ mã loại/dữ liệu cũ; đánh giá sửa lỗi lưu theo báo cáo QA; migration cộng dồn nếu thật cần. |
| EVT-07-DEV | Developer | `src/**`, migration mới nếu cần | Sửa root cause, thực hiện UI/contract, test focused, typecheck/build và runtime/API/DB PASS; không chạm thay đổi ngoài feature. |
| EVT-07-QA | QA/Tester | Test và báo cáo sign-off trong `tests/qa/` | Kiểm dữ liệu thật, nhiều người, tenant, a11y/mobile, regression EVT-05/06; 0 Critical/High/Medium mở. |

## Trình tự

PM → BA → UI/UX → SA → Developer → QA; QA tái hiện lỗi tạo mới sớm để cung cấp bằng chứng cho BA/SA/Developer. Worktree hiện có nhiều staged/unstaged/untracked, phải bảo toàn.
