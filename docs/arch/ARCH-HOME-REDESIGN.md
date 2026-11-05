# ARCH-HOME-REDESIGN — HOME-03

**Trạng thái:** contract kỹ thuật theo bốn quyết định PO đã chốt, nhất quán với `SPEC-HOME-REDESIGN.md` v1.5, `DESIGN-HOME-REDESIGN.md` v1.3 và `TASK-HOME-REDESIGN.md`. **Đích:** dashboard đã đăng nhập `/home`; `/` tiếp tục là landing công khai. CTA tuân thủ DECISION-04: sự kiện nhiều người không prefill participant; quà mở theo event và bắt buộc người dùng tự chọn người nhận, tuyệt đối không chọn participant đầu tiên.

## Kiến trúc tối thiểu và nguồn dữ liệu

Giữ Next.js client page + API route hiện hữu + SQL Server. Không cần dịch vụ, bảng hay thư viện mới cho phần hiển thị. Mọi API bên dưới yêu cầu phiên `USER` đang hoạt động qua `requireUser`; truy vấn DB đi qua `withUserContext` và lọc `user_id`/RLS. Không đưa dữ liệu cá nhân vào cache dùng chung hoặc log URL. Chỉ dùng dữ liệu thật, lỗi API phải hiện trạng thái lỗi, không thay bằng số 0.

| Khối UI | Nguồn / model đã kiểm chứng | Reuse và khoảng trống |
|---|---|---|
| Lời chào, ngày | Better Auth `session.user.name`; ngày/giờ `Intl` phía client theo `Asia/Ho_Chi_Minh` | `/api/dashboard` hiện **không** trả user. Có thể đọc session qua Better Auth client hiện có; nếu không dùng được, chỉ đề xuất thêm `displayName: string \| null` vào GET `/api/dashboard` từ phiên, không truy vấn bảng mới. Không hiện tên hardcode. Kiểm tra tên rỗng và mốc giờ 04/11/14/18 theo BA. |
| Thẻ sự kiện, countdown | GET `/api/events` → `{events: EventModel[]}`; `SchedulesEvents` + `EventParticipants`; `nextOccurrence` trong `src/features/calendar/occurrence.ts` | Lọc active, tính occurrence, sort ngày tăng rồi lấy 6. `location` có sẵn. Ngày `YYYY-MM-DD` cần so theo ngày Việt Nam; tránh `new Date(date)` UTC rồi `Math.ceil` tạo lệch ngày. |
| Lịch tháng | Cùng GET `/api/events` và `EventDate` | Không cần API riêng ở quy mô nhỏ. `nextOccurrence(date, now)` chỉ trả lần *sau now*, nên không đủ cho tháng đã qua hoặc mọi occurrence trong tháng tùy chọn. Nếu PO giữ AC-03, tính occurrence theo tháng được chọn bằng logic lịch hiện có, kể cả âm lịch/leap fallback; tuyệt đối không chỉ lấy 6 thẻ hoặc dùng 6 occurrence sắp tới để chấm lịch. Giới hạn duyệt tháng để tránh phép tính không bị chặn. |
| Gợi ý kết nối | GET `/api/dashboard` → `{relatives, warmthSuggestions}`; `Relatives`, `shouldSuggestWarmth` | API đã áp rule nhóm `Bạn thân`, chưa liên hệ hoặc >30 ngày. UI lấy tối đa 3; hiện API trả toàn bộ danh sách, chưa giới hạn/sắp xếp. Nếu cần thứ tự ổn định, sort client theo `lastContactAt` và `relativeId`, không đổi rule. |
| Quick Note | POST `/api/interactions` → `InteractionNotes`; cập nhật `Relatives.last_contact_at` | Tái sử dụng form `/home`; refresh dashboard và thống kê sau lưu. Không có API nhắn tin. DECISION-03 quyết định nhãn và hành vi; không gắn nhãn “Nhắn” như một hành động gửi thật. |
| Quà, badge, thống kê quà | GET `/api/gifts` → `{items: UserGift[]}`; `UserGifts.status` = `IDEA/ORDERED/READY/GIVEN` | Quà đã trao = số `GIVEN`, không phải tổng `items.length` như `/home` hiện tại. Bổ sung FK `event_id` nullable theo contract dưới; `targetOccasion` chỉ là ghi chú, tuyệt đối không dùng để match. |
| Số người thương | `relatives.length` từ GET `/api/dashboard` | Dùng số thật; API lỗi hiện lỗi. |
| Kỷ ức timeline | GET `/api/timeline` → `{items, nextCursor}` từ `InteractionNotes` UNION `EventCompletions` | API phân trang tối đa 50; độ dài trang đầu không phải tổng. Số chính xác bắt buộc lấy từ GET `/api/timeline/count` theo contract bên dưới. |
| Nudge ngữ cảnh | Sự kiện kế tiếp + quà có `eventId` trùng chính xác | Điều kiện ≤14 ngày có thể tính client; badge và nudge chỉ xét quà liên kết đúng `eventId` và dùng cùng selector trạng thái đã khóa trong AC-05.1; quà `eventId = null` không đóng góp trạng thái. |
| Privacy Shield | `src/components/app-shell.tsx`, `src/app/globals.css`, cookie `memoha.quick-blur` | Gắn `.sensitive-content`/`.memoha-sensitive` cho tên, avatar chữ cái, tiêu đề sự kiện, tên quà, tên trong nudge và nội dung nhạy cảm khác. Blur chỉ che mắt trên UI, không phải cơ chế cấp quyền. Không lưu PII vào URL chỉ để vẽ UI. Cần kiểm tra sự đồng bộ giữa cookie ở shell và `src/components/privacy/quick-blur.tsx` (có state riêng) trước khi làm AC-08. |

