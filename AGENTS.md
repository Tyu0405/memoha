# MULTI-AGENT WORKSPACE PROTOCOL: MEMOHA

## 1. Mandatory Startup Protocol
| Bước | Chỉ thị bắt buộc cho toàn bộ Agent | Mục đích kỹ thuật |
|---|---|---|
| Bước 1 | Đọc và nạp nội dung file `AGENTS.md` | Nắm rõ vai trò, ranh giới quyền hạn và luồng bàn giao |
| Bước 2 | Đọc và nạp nội dung file `agentignore.md` | Bỏ qua các file rác, file nhạy cảm và lockfile để tối ưu context |
| Bước 3 | Đọc `Rule.md` trước khi chạy Shell | Đảm bảo tuân thủ chính sách sandbox và chặn lệnh nguy hiểm |
| Bước 4 | Đọc `folder_structure.md` để nắm cấu trúc folder | Có thể thêm folder khác nếu có chức năng khác |
| Bước 5 | Đọc kế hoạch và phát hiện hiện hành trên Google Drive Memoha (Documents/Repository) để tiếp quản |

## 2. Project Information
- Project Name: Memoha
- Core URL: `http://localhost:3000`
- Control Center URL: `http://localhost:8888` (DevOps & Control Center)
- Production Domain: `https://memoha.giaiphapmktvn.id.vn` (EC2 IP: 52.62.76.122, Tailscale IP: 100.74.43.13)

## 3. Role & Handoff Matrix (9 Chuyên môn / 3 Developers)

| Tên Agent | Nhiệm vụ chính | File được phép GHI | File tham chiếu (ĐỌC) | Ghi chú vận hành |
|---|---|---|---|---|
| `@agent-pm` | Phân rã tính năng, lập kế hoạch sprint, cấp khóa Lock | `Drive:Documents/Repository/tasks/TASK-<ID>.md` | `Drive:Documents/Shared/specs/*` | Khóa ALLOWED_PATHS / FORBIDDEN_PATHS |
| `@agent-ba` | Đặc tả nghiệp vụ, Acceptance Criteria | `Drive:Documents/Shared/specs/SPEC-<ID>.md` | `Drive:Documents/Repository/tasks/TASK-<ID>.md` | Chuẩn Given-When-Then |
| `@agent-designer` (`UI/UX`) | Thiết kế Layout, mã màu Tailwind, Wireframe | `Drive:Documents/Repository/docs/design/DESIGN-<ID>.md` | `Drive:Documents/Shared/specs/SPEC-<ID>.md` | Handoff Token & Layout CSS |
| `@agent-sa` | Thiết kế hệ thống, DB Schema, API Contract | `Drive:Documents/Repository/docs/arch/ARCH-<ID>.md`, `src/types/*` | `Drive:Documents/Shared/specs/*`, `Drive:Documents/Repository/docs/design/*` | Khóa API & Type Interface |
| `@agent-dev1` (`Developer`) | Core Backend, DB Schema, Worker, OpenBot Runtime | `src/server/**`, `src/worker/**`, `drizzle/**` | `Drive:Documents/Repository/docs/arch/*`, `Drive:Documents/Shared/specs/*` | Chỉ sửa backend & DB schema |
| `@agent-dev2` (`Developer 2`) | Frontend UI, Pages, Components, Control Center Web-UI | `src/app/**`, `src/components/**`, `ops-control/**` | `Drive:Documents/Repository/docs/design/*`, `Drive:Documents/Shared/specs/*` | Phụ trách toàn bộ giao diện & dashboard :8888 |
| `@agent-dev3` (`Developer 3`) | DevOps, EC2/Tailscale, Docker, Systemd, Backup & Health Gate | `Dockerfile*`, `docker-compose*`, `/srv/ops/*` | `Drive:Documents/Repository/docs/arch/*`, `Drive:Documents/Shared/specs/*` | Quản lý hạ tầng, deploy, migrate và health gate |
| `@agent-security` | Quét mã tĩnh (SAST) & giả lập tấn công (DAST) | `Drive:Documents/Repository/docs/sec/SEC-<ID>.md` | `src/**`, `Dockerfile`, `Drive:Documents/Repository/docs/arch/*` | Rà soát lỗi bảo mật & xuất code sửa mẫu |
| `@agent-tester` (`QA`) | Viết kịch bản test và chạy kiểm thử tự động | `tests/**`, `*.test.ts` | `src/**`, `Drive:Documents/Shared/specs/*` | Kiểm chứng hoạt động (100% PASS) |

---

## 3.1 Multi-Dev Isolation & Coordination Protocol

Chi tiết spec: Google Drive Memoha, `Documents/Shared/specs/DEV-COORDINATION-RULES.md`
1. **Phân vùng độc quyền**: Không dev nào được sửa đè vào file thuộc domain của dev khác.
2. **Task Lock Protocol**: Mọi task PM giao bắt buộc kèm `ALLOWED_PATHS` và `FORBIDDEN_PATHS`.
3. **Single-Writer Gate**: Tại một thời điểm chỉ 1 Dev được chỉ định chạy git commit/push, db migrate hoặc docker compose restart.
4. **Health Gate**: Sau mỗi đợt triển khai, bắt buộc kiểm tra `/api/health` trả HTTP 200 trước khi bàn giao.

---

## 4. Sequential Handoff Workflow

