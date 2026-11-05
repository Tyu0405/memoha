# ARCH-ADMIN-USERS-FEEDBACK — Quản lý tài khoản, góp ý và RBAC

- **Phiên bản:** 1.0
- **Ngày:** 04/11/2026
- **Nguồn nghiệp vụ:** docs/specs/SPEC-ADMIN-USERS-FEEDBACK.md v1.0
- **Mục tiêu:** Contract DB/API để Dev triển khai; tài liệu này không áp dụng migration hay sửa code.
- **Phạm vi:** Admin Users, gửi Feedback, Admin Feedback Kanban, bảo vệ /admin/* và /api/admin/*.

## 1. Quyết định và hiện trạng đã đối chiếu

1. **Tên bảng:** PRD handoff §6.1 ghi dbo.UserFeedbacks; yêu cầu chuyển giao hiện tại ghi rõ dbo.[feedback]. Chọn dbo.[feedback] làm tên duy nhất và giữ tên cột theo PRD/API. Không tạo bảng thứ hai.
2. **Phiên bản migration:** repo hiện có đến V023__catalog_platforms_and_provider.sql; PRD ghi V020 đã cũ. Migration tiếp theo là **đề xuất V024**, không phải V020.
3. **Tài khoản:** dbo.[user] đã có id/name/email/emailVerified/image/createdAt/updatedAt/account_status/app_role; trạng thái gồm PENDING_EMAIL, PENDING_CONSENT, ACTIVE, DELETION_PENDING, DISABLED; role gồm USER, CATALOG_ADMIN. Không cần thêm cột trạng thái hay bảng role.
4. **Session:** dbo.[session] có expiresAt/updatedAt/ipAddress/userAgent/userId, nhưng không phải login audit. Drawer chỉ được gọi updatedAt của session còn hiệu lực là **hoạt động phiên gần nhất**. Trả null nếu không còn phiên; không gọi đây là lần đăng nhập cuối chính xác.
5. **Xóa tài khoản:** dbo.RequestAndDeleteAccount (V010, được cập nhật ở các migration sau) là luồng tự xóa; proc kiểm tra SESSION_CONTEXT('user_id') = @user_id. **Admin DELETE phải gọi dbo.AdminDeleteAccount của V016** để giữ self-protection, last-admin guard, audit và hai pha; không gọi proc tự xóa với ID của người khác. Cả hai proc cần được cập nhật trong V024 để purge Feedback và xếp file đính kèm vào cleanup queue.
6. **API Admin Users hiện hữu:** repo có /api/admin/accounts, /api/admin/accounts/[id], /api/admin/accounts/[id]/status và UI trong route group (admin)/accounts (URL hiện là /accounts, vì route group không tạo segment). PRD chốt URL mới /admin/users và /api/admin/users. Chuyển UI/API sang path canonical; giữ endpoint cũ làm adapter tương thích trong cùng giai đoạn triển khai hoặc redirect UI /accounts sang /admin/users. Cùng repository/proc, không tạo mô hình tài khoản khác.
7. **Upload:** đã có uploadDirectory(userId) và POST /api/uploads; storage đặt file vào thư mục theo hash user ID. Route đọc /api/uploads/[name] chỉ cho chính user, không cho Admin đọc upload của user khác; upload chung hiện còn nhận GIF. Feedback phải giới hạn PNG/JPG/WEBP theo PRD, và phải có endpoint ảnh riêng yêu cầu Admin.
8. **RBAC:** requireCatalogAdmin, requireActivePageUser và layout (admin) đã tồn tại; các API Admin hiện gọi guard riêng. Repo chưa có proxy.ts/middleware.ts. Với Next.js 16.4.3, file entrypoint là proxy.ts; Proxy là lớp chặn sớm, không thay thế authorize trong layout và từng Route Handler ([Next.js authentication guide](https://github.com/vercel/next.js/blob/v16.2.9/docs/01-app/02-guides/authentication.mdx)).
9. **RLS:** mô hình hiện hành dùng dbo.TenantAccess, dbo.TenantPolicy, SESSION_CONTEXT('user_id'); không tắt policy để phục vụ Admin. SQL Server vẫn lọc hàng theo predicate kể cả khi caller là dbo/owner, nên các thao tác Admin cross-tenant phải có predicate/procedure hẹp và ngữ cảnh được kiểm soát ([Microsoft: Row-Level Security](https://learn.microsoft.com/en-us/sql/relational-databases/security/row-level-security?view=sql-server-ver17)).

## 2. Mô hình dữ liệu và V024

### 2.1 Bảng Feedback

Các cột nghiệp vụ giữ đúng camelCase từ PRD. attachment_storage_key là cột nội bộ bổ sung để server/cleanup worker định vị file; không trả về client.

    CREATE TABLE dbo.[feedback] (
      id uniqueidentifier NOT NULL CONSTRAINT PK_feedback PRIMARY KEY DEFAULT NEWID(),
      userId varchar(36) NOT NULL,
      userName nvarchar(255) NOT NULL,
      userEmail nvarchar(320) NOT NULL,
      userAvatar nvarchar(2048) NULL,
      category varchar(24) NOT NULL,
      title nvarchar(120) NOT NULL,
      description nvarchar(2000) NOT NULL,
      attachmentUrl nvarchar(256) NULL,
      attachment_storage_key nvarchar(512) NULL,
      status varchar(16) NOT NULL CONSTRAINT DF_feedback_status DEFAULT ('NEW'),
      internalNotes nvarchar(2000) NULL,
      createdAt datetime2(3) NOT NULL CONSTRAINT DF_feedback_createdAt DEFAULT SYSUTCDATETIME(),
      updatedAt datetime2(3) NOT NULL CONSTRAINT DF_feedback_updatedAt DEFAULT SYSUTCDATETIME(),
      CONSTRAINT FK_feedback_user FOREIGN KEY (userId) REFERENCES dbo.[user](id),
      CONSTRAINT CK_feedback_category CHECK (category IN ('SYSTEM_BUG', 'UIUX_ISSUE', 'FEATURE_REQUEST')),
      CONSTRAINT CK_feedback_status CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED')),
      CONSTRAINT CK_feedback_title CHECK (LEN(LTRIM(RTRIM(title))) BETWEEN 5 AND 120),
      CONSTRAINT CK_feedback_description CHECK (LEN(LTRIM(RTRIM(description))) BETWEEN 10 AND 2000),
      CONSTRAINT CK_feedback_attachment_pair CHECK (
        (attachmentUrl IS NULL AND attachment_storage_key IS NULL) OR
        (attachmentUrl IS NOT NULL AND attachment_storage_key IS NOT NULL)
      )
    );
    CREATE INDEX IX_feedback_status_createdAt
      ON dbo.[feedback](status, createdAt DESC, id);
    CREATE INDEX IX_feedback_userId_createdAt
      ON dbo.[feedback](userId, createdAt DESC, id);

- Snapshot userName/userEmail/userAvatar lấy phía server từ tài khoản tại thời điểm gửi; không nhận snapshot từ body.
- attachmentUrl là đường dẫn nội bộ /api/admin/feedbacks/[id]/attachment, không phải URL file công khai. attachment_storage_key là relative key như <sha256-user-id>/<feedback-id>.png; không chứa URL host hay đường dẫn tuyệt đối.
- FK mặc định NO ACTION: hai proc xóa tài khoản phải xóa Feedback có thứ tự rõ ràng trước khi xóa dbo.[user].
- Dùng nvarchar và độ dài cột để giới hạn dữ liệu; API trim và validate độ dài 5–120 cho title, 10–2000 cho description, tối đa 2000 cho notes.

### 2.2 RLS, quyền và proc

V024 tạo predicate riêng dbo.FeedbackAccess(userId) với biểu thức tenant khớp chính xác dbo.TenantAccess ở V002, cộng cờ Admin chỉ do proc đã xác thực đặt:

    EXEC(N'CREATE FUNCTION dbo.FeedbackAccess(@userId varchar(36))
    RETURNS TABLE WITH SCHEMABINDING AS RETURN
      SELECT 1 AS allowed
      WHERE (
        @userId = CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier,
          TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))))
        AND DATALENGTH(TRY_CONVERT(nvarchar(4000), SESSION_CONTEXT(N''user_id''))) = 72
      )
      OR TRY_CONVERT(bit, SESSION_CONTEXT(N''feedback_admin'')) = 1');

Gắn vào dbo.TenantPolicy bằng dynamic SQL theo pattern migration hiện hữu:

- FILTER trên dbo.[feedback].
- BLOCK AFTER INSERT và AFTER UPDATE; thêm BLOCK BEFORE DELETE để lỗi rõ khi xóa sai tenant.
- Không sửa/bỏ predicate của bảng CRM khác và không tắt dbo.TenantPolicy.

Quy tắc ngữ cảnh:

- dbo.SubmitFeedback chạy dưới WITH EXECUTE AS OWNER, bắt buộc @user_id khớp session context hiện tại, và chỉ tạo row cho user ACTIVE. Caller là memoha_runtime; không cấp quyền SELECT/INSERT/UPDATE/DELETE trực tiếp trên dbo.[feedback].
- Các proc Admin (AdminListFeedback, AdminGetFeedback, AdminUpdateFeedback, AdminGetFeedbackAttachment) kiểm tra @admin_user_id là CATALOG_ADMIN đang ACTIVE, đặt cờ feedback_admin trong TRY/CATCH để đọc/ghi, rồi xóa cờ cả nhánh thành công và lỗi. Chỉ memoha_auth được EXECUTE; không cấp quyền DML trực tiếp lên bảng.
- dbo.RequestAndDeleteAccount giữ user_id context tự phục vụ. dbo.AdminDeleteAccount dùng context Admin có kiểm soát trong pha purge. Hai proc xếp attachment key vào cleanup queue cùng transaction với việc xóa Feedback.
- Cleanup queue không có tên/email/userId, chỉ có key ngẫu nhiên/opaque; direct table access bị DENY. Worker nhận quyền EXECUTE trên proc claim/complete, xử lý lặp an toàn (idempotent), retry lỗi và xóa queue row sau khi xóa file thành công.
- Các role memoha_runtime, memoha_auth, worker và migration giữ đúng ranh giới hiện có; chỉ migration principal được thay đổi RLS/grant.

V024 nên chứa dbo.[feedback], predicate/policy, cleanup queue, dbo.SubmitFeedback, các proc Admin và cập nhật dbo.RequestAndDeleteAccount + dbo.AdminDeleteAccount. Không ghi đè V010/V016 đã áp dụng. Purge DB có thể trả PENDING; file cleanup tiếp tục độc lập qua queue.

### 2.3 Lưu trữ ảnh và xóa dữ liệu

- POST /api/feedbacks nhận multipart để row và ảnh được tạo cùng một luồng. Tạo id trước, lưu file vào storage hiện hữu ở key theo user hash + id, rồi gọi proc tạo row. Nếu DB insert lỗi, xóa file vừa ghi; nếu xóa đồng bộ lỗi, enqueue key để retry.
- Giữ ảnh ngoài public/; dùng storage root hiện tại và bảo đảm volume bền vững ở runtime. Không trả storage key cho browser.
- GET /api/admin/feedbacks/[id]/attachment chỉ Admin; chỉ lấy key sau khi tìm Feedback theo ID trong proc Admin; không nhận filesystem path từ request. Trả Cache-Control: private, no-store, X-Content-Type-Options: nosniff và MIME từ allowlist.
- Server kiểm tra Content-Length nếu có, kích thước File thực tế tối đa 5 MiB, MIME cho phép image/png, image/jpeg, image/webp, và chữ ký byte; không tin extension/MIME client. Không chấp nhận SVG/GIF/PDF/executable. Không lưu nếu validate thất bại.
- Khi xóa tài khoản, pha 2 queue mọi attachment_storage_key, xóa Feedback (gồm snapshot PII, description, notes), rồi purge CRM/auth/session theo thứ tự hiện có. Worker xóa file vật lý và retry queue; không giữ nội dung phản hồi sau khi tài khoản bị purge.
- DISABLED chỉ thu hồi session, không xóa Feedback. Không thêm retention tự động cho RESOLVED: thời hạn lưu feedback chưa được quyết định; cần PO/Privacy chốt trước production. Tài liệu này không sửa privacy policy.

## 3. Contract xóa tài khoản, khóa/mở khóa và chống race

### 3.1 Lock / unlock

PATCH /api/admin/users/[id]/status chỉ nhận ACTIVE hoặc DISABLED. API guard trước khi truy vấn; handler kiểm tra payload và self-action để UX/error rõ; dbo.AdminSetAccountStatus lặp lại guard trong transaction.

- Khi khóa: chỉ chuyển ACTIVE → DISABLED; thu hồi toàn bộ dbo.[session] và ghi AdminAuditLog trong cùng transaction.
- Khi mở khóa: chỉ chuyển DISABLED → ACTIVE; không tái tạo session/token.
- Chặn self-lock/unlock: 400 SELF_ACTION_NOT_ALLOWED.
- Nếu đích là Admin ACTIVE, dùng cùng transaction/lock scope giữa AdminSetAccountStatus và AdminDeleteAccount; khóa target bằng UPDLOCK, HOLDLOCK, đếm các Admin ACTIVE còn lại với UPDLOCK, HOLDLOCK, rồi mới đổi trạng thái. Nếu không còn Admin ACTIVE khác: 400 LAST_ADMIN_PROTECTED. Giữ kiểm tra trong SQL làm nguồn cuối cùng; UI disable chỉ để hướng dẫn.
- V016 chưa kiểm tra rõ target không tồn tại/transition sai trong mọi nhánh. V024 cập nhật proc để trả not found/no-op đúng nghĩa, tránh ghi audit cho ID không có.

### 3.2 Admin DELETE hai pha

Request dùng DELETE /api/admin/users/[id] với body:

    {
      "emailConfirmation": "email-cua-tai-khoan",
      "reason": "Tùy chọn, tối đa 500 ký tự"
    }

1. API xác nhận email đích đúng (case-insensitive, trim), chặn self delete; UI yêu cầu gõ lại email như code hiện có. Không gửi password/session token.
2. Gọi dbo.AdminDeleteAccount @admin_user_id, @target_user_id, @reason. Proc kiểm tra lại self-action và last-admin bên trong transaction.
3. **Pha 1:** khóa/đếm Admin dưới cùng lock scope; đặt account_status='DELETION_PENDING', cập nhật UTC, xóa mọi session và ghi DELETE_ACCOUNT audit cùng transaction. Ghi audit ở pha này để còn dấu vết nếu purge về PENDING; retry không ghi lặp action.
4. **Pha 2:** transaction purge child-first, queue attachment keys, xóa Feedback, gifts/interactions/events/relatives/settings/consent, account/verification/session, sau đó user. Commit trả DELETED; lỗi rollback riêng pha 2, giữ user DELETION_PENDING để retry và trả PENDING. Không gọi RequestAndDeleteAccount cho thao tác quản trị.
5. Cleanup worker xóa file sau khi key đã được commit vào queue. Lỗi worker không làm tài khoản sống lại và không làm lộ file qua API.

### 3.3 Mã lỗi

| HTTP | error | Khi nào |
|---:|---|---|
| 400 | VALIDATION_ERROR | Query/body/status/confirmation không hợp lệ |
| 400 | SELF_ACTION_NOT_ALLOWED | Admin tự khóa/mở khóa/xóa |
| 400 | LAST_ADMIN_PROTECTED | Thao tác sẽ làm mất Admin ACTIVE cuối |
| 401 | UNAUTHORIZED | Không có session hợp lệ |
| 403 | FORBIDDEN | Đã đăng nhập nhưng không có quyền Admin/owner |
| 404 | NOT_FOUND | Account/feedback không tồn tại |
| 409 | INVALID_STATE | Status transition không được phép |
| 413 | FILE_TOO_LARGE | Ảnh vượt 5 MiB |
| 415 | UNSUPPORTED_MEDIA_TYPE | Ảnh không thuộc PNG/JPG/WEBP hoặc magic bytes sai |
| 500 | INTERNAL_ERROR | Lỗi không dự kiến; giữ nguyên form phía user |
| 202 | — | Xóa account đã vào DELETION_PENDING, purge cần retry |

JSON lỗi thống nhất: { "error": "CODE", "message": "Thông báo ngắn" }. Không trả SQL message/stack, token, hash mật khẩu hoặc dữ liệu session nhạy cảm.

## 4. API Contracts

### 4.1 Admin Users

**GET /api/admin/users?page=1&pageSize=10&search=&status=ALL&role=ALL**

- Bắt buộc requireCatalogAdmin; mặc định page=1, pageSize=10 (v1 cố định 10), search tối đa 100 ký tự.
- search khớp name OR email, không phân biệt hoa thường/dấu tiếng Việt (dùng collation Latin1_General_100_CI_AI đang dùng ở query tài khoản); escape wildcard và dùng SQL parameters.
- status: ALL | ACTIVE | DISABLED; ALL bao gồm cả DELETION_PENDING/PENDING_EMAIL/PENDING_CONSENT. role: ALL | USER | CATALOG_ADMIN.
- Debounce 300ms và reset page về 1 là trách nhiệm client; API thực hiện một truy vấn có count + sort ổn định createdAt DESC, id ASC.
- Không đọc/hash/session secret. Không tính CRM count bằng join ở mỗi dòng; count người thân/sự kiện lấy trong API chi tiết bằng proc RLS an toàn ở dưới.
- Response 200:

    {
      "items": [{
        "id": "uuid",
        "name": "Tên",
        "email": "email@example.test",
        "emailVerified": true,
        "image": null,
        "appRole": "USER",
        "accountStatus": "ACTIVE",
        "createdAt": "2026-11-04T08:00:00.000Z"
      }],
      "currentAdminId": "uuid",
      "pagination": {
        "page": 1, "pageSize": 10, "totalItems": 48, "totalPages": 5,
        "hasPreviousPage": false, "hasNextPage": true
      }
    }

**GET /api/admin/users/stats** returns totalUsers, newUsersThisWeek, lockedUsers; new-this-week boundary follows existing NHA-28 decision: Monday 00:00 Asia/Ho_Chi_Minh converted to UTC. Do not count with client timezone.

**GET /api/admin/users/[id]** returns drawer data:

    {
      "account": { "id": "uuid", "name": "Tên", "email": "email@example.test", "emailVerified": true, "image": null, "appRole": "USER", "accountStatus": "ACTIVE", "createdAt": "UTC", "updatedAt": "UTC" },
      "recentSession": { "updatedAt": "UTC", "ipAddress": "masked-or-null", "userAgent": "browser-string-or-null" },
      "metrics": { "totalRelatives": 2, "totalEvents": 4 }
    }

recentSession is the most recently updated unexpired session, not a login audit; return null if none. Use existing dbo.AdminGetAccountMetrics with one target user ID; it temporarily sets/clears SESSION_CONTEXT and counts only that tenant without disabling RLS. Do not return session token.

**PATCH /api/admin/users/[id]/status**

    { "status": "DISABLED", "reason": "Tùy chọn, tối đa 500 ký tự" }

Success 200: { "id": "uuid", "accountStatus": "DISABLED", "updatedAt": "UTC" }. Calls dbo.AdminSetAccountStatus; updates row + revokes sessions + audit atomically. Unknown target is 404; invalid state is 409; guard errors use 400.

**DELETE /api/admin/users/[id]**

Body as §3.2. Success immediate 200 { "status": "DELETED" }; purge pending 202 { "status": "PENDING", "accountStatus": "DELETION_PENDING" }. Calls only dbo.AdminDeleteAccount. UI refreshes list; pending remains visible with its status. The existing /api/admin/accounts/* paths may temporarily forward to these handlers without duplicating rules.

### 4.2 User Feedback

**POST /api/feedbacks**

- Bắt buộc user ACTIVE; body multipart/form-data: category, title, description, optional file.
- Category allowlist: SYSTEM_BUG | UIUX_ISSUE | FEATURE_REQUEST; validate trim/length again on server. User/session name, email, avatar and timestamps are server-stamped.
- Kiểm tra multipart request cap + file size thực tế; nếu lỗi thì không tạo DB row/file. Status luôn NEW, internalNotes=NULL, không nhận các trường này từ client.
- Success 201: { "id": "uuid", "status": "NEW", "createdAt": "UTC" }; không gửi email/thông báo ngoài app.

**GET /api/admin/feedbacks**

Requires active CATALOG_ADMIN. Response groups cards into columns and includes counts:

    {
      "columns": {
        "NEW": [{ "id": "uuid", "category": "SYSTEM_BUG", "title": "Tiêu đề", "userName": "Tên", "userAvatar": null, "createdAt": "UTC", "hasAttachment": true, "hasInternalNotes": false }],
        "IN_PROGRESS": [],
        "RESOLVED": []
      },
      "counts": { "NEW": 1, "IN_PROGRESS": 0, "RESOLVED": 0 }
    }

Sort each column newest-first. Board projection không trả description/email/internalNotes/file key; use indexed status/date query.

**GET /api/admin/feedbacks/[id]** (hỗ trợ modal chi tiết): trả category/status/title/description, snapshot name/email/avatar, createdAt/updatedAt, attachmentUrl hoặc null, internalNotes. Chỉ Admin; field notes không bao giờ được trả từ API user.

**GET /api/admin/feedbacks/[id]/attachment**: chỉ Admin; stream file theo key từ row sau khi ID lookup. Không dùng trực tiếp attachmentUrl request input làm filesystem path.

**PATCH /api/admin/feedbacks/[id]**

Nhận một hoặc cả hai field:

    { "status": "IN_PROGRESS", "internalNotes": "Đã nhận và đang kiểm tra." }

- Chỉ update field được gửi; internalNotes: null xóa note; tối đa 2000 ký tự. Reject field lạ và body rỗng. API/SQL tự đặt updatedAt=SYSUTCDATETIME().
- Status transitions theo PRD: NEW→IN_PROGRESS|RESOLVED, IN_PROGRESS→NEW|RESOLVED, RESOLVED→IN_PROGRESS. Cùng trạng thái là no-op 200; transition khác trả 409.
- Success 200: { "id": "uuid", "status": "IN_PROGRESS", "internalNotes": "...", "updatedAt": "UTC" }. Admin actor identity chỉ được dùng trong audit nếu có, không gửi qua body.

## 5. RBAC và route behavior

Canonical routes:
- Pages: /admin/users, /admin/feedbacks; route group có thể dùng nhưng URL phải chứa segment admin.
- APIs: tất cả /api/admin/*; user submission /api/feedbacks yêu cầu active user.
- Migration version mới: V024__admin_users_feedback.sql.

Guard contract:

1. Next.js proxy.ts matcher /admin/:path* và /api/admin/:path* chặn unauthenticated request sớm. Page request redirect về /login?redirect=<encoded same-origin path+query>; API request trả JSON 401, không redirect.
2. Proxy có thể redirect role không hợp lệ về /home, nhưng không là authorization source. Server layout gọi requireActivePageUser rồi kiểm tra app_role === 'CATALOG_ADMIN'; mỗi API handler gọi requireCatalogAdmin trước bất kỳ truy vấn hoặc file read nào. Session cache phải bypass ở mutation để lock/delete có hiệu lực ngay.
3. User đã login nhưng role USER: page redirect /home; API trả 403 FORBIDDEN. Không phát ra HTML admin hay chạy DB query nghiệp vụ trước check.
4. Account DISABLED/DELETION_PENDING bị từ chối dù cookie còn tồn tại. Lock/delete xóa session rows; mỗi handler vẫn kiểm tra active session authoritative.
5. Redirect query chỉ chấp nhận đường dẫn tương đối cùng origin để ngăn open redirect. Không log cookie, token, email, description hoặc internalNotes trong access/error log.

## 6. Security review và vận hành

- Kiểm tra mọi page/handler bên dưới /admin có server guard; không dùng trạng thái UI làm quyền.
- Kiểm tra 401/403 trước câu SQL; user thường gọi trực tiếp Admin API không đọc được account/feedback.
- Xác minh RLS owner isolation cho POST và cross-tenant isolation của CRM counts; Admin feedback chỉ qua proc có kiểm tra role/context; mọi context flag được clear success/error.
- Kiểm tra image upload byte signature, MIME/size, path traversal, random ID, storage root không public, Admin attachment authorization, cache/no-sniff.
- Kiểm tra internalNotes và storage key không rơi vào board projection/user responses/logs.
- Kiểm tra V024 cập nhật cả RequestAndDeleteAccount và AdminDeleteAccount, outbox không mất khi rollback, worker retry idempotent, account purge không để Feedback PII lại.
- Kiểm tra song song hai request khóa/xóa chéo Admin: không thể đưa số Admin ACTIVE xuống 0. Guard SQL là nguồn quyết định.
- Kiểm tra AdminDeleteAccount audit ghi một lần dù retry purge; failure P2 giữ DELETION_PENDING, không phục hồi session.
- Dependency production trước khi ship: mount storage root bền vững; quyết định thời hạn lưu Feedback đã RESOLVED. Không có provider thanh toán/ngoài phạm vi.

## 7. Traceability 36/36 AC

| AC | Contract/điểm nghiệm thu |
|---|---|
| AC-01.1 | GET /api/admin/users trả các trường đủ cho 7 cột; không lộ secret. |
| AC-01.2 | pageSize=10, totalPages, biên prev/next; client giữ filter trong URL. |
| AC-02.1 | Debounce 300ms client; API search name/email CI_AI và reset page. |
| AC-02.2 | status=ALL/ACTIVE/DISABLED; ALL vẫn có pending states. |
| AC-02.3 | role=ALL/USER/CATALOG_ADMIN. |
| AC-02.4 | 0 items là response thành công với totalItems 0; UI có clear filters. |
| AC-03.1 | Action menu mở drawer tại account detail API; không đổi trang. |
| AC-03.2 | Detail trả identity, timestamps, recent active session/null và metrics RLS; label session không giả làm login audit. |
| AC-04.1 | Modal confirm; PATCH DISABLED cập nhật status và thu hồi session cùng transaction. |
| AC-04.2 | Modal confirm; PATCH ACTIVE không tạo lại session. |
| AC-04.3 | UI disable self action; handler + proc trả SELF_ACTION_NOT_ALLOWED. |
| AC-04.4 | SQL transaction khóa và đếm Admin ACTIVE; chặn LAST_ADMIN_PROTECTED. |
| AC-05.1 | UI confirm email đích; API yêu cầu emailConfirmation; không chấp nhận chỉ body flag. |
| AC-05.2 | AdminDeleteAccount P1 pending/revoke, P2 purge; 200 DELETED hoặc 202 PENDING. |
| AC-05.3 | UI disable self/last Admin; server/proc lặp lại guard. |
| AC-06.1 | Feedback trigger trong footer Sidebar desktop là UI scope, gọi POST contract §4.2. |
| AC-06.2 | Mobile trigger dùng touch target tối thiểu 44px theo PRD; cùng POST. |
| AC-06.3 | Centered modal UI; API nhận multipart. |
| AC-07.1 | Form có category/title/description/file optional; category allowlist. |
| AC-07.2 | PNG/JPG/WEBP, ≤5MiB, preview/removal client; server kiểm tra signature và size. |
| AC-07.3 | Client hiển thị lỗi/focus; server trim, validate 5–120 / 10–2000. |
| AC-08.1 | Client loading/disable; backend không tin client state, chỉ tạo row sau validate. |
| AC-08.2 | POST 201 là success; UI toast/reset/close. |
| AC-08.3 | 4xx/5xx không xóa form; upload ghi DB lỗi sẽ dọn file hoặc enqueue retry. |
| AC-09.1 | GET admin feedback trả 3 cột + counts, ordered newest-first. |
| AC-09.2 | Card projection gồm category/title/sender/time/attachment/note indicators; không lấy blob. |
| AC-09.3 | Empty array cho cột rỗng; UI render empty state. |
| AC-10.1 | Drag/drop là UI; cột target tương ứng status allowlist. |
| AC-10.2 | PATCH status trả 200 + updatedAt; client optimistic update. |
| AC-10.3 | API error/timeout: client rollback card/count và toast. |
| AC-11.1 | GET feedback [id] trả detail đủ cho modal và dropdown state. |
| AC-11.2 | Attachment endpoint Admin-only, private no-store; UI thumbnail/lightbox. |
| AC-11.3 | PATCH internalNotes; only Admin GET includes it; null clears. |
| AC-12.1 | Proxy page unauth redirect login với same-origin redirect; không render dữ liệu. |
| AC-12.2 | User role page redirect /home; layout còn check authoritative. |
| AC-12.3 | API unauth 401, non-admin 403 JSON trước DB/file access. |

## 8. Trình tự triển khai

1. Tạo V024 theo schema/RLS/permission/proc contract ở §2–3; kiểm tra migration metadata và rollback plan trước apply.
2. Thêm Feedback repository/service và APIs; gắn cleanup worker với storage key riêng tư.
3. Thêm canonical /admin/users, /admin/feedbacks, proxy.ts; giữ alias /accounts và /api/admin/accounts đến khi UI cũ chuyển xong.
4. Security review và QA theo 36 AC; không coi tài liệu/migration static là bằng chứng runtime.
