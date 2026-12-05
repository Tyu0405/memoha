# ĐẶC TẢ THIẾT KẾ GIAO DIỆN: MEMOHA · CONTROL CENTER
**Mã tài liệu:** `DESIGN-CONTROL-CENTER.md`  
**Phiên bản:** 2.0 (Mission Control Dark Edition)  
**Tác giả:** UI/UX Agent (`agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f`)  
**Bàn giao cho:** Developer 2 (`agent-8707b70a-1739-4034-93c9-f9e28cb8bd45`) & PM (`agent-37bee3e6-bf7c-47ab-82b8-9290f0075351`)  
**Mục tiêu áp dụng:** Cải tiến toàn diện dashboard vận hành `http://100.74.43.13:8888` (`ops-control/control-center.py`)  

---

## 1. TỔNG QUAN & MỤC TIÊU THIẾT KẾ (EXECUTIVE SUMMARY)

### 1.1. Bối cảnh
Memoha Control Center là trung tâm chỉ huy vận hành duy nhất (Single Pane of Glass) kết nối qua mạng nội bộ bảo mật Tailscale (`100.74.43.13:8888`), phục vụ đội ngũ kỹ sư (Dev 1, Dev 2, Dev 3, SA, PM, Sec, QA) và Quản trị viên để giám sát:
1. **System Health**: EC2 server metrics (CPU load, RAM 4GB, Swap 4GB, Disk storage), 3 Docker containers nòng cốt (`memoha-web-1`, `memoha-db-1`, `memoha-worker-1`), và Memoha Health Endpoint (`/api/health`).
2. **OpenBot Team**: Mạng lưới 10 AI Agents chuyên trách (PM, BA, SA, UI/UX, Dev 1, Dev 2, Dev 3, QA, Sec, Help-desk), liên kết mở OpenBot Web-GUI qua Tailscale (:6080), thống kê bộ nhớ dữ liệu (Memory SQLite DBs), tài liệu đặc tả dùng chung (Shared specs) và mốc đồng bộ gần nhất.
3. **Hermes Service**: Tiến trình AI agent cục bộ Hermes, danh mục devops skills và WebUI qua Tailscale (:8787).
4. **Quick Actions & Disaster Recovery**: Khởi động lại dịch vụ web/worker, xuất bản snapshot di trú toàn diện (Full Migration Snapshot), xem nhật ký log tức thời và hướng dẫn phục hồi thảm họa (Disaster Recovery runbook).

### 1.2. Vấn đề của giao diện hiện tại
- Bố cục thẻ phẳng đơn sơ, màu sắc thiếu tương phản và chưa có phân cấp thị giác (visual hierarchy).
- Các chỉ số quan trọng (RAM, Swap, Disk) chỉ hiển thị dạng văn bản thô, thiếu thanh tiến trình trực quan (visual gauges/progress bars).
- Lưới danh sách 10 Agent dạng danh sách gạch đầu dòng thô sơ, chưa làm nổi bật vai trò, trạng thái và đường tắt kích hoạt Web-GUI :6080.
- Các nút hành động nguy hiểm (Restart, Snapshot) chưa có phân cấp cảnh báo trực quan.
- Tiếng Việt trong mã nguồn cũ gặp lỗi hiển thị ký tự (encoding moji-bake).
- Thiếu cơ chế tự động làm mới mượt mà (Zero-Flicker Auto-Refresh) để theo dõi thời gian thực.

### 1.3. Triết lý thiết kế: "Mission Control Dark Mode"
- **High-Density, Zero-Clutter**: Tối ưu mật độ thông tin cao cho màn hình kỹ sư nhưng giữ khoảng thở và nhịp điệu thị giác rõ ràng.
- **Hardware-Accelerated Dark Theme**: Sử dụng bảng màu Dark Ops hiện đại (nền `#0a0f1d`, card `#111827`, viền `#1f2937`), bảo vệ thị giác khi trực ban đêm.
- **Pulsing Status Dots & Semantic Gauges**: Trạng thái hệ thống được nhận diện trong vòng 1 giây qua màu sắc chuẩn hóa (Xanh ngọc: Healthy/Active, Hổ phách: Warning/Busy, Đỏ: Critical/Offline, Tím/Lam: AI Mesh).
- **Zero External Dependencies**: 100% Pure Semantic HTML & Embedded CSS, không phụ thuộc internet CDN hay npm bên ngoài, hoạt động bền vững và bảo mật tuyệt đối trong Tailnet.

---

## 2. DESIGN TOKENS & SYSTEM GUIDELINES

### 2.1. Bảng màu (Color Palette)

| Mã Token | Giá trị Hex | Ứng dụng giao diện |
| :--- | :--- | :--- |
| `bg-root` | `#080C14` | Nền gốc toàn màn hình (Deep Void) |
| `bg-surface-1` | `#0E1422` | Nền thẻ chính, header, container panel |
| `bg-surface-2` | `#151E32` | Nền thẻ con, bảng dữ liệu, ô lệnh code block |
| `bg-surface-hover`| `#1C2842` | Hiệu ứng rê chuột trên thẻ và hàng bảng |
| `border-subtle` | `#1E2A42` | Đường viền ngăn cách nhẹ |
| `border-medium` | `#2D3E60` | Đường viền thẻ card, ô input, dropdown |
| `border-accent` | `#3B82F6` | Viền focus hoặc thẻ nổi bật |
| `text-primary` | `#F1F5F9` | Tiêu đề chính, số liệu metric hero |
| `text-secondary` | `#94A3B8` | Nhãn mô tả, thông số phụ, tiêu đề cột |
| `text-muted` | `#64748B` | Timestamp, chú thích, thông tin bổ trợ |
| `status-green` | `#10B981` | Running, Healthy, 200 OK, Ready (Xanh ngọc) |
| `status-green-bg` | `rgba(16, 185, 129, 0.12)` | Nền badge trạng thái tốt |
| `status-amber` | `#F59E0B` | Warning, Degraded, High Load >75% (Hổ phách) |
| `status-amber-bg` | `rgba(245, 158, 11, 0.12)` | Nền badge cảnh báo |
| `status-red` | `#EF4444` | Down, Critical, Unavailable, Load >90% (Đỏ) |
| `status-red-bg` | `rgba(239, 68, 68, 0.12)` | Nền badge sự cố |
| `status-purple` | `#8B5CF6` | OpenBot Agent Mesh, AI Services (Tím Neon) |
| `status-purple-bg`| `rgba(139, 92, 246, 0.12)` | Nền badge OpenBot role |
| `status-cyan` | `#06B6D4` | Tailscale VPN, Network Interfaces (Xanh Cyan) |
| `status-cyan-bg` | `rgba(6, 182, 212, 0.12)` | Nền badge Tailscale |