## Route CTA và liên kết quà: bằng chứng thực tế

- `/events/new` tồn tại (`src/app/(app)/events/new/page.tsx`) nhưng chỉ khởi tạo `eventType = BIRTHDAY`, `selectedRelativeIds = []` rồi fetch `/api/relatives`; **không đọc query `participantId`**. DECISION-01 đã chốt: CTA dùng `/events/new?participantId={UUID}`; page chọn sẵn đúng một người **sau** khi GET `/api/relatives` trả về và ID có trong danh sách thuộc user hiện hành. ID thiếu/sai/khác tenant: bỏ prefill, form vẫn mở; POST `/api/events` kiểm tra quyền người tham gia như hiện có. Không tự đặt `type=MEETING` vì PO chỉ chốt người được chọn sẵn.
- `/gifts` tồn tại (`src/app/(app)/gifts/page.tsx`) nhưng chưa đọc query `relativeId`/`eventId`; hai field form hiện rỗng. CTA “Ghi chú quà” cần dùng eventId chính xác, ví dụ `/gifts?eventId={UUID}`; page kiểm tra event thuộc user, active, có participant hợp lệ rồi chọn người nhận và gắn event khi tạo quà. Nếu nhiều participant, người dùng phải chọn người nhận trong số participant; không tự chọn người đầu. `occasion` chỉ là nhãn hiển thị, không là khóa liên kết.
- `migrations/V009__gifts_catalog.sql` chỉ có FK `UserGifts(user_id,relative_id)` → `Relatives`; không có `event_id`. Match bằng `relativeId + targetOccasion == title` là heuristic và bị DECISION-02 loại bỏ.

## Migration chính xác, bảo toàn dữ liệu cũ (Developer thực hiện sau khi BA cập nhật AC)

Thêm `event_id uniqueidentifier NULL` vào `dbo.UserGifts`; dữ liệu cũ nhận `NULL`, không backfill theo tên/người. Tạo FK `(user_id,event_id)` → `dbo.SchedulesEvents(user_id,event_id)` dựa trên unique hiện hữu `UQ_SchedulesEvents_User_Event`; `NULL` nghĩa là quà độc lập. **Không dùng `ON DELETE CASCADE` hay `ON DELETE SET NULL`**: CASCADE làm mất quà, còn SET NULL trên composite FK sẽ cố null cả `user_id` non-null. Dùng mặc định `NO ACTION`; xóa vật lý event đã có quà sẽ bị chặn, archive/`is_active=0` giữ quan hệ. Index `(user_id,event_id,gift_status)` phục vụ lookup badge theo event; index cũ `(user_id,relative_id,gift_status)` giữ nguyên. `UserGifts` và `SchedulesEvents` đã có tenant RLS; FK composite chặn cross-tenant ngay ở DB. Không sửa bản migration cũ; viết migration kế tiếp có thể rollback và xác nhận số quà trước/sau bằng nhau, số quà cũ `event_id IS NULL` bằng tổng quà trước migration.

