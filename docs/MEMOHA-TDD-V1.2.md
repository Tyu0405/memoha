# TÀI LIỆU THIẾT KẾ KỸ THUẬT

## Memoha — Personal Relationship CRM

| Thuộc tính | Giá trị |
|---|---|
| Mã tài liệu | MEMOHA-TDD-V1.2 |
| Phiên bản | 1.2 — Nền local và quyết định lịch/nhắc/thẻ MVP |
| Ngày | 27-10-2026 |
| Trạng thái | Tài liệu thiết kế; hiện trạng triển khai và bằng chứng local cập nhật 01-11-2026 tại mục 14; các cổng beta tại mục 12 vẫn mở |
| Nguồn yêu cầu | [MEMOHA-SRS-V3.7.md](./MEMOHA-SRS-V3.7.md) |
| Tài liệu cũ | TDD v3.0 chỉ dùng để đối chiếu; tài liệu này thay thế thiết kế kỹ thuật cũ khi được duyệt |

> SRS v3.7 là nguồn chuẩn cho phạm vi sản phẩm. Tài liệu này đưa ra kiến trúc thực thi tối thiểu cho beta nhiều tài khoản, công khai đăng ký từ 16 tuổi, dữ liệu riêng tư theo tài khoản, quà nhập thủ công và email nhắc. Mật khẩu tối thiểu 6 ký tự vẫn là quyết định sản phẩm. Các phần AI, crawler, Shopee API, chia sẻ hồ sơ và báo cáo dữ liệu người dùng không thuộc MVP.

---

## 1. Tóm tắt kiến trúc và quyết định

Memoha MVP dùng một ứng dụng web Next.js, một tiến trình worker chạy riêng từ cùng mã nguồn và một SQL Server 2022. Môi trường đầu tiên triển khai bằng Docker Compose trên một EC2 Linux x86-64. Đây là kiến trúc một ứng dụng có tiến trình nền, không phải microservices.

| Quyết định | Chọn cho MVP | Lý do / giới hạn |
|---|---|---|
| Web | Next.js App Router + TypeScript | SSR và Route Handlers trong cùng ứng dụng; đội nhỏ dễ phát triển và vận hành. |
| Runtime | Node.js 24 LTS; khóa phiên bản dependency trong lockfile | Tránh runtime đã hết hỗ trợ; nâng phiên bản có kiểm soát. |
| CSDL và driver | SQL Server 2022; `mssql` cho CRM/worker, Kysely MS SQL dialect + Tedious nội bộ Better Auth | T-SQL trực tiếp vẫn là cách truy vấn nghiệp vụ. Better Auth cần adapter riêng để quản lý tài khoản; không đưa Kysely vào repository CRM. |
| Schema | Migration T-SQL có phiên bản trong migrations/V001__...sql | Một nguồn sự thật; bảng schema_migrations lưu phiên bản/checksum; runner lấy application lock để không chạy đồng thời; không dùng Prisma db push hoặc DDL tự chạy khi khởi động app. |
| Xác thực | Better Auth cho email/mật khẩu, Google OAuth, verification và phiên DB | Dùng các luồng có sẵn, cấu hình Argon2id, mật khẩu 6–64 ký tự, không tự liên kết Google theo email và thu hồi phiên khi reset. Ứng dụng vẫn quyết định tuổi, consent và quyền CRM. |
| Xử lý nền | Worker Node.js riêng, cùng repo và image với web | Gửi email nhắc từ ReminderDeliveries; tránh chặn request và không cần hàng đợi AWS riêng trong beta. |
| Hạ tầng ban đầu | Docker Compose trên EC2 x86-64, reverse proxy TLS, SQL chỉ ở mạng riêng | Dễ triển khai cá nhân; EC2 đơn là điểm lỗi đơn và cần backup/restore được xác nhận. |
| SQL production beta | SQL Server 2022 Express, chỉ khi chấp nhận giới hạn edition và cấu hình chạy được hỗ trợ | Express miễn phí nhưng giới hạn tối đa 10 GB mỗi database, buffer pool 1.410 MB và 4 lõi; đây là ngưỡng cần theo dõi, không phải cam kết mở rộng vô hạn. |
| AI | Không tích hợp trong MVP | DeepSeek/OpenRouter chỉ cân nhắc sau khi có mục đích, đồng ý và rà soát dữ liệu gửi ra ngoài. |

### 1.1. Không thuộc phạm vi kỹ thuật MVP

- Crawler, AI agent, tự sinh thẻ, tự xuất bản sản phẩm hoặc tự tạo affiliate link.
- Shopee/TikTok API, đồng bộ giá/tồn kho, theo dõi click theo tài khoản hoặc hồ sơ.
- Redis, message broker, Kubernetes, microservices, multi-region, hay database HA trước khi có nhu cầu vận hành thực tế.
- Chia sẻ hồ sơ và gợi ý dựa trên dữ liệu của nhiều tài khoản; đăng ký dưới 16 tuổi trong beta.

---

## 2. Kiến trúc tổng quan

```mermaid
flowchart LR
  B[Trình duyệt mobile / desktop] -->|HTTPS| RP[Reverse proxy Caddy]
  RP --> WEB[Next.js Web: UI, Better Auth, Route Handlers]
  WEB -->|HTTPS OAuth| GOOGLE[Google OAuth]
  WEB -->|SQL qua mạng nội bộ| DB[(SQL Server 2022)]
  WORKER[Memoha Worker] -->|SQL qua mạng nội bộ| DB
  WORKER -->|SMTP hoặc HTTPS API| MAIL[Nhà cung cấp email]
  WEB -->|Đọc/ghi link affiliate và click tổng hợp| DB
  B -->|/go/{productId}| RP
  RP --> WEB
  DB -->|Backup mã hóa| S3[(S3 riêng tư)]
  SSM[AWS SSM Parameter Store] -. secrets .-> WEB
  SSM -. secrets .-> WORKER
  SSM -. secrets .-> DB
```

### 2.1. Thành phần và ranh giới

| Thành phần | Trách nhiệm | Quyền dữ liệu |
|---|---|---|
| Trình duyệt | Giao diện responsive, nhập dữ liệu, Quick Blur ở tầng hiển thị | Không được gửi user_id để xác định quyền sở hữu; server lấy danh tính từ session đã xác thực. |
| Reverse proxy | Kết thúc TLS, chuyển tiếp request và health check | Chỉ mở cổng 80/443 ra Internet; không mở cổng SQL Server. Rate limit auth do ứng dụng/Better Auth thực hiện, không mặc định Caddy có module này. |
| Next.js Web | UI, Better Auth, kiểm tra quyền, nghiệp vụ hồ sơ/sự kiện/quà, API và redirect affiliate | Better Auth dùng DB identity `app_auth` và Kysely pool riêng; `app_runtime` dùng `mssql` với owner predicate và RLS context. Không truyền pool CRM vào Better Auth. |
| Memoha Worker | Claim hàng đợi đến hạn, gửi email và thử lại | DB login riêng; đọc queue metadata liên tài khoản, sau đó đặt context theo user_id của job trước khi đọc event/settings. Không đọc InteractionNotes, RelativeTags hoặc UserGifts để gửi nhắc. |
| Catalog admin connection | Ghi danh mục quà từ route được bảo vệ bằng app role | DB login riêng chỉ có quyền trên CatalogGifts và các bảng nối danh mục. Không cấp SELECT trên bảng cá nhân. |
| SQL Server | Dữ liệu quan hệ, transaction, unique/FK/check constraints, RLS và hàng đợi bền vững | Chỉ mạng nội bộ Compose; tài khoản runtime, worker, catalog và migration tách nhau. |
| Email provider | Xác minh email, reset password, thông báo bảo mật và nhắc dịch vụ | Chỉ nhận email đích và nội dung tối thiểu; không nhận ghi chú, thẻ TABOO, ID hồ sơ hay dữ liệu gợi ý affiliate. |
| S3 backup | Lưu bản backup SQL mã hóa, không công khai | Bucket Block Public Access, mã hóa, IAM role giới hạn theo bucket/prefix, retention theo chính sách đã công bố. |

Ứng dụng và worker là hai service Compose dùng chung image nhưng chạy entrypoint khác nhau. Có thể thêm replica web sau này; worker cần cơ chế claim hàng đợi nguyên tử để không xử lý cùng một công việc đồng thời. Export JSON/CSV chạy dưới phiên chủ tài khoản; code hiện gom tối đa 10 MB trước khi trả response stream. Yêu cầu xóa khóa tài khoản ngay rồi xóa dữ liệu bằng transaction có context của chính user; chỉ chuyển các tác vụ này sang worker nếu dữ liệu lớn khiến xử lý đồng bộ không còn phù hợp.

### 2.2. Luồng chính

#### Đăng ký và đăng nhập

