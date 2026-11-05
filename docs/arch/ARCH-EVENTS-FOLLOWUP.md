# ARCH-EVENTS-FOLLOWUP.md — EVT-07: loại dịp khởi tạo theo user và luồng tạo sự kiện

**Trạng thái:** Contract kỹ thuật cho `SPEC-EVENTS-FOLLOWUP.md` v1.0 (26 AC), `DESIGN-EVENTS-FOLLOWUP.md` v1.0 và `TASK-EVENTS-FOLLOWUP.md`. Tài liệu này áp dụng các quyết định PO trong spec: 5 loại ban đầu là gợi ý riêng từng tài khoản và có thể sửa/xóa; xóa loại đang được sự kiện dùng bị chặn; không remap; user được xóa hết loại và phải tự tạo loại mới để tiếp tục tạo sự kiện. Không mở rộng nghiệp vụ ngoài spec.

## 1. Quyết định kiến trúc

- Dùng `dbo.UserEventTypes` đã có ở V013 cho cả 5 loại gợi ý lẫn loại user tự tạo. Không tạo bảng types thứ hai, không giữ enum type toàn cục làm nguồn hiển thị.
- Thêm một mã `seed_code` ổn định (`BIRTHDAY`, `ANNIVERSARY`, `MEETING`, `HOLIDAY`, `OTHER`) để nhận diện nguồn gợi ý ban đầu. `seed_code` không đổi khi rename; type vẫn có UUID như mọi type khác và được quyền xóa khi rỗng.
- Thêm marker seed bền vững theo user. Không dùng `NOT EXISTS(UserEventTypes)` làm điều kiện seed: sau khi user xóa hết 5 loại, bảng có thể rỗng hợp lệ và không được tự phục hồi.
- `SchedulesEvents.event_type_id` của V013 vẫn là liên kết phân loại chuẩn; `event_type` vẫn là snapshot legacy/display để timeline, export và client cũ tiếp tục đọc được. Không remap/xóa/sửa ngày, participants, completion, reminders hoặc quà khi type rename/delete.
- **V014 là migration cộng dồn tiếp theo**; giữ nguyên V001–V013, gồm cả V013 đã được QA áp dụng. Nếu ledger ở môi trường đích khác, dừng rollout và đối chiếu version/checksum trước khi chạy.

## 2. Hiện trạng đã đối chiếu

- `migrations/V013__events_ux_types_settings.sql` tạo `UserEventTypes`, composite FK `(user_id,event_type_id)` từ `SchedulesEvents`, index `IX_SchedulesEvents_user_event_type`, RLS cho `UserEventTypes` và API grants.
- `src/features/events/event-type-utils.ts` vẫn hardcode năm lựa chọn `DEFAULT_EVENT_TYPES`; `listEventTypes()` trong `src/features/events/event-types.ts` ghép các hằng số đó với custom rows. Các endpoint CRUD chỉ nhận UUID rows, vì vậy năm lựa chọn hiện tại không thể rename/delete.
- `src/features/events/repository.ts` hiện nhận `eventTypeId` cho custom type; type seed gửi dạng legacy code. Event hiện hữu có thể có `event_type_id=NULL` và `event_type` là một trong năm mã enum. Rename custom đã cập nhật `event_type` snapshot trong cùng transaction; pattern này cần áp dụng cho seed rows.
- `POST /api/events` hiện validate và tạo event trong `src/app/api/events/route.ts`; validation mặc định `OTHER`, repository gọi `syncReminders()` trong transaction. `REPORT-EVENTS-UX-TYPES-EVT06.md` xác nhận V013 applied local, CRUD hiện tại cho custom type và regression EVT-05; nó không phải báo cáo tái hiện lỗi EVT-07.
- Task/spec ghi QA đang chẩn đoán lỗi submit. Tại thời điểm soạn, `tests/qa/` chưa có báo cáo EVT-07-DIAG; báo cáo `REPORT-EVENTS-NAV-GIFTS.md` là kiểm tra EVT-04/navigation, không xác định root cause lỗi tạo mới. Không kết luận nguyên nhân từ suy đoán.

## 3. V014 — schema, seed và data migration

### 3.1 Thay đổi schema tối thiểu

Thêm `seed_code varchar(16) NULL` vào `dbo.UserEventTypes`. `NULL` biểu thị type tự tạo; năm mã canonical phía trên biểu thị type gợi ý đã được khởi tạo. Thêm filtered unique index để mỗi user có tối đa một row cho từng seed code:

