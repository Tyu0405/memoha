import Link from "next/link";
import {
  CalendarDays,
  Heart,
  Sparkles,
  ShieldCheck,
  Gift,
  Compass,
  Lock,
  EyeOff,
  CheckCircle2,
  ArrowUpRight,
  MessageSquareHeart,
  Clock,
  Star,
} from "lucide-react";
import { InteractiveGreetingDemo } from "../components/landing/interactive-greeting-demo";

function LeafMark() {
  return (
    <svg viewBox="0 0 40 40" width="32" height="32" fill="none" aria-hidden="true">
      <path
        d="M20 34V19M20 24C10 24 7 16 9 7c8 0 13 6 11 17ZM20 19c0-8 6-12 14-12 0 8-4 14-14 12Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="34" r="2" fill="currentColor" />
    </svg>
  );
}

function HeroInteractivePreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-xl rounded-3xl border border-[#291E19]/12 bg-white/95 p-5 sm:p-6 shadow-xl space-y-4"
      aria-label="Tổ hợp giao diện thực tế Memoha"
    >
      {/* Top Window Bar */}
      <div className="flex items-center justify-between border-b border-[#291E19]/8 pb-3 text-xs text-[#6B5A50]">
        <span className="inline-flex items-center gap-1.5 font-serif font-bold text-[#2D4A3E]">
          <LeafMark />
          <span>memoha · khu vườn của bạn</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2D4A3E]/10 px-2.5 py-1 text-[11px] font-semibold text-[#2D4A3E]">
          <span className="size-2 rounded-full bg-emerald-600 animate-pulse" />
          <span>Privacy Shield sẵn sàng</span>
        </span>
      </div>

      {/* Card 1: Hồ sơ Người thân (LIKE & TABOO) */}
      <div className="rounded-2xl border border-[#291E19]/10 bg-[#FDF8F4] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#2D4A3E] text-xs font-bold text-white">
              M
            </span>
            <div>
              <p className="text-sm font-bold text-[#291E19]">Mẹ · Nhóm Gia đình</p>
              <p className="text-[11px] text-[#6B5A50]">Xưng hô: Con – Mẹ · Độ thân thiết 5/5 ★</p>
            </div>
          </div>
          <span className="rounded-full bg-amber-100/90 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            Ấm áp
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-medium">
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-emerald-900">
            💚 LIKE: Trà hoa cúc, Khăn lụa tơ tằm
          </span>
          <span className="rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-rose-900">
            🚫 TABOO: Mùi nước hoa nồng, Đồ ngọt nhiều đường
          </span>
        </div>
      </div>

      {/* Card 2: Lịch Âm - Dương & Chuỗi nhắc 14-7-3-1 ngày */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#291E19]/10 bg-white p-3.5 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#FA7C48]">
            <span>🗓️ SẮP TỚI · D-7</span>
            <span className="rounded bg-[#FA7C48]/15 px-1.5 py-0.5">Âm lịch 15/08</span>
          </div>
          <p className="font-serif text-sm font-bold text-[#291E19]">Sinh nhật Mẹ (Âm lịch)</p>
          <p className="text-[11px] text-[#6B5A50]">
            Quy đổi Dương lịch tự động · Chuỗi nhắc: <strong>14 – [7] – 3 – 1 ngày</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-[#C86D51]/30 bg-[#FDF2EE]/75 p-3.5 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#C86D51]">
            <span>🎁 WISHLIST BÍ MẬT</span>
            <span>Ẩn 100% giá</span>
          </div>
          <p className="font-serif text-sm font-bold text-[#291E19]">Thiệp gửi Người thương</p>
          <p className="text-[11px] text-[#6B5A50]">
            Đã tích chọn: <strong>Nến thơm tinh dầu gỗ thông ✓</strong>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#FDF8F4] text-[#291E19] selection:bg-[#FA7C48]/20">
      {/* KHU VỰC 1: Thanh Điều hướng Đầu trang (Header Navigation) */}
      <header className="sticky top-0 z-40 border-b border-[#291E19]/8 bg-[#FDF8F4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link
            className="inline-flex items-center gap-2 font-serif text-xl font-bold tracking-tight text-[#291E19] hover:text-[#FA7C48] transition-colors"
            href="/"
            aria-label="Memoha — Trang chủ"
          >
            <span className="text-[#2D4A3E]">
              <LeafMark />
            </span>
            <span>memoha</span>
          </Link>

          <nav aria-label="Giới thiệu Memoha" className="hidden md:flex items-center gap-6 text-sm font-medium text-[#6B5A50]">
            <a href="#tinh-nang-cot-loi" className="hover:text-[#291E19] transition-colors">
              6 Tính năng cốt lõi
            </a>
            <a href="#starry-night" className="hover:text-[#291E19] transition-colors">
              Hành trình hẹn hò
            </a>
            <a href="#cach-hoat-dong" className="hover:text-[#291E19] transition-colors">
              Cách Memoha hoạt động
            </a>
            <a href="#rieng-tu" className="hover:text-[#291E19] transition-colors">
              Quyền riêng tư & Pháp lý
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              className="rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#291E19] hover:bg-[#291E19]/5 transition-colors"
              href="/login"
            >
              Đăng nhập
            </Link>
            <Link
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FA7C48] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#E56935] transition-all"
              href="/signup"
            >
              <span>Tạo khu vườn miễn phí</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </header>

      {/* KHU VỰC 2: Khối Mở đầu (Hero Section + Tổ hợp Preview Đa lớp Sinh động) */}
      <section
        className="relative overflow-hidden py-12 sm:py-20 lg:py-24"
        aria-labelledby="landing-title"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#2D4A3E]/20 bg-[#2D4A3E]/8 px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase text-[#2D4A3E]">
                <span aria-hidden="true">✳</span>
                <span>KHÔNG GIAN RIÊNG TƯ CHĂM SÓC NHỮNG MỐI QUAN HỆ BẠN TRÂN TRỌNG</span>
              </p>

              <h1
                id="landing-title"
                className="font-serif text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#291E19] leading-[1.12]"
              >
                Đừng để những điều <em className="text-[#FA7C48] font-normal italic">thân thương</em> bị lãng quên giữa bộn bề cuộc sống.
              </h1>

              <p className="text-base sm:text-lg text-[#6B5A50] leading-relaxed max-w-2xl">
                Từ ngày sinh nhật, ngày giỗ Âm lịch Việt Nam, thói quen nhỏ người ấy từng kể, những điều kiêng kỵ tuyệt
                đối không nên tặng nhầm, cho đến hành trình hẹn hò và tấm thiệp chọn quà bí mật ẩn giá — Memoha giúp bạn
                chuẩn bị sự quan tâm chu đáo nhất, đúng người và đúng lúc.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  className="inline-flex items-center gap-2 rounded-full bg-[#FA7C48] px-6 py-3.5 text-sm sm:text-base font-bold text-white shadow-md hover:bg-[#E56935] transition-all"
                  href="/signup"
                >
                  <span>Bắt đầu khu vườn của bạn</span>
                  <span aria-hidden="true">↗</span>
                </Link>
                <a
                  className="inline-flex items-center gap-2 rounded-full border border-[#291E19]/15 bg-white px-5 py-3.5 text-sm sm:text-base font-semibold text-[#291E19] hover:bg-[#F5EFE6] transition-colors"
                  href="#tinh-nang-cot-loi"
                >
                  <span>Khám phá 6 tính năng thực tế</span>
                  <span aria-hidden="true">↓</span>
                </a>
              </div>

              {/* Trust Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 text-xs font-medium text-[#6B5A50]">
                <div className="flex items-center gap-2 rounded-xl border border-[#291E19]/8 bg-white/75 px-3 py-2">
                  <span>🔒</span>
                  <span>Cô lập dữ liệu riêng tư theo từng tài khoản</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#291E19]/8 bg-white/75 px-3 py-2">
                  <span>📅</span>
                  <span>Hỗ trợ trọn vẹn Lịch Âm & Lịch Dương Việt Nam</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#291E19]/8 bg-white/75 px-3 py-2">
                  <span>🛡️</span>
                  <span>Mặc định tắt email & gợi ý thương mại (Opt-in 100%)</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#291E19]/8 bg-white/75 px-3 py-2">
                  <span>🇻🇳</span>
                  <span>Dành cho người dùng từ đủ 16 tuổi trở lên</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroInteractivePreview />
            </div>
          </div>
        </div>
      </section>

      {/* KHU VỰC 3: Dải Tóm tắt Giá trị Thực tế (Quick Value Strip) */}
      <section
        aria-label="Giá trị cốt lõi của Memoha"
        className="border-y border-[#291E19]/8 bg-[#F5EFE6]/85 py-6"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs sm:text-sm">
          <div className="rounded-2xl bg-white/80 p-4 border border-[#291E19]/8">
            <p className="font-bold text-[#2D4A3E]">4 Nhóm Quan Hệ Chuẩn Hóa</p>
            <p className="text-[#6B5A50] mt-1">Gia đình · Người thương · Bạn thân · Bạn bè</p>
          </div>
          <div className="rounded-2xl bg-white/80 p-4 border border-[#291E19]/8">
            <p className="font-bold text-[#2D4A3E]">Lịch Âm – Dương Tự Động</p>
            <p className="text-[#6B5A50] mt-1">Tính đúng cả năm nhuận và tháng nhuận Âm lịch Việt Nam</p>
          </div>
          <div className="rounded-2xl bg-white/80 p-4 border border-[#291E19]/8">
            <p className="font-bold text-[#2D4A3E]">Chuỗi Nhắc Đa Chặng</p>
            <p className="text-[#6B5A50] mt-1">14 – 7 – 3 – 1 ngày trước dịp lễ & nhắc hỏi thăm sau tặng quà</p>
          </div>
          <div className="rounded-2xl bg-white/80 p-4 border border-[#291E19]/8">
            <p className="font-bold text-[#2D4A3E]">An Toàn & Minh Bạch Pháp Lý</p>
            <p className="text-[#6B5A50] mt-1">Privacy Shield làm mờ 1 chạm · Tự chủ xuất 23 bảng JSON/CSV</p>
          </div>
        </div>
      </section>

      {/* KHU VỰC 4: 6 Trụ cột Tính năng Thực tế Đang Chạy trên Hệ thống (#tinh-nang-cot-loi) */}
      <section id="tinh-nang-cot-loi" className="scroll-mt-20 py-16 sm:py-24" aria-labelledby="features-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-3">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
              <span aria-hidden="true">✳</span>
              <span>HỆ SINH THÁI CHĂM SÓC KẾT NỐI TOÀN DIỆN</span>
            </p>
            <h2 id="features-title" className="font-serif text-2xl sm:text-4xl font-bold text-[#291E19] leading-tight">
              Mọi công cụ bạn cần để trở thành người tinh tế nhất —{" "}
              <em className="text-[#2D4A3E] font-normal italic">trong một khu vườn duy nhất</em>.
            </h2>
            <p className="text-sm sm:text-base text-[#6B5A50] leading-relaxed">
              Không còn cảnh cuống cuồng tìm quà phút 89 hay tặng nhầm món người thân dị ứng. Mỗi tính năng trên Memoha
              được thiết kế từ chính thói quen văn hóa và tình cảm của người Việt.
            </p>
          </div>

          {/* Bento Grid of 6 Real Capabilities */}
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Trụ cột 01 */}
            <article className="lg:col-span-6 rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
                    01 · BẢN ĐỒ QUAN HỆ & SỞ THÍCH (/relationships & /timeline)
                  </span>
                  <Heart className="size-5 text-[#FA7C48]" />
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19]">
                  Ghi nhớ sâu sắc từng sở thích (LIKE) và điều kiêng kỵ (TABOO)
                </h3>
                <ul className="space-y-2 text-sm text-[#6B5A50] leading-relaxed list-disc pl-5">
                  <li>
                    Phân loại theo <strong>4 nhóm mối quan hệ</strong>: <em>Gia đình, Người thương, Bạn thân, Bạn bè</em>{" "}
                    kèm thang đo độ thân thiết 1–5 và chỉ số <strong>Độ ấm mối quan hệ (Warmth)</strong>.
                  </li>
                  <li>
                    Gắn <strong>Thẻ Sở thích (LIKE)</strong> và đặc biệt là <strong>Thẻ Cần tránh / Kiêng kỵ (TABOO)</strong>{" "}
                    để hệ thống <strong>tự động loại trừ 100%</strong> các món quà phạm điều kiêng kỵ.
                  </li>
                  <li>
                    Lưu ghi chú riêng tư (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">private_note</code>) và{" "}
                    <strong>Dòng thời gian tương tác (/timeline)</strong> ghi lại từng buổi cà phê, cuộc gọi hay kỷ niệm nhỏ.
                  </li>
                </ul>
              </div>
              <div className="rounded-2xl bg-[#F5EFE6]/70 p-3.5 text-xs flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#291E19]">Bộ lọc an toàn:</span>
                <span className="rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 font-medium">
                  + Ưu tiên thẻ LIKE
                </span>
                <span className="rounded-full bg-rose-100 text-rose-900 px-2.5 py-0.5 font-medium">
                  − Chặn tuyệt đối thẻ TABOO
                </span>
              </div>
            </article>

            {/* Trụ cột 02 */}
            <article className="lg:col-span-6 rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
                    02 · LỊCH ÂM – DƯƠNG & CHUỖI NHẮC 14 – 7 – 3 – 1 NGÀY
                  </span>
                  <CalendarDays className="size-5 text-[#2D4A3E]" />
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19]">
                  Không bao giờ quên ngày giỗ Âm lịch, sinh nhật hay dịp kỷ niệm
                </h3>
                <ul className="space-y-2 text-sm text-[#6B5A50] leading-relaxed list-disc pl-5">
                  <li>
                    Hỗ trợ song song <strong>Lịch Dương</strong> và <strong>Lịch Âm Việt Nam</strong> (tự động quy đổi
                    ngày Âm sang Dương từng năm, xử lý chính xác cả tháng nhuận Âm lịch).
                  </li>
                  <li>
                    <strong>Chuỗi nhắc chuẩn bị quà đa chặng:</strong> Trước <strong>14 ngày</strong> gợi ý Top 3 món quà
                    đặt sớm; trước <strong>7 ngày & 3 ngày</strong> nhắc chốt đơn nếu quà còn ở trạng thái <em>Ý tưởng</em>{" "}
                    (tự động dừng giục mua khi đã chuyển sang <em>Đã mua</em> hoặc <em>Đã tặng</em>); trước{" "}
                    <strong>1 ngày</strong> nhắc chuẩn bị lời chúc.
                  </li>
                  <li>
                    <strong>Nhắc hỏi thăm sau khi tặng quà (Gift Follow-ups):</strong> Nhắc bạn hỏi thăm cảm nhận người
                    nhận và lưu kỷ niệm phản hồi (<code className="text-xs bg-stone-100 px-1 py-0.5 rounded">reaction_note</code>).
                  </li>
                </ul>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-bold">
                <div className="rounded-xl bg-[#FDF8F4] border border-[#291E19]/10 py-2 text-[#2D4A3E]">
                  D-14 · Gợi ý sớm
                </div>
                <div className="rounded-xl bg-[#FDF8F4] border border-[#291E19]/10 py-2 text-[#FA7C48]">
                  D-7 · Chốt quà
                </div>
                <div className="rounded-xl bg-[#FDF8F4] border border-[#291E19]/10 py-2 text-[#C86D51]">
                  D-3 · Kiểm tra
                </div>
                <div className="rounded-xl bg-[#2D4A3E] py-2 text-white">
                  D-1 · Lời chúc
                </div>
              </div>
            </article>

            {/* Trụ cột 04: Quiz 1 Phút & Wishlist Bí Mật */}
            <article className="lg:col-span-6 rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C86D51]">
                    04 · QUIZ CHỌN QUÀ 1 PHÚT & WISHLIST ẨN GIÁ 100%
                  </span>
                  <Gift className="size-5 text-[#C86D51]" />
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19]">
                  Chọn đúng món quà người nhận thực sự mong ước mà vẫn giữ trọn bất ngờ
                </h3>
                <ul className="space-y-2 text-sm text-[#6B5A50] leading-relaxed list-disc pl-5">
                  <li>
                    <strong>Trắc nghiệm Chọn Quà 1 Phút:</strong> Trả lời 4 câu hỏi nhanh (
                    <em>Độ tuổi, Phong cách sống, Ngân sách, Dịp gần nhất</em>) để chấm điểm khớp ngay với kho quà tinh
                    tuyển và lưu tóm tắt vào hồ sơ người thân.
                  </li>
                  <li>
                    <strong>Bảng Quản lý Quà tặng Kanban (/gifts):</strong> Theo dõi vòng đời{" "}
                    <em>Ý tưởng &rarr; Đã mua &rarr; Đã tặng</em> kèm cảnh báo <strong>Trùng quà đã từng tặng</strong>.
                  </li>
                  <li>
                    <strong>Thiệp Chọn Quà Bí Mật (/wishlist/[token]):</strong> Người thân tự tích chọn món yêu thích từ
                    3–5 gợi ý và nhắn lại lời nhắn — <strong>ẩn 100% giá tiền và ẩn mọi đường dẫn mua hàng</strong>.
                  </li>
                </ul>
              </div>
              <div className="rounded-2xl border border-[#C86D51]/25 bg-[#FDF2EE]/70 p-3.5 text-xs text-[#291E19] flex items-center justify-between">
                <span>🔗 Thiệp chọn quà công khai không lộ giá & không lộ link sàn TMĐT</span>
                <span className="font-bold text-[#C86D51]">Zero-Price ✓</span>
              </div>
            </article>

            {/* Trụ cột 05: Trợ lý Lời chúc Cá nhân hóa (Greeting Studio) */}
            <article className="lg:col-span-6 rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-8 shadow-2xs flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
                    05 · TRỢ LÝ LỜI CHÚC CHUẨN XƯNG HÔ VIỆT (GREETING STUDIO)
                  </span>
                  <MessageSquareHeart className="size-5 text-[#FA7C48]" />
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19]">
                  Lời chúc ấm áp, đúng đại từ xưng hô và lồng ghép kỷ niệm chung
                </h3>
                <p className="text-sm text-[#6B5A50] leading-relaxed">
                  Tự động nhận diện cặp đại từ xưng hô tiếng Việt (<em>Con – Mẹ, Anh – Em, Em – Chị, Mình – Bạn...</em>),
                  kết hợp sở thích và kỷ niệm gần nhất theo <strong>3 văn phong</strong> và lưu thẳng vào Nhật ký tương tác.
                </p>
              </div>
              <InteractiveGreetingDemo />
            </article>

            {/* Trụ cột 06: Khu vườn Riêng tư Mặc định Tắt & Lá chắn Màn hình */}
            <article className="lg:col-span-12 rounded-3xl border border-[#2D4A3E]/20 bg-gradient-to-r from-[#2D4A3E]/8 via-white to-[#F5EFE6]/70 p-6 sm:p-8 shadow-2xs">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
                    <ShieldCheck className="size-4" />
                    <span>06 · QUYỀN RIÊNG TƯ LÀM GỐC (PRIVACY-BY-DEFAULT & PRIVACY SHIELD)</span>
                  </span>
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#291E19]">
                    Chỉ bạn mới nhìn thấy và toàn quyền kiểm soát dữ liệu của mình
                  </h3>
                  <ul className="space-y-2 text-sm text-[#6B5A50] leading-relaxed list-disc pl-5">
                    <li>
                      <strong>Cô lập dữ liệu đa tầng (Row-Level Security):</strong> Mỗi tài khoản là một khu vườn độc
                      lập; không ai khác có thể tìm kiếm hay xem hồ sơ người thân của bạn.
                    </li>
                    <li>
                      <strong>Nút Lá chắn Riêng tư (Privacy Shield / Quick Blur):</strong> 1 chạm trên thanh công cụ làm
                      mờ tức thời tên người thân, ghi chú nhạy cảm và chi phí khi mở máy nơi đông người.
                    </li>
                    <li>
                      <strong>Mặc định Tắt (Opt-in 100%) & Tự chủ Xuất/Xóa (/settings):</strong> Email nhắc lịch và gợi
                      ý quà tặng đều mặc định tắt. Tự tải về toàn bộ <strong>23 bảng dữ liệu (JSON/CSV)</strong> hoặc xóa
                      vĩnh viễn tài khoản bất cứ lúc nào.
                    </li>
                  </ul>
                </div>
                <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl bg-white p-4 border border-[#291E19]/10 shadow-2xs space-y-1">
                    <EyeOff className="size-4 text-[#2D4A3E]" />
                    <p className="font-bold text-[#291E19]">Privacy Shield 1-Chạm</p>
                    <p className="text-[#6B5A50]">Che mờ nhanh thông tin riêng tư trên màn hình</p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 border border-[#291E19]/10 shadow-2xs space-y-1">
                    <Lock className="size-4 text-[#FA7C48]" />
                    <p className="font-bold text-[#291E19]">Opt-in 100% (Mặc định tắt)</p>
                    <p className="text-[#6B5A50]">Không tự ý gửi email hay bật gợi ý thương mại</p>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* PHÂN CẢNH ĐỐI LẬP ĐỈNH CAO: Trụ cột 03 — Starry Night Date Journeys (#starry-night) */}
      <section
        id="starry-night"
        className="scroll-mt-20 relative overflow-hidden bg-[#0A0E1A] text-white py-16 sm:py-24"
        aria-labelledby="starry-title"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 25%, rgba(250, 124, 72, 0.22), transparent 40%), radial-gradient(circle at 80% 70%, rgba(99, 102, 241, 0.25), transparent 45%)",
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Star className="size-3.5 fill-amber-300" />
                <span>03 · HÀNH TRÌNH HẸN HÒ & BẦU TRỜI KỶ NIỆM (/dates)</span>
              </p>
              <h2
                id="starry-title"
                className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight"
              >
                Biến mỗi buổi hẹn thành một ngôi sao kỷ niệm sống động trên bầu trời đêm.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Lên kế hoạch và lưu giữ các <strong>Hành trình hẹn hò (Date Journeys)</strong> trên không gian{" "}
                <strong>Bầu trời sao (Starry Sky)</strong> với 4 chủ đề ánh sáng (
                <em>Golden Sun, Nebula Purple, Amber Glow, Emerald Aurora</em>).
              </p>
              <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed list-disc pl-5">
                <li>
                  <strong>Lộ trình đa điểm dừng (Journey Stops):</strong> Thiết kế liên tiếp các chặng theo khung giờ (
                  <em>Sáng, Trưa, Chiều, Tối, Đêm muộn</em>) kèm địa điểm, người tham gia và món quà trao tặng ngay tại
                  điểm dừng (<code className="text-xs bg-white/10 px-1.5 py-0.5 rounded">JourneyStopGifts</code>).
                </li>
                <li>
                  <strong>Ghi chú chi phí minh bạch:</strong> Lưu chi phí từng điểm dừng và người thanh toán (
                  <em>Người trả, Chia đôi, Người thân trả</em>).
                </li>
                <li>
                  <strong>Lưu giữ hình ảnh kỷ niệm (JourneyStopMedia):</strong> Đính kèm ảnh kỷ niệm bảo mật kèm lời đúc
                  kết cảm xúc sau buổi hẹn (<code className="text-xs bg-white/10 px-1.5 py-0.5 rounded">takeaway_notes</code>).
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-white/15 bg-white/5 backdrop-blur-md p-6 sm:p-7 space-y-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      ★ CHỦ ĐỀ: GOLDEN SUN · HÀNH TRÌNH KỶ NIỆM
                    </span>
                    <h3 className="font-serif text-lg font-bold text-white mt-0.5">
                      Chiều thu Hà Nội & Bữa tối kỷ niệm 3 năm
                    </h3>
                  </div>
                  <Compass className="size-6 text-amber-300" />
                </div>

                <div className="space-y-3 text-xs sm:text-sm">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 flex items-start justify-between gap-3">
                    <div>
                      <span className="text-amber-300 font-bold">Chặng 1 · 16:30 (Chiều)</span>
                      <p className="font-semibold text-white mt-0.5">Tiệm trà & Workshop gốm thủ công</p>
                      <p className="text-xs text-slate-300 mt-0.5">Cùng: Lan · Đính kèm 2 ảnh kỷ niệm</p>
                    </div>
                    <span className="rounded-full bg-emerald-400/15 text-emerald-300 px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                      Đã lưu ảnh
                    </span>
                  </div>

                  <div className="rounded-2xl border border-amber-300/30 bg-amber-400/10 p-3.5 flex items-start justify-between gap-3">
                    <div>
                      <span className="text-amber-300 font-bold">Chặng 2 · 19:15 (Tối)</span>
                      <p className="font-semibold text-white mt-0.5">Bữa tối ấm cúng & Trao quà kỷ niệm</p>
                      <p className="text-xs text-slate-200 mt-0.5">
                        🎁 Quà trao tại điểm dừng: Khăn lụa thủ công · Cảm nhận: Rất xúc động
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-300 text-slate-950 px-2.5 py-0.5 text-[11px] font-bold shrink-0">
                      Điểm nhấn ★
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 italic border-t border-white/10 pt-3">
                  &ldquo;Lời đúc kết buổi hẹn: Một buổi tối bình yên, nói chuyện thật nhiều về dự định năm tới.&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KHU VỰC 5: Luồng Trải nghiệm 3 Bước Đơn giản (#cach-hoat-dong) */}
      <section
        id="cach-hoat-dong"
        className="scroll-mt-20 py-16 sm:py-20 bg-[#F5EFE6]/60 border-b border-[#291E19]/8"
        aria-labelledby="how-title"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
              ✳ CÁCH MEMOHA ĐỒNG HÀNH CÙNG BẠN
            </p>
            <h2 id="how-title" className="font-serif text-2xl sm:text-4xl font-bold text-[#291E19]">
              Bắt đầu nhẹ nhàng chỉ từ <em className="text-[#FA7C48] font-normal italic">một người bạn thương quý</em>.
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-3xl border border-[#291E19]/10 bg-white p-6 space-y-2.5 shadow-2xs">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#2D4A3E] text-xs font-bold text-white">
                01
              </span>
              <h3 className="font-serif text-lg font-bold text-[#291E19]">Bước 1 — Gieo hạt giống đầu tiên</h3>
              <p className="text-sm text-[#6B5A50] leading-relaxed">
                Thêm một người thân vào nhóm <em>Gia đình, Người thương</em> hoặc <em>Bạn thân</em>, ghi lại ngày sinh
                (Dương lịch hoặc Âm lịch) cùng vài thẻ sở thích (<code className="text-xs">LIKE</code>) và điều cần tránh (
                <code className="text-xs">TABOO</code>).
              </p>
            </div>

            <div className="rounded-3xl border border-[#291E19]/10 bg-white p-6 space-y-2.5 shadow-2xs">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#FA7C48] text-xs font-bold text-white">
                02
              </span>
              <h3 className="font-serif text-lg font-bold text-[#291E19]">Bước 2 — Để Memoha nhắc bạn đúng nhịp</h3>
              <p className="text-sm text-[#6B5A50] leading-relaxed">
                Nhận thông báo nhắc việc theo chặng <code className="text-xs">14 – 7 – 3 – 1 ngày</code> trước dịp quan
                trọng, thử <em>Quiz chọn quà 1 phút</em> hoặc gửi <em>Thiệp chọn quà bí mật ẩn giá</em> để biết chắc món
                người ấy thích.
              </p>
            </div>

            <div className="rounded-3xl border border-[#291E19]/10 bg-white p-6 space-y-2.5 shadow-2xs">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#2D4A3E] text-xs font-bold text-white">
                03
              </span>
              <h3 className="font-serif text-lg font-bold text-[#291E19]">Bước 3 — Lưu giữ trọn vẹn từng khoảnh khắc</h3>
              <p className="text-sm text-[#6B5A50] leading-relaxed">
                Soạn lời chúc đúng xưng hô trong <em>Greeting Studio</em>, ghi lại <em>Hành trình hẹn hò (Date Journeys)</em>{" "}
                kèm ảnh kỷ niệm và cảm nhận của người nhận sau mỗi lần trao quà.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* KHU VỰC 6: Khối Cam kết Pháp lý & Quyền Riêng tư (#rieng-tu) */}
      <section id="rieng-tu" className="scroll-mt-20 py-16 sm:py-20" aria-labelledby="privacy-section-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[#2D4A3E]/25 bg-white p-6 sm:p-10 shadow-sm space-y-6">
            <div className="max-w-3xl space-y-3">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#2D4A3E]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
                <ShieldCheck className="size-4" />
                <span>🛡️ MINH BẠCH THEO PHÁP LUẬT VIỆT NAM (PHIÊN BẢN 2026-11-v1)</span>
              </p>
              <h2
                id="privacy-section-title"
                className="font-serif text-2xl sm:text-3xl font-bold text-[#291E19] leading-tight"
              >
                Không bán dữ liệu. Không theo dõi quảng cáo ngầm. Toàn quyền thuộc về bạn.
              </h2>
              <p className="text-sm sm:text-base text-[#6B5A50] leading-relaxed">
                Memoha được thiết kế tuân thủ nguyên tắc bảo vệ dữ liệu cá nhân theo{" "}
                <strong>Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15</strong> và{" "}
                <strong>Nghị định số 356/2025/NĐ-CP</strong>:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-[#6B5A50]">
              <div className="rounded-2xl bg-[#FDF8F4] p-4 border border-[#291E19]/8 space-y-1.5">
                <p className="font-bold text-[#291E19] flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-[#2D4A3E]" />
                  <span>Bảo mật mật khẩu & Không mã theo dõi</span>
                </p>
                <p>
                  Mật khẩu băm một chiều bằng thuật toán <code>Argon2id</code>; không nhúng Google Analytics, Facebook
                  Pixel hay bất kỳ script theo dõi quảng cáo bên thứ ba nào.
                </p>
              </div>
              <div className="rounded-2xl bg-[#FDF8F4] p-4 border border-[#291E19]/8 space-y-1.5">
                <p className="font-bold text-[#291E19] flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-[#2D4A3E]" />
                  <span>Minh bạch Tiếp thị Liên kết (Affiliate)</span>
                </p>
                <p>
                  Các gợi ý mua sắm qua sàn TMĐT đối tác được gắn nhãn <strong>Liên kết tiếp thị liên kết</strong> minh
                  bạch, không làm tăng giá mua và tuyệt đối không truyền hồ sơ người thân sang sàn.
                </p>
              </div>
              <div className="rounded-2xl bg-[#FDF8F4] p-4 border border-[#291E19]/8 space-y-1.5">
                <p className="font-bold text-[#291E19] flex items-center gap-1.5">
                  <Clock className="size-4 text-[#2D4A3E]" />
                  <span>Cam kết SLA Xử lý Dữ liệu Rõ ràng</span>
                </p>
                <p>
                  Phản hồi tiếp nhận trong <strong>02 ngày làm việc</strong>; cung cấp/chỉnh sửa dữ liệu trong{" "}
                  <strong>10–15 ngày</strong>; rút đồng ý trong <strong>15–20 ngày</strong>; xóa sạch dữ liệu trong{" "}
                  <strong>20–30 ngày</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-sm font-bold">
              <Link
                href="/privacy"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D4A3E] px-4 py-2.5 text-white hover:opacity-95 transition-opacity"
              >
                <span>Đọc Chính sách bảo vệ dữ liệu cá nhân (/privacy)</span>
                <ArrowUpRight className="size-4" />
              </Link>
              <Link
                href="/terms"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#291E19]/20 bg-[#FDF8F4] px-4 py-2.5 text-[#291E19] hover:bg-[#F5EFE6] transition-colors"
              >
                <span>Đọc Điều khoản dịch vụ (/terms)</span>
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* KHU VỰC 7: Khối Kêu gọi Hành động Cuối trang (Final CTA) */}
      <section className="py-16 sm:py-20 text-center bg-gradient-to-b from-[#FDF8F4] to-[#F5EFE6]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#2D4A3E]">
            ✳ KẾT NỐI BẮT ĐẦU TỪ ĐIỀU NHỎ NHẤT
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#291E19]">
            Một lời hỏi thăm đúng lúc. <br />
            <em className="text-[#FA7C48] font-normal italic">Một niềm vui ở lại thật lâu.</em>
          </h2>
          <p className="text-sm sm:text-base text-[#6B5A50]">
            Không cần chuẩn bị gì phức tạp. Hãy bắt đầu khu vườn ký ức của riêng bạn ngay hôm nay.
          </p>
          <div className="pt-2">
            <Link
              className="inline-flex items-center gap-2 rounded-full bg-[#FA7C48] px-7 py-4 text-base font-bold text-white shadow-md hover:bg-[#E56935] transition-all"
              href="/signup"
            >
              <span>Tạo khu vườn của bạn</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Chân trang Pháp lý (Landing Footer) */}
      <footer className="border-t border-[#291E19]/12 bg-[#291E19] text-[#F5EFE6] py-12 text-xs sm:text-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Cột 1 */}
            <div className="space-y-3">
              <Link className="inline-flex items-center gap-2 font-serif text-xl font-bold text-white" href="/">
                <span className="text-[#FA7C48]">
                  <LeafMark />
                </span>
                <span>memoha</span>
              </Link>
              <p className="text-stone-300 leading-relaxed text-xs">
                Một chút nhớ, một mối thân — Không gian riêng tư chăm sóc mối quan hệ, lịch Âm – Dương và quà tặng tinh
                tế dành cho người Việt.
              </p>
              <span className="inline-block rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
                16+ Dành cho người từ đủ 16 tuổi trở lên
              </span>
            </div>

            {/* Cột 2 */}
            <div className="space-y-2.5">
              <p className="font-bold uppercase tracking-wider text-white text-xs">Khám phá</p>
              <ul className="space-y-2 text-stone-300 text-xs">
                <li>
                  <a href="#tinh-nang-cot-loi" className="hover:text-white underline-offset-2 hover:underline">
                    6 Tính năng cốt lõi
                  </a>
                </li>
                <li>
                  <a href="#starry-night" className="hover:text-white underline-offset-2 hover:underline">
                    Hành trình hẹn hò (Date Journeys)
                  </a>
                </li>
                <li>
                  <a href="#cach-hoat-dong" className="hover:text-white underline-offset-2 hover:underline">
                    Cách Memoha hoạt động
                  </a>
                </li>
                <li>
                  <a href="#rieng-tu" className="hover:text-white underline-offset-2 hover:underline">
                    Cam kết quyền riêng tư
                  </a>
                </li>
              </ul>
            </div>

            {/* Cột 3 */}
            <div className="space-y-2.5">
              <p className="font-bold uppercase tracking-wider text-white text-xs">Tài khoản & Dữ liệu</p>
              <ul className="space-y-2 text-stone-300 text-xs">
                <li>
                  <Link href="/login" className="hover:text-white underline-offset-2 hover:underline">
                    Đăng nhập (/login)
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-white underline-offset-2 hover:underline">
                    Đăng ký tài khoản (/signup)
                  </Link>
                </li>
                <li>
                  <Link href="/settings" className="hover:text-white underline-offset-2 hover:underline">
                    Cài đặt & Xuất/Xóa dữ liệu (/settings)
                  </Link>
                </li>
              </ul>
            </div>

            {/* Cột 4 */}
            <div className="space-y-2.5">
              <p className="font-bold uppercase tracking-wider text-white text-xs">Pháp lý & Hỗ trợ</p>
              <ul className="space-y-2 text-stone-300 text-xs">
                <li>
                  <Link href="/privacy" className="font-semibold text-amber-200 hover:text-white underline">
                    Chính sách bảo vệ dữ liệu cá nhân (/privacy)
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="font-semibold text-amber-200 hover:text-white underline">
                    Điều khoản dịch vụ (/terms)
                  </Link>
                </li>
                <li>
                  Email quyền riêng tư:{" "}
                  <a href="mailto:privacy@memoha.vn" className="underline hover:text-white">
                    privacy@memoha.vn
                  </a>
                </li>
                <li>
                  Hỗ trợ & Khiếu nại:{" "}
                  <a href="mailto:support@memoha.vn" className="underline hover:text-white">
                    support@memoha.vn
                  </a>{" "}
                  <span className="block text-[11px] text-stone-400 mt-0.5">
                    (Phản hồi tiếp nhận dữ liệu trong 02 ngày làm việc; phản ánh dịch vụ trong 03 ngày làm việc)
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6 text-xs text-stone-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p>
              © 2026 Memoha · Dành cho người dùng từ đủ 16 tuổi trở lên · Phiên bản chính sách:{" "}
              <code className="text-stone-200">2026-11-v1</code> · Một số liên kết sản phẩm trong ứng dụng là liên kết
              tiếp thị liên kết (Affiliate) không làm thay đổi giá mua của bạn.
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}
