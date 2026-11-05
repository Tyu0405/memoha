# BÁO CÁO NGHIỆM THU — TAB QUÀ TẶNG (`/gifts`) DOCKER DRAWER: BỎ THẺ SPONSOR + UPLOAD ẢNH TỪ MÁY

- **Ngày**: 2026-11-04
- **Môi trường**: `http://localhost:3000` (standalone), BUILD_ID **`Klr8sIp2w0pnf2K1v3U3k`**
- **Tài khoản test**: `feedback-user@example.test` (tài khoản QA có dữ liệu người thân + quà mẫu)
- **Bộ test**: `tests/qa/gifts-drawer-upload.spec.ts` — config `tests/qa/playwright.gifts-drawer.config.ts`
- **Lệnh**: `npx playwright test --config tests/qa/playwright.gifts-drawer.config.ts`
- **Kết quả**: **5/6 PASS** — 1 FAIL là **bug mojibake thật của sản phẩm** (NHA-GIFT-01).

## 0. Sự cố môi trường đã xử lý trước khi test

| Bước | Chi tiết |
| --- | --- |
| Hiện tượng | Mọi route (`/`, `/login`, `/gifts`, `/api/*`) trả **500 Internal Server Error**; `/api/health` vẫn 200 |
| Nguyên nhân | Build lúc 14:57 **thất bại**: `.next/trace-build` ghi `"failed":true`; lỗi `EPERM: unlink '.next\standalone\node_modules\argon2\prebuilds\win32-x64\argon2.glibc.node'` — file bị **process server PID 13180 đang chạy khoá**, nên `next build` không thể thay `.next/standalone`; thư mục bị xoá dở chỉ còn `node_modules`, không còn `server.js`/`BUILD_ID` |
| Khắc phục | Dừng PID 13180 → xoá `.next/standalone` → `npm run build` (thành công) → khởi động lại `node --env-file=.env.local .next/standalone/server.js` |
| Xác nhận | BUILD_ID `Klr8sIp2w0pnf2K1v3U3k`; `/api/health`, `/login`, `/gifts` đều 200 |
| Khuyến nghị cho Dev | Trên Windows **phải stop server trước khi build** (hoặc dùng `next build` xuất thư mục dist riêng). Nếu không, build sẽ fail EPERM và để lại môi trường 500 toàn bộ. |

## 1. Yêu cầu 1 — Bỏ thẻ gợi ý / sponsor trong Drawer: **ĐẠT**

Test `TC-GIFT-01` (1280x850):
- Trong drawer `Thêm ý tưởng mới`: `Sponsor` = 0, `Xu hướng` = 0, `Xem nơi bán` = 0, `Lưu vào ý tưởng` = 0, `Gợi ý mua` = 0, `a[href*=shopee|tiki]` = 0.
- Vẫn đủ trường: Tên quà, Người nhận, Nguồn, Giá tiền, Sự kiện liên quan, Hình ảnh, Link sản phẩm, Ghi chú; nút footer "Lưu ý tưởng".
- Không có `pageerror`.
- **Lưu ý phạm vi**: khối "Gợi ý nhanh cho Ba · gia họa tóc · ✨Sponsor" vẫn còn **trên trang `/gifts`** (ngoài drawer, giống ảnh 1 của PM phần nền). Nếu yêu cầu là bỏ luôn trên trang thì cần ticket riêng.

## 2. Yêu cầu 2 — Upload ảnh từ máy: **ĐẠT**

Test `TC-GIFT-02` (desktop) + `TC-GIFT-04` (mobile 390x844):
- Bấm vùng "Chọn hình ảnh" → hiện panel có nút **"Tải ảnh từ máy"** + input file (`accept="image/png,image/jpeg,image/webp,image/gif"`).
- `setInputFiles` ảnh PNG 360x240 → `POST /api/uploads` trả **201** `{ url: "/api/uploads/<uuid>.png" }`.
- Preview hiển thị đúng ảnh: `naturalWidth=360, naturalHeight=240, complete=true`; có nút X để bỏ ảnh.
- Ảnh được serve lại `GET /api/uploads/<uuid>.png` → 200, `content-type: image/png`, `x-content-type-options: nosniff`.
- Bấm **Lưu ý tưởng** → drawer đóng, thẻ quà mới xuất hiện trong danh sách **có ảnh vừa upload**; `GET /api/gifts` xác nhận `imageUrl` lưu đúng.
- Mobile: drawer nằm trong viewport (x 18.7 → 371.5 / rộng 390), nút "Tải ảnh từ máy" cao 34px, preview 266x128, lưu thành công.

## 3. Bảo mật / API `/api/uploads`: **ĐẠT**