1. Luồng email hiện nhận email, mật khẩu 6–64 ký tự và xác nhận đủ 16 tuổi trước khi đăng ký. Các đồng ý bắt buộc được thu ở `/onboarding` sau khi xác minh email. Luồng Google cùng cổng tuổi/consent là thiết kế đích, chưa được xác minh để mở beta (G-08).
2. Better Auth tạo tài khoản email ở trạng thái chưa xác minh, hash mật khẩu bằng Argon2id tùy chỉnh và gọi callback gửi email xác minh qua SMTP đã cấu hình. `autoSignIn=false`; không phát phiên sử dụng CRM trước khi xác minh email.
3. Tài khoản khai báo dưới 16 tuổi bị từ chối. Nếu tuổi hoặc đồng ý bắt buộc chưa hoàn tất, đặt trạng thái PENDING_CONSENT và chặn mọi Route Handler/Server Action CRM qua `requireUser()` dù phiên Better Auth đã tồn tại.
4. Khi xác minh email và hoàn tất bước tuổi/đồng ý, trạng thái chuyển ACTIVE. Tài khoản Google chỉ được dùng email verified do provider xác nhận; không xin scope Gmail.
5. Đã đặt `account.accountLinking.disableImplicitLinking=true`. Yêu cầu email Google đã xác minh, xử lý `account_not_linked` và liên kết chủ động còn phải kiểm thử với Google OAuth thật ở G-08; cấu hình hiện chưa đặt `socialProviders.google.requireEmailVerification`.
6. Phiên lưu trong bảng Better Auth `session`, cookie HttpOnly/Secure production/SameSite=Lax. Mỗi request CRM đọc phiên từ DB và kiểm tra account_status ACTIVE; tắt session cookie cache để việc reset/xóa tài khoản có hiệu lực ngay.

Cổng tuổi phải nằm ở server: bước trước đăng ký cấp xác nhận tuổi ≥16 có chữ ký và thời hạn ngắn. Hiện `hooks.before` kiểm tra xác nhận này cho `/sign-up/email`; đường Google chưa có kiểm tra tương đương. Sau khi tài khoản được tạo, consent hoàn tất trong onboarding; `requireUser()` tiếp tục chặn CRM tới khi ACTIVE. Cách xác minh tuổi thực tế phải qua G-01 và đường Google qua G-08.

#### Quên và đặt lại mật khẩu

1. Form nhận email nhưng phản hồi luôn giống nhau, bất kể email có tài khoản hay không.
2. Với tài khoản password, Better Auth tạo token reset một lần, TTL 30 phút; cấu hình `verification.storeIdentifier='hashed'`, callback gửi link HTTPS từ domain cấu hình qua SMTP đã cấu hình.
3. Với tài khoản chỉ dùng Google, callback hiện bỏ token reset và không gửi email; giao diện vẫn trả thông điệp chung. Việc gửi hướng dẫn đăng nhập Google, nếu cần, chưa được triển khai.
4. Bật `revokeSessionsOnPasswordReset=true` để Better Auth thu hồi toàn bộ phiên khi reset. Kiểm thử token hết hạn/đã dùng và phiên cũ sau reset trên SQL Server; người dùng phải đăng nhập lại.
5. Gửi thông báo bảo mật qua callback SMTP. Không ghi token/mật khẩu vào log hoặc email.

#### Ghi chú tương tác nhanh

1. Client gửi relative_id, thời điểm tương tác và nội dung ghi chú; server lấy user_id từ session, không lấy từ payload.
2. Trong một transaction, xác minh quyền sở hữu hồ sơ, tạo InteractionNotes, cập nhật last_contact_at của Relatives nếu thời điểm mới hơn.
3. Giao diện chỉ báo thành công sau commit. Sự kiện tương lai không thay đổi last_contact_at.

#### Nhắc sự kiện

1. Khi người dùng tạo/sửa sự kiện hoặc bật nhắc, web tính occurrence kế tiếp và tạo ReminderDeliveries cho các offset còn hiệu lực. Worker chạy mỗi phút để claim queue đến hạn; queue chỉ chứa user_id, event_id, occurrence_date, offset, trạng thái và thời điểm, không chứa ghi chú/tag.
2. Quy tắc lặp sinh occurrence_date cụ thể theo ngày dương/âm; ngày âm 30 ở tháng 29 dùng ngày cuối tháng; tháng nhuận không tồn tại năm sau dùng tháng thường cùng số.
3. Transaction tạo một ReminderDeliveries duy nhất theo event_id + occurrence_date + offset_days. Đây là hàng đợi và nguồn trạng thái duy nhất; không tạo EmailOutbox cho cùng reminder. Unique constraint là chốt chống job trùng.
4. Worker claim theo lease, gửi email tối thiểu, cập nhật trạng thái và attempt. Lỗi xác định là chưa được provider nhận thì thử lại có giới hạn; timeout không rõ provider đã nhận hay chưa chuyển UNKNOWN để tránh gửi trùng tự động.
5. Email nhắc không chứa ghi chú, thẻ TABOO, dữ liệu hồ sơ hoặc link affiliate nếu chưa có lựa chọn affiliate email riêng.

#### Gợi ý quà và affiliate

1. Server nạp hồ sơ đích và lựa chọn đồng ý. Nếu chưa cho phép cá nhân hóa, chỉ trả gợi ý chung theo nhóm/dịp.
2. Nếu có cá nhân hóa, server chỉ lấy sản phẩm ACTIVE, so khớp taxonomy chính xác, loại mọi sản phẩm giao với TABOO của hồ sơ trước khi áp dụng fallback.
3. CTA affiliate có nhãn rõ. Click đi qua /go/{catalog_item_id}; server lấy URL affiliate đã lưu, tăng click_count tổng hợp rồi redirect. Không nhận hoặc thêm user_id, relative_id, email, tag hay ghi chú vào URL/tracking.

---

## 3. Quyết định công nghệ

| Lớp | Công nghệ / cách triển khai | Ghi chú |
|---|---|---|
| Frontend + BFF | Next.js 16 App Router, TypeScript strict | Dùng Server Components mặc định; chỉ dùng Client Components cho tương tác cần thiết. API/Route Handlers xác thực lại mọi thao tác. |
| Runtime | Node.js 24 LTS, image Debian slim x86-64 | Tránh Node 20 đã EOL; khóa image/dependency trong release. Không dùng tag canary/current cho production. |
| CSS | Tailwind CSS và component primitives tối thiểu | Áp dụng token từ SRS; nền vanilla, sage làm màu hành động, terracotta/lavender làm màu nhấn. Màu sáng chỉ làm nền/trang trí, không dùng làm chữ nhỏ; kiểm tra tương phản theo NFR-04. |
| Authentication | Better Auth 1.7.x: email/password, Google OAuth, phiên DB; adapter Kysely MS SQL + Tedious | Cấu hình `minPasswordLength=6`, `maxPasswordLength=64`, email verification, Argon2id tùy chỉnh, `revokeSessionsOnPasswordReset=true`, `disableImplicitLinking=true`, Google email verified bắt buộc. |
| Password hashing | Argon2id qua package Node.js đang được duy trì, tương thích Node 24 | Lưu PHC hash; tham số được benchmark trên cấu hình EC2 trước beta để tránh quá nhẹ hoặc làm nghẽn máy. Salt do thư viện sinh. |
| SQL client | `mssql` cho CRM/worker; Kysely MS SQL dialect + Tedious/Tarn chỉ cho Better Auth | Pool và DB login tách biệt; câu truy vấn CRM tham số hóa; transaction dùng cho thao tác nhiều bước và RLS context. |
| Schema migration | T-SQL migration tăng phiên bản trong thư mục migrations | Bảng schema_migrations lưu version, checksum, applied_at, applied_by; runner lấy sp_getapplock để chặn chạy đồng thời; áp dụng tuần tự bởi job release với migration login; app/worker không được DDL. Không dùng Prisma hoặc ORM tự đồng bộ schema. |
| Email | Adapter SMTP hoặc HTTPS API; đề xuất AWS SES nếu tài khoản được mở quyền gửi production | Chưa khóa nhà cung cấp cho đến khi hoàn thành domain verification, sender, sandbox/production access và thử deliverability. Có thể đổi provider mà không đổi nghiệp vụ. |
| Lịch âm | Module nội bộ LunarCalendarProvider bao bọc thư viện TS đã được chọn sau kiểm chứng | Không tự viết thuật toán trong tính năng; chọn thư viện có license phù hợp, pin version và đối chiếu bộ ngày mẫu Việt Nam, tháng nhuận, ngày 30. Đây là bước kỹ thuật trước khi làm nhắc lịch. |
| Logging | Log JSON có request_id, route, status, duration, mã lỗi và actor ID dạng nội bộ khi cần | Không log password, token, nội dung ghi chú, tag, email body, consent evidence, affiliate secret hoặc URL chứa query nhạy cảm. |

