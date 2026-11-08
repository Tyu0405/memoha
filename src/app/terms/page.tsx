import type { Metadata } from "next";
import Link from "next/link";
import { FileText } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "../../components/legal/legal-layout";

export const metadata: Metadata = {
  title: "Điều khoản dịch vụ — Memoha",
  description:
    "Điều khoản dịch vụ của Memoha theo Luật Thương mại điện tử 122/2025/QH15, Luật Quảng cáo sửa đổi 75/2025/QH15, Luật Bảo vệ quyền lợi người tiêu dùng 19/2023/QH15 và Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 (Phiên bản 2026-11-v1).",
};

const TERMS_TOC: LegalTocItem[] = [
  { id: "do-tuoi-su-dung", label: "1. Điều kiện về độ tuổi sử dụng (16+)" },
  { id: "pham-vi-dich-vu", label: "2. Phạm vi dịch vụ của Memoha" },
  { id: "quy-tac-su-dung", label: "3. Quy tắc sử dụng hợp pháp & trách nhiệm nội dung" },
  { id: "affiliate", label: "4. Liên kết Tiếp thị Liên kết (Affiliate) & Giao dịch TMĐT" },
  { id: "so-huu-tri-tue", label: "5. Quyền sở hữu trí tuệ & Dữ liệu của bạn" },
  { id: "gioi-han-trach-nhiem", label: "6. Giới hạn trách nhiệm hợp pháp" },
  { id: "khieu-nai", label: "7. Cơ chế tiếp nhận & giải quyết phản ánh, khiếu nại" },
  { id: "luat-ap-dung", label: "8. Luật áp dụng & Hiệu lực điều khoản" },
];