### 2.2. Kiểu chữ (Typography)

```css
/* Phông chữ chung cho UI */
--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;

/* Phông chữ cho số liệu, địa chỉ IP, lệnh CLI, Agent ID */
--font-mono: ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", Courier, monospace;
```

- **Tỷ lệ hiển thị:**
  - Tiêu đề Dashboard: `1.5rem` (24px), font-weight: 700, letter-spacing: `-0.02em`.
  - Tiêu đề Khối (Section Header): `1.05rem` (16.8px), font-weight: 600, uppercase, letter-spacing: `0.05em`.
  - Chỉ số Hero Metric: `1.75rem` (28px), font-weight: 700, font-family: `var(--font-mono)`.
  - Thân văn bản / Bảng: `0.875rem` (14px), font-weight: 400.
  - Nhãn phụ / Badge / Timestamp: `0.75rem` (12px), font-weight: 500, font-family: `var(--font-mono)`.

### 2.3. Bán kính bo góc (Border Radius) & Khoảng cách (Spacing)
- **Grid Layout Spacing:** Hệ thống 8-point (`gap: 16px` cho grid, `padding: 16px - 20px` cho card).
- **Border Radius:**
  - Card chính: `12px`
  - Thẻ Agent / Metric con: `8px`
  - Nút bấm / Badge trạng thái: `6px`
  - Progress bar: `9999px` (Full rounded)

---

## 3. CẤU TRÚC BỐ CỤC (LAYOUT HIERARCHY & WIREFRAME)

### 3.1. Sơ đồ bố cục toàn trang (Visual Layout Blueprint)

```
+-----------------------------------------------------------------------------------------------+
| TOPBAR: [LOGO] MEMOHA · CONTROL CENTER | [● TAILSCALE 100.74.43.13:8888] | [SYNC] [AUTO 10S] |
+-----------------------------------------------------------------------------------------------+
| SECTION 1: SYSTEM HEALTH & CONTAINER ORCHESTRATION                                            |
| +-------------------+ +-------------------+ +-------------------+ +-------------------------+ |
| | CPU LOAD AVERAGE  | | PHYSICAL RAM      | | SWAP MEMORY       | | DISK STORAGE (/)        | |
| | 0.28  0.35  0.42  | | 2.45 / 3.82 GiB   | | 0.42 / 4.00 GiB   | | 42.5 / 78.2 GiB Free    | |
| | [■■■□□□□□□□] 28%  | | [■■■■■■□□□□] 64%  | | [■□□□□□□□□□] 10%  | | [■■■■□□□□□□] 45% used   | |
| +-------------------+ +-------------------+ +-------------------+ +-------------------------+ |
|                                                                                               |
| CONTAINER HEALTH TABLE:                                                                       |
| [SERVICE]             [STATUS]       [HEALTH]       [PORT / TARGET]          [QUICK LOGS]     |
| ● memoha-web-1        RUNNING        HEALTHY (200)  127.0.0.1:3000           [View Web Logs]  |
| ● memoha-db-1         RUNNING        HEALTHY        127.0.0.1:1433 (MSSQL)   [View DB Logs]   |
| ● memoha-worker-1     RUNNING        HEALTHY        Background Queue Worker  [View Work Logs] |
+-----------------------------------------------------------------------------------------------+
| SECTION 2: OPENBOT MULTI-AGENT SWARM (10 SPECIALIZED ROLES)                                   |
| Header Bar: [10 Agents Active] • [12 Memory DBs] • [13 Specs] • [Sync: 2026-11-06 17:00 UTC]  |
| Main CTA: [🚀 MỞ OPENBOT WEB-GUI QUA TAILSCALE (:6080)]                                      |
|                                                                                               |
| 10-Agent Grid (5 columns x 2 rows / responsive wrap):                                         |
| +-------------+ +-------------+ +-------------+ +-------------+ +-------------+               |
| | PM          | | BA          | | SA          | | UI/UX       | | DEV 1       |               |
| | ● Ready     | | ● Ready     | | ● Ready     | | ● Working   | | ● Working   |               |
| | agent-37b.. | | agent-e55.. | | agent-afe.. | | agent-abe.. | | agent-1f4.. |               |
| +-------------+ +-------------+ +-------------+ +-------------+ +-------------+               |
| +-------------+ +-------------+ +-------------+ +-------------+ +-------------+               |
| | DEV 2       | | DEV 3       | | QA / TESTER | | SECURITY    | | HELP-DESK   |               |
| | ● Ready     | | ● Ready     | | ● Ready     | | ● Ready     | | ● Ready     |               |
| | agent-870.. | | agent-6f8.. | | agent-f4f.. | | agent-c7e.. | | agent-b3c.. |               |
| +-------------+ +-------------+ +-------------+ +-------------+ +-------------+               |
| Helper Box: Windows Sync CLI: `python ops-control/sync-openbot.py`                [Copy CLI]  |
+-----------------------------------------------------------------------------------------------+
| SECTION 3: HERMES LOCAL AI SERVICE & AUTOMATION SKILLS                                        |
| Status: ● ACTIVE (1 daemon process)  |  WebUI: [🌐 Mở Hermes WebUI qua Tailscale (:8787)]     |
| Active Skills: [devops] [docker] [database] [troubleshooting] [health-check] [sysadmin]      |
+-----------------------------------------------------------------------------------------------+
| SECTION 4: QUICK ACTIONS, DISASTER RECOVERY & LOGS DRAWER                                     |
| [⟳ Restart Web (:3000)]   [⟳ Restart Worker]   [📦 Create Migration Snapshot]                |
| Quick Links: [JSON Status: /api/status] • [Health: /api/health] • [Restore Syntax Helper]     |
| Disaster Recovery Runbook: `sudo bash migrate-restore.sh BUNDLE.tar.gz`                       |
+-----------------------------------------------------------------------------------------------+
```