Các version chính xác ngoài major (Next.js, Better Auth, Kysely, Tedious, package mssql, thư viện Argon2id, email client và thư viện lịch âm) được khóa trong package-lock.json sau khi build/kiểm tra tương thích. Không đưa số patch dễ lỗi thời vào tài liệu thiết kế.

### 3.1. Kết quả kiểm tra khả thi Better Auth

- Ngày 27-10-2026 đã thử Better Auth 1.7.14 trên Node 24.21 với SQL Server 2022 Express cục bộ: cấu hình TypeScript biên dịch; CLI `generate` và `migrate` tạo được 5 bảng auth; `signUpEmail` từ chối 5 ký tự, chấp nhận 6 ký tự và không cấp phiên trước khi xác minh email. Đã kiểm thử xác minh email → đăng nhập → reset → token cũ bị từ chối, phiên cũ bị xóa, mật khẩu cũ không đăng nhập được và mật khẩu mới đăng nhập được. Sau khi đổi cột `user.name` sang `nvarchar(255)`, đã lưu/đọc được tên `Hoàng`. CSDL/login tạm đã được xóa sau thử nghiệm.
- Thư viện hỗ trợ MS SQL nhưng dùng adapter Kysely riêng. CLI sinh khóa UUID dưới dạng `varchar(36)` và tên hiển thị `varchar(255)`; không mặc định trùng quy ước `uniqueidentifier`/`nvarchar` của CRM. Quyết định MVP: dùng UUID chuỗi `varchar(36)` cho `user.id` và mọi `user_id` FK; trường tên hiển thị phải dùng `nvarchar` trong T-SQL migration đã rà soát. Các ID nghiệp vụ khác vẫn có thể là `uniqueidentifier`.
- Chưa có Google client ID/secret và email provider trong thử nghiệm; Google OAuth thật, cổng tuổi 16+ ở cả hai luồng, URL email qua provider, giới hạn quyền DB và vòng đời xóa tài khoản vẫn là gate bắt buộc trước beta. Không chạy lệnh `auth migrate` trực tiếp ở production.

---

## 4. Thiết kế cơ sở dữ liệu

### 4.1. Quy ước chung

- SQL Server 2022; schema mặc định dbo. Bảng Better Auth vật lý dùng `user`, `account`, `session`, `verification`, `rateLimit` với tên cột do thư viện quản lý; bảng nghiệp vụ giữ PascalCase và cột snake_case.
- Better Auth sinh `user.id` UUID chuỗi `varchar(36)`; mọi `user_id` nghiệp vụ và FK tới `user.id` cũng dùng `varchar(36)`. ID khác có thể dùng `uniqueidentifier`. Tên/nội dung tiếng Việt dùng `nvarchar`; migration auth phải sửa trường tên hiển thị thành `nvarchar` và kiểm thử tương thích. Trạng thái hữu hạn dùng `varchar` + CHECK constraint.
- Thời điểm sự kiện kỹ thuật lưu UTC trong datetime2(3); ngày lịch không có giờ lưu date. Múi giờ nghiệp vụ mặc định Asia/Ho_Chi_Minh.
- Mọi bảng dữ liệu riêng theo user có user_id NOT NULL, chỉ mục phục vụ truy vấn theo chủ sở hữu và unique/composite foreign key để chặn nối chéo tài khoản ngay ở DB.
- Xóa account/hồ sơ phải có quy tắc cascade rõ. Không cascade xóa từ CatalogGifts sang kế hoạch người dùng; UserGifts giữ snapshot tên quà và catalog_item_id có thể NULL.
- Trạng thái đồng ý hiện tại được đọc từ UserSettings/ConsentRecords; ConsentRecords giữ lịch sử phiên bản, không lưu bản sao giấy tờ nếu chưa được pháp lý xác định là bắt buộc.

### 4.2. ERD logic

```mermaid
erDiagram
  Users ||--o{ AuthAccounts : has
  Users ||--o{ AuthSessions : signs_in
  Users ||--o{ ConsentRecords : records
  Users ||--|| UserSettings : configures
  Users ||--o{ Relatives : owns
  Relatives ||--o{ RelativeTags : has
  Users ||--o{ SchedulesEvents : owns
  SchedulesEvents ||--o{ EventParticipants : includes
  Relatives ||--o{ EventParticipants : attends
  Relatives ||--o{ InteractionNotes : receives
  SchedulesEvents o|--o{ InteractionNotes : relates
  SchedulesEvents ||--o{ ReminderDeliveries : schedules
  Users ||--o{ ReminderDeliveries : owns
  Users ||--o{ UserGifts : plans
  Relatives ||--o{ UserGifts : receives
  CatalogGifts o|--o{ UserGifts : source
  CatalogGifts ||--o{ CatalogGiftTags : classified_by
  CatalogGifts ||--o{ CatalogGiftGroups : targets
  SchedulesEvents ||--o{ EventCompletions : completed_occurrence
  Users ||--o{ EventCompletions : confirms
```

### 4.3. Bảng chính

| Bảng | Khóa / cột quan trọng | Ràng buộc và mục đích |
|---|---|---|
| Users (`user`) | Better Auth: id `varchar(36)`, name `nvarchar`, email unique theo collation không phân biệt hoa thường, emailVerified, createdAt/updatedAt; Memoha bổ sung account_status, app_role bằng `additionalFields` không nhận input từ client | account_status: PENDING_EMAIL/PENDING_CONSENT/ACTIVE/DELETION_PENDING/DISABLED; app_role: USER/CATALOG_ADMIN. Không lưu ngày sinh mặc định; tuổi tự khai chỉ phục vụ cổng beta 16+. Không còn `session_version` vì phiên DB bị thu hồi trực tiếp. |
| AuthAccounts (`account`) | Better Auth: id, userId, providerId, accountId, password, các cột OAuth tùy chọn | `credential` giữ Argon2id hash; `google` giữ provider subject. Cấu hình không tự liên kết theo email. MVP không cần Google token sau đăng nhập: thử hook bỏ access/refresh/id token và kiểm chứng OAuth thật; bật mã hóa token nếu có giai đoạn tạm lưu, rồi rà soát lại phương án trước beta. |
| AuthSessions (`session`) | Better Auth: id, token, userId, expiresAt, createdAt/updatedAt và metadata tối thiểu | Mọi thao tác CRM kiểm tra phiên hiện hành và account_status; không dùng cookie cache để reset/xóa có hiệu lực ngay. Xóa các phiên cũ khi reset mật khẩu. |
| AuthVerifications (`verification`) | Better Auth: identifier, value, expiresAt và thời điểm | `verification.storeIdentifier='hashed'`; kiểm thử token reset/xác minh dùng một lần, hết hạn và không lộ token trong DB/log. Không ép FK user_id vì schema thư viện không có cột này. |
| ConsentRecords | PK consent_id; user_id; purpose; policy_version; status; captured_at; withdrawn_at; evidence_minimal | Ghi điều khoản/chính sách, đồng ý affiliate cá nhân hóa, affiliate email và bước tuổi/đại diện nếu được duyệt. Không lưu thêm thông tin nhận dạng người đại diện nếu không có căn cứ/nhu cầu được phê duyệt. |
| UserSettings | PK/FK user_id; service_reminders_enabled; affiliate_personalization_enabled; affiliate_email_enabled; updated_at | Mặc định mọi tùy chọn email tắt; MVP cố định Asia/Ho_Chi_Minh, không có timezone_id. Giá trị hiện tại ở đây, lịch sử consent ở ConsentRecords. |
| Relatives | PK relative_id; user_id; full_name; nickname; relationship_group; private_note; introduced_by_note; birthday_calendar; solar_month/day hoặc lunar_day/month/is_leap_month; last_contact_at; created_at | Unique (user_id,relative_id) hỗ trợ composite FK. Nhóm cố định theo SRS. CHECK chỉ cho một dạng ngày sinh; ngày sinh tùy chọn. Index (user_id,relationship_group) và (user_id,last_contact_at). |
| RelativeTags | PK tag_id; user_id; relative_id; tag_type; tag_text; normalized_tag; created_at | tag_type LIKE/TABOO; FK (user_id,relative_id) → Relatives. Index theo (user_id,relative_id,tag_type). TABOO có thể là thông tin sức khỏe; không đưa vào email/log. |
| SchedulesEvents | PK event_id; user_id; title; event_type; recurrence_type; event_date_solar; solar_month/day; lunar_day/month/is_leap_month; location; is_active; created_at/updated_at | recurrence_type ONE_TIME/SOLAR_ANNUAL/LUNAR_ANNUAL. CHECK buộc đúng một nhóm trường ngày theo recurrence. Unique (user_id,event_id) hỗ trợ composite FK. Lưu ngày occurrence theo lịch khai báo; lần kế tiếp được tính bởi module lịch âm/dương. Index (user_id,is_active). |
| EventParticipants | PK (event_id,relative_id); user_id; event_id; relative_id | Thêm unique (user_id,event_id,relative_id) làm đích composite FK; bảo đảm event và relative cùng user_id. Cho phép sự kiện không có người tham gia. |
| InteractionNotes | PK interaction_id; user_id; relative_id; event_id NULL; interaction_type; occurred_at_utc; note; created_at | FK (user_id,relative_id); nếu event_id có giá trị, FK (user_id,event_id,relative_id) tới EventParticipants để chỉ nối người tham dự cùng sự kiện. Index (user_id,relative_id,occurred_at_utc DESC). |
| EventCompletions | PK completion_id; user_id; event_id; occurrence_date; completed_at_utc | Unique (event_id,occurrence_date); FK (user_id,event_id); RLS theo user_id. Timeline chỉ lấy occurrence đã xác nhận, không lấy sự kiện tương lai. |
| ReminderDeliveries | PK reminder_id; user_id; event_id; occurrence_date; offset_days; status; due_at_utc; attempt_count; next_attempt_at; lease_until; sent_at_utc; provider_message_id | Unique (event_id,occurrence_date,offset_days); CHECK offset thuộc 14/7/1; trạng thái PENDING/PROCESSING/SENT/FAILED/UNKNOWN/SKIPPED. Index claim (status,next_attempt_at,due_at_utc). |
| UserGifts | PK gift_id; user_id; relative_id NOT NULL; catalog_item_id NULL; gift_name_snapshot; gift_status; target_occasion; direct_product_url; given_at; reaction_note; created_at/updated_at | FK (user_id,relative_id); status IDEA/ORDERED/READY/GIVEN; snapshot giữ tên khi catalog bị ẩn/xóa; không có budget/cost. Index (user_id,relative_id,gift_status). |
| CatalogGifts | PK catalog_item_id; title; description; image_url; platform; affiliate_url NOT NULL; original_url NULL; is_active; click_count; created_at/updated_at | Bảng công khai danh mục; chỉ xuất bản khi affiliate_url HTTPS và host thuộc allowlist quản trị. Không dùng query làm tracking người dùng. |
| CatalogGiftTags | PK (catalog_item_id,tag_type,normalized_tag); catalog_item_id; tag_type; tag_text; normalized_tag | CHECK tag_type LIKE/TABOO. Taxonomy chuẩn hóa do admin gắn để đối sánh LIKE; TABOO của người nhận loại sản phẩm nếu khớp bất kỳ tag sản phẩm, không phân biệt tag_type. So khớp exact normalized text; không dùng fuzzy/AI trong MVP. |
| CatalogGiftGroups | PK (catalog_item_id,relationship_group); catalog_item_id; relationship_group | Danh sách nhóm người nhận phù hợp. |
| AuthRateLimits (`rateLimit`) | Better Auth: key, count, lastRequest và ID | Lưu giới hạn theo nguồn request trong DB, không dùng bộ nhớ tiến trình. Bổ sung bucket email HMAC ở lớp ứng dụng để đáp ứng giới hạn theo tài khoản của NFR-08; không ghi email thô vào key. |

