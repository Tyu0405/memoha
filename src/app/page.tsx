import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, Gift, MapPin, MessageSquareHeart, Sparkles, Users } from "lucide-react";
import { BrandMark } from "../components/brand/brand-mark.tsx";
import { LandingDemos } from "../components/landing/landing-demos.tsx";
import styles from "../components/landing/landing.module.css";

export default function HomePage(): React.JSX.Element {
  return (
    <div id="memoha-landing" className={styles.landingScope}>
      <a href="#noi-dung" className={styles.skipLink}>Đến nội dung chính</a>

      <header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <Link href="/" className={styles.brand} aria-label="Trang chủ Memoha">
            <BrandMark size={32} decorative />
            <span>memoha</span>
          </Link>
          <nav className={styles.headerNav} aria-label="Điều hướng chính">
            <a href="#tinh-nang">Tính năng</a>
            <a href="#nhat-ky">Nhật ký</a>
            <a href="#goi-y">Khám phá cách dùng</a>
          </nav>
          <div className={styles.accountLinks}>
            <Link href="/login">Đăng nhập</Link>
            <Link href="/signup" className={styles.primaryCta}>Bắt đầu</Link>
          </div>
        </div>
      </header>

      <main id="noi-dung">
        <section className={styles.hero} data-landing-motion aria-labelledby="landing-title">
          <div className={styles.heroAura} aria-hidden="true" />
          <div className={`${styles.container} ${styles.heroInner}`}>
            <p className={styles.heroIntro}>
              <Sparkles size={16} aria-hidden="true" />
              Không gian riêng tư cho những mối quan hệ thân thương
            </p>
            <h1 id="landing-title">
              <span>Nhớ điều nhỏ.</span>
              <span>Giữ gần người thương.</span>
            </h1>
            <p className={styles.heroDescription}>
              Lưu điều cần nhớ, ghi lại những lần quan tâm và tìm gợi ý quà tặng
              cho gia đình, bạn bè, người thương.
            </p>
            <div className={styles.heroActions}>
              <Link href="/signup" className={styles.primaryCta}>
                Bắt đầu ngay <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <a href="#tinh-nang" className={styles.secondaryCta}>Khám phá tính năng</a>
            </div>
            <div className={styles.floatingTags} aria-hidden="true">
              <span className={`${styles.floatingTag} ${styles.floatOne}`}>
                <Users size={19} /> Sở thích riêng
              </span>
              <span className={`${styles.floatingTag} ${styles.floatTwo}`}>
                <Gift size={19} /> Điều cần lưu ý
              </span>
              <span className={`${styles.floatingTag} ${styles.floatThree}`}>
                <CalendarDays size={19} /> Ngày quan trọng
              </span>
            </div>
          </div>
        </section>

        <section id="tinh-nang" className={`${styles.container} ${styles.features}`} aria-labelledby="features-title">
          <div className={styles.sectionIntro}>
            <h2 id="features-title">Quan tâm từ những điều nhỏ.</h2>
            <p>Mỗi mối quan hệ có một nhịp riêng. Memoha giúp bạn giữ lại điều đáng nhớ và chọn cách quan tâm phù hợp.</p>
          </div>
          <div className={styles.bentoGrid}>
            <article id="thong-tin" className={`${styles.featureCard} ${styles.profileCard}`}>
              <div className={styles.featureHeading}>
                <Users size={25} aria-hidden="true" />
                <h3>Hồ sơ người thân</h3>
              </div>
              <p>Lưu thông tin, sở thích và những điều cần lưu ý của người bạn quan tâm, để mỗi lần nghĩ đến đều có một nơi tìm lại.</p>
              <div className={styles.profileComposition} aria-hidden="true">
                <div className={styles.profileSymbol}><Users size={44} strokeWidth={1.3} /></div>
                <div className={styles.conceptTags}>
                  <span className={styles.conceptTag}>Sở thích</span>
                  <span className={styles.conceptTag}>Điều cần lưu ý</span>
                  <span className={styles.conceptTag}>Thông tin riêng</span>
                </div>
              </div>
            </article>

            <article id="nhat-ky" className={`${styles.featureCard} ${styles.journalCard}`}>
              <div className={styles.featureHeading}>
                <BookOpen size={25} aria-hidden="true" />
                <h3>Nhật ký tương tác</h3>
              </div>
              <p>Ghi lại những lần gặp gỡ, trò chuyện và thăm hỏi. Nhìn lại cách bạn đã dành thời gian cho nhau.</p>
              <p className={styles.journalWords} aria-hidden="true">Gặp gỡ.<br />Trò chuyện.<br />Quan tâm.</p>
            </article>

            <article className={`${styles.featureCard} ${styles.eventsCard}`}>
              <div className={styles.featureHeading}>
                <CalendarDays size={25} aria-hidden="true" />
                <h3>Sự kiện &amp; nhắc nhở</h3>
              </div>
              <p>Ghi nhớ sinh nhật, kỷ niệm và những ngày quan trọng để chuẩn bị sự quan tâm đúng lúc.</p>
              <CalendarDays className={styles.calendarSymbol} size={76} strokeWidth={1.1} aria-hidden="true" />
            </article>

            <article className={`${styles.featureCard} ${styles.giftsCard}`}>
              <div className={styles.featureHeading}>
                <Gift size={25} aria-hidden="true" />
                <h3>Gợi ý quà cá nhân hóa</h3>
              </div>
              <p>Tham khảo gợi ý quà dựa trên sở thích, điều cần lưu ý và ngân sách. Thêm một điểm bắt đầu cho sự lựa chọn của bạn.</p>
              <div className={styles.giftComposition} aria-hidden="true">
                <Gift size={82} strokeWidth={1.1} />
                <span>Đúng người.<br />Đúng điều muốn gửi.</span>
              </div>
            </article>

            <article className={`${styles.featureCard} ${styles.greetingCard}`}>
              <div className={styles.featureHeading}>
                <MessageSquareHeart size={25} aria-hidden="true" />
                <h3>Trợ lý lời chúc</h3>
              </div>
              <p>Tham khảo cách diễn đạt phù hợp với vai vế và dịp đặc biệt, rồi viết lại bằng tiếng nói của chính bạn.</p>
              <span className={styles.quoteSymbol} aria-hidden="true">“</span>
            </article>

            <article className={`${styles.featureCard} ${styles.placesCard}`}>
              <div className={styles.featureHeading}>
                <MapPin size={25} aria-hidden="true" />
                <h3>Sổ tay địa điểm</h3>
              </div>
              <p>Lưu lại quán cà phê, nhà hàng và những nơi quen thuộc để dễ tìm lại cho lần gặp gỡ tiếp theo.</p>
              <div className={styles.placeComposition} aria-hidden="true"><MapPin size={66} strokeWidth={1.2} /></div>
            </article>
          </div>
        </section>

        <section id="goi-y" className={`${styles.container} ${styles.exploreSection}`} aria-labelledby="explore-title">
          <div className={styles.sectionIntro}>
            <h2 id="explore-title">Quan tâm theo cách của bạn.</h2>
            <p>Từ điều bạn nhớ đến hành động bạn chọn. Khám phá cách dùng Memoha, rồi bắt đầu với những mối quan hệ của mình.</p>
          </div>
          <LandingDemos />
        </section>

        <section className={`${styles.container} ${styles.finalSection}`} aria-labelledby="final-title">
          <div className={styles.finalCta} data-landing-motion>
            <h2 id="final-title">Bắt đầu một thói quen quan tâm.</h2>
            <p>Một không gian riêng tư để bạn nhớ và quan tâm đúng lúc đến những người thân thương.</p>
            <Link href="/signup" className={styles.primaryCta}>
              Bắt đầu <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerGrid}>
            <div className={styles.footerBrand}>
              <Link href="/" className={styles.brand} aria-label="Trang chủ Memoha">
                <BrandMark size={32} decorative /><span>memoha</span>
              </Link>
              <p>Không gian riêng tư chăm sóc các mối quan hệ thân thương.</p>
            </div>
            <nav aria-label="Khám phá Memoha">
              <h2>Khám phá</h2>
              <a href="#tinh-nang">Các tính năng</a>
              <a href="#nhat-ky">Nhật ký tương tác</a>
              <a href="#goi-y">Khám phá cách dùng</a>
            </nav>
            <nav aria-label="Tài khoản">
              <h2>Tài khoản</h2>
              <Link href="/login">Đăng nhập</Link>
              <Link href="/signup">Bắt đầu đăng ký</Link>
            </nav>
            <nav aria-label="Pháp lý và quyền riêng tư">
              <h2>Pháp lý &amp; quyền riêng tư</h2>
              <Link href="/privacy">Chính sách bảo vệ dữ liệu cá nhân</Link>
              <Link href="/terms">Điều khoản dịch vụ</Link>
            </nav>
          </div>
          <div className={styles.footerNotes}>
            <p>Một số gợi ý quà tặng có liên kết tiếp thị (Affiliate). Memoha có thể nhận hoa hồng khi bạn mua qua liên kết.</p>
            <p>© 2026 Memoha. Dành cho người dùng từ đủ 16 tuổi trở lên.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