```sql
ALTER TABLE dbo.UserGifts ADD event_id uniqueidentifier NULL;
ALTER TABLE dbo.UserGifts ADD CONSTRAINT FK_UserGifts_Events
  FOREIGN KEY (user_id, event_id)
  REFERENCES dbo.SchedulesEvents(user_id, event_id);
CREATE INDEX IX_UserGifts_user_event_status
  ON dbo.UserGifts(user_id, event_id, gift_status);
```

Không có FK tới `EventParticipants` trong thiết kế tối thiểu: API create/link kiểm tra `relativeId` là participant của `eventId` trong **cùng transaction**, user_id trong mọi WHERE. Nếu sau này thêm sửa participant, không cho bỏ người còn quà liên kết; trả `409 EVENT_HAS_LINKED_GIFTS`. Tránh gọi `setParticipants` kiểu xóa hết rồi thêm lại khi event có quà, vì code hiện tại làm như vậy. Nếu yêu cầu toàn vẹn participant ở mức DB ngay cả khi có tác nhân viết ngoài API, cần PO duyệt thêm unique/FK ba cột hoặc trigger và thay cách sửa participant; hiện runtime role chỉ đi qua service, nhưng đây là giới hạn được ghi rõ.

## Contract API và trạng thái

`UserGift` thêm `eventId: string | null` (UUID string). GET `/api/gifts` giữ `{items: UserGift[]}` và trả field này cho cả quà cũ (`null`). POST `/api/gifts` giữ body cũ, thêm `eventId?: string | null`; response `201 UserGift`. Nếu `eventId` khác null, kiểm tra UUID, event thuộc user/active, `relativeId` là participant; sai định dạng `400`, không tìm thấy/khác tenant `404`, relative không thuộc event `422`. Việc ghi quà và kiểm tra cùng transaction; FK là lớp bảo vệ cuối. Không đổi semantics `targetOccasion`.

PATCH `/api/gifts/{id}` hiện **chỉ** đổi trạng thái (`status`, `givenAt`, `reactionNote`). Để liên kết/bỏ liên kết quà cũ, mở rộng PATCH nhận một trong hai payload tách biệt: `{ "eventId": "UUID" }` hoặc `{ "eventId": null }`; response `200 UserGift`. Khi gắn link, validate gift thuộc user, event thuộc user/active và người nhận là participant; khi bỏ link, chỉ xóa FK, không sửa nội dung/status quà. Không nhận cùng lúc `eventId` với `status` để giữ rõ semantics của route trạng thái hiện tại. Gift không tồn tại/khác tenant `404`; lỗi participant `422`. Cần công cụ UI để user chủ động gắn quà cũ nếu BA đưa vào phạm vi; không tự backfill.

GET `/api/events` hiện trả events/participants nhưng không trả quà. Home dùng GET `/api/gifts` một lần, group theo `eventId`, chỉ xét event active của user, không thêm endpoint tổng hợp. Trạng thái sự kiện được tính từ quà liên kết đúng `eventId` theo selector đã khóa trong `SPEC-HOME-REDESIGN.md` v1.5, ưu tiên `GIVEN > READY > ORDERED > IDEA`; `ORDERED` phải hiển thị “Đã đặt quà” theo AC-05.1. Không có quà liên kết hiển thị “Chưa liên kết quà” (không khẳng định ngoài đời chưa mua). Badge và nudge dùng chung selector, không copy logic khác. Quà cũ `eventId=null` chỉ hiện trong `/gifts` và thống kê quà, không sinh badge/nudge cho event. Event đổi title/ngày vẫn giữ FK và badge; archive thì không hiện ở home nhưng gift còn nguyên; xóa vật lý bị FK chặn (trả `409 EVENT_HAS_LINKED_GIFTS` nếu có route xóa trong tương lai). Hiện GET `/api/events/{id}` là route duy nhất theo ID, chưa có PUT/PATCH/DELETE, nên đây là chính sách cho tương lai, không tạo route mới trong HOME-03.

DECISION-03: nhãn “Ghi nhanh”, mở modal Quick Note hiện có với người thân được chọn sẵn; chỉ POST `/api/interactions` khi người dùng gửi form, không có SMS/Zalo/in-app message.