> ReminderDeliveries chỉ lưu metadata; nội dung email dựng từ dữ liệu tối thiểu, không bao giờ từ ghi chú hay thẻ nhạy cảm. Không tạo EmailOutbox trong MVP. Auth email gửi qua callback Better Auth và SMTP đã cấu hình. Nếu đưa title sự kiện vào email, người dùng cần biết nội dung email ở cài đặt/thông báo quyền riêng tư.

### 4.4. Chỉ mục và quy tắc xóa

- Mỗi bảng tenant-owned có RLS filter/block predicate trên user_id; mọi API vẫn truy vấn với user_id từ session. ReminderDeliveries là queue vận hành worker-only, chỉ có metadata/payload đã lọc, nên không dùng RLS tenant predicate; web người dùng và app catalog không được truy cập trực tiếp. Năm bảng Better Auth không dùng RLS vì cần tra cứu trước xác thực; chỉ `app_auth` được DML trên các bảng này, không được DML trên CRM.
- Các FK từ bảng con tới bảng cha chứa cả user_id và ID cha, không chỉ foreign key theo ID, để ngăn kết nối tài khoản chéo.
- Xóa relative qua procedure có thứ tự rõ: xóa ghi chú, thẻ, quà; xử lý EventParticipants; chỉ gỡ participant khỏi sự kiện, không xóa toàn sự kiện. Các FK có nhiều đường tới cùng bảng dùng `ON DELETE NO ACTION`, không để SQL Server tạo multiple cascade paths. Nếu chỉ gỡ participant mà giữ ghi chú, đặt `InteractionNotes.event_id = NULL` trước khi xóa participant; FK ghép không `SET NULL` riêng cột này.
- Xóa user: đặt DELETION_PENDING để chặn đăng nhập/đọc ngay, sau đó gọi procedure xóa có quyền giới hạn với context user đã xác thực; xóa queue và dữ liệu CRM theo thứ tự, cuối cùng xóa phiên/tài khoản Better Auth trong transaction hoặc batch idempotent. Procedure xác nhận user_id mục tiêu trùng SESSION_CONTEXT hoặc được gọi bởi DBA có kiểm soát. Nếu lỗi, giữ trạng thái chờ và báo chưa hoàn tất; không xóa bản backup ngoài retention đã công bố.
- Không có view báo cáo sử dụng dữ liệu hồ sơ riêng. Catalog click chỉ tăng bộ đếm theo sản phẩm.

---

## 5. Cô lập dữ liệu và bảo mật

### 5.1. Kiểm tra quyền ở tầng ứng dụng

- `requireUser()` xác thực phiên DB qua Better Auth, đọc account_status từ bảng `user` và từ chối tài khoản không ACTIVE. Không dùng cookie session cache cho các thao tác CRM.
- Service/repository nhận actor từ `requireUser()`, không nhận owner user_id từ client. Các câu SELECT/UPDATE/DELETE có predicate user_id và ID đối tượng.
- CRUD admin kiểm tra app_role CATALOG_ADMIN ở server; admin account không dùng các route dữ liệu cá nhân.
- Route handler không tin ID do client gửi; kiểm tra trạng thái account, consent cần thiết, ownership, giới hạn kích thước payload và URL allowlist ở trust boundary.
- Không dùng Middleware làm lớp quyền duy nhất. Mỗi handler/server action kiểm tra lại.

### 5.2. SQL Server RLS

- Tạo inline table-valued predicate fail-closed cho bảng dữ liệu cá nhân: `user_id = CONVERT(varchar(36), TRY_CONVERT(uniqueidentifier, SESSION_CONTEXT(N'user_id')))`. Context thiếu hoặc sai UUID thì không row nào được phép; `user_id` luôn là UUID chuỗi chuẩn 36 ký tự.
- Áp dụng Security Policy có filter và block predicate cho toàn bộ bảng tenant-owned; migration có danh sách kiểm soát để bảng mới không bị bỏ sót. Năm bảng Better Auth có luồng trước đăng nhập nên dùng DB identity riêng `app_auth`; không cung cấp API liệt kê tài khoản. Queue worker là ngoại lệ có quyền riêng và chỉ chứa dữ liệu tối thiểu để xử lý job.
- Không dùng điều kiện dạng OR theo role/is_admin để mở quyền đọc rộng. Catalog admin đi qua connection/login chỉ có quyền trên bảng catalog; không có đường bypass sang bảng hồ sơ.
- Mỗi transaction của app mở transaction qua mssql.Transaction để giữ cùng pooled connection, thiết lập SESSION_CONTEXT từ user đã xác thực rồi truy vấn. Trước khi trả connection về pool, context được xóa trong finally; nếu xóa thất bại, hủy connection thay vì tái sử dụng.
- Không đánh dấu context read-only vì connection được dùng lại từ pool. Không chạy song song query trên cùng transaction/context.
- Quyết định triển khai Task 2: `mssql` 12 không có public API loại bỏ connection đang thuộc transaction; server rollback còn có thể tự trả connection trước cleanup. Vì vậy mỗi `withUserContext` dùng một CRM pool riêng, max=1, xóa context khi transaction còn giữ connection rồi đóng toàn pool sau commit/rollback/lỗi. Không tái sử dụng connection giữa request; auth có identity/pool riêng. Chi phí là một lần kết nối/TLS/login cho mỗi transaction. Chỉ chuyển sang pool dùng chung khi có cơ chế discard được kiểm thử thật ở cleanup lỗi, server rollback và reuse đồng thời; đánh giá tải trước beta. Kiểm thử local không đóng G-07: gate này vẫn **OPEN** cho CU/mitigation, parallel plan và hiệu năng trên host beta.
- Microsoft ghi nhận issue của SESSION_CONTEXT trong parallel query plan khi session được reset/tái sử dụng ở một số bản SQL Server 2019 CU14 trở đi. Trước beta phải kiểm tra CU chính xác của SQL Server 2022 và áp dụng mitigation Microsoft còn khuyến nghị (trace flag 11042 nếu phù hợp), sau đó xác minh lại hiệu năng và kết quả RLS với pooled connection. Không mở đăng ký công khai trước khi hoàn tất mục này.
- Lưu ý giới hạn: app_runtime/app_worker vẫn có khả năng đặt context nếu tiến trình hoặc credential bị chiếm. RLS là lớp phòng lỗi thiếu predicate, không phải ranh giới chống lại web/worker bị chiếm. Bảo vệ chính vẫn là quyền server, parameterized query, đặc quyền DB tối thiểu, không phơi SQL ra Internet và kiểm tra chéo quyền sở hữu.

