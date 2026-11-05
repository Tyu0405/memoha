# ARCH-EVENTS-GIFTS — Liên kết Sự kiện và Quà tặng

- **Ticket:** EVT-05 / EVT-05-SA — `tasks/TASK-EVENTS-GIFTS-IMPLEMENT.md`
- **Căn cứ nghiệp vụ:** `docs/specs/SPEC-EVENTS-GIFTS.md` v1.0, nhất là BR-EVT-01..05, AC-05.1..05.4, AC-06.1..06.3, AC-07.1..07.4, AC-08 và AC-10.
- **Căn cứ UI:** `docs/design/DESIGN-EVENTS-GIFTS.md` v1.0.
- **Hiện trạng QA:** `tests/qa/REPORT-EVENTS-NAV-GIFTS.md` (10 PASS / 6 FAIL; EVT-API-01, EVT-LINK-01 và EVT-UI-02 đang FAIL).
- **Trạng thái:** contract kiến trúc để triển khai EVT-05; chỉ áp dụng baseline đã ghi trong spec/design cho EVT-DECISION-01..03, không mở rộng các baseline.

## 1. Phạm vi và quyết định kiến trúc

Dùng mô hình hiện có: một `SchedulesEvents` có nhiều `UserGifts`; mỗi `UserGifts` có không quá một `event_id`, và người nhận (`relative_id`) phải là participant của event được liên kết. Nguồn dữ liệu sự kiện, quà, participant, reminder và completion vẫn là các bảng hiện hữu. Không thêm bảng liên kết, dịch vụ hay cache.

Quà trước migration giữ `event_id = NULL`; không suy diễn liên kết từ `target_occasion`, tên người nhận, loại dịp hoặc thời gian. Gỡ quà và xóa event chỉ tháo liên kết; không xóa row quà. Event card chỉ render quà truy vấn theo `event_id` chính xác.

Ba baseline áp dụng đúng như tài liệu đầu vào: DECISION-01 là modal danh mục tĩnh 5 loại; DECISION-02 là bộ lọc khoảng thời gian; DECISION-03 là gỡ liên kết trực tiếp trên event card. Không triển khai CRUD loại event, lọc trạng thái hoàn thành hay luồng gỡ thay thế.

## 2. Đối chiếu code hiện tại

- `migrations/V004__events.sql`: `SchedulesEvents` có unique `(user_id,event_id)`; `EventParticipants` có FK tenant tới event và relative, PK `(event_id,relative_id)`. `EventCompletions` cascade theo event. `InteractionNotes.event_id` dùng `ON DELETE SET NULL`.
- `migrations/V009__gifts_catalog.sql`: `UserGifts` có `user_id`, `relative_id`, snapshot tên quà và trạng thái `IDEA | ORDERED | READY | GIVEN`; chưa có `event_id`. Có FK `(user_id,relative_id)` và RLS filter/block predicates trên `user_id`.
- `src/features/events/repository.ts`: `listEvents` lấy events/participants bằng một JOIN; `getEvent` hiện lấy event rồi participants trong query riêng. Các API event chạy trong `requireUser` + `withUserContext`.
- `src/features/gifts/repository.ts`: `saveGift` chỉ nhận `relativeId`, tên/catalog, dịp và URL; `GET /api/gifts` chỉ lấy toàn bộ quà của user; `PATCH /api/gifts/{id}` chỉ đổi status/givenAt/reactionNote. `eventId` hiện bị reject như field lạ.
- `src/app/api/events/[id]/route.ts` hiện chỉ có GET, chưa có DELETE. `POST /api/events` và routes events hiện hữu giữ nguyên hành vi tạo, nhắc lịch và hoàn thành.
- QA report đã xác nhận các lỗi có nguyên nhân ở schema/API thật: POST gift với `eventId` bị 400, DB chưa có cột, event cards thiếu gifts; query `/gifts?eventId=...` chưa lọc danh sách theo event. QA cũng ghi nhận RLS tenant hiện bật và user A/B được tách trong các luồng đã chạy.

## 3. Migration cộng dồn đề xuất

Tạo `migrations/V012__event_gift_links.sql` sau V011. Không sửa V004/V009, không đổi hoặc backfill các dữ liệu nghiệp vụ cũ.

