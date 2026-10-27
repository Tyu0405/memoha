# Xác minh thuật toán và thư viện lịch âm/dương Memoha

## 1. Thư viện được chọn
- Thư viện: `@baostudio/viet-lunar` (được pin trong `package.json`).
- Lý do chọn:
  - Thuần TypeScript / JavaScript, tính toán trực tiếp theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh` UTC+7).
  - Hỗ trợ chuyển đổi 2 chiều Solar ↔ Lunar chính xác cho các ngày lễ truyền thống (Tết Nguyên Đán, Rằm tháng Giêng, Rằm Trung Thu, Vu Lan, Đoan Ngọ).
  - Xử lý chính xác tháng nhuận âm lịch (ví dụ: tháng 6 nhuận năm 2025).

## 2. Quy tắc tính lần xảy ra kế tiếp (`nextOccurrence`)
Tuân thủ SRS v3.7 (§FR-11) và TDD v1.2 (§4.3, §7.1):
1. **Sự kiện một lần (`ONE_TIME`)**:
   - Nếu ngày diễn ra lớn hơn ngày hiện tại theo giờ Việt Nam, trả về đúng ngày đó (`fallback: 'NONE'`).
   - Nếu bằng hoặc nhỏ hơn (đã qua), trả về `null`.
2. **Sự kiện lặp hằng năm theo dương lịch (`SOLAR_ANNUAL`)**:
   - Tính ngày trong năm hiện tại; nếu đã qua thì chuyển sang năm tiếp theo.
   - **Biên 29/2**: Năm nhuận dùng ngày 29/2 (`fallback: 'NONE'`). Năm thường chuyển thành ngày 28/2 (`fallback: 'SOLAR_FEB_29'`).
3. **Sự kiện lặp hằng năm theo âm lịch (`LUNAR_ANNUAL`)**:
   - Chuyển đổi ngày âm sang ngày dương theo thuật toán thiên văn Việt Nam.
   - **Ngày 30 ở tháng chỉ có 29 ngày**: Tự động chuyển về ngày cuối cùng của tháng đó (ngày 29, `fallback: 'LUNAR_DAY_30'`).
   - **Tháng nhuận**: Nếu năm đích không có tháng nhuận đó, tự động chuyển về tháng thường cùng số (`fallback: 'LUNAR_LEAP_MONTH'`).
4. **Kiểm tra hợp lệ (Fail-closed Validation)**:
   - Từ chối các giá trị tháng/ngày âm hoặc dương không hợp lệ ngay tại tầng server, không tự ý sửa sai dữ liệu đầu vào.

## 3. Bộ dữ liệu kiểm thử vàng (Golden Fixtures)
- `tests/fixtures/lunar-golden.json`: Bao gồm các mốc thời gian đặc biệt qua nhiều năm (2024, 2025...) gồm Tết Nguyên Đán, các ngày rằm, tháng nhuận và ngày cuối tháng để đối soát hai chiều.
- Bộ test suite `tests/unit/calendar.test.ts` (10/10 PASS).
