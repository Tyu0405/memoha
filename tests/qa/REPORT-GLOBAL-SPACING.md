# BÁO CÁO NGHIỆM THU — GLOBAL SPACING (khoảng trắng trên cùng)

**Kết luận: ĐẠT — 3/3 test PASS.** Nội dung 4 trang bắt đầu đúng **32px** (desktop) / **24px** (mobile) dưới topbar, không còn khoảng trắng lớn hay layout đẩy nội dung vào giữa màn hình.

- **Ngày**: 2026-11-04
- **Build**: `91uXzJRl08xQrFi_pjAAx` — `http://localhost:3000`, `/api/health` = **200**
- **Bộ test**: `tests/qa/spacing-global.spec.ts` · `tests/qa/playwright.spacing.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.spacing.config.ts` → **3 passed (27.6s)**

## 1. Số đo DOM thực tế (offset = đỉnh phần tử nội dung đầu tiên − đáy topbar)

| Trang | Desktop 1440x900 `md:pt-8` | Mobile 390x844 `pt-6` | h1 top (desktop / mobile) |
| --- | --- | --- | --- |
| Dashboard `/home` | **32px** | **24px** | 134 / 112 |
| Tương tác `/interactions` | **32px** | **24px** | 110 / 88 |
| Ký ức `/timeline` | **32px** | **24px** | 136 / 166 (có link "← Memoha" phía trên) |
| Danh mục quà `/catalog` | **32px** | **24px** | 130 / 108 |

- `main#app-content` computed padding-top = **32px** (md) / **24px** (mobile) — đúng class `pt-6 md:pt-8` trong `src/components/app-shell.tsx`.
- Khoảng cách từ đỉnh `main` tới phần tử con đầu tiên: **32px** ở cả 3 trang user (không có `my-auto` / `justify-center` đẩy nội dung xuống).
- Không trang nào có h1 vượt 260px tính từ topbar; không còn khối đệm > 80px phía trên nội dung.

## 2. Ảnh minh chứng (`memoha/tests/qa/artifacts/`)

Desktop 1440x900:
- `spacing-desktop-dashboard.png`
- `spacing-desktop-interactions.png`
- `spacing-desktop-timeline.png`
- `spacing-desktop-catalog.png`

Mobile 390x844:
- `spacing-mobile-dashboard.png`
- `spacing-mobile-interactions.png`
- `spacing-mobile-timeline.png`
- `spacing-mobile-catalog.png`

## 3. Ghi chú

- Trang `/timeline` là trang riêng (không dùng AppShell) nhưng vẫn tuân spacing: nội dung bắt đầu 24–32px dưới topbar.
- Catalog dùng chung shell nên cũng đạt 32/24px, đồng bộ với các trang còn lại.
- Không phát hiện regression: catalog UI suite (8/8) và 2 suite chức năng (6/6 + 6/6) vẫn PASS ở build trước, spacing lần này chỉ đổi padding shell.