### 5.3. Mật khẩu, token, phiên và chống dò

- Mật khẩu 6–64 ký tự theo quyết định sản phẩm; chấp nhận Unicode, khoảng trắng, password manager và paste; không thêm kiểm tra độ mạnh, danh sách mật khẩu phổ biến hoặc quy tắc loại ký tự. Hash Argon2id có salt riêng; không log mật khẩu.
- Better Auth quản lý token xác minh/reset; bật `verification.storeIdentifier='hashed'`, đặt reset TTL 1800 giây, kiểm thử token dùng một lần và rà soát cột `verification.value` không chứa token bí mật dạng rõ. Không log URL/token email.
- Forgot password trả thông điệp chung. Better Auth rate limit lưu DB theo nguồn request; thêm giới hạn HMAC theo tài khoản cho đăng nhập/verify/reset để đáp ứng NFR-08. Không khóa account chỉ vì request reset không hợp lệ.
- Bật `revokeSessionsOnPasswordReset=true` và giữ phiên trong DB; kiểm thử mọi phiên cũ không thể gọi API sau reset. Không dùng cookie session cache làm trì hoãn thu hồi.
- Cookie session: HttpOnly, Secure production, SameSite=Lax, Path=/; giữ kiểm tra CSRF/Origin mặc định của Better Auth, cấu hình `baseURL` cố định và proxy IP header tin cậy.
- Google linking: `disableImplicitLinking=true`; đường liên kết chủ động cần phiên hiện hành và re-auth gần đây do Memoha kiểm tra, không tự merge khi email trùng. Không yêu cầu scope Gmail; kiểm tra không lưu OAuth token lâu dài nếu không cần.

### 5.4. Phân quyền database

| DB identity | Mục đích | Quyền tối thiểu |
|---|---|---|
| app_runtime | Request CRM đã xác thực | DML trên bảng tenant-owned và SELECT catalog; RLS trên bảng tenant-owned; không quyền trực tiếp trên bảng Better Auth hoặc queue; chỉ EXECUTE procedure enqueue/hủy job có đối chiếu user_id với context hiện hành; không DDL, db_owner hay SA. |
| app_auth | Better Auth: đăng ký/đăng nhập/xác minh/reset/link identity | SELECT/INSERT/UPDATE/DELETE chỉ trên `user`, `account`, `session`, `verification`, `rateLimit`; Thao tác trạng thái account được kiểm soát ở server; auth email gửi qua callback SMTP, không enqueue. Không DML trên CRM, không DDL, không SA. Thư viện cần truy cập bảng auth trực tiếp, không còn thiết kế chỉ gọi procedure. |
| app_worker | Email và công việc nền | Claim ReminderDeliveries qua quyền worker-only; đặt SESSION_CONTEXT theo user_id của queue trước khi đọc event/settings để tạo occurrence kế tiếp; không quyền đọc notes/tags/gifts. |
| app_catalog | Màn hình admin danh mục | CRUD CatalogGifts/CatalogGiftTags/CatalogGiftGroups; không quyền trên bảng user-owned. |
| app_migrator | Release migration | Quyền DDL cần thiết; secrets chỉ cấp trong bước triển khai; không dùng ở runtime. |
| DBA/operations | Khôi phục, vận hành SQL | Tài khoản riêng, MFA/SSM, truy cập có ghi nhận; quyền DB/host không được coi là admin nghiệp vụ. |

Không bật hoặc dùng SA cho ứng dụng. Không cấp login quản trị rộng cho web, worker hoặc catalog admin. Migration chạy trước khi đưa phiên bản app mới vào phục vụ request.

---

## 6. API và nghiệp vụ

Các endpoint dưới đây là ranh giới logic; có thể dùng Route Handler hoặc Server Action nhưng không được bỏ kiểm tra quyền server.

| Nhóm | Endpoint/operation đề xuất | Quy tắc |
|---|---|---|
| Auth | `/api/auth/*` của Better Auth; trang onboarding tuổi/consent của Memoha | Route auth dùng Better Auth; `requireUser()` chặn CRM trước ACTIVE. Phản hồi reset chung, token một lần; URL email lấy từ cấu hình domain. Không dựng lại bốn endpoint đăng ký/xác minh/quên/reset riêng khi thư viện đã cung cấp. |
| Hồ sơ | GET/POST /api/relatives; GET/PATCH/DELETE /api/relatives/{id} | Lấy owner từ session; TABOO không trả vào log/analytics; kiểm tra kích thước text. |
| Tags | GET/POST `/api/relatives/{id}/tags`; DELETE `/api/relatives/{id}/tags/{tagId}` | Chỉ LIKE/TABOO; exact text; mọi thao tác kiểm tra hồ sơ cùng owner. |
| Quick Note | POST /api/interactions | Transaction tạo note + cập nhật last_contact_at; event tương lai không được tính là tương tác. |
| Events | GET/POST `/api/events`; GET `/api/events/{id}`; POST `/api/events/{id}/complete` | Hiện tạo, xem và hoàn tất occurrence; chưa có PATCH/DELETE event. Cho 0..n participant khi tạo; composite ownership, ngày âm có cờ tháng nhuận và validate recurrence. |
| Timeline | GET /api/timeline?relativeId=... | Owner-filter; phân trang theo occurred_at; không tải toàn bộ lịch sử không giới hạn. |
| Reminders/settings | GET/POST `/api/settings/reminders`; GET `/api/reminders` | Mặc định tắt; mốc 14/7/1; hiển thị trạng thái delivery. |
| Quà cá nhân | GET/POST `/api/gifts`; PATCH `/api/gifts/{id}` | Hiện tạo, xem và chuyển trạng thái; chưa có DELETE hoặc sửa đầy đủ kế hoạch quà. relative_id bắt buộc; không nhận budget/cost từ payload. |
| Catalog | GET/POST `/api/admin/catalog-gifts`; PATCH `/api/admin/catalog-gifts/{id}` | Chỉ CATALOG_ADMIN; dùng app_catalog connection; có thể ẩn bằng PATCH, chưa có DELETE; affiliate HTTPS host allowlist; click_count không cho chỉnh qua form thông thường. |
| Gợi ý | GET /api/relatives/{id}/gift-recommendations | Consent-aware; filter TABOO bắt buộc trước fallback; không gửi dữ liệu hồ sơ ra ngoài. |
| Click affiliate | GET /go/{catalog_item_id} | Chỉ redirect sản phẩm active từ DB; tăng tổng click nguyên tử; không nhận URL tùy ý từ query. |
| Export/delete | GET `/api/account/export?format=json|csv`; POST `/api/account/delete` | Chỉ owner; export JSON/CSV có giới hạn 10 MB, CSV cần `table` hợp lệ; download không public; deletion chặn account ngay và chỉ báo hoàn tất sau khi transaction xóa thành công. |

Không trả lỗi SQL, stack trace, token hoặc email tồn tại ra client. Mọi input URL được parse thành URL, bắt buộc HTTPS và host thuộc allowlist của platform đã cấu hình; chặn javascript:, data:, protocol-relative URL và host giả bằng suffix.

---

## 7. Worker, email và lịch

### 7.1. Cơ chế công việc

- Worker là Node process riêng, chạy song song trên cùng EC2; không chạy scheduler trong request web.
- Mỗi công việc có trạng thái, attempt_count, next_attempt_at, lease_until và last_error_code; claim trong transaction bằng update có locking để hai worker không claim cùng row.
- ReminderDeliveries ghi cùng transaction với thay đổi nghiệp vụ cần nhắc; gửi sau commit. Không tạo hàng đợi thứ hai. Auth email gửi trực tiếp qua callback Better Auth; nếu cần outbox cho loại email khác phải có quyết định riêng.
- Retry lỗi tạm thời với backoff có jitter và giới hạn số lần; lỗi cấu hình/auth provider không retry liên tục; thông báo vận hành không chứa recipient/payload.
- At-most-once không thể đảm bảo xuyên suốt SMTP khi provider đã nhận thư nhưng phản hồi timeout. Cơ chế cục bộ bảo đảm một logical reminder và không tự retry trạng thái UNKNOWN. Nếu yêu cầu exactly-once email là bắt buộc, phải chọn provider có idempotency key được tài liệu hóa hoặc sửa tiêu chí SRS để mô tả giới hạn này.
- Express không có SQL Server Agent; lịch chạy dùng tiến trình worker hoặc systemd timer/host scheduler. Không dùng cron container chạy trùng mà không có distributed lock.