---

## 4. ĐẶC TẢ CHI TIẾT CÁC COMPONENT (DETAILED COMPONENT SPECS)

### 4.1. Header & Tailscale Status Bar
- **Logo & Title**: Biểu tượng radar Ops xanh neon + Tên hệ thống `MEMOHA · OPS CONTROL CENTER`.
- **Tailscale Active Indicator**:
  - Badge nổi bật với chấm xanh phát sáng (`animation: pulse 2s infinite`).
  - Hiển thị địa chỉ Tailscale IP và Port: `100.74.43.13:8888`.
  - Icon khiên bảo mật: "Chỉ cho phép truy cập qua Tailnet (`100.64.0.0/10`)".
- **Control Bar**:
  - Nút **"Làm mới ngay (Refresh)"**: Kích hoạt reload trang tức thì.
  - Bộ đếm **Auto-Refresh**: Đếm ngược chu kỳ 10 giây hoặc nút bật/tắt (mặc định bật).
  - Badge **API Health**: Hiển thị kết quả kiểm tra `http://127.0.0.1:3000/api/health` trực tiếp (`HTTP 200 OK`).

### 4.2. Khối 1: System Health & Container Orchestration
#### A. Thẻ Hero Metrics (4 Thẻ chỉ số):
1. **CPU Load Average**:
   - Giá trị 3 mốc: `1 min`, `5 min`, `15 min` (VD: `0.18`, `0.24`, `0.30`).
   - Thanh tỷ lệ phần trăm ước tính theo số core.
   - Trạng thái: Dưới 1.0 (Xanh ngọc - Tối ưu), 1.0 - 2.0 (Hổ phách - Tải trung bình), Trên 2.0 (Đỏ - Tải nặng).
2. **Physical RAM**:
   - Giá trị chính: `{MemUsed} / {MemTotal} GiB` (Tính bằng `MemTotal - MemAvailable`).
   - Giá trị khả dụng: `Còn trống {MemAvailable} GiB`.
   - Thanh tiến trình: Đổi màu theo ngưỡng (< 70% Xanh, 70-85% Hổ phách, > 85% Đỏ).
3. **Swap Memory (4.00 GiB)**:
   - Giá trị: `{SwapUsed} / {SwapTotal} GiB`.
   - Thanh tiến trình cảnh báo sớm rò rỉ RAM nếu Swap bị chiếm dụng > 50%.
4. **Disk Storage (Root Partition `/`)**:
   - Giá trị: `{DiskFree} GiB khả dụng / {DiskTotal} GiB tổng`.
   - Phần trăm đã sử dụng kèm thanh hiển thị dung lượng còn lại.

#### B. Bảng trạng thái Container:
- Bảng hiển thị 3 hàng tương ứng 3 container:
  - `memoha-web-1`: Container Next.js Web App (Port 3000).
  - `memoha-db-1`: Container Microsoft SQL Server 2022 (Port 1433).
  - `memoha-worker-1`: Container Background Reminder Worker.
- Mỗi hàng gồm:
  - Tên Container kèm biểu tượng Docker.
  - Badge Trạng thái vận hành (`running` xanh / `exited` đỏ).
  - Badge Kiểm tra sức khỏe (`healthy` xanh / `unhealthy` đỏ).
  - Cổng dịch vụ liên kết.
  - Nút tắt xem nhanh nhật ký: `[Xem 100 dòng Log Web/Worker]`.

### 4.3. Khối 2: OpenBot Multi-Agent Swarm (10 Chuyên Gia)
- **Thanh tổng quan (Swarm Summary Bar)**:
  - Huy hiệu số lượng: `10 Agents trực thuộc`.
  - Bộ nhớ phân tán: `{memoryDatabases} Memory Databases` (các file `.sqlite`, `.db`).
  - Tài liệu đặc tả: `{sharedSpecs} Shared Specs` tại `OpenBot/Shared/specs`.
  - Mốc đồng bộ: `Last Sync: {lastSync}`.
- **Hero Button - Mở Web-GUI**:
  - Nút bấm lớn gradient màu tím/lam nổi bật:
    `🚀 MỞ OPENBOT WEB-GUI QUA TAILSCALE (:6080)`
    Liên kết trực tiếp tới: `http://100.74.43.13:6080/vnc.html?autoconnect=true&resize=scale` (mở tab mới).
