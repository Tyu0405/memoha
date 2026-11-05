# Sprint-04 QA Matrix — Admin Users, Feedback & RBAC

**Trạng thái:** Chuẩn bị xong; chưa chạy vì Developer đang triển khai API/UI. Không cấp sign-off trước khi có runtime evidence.

**Nguồn căn cứ:** `docs/specs/SPEC-ADMIN-USERS-FEEDBACK.md` (36 AC), `docs/specs/UIUX-ADMIN-USERS-FEEDBACK.md`, `docs/specs/ARCH-ADMIN-USERS-FEEDBACK.md`.

## Điều kiện nghiệm thu

- Trace đủ **36/36 AC** bên dưới; kiểm thử desktop 1440×900 và mobile 390×844 cho các luồng UI.
- Kiểm thử API/RBAC trên đúng build đang chạy; dùng tài khoản và dữ liệu QA trong database cô lập. Không dùng tài khoản hoặc dữ liệu người dùng thật.
- Với upload, kiểm tra response, byte signature, quyền truy cập file và cleanup; không coi preview phía client là bằng chứng lưu thành công.
- Chỉ ký ĐẠT khi toàn bộ AC PASS, không còn lỗi Critical/High, và có log + ảnh cho Users, Feedback Modal, Kanban và mobile.

## Ma trận truy vết AC

