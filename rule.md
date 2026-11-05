# 🛡️ SECURITY & EXECUTION POLICY: {{PROJECT_NAME}}

## 1. General Mode
- Execution Mode: `sandboxed`
- Environment Restriction: Toàn bộ lệnh shell chỉ được chạy trong phạm vi thư mục dự án `{{PROJECT_NAME}}`. Nghiêm cấm truy cập thư mục gốc của hệ điều hành.

## 2. File Protection Policy

| Nhóm chính sách | Danh sách file & đường dẫn áp dụng | Hành vi bắt buộc của Agent |
|---|---|---|
| **Deny Read & Write (Cấm truy cập tuyệt đối)** | `.env`, `.env.*`, `*.pem`, `*.key`, `secrets/**` | Không đọc nội dung, không ghi đè, không in nội dung ra terminal log. |
| **Read Only (Chỉ đọc, cấm chỉnh sửa)** | `package-lock.json`, `pnpm-lock.yaml`, `tsconfig.json` | Được phép đọc để kiểm tra dependency, nghiêm cấm tự ý sửa đổi hoặc xóa bỏ. |

## 3. Shell Execution Policy

### A. Allowed Commands (Tự động thực thi không cần hỏi)
| Lệnh được phép | Mục đích sử dụng |
|---|---|
| `git status` | Kiểm tra trạng thái file đang thay đổi |
| `git diff` | So sánh thay đổi mã nguồn trước khi bàn giao |
| `git log` | Đọc lịch sử commit gần nhất |
| `npm run test*` | Chạy test suite kiểm thử tính năng |
| `npm run lint` | Kiểm tra quy chuẩn cú pháp mã nguồn |
| `npx tsc*` | Kiểm tra lỗi tĩnh TypeScript (Typecheck) |

### B. Require Approval (Bắt buộc dừng lại chờ người dùng duyệt)
| Lệnh yêu cầu phê duyệt | Rủi ro kỹ thuật |
|---|---|
| `npm install*` / `pnpm add*` | Nguy cơ cài đặt gói phụ thuộc không rõ nguồn gốc hoặc xung đột phiên bản |
| `git commit*` | Cần xác nhận nội dung thay đổi trước khi ghi nhận vào lịch sử |
| `git push*` | Cần kiểm tra kỹ lưỡng trước khi đưa mã nguồn lên kho lưu trữ từ xa |

### C. Strictly Denied Patterns (Chặn cứng bằng Regex)
| Biểu thức Regex chặn cứng | Giải thích lệnh bị cấm |
|---|---|
| `rm\s+-r[f]?\s+(/\|\.\|\*)` | Lệnh xóa đệ quy mang tính phá hủy thư mục gốc hoặc toàn bộ repo |
| `git\s+push\s+.*--force` | Lệnh ghi đè lịch sử git gây mất dữ liệu của nhóm |
| `git\s+reset\s+--hard` | Lệnh hủy bỏ toàn bộ thay đổi chưa commit mà không thể khôi phục |
| `sudo\s+.*` | Lệnh yêu cầu đặc quyền quản trị viên hệ điều hành |
| `(curl\|wget)\s+.*\|\s*(sh\|bash)` | Lệnh tải script từ internet và thực thi trực tiếp trên shell |