Mọi response lỗi JSON `{message: string, code?: string}`; `code` mới dùng cho `EVENT_HAS_LINKED_GIFTS` nếu cần. Giữ `401` chưa đăng nhập, `403` sai role, `404` tài nguyên không thuộc user, `400` payload sai, `422` người nhận không thuộc event, `409` conflict quan hệ. Không đưa ID của tenant khác vào error. API validate lại, không tin query prefill.

## Contract thống kê và tên user

1. **Reuse:** GET `/api/dashboard`, `/api/events`, `/api/gifts`, POST `/api/interactions`, GET `/api/relatives`, POST `/api/events`. Payload POST sự kiện dùng `EventInput.participantRelativeIds: string[]`; các ID trên wire là UUID string, occurrence là `YYYY-MM-DD` theo Việt Nam.
2. **Đếm chính xác:** GET `/api/timeline/count` → `200 {"count": 18}`; `count` là integer ≥0, đếm `InteractionNotes` cộng `EventCompletions` của **user hiện hành** như timeline hiện có, không đếm theo độ dài trang. `401` phiên thiếu, `403` sai role/trạng thái, `500 {"message": string}` lỗi server. Dùng `requireUser` + `withUserContext`; SQL `COUNT_BIG` trên hai bảng theo `user_id`, chuyển thành JSON number chỉ sau khi kiểm tra ≤ `Number.MAX_SAFE_INTEGER`. Query không join participant để không nhân đôi completion.
3. **Tên user:** ưu tiên session Better Auth; nếu client session không đáp ứng, thêm field `displayName: string | null` vào response GET `/api/dashboard`, giữ `relatives` và `warmthSuggestions` như cũ. Server lấy từ phiên của chính user, trim tên; không dùng tên người đầu tiên trong `Relatives`.

Mã lỗi dùng quy ước JSON `{message: string}` của route hiện có. Trạng thái loading/error phải độc lập cho dashboard/events/gifts/count; khi thất bại không suy diễn “không có dữ liệu”. Route page bỏ qua query prefill không hợp lệ thay vì chọn sai người; quyền sở hữu vẫn được API kiểm tra lúc ghi.

## Giới hạn hiệu năng, quyền riêng tư và gate

- GET `/api/events` hiện trả **toàn bộ active events**, `listEvents` join participants, không có month/limit; client sort/lọc O(E log E), lịch tháng O(E × số năm được duyệt). GET `/api/gifts` và `/api/dashboard` cũng trả toàn bộ. Chấp nhận cho dữ liệu cá nhân quy mô nhỏ; nếu đo thực tế vượt ngưỡng tải trang, mới thiết kế range/pagination phía server. Không tải toàn bộ các trang timeline chỉ để đếm.
- Index hiện hữu: `IX_SchedulesEvents_user_active`, `IX_UserGifts_user_relative_status`, `IX_InteractionNotes_user_relative_occurred`; tenant RLS trên events, participants, completions, gifts. Không thêm index khi chưa có truy vấn/đo đạc chứng minh cần. Dữ liệu lịch âm không nên tính bằng UTC của trình duyệt; dùng ngày Việt Nam nhất quán với `occurrence.ts`.
- Privacy Shield che toàn bộ danh tính và text nhạy cảm ở `/home`, gồm tên trong tiêu đề/nudge, avatar initials, quà; cookie `SameSite=Lax` chỉ giữ trạng thái blur. Luôn kiểm tra quyền ở server; không nhét tên người thân hoặc dịp nhạy cảm vào query string khi không cần. CTA chỉ truyền `eventId`/`relativeId`/`participantId` đã kiểm quyền trong query; không truyền `occasion`, title hoặc PII.
- **Ngữ nghĩa badge/nudge đã khóa theo SPEC-HOME-REDESIGN.md v1.5:** dùng năm trạng thái quà chính xác trong spec; chỉ liên kết qua `eventId`, quà cũ `eventId=null` không được suy diễn. Khi nhiều participant, mở `/gifts?eventId={eventId}` và để trống người nhận cho người dùng chọn trong danh sách participants; không lấy người đầu tiên mặc định. Nudge dùng cùng quy tắc trạng thái với badge và diễn đạt trung tính khi chưa có quà liên kết.

**Kiểm chứng HOME-03:** đối chiếu tĩnh route/page, model, migration và repository tại checkout hiện tại; không sửa DB, API, schema hoặc source, không chạy runtime/DB.