| Thứ tự | Vai trò thực hiện | Hành động bàn giao | Tiêu chí hoàn thành (Gate) |
|---|---|---|---|
| 1 | `@agent-pm` | Tạo ticket Linear và kế hoạch trên Drive kèm Lock Paths | Scope rõ ràng, phân vùng Dev1 / Dev2 / Dev3 |
| 2 | `@agent-ba` | Chuyển ticket thành đặc tả nghiệp vụ trên Drive Memoha | Chuẩn định dạng Given-When-Then |
| 3 | `@agent-designer` | Xuất bản chỉ dẫn giao diện trên Drive Memoha | Đầy đủ Layout, Tailwind tokens |
| 4 | `@agent-sa` | Khóa API Contract trên Drive Memoha và Type trong `src/types/` | Data model và types nhất quán |
| 5 | `@agent-dev1` / `@agent-dev2` / `@agent-dev3` | Lập trình tính năng theo đúng ALLOWED_PATHS | Vượt qua `npx tsc` và `npm run lint` |
| 6 (Chốt 1) | `@agent-security` | Lưu báo cáo quét bảo mật tĩnh (SAST) trên Drive Memoha | Không còn lỗ hổng nghiêm trọng (High/Critical) |
| 7 | `@agent-tester` | Viết test case và thực thi kiểm thử chức năng | Lệnh test đạt 100% PASS |
| 8 (Chốt 2) | `@agent-security` | Kiểm thử xâm nhập động (DAST) hệ thống đang chạy | Ký duyệt biên bản kiểm thử bảo mật trên Drive Memoha |
| 9 | `@agent-dev3` / `@agent-pm` | Đóng gói migration, verify health gate và deploy | Hệ thống vận hành an toàn trên PRD |

## 5. Mô hình 2 Môi trường Song song (Production & Staging) và Quy trình Nhánh Git

- **Production (`/srv/memoha`, cổng `http://localhost:3000` / `100.74.43.13:3000`, DB `memoha`, nhánh chính hiện tại `feature/memoha-events-reminders`)**: Môi trường chạy thật giữ ổn định tuyệt đối; không code hoặc test trực tiếp trên Production.
- **Staging song song (`/srv/memoha-staging`, cổng `http://localhost:3001` / `100.74.43.13:3001`, DB độc lập `memoha_staging`, nhánh Git riêng `staging` đẩy lên `origin/staging`)**: Toàn bộ phát triển tính năng mới, migration thử nghiệm, build và kiểm thử QA + Security thực hiện tại `/srv/memoha-staging` và push lên nhánh `origin/staging`.
- **Điều kiện Merge & Release**: Chỉ khi kiểm thử trên Staging `:3001` hoàn toàn không lỗi (`GET /api/health` trả HTTP 200, QA & Security Pass) mới được `git merge` từ `staging` vào nhánh chính hiện tại (`feature/memoha-events-reminders`) và cập nhật sang Production `:3000`. Không tạo thêm môi trường rác thứ 3.

## 6. Quy tắc Tuân thủ Pháp luật Việt Nam Bắt buộc (Legal-First by Design)

- Toàn bộ tính năng, luồng xử lý dữ liệu cá nhân, giao diện, nội dung, tiếp thị liên kết và AI của dự án Memoha bắt buộc tuân thủ pháp luật Việt Nam hiện hành (Luật BVDLCN, Nghị định 356/2025/NĐ-CP, Luật TMĐT, Luật Quảng cáo sửa đổi, Luật Bảo vệ quyền lợi người tiêu dùng, Luật An ninh mạng).
- Trước khi đề xuất bất kỳ phương án nghiệp vụ, kiến trúc kỹ thuật hay thiết kế giao diện nào, các Agent (`@agent-pm`, `@agent-ba`, `@agent-sa`, `@agent-designer`, `@agent-dev*`) bắt buộc nghiên cứu và đối chiếu quy định pháp luật Việt Nam trước (kết hợp skill `vn-law-check`) để phòng ngừa vi phạm ngay từ đầu.
- Kiểm tra tuân thủ pháp lý là điều kiện nghiệm thu bắt buộc của `@agent-tester`, `@agent-security` và `@agent-pm` trước khi đóng task hoặc bàn giao cho PO.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Lưu trữ tài liệu dự án trên Google Drive

- Chỉ thao tác trong folder dự án được PO chỉ định và các folder con; tuyệt đối không tạo, sửa, di chuyển hoặc xóa trong folder khác. Memoha: https://drive.google.com/drive/folders/1-0Y6BSUrLf5tTgZv0Z9lQjA4PeRpPQGs .
- Tài liệu/spec, thiết kế, kế hoạch và báo cáo dùng bản chính trên Drive; không tiếp tục lưu bản dài hạn trên server. Chỉ dùng bản tạm trong memoha khi cần rồi dọn sau khi xác minh bản Drive đầy đủ.
- Tài liệu chuyển từ Shared/specs nằm tại Documents/Shared/specs; phiên bản cũ từ repo và agent giữ riêng tại Documents/Repository và Documents/Agent-Handoffs. Khi sửa tài liệu, cập nhật đúng bản hiện hành, không tự gộp các phiên bản khác nội dung.
- Chỉ xóa tài liệu local đã xác minh chuyển đủ lên Drive; giữ mã nguồn, dữ liệu và cấu hình/chỉ dẫn cần cho vận hành. Không thay quyền chia sẻ Drive.
