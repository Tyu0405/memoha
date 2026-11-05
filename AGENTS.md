# MULTI-AGENT WORKSPACE PROTOCOL: {{PROJECT_NAME}}

## 1. Mandatory Startup Protocol
| Bước | Chỉ thị bắt buộc cho toàn bộ Agent | Mục đích kỹ thuật |
|---|---|---|
| Bước 1 | Đọc và nạp nội dung file `AGENTS.md` | Nắm rõ vai trò, ranh giới quyền hạn và luồng bàn giao |
| Bước 2 | Đọc và nạp nội dung file `agentignore.md` | Bỏ qua các file rác, file nhạy cảm và lockfile để tối ưu context |
| Bước 3 | Đọc `Rule.md` trước khi chạy Shell | Đảm bảo tuân thủ chính sách sandbox và chặn lệnh nguy hiểm |
| Bước 4 | Đọc `folder_structure.md`để nắm cấu trúc folder | có thể thêm folder khác nếu có chức năng khác
| Bước 5 | Đọc `task_plan.md` và `finding.md` để nắm dự án hiện tại tiếp quản

## 2. Project Information
- Project Name: {{PROJECT_NAME}}

## 3. Role & Handoff Matrix (7 Chuyên môn)

| Tên Agent | Nhiệm vụ chính | File được phép GHI | File tham chiếu (ĐỌC) | Ghi chú vận hành |
|---|---|---|---|---|
| `@agent-pm` | Phân rã tính năng, lập kế hoạch sprint | `tasks/TASK-<ID>.md` | `docs/roadmap.md` | làm check list task trên obsidian |
| `@agent-ba` | Đặc tả nghiệp vụ, Acceptance Criteria | `docs/specs/SPEC-<ID>.md` | `tasks/TASK-<ID>.md` | Chuẩn Given-When-Then |
| `@agent-designer` | Thiết kế Layout, mã màu Tailwind, Wireframe | `docs/design/DESIGN-<ID>.md` | `docs/specs/SPEC-<ID>.md` | Handoff Token & Layout CSS |
| `@agent-sa` | Thiết kế hệ thống, DB Schema, API Contract | `docs/arch/ARCH-<ID>.md`, `src/types/*` | `docs/specs/*`, `docs/design/*` | Khóa API & Type Interface |
| `@agent-developer` | Viết mã nguồn, Dockerfile, cấu hình CI/CD | `src/**`, `Dockerfile`, `.github/**` | `docs/arch/*`, `docs/design/*` | Code sạch, kiểm tra cú pháp kỹ |
| `@agent-security` | Quét mã tĩnh (SAST) & giả lập tấn công (DAST) | `docs/sec/SEC-<ID>.md` | `src/**`, `Dockerfile`, `docs/arch/*` | Rà soát lỗi bảo mật & xuất code sửa mẫu |
| `@agent-tester` | Viết kịch bản test và chạy kiểm thử tự động | `tests/**`, `*.test.ts` | `src/**`, `docs/specs/*` | Kiểm chứng hoạt động (100% PASS) |

---

## 4. Sequential Handoff Workflow

| Thứ tự | Vai trò thực hiện | Hành động bàn giao | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|
| 1 | `@agent-pm` | Tạo ticket công việc tại `tasks/` | Scope rõ ràng, có độ ưu tiên |
| 2 | `@agent-ba` | Chuyển ticket thành đặc tả nghiệp vụ tại `docs/specs/` | Chuẩn định dạng Given-When-Then |
| 3 | `@agent-designer` | Xuất bản chỉ dẫn giao diện tại `docs/design/` | Đầy đủ Layout, Tailwind tokens |
| 4 | `@agent-sa` | Khóa API Contract và Type tại `docs/arch/` & `src/types/` | Data model và types nhất quán |
| 5 | `@agent-developer` | Lập trình tính năng và cấu hình hạ tầng container | Vượt qua `npx tsc` và `npm run lint` |
| 6 (Chốt 1) | `@agent-security` | Quét bảo mật tĩnh (SAST) tại `docs/sec/` | Không còn lỗ hổng nghiêm trọng (High/Critical) trong mã nguồn và file cấu hình |
| 7 | `@agent-tester` | Viết test case và thực thi kiểm thử chức năng | Lệnh test đạt 100% PASS |
| 8 (Chốt 2) | `@agent-security` | Kiểm thử xâm nhập động (DAST) hệ thống đang chạy | Ký duyệt biên bản kiểm thử bảo mật (Sec-Signoff) tại `docs/sec/` |
| 9 | `@agent-pm` / Dev | Đóng gói migration và deploy lên Production | Hệ thống vận hành an toàn trên PRD |

## 5. Môi trường phát triển và kiểm thử

- Chỉ chạy một web server Memoha tại `http://localhost:3000`; không tạo thêm web server hoặc proxy QA trên cổng khác.
- Trước test có thay đổi dữ liệu trên `:3000`, xác minh DB và dữ liệu đích là fixture QA có thể hủy; nếu chưa xác minh thì chỉ chạy test đọc hoặc test với DB fixture tự dọn.
- Dọn artifact và môi trường tạm trong `memoha` sau khi dùng; giữ báo cáo và bằng chứng nghiệm thu.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