- **Lưới 10 Thẻ Agent (Multi-Agent Cards Grid)**:
  Bao phủ chính xác 10 vai trò của dự án:
  1. **PM** (`agent-37bee3e6-bf7c-47ab-82b8-9290f0075351`): Điều phối, Sprint backlog, cấp khóa.
  2. **BA** (`agent-e556ab3f-0200-412c-b820-4c0ddba59638`): Phân tích nghiệp vụ, PRD, Acceptance Criteria.
  3. **SA** (`agent-afe455e5-4e4f-444c-ac78-9ec32481a772`): Kiến trúc hệ thống, Database schema, API contracts.
  4. **UI/UX** (`agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f`): Thiết kế giao diện, Component specs, User flows.
  5. **Developer (Dev 1)** (`agent-1f4377dc-b5d9-4aa0-87ae-21b692333b1c`): Core Backend, Worker, DB & Engine.
  6. **Developer 2 (Dev 2)** (`agent-8707b70a-1739-4034-93c9-f9e28cb8bd45`): Frontend UI, Next.js & Control Center.
  7. **Developer 3 (Dev 3)** (`agent-6f815b11-b5b0-44a6-95e0-f053d72821b1`): DevOps, EC2/Tailscale Infra, Health Gate.
  8. **QA/Tester** (`agent-f4f7e930-70fd-416b-a36f-113ec6180ed9`): Kiểm thử, Test cases, Bằng chứng ACs.
  9. **Security** (`agent-c7ebf3ee-e73b-452a-85fd-fbed1670208b`): SecOps Guard, Quét bảo mật, Kiểm tra hạ tầng.
  10. **Help-desk** (`agent-b3c07373-a0ea-4bf4-a0e8-a2aeb1d33e62`): Môi trường OS, Skills, MCP Servers.
- **Chi tiết trên mỗi thẻ Agent**:
  - Badge Vai trò với màu phân loại rõ rệt.
  - Mã Agent ID dạng monospace rút gọn (kèm thuộc tính `title` để xem đầy đủ uuid).
  - Chấm trạng thái hoạt động (Xanh ngọc: Sẵn sàng).
- **Hộp lệnh đồng bộ (Sync Command Helper)**:
  - Khung code hiển thị lệnh đồng bộ từ máy trạm Windows:
    `python ops-control/sync-openbot.py`

### 4.4. Khối 3: Hermes Local AI Service & Skills
- **Trạng thái tiến trình Hermes**:
  - Hiển thị số lượng daemon process đang chạy: `● Đang hoạt động ({hermes} process)`.
  - Kiểm tra cổng mạng `:8787`.
- **Liên kết WebUI**:
  - Nút bấm `🌐 Mở Hermes WebUI qua Tailscale` dẫn tới URL Tailnet: `https://ip-172-31-2-58.taild39c51.ts.net/` hoặc `:8787`.
- **Danh mục DevOps Skills**:
  - Hiển thị danh sách kỹ năng dưới dạng các thẻ chip bo tròn (pills): `devops`, `docker`, `database`, v.v.

### 4.5. Khối 4: Quick Actions & Disaster Recovery
- **Bảng nút tác vụ nhanh (Quick Actions Bar)**:
  - **Restart Web (`memoha-web-1`)**: Gửi yêu cầu khởi động lại container Next.js. Có modal xác nhận an toàn để chống vô tình bấm nhầm.
  - **Restart Worker (`memoha-worker-1`)**: Gửi yêu cầu khởi động lại tiến trình xử lý ngầm.
  - **Create Full Migration Snapshot**: Kích hoạt script xuất bản toàn bộ cơ sở dữ liệu và cấu hình (`migrate-export.sh`) chạy dưới nền, ghi log vào `/srv/ops/last-export.log`.
- **Trình duyệt Log nhanh (Quick Log Links)**:
  - Xem trực tiếp 100 dòng log cuối của `memoha-web-1` (`/logs?service=memoha-web-1`).
  - Xem trực tiếp 100 dòng log cuối của `memoha-worker-1` (`/logs?service=memoha-worker-1`).
  - Liên kết trực tiếp kiểm tra `/api/health` và dữ liệu trạng thái JSON thô (`/api/status`).
- **Hộp hướng dẫn phục hồi khẩn cấp (Disaster Recovery Runbook Box)**:
  - Cung cấp cú pháp chuẩn phục hồi:
    `sudo bash migrate-restore.sh BUNDLE.tar.gz`
  - Ghi chú bảo mật: Không lưu khóa bí mật hoặc thông tin đăng nhập trong bản ghi snapshot công khai.

---

## 5. MÔ PHỎNG MÃ NGUỒN HOÀN CHỈNH CHO `control-center.py`

Dưới đây là toàn bộ mã nguồn template HTML/CSS chuẩn hóa, đã sửa triệt để lỗi mã hóa UTF-8, sẵn sàng để Developer 2 áp dụng trực tiếp vào `ops-control/control-center.py`.

```python
# CẬP NHẬT MÃ NGUỒN CHO ops-control/control-center.py
# Áp dụng cho: Developer 2 (agent-8707b70a-1739-4034-93c9-f9e28cb8bd45)

AGENT_ROLES = {
    "agent-37bee3e6-bf7c-47ab-82b8-9290f0075351": "PM",
    "agent-e556ab3f-0200-412c-b820-4c0ddba59638": "BA",
    "agent-afe455e5-4e4f-444c-ac78-9ec32481a772": "SA",
    "agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f": "UI/UX",
    "agent-1f4377dc-b5d9-4aa0-87ae-21b692333b1c": "Dev 1 (Backend)",
    "agent-8707b70a-1739-4034-93c9-f9e28cb8bd45": "Dev 2 (Frontend/UI)",
    "agent-6f815b11-b5b0-44a6-95e0-f053d72821b1": "Dev 3 (DevOps)",
    "agent-f4f7e930-70fd-416b-a36f-113ec6180ed9": "QA/Tester",
    "agent-c7ebf3ee-e73b-452a-85fd-fbed1670208b": "Security",
    "agent-b3c07373-a0ea-4bf4-a0e8-a2aeb1d33e62": "Help-desk",
}
ROLE_ORDER = list(AGENT_ROLES.keys())
```

### 5.1. HTML & CSS Template Chuẩn Hóa (Render trong method `do_GET`)