### 7.2. Lịch âm/dương

- Lưu ngày âm dưới các trường số riêng: lunar_day, lunar_month, lunar_is_leap_month; không chỉ lưu chuỗi.
- Ngày nhắc chạy 08:00 theo múi giờ Asia/Ho_Chi_Minh. Quy đổi occurrence thành ngày dương cụ thể trước khi tạo ReminderDeliveries. Ngày dương 29/2 lặp hằng năm dùng 28/2 ở năm không nhuận. Không có UserSettings.timezone_id trong MVP. Ngày sinh hồ sơ hiển thị lịch/dashboard; email cần event riêng được người dùng chủ động tạo từ UI hồ sơ, không tự tạo job khi lưu ngày sinh.
- Quy tắc dời ngày 30 và fallback tháng nhuận theo đúng FR-11. Kết quả bộ chuyển đổi phải có bộ ngày tham chiếu cho năm thường, năm nhuận, tháng thiếu và tháng nhuận; không phát hành nhắc lịch nếu conversion trả ngày không hợp lệ.
- Lưu phiên bản thuật toán/thư viện dùng để tính occurrence nếu cần audit kết quả; tính lại các occurrence tương lai khi cập nhật sự kiện, không sửa bản delivery đã SENT.

---

## 8. Bảo mật, quyền riêng tư và vận hành dữ liệu

- TLS 1.2 trở lên cho toàn bộ trình duyệt và kết nối dịch vụ ngoài. Reverse proxy tự gia hạn chứng chỉ; health check không chứa bí mật.
- EBS mã hóa; bucket backup S3 riêng tư, Block Public Access, mã hóa server-side, bucket policy bắt buộc TLS và IAM role giới hạn. Secret lấy từ AWS Systems Manager Parameter Store SecureString bằng instance role, sau đó cấp dạng file Docker secret chỉ cho service cần dùng.
- Docker Compose secrets được mount tại /run/secrets/<name> và cấp theo từng service; không ghi secrets vào Dockerfile, git, Compose values, image layer, log hoặc TDD.
- SQL Server chỉ ở mạng private Docker; không publish 1433 ra host. Security Group chỉ mở 80/443; quản trị qua AWS Systems Manager Session Manager hoặc SSH giới hạn IP/khóa.
- Backup đề xuất: full backup hằng ngày, mã hóa, chuyển sang S3; retention khởi điểm 14 ngày; restore drill tối thiểu mỗi tháng và trước release lớn. Mục tiêu đề xuất cho beta: RPO ≤ 24 giờ, RTO ≤ 4 giờ. Chốt retention, chi phí và RPO/RTO trước mở public signup.
- Xóa dữ liệu khỏi database chính không xóa bản backup đã chụp trước đó ngay lập tức. Chính sách phải công bố thời hạn backup tối đa và ngày dữ liệu bị loại khỏi vòng backup; không tuyên bố xóa tức thời khỏi mọi bản backup.
- Ghi nhận thao tác vận hành, thay đổi catalog và kết quả backup/restore. Không ghi nội dung ghi chú/TABOO, credential, email token hoặc query string affiliate.
- Log retention, quyền truy cập vận hành, quy trình xử lý sự cố và nhà cung cấp xử lý dữ liệu phải được ghi trong chính sách riêng tư trước beta.

---

## 9. Triển khai ban đầu trên AWS

### 9.1. Compose services

| Service | Image/process | Network / volume |
|---|---|---|
| proxy | Caddy hoặc reverse proxy đã chọn, TLS termination | Publish 80/443; forward tới web; không chứa app secrets không cần thiết. |
| web | Image Memoha Node 24, Next.js production server | Network nội bộ; không publish cổng trực tiếp; đọc secrets OAuth, Better Auth, auth DB, runtime DB, catalog DB nếu route admin được bật. |
| worker | Cùng image Memoha, command worker | Network nội bộ; chỉ nhận DB worker, email provider, app base URL. |
| db | Official SQL Server 2022 Linux x86-64 image, Express production hoặc Developer local only | Chỉ network nội bộ; EBS-backed named volume tại /var/opt/mssql; không publish cổng. |

Không chọn EC2 Graviton/ARM nếu giữ SQL Server Linux container: Microsoft hỗ trợ image SQL Server container trên Linux Intel/AMD x86-64. Chọn distro/host khớp nền tảng được Microsoft hỗ trợ; xác minh ma trận hỗ trợ cụ thể trước production. Local Docker Desktop có thể dùng SQL Server Developer để phát triển, nhưng Developer không có quyền production.

### 9.1.1. Khởi chạy local

- Node 24; `npm ci`, sao chép `.env.local.example` thành `.env.local`, điền password chỉ dùng local và URL đã encode password.
- `docker compose --env-file .env.local -f compose.local.yml up -d db mailpit`; đợi DB healthy. SQL chỉ publish loopback `127.0.0.1:14333`, Mailpit SMTP 1025/UI 8025. Developer chỉ dùng local.
- Tạo database `memoha` trống một lần bằng SQL login local trước `npm run db:migrate`; runner không tạo database và không cần quyền server-level CREATE DATABASE ở production.
- `npm run test:db -- tests/db/migrations.test.ts` tạo/drop database `memoha_test_<uuid>` riêng; TEST_DATABASE_URL phải là loopback và login test cần CREATE DATABASE. Không trỏ test vào production.
- `npm run typecheck`, `npm run build`, `npm run dev`; trang chủ `/` hiện là landing công khai tại `http://localhost:3000`. Dùng đúng hostname `localhost` cho đăng ký local vì Better Auth kiểm tra Origin theo `BETTER_AUTH_URL`. T-SQL trong mỗi file migration là một batch, không chứa chỉ thị client `GO`.
- Local hiện dùng SA cho bootstrap/test; trước các luồng auth/CRM phải tạo và dùng các identity/pool tách quyền ở mục 5.4, không dùng cấu hình SA này cho beta.

### 9.2. Quy trình release

1. Build image từ lockfile; chạy kiểm tra CI và tạo artifact có version/digest.
2. Backup database trước migration có thay đổi cấu trúc quan trọng.
3. Chạy migration job một lần bằng app_migrator; runner lấy SQL application lock, ghi phiên bản/checksum và kết quả.
4. Chỉ cập nhật web/worker sau migration thành công; health check xác nhận app sẵn sàng.
5. Giữ một phiên bản image trước đó để rollback ứng dụng. Nếu migration destructive, dùng expand/contract qua ít nhất hai release; không tự rollback dữ liệu bằng script mù.
6. Theo dõi lỗi đăng nhập/email, backlog reminder, database size/disk, CPU/RAM, backup và health check sau release.

### 9.3. Giới hạn và đường nâng cấp

- SQL Server Express là phương án khởi đầu, không phải cam kết cuối cùng: giới hạn 10 GB/database, buffer pool 1.410 MB, tối đa 4 cores. Cảnh báo từ 70% dung lượng database và chuẩn bị kế hoạch chuyển edition/dịch vụ trước 80% hoặc khi p95/IO/backup vượt ngân sách vận hành.
- SQL Server Developer chỉ dùng development/test/demo; không chạy beta production.
- Khi cần HA, dung lượng lớn hơn hoặc backup/PITR được quản lý, đánh giá SQL Server edition/service phù hợp. Do dùng T-SQL và migration có version, không cần đổi schema authority khi chuyển nơi chạy.
- Single EC2 + Compose có điểm lỗi đơn và bảo trì downtime. Đây là đánh đổi chấp nhận được cho beta nhỏ nếu backup/restore đã diễn tập; không quảng bá SLA cao.

---

## 10. Hiệu năng và quan sát

- Mốc nghiệm thu lấy nguyên từ SRS: 20 phiên đồng thời, dữ liệu mẫu 50 hồ sơ / 500 notes / 200 events mỗi tài khoản; API p95 ≤ 800 ms, không tính OAuth/email; Dashboard LCP p75 ≤ 2,5 giây trên thiết bị/cấu hình kiểm thử đã ghi.
- Truy vấn Dashboard phải giới hạn số event/profile/notes và phân trang; dùng index theo user_id + thời gian, không N+1 query.
- Theo dõi p50/p95 endpoint, lỗi 4xx/5xx, thời gian SQL, pool saturation, job lag, số FAILED/UNKNOWN, CPU/RAM/disk, dung lượng SQL và kết quả backup.
- Quick Blur là che DOM/CSS ở client; nó không xóa nội dung khỏi bộ nhớ trình duyệt, devtools, screenshot, request hoặc server và không thay thế session/auth.
- Giao diện không dùng notification đỏ gây lo âu; trạng thái cần có text/icon, keyboard focus và tương phản đạt NFR-04.

