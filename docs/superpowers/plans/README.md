# Lộ trình triển khai Memoha trên local

Nguồn chuẩn: [SRS v3.6](../../MEMOHA-SRS-V3.6.md) và [TDD v1.1](../../MEMOHA-TDD-V1.1.md). Workspace hiện chỉ có tài liệu, chưa có repository Git hay mã nguồn. Các plan dưới đây là những phần có thể kiểm thử và review riêng; triển khai theo thứ tự vì chúng dùng Interface của phần trước.

| Thứ tự | Plan | Kết quả chạy được |
|---|---|---|
| 1 | [Nền dữ liệu và xác thực](2026-10-27-memoha-foundation-auth.md) | Local app + SQL Server, migration, RLS, đăng ký/đăng nhập/khôi phục và cổng tuổi/consent |
| 2 | [Hồ sơ và tương tác](2026-10-27-memoha-relationships.md) | Hồ sơ, thẻ, Quick Note, dashboard và timeline có cô lập tài khoản |
| 3 | [Sự kiện và nhắc lịch](2026-10-27-memoha-events-reminders.md) | Sự kiện dương/âm, lịch 08:00 Việt Nam, email nhắc có chống gửi trùng |
| 4 | [Quà tặng và danh mục](2026-10-27-memoha-gifts.md) | Kế hoạch quà, admin nhập link thủ công, gợi ý và redirect affiliate |
| 5 | [Quyền riêng tư và vòng đời tài khoản](2026-10-27-memoha-privacy-account.md) | Quick Blur, cài đặt consent, xuất/xóa dữ liệu |
| 6 | [Vận hành và phát hành beta](2026-10-27-memoha-beta-release.md) | Compose production, backup/restore, hiệu năng và cổng G-01…G-08 |

## Quyết định đề xuất để plan có thể thực thi

- `ReminderDeliveries` là hàng đợi và nguồn trạng thái duy nhất **cho email nhắc**. Auth email gửi qua callback Better Auth và SMTP đã cấu hình; không tạo `EmailOutbox` thứ hai cho cùng reminder. Khi cần transactional outbox cho loại email khác, viết một quyết định mới.
- MVP dùng duy nhất `Asia/Ho_Chi_Minh` và bỏ `UserSettings.timezone_id`; 29/2 dương lịch lặp vào 28/2 ở năm không nhuận.
- `CatalogGiftTags` có `tag_type` LIKE/TABOO; thẻ TABOO của người nhận loại sản phẩm nếu khớp **bất kỳ** tag mô tả sản phẩm. EventCompletions lưu từng occurrence đã xác nhận để timeline không coi event tương lai là tương tác.
- Ngày sinh lưu trong hồ sơ xuất hiện trên lịch/dashboard; email nhắc yêu cầu tạo event riêng. UI hồ sơ có hành động tạo event sinh nhật từ ngày đã lưu, không âm thầm tạo job/email khi người dùng chỉ lưu hồ sơ.
- Email local dùng SMTP sink (Mailpit); email production chỉ cấu hình sau G-04. Affiliate host allowlist local dùng host thử nghiệm, production chỉ mở host của chương trình đã được duyệt. Những cấu hình local không được coi là bằng chứng vượt gate beta.
- Các quyết định trên được ghi vào SRS/TDD phiên bản kế tiếp ở Task 1 của plan nền dữ liệu, **trước migration đầu tiên**; các link tới v3.6/v1.1 trong plan là baseline để đối chiếu. G-01…G-08 là cổng **trước public beta**, không phải điều kiện viết code local.

## Điểm dừng và nghiệm thu

Sau từng plan, chạy test liên quan, typecheck, build và review diff trước khi tiếp tục. Không dùng dữ liệu cá nhân thật trên môi trường local. Chỉ mở đăng ký công khai khi toàn bộ sáu plan và G-01…G-08 hoàn tất, có biên bản kết quả và những thay đổi TDD/SRS nêu trên đã được duyệt.