```sql
ALTER TABLE dbo.UserEventTypes ADD seed_code varchar(16) NULL;
CREATE UNIQUE INDEX UX_UserEventTypes_User_SeedCode
  ON dbo.UserEventTypes(user_id, seed_code)
  WHERE seed_code IS NOT NULL;
```

Tạo marker vĩnh viễn cho đến khi tài khoản bị xóa:

```sql
CREATE TABLE dbo.UserEventTypeSeedState (
  user_id varchar(36) NOT NULL CONSTRAINT PK_UserEventTypeSeedState PRIMARY KEY,
  seeded_at datetime2(3) NOT NULL CONSTRAINT DF_UserEventTypeSeedState_Seeded DEFAULT SYSUTCDATETIME(),
  CONSTRAINT FK_UserEventTypeSeedState_User FOREIGN KEY (user_id) REFERENCES dbo.[user](id)
);
```

Thêm filter/block predicates trên `UserEventTypeSeedState(user_id)` vào `dbo.TenantPolicy`; chỉ `memoha_runtime` cần CRUD, `memoha_auth` bị DENY như các bảng dữ liệu khác. State table chỉ dùng nội bộ, không xuất hiện trong API.

Không thêm FK mới cho event: composite FK V013 đã đảm bảo type row và event cùng `user_id`, `ON DELETE NO ACTION` mặc định bảo vệ event tham chiếu. Không lưu `usedEventsCount` vì đây là giá trị tính từ events.

### 3.2 Backfill cho tài khoản và sự kiện đã có

V014 chạy dưới transaction theo cơ chế migration hiện hành; nếu preflight/unique/FK/DDL thất bại thì rollback toàn bộ và không ghi version thành công. Backfill theo thứ tự:

1. Ghi một marker `UserEventTypeSeedState` cho mỗi user đã tồn tại. Với user đang hoạt động sau V013, tạo đủ năm rows tương ứng trong `UserEventTypes`, dùng `NEWID()` riêng cho từng user/type, tên gợi ý nguyên bản và normalized NFC; không chia sẻ UUID/row giữa tenant. `seed_code` chứa code canonical. `normalized_name` tiếp tục dựa trên collation CI hiện tại và unique key `(user_id,normalized_name)`.
2. Gán `SchedulesEvents.event_type_id` cho hàng legacy đang NULL khi `UPPER(event_type)` khớp một trong năm `seed_code` cùng `user_id`. **Không sửa `event_type` snapshot trong backfill**: đang lưu mã enum; màn đọc legacy có thể resolve mã qua `seed_code` để hiển thị tên gợi ý. Sự kiện có custom `event_type_id` giữ nguyên.
3. Giá trị legacy không nhận diện được tiếp tục giữ nguyên `event_type_id=NULL` và nguyên snapshot; không đoán là `OTHER`. API đọc phải có fallback hiển thị `event_type` thô cho những hàng này cho đến khi người dùng chủ động phân loại lại (nếu sản phẩm bổ sung luồng đó).
4. Không seed lại các tài khoản đã có marker; không tự tạo lại seed row bị xóa. Rows còn lại giữ nguyên ID, tên và custom/seed metadata hiện có.

Trước backfill, kiểm tra trùng `normalized_name` giữa custom rows hiện hữu và 5 tên seed theo collation của DB. API hiện hành đã cấm custom type trùng tên/code mặc định, nên bình thường không va chạm; nếu dữ liệu ngoại lệ tồn tại, migration phải fail atomically và đưa danh sách `user_id`/tên bị conflict vào log migration đã redact phù hợp, không tự rename hoặc xóa custom data. Độ dài và normalization phải tương thích `validateEventTypeName` (1–64 code points, trim/NFC, cấm control và `< >`).

### 3.3 Tạo user mới, xóa hết và rollback

Trong transaction tạo/hoàn tất `UserSettings` tại onboarding (`src/app/api/onboarding/consent/route.ts`), nếu chưa có `UserEventTypeSeedState` thì insert marker + đúng năm seed rows. Đây là thao tác idempotent có khóa theo user; chỉ chạy ở lifecycle khởi tạo tài khoản, không chạy trong `GET /api/event-types`, login, hoặc mỗi lần mở form. Marker và năm rows commit cùng transaction.

