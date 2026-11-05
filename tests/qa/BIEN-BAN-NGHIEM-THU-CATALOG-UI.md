# BIÊN BẢN NGHIỆM THU (SIGN-OFF) — REFACTOR UI ADMIN CATALOG (`/catalog`)

**Trạng thái: ĐẠT (PASS) — đủ điều kiện bàn giao**

- **Ngày**: 2026-11-04
- **Người nghiệm thu**: QA/Tester (kiểm thử độc lập)
- **Build**: `sVEdBsgJfpTnlAq4X3hxG` — `/api/health` 200, `/login` 200
- **Tài khoản**: `catalog-admin@example.test` (CATALOG_ADMIN)
- **Bộ test UI**: `tests/qa/catalog-ui-refactor.spec.ts` (8 case) · `playwright.catalog-ui.config.ts`
- **Kết quả UI**: **8/8 PASS** (17.4s)
- **Hồi quy chức năng**: `playwright.catalog.config.ts` **6/6 PASS** · `playwright.catalog-platforms.config.ts` **6/6 PASS**
- **Tổng**: **20/20 test PASS**

## 1. Kết quả từng tiêu chí (số đo thực tế)

| Case | Tiêu chí | Số đo | Kết quả |
| --- | --- | --- | --- |
| TC-UI-CAT-01 | Container max-w-7xl, không còn 896px | CSS `max-width:1280px`; viewport 1920 → khung **1280px**; viewport 1440 → trang **1092px**, lề trong khung **48/48** | **PASS** |
| TC-UI-CAT-02 | Header actions + Toolbar đồng bộ | Nút "Quản lý nền tảng" và "Thêm quà tặng" nằm **header bên phải h1**, cao **42px**; toolbar 1 hàng: search **455px** (co giãn), 2 select **190px** mỗi cái (không cắt nhãn), toggle ở cuối; tâm Y lệch **< 1px** | **PASS** |
| TC-UI-CAT-03 | Quick Stats | 9 / 9 / 0 / **4** khớp API; "Lượt click" đúng định dạng số | **PASS** |
| TC-UI-CAT-04 | Rich card: thumb, badge, provider, chip nhóm, **tag**, không cắt chữ | Thumb **96x96**; card cao **180px** (trước 452px); title **315.9px** 1 dòng; badge TIKI/SHOPEE/LAZADA; chip nhóm; **tag render đúng**: `['Nến thơm']`, "Đồ gốm", "Thời trang", "Ví da", "Sách", "Khăn", "Hoa" | **PASS** |
| TC-UI-CAT-05 | Cụm thao tác ≥32px, không dính | Switch **52x32**, Sửa/Xóa **36x36**, khoảng cách **12px** | **PASS** |
| TC-UI-CAT-06 | Toggle Lưới / Danh sách | Grid 2 cột ↔ List 1 cột, `aria-pressed` đúng | **PASS** |
| TC-UI-CAT-07 | Mobile 390x844 | Overflow **0**; stats 2 cột; select lọc **326px** (full width, nhãn đầy đủ); nút Sửa 36px; toolbar xếp dọc gọn | **PASS** |
| TC-UI-CAT-08 | Trang dịch lên sát trên, không còn khoảng trống | `main.catalog-page` bắt đầu ở **y=94px** (header app 64 + pt-3 + padding nhỏ); eyebrow y=94; h1 y=114 | **PASS** |

## 2. Các lỗi UI trước đó — trạng thái

| Mã | Nội dung | Trạng thái |
| --- | --- | --- |
| UI-01 | Thẻ quà bị bóp chữ thành cột dọc | **CLOSED** (card 180px, title 315.9px) |
| UI-02 | Select mobile 29px, toolbar vỡ | **CLOSED** (326px, stack dọc) |
| UI-03 | Container 1056px | **CLOSED** (max-w-7xl, khung 1280 ở màn rộng) |
| UI-04 | Toolbar rớt dòng | **CLOSED** (1 hàng, 42px đồng nhất) |
| UI-05 | Không render chip tags | **CLOSED** (tag hiển thị trên card, có `role="group" aria-label="Gift tags"`) |
| UI-06 | Switch 26px cao | **CLOSED** (52x32) |
| UI-07 | "Lượt click" = `0000000004` | **CLOSED** (= 4) |

## 3. Hồi quy chức năng (12/12 PASS)

- **Sửa & Xóa quà** (`playwright.catalog.config.ts` 6/6): drawer Sửa prefill + PATCH 200; Xóa quà chưa dùng 200; Xóa quà đang dùng **409 CATALOG_GIFT_IN_USE** + toast + thẻ còn nguyên; Ẩn/hiện 200; nút responsive.
- **Nền tảng / Provider / Upload** (`playwright.catalog-platforms.config.ts` 6/6): CRUD nền tảng (thêm/đổi tên/ẩn/hiện/xóa), dropdown động, provider trên thẻ, upload PNG/GIF 201, SVG 400, serve ảnh 200 + nosniff.

## 4. Ghi chú bàn giao

1. Ở viewport 1440, nội dung hiệu dụng 1092px do AppShell còn `md:px-12` (96px); nếu người dùng muốn nội dung đúng 1280px thì giảm padding shell (`md:px-6`). Hiện tại đã đạt trần max-w-7xl và không còn hiện tượng co 896px.
2. Trang không có padding-top lớn: nội dung bắt đầu y≈94px, sát tab sidebar.
3. Nhãn select hiển thị đầy đủ ("Nền tảng: Tất cả", "Trạng thái: Tất cả") trên cả desktop và mobile.
4. Vận hành Windows: stop server trước `npm run build` để tránh `EPERM … argon2.glibc.node`.

## 5. Bằng chứng (`memoha/tests/qa/artifacts/`, copy tại `C:/Users/Admin/OpenBot/Shared/qa-evidence-catalog-ui/`)

- `catalog-ui-v3-desktop-grid.png` — Desktop Grid: header actions, stats, toolbar 1 hàng, card có tag
- `catalog-ui-v3-desktop-list.png` — Desktop List
- `catalog-ui-v3-mobile.png` / `catalog-ui-v3-mobile-full.png` — Mobile 390x844
- `catalog-ui-v3-modal-platforms.png` — Modal Quản lý nền tảng
- `catalog-ui-toolbar-desktop.png` — đo toolbar/header

**Kết luận: QA ký nghiệm thu ĐẠT cho bản refactor UI `/catalog` (layout, toolbar, stats, rich card grid, tags, responsive) cùng toàn bộ hồi quy chức năng. PM đủ điều kiện bàn giao cho người dùng.**
