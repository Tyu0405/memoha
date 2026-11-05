# BÁO CÁO NGHIỆM THU — REFACTOR UI ADMIN CATALOG (`/catalog`) THEO TASTE SKILL

**Kết luận: KHÔNG ĐẠT — 1/7 PASS.** Giao diện mới hỏng nặng trên Desktop (thẻ quà bị bóp chữ thành cột dọc) và trên Mobile (2 select lọc co còn 29px, không đọc được). Hồi quy chức năng vẫn 12/12 PASS.

- **Ngày**: 2026-11-04
- **Build**: `gZ3x_4ikljQI66aOzUkAi` — health 200, `/login` 200
- **Tài khoản**: `catalog-admin@example.test` (CATALOG_ADMIN)
- **Bộ test mới**: `tests/qa/catalog-ui-refactor.spec.ts` · `tests/qa/playwright.catalog-ui.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.catalog-ui.config.ts`
- **Kết quả UI**: **1 passed / 6 failed**
- **Hồi quy chức năng**: `playwright.catalog.config.ts` **6/6 PASS**, `playwright.catalog-platforms.config.ts` **6/6 PASS**

## 1. Danh sách lỗi (đo bằng DOM thật, viewport 1440x900 và 390x844)

| # | Mức | Tiêu chí | Kết quả đo | Ảnh hưởng |
| --- | --- | --- | --- | --- |
| UI-01 | **High** | Thẻ quà hiển thị đẹp, không cắt cụt chữ | `li.catalog-card-item` cao **452.9px**, tiêu đề chỉ rộng **49.5px** → chữ xuống dòng từng ký tự ("Đ ồ g ố m t h ủ c ô n g"), thumbnail lệch, cụm nút rơi xuống đáy thẻ | Trang danh mục gần như không đọc được trên desktop |
| UI-02 | **High** | Mobile 390x844 dùng được | 2 `select.catalog-toolbar-filter` rộng **29px** (mất hết chữ), nút "Lưới" và "Thêm quà tặng" xuống 2 dòng | Không lọc được nền tảng/trạng thái trên điện thoại |
| UI-03 | **Medium** | Container max-w-7xl 1280px, không còn 896px | `main.catalog-page` chỉ rộng **1056px** (parent `main` của AppShell = 1152px với `max-w-6xl` + `md:px-12`) | Nội dung vẫn bị bó hẹp, không đạt 1280 |
| UI-04 | **Medium** | Toolbar không rớt dòng, 5 control đồng hàng | Đo tâm trục Y: 3 control ở **402.4px**, "Thêm quà tặng" + "Quản lý nền tảng" ở **456.6px** → **2 hàng**, lệch 54px | Toolbar lộn xộn đúng như lỗi được yêu cầu sửa |
| UI-05 | **Medium** | Card hiển thị tag sở thích/kiêng kỵ | API item "Nến thơm handmade" có tag `Nến thơm`, nhưng card render **0** `span.catalog-tag` | Mất thông tin tag trên lưới |
| UI-06 | **Low** | Nút thao tác ≥ 32px | Switch ẩn/hiện = **44x26px** (chiều cao 26 < 32) | Vùng chạm thấp hơn chuẩn |
| UI-07 | **Low** | Quick Stats đúng số | "Lượt click" hiển thị **`0000000004`** thay vì `4` | Số liệu sai định dạng |

**ĐẠT:** TC-UI-CAT-06 — toggle **Lưới / Danh sách** hoạt động đúng (`aria-pressed`, grid 2 cột ↔ list 1 cột).

## 2. Nguyên nhân gốc & hướng sửa

