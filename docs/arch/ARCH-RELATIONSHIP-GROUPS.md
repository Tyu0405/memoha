# ARCH-RELATIONSHIP-GROUPS — RELGRP-03

**Trạng thái:** contract kỹ thuật đã chốt theo GRP-DECISION-01..03 của PO, `SPEC-RELATIONSHIP-GROUPS.md` v1.4 (24 AC) và `DESIGN-RELATIONSHIP-GROUPS.md`. Canonical `systemCode` là `FAMILY | ROMANTIC | CLOSE_FRIEND | ACQUAINTANCE`; API, database và client phải dùng thống nhất bộ mã này.

## Rà soát hệ thống và ranh giới thay đổi

`Relatives.relationship_group` hiện là `nvarchar(64)` với CHECK 4 tên và index `(user_id,relationship_group)` (`migrations/V003__relationships.sql`). `RelationshipGroup`/validator và form/filter trong `src/features/relationships/**`, `src/app/(app)/relationships/**` cũng khóa 4 tên. GET/POST `/api/relatives` hiện nhận/trả chuỗi nhóm; các caller khác gồm dashboard, `/events/new`, `/gifts`, `/gift-ideas`. Catalog admin dùng `CatalogGiftGroups.relationship_group nvarchar(32)` và CHECK 4 tên riêng (`V009`), **không phải nhóm cá nhân**. `shouldSuggestWarmth` so sánh trực tiếp tên `Bạn thân`; gift recommendation so sánh tên nhóm với catalog. Nếu chỉ mở CHECK và type union, rename sẽ làm lệch nghiệp vụ và không đảm bảo tenant.

Giữ Next.js + SQL Server, thêm đúng một bảng nhóm sở hữu theo user, tham chiếu ID ổn định từ relative. Không thêm bảng catalog per-user, giữ rule gợi ý đã chốt tại GRP-DECISION-03. Trang `/relationships` dùng GET relatives hiện có + GET groups mới; chi tiết lấy `RelativeTags`, `lastContactAt` hiện có, giữ `/relationships/{id}` làm deep link. Tìm tên/biệt danh trên dữ liệu user đã tải bằng so sánh tiếng Việt không dấu; nếu dữ liệu lớn mới đo và chuyển tìm kiếm về server. Privacy Shield che tên, nickname, avatar, ghi chú, ngày sinh, sở thích; tên nhóm giữ rõ theo design nhưng API vẫn private theo tenant.

## Model và migration bảo toàn dữ liệu

**Model đề xuất:** `RelationshipGroups(group_id uniqueidentifier PK, user_id varchar(36) NOT NULL, name nvarchar(64) COLLATE Latin1_General_100_CI_AS NOT NULL, system_code varchar(32) NULL, created_at datetime2(3), updated_at datetime2(3))`. `system_code` chỉ có `FAMILY | ROMANTIC | CLOSE_FRIEND | ACQUAINTANCE`, gắn với bốn nhóm gốc; ID và code không đổi khi rename. Nhóm tự tạo có `system_code=NULL`. `isSystemDefault` trong API = `system_code != null`, không cần cột bit thứ hai. FK user → `dbo.[user](id)`; unique `(user_id,group_id)` cho FK tenant-safe và unique `(user_id,name)` theo CI_AS để chặn trùng khác chữ hoa/thường; CHECK tên trim khác rỗng và dài ≤64, CHECK code enum, filtered unique `(user_id,system_code)` WHERE code IS NOT NULL. Tên người dùng có thể chứa dấu và khoảng trắng nội bộ; API trim hai đầu trước khi kiểm và ghi.

DDL mục tiêu cho bảng mới (migration thực tế thêm RLS/seed/backfill theo thứ tự dưới):

```sql
CREATE TABLE dbo.RelationshipGroups (
  group_id uniqueidentifier NOT NULL CONSTRAINT PK_RelationshipGroups PRIMARY KEY DEFAULT NEWID(),
  user_id varchar(36) NOT NULL,
  name nvarchar(64) COLLATE Latin1_General_100_CI_AS NOT NULL,
  system_code varchar(32) NULL,
  created_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_RelationshipGroups_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id),
  CONSTRAINT UQ_RelationshipGroups_User_Group UNIQUE (user_id, group_id),
  CONSTRAINT UQ_RelationshipGroups_User_Name UNIQUE (user_id, name),
  CONSTRAINT CK_RelationshipGroups_Name CHECK (LEN(TRIM(name)) BETWEEN 1 AND 64),
  CONSTRAINT CK_RelationshipGroups_Code CHECK
    (system_code IS NULL OR system_code IN ('FAMILY','ROMANTIC','CLOSE_FRIEND','ACQUAINTANCE'))
);
CREATE UNIQUE INDEX UX_RelationshipGroups_User_Code
  ON dbo.RelationshipGroups(user_id, system_code) WHERE system_code IS NOT NULL;
```

