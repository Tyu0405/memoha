import Link from "next/link";
import { BrandMark } from "../components/brand/brand-mark.tsx";
import { LandingDemos } from "../components/landing/landing-demos.tsx";
import styles from "../components/landing/landing.module.css";
import { UserCheck, BookOpen, Sparkles, Calendar, Heart, Shield } from "lucide-react";

export default function HomePage(): React.JSX.Element {
  return (
    <div className={styles.landingScope}>
      {/* Header / Navigation */}
      <header className="border-b border-[#291E19]/10 bg-white/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FA7C48] rounded-lg" aria-label="Trang chủ Memoha">
            <BrandMark size={36} decorative />
            <span className="font-semibold text-xl tracking-tight text-[#291E19]">memoha</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#291E19]/80" aria-label="Điều hướng chính">
            <a href="#thong-tin" className="hover:text-[#291E19] transition-colors">
              Lưu thông tin
            </a>
            <a href="#nhat-ky" className="hover:text-[#291E19] transition-colors">
              Nhật ký tương tác
            </a>
            <a href="#goi-y" className="hover:text-[#291E19] transition-colors">
              Gợi ý địa điểm & quà tặng
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-semibold text-[#291E19] hover:text-[#FA7C48] transition-colors px-2 py-1"
            >
              Đăng nhập
            </Link>
            <Link
              href="/signup"
              className={`${styles.primaryCta} inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#291E19]`}
            >
              Bắt đầu
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden py-16 sm:py-24 text-center">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-6">
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#291E19] leading-tight">
              Nhớ điều nhỏ. Giữ gần người thương.
            </h1>
            <p className="text-base sm:text-lg text-[#291E19]/80 max-w-2xl mx-auto leading-relaxed">
              Lưu thông tin người bạn quan tâm, ghi lại tương tác và tìm gợi ý địa điểm, quà tặng.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
              <Link
                href="/signup"
                className={`${styles.primaryCta} inline-flex items-center justify-center rounded-xl px-6 py-3.5 text-base font-semibold shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#291E19]`}
              >
                Bắt đầu
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-[#291E19]/20 bg-white px-6 py-3.5 text-base font-semibold text-[#291E19] shadow-sm hover:bg-stone-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FA7C48]"
              >
                Đăng nhập
              </Link>
            </div>
          </div>
        </section>

        {/* 3 Pillars Section */}
        <section className="py-12 sm:py-20 border-t border-[#291E19]/10 bg-[#F7F2EC]">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-16">
            {/* Trụ 1: Lưu thông tin */}
            <div id="thong-tin" className={`${styles.pillarCard1} rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-10 shadow-sm`}>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/80 px-3 py-1 text-xs font-semibold text-[#291E19]">
                    <UserCheck className="size-3.5 text-[#FA7C48]" />
                    <span>Trụ cột 1</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#291E19]">
                    1. Lưu thông tin
                  </h2>
                  <p className="text-sm sm:text-base text-[#291E19]/80 leading-relaxed">
                    Ghi lại ngày sinh, sở thích và điều cần lưu ý của người bạn quan tâm.
                  </p>
                </div>

                <div className="lg:col-span-7">
                  <div className="rounded-2xl border border-stone-200 bg-[#FDF8F4] p-5 shadow-inner">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-2 mb-3">
                      <span className="text-xs font-bold text-[#291E19] uppercase tracking-wider">Hồ sơ người thân quen</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-stone-600 border border-stone-200">
                        <Sparkles className="size-2.5 text-[#FA7C48]" />
                        <span>Ví dụ minh họa</span>
                      </span>
                    </div>
                    <div className="space-y-2.5 text-xs sm:text-sm">
                      <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-stone-100">
                        <span className="text-stone-500">Họ và tên:</span>
                        <span className="font-semibold text-[#291E19]">Nguyễn Thị Hường</span>
                      </div>
                      <div className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-stone-100">
                        <span className="text-stone-500">Ngày sinh nhật:</span>
                        <span className="font-semibold text-[#291E19]">15/08 (Dương lịch)</span>
                      </div>
                      <div className="bg-white p-2.5 rounded-lg border border-stone-100 space-y-1">
                        <span className="text-stone-500 block">Sở thích & Lưu ý:</span>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                            Thích hoa tulip trắng
                          </span>
                          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                            Cà phê ít đường
                          </span>
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            Lưu ý: Dị ứng đậu phộng
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Trụ 2: Nhật ký tương tác */}
            <div id="nhat-ky" className={`${styles.pillarPulse} rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-10 shadow-sm`}>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/80 px-3 py-1 text-xs font-semibold text-[#291E19]">
                    <BookOpen className="size-3.5 text-[#FA7C48]" />
                    <span>Trụ cột 2</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#291E19]">
                    2. Nhật ký tương tác
                  </h2>
                  <p className="text-sm sm:text-base text-[#291E19]/80 leading-relaxed">
                    Lưu những cuộc trò chuyện và lần quan tâm để dễ nhìn lại.
                  </p>
                </div>

                <div className="lg:col-span-7">
                  <div className="rounded-2xl border border-stone-200 bg-[#FDF8F4] p-5 shadow-inner">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-2 mb-3">
                      <span className="text-xs font-bold text-[#291E19] uppercase tracking-wider">Dòng thời gian tương tác</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-stone-600 border border-stone-200">
                        <Sparkles className="size-2.5 text-[#FA7C48]" />
                        <span>Ví dụ minh họa</span>
                      </span>
                    </div>
                    <div className="space-y-2.5 text-xs sm:text-sm">
                      <div className="p-3 bg-white rounded-lg border border-stone-100 flex items-start gap-3">
                        <span className="text-xs text-stone-400 whitespace-nowrap pt-0.5">2 ngày trước</span>
                        <div>
                          <p className="font-semibold text-[#291E19]">Gọi điện hỏi thăm tuần đầu làm việc</p>
                          <p className="text-xs text-stone-500 mt-0.5">Đồng nghiệp thân thiện, công việc thuận lợi.</p>
                        </div>
                      </div>
                      <div className="p-3 bg-white rounded-lg border border-stone-100 flex items-start gap-3">
                        <span className="text-xs text-stone-400 whitespace-nowrap pt-0.5">1 tuần trước</span>
                        <div>
                          <p className="font-semibold text-[#291E19]">Cà phê chiều cuối tuần</p>
                          <p className="text-xs text-stone-500 mt-0.5">Gặp mặt trò chuyện tại tiệm trà quen thuộc.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Trụ 3: Gợi ý địa điểm và quà tặng */}
            <div id="goi-y" className="rounded-3xl border border-[#291E19]/10 bg-white p-6 sm:p-10 shadow-sm">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/80 px-3 py-1 text-xs font-semibold text-[#291E19]">
                    <Sparkles className="size-3.5 text-[#FA7C48]" />
                    <span>Trụ cột 3</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold text-[#291E19]">
                    3. Gợi ý địa điểm và quà tặng
                  </h2>
                  <p className="text-sm sm:text-base text-[#291E19]/80 leading-relaxed">
                    Khám phá gợi ý địa điểm hẹn hò và quà tặng theo thông tin bạn chọn.
                  </p>
                </div>

                <div className="lg:col-span-7">
                  <LandingDemos />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="py-16 sm:py-20 text-center bg-[#FDF8F4] border-t border-[#291E19]/10">
          <div className="mx-auto max-w-2xl px-4 sm:px-6 space-y-5">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#291E19]">
              Bắt đầu chăm sóc những mối quan hệ thân thương
            </h2>
            <p className="text-sm sm:text-base text-[#291E19]/80">
              Không gian riêng tư giúp bạn luôn nhớ và quan tâm đúng lúc.
            </p>
            <div className="pt-2">
              <Link
                href="/signup"
                className={`${styles.primaryCta} inline-flex items-center justify-center rounded-xl px-7 py-3.5 text-base font-semibold shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#291E19]`}
              >
                Bắt đầu
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#291E19] text-[#F5EFE6] border-t border-[#291E19]/20 py-12 text-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
            {/* Col 1: Brand */}
            <div className="space-y-3">
              <Link href="/" className="inline-flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FA7C48] rounded" aria-label="Trang chủ Memoha">
                <BrandMark size={32} decorative />
                <span className="font-semibold text-lg text-white">memoha</span>
              </Link>
              <p className="text-xs text-[#D6D3D1] leading-relaxed">
                Không gian riêng tư chăm sóc các mối quan hệ thân thương.
              </p>
              <span className="inline-block rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                Dành cho người dùng từ đủ 16 tuổi trở lên
              </span>
            </div>

            {/* Col 2: Three pillars navigation */}
            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-white text-xs">Khám phá</p>
              <ul className="space-y-2 text-xs text-[#D6D3D1]">
                <li>
                  <a href="#thong-tin" className="hover:text-white transition-colors">
                    1. Lưu thông tin
                  </a>
                </li>
                <li>
                  <a href="#nhat-ky" className="hover:text-white transition-colors">
                    2. Nhật ký tương tác
                  </a>
                </li>
                <li>
                  <a href="#goi-y" className="hover:text-white transition-colors">
                    3. Gợi ý địa điểm và quà tặng
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3: Account */}
            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-white text-xs">Tài khoản</p>
              <ul className="space-y-2 text-xs text-[#D6D3D1]">
                <li>
                  <Link href="/login" className="hover:text-white transition-colors">
                    Đăng nhập
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="hover:text-white transition-colors">
                    Bắt đầu
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 4: Legal */}
            <div className="space-y-2.5">
              <p className="font-semibold uppercase tracking-wider text-white text-xs">Pháp lý & Quyền riêng tư</p>
              <ul className="space-y-2 text-xs text-[#D6D3D1]">
                <li>
                  <Link href="/privacy" className="hover:text-white transition-colors">
                    Chính sách bảo vệ dữ liệu cá nhân
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white transition-colors">
                    Điều khoản dịch vụ
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-white/10 pt-6 text-xs text-[#D6D3D1] space-y-2">
            <p className="leading-relaxed">
              Một số gợi ý quà tặng có liên kết tiếp thị (Affiliate). Memoha có thể nhận hoa hồng khi bạn mua qua liên kết.
            </p>
            <p className="text-stone-400">
              © 2026 Memoha. Dành cho người dùng từ đủ 16 tuổi trở lên.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
