# Memoha Beta Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đóng gói, kiểm thử và vận hành Memoha trên EC2 một máy theo TDD, chỉ mở public beta khi các gate có bằng chứng đạt.

**Architecture:** Một image Node.js chạy web hoặc worker; Compose nối proxy, web, worker và SQL Server Express trên mạng nội bộ. Migration job có DB identity riêng chạy trước app; backup mã hóa ra S3 và restore drill được ghi nhận. Release script chỉ đưa image mới phục vụ sau khi migration và smoke test đạt.

**Tech Stack:** Node.js 24 LTS Debian slim x86-64, Next.js 16, Docker Compose, Caddy/reverse proxy được chọn, SQL Server 2022 Express production, AWS EC2/EBS/S3/SSM, PowerShell local + shell Linux deploy, Playwright.

**Spec:** [SRS v3.6](../../MEMOHA-SRS-V3.6.md) NFR-02/04/05/07 và §5.3; [TDD v1.1](../../MEMOHA-TDD-V1.1.md) §§8–12, G-01…G-08.

## Global Constraints

- Production SQL Server phải là **Express** trên EC2 **x86-64** và host/distro được hỗ trợ; Developer chỉ cho local/test. Không publish port 1433.
- TLS **1.2+**; Security Group public chỉ 80/443; secret từ SSM SecureString/instance role vào file chỉ service cần dùng, không commit/log/image.
- Migration chạy một lần trước web/worker với `app_migrator`; runtime không có DDL/SA/db_owner. Production build từ lockfile.
- Backup đề xuất daily encrypted S3, retention khởi điểm **14 ngày**; mục tiêu beta đề xuất **RPO ≤24h, RTO ≤4h** phải được chốt và chứng minh bằng drill.
- Nghiệm thu: **20 phiên đồng thời**, dữ liệu mẫu **50 hồ sơ/500 notes/200 events mỗi tài khoản**, API p95 ≤800 ms (không tính OAuth/email), dashboard LCP p75 ≤2.5 s trên cấu hình mobile ghi lại.
- Responsive **360 px–desktop**; chữ thường tương phản **≥4.5:1**, chữ lớn/UI **≥3:1**; thao tác chính dùng bàn phím và trạng thái không chỉ bằng màu.
- G-01…G-08 là điều kiện phát hành; các việc cần user/tư vấn/nhà cung cấp bên ngoài được ghi là chưa đạt cho tới khi có evidence, không suy diễn từ local mock.

## Review Focus

- Compose production vô tình mở 1433 hoặc gắn secret sai service: kiểm config trả FAIL (Task 1).
- Migration lỗi sau backup nhưng trước app: phiên bản cũ còn chạy, app mới không start (Task 2).
- Backup có file nhưng không restore được: drill FAIL, gate release chưa đạt (Task 3).
- 20 phiên đồng thời làm pool cạn hoặc dashboard N+1: p95/LCP vượt ngưỡng phải chặn beta hoặc xử lý (Task 4).
- Thiếu bằng chứng tuổi/Google/SES/affiliate/RLS: gate tương ứng vẫn OPEN dù build và smoke PASS (Task 5).

---

## File map

- `Dockerfile`, `compose.prod.yml`, `Caddyfile`, `.env.production.example`, `src/app/api/health/route.ts`, `scripts/check-compose.mjs`, `tests/ops/compose.test.ts`: image/Compose/health và policy.
- `deploy/release.sh`, `deploy/migrate.sh`, `tests/ops/release.test.ts`: backup trước migration quan trọng, migration một lần, smoke/rollback image.
- `deploy/backup.sh`, `deploy/restore-drill.sh`, `docs/runbooks/backup-restore.md`, `tests/ops/backup.test.ts`: backup encrypted, S3/retention, restore.
- `tests/e2e/a11y.spec.ts`, `tests/perf/api-load.mjs`, `tests/perf/dashboard.spec.ts`, `docs/reports/beta-verification.md`: responsive/keyboard/contrast/perf/log review.
- `docs/reports/beta-gates.md`, `docs/runbooks/incident.md`: bằng chứng G-01…G-08, hành động khi fail, owner/date/link evidence.

### Task 1: Production image/Compose và health

**Files:** Tạo Dockerfile/Compose/Caddyfile/health/checker và `tests/ops/compose.test.ts`.

**Interfaces:** Produces `GET /api/health -> { status: 'ok' | 'degraded' }` không trả secret; `docker compose -f compose.prod.yml config --format json` là đầu vào checker.

- [x] **Step 1: Viết test đỏ** `compose.test.ts`: ban đầu FAIL vì chưa có env/Compose; sau đó kiểm tra 80/443, không publish DB, network riêng, secret file, health payload và x86-64.
- [x] **Step 2: Chạy** test trước implement; **expected:** FAIL.
- [x] **Step 3: Implement** multi-stage Node 24 image, Caddy TLS, SQL Server Express custom secret entrypoint, EBS bind volume, migration dependency, service health và local smoke override dùng Developer SQL.
- [x] **Step 4: Chạy** Compose config/security checker, `docker build .`, SQL Express image build, `npm test` 94/94, typecheck; **expected:** PASS. Local override chỉ expose SQL trên loopback.
- [x] **Step 5: Commit** với message `feat: package private production stack`.

### Task 2: Migration/release an toàn

**Files:** Tạo deploy scripts và `tests/ops/release.test.ts`; dùng migration runner plan 1.

**Interfaces:** Produces `deploy/release.sh <image-digest>`; dùng image digest chứ không dùng `latest`; migration lock/checksum đã có.