```html
<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Memoha · Control Center</title>
  <meta http-equiv="refresh" content="10">
  <style>
    /* RESET & DESIGN TOKENS */
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    :root {
      --bg-root: #080C14;
      --bg-surface-1: #0E1422;
      --bg-surface-2: #151E32;
      --bg-surface-hover: #1C2842;
      --border-subtle: #1E2A42;
      --border-medium: #2D3E60;
      --text-primary: #F1F5F9;
      --text-secondary: #94A3B8;
      --text-muted: #64748B;
      --color-green: #10B981;
      --color-green-bg: rgba(16, 185, 129, 0.12);
      --color-amber: #F59E0B;
      --color-amber-bg: rgba(245, 158, 11, 0.12);
      --color-red: #EF4444;
      --color-red-bg: rgba(239, 68, 68, 0.12);
      --color-purple: #8B5CF6;
      --color-purple-bg: rgba(139, 92, 246, 0.15);
      --color-cyan: #06B6D4;
      --color-cyan-bg: rgba(6, 182, 212, 0.12);
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", Courier, monospace;
    }

    body {
      background-color: var(--bg-root);
      color: var(--text-primary);
      font-family: var(--font-sans);
      font-size: 14px;
      line-height: 1.5;
      padding: 24px;
      min-height: 100vh;
      -webkit-font-smoothing: antialiased;
    }

    .container {
      max-width: 1240px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    /* TOPBAR */
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--bg-surface-1);
      border: 1px solid var(--border-medium);
      border-radius: 12px;
      padding: 16px 20px;
      flex-wrap: wrap;
      gap: 12px;
    }
    .brand-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-icon {
      width: 32px;
      height: 32px;
      background: linear-gradient(135deg, #3B82F6, #8B5CF6);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      color: #fff;
      font-size: 16px;
    }
    .brand-title {
      font-size: 1.15rem;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--text-primary);
    }
    .brand-subtitle {
      font-size: 0.75rem;
      color: var(--text-muted);
      font-family: var(--font-mono);
    }
    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    /* BADGES & PILLS */
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 0.75rem;
      font-family: var(--font-mono);
      font-weight: 500;
      border: 1px solid transparent;
    }
    .badge-tailscale {
      background: var(--color-cyan-bg);
      color: var(--color-cyan);
      border-color: rgba(6, 182, 212, 0.3);
    }
    .badge-success {
      background: var(--color-green-bg);
      color: var(--color-green);
      border-color: rgba(16, 185, 129, 0.3);
    }
    .badge-warning {
      background: var(--color-amber-bg);
      color: var(--color-amber);
      border-color: rgba(245, 158, 11, 0.3);
    }
    .badge-danger {
      background: var(--color-red-bg);
      color: var(--color-red);
      border-color: rgba(239, 68, 68, 0.3);
    }
    .badge-purple {
      background: var(--color-purple-bg);
      color: var(--color-purple);
      border-color: rgba(139, 92, 246, 0.3);
    }

    .pulse-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background-color: currentColor;
      box-shadow: 0 0 6px currentColor;
      display: inline-block;
      animation: pulse 2s infinite ease-in-out;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.85); }
    }

    /* CARD SECTIONS */
    .card-section {
      background: var(--bg-surface-1);
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--border-subtle);
      padding-bottom: 12px;
      flex-wrap: wrap;
      gap: 8px;
    }
    .section-title {
      font-size: 0.95rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* METRICS HERO GRID */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
    }
    .metric-card {
      background: var(--bg-surface-2);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .metric-label {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .metric-value {
      font-size: 1.45rem;
      font-weight: 700;
      font-family: var(--font-mono);
      color: var(--text-primary);
    }
    .metric-sub {
      font-size: 0.75rem;
      color: var(--text-secondary);
      font-family: var(--font-mono);
    }
    .progress-bar-bg {
      width: 100%;
      height: 6px;
      background: rgba(255, 255, 255, 0.06);
      border-radius: 9999px;
      overflow: hidden;
      margin-top: 4px;
    }
    .progress-bar-fill {
      height: 100%;
      border-radius: 9999px;
      transition: width 0.3s ease;
    }

    /* CONTAINERS TABLE */
    .table-container {
      width: 100%;
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.85rem;
    }
    th {
      color: var(--text-muted);
      font-weight: 500;
      padding: 10px 12px;
      border-bottom: 1px solid var(--border-subtle);
      text-transform: uppercase;
      font-size: 0.72rem;
      letter-spacing: 0.04em;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid var(--border-subtle);
      color: var(--text-primary);
      vertical-align: middle;
    }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: var(--bg-surface-hover); }

    /* CTA BUTTONS */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 14px;
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
      text-decoration: none;
      transition: all 0.15s ease;
      border: 1px solid transparent;
      font-family: var(--font-sans);
    }
    .btn-primary {
      background: #2563EB;
      color: #FFFFFF;
    }
    .btn-primary:hover {
      background: #1D4ED8;
      box-shadow: 0 0 10px rgba(37, 99, 235, 0.4);
    }
    .btn-gui {
      background: linear-gradient(135deg, #7C3AED, #4F46E5);
      color: #FFFFFF;
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(124, 58, 237, 0.3);
    }
    .btn-gui:hover {
      background: linear-gradient(135deg, #6D28D9, #4338CA);
      box-shadow: 0 0 14px rgba(124, 58, 237, 0.5);
    }
    .btn-outline {
      background: var(--bg-surface-2);
      border-color: var(--border-medium);
      color: var(--text-secondary);
    }
    .btn-outline:hover {
      background: var(--bg-surface-hover);
      color: var(--text-primary);
      border-color: #4B5563;
    }
    .btn-danger {
      background: rgba(239, 68, 68, 0.15);
      border-color: rgba(239, 68, 68, 0.4);
      color: #F87171;
    }
    .btn-danger:hover {
      background: #EF4444;
      color: #FFFFFF;
    }

    /* AGENT MESH GRID (10 AGENTS) */
    .agents-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
      gap: 12px;
    }
    .agent-card {
      background: var(--bg-surface-2);
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: transform 0.15s ease, border-color 0.15s ease;
    }
    .agent-card:hover {
      transform: translateY(-2px);
      border-color: var(--border-medium);
    }
    .agent-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .agent-role {
      font-weight: 600;
      font-size: 0.85rem;
      color: var(--text-primary);
    }
    .agent-id {
      font-family: var(--font-mono);
      font-size: 0.72rem;
      color: var(--text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      display: block;
    }

    /* SKILLS PILLS */
    .skills-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .skill-pill {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--border-subtle);
      border-radius: 9999px;
      padding: 3px 10px;
      font-size: 0.72rem;
      font-family: var(--font-mono);
      color: var(--text-secondary);
    }

    /* CODE BOX */
    .code-box {
      background: #05080E;
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      padding: 10px 14px;
      font-family: var(--font-mono);
      font-size: 0.8rem;
      color: #38BDF8;
      display: flex;
      justify-content: space-between;
      align-items: center;
      word-break: break-all;
    }

    /* ACTIONS BAR */
    .actions-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
    }

    /* FOOTER */
    .footer-note {
      text-align: center;
      font-size: 0.75rem;
      color: var(--text-muted);
      padding: 12px 0 24px 0;
      font-family: var(--font-mono);
    }
  </style>
</head>
<body>

<div class="container">

  <!-- TOPBAR -->
  <header class="topbar">
    <div class="brand-group">
      <div class="brand-icon">M</div>
      <div>
        <div class="brand-title">Memoha · Control Center</div>
        <div class="brand-subtitle">Ops Portal & Multi-Agent Mission Control</div>
      </div>
    </div>

    <div class="topbar-actions">
      <span class="badge badge-tailscale">
        <span class="pulse-dot"></span> Tailscale: {HOST}:{PORT}
      </span>
      <span class="badge badge-success">
        <span class="pulse-dot"></span> Health: {memohaHealth}
      </span>
      <a href="/" class="btn btn-outline" title="Làm mới trang">⟳ Làm mới (10s)</a>
    </div>
  </header>

  <!-- SECTION 1: SYSTEM HEALTH -->
  <section class="card-section">
    <div class="section-header">
      <div class="section-title">
        <span>⚡</span> System Resources & Containers
      </div>
      <div class="topbar-actions">
        <a href="/api/status" class="badge badge-tailscale" target="_blank">GET /api/status</a>
        <a href="http://{HOST}:3000/api/health" class="badge badge-success" target="_blank">GET /api/health</a>
      </div>
    </div>

    <!-- METRICS GRID -->
    <div class="metrics-grid">
      <!-- CPU -->
      <div class="metric-card">
        <div class="metric-label">
          <span>CPU Load Avg</span>
          <span>1m / 5m / 15m</span>
        </div>
        <div class="metric-value">{data['load'][0]}</div>
        <div class="metric-sub">5m: {data['load'][1]} · 15m: {data['load'][2]}</div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" style="width: {cpu_percent}%; background: {cpu_color};"></div>
        </div>
      </div>

      <!-- RAM -->
      <div class="metric-card">
        <div class="metric-label">
          <span>Physical RAM</span>
          <span>{ram_used_gib} / {data['memoryGiB']['MemTotal']} GiB</span>
        </div>
        <div class="metric-value">{ram_percent}%</div>
        <div class="metric-sub">Khả dụng: {data['memoryGiB']['MemAvailable']} GiB</div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" style="width: {ram_percent}%; background: {ram_color};"></div>
        </div>
      </div>

      <!-- SWAP -->
      <div class="metric-card">
        <div class="metric-label">
          <span>Swap Memory</span>
          <span>{swap_used_gib} / {data['memoryGiB']['SwapTotal']} GiB</span>
        </div>
        <div class="metric-value">{swap_percent}%</div>
        <div class="metric-sub">Còn trống: {data['memoryGiB'].get('SwapFree', 0)} GiB</div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" style="width: {swap_percent}%; background: {swap_color};"></div>
        </div>
      </div>

      <!-- DISK -->
      <div class="metric-card">
        <div class="metric-label">
          <span>Disk Space (/)</span>
          <span>{disk_used_gib} / {data['diskGiB']['total']} GiB</span>
        </div>
        <div class="metric-value">{disk_percent}%</div>
        <div class="metric-sub">Còn trống: {data['diskGiB']['free']} GiB</div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" style="width: {disk_percent}%; background: {disk_color};"></div>
        </div>
      </div>
    </div>

    <!-- CONTAINER TABLE -->
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Container Dịch Vụ</th>
            <th>Trạng Thái Vận Hành</th>
            <th>Cổng / Vai Trò</th>
            <th>Nhật Ký (Logs)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>memoha-web-1</strong></td>
            <td><span class="badge {web_badge_class}"><span class="pulse-dot"></span> {data['containers'].get('memoha-web-1', 'N/A')}</span></td>
            <td><code>127.0.0.1:3000</code> (Next.js Web)</td>
            <td><a href="/logs?service=memoha-web-1" class="btn btn-outline" style="padding: 4px 10px; font-size: 0.75rem;">Xem Web Logs</a></td>
          </tr>
          <tr>
            <td><strong>memoha-db-1</strong></td>
            <td><span class="badge {db_badge_class}"><span class="pulse-dot"></span> {data['containers'].get('memoha-db-1', 'N/A')}</span></td>
            <td><code>127.0.0.1:1433</code> (MSSQL Database)</td>
            <td><a href="/logs?service=memoha-db-1" class="btn btn-outline" style="padding: 4px 10px; font-size: 0.75rem;">Xem DB Logs</a></td>
          </tr>
          <tr>
            <td><strong>memoha-worker-1</strong></td>
            <td><span class="badge {worker_badge_class}"><span class="pulse-dot"></span> {data['containers'].get('memoha-worker-1', 'N/A')}</span></td>
            <td>Background Queue Worker</td>
            <td><a href="/logs?service=memoha-worker-1" class="btn btn-outline" style="padding: 4px 10px; font-size: 0.75rem;">Xem Worker Logs</a></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- SECTION 2: OPENBOT MULTI-AGENT TEAM -->
  <section class="card-section">
    <div class="section-header">
      <div class="section-title">
        <span>🤖</span> OpenBot Team Orchestration ({len(data['agents'])} Agents)
      </div>
      <div class="topbar-actions">
        <span class="badge badge-purple">{data['memoryDatabases']} Databases</span>
        <span class="badge badge-purple">{data['sharedSpecs']} Specs</span>
        <span class="badge badge-outline" style="color: var(--text-muted);">Sync: {data['lastSync']}</span>
        <a href="{openbot_gui_url}" target="_blank" class="btn btn-gui">🚀 Mở OpenBot Web-GUI (:6080)</a>
      </div>
    </div>

    <!-- 10 AGENTS GRID -->
    <div class="agents-grid">
      <!-- Mỗi thẻ agent được render lặp theo danh sách 10 agent chuẩn -->
      {agents_cards_html}
    </div>

    <!-- SYNC HELPER -->
    <div class="code-box">
      <span>Đồng bộ từ máy trạm Windows: <code>python ops-control/sync-openbot.py</code></span>
    </div>
  </section>

  <!-- SECTION 3: HERMES & QUICK ACTIONS (2 COLUMNS) -->
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px;">
    
    <!-- HERMES SERVICE -->
    <section class="card-section">
      <div class="section-header">
        <div class="section-title">
          <span>🧠</span> Hermes Local AI Service
        </div>
        <span class="badge badge-success">
          <span class="pulse-dot"></span> {data['hermes']} tiến trình
        </span>
      </div>

      <p style="color: var(--text-secondary); font-size: 0.85rem;">
        Hệ thống AI Agent tự trị phục vụ tra cứu, devops và điều phối dịch vụ cục bộ.
      </p>

      <div>
        <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 8px;">
          DevOps Skills Đã Cài Đặt:
        </div>
        <div class="skills-wrap">
          {hermes_skills_html}
        </div>
      </div>

      <div style="margin-top: auto; padding-top: 10px;">
        <a href="https://ip-172-31-2-58.taild39c51.ts.net/" target="_blank" class="btn btn-primary" style="width: 100%;">
          🌐 Mở Hermes WebUI qua Tailscale (:8787)
        </a>
      </div>
    </section>

    <!-- QUICK ACTIONS & OPS -->
    <section class="card-section">
      <div class="section-header">
        <div class="section-title">
          <span>🛠️</span> Quick Actions & Migration
        </div>
      </div>

      <p style="color: var(--text-secondary); font-size: 0.85rem;">
        Các thao tác quản trị trực tiếp trên cụm Docker và tạo bản sao lưu snapshot toàn vẹn.
      </p>

      <div class="actions-bar">
        <!-- RESTART WEB -->
        <form method="post" action="/action/restart" style="display: inline;">
          <input type="hidden" name="token" value="{TOKEN}">
          <input type="hidden" name="service" value="memoha-web-1">
          <button type="submit" class="btn btn-outline" onclick="return confirm('Xác nhận khởi động lại Memoha Web (:3000)?');">
            ⟳ Restart Web
          </button>
        </form>

        <!-- RESTART WORKER -->
        <form method="post" action="/action/restart" style="display: inline;">
          <input type="hidden" name="token" value="{TOKEN}">
          <input type="hidden" name="service" value="memoha-worker-1">
          <button type="submit" class="btn btn-outline" onclick="return confirm('Xác nhận khởi động lại Memoha Worker?');">
            ⟳ Restart Worker
          </button>
        </form>

        <!-- SNAPSHOT EXPORT -->
        <form method="post" action="/action/snapshot" style="display: inline;">
          <input type="hidden" name="token" value="{TOKEN}">
          <button type="submit" class="btn btn-primary" onclick="return confirm('Khởi chạy tiến trình Full Migration Snapshot?');">
            📦 Create Migration Snapshot
          </button>
        </form>
      </div>

      <div style="margin-top: 12px;">
        <div style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">
          Lệnh phục hồi khẩn cấp (Disaster Recovery):
        </div>
        <div class="code-box" style="font-size: 0.75rem;">
          <code>sudo bash migrate-restore.sh BUNDLE.tar.gz</code>
        </div>
      </div>
    </section>

  </div>

  <!-- FOOTER -->
  <footer class="footer-note">
    Memoha Operations Control Center · Tailnet-Isolated Security · CSP Enforced · Standalone Pure CSS
  </footer>

</div>

</body>
</html>
```