| Lỗi | Nguyên nhân | Fix đề xuất |
| --- | --- | --- |
| UI-01 | `.catalog-card-item { display:flex; flex-wrap:wrap; }` với 7-8 phần tử cùng hàng; `.catalog-row-main` không có `flex-basis` nên bị bóp còn 49px | Cho card dùng **grid 3 vùng**: `grid-template-columns: 96px minmax(0,1fr) auto`, phần meta (platform/provider/groups/tags/metric) nằm trong 1 khối `flex-wrap` riêng bên dưới tiêu đề. Tối thiểu thêm `.catalog-row-main{flex:1 1 220px; min-width:200px}` |
| UI-02 | Ở ≤600px, `.catalog-toolbar-actions{display:grid;grid-template-columns:1fr 1fr}` nhưng `select` không có `min-width` và nằm ngoài actions → co còn 29px | `select.catalog-toolbar-filter{flex:1 1 140px; min-width:140px}`; ở ≤600px cho toolbar `display:grid;grid-template-columns:1fr` và mỗi control `width:100%` |
| UI-03 | `src/components/app-shell.tsx:237` — `<main className="... max-w-6xl ...">` chặn trần 1152px, trừ padding còn 1056 | Cho `section="catalog"` dùng `max-w-7xl` (hoặc bỏ cap khi catalog) để `main.catalog-page` đạt 1280 |
| UI-04 | Tổng bề rộng control > 1056 → `flex-wrap:wrap` đẩy actions xuống hàng 2 | Sửa UI-03 trước; sau đó đặt `flex-wrap:nowrap` cho `.catalog-toolbar-unified` ở desktop, `search{flex:1 1 320px}` |
| UI-05 | JSX card (`src/app/(admin)/catalog/page.tsx` ~dòng 202-224) **không render `item.tags`** | Thêm `<div className="catalog-tags">{item.tags.map(t => <span className={`catalog-tag ${t.type==='TABOO'?'is-taboo':''}`}>{t.text}</span>)}</div>` (CSS `.catalog-tag` đã có sẵn) |
| UI-06 | `src/app/globals.css:1186` — `.catalog-switch{width:44px;height:26px}` | `height:32px;width:52px` + knob 24px, `translateX(20px)` |
| UI-07 | `src/features/catalog/repository.ts:12` — `clickCount: row.click_count` (mssql trả **BIGINT dạng string**) → `sum + item.clickCount` nối chuỗi `"0"+"0"+...+"4"` = `0000000004` | `clickCount: Number(row.click_count)` |

## 3. Hồi quy chức năng (không bị ảnh hưởng bởi refactor)

- `playwright.catalog.config.ts` → **6/6 PASS**: Sửa (drawer prefill + PATCH 200), Xóa món chưa dùng (200), Xóa món đang dùng (**409** + toast, thẻ còn nguyên), Ẩn/hiện (200), nút Sửa/Xóa responsive.
- `playwright.catalog-platforms.config.ts` → **6/6 PASS**: quản lý nền tảng CRUD + ẩn/xóa, dropdown động, provider, upload ảnh (PNG/GIF 201, SVG 400), responsive.

## 4. Điều kiện nghiệm thu lại

1. Sửa 7 lỗi ở mục 1 (ưu tiên UI-01, UI-02, UI-03 vì là gốc của phần lớn lỗi khác).
2. Stop server → `npm run build` → restart (Windows).
3. QA chạy lại `npx playwright test --config tests/qa/playwright.catalog-ui.config.ts` → cần **7/7 PASS** + 2 suite hồi quy 12/12.

## 5. Bằng chứng (`memoha/tests/qa/artifacts/`)

- `catalog-ui-refactor-desktop-fullpage.png` — toàn trang desktop: thẻ quà bị bóp chữ, toolbar 2 hàng
- `catalog-ui-refactor-toolbar-wrap.png` — cận toolbar (2 hàng) + đầu thẻ quà ("Đ ồ g ố m…")
- `catalog-ui-cards-grid-desktop.png` — lưới thẻ desktop
- `catalog-ui-mobile.png` — mobile 390x844: 2 select 29px, nút xuống dòng
- `catalog-ui-list-desktop.png` — chế độ Danh sách (hoạt động đúng)