Test `TC-GIFT-05`:
| Case | Kết quả |
| --- | --- |
| Không đăng nhập | **401** |
| File text đổi đuôi `.png` (magic bytes sai) | **400** — "Chỉ hỗ trợ PNG, JPG, WEBP hoặc GIF." |
| Ảnh > 5 MB | **413** |
| Ảnh PNG hợp lệ | **201** + đọc lại 200 với `nosniff` |

Ghi nhận tích cực: route kiểm tra **magic bytes** (không tin đuôi file), lưu theo thư mục `userId` (cách ly người dùng), tên file `randomUUID`, không cho SVG (tránh XSS), giới hạn 5 MB.

## 4. Hồi quy nút thẻ quà: **ĐẠT**

Test `TC-GIFT-03` (lọc theo tên để không phụ thuộc phân trang):
- Quà **hệ thống gợi ý** (`isCustom=false`, vd "Hộp trà thảo mộc..."): 2 thẻ kiểm được → **0 nút "Sửa"**, **1 nút "Xóa"**.
- Quà **tự tạo** (`isCustom=true`, vd "Quà mobile ..."): có **1 nút "Sửa"** + **1 nút "Xóa"**.
- API guard: `PATCH /api/gift-items/<id>` trên quà hệ thống → **409** `Không thể sửa quà từ gợi ý hệ thống.`

## 5. BUG NHA-GIFT-01 — Thông điệp lỗi API bị mojibake (UTF-8 hỏng) — FAIL

| Trường | Nội dung |
| --- | --- |
| **Severity** | **Medium** (lỗi hiển thị text người dùng; không sai dữ liệu) |
| **File** | `src/features/gifts/repository.ts` (9 chuỗi) |
| **Dòng** | 10, 15, 39, 43, 45, 49, 54, 57, 68, 69 |
| **Steps** | `POST /api/gifts` với `directProductUrl: "ftp://bad-url"` |
| **Actual** | `{"message":"URL sáº£n pháº©m pháº£i báº¯t Ä‘áº§u báº±ng http:// hoáº·c https:// vÃ  khÃ´ng chá»©a thÃ´ng tin Ä‘Äƒng nháº­p."}` |
| **Expected** | `URL sản phẩm phải bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập.` |
| **Root cause** | File bị **double-encode**: UTF-8 bị đọc như Latin-1 rồi ghi lại UTF-8 (mojibake). Chỉ file này bị; các file gifts khác (`canonical.ts`, `gift-drawer.tsx`) đúng. |
| **Ảnh hưởng UI** | Không thấy trên UI hiện tại vì drawer dùng `/api/gift-items` (canonical.ts). Ảnh hưởng trực tiếp: consumer gọi `/api/gifts` (POST/PATCH legacy) và các message lỗi tiếng Việt của repository. |
| **Fix đề xuất** | Sửa lại 9 chuỗi về tiếng Việt có dấu đúng, ví dụ dòng 15: `new Error("URL sản phẩm phải bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập.")`. Sau đó chạy `npm run build` (đã stop server trước) và test lại. |
| **Regression test** | `TC-GIFT-06` — assert message không match `/Ã|Ä‘|áº|á»|Â|\uFFFD/` và phải có "Đường dẫn sản phẩm". Hiện **FAIL** đúng như bug. |

## 6. Bằng chứng (`memoha/tests/qa/artifacts/`)

- `gift-drawer-no-suggestions-desktop.png` — drawer sạch, không thẻ sponsor (đã chờ animation settle)
- `gift-drawer-upload-preview-desktop.png` — preview ảnh upload + nút "Tải ảnh từ máy"
- `gift-drawer-upload-preview-mobile.png` — mobile 390x844
- `gift-card-with-uploaded-image-desktop.png` / `gift-card-with-uploaded-image-mobile.png` — thẻ quà mới có ảnh upload
- `gift-cards-system-vs-custom.png` — so sánh nút Sửa/Xóa
- `gift-drawer-settled-opacity.png` — xác nhận drawer nền trắng đục (`opacity:1`, `rgb(255,255,255)`), không tái phát lỗi nền trong suốt

## 7. Kết luận

- **Yêu cầu 1 (bỏ sponsor trong drawer)**: ĐẠT.
- **Yêu cầu 2 (upload ảnh từ máy)**: ĐẠT trên desktop + mobile, API an toàn.
- **Hồi quy Sửa/Xóa**: ĐẠT.
- **Chưa sign-off** vì còn **NHA-GIFT-01 (Medium)** — mojibake message trong `repository.ts`; sửa xong chạy lại `TC-GIFT-06` là đủ điều kiện.