---

## 11. Lộ trình triển khai theo phụ thuộc

1. **Cổng beta và môi trường:** chốt quy trình tuổi 16+/consent với tư vấn pháp lý; chọn EC2 x86-64 + SQL edition; domain, email provider, privacy/terms, retention, RPO/RTO.
2. **Nền dự án:** Next.js/Node version; CI/build image; Compose; secrets; TLS; SQL private network; migration runner và database identities.
3. **Schema & authorization:** 5 bảng Better Auth, consent/settings, tenant tables; composite FKs không multiple cascade paths; RLS và kiểm tra ownership ở API; kiểm tra account A không đọc/sửa dữ liệu B.
4. **Authentication:** Better Auth signup, tuổi 16+/consent gate, email verification, Google OAuth, password reset, Argon2id, rate limit và thu hồi phiên DB.
5. **Core CRM:** relative/tag, quick interaction, event/participants, timeline, solar/lunar conversion, dashboard warmth rule.
6. **Reminder:** occurrence generation, hàng đợi ReminderDeliveries duy nhất, email preference, retries, UNKNOWN policy và unsubscribe/manage preference.
7. **Gifts:** user gift lifecycle; admin catalog manual entry; URL allowlist; consent-aware match + TABOO exclusion; aggregate click redirect.
8. **Account lifecycle:** export JSON/CSV, deletion state and cascade, backup retention semantics.
9. **Pre-beta operations:** backup restore drill, cross-account authorization review, privacy/log review, responsive/accessibility, performance checks, legal gate completion.

---

## 12. Các quyết định/gate còn phải chốt trước public beta

| Gate | Nội dung phải hoàn tất | Vì sao chặn public beta |
|---|---|---|
| G-01 Tuổi và dữ liệu người khác | Luồng xác nhận tuổi 16+, nghĩa vụ với người dùng 16–17 tuổi và dữ liệu người thân có thể dưới 16 tuổi/nhạy cảm; bằng chứng và đồng ý theo từng mục đích cần chuyên gia pháp lý duyệt. Không xây luồng 13–15 trong beta. | SRS mở đăng ký 16+ nhưng vẫn lưu dữ liệu cá nhân người khác và có người dùng chưa đủ 18 tuổi. |
| G-02 Chính sách dữ liệu | Chốt retention bản chính/backup, xóa/export, log, subprocessors, email provider và luồng xuyên biên giới; công bố trong privacy/terms. | SRS yêu cầu minh bạch, rút đồng ý, export/delete và xác định xử lý trước beta. |
| G-03 SQL production | Xác nhận SQL Express chạy trên đúng EC2 x86-64/distro được hỗ trợ, edition/license, giới hạn dung lượng và phương án nâng cấp. | Không dùng Developer production; container platform/architecture cần tương thích hỗ trợ. |
| G-04 Email delivery | Xác minh domain/sender, production access, deliverability, rate limits, template, unsubscribe và xử lý trạng thái UNKNOWN. | SRS phụ thuộc email provider; exactly-once qua SMTP không thể bảo đảm khi phản hồi timeout không rõ kết quả. |
| G-05 Lịch âm/dương | Chọn/pin thư viện sau khi đối chiếu ngày Việt Nam, tháng nhuận, ngày 30 và fallback với golden dataset; kiểm chứng quy tắc 29/2 chuyển 28/2 trong năm thường đã chốt. | Sai ngày nhắc hoặc không có quy tắc cho ngày biên làm mất niềm tin vào tính năng cốt lõi. |
| G-06 Affiliate | Xác nhận account/chương trình affiliate được duyệt, allowlist host, disclosure và cách cập nhật link hỏng thủ công. | SRS yêu cầu disclosure và affiliate URL có phép; API Shopee không có trong MVP. |
| G-07 RLS/session context | Xác nhận SQL Server 2022 CU và trạng thái issue SESSION_CONTEXT/parallel plan; áp dụng mitigation được Microsoft khuyến nghị nếu còn phù hợp; kiểm tra cross-tenant sau khi reuse pooled connection. | Lỗi predicate/context có thể làm sai kết quả cô lập tài khoản; cần đóng rủi ro trước khi lưu dữ liệu beta thật. |
| G-08 Better Auth trên SQL Server | Kiểm thử Google OAuth thật, không tự link theo email, server chặn tạo user dưới 16 tuổi ở cả email/Google kể cả khi gọi thẳng API, URL email qua provider, không lưu OAuth token không cần thiết và DB grants chỉ giới hạn 5 bảng auth. | Spike cục bộ đã xác nhận schema, email signup/verification/reset/thu hồi phiên và tên Unicode; phần Google và tích hợp ứng dụng còn mở. |

### 12.1. Rủi ro đã biết

- Mật khẩu tối thiểu 6 ký tự thấp hơn khuyến nghị NIST cho password là yếu tố đơn; đây là quyết định sản phẩm của SRS. Giảm rủi ro bằng Argon2id, rate limit, xác minh email và theo dõi đăng nhập bất thường; cân nhắc tăng min length/MFA sau beta.
- RLS dùng SESSION_CONTEXT trên cùng runtime DB login không bảo vệ khỏi web runtime bị chiếm hoặc SQL injection đủ mạnh để tự đặt context. Cần parameterized query, ownership check, quyền DB tối thiểu, secrets riêng và kiểm thử liên tài khoản.
- SESSION_CONTEXT có issue đã được Microsoft ghi nhận trong một số tình huống parallel plan/pooled session; phải xác minh bản cập nhật và mitigation tại G-07 trước public beta.
- EC2 đơn có downtime khi host/volume lỗi; mục tiêu đề xuất RPO là 24 giờ nếu backup hằng ngày hoàn tất và cảnh báo lỗi hoạt động; chưa có HA.
- SQL Express có giới hạn storage/compute; phải theo dõi tăng trưởng và chuẩn bị nâng edition/dịch vụ trước khi chạm trần.
- Email SMTP/API có tình huống kết quả không xác định; việc không retry UNKNOWN giảm duplicate nhưng có thể bỏ lỡ một email. Cần chốt provider và tiêu chí sản phẩm tại G-04.

---

## 13. Truy vết yêu cầu SRS

| SRS | Thiết kế liên quan |
|---|---|
| FR-01, NFR-08 | Sections 2, 3, 4.3, 5.3, 6: Better Auth, AuthAccounts/AuthSessions/AuthVerifications, verify/reset token, thu hồi phiên DB, rate limit và cổng tuổi 16+. |
| FR-02–04, NFR-03 | Sections 4.3, 6, 8, 12: UserSettings/ConsentRecords, Quick Blur client-only, data lifecycle. |
| FR-05–07, NFR-01/06 | Sections 2, 4, 5, 6: Relatives/RelativeTags/InteractionNotes, ownership, quick-note transaction. |
| FR-08–13 | Sections 2, 4, 7: Events, Participants, lunar recurrence, ReminderDeliveries, worker. |
| FR-14–17 | Sections 2, 4, 6: UserGifts, CatalogGifts, consent-aware matching, mandatory taboo filter, aggregate click redirect. |
| NFR-02/07 | Sections 5, 8, 9: TLS, DB identities, secrets, backup/restore/delete. |
| NFR-04/05 | Sections 3, 10, 11: Tailwind responsive implementation, contrast and performance acceptance thresholds. |

---

## 14. Hiện trạng triển khai và xác minh local (01-11-2026)

Mục 1–13 gồm cả thiết kế đích; bảng dưới đây phân biệt code đang có, kết quả chạy hôm nay và kết quả lịch sử chưa chạy lại. SRS v3.7 và các gate ở mục 12 vẫn là chuẩn phạm vi/phát hành. Working tree có thay đổi chưa commit, vì vậy kết quả chỉ áp dụng cho checkout local hiện tại.

### 14.1. Các phần đã triển khai

