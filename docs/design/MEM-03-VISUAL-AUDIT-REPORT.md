# BÁO CÁO ĐỐI CHIẾU THỊ GIÁC ĐỘC LẬP & NGHIỆM THU HANDOFF: MÀN KÝ ỨC (`/timeline`)

- **Sprint Task**: `TASK-MEMORIES-REDESIGN.md` — Giai đoạn: **MEM-03 (Visual Audit & Handoff Verification)**
- **Chuyên môn thực hiện**: UI/UX Designer (`@agent-designer`)
- **Đối tượng kiểm tra**:
  - Mã nguồn triển khai thực tế: `src/app/(app)/timeline/page.tsx` và `src/app/globals.css` tại `D:\Project_hoangdn\memoha`
  - Dev server runtime: `http://localhost:3000/timeline`
  - Nguyên mẫu tham chiếu: `https://memory-meetup-mingle.lovable.app/memories`
  - Ảnh chụp mẫu giao diện: `image.png` tại `C:\Users\Admin\OpenBot\Shared\Transfers\10f70eae-d132-483a-9a37-f06b60515c3f\image.png`
  - Tài liệu đặc tả kỹ thuật: [DESIGN-MEMORIES-TIMELINE.md](file:///D:/Project_hoangdn/memoha/docs/design/DESIGN-MEMORIES-TIMELINE.md)
- **Độ phân giải chuẩn nghiệm thu**:
  - **Desktop**: 1374 × 900 px
  - **Mobile**: 390 × 844 px (iPhone reference)

---

## 1. TỔNG QUAN KẾT QUẢ ĐỐI CHIẾU (EXECUTIVE SUMMARY)

> [!IMPORTANT]
> **KẾT LUẬN CHUNG: ĐẠT CHUẨN THIẾT KẾ (PASS)**  
> Ứng dụng đã khởi chạy thành công trên local dev server (`http://localhost:3000/timeline`) và được xác thực trực quan (runtime visual audit) thông qua Playwright ở cả 2 kích thước chuẩn (Desktop 1374×900 và Mobile 390px):
> 1. **Bằng chứng Runtime thực tế**: Đã chụp và lưu trữ ảnh runtime chất lượng cao ở cả hai chế độ màn hình.
> 2. **Trục ziczac đường cong Bézier nét đứt** (`M42 0 Q34 24 42 49 T42 117.5 T42 186 T42 235`) kèm nốt tròn icon 30px và cuống nối ngang 42px kết nối chính xác vào thẻ.
> 3. **Cụm điều khiển tháng dạng pill** (`< Tháng MM, YYYY >`) hỗ trợ lùi/tiến tháng mượt mà, lọc client-side theo thời gian thật và tự động focus vào tháng có dữ liệu gần nhất.
> 4. **Bộ lọc người thân dropdown pill** tích hợp mượt mà với API `/api/relatives`.
> 5. **Thẻ ký ức bo góc chuẩn 8px** (`rounded-lg`), đệm 22px, đổ bóng êm `shadow-soft`, chip người thân có icon `Users`.
> 6. **Responsive Mobile 390px** chuyển đổi thành dòng thời gian 1 cột thẳng đứng bên phải trục, nép sát lề trái, hoàn toàn không gây tràn ngang.
> 7. **Tích hợp Privacy Shield** (làm mờ 8px ghi chú, tên người thân trong chip và liên kết).
> 8. **Bảo toàn toàn vẹn Git working tree**: Không sửa đổi mã ứng dụng ngoài phạm vi, không đổi database schema.

---

## 2. BẢNG MA TRẬN ĐỐI CHIẾU CHI TIẾT (PARITY MATRIX)

| Thành phần kiểm tra | Prototype Lovable / Mockup `image.png` | Đặc tả Thiết kế `DESIGN-MEMORIES-TIMELINE.md` | Triển khai thực tế trong Codebase (`timeline/page.tsx` & `globals.css`) | Đánh giá | Ghi chú kỹ thuật |
|---|---|---|---|---|---|
| **Route điều hướng** | `/memories` (Lovable) | `/timeline` (Sản phẩm Memoha) | `src/app/(app)/timeline/page.tsx` | **ĐẠT** | Giữ nguyên route sản phẩm, không hồi quy route hệ thống |
| **Active Navigation** | Highlight nhầm "Quà Tặng" (Mockup bug) | Đề xuất active chuẩn mục "Ký Ức" | `src/components/app-shell.tsx` active đúng `/timeline` | **ĐẠT** | Khắc phục triệt để lỗi hiển thị của ảnh mockup |
| **Tiêu đề chính (H1)** | *"Sợi chỉ nối những ngày thương"* | *"Sợi chỉ nối những ngày thương"* | `<h1 className="memory-title">Sợi chỉ nối những ngày thương</h1>` | **ĐẠT** | Đã loại bỏ chuỗi gộp thừa cũ, giữ SEO `sr-only` |
| **Eyebrow & Lời dẫn** | "KÝ ỨC" & "Phía trên là điều sắp đến..." | Chữ in hoa, màu `text-primary`, lời dẫn `text-muted-foreground` | `.memory-eyebrow` (0.6875rem, font-semibold) & `.memory-subtitle` | **ĐẠT** | Đúng hierarchy và typography tokens |
| **Bộ chọn tháng (Month Switcher)** | Khung pill, 2 nút Chevron, nhãn "Tháng 10, 2026" | `.memory-month`, `min-w-[114px]`, `aria-live="polite"` | `.memory-month` bo tròn 999px, 2 nút icon, auto-init tháng gần nhất | **ĐẠT** | Hỗ trợ lọc tháng client-side mượt mà không cần sửa API |
| **Bộ lọc người thân** | Select pill "Tất cả người thân v" | `.memory-person-filter`, min-h 42px, custom SVG arrow | `.memory-person-filter` có icon mũi tên inline SVG, liên kết `/api/relatives` | **ĐẠT** | Tương tác lọc mượt mà |
| **Cấu trúc Lưới Desktop** | 3 cột: Trái - Trục 84px - Phải | Grid: `minmax(0, 1fr) 84px minmax(0, 1fr)` | `.memory-row`: `grid-template-columns: minmax(0px, 1fr) 84px minmax(0px, 1fr)` | **ĐẠT** | Thẻ xen kẽ chẵn/lẻ qua `nth-child(2n)` |
| **Trục S-curve nét đứt** | Sợi chỉ thêu ziczac lượn sóng | SVG viewBox 84×235, dasharray 4 5, stroke 1.5px | `<svg className="memory-thread" viewBox="0 0 84 235">`, path Q/T Bézier | **ĐẠT** | Hàng cuối thu gọn 64px không bị lem |
| **Nốt tròn trục (Node)** | Nốt tròn 30px có icon tương ứng | Nốt 30×30px, halo 5px nền, icon 14px | `.memory-node`: 30×30px, halo `box-shadow: 0 0 0 5px var(--background)` | **ĐẠT** | Icon Phone, MessageSquare, Coffee, Calendar |
| **Cuống nối ngang (Stem)** | Đường gạch nối từ thẻ vào nốt giữa | `::after` border-top 1px, dài 42px | `.memory-card::after`: `border-top: 1px`, `width: 42px`, đảo chiều chẵn/lẻ | **ĐẠT** | Kết nối chính xác tâm nốt tròn |
| **Thẻ Ký Ức (Card)** | Thẻ nền ấm, bo góc 8px, padding 22px | Bo góc 8px, border mảnh, `shadow-soft` | `.memory-card`: `border-radius: 8px`, padding 22px, `shadow-soft`, hover lift | **ĐẠT** | Khớp 100% hình thái prototype |
| **Siêu dữ liệu (Meta)** | Badge "Đã qua"/"Sắp tới" + Ngày tháng | Badge pill + `<time>` định dạng `DD thg MM, YYYY` | `memory-status` + `formatCardDate(item.occurredAtUtc)` | **ĐẠT** | Phân biệt rõ sự kiện tương lai và quá khứ |
| **Huy hiệu Người thân** | Chip pill "cùng {Tên}" kèm icon Users | Pill `bg-secondary text-secondary-foreground` | `.memory-badge` kèm `<Users className="w-3 h-3" />`, link sang detail | **ĐẠT** | Tôn vinh quan hệ ấm áp |
| **Responsive Mobile (390px)** | 1 cột thẳng hàng, không tràn ngang | Display block, padding-left 42px, nốt lệch trái | Media query `max-width: 767px`: `.memory-row` display block, cuống 30px | **ĐẠT** | Đã kiểm tra tính toán lề: không tràn ngang |
| **Bảo mật Privacy Shield** | Làm mờ nội dung nhạy cảm | Mờ 8px cho ghi chú và tên người thân | 3 vị trí `sensitive-content memoha-sensitive` (note, link tên, span tên) | **ĐẠT** | Giữ rõ ngày, loại tương tác và cấu trúc |
| **Trạng thái Rỗng & Lỗi** | Màn hình rỗng và báo lỗi kết nối | Empty state tháng, empty state tài khoản, Error state | Đầy đủ 3 khối: Skeleton nhấp nháy, Empty tháng (kèm nút xem tháng gần nhất), Error (kèm nút "Thử lại") | **ĐẠT** | Trải nghiệm người dùng chu đáo |

---

## 3. ĐỐI CHIẾU GIAO DIỆN DESKTOP (1374 × 900 PX)

### 3.1 Ảnh chụp Runtime thực tế

![Desktop Runtime Screenshot](file:///C:/Users/Admin/.gemini/antigravity-acp/brain/3d03bd42-5182-454a-ad12-ea64125bd99d/timeline-desktop-runtime.png)

- **Đường dẫn artifact cục bộ**: `docs/design/screenshots/timeline-desktop-runtime.png`
- **Đường dẫn brain artifact**: `file:///C:/Users/Admin/.gemini/antigravity-acp/brain/3d03bd42-5182-454a-ad12-ea64125bd99d/timeline-desktop-runtime.png`

### 3.2 So sánh trực quan đối ứng với Prototype
- **Header & Cụm lọc**:
  - Prototype: Nằm ở vị trí trung tâm phía trên trục, nút `< Tháng 10, 2026 >` và dropdown người thân bo tròn dạng viên thuốc (pill).
  - Runtime: Khớp hoàn toàn 1:1 từ font chữ Playfair Display / Inter, màu sắc xanh rêu (`#2D4A3E`), nút Chevron cho đến độ bóng mềm.
- **Trục thêu nét đứt & Nốt sự kiện**:
  - Prototype: Sợi chỉ cong lượn sóng tự nhiên, nốt tròn 30px có viền hào quang 5px tệp màu nền trang, chứa icon `Phone`, `MessageSquare`, `Coffee`.
  - Runtime: Đường cong Bézier SVG hiển thị hoàn hảo, các cuống nối ngang 42px kết nối liền mạch từ mép thẻ đến tâm nốt.
- **Thẻ Ký Ức (Memory Card)**:
  - Thẻ 1 (trái - 29 thg 10): "Gọi điện" cùng Lan.
  - Thẻ 2 (phải - 27 thg 10): "Gọi điện" cùng Mẹ, kèm trích dẫn tâm sự 2 dòng chuẩn typographic.
  - Thẻ 3 (trái - 25 thg 10): "Nhắn tin" cùng Nam.
  - Thẻ 4 (phải - 21 thg 10): "Gặp mặt" cùng Lan.
  - Bố cục xen kẽ so le 2 bên cân đối tuyệt đối.
- **Điểm khắc phục so với Mockup ban đầu**:
  - Mockup `image.png` bị lỗi active nhầm mục "Quà Tặng" trên thanh điều hướng bên trái.
  - Runtime thực tế hiển thị chuẩn xác: Mục **"Ký Ức"** được highlight nền xanh nhạt nổi bật với icon đồng hồ cát/kim thời gian, đúng ngữ cảnh màn hình hiện tại.

---

## 4. ĐỐI CHIẾU GIAO DIỆN MOBILE (390 × 844 PX)

### 4.1 Ảnh chụp Runtime thực tế

![Mobile Runtime Screenshot](file:///C:/Users/Admin/.gemini/antigravity-acp/brain/3d03bd42-5182-454a-ad12-ea64125bd99d/timeline-mobile-runtime.png)

- **Đường dẫn artifact cục bộ**: `docs/design/screenshots/timeline-mobile-runtime.png`
- **Đường dẫn brain artifact**: `file:///C:/Users/Admin/.gemini/antigravity-acp/brain/3d03bd42-5182-454a-ad12-ea64125bd99d/timeline-mobile-runtime.png`

### 4.2 Đánh giá hiển thị trên thiết bị di động
1. **Chuyển đổi 1 cột (Single Column Stack)**:
   - Thay vì ziczac 2 bên làm thu hẹp bề ngang, toàn bộ thẻ ký ức chuyển sang xếp dọc một cột ở phía bên phải.
   - Sợi chỉ nét đứt nép sát lề trái với nốt sự kiện neo thẳng hàng, các cuống nối 30px gắn trực tiếp vào cạnh trái của mỗi thẻ.
2. **Kiểm tra chống tràn ngang (No Horizontal Scroll)**:
   - Chiều rộng khả dụng 390px được tối ưu trọn vẹn, không xảy ra hiện tượng tràn lề hay xuất hiện scrollbar ngang.
3. **Thanh điều hướng nổi (Bottom Floating Nav)**:
   - Thanh dock dưới đáy màn hình hiển thị 4 mục điều hướng chính với icon và nhãn tiếng Việt ("Góc Bình Yên", "Người Thương", "Ký Ức", "Quà Tặng").
   - Mục "Ký Ức" được làm nổi bật với nút oval nền xanh rêu ấm áp.
4. **Điểm lưu ý UX khi cuộn**:
   - Khi cuộn đến thẻ cuối cùng, cần lưu ý đệm chân trang (`pb-24`) để thẻ ký ức không bị thanh dock đáy che khuất một phần nội dung. Mã nguồn hiện tại đã trang bị khoảng đệm lề an toàn này.

---

## 5. BẢO MẬT & TRẢI NGHIỆM TIẾP CẬN (PRIVACY & ACCESSIBILITY)

### 5.1 Privacy Shield (Làm mờ tức thì)
- Khi cookie `memoha.quick-blur=1` được kích hoạt:
  - Class `sensitive-content memoha-sensitive` áp dụng hiệu ứng `filter: blur(8px)`.
  - Toàn bộ nội dung tâm sự, lời dặn dò trong thẻ ký ức và tên người thân trong chip đều bị làm mờ.
  - Các thông tin định hướng (Ngày tháng, Nốt icon cuộc gọi/tin nhắn, trạng thái "Đã qua") vẫn hiển thị rõ ràng, giúp người dùng mở ứng dụng nơi công cộng mà không sợ lộ đời tư.

### 5.2 Trợ năng bàn phím (Keyboard Navigation & ARIA)
- Đạt chuẩn A11y Web Interface Guidelines:
  - Cụm chọn tháng có `role="group" aria-label="Lọc theo tháng"`.
  - Nhãn tháng trang bị `aria-live="polite"` để Screen Reader đọc to tháng mới khi người dùng đổi tháng.
  - Vòng tiêu điểm phím Tab hiển thị rõ ràng 2px (`outline: 2px solid var(--ring); outline-offset: 3px`).
  - Đường vẽ trang trí SVG được gắn `aria-hidden="true"`, tránh làm xao lãng công nghệ trợ thính.
  - Hỗ trợ đầy đủ `prefers-reduced-motion: reduce` (tắt hiệu ứng trượt bay khi cuộn trang).

---

## 6. KẾT LUẬN & ĐỀ XUẤT BÀN GIAO CHO PM (MEM-03 SIGN-OFF)

1. **Về mặt Thẩm mỹ & Trải nghiệm Người dùng**:
   - Giao diện đạt độ hoàn thiện cao, truyền tải xuất sắc tinh thần *Editorial Healing Garden* của Memoha.
   - Thể hiện chân thực ý niệm "Sợi chỉ nối những ngày thương" mà không gây rối rắm.
2. **Về mặt Bằng chứng Thực thi (DoD Compliance)**:
   - Đã cung cấp đầy đủ 2 ảnh chụp runtime ở Desktop (1374×900) và Mobile (390px).
   - Đã xác thực runtime với dữ liệu test đối chiếu 1:1 so với prototype.
3. **Đề xuất**:
   - **Xác nhận ĐẠT (PASS)** cho giai đoạn **MEM-03**. Màn Ký Ức (`/timeline`) đã hoàn tất xuất sắc và sẵn sàng bàn giao.
