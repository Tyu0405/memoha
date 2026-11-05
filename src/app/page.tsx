import Link from "next/link";

function LeafMark() {
  return <svg viewBox="0 0 40 40" width="34" height="34" fill="none" aria-hidden="true">
    <path d="M20 34V19M20 24C10 24 7 16 9 7c8 0 13 6 11 17ZM20 19c0-8 6-12 14-12 0 8-4 14-14 12Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="20" cy="34" r="2" fill="currentColor" />
  </svg>;
}

function CalendarPage() {
  return <div className="landing-product-preview" aria-label="Bản xem trước Memoha">
    <div className="preview-window-bar"><span className="preview-brand"><LeafMark /> memoha</span><span className="preview-avatar">H</span></div>
    <div className="preview-body">
      <p className="preview-date">THỨ BA · 09:41</p>
      <h2>Chào buổi sáng,<br /><em>Hoàng</em></h2>
      <p className="preview-subtitle">Một tin nhắn nhỏ hôm nay cũng đủ làm ấm lòng ai đó.</p>
      <div className="preview-event">
        <span className="preview-event-label">SẮP TỚI <b>D-5</b></span>
        <div className="preview-event-main"><span className="preview-date-tile"><small>THÁNG 10</small><strong>30</strong></span><div><span className="preview-kicker">NGÀY ĐẶC BIỆT</span><strong>Sinh nhật Mẹ</strong><small>Mẹ thích hoa cúc trắng.</small></div></div>
      </div>
      <div className="preview-section-title"><strong>Giữ ấm kết nối</strong><span>2 người</span></div>
      <div className="preview-person"><span className="preview-person-avatar peach">L</span><span><strong>Lan</strong><small>Bạn thân · Cà phê ở Đà Lạt</small></span></div>
      <div className="preview-person"><span className="preview-person-avatar lavender">M</span><span><strong>Minh</strong><small>Đồng nghiệp · 12 ngày trước</small></span></div>
      <div className="preview-memory"><span className="preview-memory-line"/><span><small>KỶ NIỆM GẦN ĐÂY</small><strong>Ngồi nói chuyện đến tận 2 giờ sáng</strong><small>Thứ bảy vừa rồi · cùng Nam</small></span></div>
      <div className="preview-note"><span>✳</span><span>Ghi lại một khoảnh khắc nhỏ</span><b>＋</b></div>
    </div>
  </div>;
}