---

## 6. HƯỚNG DẪN KỸ THUẬT BÀN GIAO CHO DEVELOPER 2 (`agent-8707b70a-1739-4034-93c9-f9e28cb8bd45`)

Developer 2 phụ trách triển khai vào file `ops-control/control-center.py` và trên máy chủ EC2 `/srv/ops/control-center.py`:

### 6.1. Cập nhật danh sách 10 Agent trong `AGENT_ROLES`
Đảm bảo dictionary `AGENT_ROLES` khai báo đầy đủ 10 Agent:
```python
AGENT_ROLES = {
    "agent-37bee3e6-bf7c-47ab-82b8-9290f0075351": "PM",
    "agent-e556ab3f-0200-412c-b820-4c0ddba59638": "BA",
    "agent-afe455e5-4e4f-444c-ac78-9ec32481a772": "SA",
    "agent-abeb734a-c9c0-43d6-9ac4-1551c9febc3f": "UI/UX",
    "agent-1f4377dc-b5d9-4aa0-87ae-21b692333b1c": "Dev 1",
    "agent-8707b70a-1739-4034-93c9-f9e28cb8bd45": "Dev 2",
    "agent-6f815b11-b5b0-44a6-95e0-f053d72821b1": "Dev 3",
    "agent-f4f7e930-70fd-416b-a36f-113ec6180ed9": "QA/Tester",
    "agent-c7ebf3ee-e73b-452a-85fd-fbed1670208b": "Security",
    "agent-b3c07373-a0ea-4bf4-a0e8-a2aeb1d33e62": "Help-desk",
}
```