export default function TermsOfServicePage() {
  const highlightCard = (
    <div className="bg-[#2D4A3E]/8 border border-[#2D4A3E]/25 rounded-2xl p-5 mb-8 shadow-2xs">
      <div className="flex items-center gap-2 mb-2.5">
        <FileText className="text-[#2D4A3E] size-5 shrink-0" />
        <h2 className="text-sm font-bold text-[#291E19] uppercase tracking-wide">
          Tóm tắt Điều khoản Cốt lõi & Minh bạch Tiếp thị Liên kết (Phiên bản 2026-11-v1)
        </h2>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-stone-700">
        <li className="bg-white/95 p-3.5 rounded-xl border border-stone-200/80 shadow-2xs">
          <strong className="text-[#291E19] block text-sm">Độ tuổi từ đủ 16+</strong>
          <span className="mt-1 block leading-snug">
            Dành cho người dùng từ đủ 16 tuổi trở lên theo Điều 24 Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15.
          </span>
        </li>
        <li className="bg-white/95 p-3.5 rounded-xl border border-stone-200/80 shadow-2xs">
          <strong className="text-[#291E19] block text-sm">Minh bạch Affiliate</strong>
          <span className="mt-1 block leading-snug">
            Memoha không bán lẻ hàng hóa trực tiếp; các liên kết <code>/go/[catalogItemId]</code> dẫn tới sàn TMĐT đối
            tác mà không làm tăng giá mua của bạn.
          </span>
        </li>
        <li className="bg-white/95 p-3.5 rounded-xl border border-stone-200/80 shadow-2xs">
          <strong className="text-[#291E19] block text-sm">Giải quyết khiếu nại 03 ngày</strong>
          <span className="mt-1 block leading-snug">
            Tiếp nhận phản ánh dịch vụ trong 03 ngày làm việc (Luật 19/2023/QH15) và yêu cầu dữ liệu trong 02 ngày làm
            việc (NĐ 356/2025/NĐ-CP).
          </span>
        </li>
      </ul>
    </div>
  );

  return (
    <LegalLayout
      activePage="terms"
      badgeText="2026-11-v1"
      effectiveDate="08/11/2026"
      title="ĐIỀU KHOẢN DỊCH VỤ MEMOHA"
      subtitle="Chào mừng bạn đến với Memoha — không gian riêng tư giúp bạn ghi nhớ những ngày quan trọng, lưu giữ kỷ niệm hẹn hò và chuẩn bị những món quà, lời chúc chu đáo dành cho những người thân thương. Việc bạn tích chọn đồng ý với Điều khoản dịch vụ khi đăng ký tài khoản hoặc sử dụng Memoha xác lập thỏa thuận sử dụng dịch vụ hợp pháp giữa bạn và Memoha theo pháp luật Việt Nam hiện hành."
      tocItems={TERMS_TOC}
      highlightCard={highlightCard}
    >
      {/* Section 1 */}
      <section id="do-tuoi-su-dung" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          1. Điều kiện về độ tuổi sử dụng (Từ đủ 16 tuổi trở lên)
        </h2>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            Dịch vụ Memoha được thiết kế và cung cấp dành riêng cho người dùng <strong>từ đủ 16 tuổi trở lên</strong>.
          </li>
          <li>
            Khi đăng ký tài khoản trên Memoha, bạn bắt buộc phải xác nhận mình đã từ đủ 16 tuổi trở lên thông qua bước
            xác nhận độ tuổi riêng biệt. Nếu phát hiện tài khoản được tạo bởi người dưới 16 tuổi mà không có sự đồng ý
            hợp lệ của cha, mẹ hoặc người giám hộ theo Điều 24 Luật Bảo vệ dữ liệu cá nhân số{" "}
            <code className="text-xs bg-stone-100 px-1.5 py-0.5 rounded">91/2025/QH15</code>, Memoha có quyền tạm khóa và
            xóa tài khoản cùng dữ liệu liên quan.
          </li>
        </ol>
      </section>

      {/* Section 2 */}
      <section id="pham-vi-dich-vu" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          2. Phạm vi dịch vụ của Memoha
        </h2>
        <p>Memoha cung cấp cho người dùng cá nhân các công cụ số sau:</p>
        <ol className="list-decimal pl-5 space-y-2.5">
          <li>
            <strong>Sổ tay Quan hệ & Dòng thời gian Kỷ niệm:</strong> Quản lý hồ sơ người thân theo 4 nhóm (
            <em>Gia đình, Người thương, Bạn thân, Bạn bè</em>), lưu trữ thẻ sở thích (
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">LIKE</code>), thẻ điều cần tránh (
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">TABOO</code>), ghi chú riêng tư và lịch sử tương
            tác.
          </li>
          <li>
            <strong>Lịch Sự kiện Âm – Dương & Chuỗi Nhắc việc Đa chặng:</strong> Quy đổi ngày sinh nhật, ngày kỷ niệm,
            ngày giỗ Âm lịch Việt Nam sang Dương lịch hằng năm; hiển thị nhắc việc trên bảng điều khiển và gửi email
            nhắc lịch theo các mốc chuẩn bị quà (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">14 – 7 – 3 – 1 ngày</code>) khi bạn chủ động bật tính năng
            nhắc lịch.
          </li>
          <li>
            <strong>Hành trình Hẹn hò & Kỷ niệm (Date Journeys):</strong> Lập kế hoạch và lưu giữ nhật ký buổi hẹn đa
            điểm dừng, ghi chú chi phí và tải lên hình ảnh kỷ niệm riêng tư.
          </li>
          <li>
            <strong>
              Khám phá Quà tặng, Trắc nghiệm Chọn quà 1 phút & Thiệp Chọn quà Bí mật (/wishlist/[token]):
            </strong>{" "}
            Chấm điểm gợi ý quà tặng dựa trên sở thích/kiêng kỵ bạn đã lưu; tạo liên kết thiệp chọn quà công khai (ẩn
            100% giá tiền và ẩn liên kết mua hàng) để người thân tự tích chọn món quà yêu thích.
          </li>
          <li>
            <strong>Trợ lý Lời chúc Cá nhân hóa (Greeting Studio):</strong> Gợi ý các biến thể lời chúc theo đúng đại từ
            xưng hô Việt Nam, dịp kỷ niệm và 3 văn phong (<em>Ấm áp, Trang trọng, Hài hước</em>).
          </li>
        </ol>
      </section>

      {/* Section 3 */}
      <section id="quy-tac-su-dung" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          3. Quy tắc sử dụng hợp pháp và trách nhiệm nội dung của người dùng
        </h2>
        <p>Khi sử dụng Memoha, bạn cam kết:</p>
        <ol className="list-decimal pl-5 space-y-2.5">
          <li>
            <strong>Bảo mật tài khoản:</strong> Tự bảo quản mật khẩu đăng nhập và chịu trách nhiệm đối với các hoạt động
            diễn ra dưới tài khoản của mình.
          </li>
          <li>
            <strong>Tôn trọng quyền riêng tư của người thân và bên thứ ba:</strong> Chỉ lưu trữ thông tin, hình ảnh của
            người thân, bạn bè phục vụ mục đích ghi nhớ cá nhân, gia đình lành mạnh; không sử dụng Memoha để thu thập
            trái phép dữ liệu cá nhân, xâm phạm đời tư, danh dự, nhân phẩm của người khác.
          </li>
          <li>
            <strong>Nghiêm cấm nội dung vi phạm pháp luật:</strong> Không tải lên hình ảnh hoặc nhập văn bản (đặc biệt
            trên các liên kết Thiệp chọn quà <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/wishlist/[token]</code> gửi cho người khác) có nội dung trái
            pháp luật Việt Nam, trái thuần phong mỹ tục, lừa đảo, phát tán mã độc, hoặc xâm phạm quyền sở hữu trí tuệ.
          </li>
          <li>
            <strong>An toàn hệ thống:</strong> Không thực hiện hành vi tấn công từ chối dịch vụ, dò quét lỗ hổng, can
            thiệp trái phép vào cơ sở dữ liệu hoặc giả mạo yêu cầu máy chủ.
          </li>
        </ol>
      </section>

      {/* Section 4 */}
      <section id="affiliate" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          4. Bản chất Liên kết Tiếp thị Liên kết (Affiliate) và Giao dịch trên Sàn Thương mại Điện tử Đối tác
        </h2>
        <p>
          Tuân thủ <strong>Luật Thương mại điện tử số 122/2025/QH15</strong> (Điều 25, Điều 26),{" "}
          <strong>Luật Quảng cáo sửa đổi số 75/2025/QH15</strong> (Điều 23 khoản 2) và{" "}
          <strong>Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15</strong>, Memoha công bố minh bạch:
        </p>
        <ol className="list-decimal pl-5 space-y-3">
          <li>
            <strong>Memoha KHÔNG phải là người bán hàng hay sàn thương mại điện tử bán lẻ trực tiếp:</strong> Memoha
            không lưu kho hàng hóa, không trực tiếp thu tiền mua hàng, không xuất hóa đơn bán lẻ hàng hóa và không trực
            tiếp vận chuyển các sản phẩm quà tặng hiển thị trong mục Khám phá Quà tặng (
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/gifts</code>, <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/gift-ideas</code>) hoặc kết quả Trắc nghiệm chọn quà.
          </li>
          <li>
            <strong>Cơ chế Tiếp thị liên kết (Affiliate Marketing):</strong> Khi bạn bấm vào nút xem hoặc mua sản phẩm
            gợi ý (qua đường dẫn chuyển hướng <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/go/[catalogItemId]</code>), bạn sẽ được chuyển hướng sang trang
            gian hàng của nhà bán trên các sàn thương mại điện tử đối tác (như <strong>Shopee, Lazada, Tiki</strong>)
            thông qua mạng lưới tiếp thị liên kết <strong>AccessTrade</strong>. Nếu bạn hoàn tất đơn hàng trên sàn đối
            tác, Memoha có thể nhận được một khoản hoa hồng giới thiệu từ sàn/đối tác{" "}
            <strong>mà không làm tăng giá mua của bạn</strong>.
          </li>
          <li>
            <strong>Trách nhiệm giao dịch, chất lượng hàng hóa, bảo hành và đổi trả:</strong>
            <ul className="list-disc pl-5 mt-1.5 space-y-1.5">
              <li>
                Giá bán hiển thị trên Memoha là mức giá tham khảo tại thời điểm hệ thống kiểm tra định kỳ (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Watchdog</code>). Giá thanh toán cuối cùng, tình trạng còn hàng, phí vận chuyển và chương trình
                khuyến mãi được xác định trực tiếp trên sàn thương mại điện tử tại thời điểm bạn đặt hàng.
              </li>
              <li>
                Toàn bộ hợp đồng mua bán, thanh toán, giao nhận, bảo hành, đổi trả hàng hóa và giải quyết tranh chấp
                phát sinh từ đơn hàng thuộc trách nhiệm trực tiếp của <strong>Nhà bán hàng</strong> và{" "}
                <strong>Sàn thương mại điện tử đối tác</strong> nơi bạn đặt mua theo quy định của sàn đó và pháp luật
                bảo vệ quyền lợi người tiêu dùng.
              </li>
              <li>
                Về phía mình, Memoha duy trì bộ lọc gian hàng uy tín và công cụ kiểm tra liên kết tự động (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Dead-Link &amp; Price Drift Watchdog</code>) để kịp thời ẩn các liên kết hỏng, hết hàng hoặc
                thông tin sai lệch ngay khi phát hiện hoặc nhận được phản ánh của người dùng.
              </li>
            </ul>
          </li>
        </ol>
      </section>

      {/* Section 5 */}
      <section id="so-huu-tri-tue" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          5. Quyền sở hữu trí tuệ và Dữ liệu của bạn
        </h2>
        <ol className="list-decimal pl-5 space-y-2.5">
          <li>
            <strong>Dữ liệu và kỷ niệm của bạn thuộc về bạn:</strong> Bạn giữ toàn bộ quyền sở hữu hợp pháp đối với các
            nội dung văn bản, ghi chú, danh sách kỷ niệm và hình ảnh do bạn tạo ra hoặc tải lên Memoha. Bạn có toàn
            quyền tải về bản sao đầy đủ (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">JSON/CSV</code>) hoặc xóa vĩnh viễn bất cứ lúc nào tại mục{" "}
            <Link href="/settings" className="font-semibold text-[#2D4A3E] underline">
              Cài đặt (/settings)
            </Link>
            .
          </li>
          <li>
            <strong>Tài sản trí tuệ của Memoha:</strong> Giao diện, thiết kế, mã nguồn, biểu trưng (logo) và hệ thống
            mẫu câu/thuật toán gợi ý của Memoha thuộc quyền sở hữu hợp pháp của đơn vị vận hành Memoha.
          </li>
        </ol>
      </section>

      {/* Section 6 */}
      <section id="gioi-han-trach-nhiem" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          6. Giới hạn trách nhiệm hợp pháp
        </h2>
        <ol className="list-decimal pl-5 space-y-2.5">
          <li>
            Memoha nỗ lực duy trì hệ thống hoạt động ổn định, bảo mật và tính toán chính xác ngày sự kiện Âm – Dương lịch
            cũng như lịch gửi email nhắc việc. Tuy nhiên, việc nhận email nhắc lịch có thể phụ thuộc vào kết nối mạng,
            bộ lọc thư rác (Spam/Promotions) của nhà cung cấp hộp thư phía người nhận hoặc việc bạn đã bật tùy chọn nhắc
            lịch trong Cài đặt hay chưa.
          </li>
          <li>
            Trong phạm vi pháp luật Việt Nam cho phép, Memoha không chịu trách nhiệm bồi thường đối với các thiệt hại
            gián tiếp phát sinh từ giao dịch mua sắm giữa bạn và nhà bán hàng bên thứ ba trên sàn thương mại điện tử,
            hoặc do thông tin sai lệch do chính người dùng tự nhập vào hệ thống. Không điều khoản nào trong văn bản này
            loại trừ hoặc giới hạn các trách nhiệm bắt buộc của đơn vị vận hành theo quy định của Luật Bảo vệ quyền lợi
            người tiêu dùng số <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">19/2023/QH15</code> và Luật Bảo vệ dữ liệu cá nhân số{" "}
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">91/2025/QH15</code>.
          </li>
        </ol>
      </section>

      {/* Section 7 */}
      <section id="khieu-nai" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          7. Cơ chế tiếp nhận và giải quyết phản ánh, khiếu nại
        </h2>
        <p>
          Tuân thủ <strong>Điều 31 khoản 2 Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15</strong> và{" "}
          <strong>Nghị định số 356/2025/NĐ-CP</strong>:
        </p>
        <ol className="list-decimal pl-5 space-y-3">
          <li>
            <strong>Kênh tiếp nhận phản ánh, góp ý và khiếu nại:</strong>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>
                Gửi trực tiếp qua tính năng <strong>&ldquo;Góp ý&rdquo;</strong> ngay trên thanh điều hướng trong ứng
                dụng Memoha.
              </li>
              <li>
                Gửi thư điện tử tới địa chỉ:{" "}
                <a href="mailto:support@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
                  support@memoha.vn
                </a>{" "}
                (về dịch vụ, lỗi kỹ thuật, liên kết sản phẩm) hoặc{" "}
                <a href="mailto:privacy@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
                  privacy@memoha.vn
                </a>{" "}
                (về dữ liệu cá nhân, quyền riêng tư và yêu cầu gỡ bỏ nội dung).
              </li>
            </ul>
          </li>
          <li>
            <strong>Thời hạn tiếp nhận và xử lý:</strong>
            <ul className="list-disc pl-5 mt-1 space-y-1.5">
              <li>
                <strong>Đối với các yêu cầu thực hiện quyền của chủ thể dữ liệu cá nhân:</strong> Memoha phản hồi tiếp
                nhận trong vòng <strong>02 ngày làm việc</strong> và giải quyết theo đúng các mốc{" "}
                <strong>10 – 15 ngày</strong> (cung cấp/chỉnh sửa dữ liệu), <strong>15 – 20 ngày</strong> (rút đồng
                ý/hạn chế/phản đối xử lý), và <strong>20 – 30 ngày</strong> (xóa dữ liệu) quy định tại Điều 5 Nghị định{" "}
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">356/2025/NĐ-CP</code>.
              </li>
              <li>
                <strong>Đối với phản ánh, khiếu nại chung về dịch vụ người tiêu dùng:</strong> Memoha thông báo tiếp
                nhận và bắt đầu xem xét giải quyết trong vòng tối đa <strong>03 ngày làm việc</strong> kể từ ngày nhận
                được phản ánh (theo Điều 31 khoản 2 Luật số <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">19/2023/QH15</code>).
              </li>
              <li>
                <strong>
                  Đối với báo cáo nội dung vi phạm trên liên kết chia sẻ công khai (/wishlist/[token]):
                </strong>{" "}
                Memoha kiểm tra và khóa/gỡ bỏ nội dung vi phạm chậm nhất trong vòng <strong>24 giờ</strong> kể từ khi
                nhận được yêu cầu hợp lệ.
              </li>
            </ul>
          </li>
        </ol>
      </section>

      {/* Section 8 */}
      <section id="luat-ap-dung" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          8. Luật áp dụng và Hiệu lực điều khoản
        </h2>
        <p>
          Điều khoản dịch vụ này được điều chỉnh và giải thích theo pháp luật nước Cộng hòa xã hội chủ nghĩa Việt Nam.
          Văn bản này có hiệu lực kể từ ngày <strong>08/11/2026</strong> (Mã phiên bản:{" "}
          <code className="text-xs bg-stone-100 px-1.5 py-0.5 rounded font-bold">2026-11-v1</code>) và được lưu trữ công
          khai, thường xuyên tại đường dẫn{" "}
          <Link href="/terms" className="font-semibold text-[#2D4A3E] underline">
            /terms
          </Link>{" "}
          để bạn tra cứu bất cứ lúc nào.
        </p>
      </section>
    </LegalLayout>
  );
}