```sql
ALTER TABLE dbo.UserGifts ADD event_id uniqueidentifier NULL;

-- Cho FK dưới đây xác nhận cùng tenant, event và đúng participant.
ALTER TABLE dbo.EventParticipants
  ADD CONSTRAINT UQ_EventParticipants_User_Event_Relative
  UNIQUE (user_id, event_id, relative_id);

ALTER TABLE dbo.UserGifts
  ADD CONSTRAINT FK_UserGifts_EventParticipant
  FOREIGN KEY (user_id, event_id, relative_id)
  REFERENCES dbo.EventParticipants (user_id, event_id, relative_id);

CREATE INDEX IX_UserGifts_user_event_created
  ON dbo.UserGifts (user_id, event_id, created_at DESC, gift_id DESC)
  INCLUDE (relative_id, catalog_item_id, gift_name_snapshot, gift_status, target_occasion, given_at);
```

`event_id` nullable bảo toàn mọi quà cũ. FK composite làm hai việc khi `event_id` khác NULL: event/participant phải tồn tại, và recipient phải là participant; `user_id` trong FK chặn liên kết chéo tenant. Khi `event_id` NULL, FK không ràng buộc quà độc lập; FK relative hiện hữu vẫn bảo vệ owner. `event_id` là `uniqueidentifier`, nên so khớp UUID không phụ thuộc chữ hoa/thường. Index phục vụ lọc event theo tenant và thứ tự hiện tại của gift list; điều chỉnh INCLUDE chỉ theo query plan/đo thực tế.

V012 cũng cần bổ sung `event_id` vào RLS policy hiện có? Không: predicate hiện hành là `dbo.TenantAccess(user_id)`; cột ownership vẫn có mặt và FK ngăn mismatch. Giữ nguyên security policy/grants của `UserGifts`; runtime tiếp tục chỉ truy cập qua `withUserContext` và tenant context server-side.

### Xóa event không mất quà

Không đặt `ON DELETE CASCADE` trên FK gift. Không dùng `ON DELETE SET NULL` trên composite `(user_id,event_id,relative_id)`: SQL Server sẽ phải null hóa cả khóa `user_id`/`relative_id`, vốn NOT NULL và mang ý nghĩa nghiệp vụ. Xóa event là một transaction ở API:

1. Chọn event với `user_id=@authenticatedUserId AND event_id=@eventId` và khóa hàng (UPDLOCK/HOLDLOCK); nếu không thấy, trả 404.
2. `UPDATE UserGifts SET event_id=NULL, updated_at=SYSUTCDATETIME() WHERE user_id=@userId AND event_id=@eventId`.
3. Xóa `SchedulesEvents` theo cùng user/event; rollback toàn transaction nếu xóa thất bại.

EventParticipants/EventCompletions/reminder rows tuân theo FK và lifecycle hiện hữu; InteractionNotes giữ hành vi SET NULL. Việc gỡ quà riêng lẻ cập nhật đúng một UserGift về `event_id=NULL`, giữ recipient, trạng thái, snapshot, dịp, URL và ghi chú. Cả hai thao tác cập nhật `updated_at`.

## 4. Hợp đồng API

Mọi route yêu cầu session `requireUser`; mọi câu lệnh tenant-data chạy bên trong `withUserContext(user.userId, ...)`. User ID không nhận từ body/query. Không tìm thấy hoặc không sở hữu event/gift đều trả 404 để không tiết lộ tài nguyên tenant khác.

### `GET /api/events`

Trả `{ "events": Event[] }`; mỗi Event giữ nguyên trường hiện tại và thêm `gifts: GiftSummary[]` (luôn là mảng, rỗng nếu không có liên kết). `GiftSummary` gồm `giftId`, `relativeId`, `relativeName`, `giftNameSnapshot`, `targetOccasion`, `status`, `givenAt`. Không trả gift nào có `event_id IS NULL` hay liên kết tới event khác.

Đọc theo batch: query hiện tại events/participants và một query gifts cho toàn bộ eventId (hoặc một JOIN được gom nhóm, không phát sinh query theo từng event). Số query dữ liệu tối đa không tăng theo số event; giữ transaction tenant hiện tại. Không N+1.

### `GET /api/gifts?eventId={uuid}`

Không có `eventId`: tương thích response hiện tại `{ "items": Gift[] }` và trả toàn bộ gift của user. Có `eventId`: xác thực cú pháp UUID, xác nhận event thuộc user trong transaction, rồi lọc SQL bằng cả `user_id=@userId AND event_id=@eventId`; chỉ trả gift đã gắn với event đó. Không filter client-side sau khi tải toàn bộ danh sách. Mỗi Gift response thêm `eventId: string | null`; giá trị của quà cũ là null.

