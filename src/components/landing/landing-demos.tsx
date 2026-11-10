"use client";

import { useEffect } from "react";
import { BookOpen, CalendarDays, Sparkles } from "lucide-react";
import styles from "./landing.module.css";

export function LandingDemos(): React.JSX.Element {
  useEffect(() => {
    const root = document.getElementById("memoha-landing");
    if (!root || !("IntersectionObserver" in window)) return;
    const stages = root.querySelectorAll<HTMLElement>("[data-landing-motion]");
    const visible = new Set<Element>();
    const syncMotion = () => {
      for (const stage of stages) {
        stage.style.setProperty("--landing-motion-state", visible.has(stage) && !document.hidden ? "running" : "paused");
      }
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      syncMotion();
    });
    stages.forEach(stage => observer.observe(stage));
    document.addEventListener("visibilitychange", syncMotion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncMotion);
      stages.forEach(stage => stage.style.removeProperty("--landing-motion-state"));
    };
  }, []);

  return (
    <div className={styles.explorer}>
      <nav className={styles.explorerNav} aria-label="Khám phá cách dùng">
        <a href="#cach-luu"><BookOpen size={19} aria-hidden="true" />Lưu điều nhỏ</a>
        <a href="#cach-nho"><CalendarDays size={19} aria-hidden="true" />Nhớ đúng lúc</a>
        <a href="#cach-quan-tam"><Sparkles className={styles.sparkleIcon} size={19} aria-hidden="true" />Chọn cách quan tâm</a>
      </nav>
      <div className={styles.explanations}>
        <article id="cach-luu" tabIndex={-1} className={styles.explanation}>
          <h3>Bắt đầu từ điều bạn biết.</h3>
          <p>Lưu sở thích và những điều cần lưu ý trong hồ sơ người thân. Ghi lại những lần trò chuyện để có thể tìm lại khi cần.</p>
        </article>
        <article id="cach-nho" tabIndex={-1} className={styles.explanation}>
          <h3>Để dành sự chuẩn bị.</h3>
          <p>Ghi nhớ những ngày có ý nghĩa với gia đình, bạn bè và người thương. Xem lại các sự kiện để chủ động chuẩn bị.</p>
        </article>
        <article id="cach-quan-tam" tabIndex={-1} className={styles.explanation}>
          <h3>Gửi đi bằng cách của bạn.</h3>
          <p>Tham khảo gợi ý quà và cách viết lời chúc. Cân nhắc điều phù hợp, rồi lựa chọn và chỉnh lại theo ý mình.</p>
        </article>
      </div>
      <p className={styles.explorerNote}>Đây là phần giới thiệu cách dùng. Bắt đầu đăng ký để sử dụng Memoha với thông tin của bạn.</p>
    </div>
  );
}