| Khu vực | Hiện trạng |
|---|---|
| Nền ứng dụng | Next.js 16 App Router + TypeScript, landing công khai `/`, web chạy qua `npm run dev`; `compose.local.yml` chỉ khai báo SQL Server Developer và Mailpit, không có service web. Migration T-SQL có phiên bản và mã provision identity/quyền DB. |
| Tài khoản | Better Auth có luồng email/mật khẩu, xác minh email, quên/đặt lại mật khẩu, onboarding tuổi/đồng ý và phân quyền user/admin. Mật khẩu tối thiểu 6 ký tự. Local signup cần truy cập `http://localhost:3000` để Origin khớp cấu hình; Google OAuth thật và cổng tuổi cho Google chưa xác minh (G-08). Production signup mặc định đóng, chỉ mở khi `PUBLIC_SIGNUP_ENABLED=true`. |
| Dữ liệu cá nhân | Hồ sơ quan hệ, tag LIKE/TABOO, ghi chú tương tác, sự kiện/thành viên, lịch âm/dương, dashboard và timeline; truy vấn giới hạn theo chủ tài khoản, SQL RLS/context và kiểm tra quyền ứng dụng. |
| Nhắc lịch | Reminder delivery có trạng thái và worker. Test tích hợp SMTP → Mailpit từng đạt ở local; không đạt trong lần chạy 01-11 do Mailpit không kết nối được. |
| Quà tặng | Quà riêng tư theo tài khoản, danh mục nhập thủ công cho admin, gợi ý có xét consent và loại TABOO, redirect affiliate từ catalog active và đếm click tổng hợp. Chưa có catalog thật vì cần affiliate URL hợp lệ. |
| Quyền riêng tư | Quick Blur, lựa chọn consent, xuất JSON/CSV, yêu cầu xóa tài khoản và cơ chế retry purge đã có trong app. Quick Blur chỉ che giao diện client, không phải mã hóa dữ liệu. |
| Giao diện | Landing công khai tại `/`; app sau đăng nhập tại `/home`; màn hình user/admin theo hướng Editorial Garden, responsive, có reduced-motion và trạng thái Quick Blur được áp dụng khi render shell. |

### 14.2. Môi trường local và dữ liệu demo

- `compose.local.yml` cấu hình SQL Server 2022 Developer trên `127.0.0.1:14333`, Mailpit SMTP `127.0.0.1:1025` và UI `127.0.0.1:8025`. Ngày 01-11 Docker Engine không truy cập được từ shell, UI Mailpit không kết nối được; không khẳng định các container đang chạy. `/api/health` trả 200 `{"status":"ok"}` và route này thực hiện `SELECT 1` với cả auth/CRM DB đã cấu hình; kết quả đó không chứng minh trạng thái Compose hay Mailpit.
- Dev server hiện phục vụ tại `http://localhost:3000`. Dùng `npm run dev` cho HTTP local; địa chỉ `127.0.0.1:3000` đã bị Better Auth từ chối khi đăng ký vì Origin không khớp. Standalone production yêu cầu HTTPS theo cấu hình auth.
- Lần ghi nhận 29-10, tài khoản demo `user@example.test` có 4 hồ sơ quan hệ, 8 tag, 4 ghi chú, 3 sự kiện và 3 quà. Chưa đối chiếu lại số lượng/tình trạng tài khoản trên DB hiện tại; không dùng dữ liệu này ngoài local/test. Tài liệu không ghi mật khẩu hoặc secret.
- Danh mục quà admin chưa được seed vì chưa có affiliate URL thật; không tạo link giả để mô phỏng chuyển tiếp ra sàn.
- Compose local đọc secret từ `.env.local` qua `--env-file`; file này phải được giữ ngoài Git. Volume SQL cũ được giữ lại; volume mới được dùng do mật khẩu SA không tự đổi trên data directory đã khởi tạo.

### 14.3. Bằng chứng kiểm thử gần nhất

| Kiểm tra | Kết quả | Phạm vi / giới hạn |
|---|---|---|
| Build production | `npm run build` exit 0; bước `Generating static pages` hoàn tất 32/32 | Build của checkout local hiện tại; không phải bằng chứng deploy production. |
| TypeScript | `npm run typecheck` exit 0 | Chạy lại ngày 01-11 trên checkout hiện tại. |
| DB/unit/ops | `npm run test:db`: 103 PASS, 6 FAIL, exit 1 | 5 lỗi `ECONNREFUSED 127.0.0.1:8025` vì Mailpit vắng; 1 lỗi auth `UNAUTHORIZED` chưa phân lập nguyên nhân. Kết quả 109/109 PASS trước đây là lịch sử, không còn là kết quả hiện tại. |
| Playwright E2E | 2/2 PASS cho trang auth công khai (reset-link recovery, responsive/focus/reduced-motion) | Chạy với dev server hiện tại ở `localhost:3000`; chưa chạy lại toàn bộ E2E sau thay đổi và khi Mailpit vắng. Lịch sử 27/27 PASS không thay thế lần kiểm thử mới. |
| HTTP smoke | `/`, `/login`, `/signup`, `/forgot-password`, `/reset-password` và `/api/health` trả 200; tám route riêng tư/admin trả 307 tới `/login` khi chưa có phiên | Chỉ xác nhận rendering công khai, guard ẩn danh và kết nối auth/CRM DB qua health; chưa xác nhận chức năng sau đăng nhập hoặc dữ liệu thật. |
| UI responsive | E2E auth ở 360px và 1440px PASS | Chưa rà lại toàn bộ landing, màn user/admin ở 320/390/768/1440px trên checkout hiện tại. |
| Email và dữ liệu demo | Mailpit UI hiện không truy cập được; số lượng demo chưa kiểm tra lại | Không xác nhận email nhận được, trạng thái `SENT`, số bản ghi demo hoặc deliverability production trong lần này. |
| Beta gate | `npm run beta:check` exit 1, báo G-01…G-08 còn mở | Đây là chặn phát hành có chủ đích, không phải lỗi build. |

### 14.4. Việc còn mở trước beta

- Hoàn tất các gate G-01…G-08 tại mục 12; đặc biệt rà soát pháp lý/privacy cho beta 16+, xác minh production email, SQL edition/host, RLS `SESSION_CONTEXT`, lịch âm, affiliate và diễn tập backup/restore trên môi trường đích.
- Khôi phục Mailpit, phân lập lỗi auth `UNAUTHORIZED`, chạy lại `npm run test:db` đến khi PASS; sau đó chạy full Playwright E2E và rà trực quan các màn user/admin bằng dữ liệu demo. Build/typecheck đã PASS ngày 01-11.
- Cấu hình catalog bằng link affiliate hợp lệ, disclosure và allowlist; xác nhận privacy policy/terms, retention, contact và các subprocessors trước khi mở đăng ký công khai.
- Không xem trạng thái local khỏe mạnh, test Mailpit hoặc test pass là bằng chứng đã sẵn sàng vận hành public beta/AWS production.

## 15. Tài liệu tham chiếu

- [Memoha SRS v3.7](./MEMOHA-SRS-V3.7.md)
- [Next.js Support Policy](https://nextjs.org/support-policy) — Next.js 16 Active LTS tại thời điểm lập tài liệu.
- [Next.js Installation Requirements](https://nextjs.org/docs/app/getting-started/installation)
- [Node.js Releases](https://nodejs.org/en/about/previous-releases) — production nên dùng Active/Maintenance LTS; Node 24 là LTS tại thời điểm lập tài liệu.
- [Better Auth MS SQL adapter](https://better-auth.com/docs/adapters/mssql) — dùng Kysely MS SQL dialect; migration được sinh để rà soát nhưng chỉ T-SQL versioned migration được áp dụng production.
- [Better Auth options](https://better-auth.com/docs/reference/options) — cấu hình mật khẩu, reset, phiên và chặn implicit account linking.
- [Better Auth rate limit](https://better-auth.com/docs/concepts/rate-limit) — lưu giới hạn theo nguồn request trong database.
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html)
- [Microsoft SQL Server 2022 editions and features on Linux](https://learn.microsoft.com/en-us/sql/linux/sql-server-linux-editions-and-components-2022?view=sql-server-ver17)
- [Microsoft SQL Server licensing on Linux](https://learn.microsoft.com/en-us/troubleshoot/sql/linux/choosing-licensing-model-using-mssql-conf) — Developer không có quyền production; Express miễn phí.
- [Microsoft: Schedule and automate SQL Server Express backups](https://learn.microsoft.com/en-us/troubleshoot/sql/admin/schedule-automate-backup-database) — Express không có SQL Server Agent.
- [Microsoft SQL Server Linux container deployment](https://learn.microsoft.com/en-us/sql/linux/containers/deploy?view=sql-server-linux-ver15)
- [Microsoft SQL Server support policy](https://learn.microsoft.com/en-us/troubleshoot/sql/database-engine/install/windows/support-policy-sql-server)
- [Microsoft SESSION_CONTEXT](https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-set-session-context-transact-sql?view=sql-server-ver17)
- [Microsoft SESSION_CONTEXT function — known issues and mitigation](https://learn.microsoft.com/en-us/sql/t-sql/functions/session-context-transact-sql?view=azuresqldb-current)
- [Microsoft Row-Level Security](https://learn.microsoft.com/en-us/sql/relational-databases/security/row-level-security?view=sql-server-ver17)
- [node-mssql](https://github.com/tediousjs/node-mssql) — connection pool/transaction API.
- [Docker Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets)
- [Vietnam Personal Data Protection Law 91/2025/QH15](https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroup=) and [Decree 356/2025/NĐ-CP](https://vanban.chinhphu.vn/?classid=1&docid=216387&pageid=27160) — legal sources to review with qualified counsel; this TDD is not a legal opinion.