URL Home → Gifts chỉ truyền ID opaque: `/gifts?eventId={eventId}`; chỉ thêm `relativeId` khi event có đúng một participant. Nếu có nhiều participants, không chọn người đầu tiên. `relativeId` prefill phải được đối chiếu với participant list server-side. Query params không được chứa tên, dịp, recipient PII hay payload tự do.

### `POST /api/gifts` — tạo quà có thể gắn event

Request JSON:

```json
{
  "relativeId": "uuid",
  "giftName": "string",
  "catalogItemId": "uuid|null",
  "targetOccasion": "string|null",
  "directProductUrl": "string|null",
  "eventId": "uuid|null"
}
```

Giữ nguyên các validation/quy tắc hiện tại của gift; `eventId` là optional để client cũ tương thích, tương đương null. Nếu khác null, trong cùng transaction xác nhận event thuộc user, còn active theo semantics danh sách event hiện tại, và `relativeId` là participant của event. Tạo gift và lưu `event_id` atomic. Thành công `201` + Gift object đầy đủ gồm `eventId`.

### `PATCH /api/gifts/{giftId}` — cập nhật trạng thái và liên kết

Mở rộng route hiện tại để nhận thêm `eventId` (optional; phân biệt absent = không đổi, null = unlink, UUID = attach/move). Các field hiện có `status`, `givenAt`, `reactionNote` tiếp tục hoạt động. Trong một transaction, đọc gift theo `(user_id,gift_id)`, xác thực event/participant trước khi update; nếu gift chuyển giữa event, chỉ cập nhật event_id sau khi các check qua. Recipient không thay đổi qua contract này; nếu cần đổi recipient thì chỉ được làm cùng quy tắc liên kết/participant và phải là thay đổi API riêng được BA chốt. Response trả Gift mới. Attach gift đã có vào event khác là thao tác chuyển liên kết, không tạo bản sao.

### `DELETE /api/events/{eventId}` — xóa event

Bổ sung DELETE trên route event hiện có. Thực hiện transaction “unhook gifts rồi delete event” như mục 3. Thành công `204 No Content`. Gift trở thành độc lập và vẫn hiện trong `/api/gifts` chung; event biến mất khỏi danh sách. Không có API hoặc nhánh cascade nào xóa gift cùng event.

### Lỗi chuẩn

| HTTP | Mã | Dùng khi |
|---|---|---|
| 400 | `INVALID_REQUEST` | JSON/schema/status/UUID sai hoặc eventId không hợp lệ |
| 400 | `RECIPIENT_NOT_EVENT_PARTICIPANT` | Recipient không tham gia event (bao gồm attach/move) |
| 401 | `UNAUTHENTICATED` | Chưa đăng nhập |
| 404 | `EVENT_NOT_FOUND` / `GIFT_NOT_FOUND` | Không tồn tại hoặc không thuộc user hiện tại |
| 409 | `GIFT_LINK_CONFLICT` | Xung đột FK/đồng thời còn lại sau validation; không đổi dữ liệu |
| 500 | `INTERNAL_ERROR` | Lỗi không dự kiến; log server không ghi PII/token |

Body lỗi thống nhất `{ "code": "...", "message": "..." }`; message recipient cho AC-05.4 là “Người nhận quà phải là người tham gia sự kiện này.” Hiện trạng API đa phần chỉ trả `{message}`; Developer có thể thêm `code` mà vẫn giữ message để tương thích clients cũ.

## 5. Bất biến và xử lý đồng thời

- Chỉ một FK event trên một gift; update `event_id` là move, không insert phụ trợ.
- Recipient/event validation phải dùng cùng transaction và được enforced lần cuối bằng FK composite, tránh race khi participant/event bị xóa đồng thời.
- Khi event bị xóa song song với attach, khóa event/participant nhất quán; nếu FK thắng race thì toàn transaction rollback, không tạo gift gắn mồ côi.
- Khi participant bị bỏ khỏi event, FK hiện hành không cho phép participant row bị xóa nếu có gift gắn với cặp đó. Trước khi xóa/cập nhật participant, transaction phải từ chối 409 hoặc người dùng cần gỡ/chuyển gift trước. Scope hiện tại không xác định UI/luồng tự động chuyển quà, vì vậy không cascade hay tự sửa recipient.
- Event không có participant thì không thể gắn quà, theo điều kiện recipient phải thuộc tập participants.
- Quà cũ và gift độc lập luôn `event_id=NULL`; không heuristic/backfill.
- Quick Blur là bảo vệ hiển thị phía UI, không thay thế authorization/RLS.

