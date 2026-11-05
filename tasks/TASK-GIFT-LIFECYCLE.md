# GIFT-01 — Quản lý quà tặng và vòng đời

## Mục tiêu

Triển khai BRD ngày 02/11/2026: quà là thực thể độc lập; một người nhận có nhiều quà và một ý tưởng/món quà có thể liên quan nhiều người nhận, nhiều sự kiện. Lịch sử, trạng thái và phản ứng phải phản ánh đúng từng lần tặng. Sự kiện kết thúc không tự đánh dấu quà là đã tặng.

## Phạm vi PO yêu cầu

- Wishlist theo người thân: nhập tay tên/link, thêm đề xuất từ sở thích và thông tin người nhận đã lưu.
- Panel sở thích/thông số người nhận ngay khi thêm/chọn quà.
- Vòng đời ý tưởng → chuẩn bị/đặt hàng → đã tặng; ghi phản ứng; cảnh báo tặng trùng theo lịch sử người nhận.
- Quà có thể gắn nhiều sự kiện và nhiều người nhận; giữ quà độc lập khi gỡ liên kết.
- Khi sự kiện qua mà quà chưa tặng: hỏi đã tặng, đến trễ (nhắc lại sau 2 ngày), hoặc hủy/gỡ liên kết; không tự chuyển trạng thái.
- Bảo toàn dữ liệu quà, sự kiện, người nhận và quyền riêng tư hiện có; không sửa migration đã áp dụng.

## Bàn giao theo vai trò

| Owner | Deliverable | Definition of done |
| --- | --- | --- |
| BA | `docs/specs/SPEC-GIFT-LIFECYCLE.md` | User stories và AC kiểm thử được cho toàn bộ BRD; chốt ý nghĩa quà dùng cho nhiều người/sự kiện, trạng thái và phản ứng theo từng lần tặng, xóa/gỡ không mất dữ liệu; nêu quyết định PO thật sự còn thiếu. |
| UI/UX | `docs/design/DESIGN-GIFT-LIFECYCLE.md` | Luồng wishlist, chọn/gắn quà, panel sở thích, cảnh báo trùng, soft prompt và mobile/a11y bám AC. |
| SA | `docs/arch/ARCH-GIFT-LIFECYCLE.md` | Contract dữ liệu/API/migration cộng dồn để chuyển mô hình `UserGifts.event_id` một sự kiện và `relative_id` một người sang nhiều liên kết; tenant isolation, trạng thái theo từng lần tặng, rollback/compatibility và nhắc lại 2 ngày. |
| Developer | Code, migration và tests | Luồng chạy với dữ liệu thật; dữ liệu cũ nguyên vẹn, không tự đánh dấu GIFTED; typecheck/build/tests đạt. |
| QA/Tester | Ma trận AC, log, ảnh và sign-off | Kiểm độc lập nghiệp vụ, DB/API/UI desktop/mobile, tenant, dữ liệu cũ, không trùng nhắc và hồi quy EVT-05/06/07. |

## Ràng buộc triển khai

Giữ nguyên staged/unstaged/untracked; không reset, commit, push hoặc cài package khi chưa được yêu cầu. Không đọc/in `.env*` hoặc secret. EVT-07 đang chờ QA nên các thay đổi gift phải được sắp xếp để không làm sai kết quả kiểm của sprint đó.