Khi user xóa type, không xóa marker. Khi danh sách rỗng, `GET /api/event-types` trả `items: []`; trang/form hiển thị CTA tạo type mới. Không hiển thị CTA “khôi phục mặc định”, không tự fallback loại `OTHER`, không tự seed sau lần xóa cuối. UI phân biệt loading, `items: []` thật, và lỗi tải API; không khởi tạo/fallback bằng `DEFAULT_EVENT_TYPES` khi request lỗi, vì sẽ làm type đã xóa xuất hiện lại như thể còn dùng được. `POST /api/events` không có type hợp lệ trả `400 EVENT_TYPE_REQUIRED`; UI hướng user tới popup tạo type trước.

`migrations/V010__account_lifecycle.sql` hiện xóa `SchedulesEvents` rồi xóa user nhưng không xóa `UserEventTypes`; FK UserEventTypes → user sẽ cản account purge sau V014. Trong V014 cần `CREATE OR ALTER` phiên bản `dbo.RequestAndDeleteAccount` giữ nguyên các semantics/các thao tác V010 và bổ sung xóa `UserEventTypes` + `UserEventTypeSeedState` trước `dbo.[user]`, sau khi đã xóa events. Không thay đổi hành vi retry/deletion pending. Export hiện lấy events nhưng không có danh mục types; cập nhật export để chứa `eventTypes` thuộc user (id, tên, seedCode nếu cần) nhằm bảo toàn dữ liệu cá nhân hóa. State marker không export.

Rollback là **rollback ứng dụng**, không phải DROP/down migration: giữ V014 rows/marker. Code cũ vẫn đọc snapshot `event_type`; tuy nhiên code cũ không biểu diễn các seed UUID đã sửa/xóa và cố gửi mã enum. Vì vậy rollback code chỉ là biện pháp khẩn cấp, có nguy cơ hiển thị code thô/không cho chọn đúng loại đã đổi; ghi rõ trong runbook và không xóa data V014. Forward fix là ưu tiên. Trong rollout, drain/maintenance endpoint ghi event trên instance cũ từ lúc backfill tới khi API mới nhận traffic; server cũ chỉ ghi legacy code với `event_type_id=NULL`, sẽ làm sai count/delete. API mới vẫn nhận legacy-code request từ client cũ qua `seed_code`, nhưng không bù được server cũ đang ghi DB.

## 4. API contract

JSON errors chuẩn `{ "code": string, "message": string, ... }`; toàn bộ user routes require verified/active user và `withUserContext(session.userId)`. Không nhận `userId`, `usedEventsCount`, `seedCode` hay `isStarter` làm dữ liệu writable từ body.

| Method/path | Contract |
|---|---|
| `GET /api/event-types` | Trả toàn bộ type rows của user: `{items:[{id,code,seedCode,name,usedEventsCount,isStarter}]}`. `id` luôn UUID; `code/seedCode` null cho custom; `isStarter = seedCode != null`, chỉ mang nghĩa nguồn khởi tạo, tuyệt đối không có nghĩa read-only. Count một query join/group, không N+1. Empty list là hợp lệ. `no-store`. |
| `POST /api/event-types` | Body `{name}`; trim/NFC, 1–64 code points, cấm control/`<>`; duplicate CI theo user. Không cấm lại tên hiển thị/code cũ nếu seed row đó đã bị xóa; uniqueness chỉ áp dụng tới các rows còn tồn tại. Insert `seed_code=NULL`; 201 với item và `usedEventsCount:0`. |
| `PATCH /api/event-types/{id}` | Body `{name}`; same validation; row lock theo `(user_id,id)`, conflict duplicate → 409. Cùng transaction cập nhật display_name/normalized_name và `SchedulesEvents.event_type` snapshots theo `(user_id,event_type_id)`. `event_type_id`, `seed_code`, participants, date, reminders, completion, gift link không đổi. Return item/count. |
| `DELETE /api/event-types/{id}` | UUID chỉ được resolve trong tenant. Cùng transaction kiểm tra `COUNT(SchedulesEvents)` theo `(user_id,event_type_id)` và xóa nếu count 0. Nếu count > 0 trả 409 `EVENT_TYPE_IN_USE` + authoritative `usedEventsCount`; không sửa event/remap. FK V013 là race guard; unique/fk race khi insert event thắng phải map về cùng 409. Thành công 204. |
| `POST /api/events` (hiện hữu) | Sau khi app cutover, gửi `{eventTypeId, title, date, location?, participantRelativeIds?}`. ID phải thuộc session user; server lấy tên từ row, không nhận nhãn type từ client. Hỗ trợ tương thích ngắn hạn `eventType` bằng một trong 5 legacy codes: resolve code → row cùng user qua `seed_code`, không tìm thấy do user đã xóa → 404 `EVENT_TYPE_NOT_FOUND`; không auto-recreate. `eventType` và `eventTypeId` đồng thời gửi là 400. Field bị bỏ qua hoặc rỗng không còn mặc định OTHER; 400 `EVENT_TYPE_REQUIRED`. |

