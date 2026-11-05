# BÁO CÁO NGHIỆM THU (LẦN 2) — REFACTOR UI ADMIN CATALOG (`/catalog`)

**Kết luận: 6/7 PASS — CHƯA cấp sign-off. Đã sửa tốt 5/7 lỗi cũ, còn 1 tiêu chí chưa được implement (chip tags trên thẻ) + 2 điểm polish nhỏ trên mobile.**

- **Ngày**: 2026-11-04
- **Build**: `bpNSAqbrTixsornx45DRl` (health 200, `/login` 200)
- **Bộ test UI**: `tests/qa/catalog-ui-refactor.spec.ts` · `playwright.catalog-ui.config.ts`
- **Kết quả UI**: **6 passed / 1 failed** (16.7s)
- **Hồi quy chức năng**: `playwright.catalog.config.ts` **6/6 PASS**, `playwright.catalog-platforms.config.ts` **6/6 PASS**

## 1. Kết quả từng tiêu chí

| Case | Tiêu chí | Kết quả đo trên build mới | Kết luận |
| --- | --- | --- | --- |
| TC-UI-CAT-01 | Container max-w-7xl, không còn 896px | CSS `max-width: 1280px`; ở viewport 1920 khung nội dung = **1280px**; ở 1440 rộng **1092px**, lề trong khung 48/48 cân đối | **PASS** (nội dung hiệu dụng 1184px do shell `md:px-12` — xem ghi chú) |
| TC-UI-CAT-02 | Toolbar 5 control cao 42px, không rớt dòng | Cả 5 control **cao đúng 42px**, radius 12px, tâm Y **402.56 cho cả 5** → **1 hàng** | **PASS** (đã sửa UI-04) |
| TC-UI-CAT-03 | Quick Stats 4 thẻ đúng số | 9 / 9 / 0 / **4** — khớp API; "Lượt click" hết lỗi `0000000004` | **PASS** (đã sửa UI-07) |
| TC-UI-CAT-04 | Card: thumb 96px, badge, provider, chip nhóm, **tag**, không cắt chữ | Thumb **96x96**, tiêu đề rộng **315.9px** (1 dòng), card cao **180px** (trước 452px), badge TIKI/SHOPEE/LAZADA OK; **`span.catalog-tag` = 0** trong khi API có tag "Nến thơm" | **FAIL — UI-05 chưa implement** |
| TC-UI-CAT-05 | Nút thao tác ≥ 32px, không dính | Switch **52x32**, Sửa/Xóa 36x36, khoảng cách 12px giữa các nút | **PASS** (đã sửa UI-06) |
| TC-UI-CAT-06 | Toggle Lưới / Danh sách | Grid 2 cột ↔ List 1 cột, `aria-pressed` đúng | **PASS** |
| TC-UI-CAT-07 | Mobile 390x844 | Overflow 0; stats 2 cột; **select lọc 159px** (đọc được, trước 29px); nút Sửa 36px | **PASS** (đã sửa UI-02) |

## 2. Lỗi còn lại

### UI-05 (Medium) — Thẻ quà không render chip tag sở thích/kiêng kỵ

- **Hiện trạng**: JSX card (`src/app/(admin)/catalog/page.tsx`, khối `li.catalog-card-item`, khoảng dòng 202-225) **không hề render `item.tags`**. DOM đếm được **0** `span.catalog-tag`; ảnh chụp xác nhận (quà "Nến thơm handmade" không có chip "Nến thơm").
- **CSS đã có sẵn**: `.catalog-tags` / `.catalog-tag` (`globals.css:1295-1296`) nên chỉ cần thêm markup.
- **Fix**: chèn vào card (sau chip nhóm):
  ```tsx
  {item.tags.length > 0 && (
    <div className="catalog-tags">
      {item.tags.map(t => (
        <span key={`${t.type}-${t.text}`} className={`catalog-tag ${t.type === "TABOO" ? "is-taboo" : "is-like"}`}>
          {t.type === "TABOO" ? "⊘ " : ""}{t.text}
        </span>
      ))}
    </div>
  )}
  ```
  (thêm `.catalog-tag.is-taboo{background:#fdf0e6;color:#8a4b1d}` nếu muốn phân biệt màu)

### Polish (Low, không chặn nếu PM chấp nhận)

1. **Mobile**: chữ trên 2 nút bị xuống dòng — "Lướ**i**" và "Thêm quà tặng" 2 dòng (ảnh `catalog-ui-v2-mobile.png`). Fix: `.catalog-view-toggle button, .catalog-add-btn{white-space:nowrap}`; ở ≤600px cho `catalog-toolbar-actions` grid 1 cột hoặc giảm padding chữ.
2. **Desktop**: nhãn 2 select bị cắt "Nền tảng: Tất c…", "Trạng thái: Tất…" do `min-width:140px`. Fix: `min-width:190px` (desktop) hoặc bỏ tiền tố "Nền tảng:"/"Trạng thái:" trong option.

## 3. Hồi quy chức năng (PASS)

- `playwright.catalog.config.ts` → **6/6**: Sửa (prefill + PATCH 200), Xóa chưa dùng 200, Xóa đang dùng **409** + toast + thẻ còn nguyên, Ẩn/hiện 200, responsive nút.
- `playwright.catalog-platforms.config.ts` → **6/6**: CRUD nền tảng, dropdown động, provider, upload ảnh (PNG/GIF 201; SVG 400), responsive.

## 4. Điều kiện cấp biên bản ĐẠT

1. Thêm khối render tags (UI-05) — 10 dòng JSX.
2. (Khuyến nghị) sửa 2 điểm polish mobile/nhãn select.
3. Stop server → `npm run build` → restart.
4. QA chạy lại `playwright.catalog-ui.config.ts` → cần **7/7 PASS** + 12/12 hồi quy.

## 5. Bằng chứng (`memoha/tests/qa/artifacts/`, copy tại `C:/Users/Admin/OpenBot/Shared/qa-evidence-catalog-ui/`)

- `catalog-ui-v2-desktop-grid.png` — Desktop Grid sau refactor (card 180px, thumb 96px, toolbar 1 hàng, stats đúng)
- `catalog-ui-v2-desktop-list.png` — Desktop List
- `catalog-ui-v2-mobile.png` — Mobile 390x844 (select 159px, còn lỗi xuống dòng chữ trên 2 nút)
- `catalog-ui-container-desktop.png` — đo container