### 6.2. Tính toán các biến chỉ số Metric trong hàm `do_GET`
Trước khi đưa vào template f-string, tính toán các thông số phần trăm:
```python
# Tính RAM
mem_total = data["memoryGiB"].get("MemTotal", 1)
mem_avail = data["memoryGiB"].get("MemAvailable", 0)
ram_used_gib = round(max(mem_total - mem_avail, 0), 2)
ram_percent = round((ram_used_gib / mem_total) * 100, 1)
ram_color = "#10B981" if ram_percent < 70 else ("#F59E0B" if ram_percent < 85 else "#EF4444")

# Tính Swap
swap_total = max(data["memoryGiB"].get("SwapTotal", 1), 0.01)
swap_free = data["memoryGiB"].get("SwapFree", swap_total)
swap_used_gib = round(max(swap_total - swap_free, 0), 2)
swap_percent = round((swap_used_gib / swap_total) * 100, 1)
swap_color = "#10B981" if swap_percent < 50 else ("#F59E0B" if swap_percent < 80 else "#EF4444")

# Tính Disk
disk_total = max(data["diskGiB"].get("total", 1), 0.01)
disk_free = data["diskGiB"].get("free", 0)
disk_used_gib = round(max(disk_total - disk_free, 0), 2)
disk_percent = round((disk_used_gib / disk_total) * 100, 1)
disk_color = "#10B981" if disk_percent < 75 else ("#F59E0B" if disk_percent < 90 else "#EF4444")

# Tính CPU bar
cpu_1m = data["load"][0] if data["load"] else 0
cpu_percent = min(round(cpu_1m * 50, 1), 100) # giả định 2 cores
cpu_color = "#10B981" if cpu_1m < 1.0 else ("#F59E0B" if cpu_1m < 2.0 else "#EF4444")
```

