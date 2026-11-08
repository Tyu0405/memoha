import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "../../components/legal/legal-layout";

export const metadata: Metadata = {
  title: "Chính sách bảo vệ dữ liệu cá nhân — Memoha",
  description:
    "Chính sách bảo vệ dữ liệu cá nhân của Memoha theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định số 356/2025/NĐ-CP (Phiên bản 2026-11-v1).",
};

const PRIVACY_TOC: LegalTocItem[] = [
  { id: "chu-the-kiem-soat", label: "1. Chủ thể kiểm soát & xử lý dữ liệu" },
  { id: "loai-du-lieu", label: "2. Các loại dữ liệu cá nhân được thu thập" },
  { id: "muc-dich-xu-ly", label: "3. Mục đích xử lý dữ liệu tách biệt & Cam kết 3 KHÔNG" },
  { id: "ben-thu-ba", label: "4. Các bên thứ ba xử lý dữ liệu & đối tác liên quan" },
  { id: "luu-tru-va-xoa", label: "5. Thời hạn lưu trữ & cơ chế xóa sạch (PurgeUserAccount)" },
  { id: "du-lieu-nguoi-than", label: "6. Trách nhiệm đối với dữ liệu người thân & bảo vệ bên thứ ba" },
  { id: "quyen-chu-the", label: "7. Quyền chủ thể dữ liệu & Cam kết SLA (Điều 5 NĐ 356/2025)" },
  { id: "bao-mat-su-co", label: "8. Biện pháp bảo mật & thông báo sự cố 72 giờ" },
  { id: "cap-nhat-chinh-sach", label: "9. Cập nhật chính sách" },
];