## 6. Hiệu năng và vận hành

Tải event list bằng query set-based events/participants hiện hữu cộng tối đa một set-based query quà, hoặc JOIN/group một lượt; tránh một `getGift` cho từng event. `/api/gifts?eventId` dùng index `(user_id,event_id,...)`, chỉ đọc đúng scope ở SQL. Không thêm cache, materialized view hay service mới. Giữ endpoint event pagination/sort hiện tại; nếu dữ liệu tăng, đo trước khi thêm phân trang.

Project `task_plan.md` ghi nhận local p95 Events 551 ms tại 20 session/100 request mẫu trước thay đổi quà (không phải SLA và không bảo đảm hiệu năng mới). Sau triển khai, QA cần đo lại luồng `/events` và `/gifts?eventId` bằng fixtures nhiều event/participant/gift; acceptance của SA là số query không tăng tuyến tính theo event count và không có full cross-tenant scan theo plan. Migration thêm nullable column, unique key hỗ trợ FK và index; dữ liệu hiện hữu không backfill. PK `(event_id,relative_id)` hiện tại đã ngăn duplicate cùng cặp nên triple unique không tạo thêm trường hợp trùng; migration vẫn cần đo thời gian khóa/lập index trên DB đích vì chưa có kích thước production.

## 7. Bảo toàn luồng hiện có

- Không đổi recurrence/calendar calculation, POST create event, participant semantics, reminder planner/email settings hoặc `POST /api/events/{id}/complete`.
- Event deletion vẫn phải dùng transaction và cascade hiện có cho participant/completion/reminder lifecycle; chỉ gift được tháo liên kết trước khi xóa.
- Không đổi gift catalog, recommendation, trạng thái `IDEA/ORDERED/READY/GIVEN`, target occasion hoặc account export/delete contract. Cập nhật export account để serialize trường mới `eventId` nếu export hiện serialize các cột UserGifts tường minh; xác nhận khi triển khai để không mất dữ liệu khi export.
- Không thêm loại event tùy biến, lọc lịch sử completion, gợi ý/quy tắc tự gắn hoặc tự chọn participant.

## 8. Chứng cứ và rủi ro còn lại

Đã đối chiếu tĩnh `V004__events.sql`, `V009__gifts_catalog.sql`, `V002__identity_and_rls.sql`, `src/features/events/{types,repository,validation}.ts`, `src/features/gifts/{types,repository}.ts`, routes `/api/events`, `/api/events/[id]`, `/api/gifts`, `/api/gifts/[id]`, ticket, spec, design và QA report. QA report xác nhận tenant A/B isolation trên fixture đã chạy nhưng hiện chưa có liên kết event-gift trong schema/API thật. Không chạy test hay truy cập DB/runtime trong lượt kiến trúc này.

Rủi ro/chốt triển khai:
1. Spec v1.0 còn gắn nhãn DECISION-01..03 là `[PENDING PO REVIEW]`, trong khi ticket EVT-05-SA yêu cầu dùng baseline ghi tại spec/design; contract này khóa kỹ thuật theo baseline đó và không mở rộng lựa chọn. Đây là lệch trạng thái tài liệu nguồn cần PM đồng bộ, không làm thay đổi contract kỹ thuật.
2. QA report nói V011 đã áp dụng; migration kế tiếp dự kiến V012, phải xác minh migration ledger/runtime ngay trước khi chạy để tránh lệch thứ tự ở môi trường khác.
3. Cần đo migration/index duration trên DB mục tiêu; chưa có số lượng dữ liệu production.
4. API event detail đang dùng query riêng cho participants; event list cần được tối ưu set-based khi thêm gifts, tránh lặp pattern N+1.
5. Participant removal semantics với gift đang gắn không được đặc tả sản phẩm. Thiết kế bảo toàn dữ liệu bằng cách chặn conflict 409; nếu muốn tự unlink hoặc đổi recipient, cần BA/PO bổ sung rule trước khi thay đổi.

**Kết luận:** migration nullable + composite FK participant/tenant, giữ RLS hiện có, API GET/POST/PATCH và DELETE transaction tạo liên kết thật mà không làm mất quà. Contract bảo đảm Home `eventId` lọc đúng SQL-side, quà cũ tiếp tục độc lập, và không chọn participant đầu tiên cho event nhiều người.