| AC | Ca kiểm thử / hành động | Kết quả cần thấy |
|---|---|---|
| AC-01.1 | `S04-USR-01`: Mở `/admin/users`; kiểm tra headers, avatar/fallback, email verified, ngày, role/status badges, action menu; kiểm tra response list không có password/session token/hash. | Các trường theo API contract hiển thị đúng; dữ liệu nhạy cảm không xuất hiện trong UI/response. |
| AC-01.2 | `S04-USR-02`: Tạo hơn 10 fixture users; đi trang 1→2 với `search/status/role` đang lọc; thử Previous ở trang đầu và Next ở trang cuối. | Tối đa 10 dòng/trang; biên nút đúng; URL giữ query params và thứ tự ổn định. |
| AC-02.1 | `S04-USR-03`: Tìm theo tên có dấu và không dấu, email chữ hoa/thường; đo request sau nhập; bắt đầu ở trang 2 rồi sửa query. | Tìm theo name OR email, CI_AI; chỉ gửi sau debounce ~300ms; page reset về 1. |
| AC-02.2 | `S04-USR-04`: Chọn ALL, ACTIVE, DISABLED. | Mỗi trạng thái lọc đúng; ALL vẫn có `DELETION_PENDING`, `PENDING_EMAIL`, `PENDING_CONSENT`. |
| AC-02.3 | `S04-USR-05`: Chọn ALL, CATALOG_ADMIN, USER. | Từng hàng có role đúng; đổi filter đưa trang về 1. |
| AC-02.4 | `S04-USR-06`: Tìm chuỗi ngẫu nhiên không khớp; bấm “Xóa bộ lọc”. | Empty state đúng nội dung; nút xóa filter khôi phục query/filter mặc định. |
| AC-03.1 | `S04-USR-07`: Mở action menu của user khác, chọn “Xem chi tiết”; đóng bằng X, Escape và backdrop. | Drawer mở bên phải, URL không đổi; mỗi cách đóng đều hoạt động. |
| AC-03.2 | `S04-USR-08`: Đọc Drawer với user có session và CRM rows; lặp lại với user không có session. | Identity/timestamps đúng; recentSession là session chưa hết hạn gần nhất hoặc null; CRM counts đúng tenant; không trả token. |
| AC-04.1 | `S04-USR-09`: Khóa fixture ACTIVE có session đang tồn tại. | Confirm/loading; PATCH DISABLED; session bị thu hồi; badge đỏ + toast; session cũ không dùng tiếp được. |
| AC-04.2 | `S04-USR-10`: Mở khóa fixture DISABLED. | PATCH ACTIVE; badge xanh + toast; không tạo session/token mới. |
| AC-04.3 | `S04-USR-11`: Mở menu của admin hiện tại; gửi PATCH self-lock trực tiếp. | UI disable + tooltip; API 400 `SELF_ACTION_NOT_ALLOWED`; actor vẫn ACTIVE. |
| AC-04.4 | `S04-USR-12`: Hai admin fixture gửi thao tác khóa chéo đồng thời trên database cô lập. | Transaction/lock ngăn active-admin count về 0; request thua bị guard; xác minh DB count sau cạnh tranh. |
| AC-05.1 | `S04-USR-13`: Mở modal xóa user QA khác; thử để trống/sai email rồi nhập đúng email. | Nội dung cảnh báo đúng; backdrop rõ; nút chỉ enable khi confirmation khớp sau trim/case-insensitive. |
| AC-05.2 | `S04-USR-14`: Xác nhận xóa fixture QA có dữ liệu liên quan; thử response purge nhanh và trạng thái pending/retry. | Gọi `dbo.AdminDeleteAccount`; 200 DELETED hoặc 202 PENDING; PENDING giữ trạng thái và thu hồi session; audit không nhân đôi khi retry. |
| AC-05.3 | `S04-USR-15`: Thử xóa self và admin cuối qua UI + API. | UI disable; backend chặn self/last-admin; không xóa dữ liệu hoặc ghi audit sai. |
| AC-06.1 | `S04-FB-01`: Mở trang App desktop, xem footer sidebar. | Trigger “Góp ý” nằm trên user profile/đăng xuất, keyboard focus được. |
| AC-06.2 | `S04-FB-02`: Mở mobile nav/menu ở 390×844. | Trigger dễ chạm; touch target ít nhất 44×44px (UI spec yêu cầu 48×48px). |
| AC-06.3 | `S04-FB-03`: Mở modal từ sidebar. | Modal căn giữa, backdrop blur, đúng heading/phụ đề; focus vào modal và không tràn viewport. |
| AC-07.1 | `S04-FB-04`: Kiểm tra category mặc định và 3 lựa chọn; title/description/file fields. | SYSTEM_BUG mặc định; các category đúng; giới hạn 5–120 / 10–2000; counter tăng đúng. |
| AC-07.2 | `S04-FB-05`: Chọn PNG/JPG/WEBP hợp lệ; file >5MB; PDF/SVG/EXE và MIME giả; xóa preview. | File hợp lệ có preview/tên/dung lượng; file sai hoặc quá cỡ bị từ chối; xóa preview loại file khỏi payload. |
| AC-07.3 | `S04-FB-06`: Submit title rỗng/4 ký tự/5 ký tự và description rỗng/9/10 ký tự. | Client chặn dữ liệu ngoài biên, thông báo đúng và focus vào lỗi đầu tiên; biên hợp lệ được nhận. |
| AC-08.1 | `S04-FB-07`: Giữ POST chậm, submit rồi double-click; quan sát các control. | Một request duy nhất; nút hiện loading; toàn form disable đến khi trả kết quả. |
| AC-08.2 | `S04-FB-08`: Submit hợp lệ qua API thật. | HTTP 201/NEW; modal đóng; toast đúng, tự ẩn khoảng 4s; form mở lại ở trạng thái sạch. |
| AC-08.3 | `S04-FB-09`: Giả lập 500, 413 và lỗi mạng sau khi điền text + ảnh. | Modal giữ nguyên; loading dừng; lỗi hiển thị; title/description/file preview còn nguyên; retry không tạo row trùng. |
| AC-09.1 | `S04-KAN-01`: Mở `/admin/feedbacks`; so sánh 3 cột và header counts với API. | NEW/IN_PROGRESS/RESOLVED, counts chính xác, mới nhất trước; mỗi cột scroll độc lập khi dài. |
| AC-09.2 | `S04-KAN-02`: Tạo feedback cho mỗi category, có/không ảnh và note. | Card hiện badge category, title tối đa 2 dòng, sender/time, attachment/note indicators đúng. |
| AC-09.3 | `S04-KAN-03`: Dùng fixture đảm bảo một cột rỗng. | Empty state nét đứt và thông điệp đúng; counts bằng 0. |
| AC-10.1 | `S04-KAN-04`: Kéo card sang cột khác; quan sát drag, highlight và count trước response. | Drag/drop đúng đích; cột đích highlight; card/count cập nhật optimistic. |
| AC-10.2 | `S04-KAN-05`: Theo dõi PATCH sau drop thành công. | PATCH body có status đích; HTTP 200; card/count giữ trạng thái mới; toast đúng. |
| AC-10.3 | `S04-KAN-06`: Làm PATCH trả 500/504 sau khi UI optimistic. | Card và hai counts rollback về trạng thái cũ; toast lỗi đúng; DB status không đổi. |
| AC-11.1 | `S04-KAN-07`: Mở detail modal bằng click, không drag; đổi status bằng dropdown. | Toàn bộ chi tiết/snapshot đúng, xuống dòng mô tả được giữ; dropdown cập nhật status. |
| AC-11.2 | `S04-KAN-08`: Mở feedback có ảnh, mở rồi đóng lightbox và mở ảnh gốc tab mới. | Ảnh qua endpoint admin-only; lightbox và close hoạt động; response private/no-store + nosniff. |
| AC-11.3 | `S04-KAN-09`: Lưu note, reload detail, xóa note bằng null; thử đọc ở user context. | Note tồn tại sau reload, timestamp cập nhật; null xóa; user/board projection không lộ nội dung note. |
| AC-12.1 | `S04-RBAC-01`: Guest truy cập `/admin/users?search=x` và `/admin/feedbacks`; gọi Admin API trực tiếp. | Page redirect login giữ nguyên same-origin path/query; API trả JSON 401, không gửi HTML admin. |
| AC-12.2 | `S04-RBAC-02`: User đăng nhập truy cập cả hai admin pages. | Redirect `/home`; không render nội dung admin. |
| AC-12.3 | `S04-RBAC-03`: User gọi list/detail/status/delete, feedback board/detail/attachment APIs. | JSON 403 `FORBIDDEN`; không lộ payload admin/notes/file; xác minh guard chạy trước DB/file read bằng instrumentation/audit phù hợp. |

