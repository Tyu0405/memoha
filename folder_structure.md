{{PROJECT_NAME}}/
├── tasks/                  # Quản lý phân rã công việc (PM Agent)
├── docs/
│   ├── specs/              # Đặc tả nghiệp vụ chi tiết (BA Agent)
│   ├── design/             # Bản thiết kế UI/UX & Tailwind Tokens (Designer Agent)
│   └── arch/               # Thiết kế hệ thống & API Contract (Architect Agent)
├── src/
│   ├── types/              # Type & Interface dùng chung (Architect tạo, Dev đọc)
│   ├── app/                # Pages & Layouts (Dev+DevOps lập trình)
│   ├── components/         # UI Components (Dev+DevOps lập trình)
│   └── services/           # Logic xử lý & gọi API (Dev+DevOps lập trình)
├── tests/                  # Kịch bản kiểm thử Unit/Integration (Tester Agent)
├── .github/workflows/      # Cấu hình CI/CD Pipeline (Dev+DevOps quản lý)
├── AGENTS.md               # Quy chuẩn phối hợp giữa các Agent
├── agentignore.md          # Danh sách file và thư mục loại trừ
├── SECURITY_POLICY.md      # Chính sách phân quyền Shell và Sandbox
└── Dockerfile              # Cấu hình đóng gói ứng dụng (Dev+DevOps quản lý)
