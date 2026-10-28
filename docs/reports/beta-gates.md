# Cổng phát hành beta công khai

Cập nhật gần nhất: 2026-10-28. Public signup **chưa được phép mở**: cả tám gate hiện ở trạng thái OPEN. `npm run beta:check` đọc `beta-gates.json` và trả lỗi khi thiếu gate, owner/ngày/evidence hoặc trạng thái PASS. Draft quyền riêng tư/điều khoản nằm ở `docs/privacy-policy.vi.md` và `docs/terms.vi.md`; không được công bố trước khi duyệt.

Production Compose mặc định `PUBLIC_SIGNUP_ENABLED=false`; Better Auth từ chối cả direct signup API khi cờ này chưa bật. Chỉ đổi sang `true` sau khi `npm run beta:check` thành công và hồ sơ PASS đã được rà soát.

| Gate | Owner | Trạng thái | Bằng chứng / việc còn lại |
|---|---|---|---|
| G-01 Tuổi và dữ liệu người khác | Hoàng + tư vấn pháp lý | OPEN | Chờ duyệt pháp lý về tuổi 16+, dữ liệu người liên quan dưới 16 tuổi và dữ liệu nhạy cảm. |
| G-02 Chính sách dữ liệu | Hoàng | OPEN | Chốt retention, subprocessors, luồng xuyên biên giới, email provider và backup; công bố chính sách. |
| G-03 SQL production | Hoàng | OPEN | Local SQL Developer không thay thế xác minh SQL Express trên EC2 x86-64/distro được hỗ trợ. |
| G-04 Email delivery | Hoàng + nhà cung cấp email | OPEN | Mailpit local pass; cần sender production, DNS/SPF/DKIM, deliverability, rate limits và xử lý UNKNOWN. |
| G-05 Lịch âm/dương | Hoàng + người rà soát lịch Việt Nam | OPEN | Golden fixture/test local có; cần rà soát độc lập ngày biên, tháng nhuận và fallback. |
| G-06 Affiliate | Hoàng + chương trình affiliate | OPEN | Cần xác nhận chương trình, host/link production, disclosure và quy trình link hỏng. |
| G-07 RLS/session context | Hoàng + DBA | OPEN | Cần xác minh SQL CU, SESSION_CONTEXT/parallel plan, pool và cross-tenant trên host beta. |
| G-08 Better Auth/Google | Hoàng | OPEN | Email/password local đã kiểm; cần Google OAuth thật và rà soát trực tiếp API, token, grants production. |

Chi tiết có cấu trúc và ngày cập nhật nằm trong cùng thư mục ở `beta-gates.json`. Không đánh PASS từ mock hoặc kiểm thử local thay cho bằng chứng production/pháp lý.
