# EVT-07-DIAG - Tái hiện lỗi "không thêm được sự kiện"

- Ngày: 02/11/2026
- Môi trường: bản production local `http://localhost:3000`, `BUILD_ID=_Zr6VcwPYH_tooRbDCMZe`, health 200
- Tài khoản: user QA seed riêng (`evt7-diag-*@example.test`), 2 người liên quan, 1 loại dịp tùy chỉnh
- Dữ liệu: SQL Server thật, API thật; không mock; không sửa implementation/migration
- Kết quả chạy: **11/11 case chạy xong**, không có console error/page error

## Kết luận

### 1. Nguyên nhân chính (High) - tạo thành công nhưng danh sách không cập nhật

Luồng drawer `/events` -> `Thêm sự kiện` -> lưu:

1. `POST /api/events` trả **201**, response có `eventId`.
2. Row tồn tại trong `dbo.SchedulesEvents` (query lại thấy đúng title/ngày/loại).
3. `router.back()` đóng drawer, quay về `/events`.
4. **Sự kiện vừa tạo không có trong danh sách**, kể cả sau khi chờ 6 giây. Bộ lọc thời gian vẫn là `ALL`.
5. Reload trang -> sự kiện xuất hiện.

Nguyên nhân code:

- `src/app/(app)/events/page.tsx:61-79`: danh sách chỉ fetch `/api/events` **một lần khi mount** (`useEffect(..., [])`).
- `src/app/(app)/@modal/(.)events/new/page.tsx`: drawer là intercepting route, nên `/events` **vẫn mounted** phía sau modal.
- `src/app/(app)/events/new/new-event-form.tsx:153`: sau 201 chỉ gọi `router.back()`, không refetch/revalidate danh sách.
- Vì vậy state `events` vẫn là dữ liệu cũ cho tới khi reload. Đi trực tiếp `/events/new` không bị vì `router.push("/events")` mount lại trang.

Đây khớp đúng triệu chứng PO: bấm lưu xong quay về danh sách trống/không thấy mục mới nên tưởng "không thêm được", trong khi DB đã có.

**Hướng sửa cho Dev:** sau khi POST 201 ở drawer, phải refresh danh sách trước/sau khi đóng drawer. Ví dụ tách `load()` của `EventsPage` thành callback dùng chung và gọi lại khi `pathname` từ `/events/new` về `/events`, hoặc optimistic append event vừa tạo vào state, hoặc điều hướng bằng full reload (`window.location.assign("/events")`) nếu muốn fix tối thiểu. `router.refresh()` một mình **không đủ** vì `EventsPage` là client component fetch trong `useEffect([])`.

### 2. Phụ (Medium/UX) - title rỗng thì không có phản hồi trong trang

Đúng trạng thái ảnh PO (`image-3.png`: title rỗng, Sinh nhật, Hằng năm Dương lịch, 1/1, không participant):

- Bấm `Lưu sự kiện` -> **không có POST**, không có row DB.
- Trình duyệt chặn bằng HTML5 `required`; `validationMessage = "Please fill out this field."` (locale Việt sẽ là "Vui lòng điền vào trường này.").
- Form mới chỉ hiện tooltip native, **không hiện lỗi đỏ trong trang** như bản cũ (`page.tsx` cũ có `setError("Vui lòng nhập tên sự kiện.")`), nên người dùng thấy "bấm không có gì xảy ra".

Đề xuất: thêm validate inline cho title rỗng (và focus vào ô title), hoặc ít nhất chặn submit với thông báo rõ ràng.

## Ma trận đã chạy

| Case | Nhập liệu | POST | DB row | Card thấy ngay | Card sau reload | Ghi chú |
|---|---|---|---|---|---|---|
| empty-title-drawer | title rỗng, default còn lại | không gửi | 0 | - | - | native required, không lỗi inline |
| drawer-solar-annual | title + Sinh nhật + 1/1 | 201 | 1 | **Không** | **Có** | đúng lựa chọn PO |
| title-only | chỉ nhập title | 201 | 1 | **Không** | **Có** | default form |
| direct-solar-annual | `/events/new` trực tiếp + 1/1 | 201 | 1 | Có | - | mount lại trang nên đúng |
| one-time | Một lần, ngày tương lai | 201 | 1 | **Không** | **Có** | |
| lunar-annual | Âm lịch 1/1 | 201 | 1 | **Không** | **Có** | |
| participant | có người liên quan + địa điểm | 201 | 1 | **Không** | **Có** | participant lưu đúng |
| custom-type | loại dịp tùy chỉnh | 201 | 1 | **Không** | **Có** | `eventTypeId` đúng |
| reminders-enabled | user bật nhắc lịch | 201 | 1 | **Không** | **Có** | không phải nguyên nhân |
| duplicate-1/2 | trùng title 2 lần | 201/201 | 2 | (case 2 khớp card cũ) | - | không có unique title |
| api-only | POST thẳng, payload PO | 201 | 1 | - | - | API/DB độc lập vẫn đúng |

Chi tiết request/response/DB: `tests/qa/artifacts/evt07-diag.json`.
Log lần chạy cuối: `tests/qa/artifacts/evt07-diag-run8.log`.

Request quan sát được (case drawer-solar-annual):

```json
{
  "title": "QA DIAG Sinh nhật Ba 1/1",
  "eventType": "BIRTHDAY",
  "participantRelativeIds": [],
  "date": { "recurrenceType": "SOLAR_ANNUAL", "solarMonth": 1, "solarDay": 1 }
}
```

Response: `201`, `eventTypeId: null`, `isActive: true`; DB `SchedulesEvents` có 1 row `SOLAR_ANNUAL, solar_month=1, solar_day=1`.

## Cách tái hiện

1. Đăng nhập, mở `/events`.
2. Bấm `Thêm sự kiện`, nhập một title bất kỳ, giữ `Sinh nhật` + `Hằng năm (Dương lịch)` + tháng 1/ngày 1.
3. Bấm `Lưu sự kiện`.
4. Quan sát: quay về `/events`, danh sách vẫn trống/không có mục mới; mở Network thấy `POST /api/events` 201.
5. Reload `/events`: mục mới xuất hiện.

Ảnh bằng chứng:

- `tests/qa/artifacts/evt07-drawer-solar-annual-before-reload.png` - danh sách "Chưa có sự kiện nào" ngay sau khi lưu thành công.
- `tests/qa/artifacts/evt07-drawer-solar-annual.png` - cùng trang sau reload, card "QA DIAG Sinh nhật Ba 1/1" hiện ra.
- `tests/qa/artifacts/evt07-empty-title-drawer.png` - trạng thái giống ảnh PO, không có lỗi đỏ.

Chạy lại:

```powershell
npx playwright test --config tests/qa/playwright.evt07.config.ts --reporter=line
```

## Chưa kiểm / giới hạn

- Chưa đăng nhập được tài khoản thật của PO (không có credential), nên chưa loại trừ dữ liệu riêng của tài khoản đó. Các nhánh dễ ảnh hưởng đã mô phỏng: nhắc lịch bật, loại dịp tùy chỉnh, participant, trùng title.
- Chưa kiểm mobile/trình duyệt khác; kết quả trên Chromium headless, viewport 1185x1000.
- Không xem được server log của phiên PO; không xác nhận được PO đã bấm lưu với title hay chưa.
- Không sửa code, không đổi migration/ledger, không commit/push.