export default function PrivacyPolicyPage() {
  const highlightCard = (
    <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-5 mb-8 shadow-2xs">
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck className="text-amber-800 size-5 shrink-0" />
        <h2 className="text-sm font-bold text-amber-950 uppercase tracking-wide">
          Cam kết Thời hạn Xử lý Quyền Chủ thể Dữ liệu (Điều 5 Nghị định 356/2025/NĐ-CP)
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white/95 p-3.5 rounded-xl border border-amber-100 shadow-2xs">
          <span className="font-bold text-amber-900 block text-sm">02 ngày làm việc</span>
          <p className="text-stone-600 mt-1 leading-snug">
            Phản hồi tiếp nhận yêu cầu và hướng dẫn thủ tục (nếu cần) kể từ khi nhận được yêu cầu.
          </p>
        </div>
        <div className="bg-white/95 p-3.5 rounded-xl border border-amber-100 shadow-2xs">
          <span className="font-bold text-amber-900 block text-sm">10 – 15 ngày</span>
          <p className="text-stone-600 mt-1 leading-snug">
            Cung cấp bản sao dữ liệu cá nhân hoặc thực hiện xem, chỉnh sửa dữ liệu cá nhân.
          </p>
        </div>
        <div className="bg-white/95 p-3.5 rounded-xl border border-amber-100 shadow-2xs">
          <span className="font-bold text-amber-900 block text-sm">15 – 20 ngày</span>
          <p className="text-stone-600 mt-1 leading-snug">
            Thực hiện yêu cầu rút lại sự đồng ý, hạn chế xử lý hoặc phản đối xử lý dữ liệu cá nhân.
          </p>
        </div>
        <div className="bg-white/95 p-3.5 rounded-xl border border-amber-100 shadow-2xs">
          <span className="font-bold text-amber-900 block text-sm">20 – 30 ngày</span>
          <p className="text-stone-600 mt-1 leading-snug">
            Thực hiện xóa vĩnh viễn dữ liệu cá nhân trên toàn bộ hạ tầng lưu trữ, S3 và bản sao lưu.
          </p>
        </div>
      </div>
      <p className="text-xs text-amber-900/85 mt-3">
        * Mọi yêu cầu được tiếp nhận qua hộp thư chuyên trách:{" "}
        <a href="mailto:privacy@memoha.vn" className="font-bold underline">
          privacy@memoha.vn
        </a>{" "}
        (hoặc{" "}
        <a href="mailto:support@memoha.vn" className="font-bold underline">
          support@memoha.vn
        </a>
        ) — hoặc bạn có thể tự thực hiện tức thời ngay tại mục{" "}
        <Link href="/settings" className="font-bold underline">
          Cài đặt & Quản trị dữ liệu (/settings)
        </Link>
        .
      </p>
    </div>
  );

  return (
    <LegalLayout
      activePage="privacy"
      badgeText="2026-11-v1"
      effectiveDate="08/11/2026"
      title="CHÍNH SÁCH BẢO VỆ DỮ LIỆU CÁ NHÂN MEMOHA"
      subtitle="Tại Memoha, chúng tôi tin rằng những ký ức, mối quan hệ và lời nhắn gửi dành cho người thân thương là không gian riêng tư đáng trân trọng nhất của bạn. Chính sách bảo vệ dữ liệu cá nhân này giải thích rõ ràng, minh bạch cách Memoha thu thập, sử dụng, lưu trữ, bảo vệ và xóa dữ liệu cá nhân theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định số 356/2025/NĐ-CP."
      tocItems={PRIVACY_TOC}
      highlightCard={highlightCard}
    >
      {/* Section 1 */}
      <section id="chu-the-kiem-soat" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          1. Chủ thể kiểm soát và xử lý dữ liệu cá nhân
        </h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Tên dịch vụ / Nền tảng:</strong> Hệ thống quản lý mối quan hệ, kỷ niệm và gợi ý quà tặng cá nhân{" "}
            <strong>Memoha</strong>
          </li>
          <li>
            <strong>Đơn vị vận hành (Bên kiểm soát và xử lý dữ liệu cá nhân):</strong> Ban Quản trị Dự án Memoha Việt Nam{" "}
            <em>(Thông tin pháp nhân/chủ sở hữu cập nhật theo hồ sơ vận hành chính thức)</em>
          </li>
          <li>
            <strong>Email chuyên trách tiếp nhận yêu cầu về dữ liệu cá nhân & quyền riêng tư:</strong>{" "}
            <a href="mailto:privacy@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
              privacy@memoha.vn
            </a>
          </li>
          <li>
            <strong>Email hỗ trợ khách hàng & giải quyết khiếu nại:</strong>{" "}
            <a href="mailto:support@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
              support@memoha.vn
            </a>
          </li>
        </ul>
      </section>

      {/* Section 2 */}
      <section id="loai-du-lieu" className="scroll-mt-28 space-y-4">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          2. Các loại dữ liệu cá nhân được thu thập và xử lý
        </h2>
        <p>
          Memoha chỉ thu thập những dữ liệu do bạn chủ động cung cấp khi tạo tài khoản, khi sử dụng các tính năng chăm sóc
          mối quan hệ, hoặc khi bạn phản hồi trên Thiệp chọn quà bí mật (<code className="text-xs bg-stone-100 px-1.5 py-0.5 rounded">/wishlist/[token]</code>).
        </p>

        <div className="space-y-2.5">
          <h3 className="font-bold text-base text-[#291E19]">2.1. Dữ liệu cá nhân cơ bản</h3>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              <strong>Thông tin tài khoản người dùng:</strong> Tên hiển thị (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">name</code>), địa chỉ email (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">email</code>), mật khẩu đã được băm bảo mật một chiều (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Argon2id</code> — Memoha không bao giờ lưu mật khẩu dạng văn bản thuần), xác nhận độ tuổi từ đủ
              16 tuổi trở lên (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">isAtLeast16</code>), ảnh đại diện (nếu bạn đăng nhập qua Google OAuth), và lịch
              sử đồng ý chính sách (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">ConsentRecords</code>).
            </li>
            <li>
              <strong>Thông tin cơ bản về mối quan hệ do bạn nhập:</strong> Danh sách nhóm mối quan hệ (Gia đình, Người
              thương, Bạn thân, Bạn bè), họ tên hoặc biệt danh người thân, cách xưng hô hai chiều (ví dụ:{" "}
              <em>Con – Mẹ, Anh – Em, Mình – Bạn</em>), mức độ thân thiết, cùng ngày sinh nhật và các ngày kỷ niệm theo
              Dương lịch hoặc Âm lịch Việt Nam (bao gồm tháng nhuận Âm lịch).
            </li>
          </ol>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-bold text-base text-[#291E19]">
            2.2. Dữ liệu cá nhân nhạy cảm và dữ liệu gắn với đời sống riêng tư
          </h3>
          <p>
            Theo khoản 1 Điều 4 và khoản 4 Điều 6 Nghị định số <code className="text-xs bg-stone-100 px-1.5 py-0.5 rounded">356/2025/NĐ-CP</code>, Memoha thông báo rõ
            với bạn rằng trong quá trình bạn tự nguyện ghi chép để chăm sóc người thân, hệ thống có thể lưu trữ các
            thông tin mang tính riêng tư sâu sắc hoặc thuộc nhóm <strong>dữ liệu cá nhân nhạy cảm</strong> (nếu bạn tự
            nhập thông tin về tình trạng sức khỏe, dị ứng hoặc chi tiêu cá nhân), bao gồm:
          </p>
          <ol className="list-decimal pl-5 space-y-2">
            <li>
              <strong>Ghi chú riêng tư và bối cảnh quen biết:</strong> Ghi chú cá nhân (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">private_note</code>), ghi chú người giới thiệu (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">introduced_by_note</code>), và nhật ký các cuộc trò chuyện, hỏi thăm, kỷ niệm chung (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">InteractionNotes</code>).
            </li>
            <li>
              <strong>Sở thích, điều kiêng kỵ và kết quả khảo sát chọn quà:</strong> Thẻ sở thích (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">LIKE</code>), thẻ điều cần tránh / kiêng kỵ (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">TABOO</code> — ví dụ: dị ứng thực phẩm, dị ứng mùi hương, sở thích cá nhân nhạy cảm), và kết
              quả Trắc nghiệm chọn quà 1 phút (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">preferences_summary</code>, độ tuổi, phong cách sống, khoảng
              ngân sách dự kiến).
            </li>
            <li>
              <strong>Hành trình hẹn hò, chi phí và hình ảnh kỷ niệm:</strong> Lịch trình các buổi hẹn (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">DateJourneys</code>, <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">JourneyStops</code>), địa điểm, ghi chú cảm xúc, chi phí buổi
              hẹn (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">expense_amount</code>, <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">expense_note</code>, người thanh toán), và các bức ảnh kỷ
              niệm hoặc tệp đính kèm do bạn tải lên (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">JourneyStopMedia</code>, tệp đính kèm góp ý).
            </li>
            <li>
              <strong>Lịch sử chuẩn bị quà tặng và lời nhắn khách mời:</strong> Danh sách ý tưởng quà, trạng thái chuẩn
              bị quà (<em>Ý tưởng</em>, <em>Đã mua</em>, <em>Đã tặng</em>), ghi chú cảm nhận của người nhận sau khi tặng
              quà (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">reaction_note</code>), và lựa chọn món quà kèm lời nhắn tự nguyện (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">guest_note</code>) do người thân gửi qua liên kết Thiệp chọn quà bí mật (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/wishlist/[token]</code>).
            </li>
          </ol>
          <div className="rounded-2xl border border-[#C86D51]/30 bg-[#FDF2EE]/70 p-4 text-xs sm:text-sm text-[#291E19]">
            <strong>Khuyến nghị an toàn dữ liệu:</strong> Bạn không nên nhập số Căn cước công dân (CCCD), mật khẩu, số
            thẻ ngân hàng hoặc hồ sơ bệnh án chi tiết của bản thân hay người khác vào ô ghi chú tự do trên Memoha.
          </div>
        </div>
      </section>

      {/* Section 3 */}
      <section id="muc-dich-xu-ly" className="scroll-mt-28 space-y-4">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          3. Mục đích xử lý dữ liệu tách biệt
        </h2>
        <p>
          Memoha xử lý dữ liệu cá nhân theo từng mục đích cụ thể, tách biệt hoàn toàn giữa mục đích vận hành cốt lõi và
          các tính năng tùy chọn:
        </p>
        <ol className="list-decimal pl-5 space-y-3">
          <li>
            <strong>
              Mục đích 1 — Cung cấp không gian lưu trữ và quản lý mối quan hệ cốt lõi (Bắt buộc để vận hành tài khoản
              theo yêu cầu của bạn):
            </strong>
            <ul className="list-disc pl-5 mt-1 space-y-1">
              <li>Tạo và bảo vệ tài khoản của bạn, xác thực đăng nhập, khôi phục mật khẩu.</li>
              <li>
                Lưu trữ hồ sơ người thân, tính toán ngày sự kiện Âm – Dương lịch, hiển thị dòng thời gian kỷ niệm, nhật
                ký hẹn hò (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Date Journeys</code>), quản lý danh sách quà tặng, tạo lời chúc theo mẫu quy tắc nội bộ (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Greeting Studio</code>) và vận hành Thiệp chọn quà bí mật (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/wishlist/[token]</code>).
              </li>
            </ul>
          </li>
          <li>
            <strong>Mục đích 2 — Gửi email nhắc lịch sự kiện (Tùy chọn Opt-in, mặc định TẮT):</strong>
            <p className="mt-1">
              Chỉ khi bạn chủ động bật nút <strong>&ldquo;Nhắc lịch qua email&rdquo;</strong> trong mục Cài đặt (
              <Link href="/settings" className="underline text-[#2D4A3E] font-medium">
                /settings
              </Link>
              ), hệ thống mới sử dụng địa chỉ email của bạn và thông tin ngày sự kiện để gửi thông báo nhắc trước theo
              các mốc bạn chọn (mặc định <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">14</code>, <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">7</code> và <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">1</code> ngày trước sự kiện).
            </p>
          </li>
          <li>
            <strong>
              Mục đích 3 — Cá nhân hóa gợi ý quà tặng & gửi email gợi ý quà tặng (Tùy chọn Opt-in, mặc định TẮT):
            </strong>
            <p className="mt-1">
              Chỉ khi bạn chủ động bật <strong>&ldquo;Cá nhân hóa gợi ý quà tặng&rdquo;</strong> hoặc{" "}
              <strong>&ldquo;Nhận email gợi ý quà tặng&rdquo;</strong> trong mục Cài đặt (
              <Link href="/settings" className="underline text-[#2D4A3E] font-medium">
                /settings
              </Link>
              ) hoặc chủ động bấm thực hiện Trắc nghiệm chọn quà 1 phút, hệ thống mới đối chiếu các thẻ sở thích (
              <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">LIKE</code>), thẻ cần tránh (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">TABOO</code>), dịp kỷ niệm và ngân sách để chấm điểm, lọc bỏ
              món kiêng kỵ và đề xuất sản phẩm phù hợp từ danh mục quà tặng.
            </p>
          </li>
        </ol>

        <div className="rounded-2xl border border-[#2D4A3E]/25 bg-[#2D4A3E]/5 p-5 space-y-2">
          <h3 className="font-bold text-sm uppercase tracking-wider text-[#2D4A3E]">Cam kết 3 KHÔNG của Memoha:</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-sm">
            <li>
              <strong>Không bán dữ liệu:</strong> Chúng tôi tuyệt đối không mua, bán hoặc trao đổi dữ liệu cá nhân của
              bạn hay người thân của bạn cho bất kỳ bên thứ ba nào dưới mọi hình thức (Điều 7 khoản 6 Luật số{" "}
              <code className="text-xs bg-white px-1.5 py-0.5 rounded">91/2025/QH15</code>).
            </li>
            <li>
              <strong>Không gắn mã theo dõi quảng cáo ngầm:</strong> Memoha không nhúng Google Analytics, Facebook
              Pixel, TikTok Pixel hay bất kỳ cookie theo dõi hành vi quảng cáo liên trang nào khi bạn sử dụng ứng dụng.
              Hệ thống chỉ sử dụng cookie kỹ thuật thiết yếu để duy trì phiên đăng nhập bảo mật, xác nhận độ tuổi/đồng ý
              và chế độ làm mờ màn hình (<code className="text-xs bg-white px-1.5 py-0.5 rounded">Privacy Shield</code>).
            </li>
            <li>
              <strong>Không tự động bật các tùy chọn tiếp thị:</strong> Mọi tính năng nhắc lịch qua email và cá nhân hóa
              gợi ý quà tặng đều mặc định ở trạng thái <strong>TẮT (0)</strong> khi bạn mới tạo tài khoản.
            </li>
          </ul>
        </div>
      </section>

      {/* Section 4 */}
      <section id="ben-thu-ba" className="scroll-mt-28 space-y-4">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          4. Các bên thứ ba xử lý dữ liệu và đối tác liên quan
        </h2>
        <p>
          Để duy trì hoạt động kỹ thuật của dịch vụ, một phần dữ liệu cần thiết được xử lý thông qua các nhà cung cấp hạ
          tầng và đối tác sau:
        </p>

        <div className="overflow-x-auto rounded-2xl border border-stone-200">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#F5EFE6] text-[#291E19] border-b border-stone-200">
                <th className="p-3.5 font-bold">Đơn vị / Hạ tầng</th>
                <th className="p-3.5 font-bold">Phạm vi dữ liệu tiếp cận</th>
                <th className="p-3.5 font-bold">Mục đích và giới hạn bảo vệ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              <tr>
                <td className="p-3.5 font-semibold align-top">
                  1. Amazon Web Services (AWS S3 — Vùng <code>ap-southeast-1</code>, Singapore)
                </td>
                <td className="p-3.5 align-top">
                  Ảnh kỷ niệm hành trình hẹn hò (<code>JourneyStopMedia</code>), ảnh minh họa sản phẩm đã lưu trữ và tệp
                  đính kèm góp ý.
                </td>
                <td className="p-3.5 align-top">
                  Lưu trữ đám mây an toàn với kiểm soát quyền truy cập nghiêm ngặt; thư mục người dùng được băm ẩn danh
                  một chiều bằng thuật toán <code>SHA-256</code>.
                </td>
              </tr>
              <tr>
                <td className="p-3.5 font-semibold align-top">2. Dịch vụ gửi thư điện tử Gmail SMTP (Google LLC)</td>
                <td className="p-3.5 align-top">
                  Địa chỉ email người nhận, tên hiển thị và nội dung email xác thực tài khoản / email nhắc lịch sự kiện.
                </td>
                <td className="p-3.5 align-top">
                  Chỉ gửi email xác minh đăng ký, khôi phục mật khẩu, hoặc gửi email nhắc lịch khi bạn đã chủ động bật
                  tùy chọn nhận email trong mục Cài đặt.
                </td>
              </tr>
              <tr>
                <td className="p-3.5 font-semibold align-top">3. Dịch vụ Đăng nhập Google OAuth (Google LLC)</td>
                <td className="p-3.5 align-top">Địa chỉ email, tên hiển thị và ảnh đại diện Google của bạn.</td>
                <td className="p-3.5 align-top">
                  Chỉ kích hoạt khi bạn chủ động bấm chọn đăng nhập bằng tài khoản Google (nếu sử dụng phương thức đăng
                  nhập này) và tài khoản mới vẫn bắt buộc hoàn tất bước xác nhận độ tuổi từ đủ 16 tuổi cùng sự đồng ý
                  tách biệt tại trang <code>/onboarding</code> trước khi kích hoạt sử dụng.
                </td>
              </tr>
              <tr>
                <td className="p-3.5 font-semibold align-top">
                  4. Mạng lưới tiếp thị liên kết AccessTrade & các sàn TMĐT đối tác (Shopee, Lazada, Tiki)
                </td>
                <td className="p-3.5 align-top">
                  Yêu cầu chuyển hướng kỹ thuật khi bạn chủ động bấm nút mua/xem sản phẩm qua đường dẫn{" "}
                  <code>/go/[catalogItemId]</code>.
                </td>
                <td className="p-3.5 align-top">
                  Chuyển hướng bạn tới trang sản phẩm trên sàn TMĐT. Memoha thiết lập chính sách{" "}
                  <code>Referrer-Policy: no-referrer</code> và <strong>tuyệt đối không truyền</strong> tên người thân,
                  ngày sinh, ghi chú riêng tư hay thẻ sở thích/kiêng kỵ của bạn sang AccessTrade hoặc sàn TMĐT.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p className="text-xs sm:text-sm bg-stone-50 border border-stone-200 rounded-2xl p-4">
          <strong>Thông báo về chuyển dữ liệu cá nhân xuyên biên giới:</strong> Việc sử dụng hạ tầng lưu trữ đám mây AWS
          S3 (đặt tại Singapore) và dịch vụ thư điện tử/xác thực của Google LLC có phát sinh hoạt động lưu trữ và truyền
          đưa dữ liệu qua máy chủ đặt ngoài lãnh thổ Việt Nam để phục vụ trực tiếp cho việc cung cấp dịch vụ theo yêu
          cầu của bạn, tuân thủ quy định tại Điều 20 Luật Bảo vệ dữ liệu cá nhân số{" "}
          <code className="text-xs bg-white px-1 py-0.5 rounded">91/2025/QH15</code> và Nghị định số{" "}
          <code className="text-xs bg-white px-1 py-0.5 rounded">356/2025/NĐ-CP</code>.
        </p>
      </section>

      {/* Section 5 */}
      <section id="luu-tru-va-xoa" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          5. Thời hạn lưu trữ và cơ chế xóa sạch dữ liệu (PurgeUserAccount)
        </h2>
        <ol className="list-decimal pl-5 space-y-2.5">
          <li>
            <strong>Thời hạn lưu trữ dữ liệu đang hoạt động:</strong> Dữ liệu cá nhân và hồ sơ kỷ niệm của bạn được lưu
            trữ trong suốt thời gian tài khoản Memoha của bạn ở trạng thái hoạt động (
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">ACTIVE</code>), hoặc cho đến khi bạn tự xóa từng bản ghi (xóa người thân, xóa sự kiện, xóa hành
            trình hẹn hò, thu hồi link Wishlist) hay yêu cầu xóa toàn bộ tài khoản.
          </li>
          <li>
            <strong>Thời hạn đối với Thiệp chọn quà bí mật (/wishlist/[token]):</strong> Liên kết thiệp chọn quà là đường
            dẫn chia sẻ theo mã bí mật (bất kỳ ai đang giữ đường dẫn còn hiệu lực đều có thể xem các món quà gợi ý ẩn
            giá và xem/cập nhật lựa chọn kèm lời nhắn <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">guestNote</code> trên đường dẫn đó). Đường dẫn tự động
            ngừng truy cập công khai (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">410 Gone</code>) ngay khi đến thời điểm hết hạn (
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">expires_at</code>, mặc định <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">14 ngày</code>) hoặc khi chủ tài khoản thu hồi liên kết, và toàn
            bộ dữ liệu phản hồi trên thiệp được xóa vĩnh viễn khỏi cơ sở dữ liệu khi chủ tài khoản xóa hồ sơ người thân
            hoặc xóa tài khoản.
          </li>
          <li>
            <strong>Cơ chế khóa tức thời và xóa vĩnh viễn khi bạn yêu cầu xóa tài khoản:</strong>
            <ul className="list-disc pl-5 mt-1.5 space-y-1.5">
              <li>
                Ngay khi bạn bấm <strong>&ldquo;Yêu cầu xóa tài khoản&rdquo;</strong> tại mục{" "}
                <Link href="/settings" className="underline text-[#2D4A3E] font-medium">
                  Cài đặt &rarr; Quản trị dữ liệu (/settings)
                </Link>
                , tài khoản sẽ bị <strong>khóa quyền truy cập ngay lập tức</strong> (
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">DELETION_PENDING</code>) và phiên đăng nhập kết thúc.
              </li>
              <li>
                Quy trình xóa sạch tự động của hệ thống (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">dbo.PurgeUserAccount</code> kết hợp tiến trình dọn tệp{" "}
                <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">UserUploadCleanup</code> / <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">DateMediaCleanup</code>) sẽ{" "}
                <strong>xóa vĩnh viễn, không thể khôi phục</strong> toàn bộ bản ghi trong cơ sở dữ liệu (hồ sơ tài
                khoản, người thân, thẻ sở thích/kiêng kỵ, sự kiện, tương tác, hành trình hẹn hò, quà tặng, Wishlist,
                nhật ký nhắc lịch, bản ghi đồng ý) cùng toàn bộ tệp ảnh kỷ niệm và tệp đính kèm của bạn trên kho lưu trữ{" "}
                <strong>AWS S3</strong>.
              </li>
              <li>
                Các bản sao lưu hệ thống định kỳ (nếu có) được tự động ghi đè và loại bỏ theo chu kỳ lưu giữ an toàn tối
                đa không quá <strong>30 ngày</strong> kể từ khi thực hiện lệnh xóa.
              </li>
            </ul>
          </li>
        </ol>
      </section>

      {/* Section 6 */}
      <section id="du-lieu-nguoi-than" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          6. Trách nhiệm của người dùng đối với dữ liệu của người thân và cơ chế bảo vệ bên thứ ba
        </h2>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Nguyên tắc tự nguyện và tôn trọng quyền riêng tư của người thân:</strong> Khi bạn nhập tên, ngày
            sinh, sở thích, ghi chú riêng tư hoặc tải lên hình ảnh kỷ niệm có mặt người thân, bạn bè vào không gian cá
            nhân trên Memoha, bạn xác nhận việc ghi chép này phục vụ mục đích ghi nhớ cá nhân, gia đình phi thương mại
            và bạn chịu trách nhiệm về tính hợp pháp cũng như sự tôn trọng quyền riêng tư, danh dự, nhân phẩm của những
            người có liên quan theo quy định tại Điều 7 và Điều 9 Luật số{" "}
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">91/2025/QH15</code>.
          </li>
          <li>
            <strong>Cô lập dữ liệu tuyệt đối:</strong> Toàn bộ hồ sơ người thân bạn tạo được bảo vệ bởi cơ chế phân tách
            dữ liệu cấp dòng (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Row-Level Security — dbo.TenantPolicy</code>), chỉ hiển thị cho duy nhất tài khoản
            của bạn.
          </li>
          <li>
            <strong>Cơ chế tiếp nhận yêu cầu gỡ bỏ từ người thứ ba:</strong> Trong trường hợp bất kỳ cá nhân nào phát
            hiện thông tin hoặc hình ảnh của mình xuất hiện trên một liên kết chia sẻ công khai (như{" "}
            <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">/wishlist/[token]</code>) hoặc có khiếu nại liên quan đến quyền riêng tư trên Memoha, cá nhân đó có
            quyền gửi yêu cầu trực tiếp tới{" "}
            <a href="mailto:privacy@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
              privacy@memoha.vn
            </a>{" "}
            hoặc bấm nút <strong>&ldquo;Báo cáo nội dung hoặc yêu cầu gỡ bỏ&rdquo;</strong> ngay dưới chân trang chia sẻ
            để Memoha xác minh và khóa/gỡ bỏ thông tin theo đúng thời hạn pháp luật quy định.
          </li>
        </ol>
      </section>

      {/* Section 7 */}
      <section id="quyen-chu-the" className="scroll-mt-28 space-y-4">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          7. Quyền của chủ thể dữ liệu và Cam kết thời hạn xử lý theo Điều 5 Nghị định 356/2025/NĐ-CP
        </h2>
        <p>
          Theo Điều 4 Luật Bảo vệ dữ liệu cá nhân số <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">91/2025/QH15</code>, bạn có đầy đủ các quyền: (1) Quyền
          được biết; (2) Quyền đồng ý hoặc không đồng ý; (3) Quyền rút lại sự đồng ý bất cứ lúc nào; (4) Quyền xem,
          chỉnh sửa hoặc yêu cầu chỉnh sửa dữ liệu; (5) Quyền yêu cầu cung cấp bản sao dữ liệu của mình; (6) Quyền yêu
          cầu xóa dữ liệu; (7) Quyền yêu cầu hạn chế hoặc phản đối xử lý dữ liệu; (8) Quyền khiếu nại, tố cáo, khởi kiện
          và yêu cầu bồi thường thiệt hại theo quy định pháp luật.
        </p>

        <div className="space-y-2">
          <h3 className="font-bold text-base text-[#291E19]">
            7.1. Công cụ tự thực hiện tức thời ngay trên giao diện Memoha (/settings)
          </h3>
          <p>
            Bạn có thể thực hiện ngay lập tức mà không cần chờ đợi: (a) Bật/tắt từng quyền đồng ý nhắc lịch email và cá
            nhân hóa gợi ý quà tặng; (b) Tải xuống toàn bộ bản sao dữ liệu của bạn ở định dạng{" "}
            <strong>JSON</strong> hoặc từng bảng <strong>CSV</strong> (đầy đủ 23 bảng dữ liệu); (c) Bấm nút xóa vĩnh
            viễn tài khoản và toàn bộ dữ liệu tại trang{" "}
            <Link href="/settings" className="font-semibold text-[#2D4A3E] underline">
              /settings
            </Link>
            .
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="font-bold text-base text-[#291E19]">
            7.2. Kênh liên hệ và Cam kết thời hạn xử lý yêu cầu (Điều 5 Nghị định 356/2025/NĐ-CP)
          </h3>
          <p>
            Khi bạn hoặc người có quyền liên quan gửi yêu cầu qua email{" "}
            <a href="mailto:privacy@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
              privacy@memoha.vn
            </a>{" "}
            (hoặc{" "}
            <a href="mailto:support@memoha.vn" className="font-semibold text-[#2D4A3E] underline">
              support@memoha.vn
            </a>
            ), Memoha cam kết thực hiện đúng thời hạn quy định tại{" "}
            <strong>Điều 5 Nghị định số 356/2025/NĐ-CP</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Phản hồi tiếp nhận yêu cầu và hướng dẫn thủ tục (nếu cần):</strong> trong vòng{" "}
              <strong>02 ngày làm việc</strong> kể từ khi nhận được yêu cầu.
            </li>
            <li>
              <strong>Cung cấp bản sao dữ liệu cá nhân hoặc thực hiện chỉnh sửa dữ liệu cá nhân:</strong> trong vòng{" "}
              <strong>10 – 15 ngày</strong> kể từ khi nhận được yêu cầu hợp lệ (
              <em>
                tối đa 10 ngày đối với dữ liệu do Memoha trực tiếp xử lý; tối đa 15 ngày trường hợp cần phối hợp với bên
                xử lý dữ liệu hoặc bên thứ ba
              </em>
              ).
            </li>
            <li>
              <strong>
                Thực hiện yêu cầu rút lại sự đồng ý, hạn chế xử lý hoặc phản đối xử lý dữ liệu cá nhân:
              </strong>{" "}
              trong vòng <strong>15 – 20 ngày</strong> kể từ khi nhận được yêu cầu hợp lệ (
              <em>
                tối đa 15 ngày đối với hoạt động xử lý nội bộ; tối đa 20 ngày trường hợp cần yêu cầu bên xử lý dữ liệu
                hoặc bên thứ ba cùng ngừng xử lý
              </em>
              ).
            </li>
            <li>
              <strong>Thực hiện yêu cầu xóa dữ liệu cá nhân:</strong> trong vòng <strong>20 – 30 ngày</strong> kể từ khi
              nhận được yêu cầu hợp lệ (
              <em>
                tối đa 20 ngày đối với dữ liệu do Memoha trực tiếp lưu trữ; tối đa 30 ngày trường hợp cần phối hợp xóa
                trên toàn bộ hạ tầng bên xử lý dữ liệu, bản sao lưu hoặc bên thứ ba
              </em>
              ).
            </li>
          </ul>
          <p className="text-xs text-stone-600 italic">
            (Trường hợp yêu cầu có tình tiết phức tạp cần gia hạn một lần theo quy định pháp luật, Memoha sẽ thông báo rõ
            lý do bằng văn bản/email cho bạn trong thời hạn nêu trên).
          </p>
        </div>
      </section>

      {/* Section 8 */}
      <section id="bao-mat-su-co" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          8. Biện pháp bảo mật và thông báo sự cố
        </h2>
        <p>
          Memoha áp dụng các biện pháp bảo vệ kỹ thuật nghiêm ngặt gồm: băm mật khẩu bằng thuật toán{" "}
          <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Argon2id</code>, kiểm soát cô lập dữ liệu từng người dùng tại tầng cơ sở dữ liệu (
          <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Row-Level Security</code>), phân tách quyền truy cập cơ sở dữ liệu tối thiểu theo vai trò, giới hạn
          tần suất chống tấn công dò mật khẩu (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Rate Limiting</code>), và chế độ làm mờ nhanh trên màn hình (
          <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">Privacy Shield</code>). Trường hợp phát sinh sự cố rò rỉ hoặc mất mát dữ liệu cá nhân, Memoha sẽ thực
          hiện thông báo cho cơ quan chuyên trách bảo vệ dữ liệu cá nhân chậm nhất trong vòng{" "}
          <strong>72 giờ</strong> kể từ khi phát hiện theo Điều 23 Luật số{" "}
          <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">91/2025/QH15</code> và Điều 28, Điều 29 Nghị định số{" "}
          <code className="text-xs bg-stone-100 px-1 py-0.5 rounded">356/2025/NĐ-CP</code>, đồng thời thông báo cho người dùng bị ảnh hưởng để phối hợp khắc phục.
        </p>
      </section>

      {/* Section 9 */}
      <section id="cap-nhat-chinh-sach" className="scroll-mt-28 space-y-3">
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19] border-b border-stone-200 pb-2">
          9. Cập nhật chính sách
        </h2>
        <p>
          Khi có sự thay đổi về mục đích xử lý, phạm vi dữ liệu thu thập hoặc quy định pháp luật liên quan, Memoha sẽ
          cập nhật mã phiên bản mới (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">policyVersion</code>), công bố rõ trên trang{" "}
          <Link href="/privacy" className="font-semibold text-[#2D4A3E] underline">
            /privacy
          </Link>{" "}
          và xin lại sự đồng ý của bạn trước khi áp dụng cho các mục đích xử lý mới.
        </p>
      </section>
    </LegalLayout>
  );
}