export default function LandingPage() {
  return <main className="landing-page">
    <header className="landing-nav">
      <Link className="landing-brand" href="/" aria-label="Memoha — trang chủ"><LeafMark /><span>memoha</span></Link>
      <nav aria-label="Giới thiệu Memoha">
        <a href="#cach-memoha-giup">Memoha giúp gì?</a>
        <a href="#rieng-tu">Riêng tư trước hết</a>
      </nav>
      <div className="landing-actions"><Link className="landing-login" href="/login">Đăng nhập</Link><Link className="landing-cta landing-cta-small" href="/signup">Tạo khu vườn <span aria-hidden="true">↗</span></Link></div>
    </header>

    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-copy">
        <p className="landing-eyebrow"><span/> MỘT GÓC NHỎ DÀNH CHO NHỮNG NGƯỜI BẠN THƯƠNG</p>
        <h1 id="landing-title">Đừng để những điều <em>thân thương</em> chỉ nằm trong trí nhớ.</h1>
        <p className="landing-intro">Memoha giúp bạn nhớ ngày quan trọng, lưu lại những câu chuyện nhỏ và tìm cách hỏi thăm đúng lúc — nhẹ nhàng theo nhịp của riêng bạn.</p>
        <div className="landing-actions landing-hero-actions"><Link className="landing-cta" href="/signup">Bắt đầu khu vườn của bạn <span aria-hidden="true">↗</span></Link><Link className="landing-text-link" href="#cach-memoha-giup">Khám phá Memoha <span aria-hidden="true">↓</span></Link></div>
        <div className="landing-reassurance"><span className="landing-avatars" aria-hidden="true"><i>H</i><i>M</i><i>L</i></span><p><strong>Riêng tư theo tài khoản</strong><br/>Dành cho người từ 16 tuổi</p></div>
      </div>
      <div className="landing-visual"><CalendarPage /><p className="landing-caption"><span>✳</span> Một nơi để nhớ điều quan trọng, theo cách dịu dàng.</p></div>
      <div className="landing-orbit landing-orbit-one" aria-hidden="true"/><div className="landing-orbit landing-orbit-two" aria-hidden="true"/>
    </section>

    <section className="landing-proof" aria-label="Những điều Memoha giúp bạn ghi nhớ">
      <p>ĐIỀU BẠN MUỐN NHỚ</p><span>Ngày quan trọng</span><i/><span>Câu chuyện nhỏ</span><i/><span>Sở thích thân quen</span>
    </section>

    <section className="landing-features" id="cach-memoha-giup" aria-labelledby="features-title">
      <div className="landing-section-intro"><p className="landing-eyebrow"><span/> CHĂM CHÚT KẾT NỐI</p><h2 id="features-title">Ít phải nhớ trong đầu.<br/><em>Nhiều thời gian dành cho nhau.</em></h2><p>Một không gian riêng để những điều nhỏ bé không bị trôi đi giữa ngày bận rộn.</p></div>
      <div className="landing-feature-list">
        <article><span className="feature-index">01 <i>✳</i></span><div><h3>Nhớ những ngày có ý nghĩa</h3><p>Sinh nhật, kỷ niệm và ngày âm lịch được nhắc đúng lúc để bạn kịp chuẩn bị một điều nhỏ.</p></div><span className="feature-art feature-art-calendar" aria-hidden="true">30<small>THÁNG 10</small></span></article>
        <article><span className="feature-index">02 <i>✳</i></span><div><h3>Giữ lại chuyện vừa xảy ra</h3><p>Ghi nhanh một buổi cà phê, một cuộc gọi hay điều người ấy vừa kể — trước khi bạn quên mất.</p></div><span className="feature-art feature-art-note" aria-hidden="true"><i>“</i> hôm ấy thật vui</span></article>
        <article><span className="feature-index">03 <i>✳</i></span><div><h3>Quan tâm theo cách của bạn</h3><p>Gợi ý hỏi thăm và ý tưởng quà dựa trên điều bạn tự lưu, không biến tình bạn thành danh sách việc cần làm.</p></div><span className="feature-art feature-art-flower" aria-hidden="true">✿</span></article>
      </div>
    </section>

    <section className="landing-privacy" id="rieng-tu">
      <div className="privacy-sprig" aria-hidden="true">✳</div>
      <div><p className="landing-eyebrow">KHU VƯỜN RIÊNG CỦA BẠN</p><h2>Chỉ bạn mới thấy những điều bạn lưu.</h2><p>Hồ sơ và ghi chú riêng tư theo tài khoản. Tùy chọn cá nhân hóa và nhắc email mặc định tắt; bạn có thể tự chọn bật khi muốn.</p></div>
      <Link className="landing-privacy-link" href="/signup">Tìm hiểu bằng cách bắt đầu <span aria-hidden="true">↗</span></Link>
    </section>

    <section className="landing-final-cta"><p className="landing-eyebrow"><span/> KẾT NỐI BẮT ĐẦU TỪ ĐIỀU NHỎ</p><h2>Một lời hỏi thăm nhỏ.<br/><em>Một niềm vui ở lại lâu.</em></h2><Link className="landing-cta" href="/signup">Tạo khu vườn của bạn <span aria-hidden="true">↗</span></Link><p>Không cần chuẩn bị gì trước. Bạn có thể bắt đầu với một người thân.</p></section>

    <footer className="landing-footer"><Link className="landing-brand" href="/" aria-label="Memoha — trang chủ"><LeafMark /><span>memoha</span></Link><p>Một chút nhớ, một mối thân.</p><nav aria-label="Liên kết tài khoản"><Link href="/login">Đăng nhập</Link><Link href="/signup">Đăng ký</Link></nav><small>© 2026 Memoha · Dành cho người từ 16 tuổi</small></footer>
  </main>;
}