### Lỗi chuẩn và tích hợp chẩn đoán lưu event

| HTTP | Code | Dùng khi |
|---|---|---|
| 400 | `INVALID_REQUEST` | JSON/body/date/title/participant/type selector không hợp lệ |
| 400 | `EVENT_TYPE_REQUIRED` | Không gửi loại hợp lệ hoặc user không còn loại nào; yêu cầu tạo type trước |
| 404 | `EVENT_TYPE_NOT_FOUND` | UUID/code bị xóa, không tồn tại, hoặc thuộc tenant khác (không tiết lộ ownership) |
| 409 | `EVENT_TYPE_EXISTS` | Tên trùng với type đang tồn tại của cùng user |
| 409 | `EVENT_TYPE_IN_USE` | Delete type có event tham chiếu; response có `usedEventsCount` |
| 401/403 | `UNAUTHENTICATED` / `FORBIDDEN` | Session thiếu/hết hạn hoặc account chưa active/verified, theo `requireUser` hiện có |
| 500 | `EVENT_CREATE_FAILED` | Lỗi lưu bất ngờ; message chung + correlation id, không trả lỗi SQL nội bộ |

`src/app/api/events/route.ts` hiện chỉ map `EVENT_TYPE_NOT_FOUND` rõ; validation trả message-only 400, còn catch tổng quát trả `err.message` dưới 500. Khi sửa luồng EVT-07, chuẩn hóa response về code ổn định, không đưa raw DB/SQL ra client. `createEvent()` ghi event, participants và gọi `syncReminders()` trong transaction; lỗi trong phần bất kỳ phải rollback toàn bộ event/participants/reminder scheduling, giữ nguyên dữ liệu client-side để retry. Không báo success cho commit chưa xong.

**QA gate còn mở:** khi `tests/qa/REPORT-EVENTS-FOLLOWUP-DIAG.md` (hoặc tên QA thực dùng) được bàn giao, gắn root cause từng bước vào bảng: request body → validate → event type resolve → insert event → participant insert → reminder sync → transaction commit → response. Nếu lỗi nằm ở một bước khác, chỉ bổ sung code/mapping tối thiểu theo bằng chứng QA; không đổi schema/kiểu lỗi để che root cause. Không đánh dấu nguyên nhân cụ thể đã xác nhận cho tới khi có báo cáo.

## 5. Tenant isolation, race và tính đúng dữ liệu

- UserEventTypes và seed-state luôn khóa theo identity từ session; RLS filter/block predicate tiếp tục dựa trên `SESSION_CONTEXT('user_id')`. Endpoint UUID của user khác trả 404.
- `SchedulesEvents` giữ RLS hiện có; composite FK `(user_id,event_type_id)` chặn gán cross-tenant kể cả khi validation app sai. Không dùng `event_type_id` một cột để kiểm ownership.
- Rename/delete/create event là transaction. Delete dùng lock/range key phù hợp với index `IX_SchedulesEvents_user_event_type`; composite FK `NO ACTION` bảo vệ race. Nếu tạo event commit trước delete, delete 409; nếu delete commit trước, create với ID cũ trả 404. Không để event mồ côi.
- Tên trùng so sánh CI + normalization NFC per-user trên tên đang tồn tại. `seed_code` không bị sửa khi rename; người dùng sửa “Sinh nhật” thành “Ngày sinh” thì event label lấy tên mới từ row và `event_type` snapshot đồng bộ.
- Nếu user xóa một seed rỗng rồi tạo custom loại cùng tên, row mới là custom (`seed_code=NULL`); legacy code cũ cho seed đã xóa phải trả 404, không trỏ sang custom cùng tên.
- Đếm used events set-based theo event_type_id; chỉ count trực tiếp events, không cộng UserGifts vì gift liên kết theo event và không tạo thêm loại dịp.