## Ca bổ sung ngoài AC

| ID | Mục tiêu | Kết quả cần thấy |
|---|---|---|
| S04-API-01 | Query/body sai kiểu, thiếu field, field lạ, quá chiều dài, UUID không hợp lệ. | 400 JSON code ổn định; không lộ SQL/stack. |
| S04-API-02 | Account/feedback không tồn tại; status transition không hợp lệ; cùng status. | 404 `NOT_FOUND`; 409 `INVALID_STATE`; same-status là no-op 200. |
| S04-API-03 | Multipart sai MIME hoặc byte signature, >5 MiB, filename/path traversal, DB insert lỗi sau khi ghi file. | 415/413 đúng; không có row/file mồ côi; filename không điều khiển đường dẫn. |
| S04-API-04 | POST feedback giả mạo `status`, `internalNotes`, snapshot user fields. | Server tự đóng dấu user/status NEW/note null; field giả không được tin. |
| S04-API-05 | Admin list projection và attachment permissions. | Board không trả description/email/internalNotes/storage key; guest=401, USER=403; attachment private/no-store/nosniff. |
| S04-API-06 | Xóa account lỗi ở pha purge rồi retry; xóa có attachment. | Account giữ DELETION_PENDING, session đã revoke; cleanup key được queue và retry idempotent. |
| S04-UI-01 | Keyboard-only: tab, Enter/Space, Escape, focus restoration; reduced motion. | Dialog/menu usable, focus không thoát modal, close trả focus; không yêu cầu animation khi reduced motion. |
| S04-UI-02 | Responsive layout ở 1440×900 và 390×844; dài title/note và cột nhiều card. | Không tràn ngang; controls/touch targets đạt chuẩn; cột Kanban cuộn riêng. |

## Dữ liệu, rủi ro và điểm cần chốt

- Chạy mutation tests trên database QA cô lập. Sinh email/title có UUID theo lượt; cleanup chỉ theo ID/email do lượt đó tạo. Không tái sử dụng user thật để test khóa/xóa.
- Suite có thể tạo feedback + ảnh và gọi luồng xóa tài khoản; cần `AUTH_DATABASE_URL`, admin QA credential và cleanup worker/test storage phù hợp. Không chạy trên dataset demo dùng chung nếu chưa snapshot/isolated.
- **AC-01.1:** PRD/UIUX ghi “7 cột” nhưng bảng và danh sách mô tả chỉ có 6 header cells (`Người dùng`, `Email`, `Ngày tham gia`, `Vai trò`, `Trạng thái`, `Thao tác`). Test tạm xác nhận 6 header được liệt kê; cần BA chốt nếu có cột thứ bảy.
- **AC-07.1:** PRD gọi category là dropdown; UIUX yêu cầu radio/segmented buttons. Test xác nhận 3 giá trị và mặc định, chưa chấm cách trình bày cho đến khi thống nhất.
- **AC-05.2:** phần PRD cũ nhắc `RequestAndDeleteAccount`; API/Architecture chốt `dbo.AdminDeleteAccount` cho thao tác admin. Test theo Architecture/API contract.
- **Last-admin guard:** kiểm thử race cần ít nhất hai admin fixture và database cô lập; không được khóa/xóa admin trong môi trường dùng chung để tạo trạng thái này.

## Bộ hồi quy sau khi Sprint-04 PASS

Suite Playwright đã chuẩn bị tại `sprint04-admin-users-feedback.spec.ts`, cấu hình `playwright.sprint04.config.ts`. Nó seed 12 tài khoản UUID mới; teardown xóa chúng qua Admin DELETE. Last-admin race chỉ chạy khi DB có đúng hai Admin ACTIVE. Suite chưa được chạy hoặc kiểm tra selector vì build đang triển khai.

```powershell
$env:QA_SPRINT04_DISPOSABLE_DB = "1"
npx playwright test --config tests/qa/playwright.sprint04.config.ts
```

Có thể đặt `QA_BASE_URL`, `QA_ADMIN_EMAIL`, `QA_ADMIN_PASSWORD` để chọn server và tài khoản admin QA. Suite tự dừng nếu không bật rõ `QA_SPRINT04_DISPOSABLE_DB=1`.

Các ca bổ sung ngoài ma trận AC cần log API/DB hoặc kiểm tra thủ công theo contract; chưa được tính PASS chỉ vì suite UI chạy xanh.

```powershell
npx playwright test --config tests/qa/playwright.catalog.config.ts
npx playwright test --config tests/qa/playwright.catalog-platforms.config.ts
npx playwright test --config tests/qa/playwright.catalog-ui.config.ts
npx playwright test --config tests/qa/playwright.spacing.config.ts
```

Ghi mỗi lệnh, build ID/URL, exit code, response/API evidence, và ảnh tại `tests/qa/artifacts/`. Build/typecheck đơn thuần không thay thế runtime E2E hoặc RBAC evidence.
