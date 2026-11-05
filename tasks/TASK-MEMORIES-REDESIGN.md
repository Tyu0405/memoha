# TASK-MEMORIES-REDESIGN — Đồng bộ màn Ký Ức theo prototype

## Mục tiêu và phạm vi

- Prototype tham chiếu: `https://memory-meetup-mingle.lovable.app/memories` và ảnh người dùng gửi `C:\Users\Admin\OpenBot\Shared\Transfers\c860b146-b2d2-47c7-8819-ed9e3174e0ed\image.png`.
- Đích triển khai: màn Ký Ức tại route hiện có `/timeline` trong checkout `D:\Project_hoangdn\memoha`.
- Đồng bộ hierarchy tiêu đề/mô tả, bộ chọn tháng, bộ lọc người thân, timeline ziczac quanh trục giữa có node/icon, thẻ ký ức và nhãn ngày/trạng thái như prototype.
- Giữ dữ liệu thật từ API, lọc người thân, Privacy Shield, nội dung nhạy cảm, route và điều hướng hiện có. Không hardcode tháng, ngày, nội dung hoặc số lượng mẫu; không đổi API/schema nếu chưa có quyết định.
- Mobile chuyển thành timeline một cột dễ đọc, không tràn ngang; giữ tương tác và nội dung trọng yếu.
- Bảo toàn staged/unstaged/untracked hiện có; không reset, commit, push hoặc cài package.

## Sprint backlog

| ID | Owner | Đầu ra | Definition of done | Phụ thuộc |
|---|---|---|---|---|
| MEM-01 | UI/UX | `docs/design/DESIGN-MEMORIES-TIMELINE.md` | Đối chiếu screenshot và prototype route; chốt layout desktop/mobile, thứ bậc chữ, màu/border/card, month controls, timeline nodes/icons, filter, empty/loading/error states, keyboard/focus và Privacy Shield. Nêu sai khác active nav trong ảnh nếu cần và chọn trạng thái đúng cho route Ký Ức. Không sửa code. | Ticket này |
| MEM-02 | Developer | Màn `/timeline` và style liên quan trong `src/**` | Giao diện khớp thiết kế đã chốt và ảnh mẫu ở desktop khoảng 1374×900; mobile 390px dùng một cột, không tràn ngang. Tháng và thẻ dựa trên API/data thật; lọc người thân và Privacy Shield vẫn hoạt động; nav chọn đúng Ký Ức. Không hồi quy route/data, không sửa ngoài phạm vi. Bằng chứng gồm ảnh desktop/mobile và typecheck/build nếu sẵn có; không commit/push/cài package. | MEM-01 |
| MEM-03 | PM | Đối chiếu bàn giao | So ảnh sau sửa với screenshot/prototype, rà soát DoD và xác nhận các phần chưa chứng minh; chỉ đánh dấu xong khi có bằng chứng trực quan. | MEM-02 |

## Đối chiếu sơ bộ

- Prototype route `/memories` có tiêu đề “Sợi chỉ nối những ngày thương”, mô tả hướng thời gian, điều khiển tháng và lọc người thân, thẻ xen trái/phải quanh một trục S nét đứt.
- Ảnh đính kèm cho thấy nội dung tương ứng, card nền ấm viền mảnh, ngày/trạng thái ở đầu thẻ, icon loại tương tác, ghi chú và chip người thân.
- Checkout hiện có route `src/app/(app)/timeline/page.tsx` dùng đường cong SVG và thẻ xen kẽ, nhưng thiếu điều khiển tháng; cần so chi tiết với mẫu trước khi sửa.
- Giữ route `/timeline` của sản phẩm; prototype dùng `/memories`. Trong ảnh mục “Quà Tặng” đang được tô chọn dù nội dung là Ký Ức, cần ưu tiên trạng thái điều hướng đúng route Ký Ức trừ khi UI/UX xác nhận khác.

## Rủi ro

- Thay đổi `timeline/page.tsx` và `globals.css` đã có sẵn trong worktree. Developer phải đọc diff và bảo toàn thay đổi đang có trước khi triển khai.
- Prototype hiện là tham chiếu trực quan; không có quyền chỉnh sửa project Lovable qua MCP trong phiên này. Đích code là checkout Memoha hiện có.
