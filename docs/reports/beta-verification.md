# Báo cáo xác minh beta

Ngày chạy: 2026-10-28. Đây là xác minh local; không phải chấp thuận mở beta công khai.

## Môi trường

- Máy: Windows x64; Node.js 24.21.0; Docker Desktop.
- CSDL: Microsoft SQL Server 2022 RTM-CU27-GDR (16.0.4305.5), Developer Edition, x86-64 trên Ubuntu 22.04.5 container, loopback port 14333.
- Email: Mailpit local, SMTP 127.0.0.1:1025, UI 127.0.0.1:8025.
- App: production standalone build qua Caddy TLS nội bộ, chỉ bind loopback. Đây là mô phỏng local, không phải EC2.
- Trình duyệt: Chromium headless, mobile viewport 390×844 cho LCP; 360×800 cho responsive/a11y. Không giả lập throttling CPU/mạng hay thiết bị vật lý.
- Perf: 20 user/session giả chạy đồng thời; mỗi user có 50 hồ sơ, 500 notes, 200 events. Mỗi session gọi tuần tự 4 API trong 5 vòng; runner đọc hết response body. Có 100 mẫu/API, không tính OAuth/email.

## Kết quả

| Phép kiểm | Ngưỡng | Kết quả |
|---|---:|---|
| SMTP→Mailpit thật và trạng thái DB | thư nhận được, row SENT | PASS: worker DB test 7/7; gồm SMTP local thật. |
| a11y, 360 px, labels, keyboard focus, reduced motion, text contrast | WCAG AA: 4.5:1 thường / 3:1 chữ lớn | PASS: 3/3 E2E. Scanner trên visible leaf text của các màn user phát hiện text xám nhạt; đã chỉnh màu và chạy lại đạt. Admin được kiểm viewport/labels/focus. Đây là scanner tự viết, chưa phải kiểm toán WCAG độc lập. |
| API p95 với 20 phiên | ≤800 ms | PASS local: dashboard **586 ms**, relatives **490 ms**, events **551 ms**, timeline **484 ms**. 100 response/API; 0 lỗi. |
| Dashboard mobile LCP p75 | ≤2.5 s | PASS local: p75 **32 ms**, 5 mẫu **84, 24, 32, 28, 32 ms**, viewport 390×844, Chromium headless production build. |
| Log fixture (note/TABOO/token/affiliate query) | không có match | PASS: safe fixture 0 match; unsafe fixture nhận diện đủ 4 loại. Đây là kiểm tra fixture, không phải kiểm toán log production. |
| AWS restore / sender production | theo runbook / inbox công khai | CHƯA XÁC MINH. |

## Đọc kết quả

- SMTP local chứng minh app gửi được tới Mailpit và cập nhật trạng thái cơ sở dữ liệu; không chứng minh thư tới inbox công khai.
- Số liệu API đến từ máy local và TLS proxy nội bộ; không suy rộng thành SLA EC2 hoặc trải nghiệm mạng di động. Runner đã xác nhận đúng 20 phiên (không phải 80 request đồng thời) và đo cả body.
- LCP headless không có CPU/network throttling; cần đo lại trên thiết bị/mạng đại diện beta trước public launch.
- Việc query API sự kiện trước đây bị N+1 (5 truy vấn cho 2 event trong test); hiện dùng một truy vấn JOIN và benchmark events p95 551 ms.
- Cross-account boundary được kiểm trong SQL Server integration suite (tenant/RLS tests trong full suite); performance data chỉ tạo bằng tài khoản synthetic và đã cleanup, không để lại `memoha-perf-*` users.
- G-01…G-08 hiện OPEN; xem `beta-gates.md`.

## Chạy lại phép đo local

Trong PowerShell, build rồi chép static assets như production Docker image; chạy standalone server từ `.next/standalone` với `BETTER_AUTH_URL=https://localhost:8443`, `BETTER_AUTH_SECRET` chỉ dùng cho local và `.env.local` theo đường dẫn tuyệt đối. Caddyfile cho proxy TLS local là `tests/perf/Caddyfile`; chạy container Caddy trên `127.0.0.1:8443` reverse proxy tới app `127.0.0.1:3001`, rồi lấy CA local qua `docker cp` vào `.perf-caddy/root.crt`.

Đặt `PERF_BASE_URL=https://localhost:8443`, `PERF_SEED_URL=http://127.0.0.1:3001`, `PERF_AUTH_ORIGIN=https://localhost:8443` và `NODE_EXTRA_CA_CERTS` tới CA root. Chạy `npm run perf:seed`, `npm run perf:load`, `npm run test:e2e -- tests/e2e/dashboard.spec.ts`, sau đó luôn `npm run perf:cleanup` và dừng Caddy/app local. Seed/cleanup từ chối DB không phải localhost.