### 6.3. Xử lý Container Badge Class
```python
def get_container_badge(status_str):
    status_lower = str(status_str).lower()
    if "running" in status_lower and ("healthy" in status_lower or "unavailable" not in status_lower):
        return "badge-success"
    if "exited" in status_lower or "unhealthy" in status_lower:
        return "badge-danger"
    return "badge-warning"
```

### 6.4. Sinh HTML cho thẻ 10 Agent (`agents_cards_html`)
```python
agent_cards = []
for agent in data["agents"]:
    role = html.escape(agent["role"])
    aid = html.escape(agent["id"])
    card = f"""
    <div class="agent-card">
      <div class="agent-header">
        <span class="agent-role">{role}</span>
        <span class="badge badge-success" style="padding: 2px 6px; font-size: 0.68rem;">
          <span class="pulse-dot"></span> Sẵn sàng
        </span>
      </div>
      <span class="agent-id" title="{aid}">{aid}</span>
    </div>
    """
    agent_cards.append(card)
agents_cards_html = "".join(agent_cards)
```

---

## 7. MA TRẬN NGHIỆM THU (ACCEPTANCE CRITERIA MATRIX)

| Mã AC | Tiêu chí nghiệm thu | Tiêu chuẩn đạt |
| :---: | :--- | :--- |
| **AC-01** | Bố cục Visual Hierarchy | Giao diện chia rõ 4 phân khu: Topbar, System Health, OpenBot Team, Hermes & Actions |
| **AC-02** | Metrics Progress Bars | 4 thẻ chỉ số (CPU, RAM, Swap, Disk) có thanh tiến trình đổi màu tự động theo ngưỡng |
| **AC-03** | Khắc phục triệt để Moji-bake | Tiếng Việt hiển thị chuẩn Unicode UTF-8, không còn ký tự rác `A`, `Ch%` |
| **AC-04** | Nhận diện mạng Tailscale | Badge Tailscale IP `100.74.43.13:8888` nổi bật với chấm xanh phát sáng |
| **AC-05** | Nút bấm Web-GUI :6080 | Nút CTA `Mở OpenBot Web-GUI (:6080)` dẫn đúng `http://100.74.43.13:6080/vnc.html?autoconnect=true&resize=scale` |
| **AC-06** | Lưới 10 Agents | Hiển thị đầy đủ 10 vai trò (PM, BA, SA, UI/UX, Dev 1, Dev 2, Dev 3, QA, Sec, Help-desk) |
| **AC-07** | Bảng 3 Container | Thống kê rõ ràng `memoha-web-1`, `memoha-db-1`, `memoha-worker-1` kèm link xem logs |
| **AC-08** | Hermes AI Service | Hiển thị số tiến trình Hermes, link mở WebUI và danh sách kỹ năng devops dạng chip pills |
| **AC-09** | Xác nhận an toàn khi Restart | Nút Restart Web/Worker và Snapshot có hộp thoại `confirm()` xác nhận trước khi POST |
| **AC-10** | Tương thích CSP & Standalone | CSS thuần embedded trong `<style>`, không load external assets, tương thích CSP hiện hữu |

---
**Phê duyệt bởi:** UI/UX Agent · Memoha Team  
**Ngày phát hành:** 06/11/2026