`Relatives` thêm `group_id uniqueidentifier NULL` để backfill, giữ `relationship_group` cũ trong giai đoạn chuyển tiếp. Migration owner seed đúng 4 row cho **mỗi user hiện có** bằng `dbo.[user]` (có user không có relative), map 4 tên cũ sang `group_id` cùng user; assert không có relative unmapped, số relative và từng `(user_id,relative_id)` bất biến. Sau khi code đọc/ghi group ID và tests/seed được đổi, đặt `group_id NOT NULL`, thêm FK `(user_id,group_id)` → `RelationshipGroups(user_id,group_id)` (NO ACTION), thay index cũ bằng `(user_id,group_id)`, drop `CK_Relatives_group` và cột `relationship_group`. Đây là cutover có kiểm chứng, không để hai nguồn tên song song lâu dài. Không sửa migration V003/V009 đã chạy. Tên cũ được giữ nguyên trong group seed; quà, sự kiện, notes vẫn trỏ relative ID nên không di chuyển dữ liệu.

Onboarding tạo bốn nhóm trong transaction khởi tạo tài khoản, idempotent theo `(user_id,system_code)`. Nhóm gốc bị xóa khi rỗng không được tạo lại khi đăng nhập, retry onboarding hoặc GET groups. Seed chỉ chạy lúc khởi tạo user lần đầu; không có cơ chế reconcile nhóm đã xóa. Nếu user không còn nhóm, UI yêu cầu tạo nhóm trước khi thêm relative.