- [x] **Step 1: Viết test đỏ**: migration lỗi thì không đổi image web/worker; migration thành công rồi smoke fail thì giữ image trước và báo failure; script không tự chạy down migration destructive; chỉ `app_migrator` có DDL.
- [x] **Step 2: Chạy** `npm test -- tests/ops/release.test.ts`; **expected:** FAIL.
- [x] **Step 3: Implement** release theo thứ tự backup khi schema đổi quan trọng → migration một lần → web/worker image mới → health/smoke → giữ digest cũ để rollback app; không sửa DB bằng rollback mù.
- [x] **Step 4: Chạy** release tests với Docker/curl giả lập và production/local Compose config; **expected:** PASS, migration/smoke failure paths đều được kiểm chứng. Smoke trên Compose thật cần registry digest hợp lệ và chưa chạy.
- [x] **Step 5: Commit** với message `feat: gate releases on migrations and smoke checks` (`cfba230`).

### Task 3: Backup và restore drill

**Files:** Tạo backup/restore scripts, runbook và `tests/ops/backup.test.ts`.

**Interfaces:** Produces `deploy/backup.sh` và `deploy/restore-drill.sh <backup-object-key>`; output là timestamp, checksum, restore duration, row-count sanity, kết quả PASS/FAIL không chứa dữ liệu người dùng.

- [x] **Step 1: Viết test đỏ**: backup lỗi không upload, checksum sai không restore, restore vào DB tạm và lỗi gửi metadata tới SNS.
- [x] **Step 2: Chạy** `npm test -- tests/ops/backup.test.ts`; **expected:** FAIL trước khi có scripts.
- [x] **Step 3: Implement** backup full qua SQL Server, SHA-256 + S3 SSE-KMS, lifecycle 14 ngày, SNS failure metadata; restore vào DB tạm, xác thực checksum/schema/migration rows rồi xóa DB tạm. Có systemd daily timer.
- [x] **Step 4: Chạy** ops tests và local SQL Server backup/restore thật; **expected:** PASS. Local restore kiểm tra 19 bảng/10 migration rows; AWS S3/KMS/SNS drill vẫn OPEN.
- [x] **Step 5: Commit** với message `feat: add verifiable backup and restore`.

### Task 4: Nghiệm thu giao diện, hiệu năng và log

**Files:** Tạo e2e a11y, perf scripts và `docs/reports/beta-verification.md`.

**Interfaces:** Produces báo cáo cấu hình máy/browser/mạng, số liệu p95/LCP, kết quả cross-account, keyboard/contrast và log review. Scripts chỉ dùng tài khoản/dữ liệu giả.

- [x] **Step 1: Viết test đỏ**: e2e keyboard/focus/label cho các màn SCR-U01…05/SCR-A01; chạy 20 session seed 50/500/200 và assert API p95 ≤800 ms; dashboard mobile p75 LCP ≤2.5 s; scan log fixture không có note/TABOO/token/affiliate query nhạy cảm.
- [x] **Step 2: Chạy** `npm run test:e2e -- tests/e2e/a11y.spec.ts` và perf scripts; **expected:** FAIL trước khi seed/harness hoàn chỉnh.
- [x] **Step 3: Implement** seed giả, runner đo và report; sửa đúng bottleneck/a11y phát hiện, không hạ ngưỡng để qua test; ghi phần OAuth/email loại khỏi API p95.
- [x] **Step 4: Chạy** e2e/perf trên môi trường nghiệm thu được ghi cấu hình; **expected:** PASS hoặc report FAIL có số liệu và issue cần sửa trước beta.
- [x] **Step 5: Commit** với message `test: verify beta accessibility and performance`.

### Task 5: Đóng G-01…G-08 và quyết định mở beta

**Files:** Tạo `docs/reports/beta-gates.md`, `docs/runbooks/incident.md`; cập nhật chính sách/terms và report xác minh.

**Interfaces:** `beta-gates.md` có mỗi gate: owner, trạng thái OPEN/PASS, bằng chứng link/file, ngày, rủi ro còn lại; public signup chỉ mở khi cả tám PASS.

- [x] **Step 1: Tạo bảng gate mặc định OPEN** và test/check script từ chối release-public khi bất kỳ gate OPEN hoặc evidence rỗng.
- [x] **Step 2: Chạy** gate checker; **expected:** FAIL có danh sách gate còn mở.
- [x] **Step 3: Thu thập bằng chứng** có thể lấy local và ghi rõ phần thiếu: G-01/02 chờ legal/privacy/retention approval; G-03 local Developer, chưa host EC2 Express; G-04 Mailpit local, chưa sender/inbox thật; G-05 fixture/test, chờ rà soát độc lập; G-06 local allowlist, chờ affiliate thật; G-07 CU27 local, host/pool evidence thiếu; G-08 direct API/email local, Google thật/grants production thiếu. Mọi gate giữ OPEN tới evidence thật.
- [x] **Step 4: Chạy** gate checker, full test/build/smoke; **expected:** checker chặn public signup vì gates còn OPEN; full local test/build/health PASS, signup production default false.
- [ ] **Step 5: Commit** báo cáo/runbook với message `docs: record beta release evidence`.

## Self-review / handoff

NFR-02/04/05/07 và mọi G-01…G-08 có phép kiểm/evidence. Plan này không tự triển khai AWS nếu account/domain/provider chưa sẵn hoặc gate pháp lý chưa duyệt; phần local vẫn có thể nghiệm thu độc lập.