## 6. Tương thích EVT-05/06 và các AC khác

- **EVT-05 gifts:** V012 `UserGifts.event_id` không đổi. Type rename chỉ update `SchedulesEvents.event_type`/type label; event UUID, recipient, event link và badge gift giữ nguyên. Delete type đang dùng bị chặn do event vẫn tồn tại; delete type rỗng không chạm gifts. Gift unlink/delete behavior unchanged.
- **EVT-06 settings/reminders:** V013 reminder offsets, `SyncReminderDeliveriesV2`, worker lease/retry/state machine, timezone 08:00 VN và consent không đổi. Create event vẫn sync reminder trong transaction; chỉ type resolution đổi sang UUID seed/custom.
- **Navigation, privacy, motion:** chỉ là UI; giữ Quà tặng thứ tư, Quick Blur trên tên/quà, reduced-motion behavior. Type name cũng là dữ liệu riêng tư theo user; không đưa vào cache chung hoặc log.
- **AC mapping:** AC-01.1–01.5 là trình bày/filter client; dùng `nextOccurrence`, tháng/năm theo spec và count theo kết quả đã lọc. AC-02.1–02.6 dùng API/schema §3–5. AC-03.1–03.5 dùng create/error contract và QA gate §4. AC-04.1–04.6 chỉ thay picker; participants vẫn là unique IDs user-owned, server validate toàn bộ trước commit và trả lỗi xác định. AC-05.1 gifts, 05.2 privacy, 05.3 motion, 05.4 nav/migrations giữ nguyên theo các gạch đầu dòng trên. Đây là contract backend/data; không thay thế chi tiết UI trong design.

## 7. Rủi ro và checklist Dev/QA

1. **V014 name collision:** test preflight với user có custom name trùng một trong năm tên/code dưới collation thật. Migration fail atomically; không tự rename custom row. Kiểm tra count seed đúng 5 trước lần user chỉnh sửa.
2. **Không tái seed:** xóa từng seed và xóa cả 5; gọi GET, reload, đăng nhập lại, mở `/events/new`, onboarding retry—không row bị tạo lại. Marker còn nguyên. User tạo custom khi list rỗng rồi tạo event thành công.
3. **Legacy/backfill:** xác nhận mỗi event có code canonical được gắn đúng seed UUID cùng user, snapshot giữ nguyên; unknown event_type không tự thành OTHER; custom V013 eventTypeId không đổi. So sánh số event trước/sau.
4. **CRUD / concurrency:** rename seed và custom khi có nhiều event; toàn bộ snapshot/display/filter cập nhật; delete used trả `409 EVENT_TYPE_IN_USE` với count đúng; delete empty trả 204; race delete-vs-create không tạo event mồ côi; user B thử UUID của A nhận 404.
5. **Create failure QA:** lấy request/response/console từ báo cáo QA; test 201 lưu event + participants + reminder đúng một lần; test 400/404/500/mất mạng giữ form và cho retry; xác nhận lỗi participant/reminder rollback mọi insert. Idempotency/double submit không tạo duplicate event.
6. **Account data lifecycle:** export chứa danh mục type; account purge xóa event rows trước types/state và giữ retry semantics. Kiểm tra privacy export không lộ tenant khác.
7. **Regression:** chạy EVT-05 gift-link core và EVT-06 30 AC/33 QA tests theo suite hiện hành; kiểm reminder queue & worker status không đổi; kiểm typecheck/build theo DoD Dev. Không sửa V001–V013.

**Bằng chứng đọc:** `AGENTS.md`, `agentignore.md`, `rule.md`, `folder_structure.md`, `task_plan.md`; `tasks/TASK-EVENTS-FOLLOWUP.md`; `docs/specs/SPEC-EVENTS-FOLLOWUP.md`; `docs/design/DESIGN-EVENTS-FOLLOWUP.md`; `docs/arch/ARCH-EVENTS-UX-TYPES.md`; `migrations/V004__events.sql`, `V013__events_ux_types_settings.sql`, `V010__account_lifecycle.sql`; event type utility/repository/API, event create route, onboarding consent; `tests/qa/REPORT-EVENTS-UX-TYPES-EVT06.md` và `REPORT-EVENTS-NAV-GIFTS.md`. Không đọc `.env*`; không sửa implementation/migration; không chạy tests/runtime.