**RLS:** thêm FILTER, AFTER INSERT và AFTER UPDATE BLOCK `dbo.TenantAccess(user_id)` vào `TenantPolicy` cho `RelationshipGroups`, GRANT SELECT/INSERT/UPDATE/DELETE chỉ cho `memoha_runtime`, DENY cho `memoha_auth`/worker/catalog`. API dùng `requireUser` + `withUserContext`; mọi SELECT/UPDATE/DELETE lọc `user_id=@userId`, mọi group ID đầu vào kiểm sở hữu. FK composite ngăn gán group khác tenant ngay cả khi application lỗi. Không cascade từ group sang relatives. Theo GRP-DECISION-01, xóa mọi nhóm đang có relative trả `409 GROUP_IN_USE`; không xóa hoặc chuyển hồ sơ như tác dụng phụ. Nhóm gốc và nhóm tự tạo đều xóa được khi rỗng (GRP-DECISION-02).

**Trình tự triển khai:** migration thêm bảng + RLS + seed + backfill; deploy repository/API/UI chuyển sang ID; kiểm số row, tất cả group ID hợp lệ, 4 group code/user; sau đó migration NOT NULL/FK/drop chuỗi cũ. Vì deploy lẫn phiên bản có thể gặp schema giữa chừng, cần dừng ghi hoặc cutover cùng release; không chạy app cũ sau khi drop cột. Rollback trước drop chỉ gỡ bảng/cột mới sau khi kiểm không có nhóm mới; sau drop, rollback bằng backup/snapshot, không đoán lại tên nhóm đã rename.

## API contract đề xuất (chưa thi công)

Tất cả ID là UUID string; ngày API theo ISO 8601; lỗi `{ "message": string, "code"?: string }`. `401` thiếu phiên, `403` role/trạng thái không hợp lệ, `404` ID không tồn tại hoặc khác user, `400` payload sai, `409 GROUP_NAME_EXISTS | GROUP_IN_USE | DEFAULT_GROUP_PROTECTED`. Không phân biệt 404 cross-user để tránh lộ tài nguyên.

| Route | Request | Response thành công | Ghi chú |
|---|---|---|---|
| `GET /api/relationship-groups` | không query | `200 {"items": [{"groupId":"uuid","name":"Gia đình","systemCode":"FAMILY","isSystemDefault":true,"relativesCount":2}]}` | chỉ nhóm của actor; count từ `Relatives` theo `(user_id,group_id)`, kể cả 0; sort nhóm gốc theo code cố định rồi tên |
| `POST /api/relationship-groups` | `{"name":"Thầy cô"}` | `201` một group, `systemCode:null`, count 0 | trim, 1..64 ký tự, trùng CI_AS → 409; bỏ field thừa |
| `PATCH /api/relationship-groups/{groupId}` | `{"name":"Tri kỷ"}` | `200` group đã đổi tên | group ID giữ nguyên, relatives đổi nhãn qua JOIN; không update hàng loạt relative |
| `DELETE /api/relationship-groups/{groupId}` | không body | `204` | mọi nhóm, gồm nhóm gốc, được xóa nếu rỗng; kiểm + delete cùng transaction, FK NO ACTION chặn race; nhóm đang dùng trả `409 GROUP_IN_USE` |
| `GET /api/relatives?groupId={uuid}` | groupId tùy chọn | `{items: Relative[]}` | thay query `group=<name>` hiện có; ID khác user → 404, không trả list trống giả |
| `POST/PATCH /api/relatives[/{id}]` | `groupId: "uuid"` thay `relationshipGroup` | `Relative` | validate group thuộc actor; response có `groupId` và `relationshipGroup` là tên JOIN để caller hiển thị giai đoạn cutover; bỏ `relationshipGroup` input sau khi caller đã đổi |

`Relative.groupId` là khóa; `Relative.relationshipGroup` là tên hiển thị từ JOIN, không nhận để ghi. `RelationshipGroup` chỉ dùng làm type hiển thị string, không còn union 4 nhãn. Duy trì `relationshipGroup` output cho dashboard/events/gifts/gift-ideas và export nếu cần; không dùng tên làm định danh. PATCH rename giữ nguyên groupId và systemCode. DELETE cho phép xóa nhóm gốc hoặc nhóm tự tạo khi rỗng; nếu còn relative, trả `409 GROUP_IN_USE` và không đổi dữ liệu relative.

## Quyết định PO đã chốt

| Mã | Quyết định PO đã chốt | Hệ quả/rủi ro triển khai |
|---|---|---|
| GRP-DECISION-01 | Chặn xóa group còn relative (`409 GROUP_IN_USE`), yêu cầu user chuyển từng hồ sơ trước | Chuyển hàng loạt cần UI, transaction và quy tắc audit; không được cascade xóa relative |
| GRP-DECISION-02 | Cả bốn group gốc được rename và xóa khi rỗng; không tái seed sau khi đã xóa | Xóa CLOSE_FRIEND đồng nghĩa không còn Warmth cho nhóm đó; account không tự phục hồi nhóm |
| GRP-DECISION-03 | Gợi ý quà chung cho group mới, Warmth chỉ cho `systemCode=CLOSE_FRIEND` | Nhóm custom không có systemCode, dùng catalog quà chung và không đủ điều kiện Warmth; không suy loại quan hệ từ tên. |

`shouldSuggestWarmth` dùng `systemCode = CLOSE_FRIEND`, không dùng tên hiển thị; rename giữ code, xóa nhóm gốc rỗng loại bỏ hẳn điều kiện Warmth đó. `CatalogGiftGroups` là taxonomy toàn cục, không FK tới nhóm cá nhân. Bốn nhóm gốc giữ mapping taxonomy hiện có theo mã canonical; nhóm custom (`systemCode=NULL`) nhận gợi ý chung từ catalog không gán nhóm (`relationship_group IS NULL`), vẫn áp dụng sở thích/kiêng kỵ và consent. Không suy ra loại nền tảng từ tên nhóm.

## Các điểm tích hợp bắt buộc

- **Account export/delete:** thêm `relationshipGroups` vào `exportTables` và query JSON/CSV, thêm `group_id` và tên hiển thị vào relatives export; giữ giới hạn 10.000 row và chống CSV formula injection. `dbo.RequestAndDeleteAccount` trong V010 hiện xóa `Relatives` rồi `user`: bổ sung xóa `RelationshipGroups` **sau Relatives, trước user**; nếu bỏ sót, FK group→user làm account deletion trả `PENDING`. Test xóa/export phải kiểm cross-user và group rename.
- **HOME-04:** event participants và UserGifts vẫn tham chiếu relative ID; FK quà–event đã thiết kế trong `ARCH-HOME-REDESIGN.md` độc lập group. Không đổi event/gift ID khi chuyển group; badge/nudge dùng `eventId`, không dùng tên nhóm. Dashboard Warmth đọc system code qua JOIN. `/events/new` prefill relative theo ID, không thay bằng group ID.
- **Tests/seed/callers:** update `tests/db/relationships.test.ts` (custom group hợp lệ, rename/delete/race/cross-user), migration test teardown để drop group sau Relatives, account export/delete, recommendations, warmth, e2e relationships/a11y/quick-blur và `tests/perf/seed.ts`; mọi insert raw `Relatives` phải cấp `group_id` đúng user. Sửa form/filter trên `/relationships` và chi tiết, dropdown nhóm ở các form khác, dashboard/gift-ideas, test fixture dùng bốn tên cũ. Kiểm tên Unicode/trùng case, 64 ký tự, nhóm đang dùng, user mới/chưa có relative, và không mất relative sau migration.

**Rủi ro còn lại:** migration cần giữ nguyên từng relative và gán đúng user/group; onboarding phải chạy seed đúng một lần; account deletion phải xóa groups sau relatives; catalog taxonomy và mapping bốn mã phải được cập nhật đồng bộ khi triển khai. Chưa chạy migration/runtime.

**Bằng chứng:** đối chiếu tĩnh migration V003/V009/V010, types/repository relationships, Warmth, recommendation, export và API relatives; `SPEC-RELATIONSHIP-GROUPS.md` v1.4, GRP-DECISION-01..03 trong ticket và thiết kế UI/UX. Contract đã chốt; implementation và QA là các bước tiếp theo.
